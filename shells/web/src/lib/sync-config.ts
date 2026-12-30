// SPDX-License-Identifier: MPL-2.0
/**
 * sync-config (plans/138 B1) - the DEVICE-LOCAL settings for device sync: is it
 * on, which connected provider is the sync home, the optional passphrase, and the
 * bookkeeping (`lastSyncedRev`/`lastSyncedAt`) the engine compares for
 * newer-detection.
 *
 * WHERE IT LIVES AND WHY: the IndexedDB 'profile' store, key 'sync-config' - the
 * same neighbourhood as provider-connections, and like it NEVER travels in a
 * portable backup (data-transfer's exportBackup reads only the 'me' key), so the
 * passphrase and the device-specific rev never leak into a snapshot or a backup
 * zip. That is deliberate: the sync bookkeeping is per-device by design (plans/138
 * "Never synced: device identity"), and the passphrase is a secret held under the
 * same custody model as the S3 keys in provider-connections (device-local, wiped
 * by Clear-all).
 */

import { openDB } from '../bridge/db.ts';
import { clearSignal } from './clear-signal.ts';
import type { SyncState } from './sync-engine.ts';
import type { SnapshotMeta } from './sync-remote.ts';
import type { BackupIds } from '../data-transfer.ts';

export interface SyncConfig {
  /** Master switch. Off = no auto-push, no boot check, byte-identical to no sync. */
  enabled: boolean;
  /** The SyncRemote kind that is this device's sync home ('s3', …); '' = none picked. */
  providerKind: string;
  /** Optional passphrase: snapshots are encrypted with it before upload, and need
   *  it to restore. '' / absent = no encryption. Stored device-local, never in backups. */
  passphrase?: string;
  /** Which account, bucket or folder of that provider `lastSyncedRev` belongs to. A
   *  revision means nothing in another one. Absent: not known yet (an older build). */
  homeId?: string;
  /** Names this device's own safety copies in the store. Random, never shown. */
  deviceId?: string;
  /** The remote rev this device last pushed OR applied. null = never synced here. */
  lastSyncedRev: string | null;
  /** ISO time of that last push/apply, for the "Last synced …" line. */
  lastSyncedAt: string | null;
  /** This device has changes the synced copy does not hold yet (plans/138 Tier D,
   *  WP-S1). Set by any local write, cleared by a push or an apply. While it is
   *  set, a synced copy never replaces this device without the person choosing. */
  dirty?: boolean;
  /** Counts the changes made in any tab of this browser. A sync compares the count from
   *  before with the one after, so an edit it did not carry stays marked as waiting. */
  changes?: number;
  /** The passphrase changed since the last sync, so the synced copy still opens with the
   *  old one (or none) and is sent again, even when no work changed. */
  resend?: boolean;
  /** The synced copy changed on another device while this one had changes of its
   *  own. Automatic pushes pause until the person chooses what to keep. */
  conflict?: SnapshotMeta | null;
  /** How many conflicts this device has met (plans/138 Tier D, R10). */
  conflictCount?: number;
  /** The last sync failure, in words, for the status line; null after a success. */
  lastError?: string | null;
}

const KEY = 'sync-config';
const BASE_KEY = 'sync-base';
const DEFAULT: SyncConfig = { enabled: false, providerKind: '', lastSyncedRev: null, lastSyncedAt: null, dirty: false, conflict: null, conflictCount: 0, lastError: null };

/** The config for a run without IndexedDB (jsdom, tests), and what this tab last saw. */
let memory: SyncConfig | null = null;

/**
 * Read the stored config, change it and write it back in one transaction. Another tab of
 * the same browser writes the same record, so a value kept from an earlier read could
 * undo that tab's work: turn sync on again, or bring back the service it moved from.
 * A tab stopped by "Clear all my data" changes nothing: every change goes through here,
 * so none can write over the emptied browser.
 */
async function update(change: (stored: SyncConfig) => SyncConfig | null): Promise<SyncConfig> {
  if (clearSignal.writesBlocked()) return { ...(memory ?? DEFAULT), enabled: false };
  let db: Awaited<ReturnType<typeof openDB>>;
  try { db = await openDB(); } catch {
    memory = { ...DEFAULT, ...memory };
    memory = change(memory) ?? memory;
    return { ...memory };
  }
  const tx = db.transaction('profile', 'readwrite');
  const stored: SyncConfig = { ...DEFAULT, ...((await tx.store.get(KEY)) as Partial<SyncConfig> | undefined) };
  const next = change(stored);
  if (next) await tx.store.put(next, KEY);
  await tx.done;
  memory = next ?? stored;
  return { ...memory };
}

/** The current sync config (defaults merged), read fresh each time. Reads as
 *  off in a tab that must not write after "Clear all my data" (lib/clear-signal.ts),
 *  so no automatic push, boot check or apply starts there. */
export async function getSyncConfig(): Promise<SyncConfig> {
  if (clearSignal.writesBlocked()) return { ...(memory ?? DEFAULT), enabled: false };
  try {
    const db = await openDB();
    memory = { ...DEFAULT, ...((await db.get('profile', KEY)) as Partial<SyncConfig> | undefined) };
  } catch {
    memory ??= { ...DEFAULT };
  }
  return { ...memory };
}

/** Merge a patch into the stored config. Returns the new config. Refused
 *  (nothing stored, in memory or on disk) in a tab that must not write after a
 *  clear: such a tab still holds the config from before the clear, and writing
 *  any of it back would turn sync on again over the emptied browser. */
export async function saveSyncConfig(patch: Partial<SyncConfig>): Promise<SyncConfig> {
  return update((stored) => ({ ...stored, ...patch }));
}

/**
 * Save what a sync with the place in `from` found out. Dropped when this device has
 * moved to another place since: a revision from the old place would let the copy in the
 * new one pass for a newer version, and remove items from this device.
 */
export async function saveSyncResult(from: Pick<SyncConfig, 'providerKind' | 'homeId'>, patch: Partial<SyncConfig>): Promise<SyncConfig> {
  return update((stored) => (samePlace(stored, from) ? { ...stored, ...patch } : null));
}
const samePlace = (a: Pick<SyncConfig, 'providerKind' | 'homeId'>, b: Pick<SyncConfig, 'providerKind' | 'homeId'>): boolean =>
  a.providerKind === b.providerKind && a.homeId === b.homeId;

/**
 * This device and its place now hold the same copy, `synced`. `from` is the config from
 * before the work was read: a change counted since then is not in that copy, and a
 * passphrase set since then does not open the copy, so both stay waiting.
 */
export async function saveInStep(from: SyncConfig, synced: SyncState): Promise<SyncConfig> {
  return update((stored) => (samePlace(stored, from) ? {
    ...stored, lastSyncedRev: synced.lastSyncedRev, lastSyncedAt: synced.lastSyncedAt, conflict: null, lastError: null,
    dirty: (stored.changes ?? 0) !== (from.changes ?? 0),
    resend: (stored.passphrase ?? '') !== (from.passphrase ?? ''),
  } : null));
}

/** Count one local change, and mark this device as holding work the synced copy lacks. */
export async function countLocalChange(): Promise<void> {
  await update((stored) => ({ ...stored, dirty: true, changes: (stored.changes ?? 0) + 1 }));
}

/** This device's name for its own safety copies in the store, made on first use. */
export async function syncDeviceId(): Promise<string> {
  const known = (await getSyncConfig()).deviceId;
  if (known) return known;
  const made = [...globalThis.crypto.getRandomValues(new Uint8Array(6))].map((n) => n.toString(16).padStart(2, '0')).join('');
  return (await update((stored) => (stored.deviceId ? null : { ...stored, deviceId: made }))).deviceId ?? made;
}

/**
 * Make `kind` the place this device syncs through, in the account, bucket or folder
 * `homeId` names. What this device last synced belongs to the old place, so a change
 * forgets that record: the next sync is a first join, which asks before it takes or
 * replaces a copy already in the new place. Kept, the record would let the new place's
 * copy pass for a newer one and remove items from this device. Everything here is also
 * marked as waiting, because the new place holds none of this device's work yet: a
 * first upload that fails is then tried again by itself.
 */
export async function chooseSyncHome(kind: string, homeId?: string): Promise<SyncConfig> {
  return update((stored) => {
    const same = stored.providerKind === kind && (!homeId || !stored.homeId || stored.homeId === homeId);
    // A record from an older build does not name its place yet: it gets the name now.
    if (same) return homeId && !stored.homeId ? { ...stored, homeId } : null;
    const { homeId: _old, ...rest } = stored;
    return { ...rest, providerKind: kind, ...(homeId ? { homeId } : {}), lastSyncedRev: null, lastSyncedAt: null, dirty: true, conflict: null, lastError: null };
  });
}

/** The engine's SyncState view of the config (its rev bookkeeping). */
export function syncStateOf(cfg: SyncConfig): SyncState {
  return { lastSyncedRev: cfg.lastSyncedRev, lastSyncedAt: cfg.lastSyncedAt };
}

/**
 * The ids in the copy this device last pushed or applied. A replace apply may
 * remove only these, so work made here since then always survives (WP-S2).
 * Stored under its own key because it can be long; device-local like the rest.
 */
let baseMemory: BackupIds | null = null;

export async function getSyncBase(): Promise<BackupIds | null> {
  try {
    const db = await openDB();
    baseMemory = ((await db.get('profile', BASE_KEY)) as BackupIds | undefined) ?? null;
  } catch { /* no IDB - memory only */ }
  return baseMemory;
}

export async function saveSyncBase(ids: BackupIds): Promise<void> {
  if (clearSignal.writesBlocked()) return; // as saveSyncConfig
  baseMemory = ids;
  try {
    const db = await openDB();
    await db.put('profile', ids, BASE_KEY);
  } catch { /* no IDB - memory only */ }
}

/**
 * "Clear all my data", first step (lib/clear-all-data.ts): sync off, and this
 * browser's sync bookkeeping forgotten, in memory and on disk, before anything is
 * emptied. With no last synced revision a later push is a first join, which never
 * replaces a synced copy by itself, so a cleared browser cannot upload its empty
 * state over the person's synced data even if the rest of the clear fails. Runs
 * while the clear already refuses every other write, so it writes directly.
 */
export async function resetSyncForClear(): Promise<void> {
  memory = { ...DEFAULT };
  baseMemory = null;
  const db = await openDB();
  await db.put('profile', { ...DEFAULT }, KEY);
  await db.delete('profile', BASE_KEY);
}

/** Test seam: drop the in-memory caches (never touches IndexedDB). */
export function resetSyncConfigForTests(): void {
  memory = null;
  baseMemory = null;
}
