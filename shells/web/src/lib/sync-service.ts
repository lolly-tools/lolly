// SPDX-License-Identifier: MPL-2.0
/**
 * sync-service (plans/138 B1, hardened by Tier D) - the shell-facing glue over the
 * pure sync engine: resolves the configured provider to a SyncRemote, threads the
 * passphrase, and keeps the device-local bookkeeping in sync-config. Everything
 * mechanical (export/encrypt/put, head-compare, get/decrypt/import) lives in
 * sync-engine.ts; this wires it to the person's chosen provider and settings.
 *
 * What it adds on top of the engine (plans/138 Tier D):
 *   - conflicts: a refused push is recorded, automatic pushes pause, and the
 *     person chooses between the synced copy and this device;
 *   - a first join never overwrites an existing synced copy by itself;
 *   - every apply first saves this device to the before-apply slot, so it can be
 *     undone, and removes only what another device deleted;
 *   - a daily copy beside the snapshot, and the list of copies to restore from;
 *   - the triggers: any local write (lib/sync-changes.ts), coming back online,
 *     coming back to the foreground, and going to the background.
 *
 * THE DRIVER AND ENGINE EDGES ARE DYNAMIC ON PURPOSE (plans/155 task 3.3). What stays
 * static below is only what boot already carries anyway (i18n, feature-flags, the tiny
 * provider-connections + sync-config + sync-changes modules, instance-choice);
 * everything else loads on demand. main.ts imports this file statically for
 * `initSyncAutoPush` + `maybeApplyNewerAtBoot`, so this module IS the boot path - and
 * a single static `import` here re-anchors whatever it names onto the entry's
 * modulepreload set, where it downloads and parses before first paint whether or not
 * the user has ever configured sync. Measured on the 2026-08-25 build, the static
 * edges this file used to carry were:
 *   - the four sync drivers: google-drive 2.9 + s3-send 2.0 + dropbox-send 1.9 +
 *     nextcloud-send 1.6 KB gz, plus provider-auth 1.7 behind google-drive;
 *   - sync-engine → data-transfer → lib/zip → fflate: the fflate worker build alone is
 *     7.9 KB gz, plus data-transfer 2.4, lib/bundle 0.7 and lib/zip 0.4.
 * ~21 KB gz of cloud plumbing on the critical path of a first visit that has no cloud.
 * Both clusters are now behind `await import(...)` at their real point of use. Keep it
 * that way: re-adding a top-level import of a driver or of sync-engine silently puts
 * the whole subtree back (this is exactly how `nextcloud-send` survived task 3.3's
 * first pass, which only lazied `send-targets-builtin.ts`).
 */

import { t, tRaw } from '../i18n.ts';
import { connectorEnabled } from '../feature-flags.ts';
import { getConnection, hasConnection } from './provider-connections.ts';
import type { SyncRemote, SnapshotMeta } from './sync-remote.ts';
import type { BackupDeps } from './sync-engine.ts';
import {
  chooseSyncHome, countLocalChange, getSyncBase, getSyncConfig, saveInStep, saveSyncBase, saveSyncConfig, saveSyncResult, syncDeviceId, syncStateOf, type SyncConfig,
} from './sync-config.ts';
import { noteLocalChange, onLocalChange, quietLocalChanges } from './sync-changes.ts';
import { isTauriMobileShell, isTauriShell } from './instance-choice.ts';
import { clearSignal } from './clear-signal.ts';

/** The sync engine's module type, for the return/handle types below. `typeof import()`
 *  in TYPE position is erased by tsc - it creates no runtime edge, unlike a top-level
 *  `import type` list that a later refactor can quietly turn into a value import. */
type SyncEngine = typeof import('./sync-engine.ts');
type SyncScheduler = ReturnType<SyncEngine['makeSyncScheduler']>;

/**
 * Where a copy lives in the person's store: the sync snapshot, one of the seven daily
 * copies, or one of this device's own safety copies (plans/138 Tier D, WP-S3):
 *
 *   before-apply    this device, before it took a synced copy;
 *   before-restore  this device, before it went back to an earlier copy;
 *   replaced        the synced copy, before this device replaced that copy.
 *
 * The safety copies carry the device's id in their name. With one file for all devices,
 * a routine apply on the laptop would overwrite what the phone had been promised.
 * `before-apply-shared` is that one file, from older builds; it is only ever read.
 */
export type SyncSlot = 'snapshot' | `day-${number}` | 'before-apply' | 'before-restore' | 'replaced' | 'before-apply-shared';
const OWN_SLOTS: ReadonlySet<SyncSlot> = new Set(['before-apply', 'before-restore', 'replaced']);

/** The store path for a slot, per provider; undefined = the adapter's own default
 *  (the sync snapshot). Drive has no folders under drive.file, so the name is flat. */
async function slotPath(kind: string, slot: SyncSlot): Promise<string | undefined> {
  if (slot === 'snapshot') return undefined;
  const file = slot === 'before-apply-shared' ? 'before-apply' : OWN_SLOTS.has(slot) ? `${slot}-${await syncDeviceId()}` : slot;
  const name = `lolly-backup/${file}.lolly`;
  if (kind === 'gdrive') return name.replace('/', '-');
  if (kind === 'dropbox') return `/${name}`;
  return name;
}

/** Provider kinds that have a two-way SyncRemote today. Each maps to a LOADER over the
 *  existing connected credentials: the kinds (what `availableSyncProviders` enumerates)
 *  stay static and free, while the driver bytes arrive only once a remote is actually
 *  resolved. `path` points the adapter at a slot; undefined keeps its default. */
const REMOTES: Record<string, (path?: string) => Promise<SyncRemote>> = {
  s3: async (path) => (await import('./s3-send.ts')).s3SyncRemote(undefined, path),
  webdav: async (path) => (await import('./nextcloud-send.ts')).webdavSyncRemote(undefined, path),
  gdrive: async (path) => (await import('./google-drive.ts')).driveSyncRemote(undefined, path),
  dropbox: async (path) => (await import('./dropbox-send.ts')).dropboxSyncRemote(undefined, path),
  o365: async (path) => (await import('./onedrive-send.ts')).onedriveSyncRemote(undefined, path),
  icloud: async (path) => (await import('./icloud-sync.ts')).icloudSyncRemote(path),
};

/** Set by {@link readICloud}: iCloud has no saved connection to look for. */
let icloud: import('./icloud-sync.ts').ICloudState = 'unsupported';
/** Ask the app about iCloud, for the sync section. Only the phone apps are asked. */
export async function readICloud(): Promise<import('./icloud-sync.ts').ICloudState> {
  if (isTauriMobileShell()) icloud = await (await import('./icloud-sync.ts')).icloudState();
  return icloud;
}

/** The native request command in the Tauri apps caps one request body at 256 MiB
 *  (remote_fetch.rs in both Tauri shells, MAX_REQUEST_BYTES). */
const NATIVE_MAX_REQUEST_BYTES = 256 * 1024 * 1024;
const maxUploadBytes = (): number | undefined => (isTauriShell() ? NATIVE_MAX_REQUEST_BYTES : undefined);

/** Localised label per sync provider kind (aligned with the send-target labels). */
export function syncProviderLabel(kind: string): string {
  if (kind === 's3') return t('S3 bucket');
  if (kind === 'webdav') return t('Nextcloud / WebDAV');
  if (kind === 'gdrive') return t('Google Drive');
  if (kind === 'dropbox') return t('Dropbox');
  if (kind === 'o365') return t('OneDrive');
  if (kind === 'icloud') return t('iCloud');
  return kind;
}

/** The sync providers usable right now: a SyncRemote exists, its credentials are
 *  connected on this device, AND its connector kill switch is on. */
export function availableSyncProviders(): Array<{ kind: string; label: string }> {
  return Object.keys(REMOTES)
    .filter((kind) => (kind === 'icloud' ? icloud === 'ready' : connectorEnabled(kind) && hasConnection(kind)))
    .map((kind) => ({ kind, label: syncProviderLabel(kind) }));
}

/** The single resolution point for every sync path (manual and automatic), so the
 *  connector kill switch also stops a provider a previous session had configured:
 *  no remote, no push, no check. */
async function remoteFor(kind: string, slot: SyncSlot = 'snapshot'): Promise<SyncRemote | null> {
  if (clearSignal.writesBlocked()) return null;   // "Clear all my data" ran: see refuseAfterClear
  const testLoader = testRemotes.get(kind);
  if (testLoader) return refuseAfterClear(testLoader(await slotPath(kind, slot)));
  if (!connectorEnabled(kind)) return null;
  const remote = (await REMOTES[kind]?.(await slotPath(kind, slot))) ?? null;
  return remote && refuseAfterClear(remote);
}

/** Said when sync is refused in a tab that has not reloaded since a clear. */
const clearedMessage = (): string => t('Your data was cleared in another tab. Reload this tab to keep working.');

/**
 * No upload from a tab that must stop writing for "Clear all my data"
 * (lib/clear-signal.ts, plan 277 review B6). A push already under way when the
 * clear starts may have read part of the emptied database, so the check runs
 * again right before the upload, not only when the push begins.
 */
function refuseAfterClear(remote: SyncRemote): SyncRemote {
  return {
    kind: remote.kind,
    head: () => remote.head(),
    get: () => remote.get(),
    put: (bytes, opts) => (clearSignal.writesBlocked() ? Promise.reject(new Error(clearedMessage())) : remote.put(bytes, opts)),
    ...(remote.canSyncSilently ? { canSyncSilently: () => remote.canSyncSilently!() } : {}),
  };
}

/**
 * One sync at a time, across every tab of this browser. Two at once would name the same
 * revision, and the slower one would then meet the faster one's copy as if another
 * device had written there. A move to another service waits here too, so a push to the
 * old one has finished before the new one is chosen.
 */
let queue: Promise<unknown> = Promise.resolve();
/** How long a sync waits for the one before it, such as a large upload in another tab. */
const TURN_MS = 120_000;
function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (locks) {
    let started = false;
    return (locks.request('lolly-sync', { signal: AbortSignal.timeout(TURN_MS) }, () => { started = true; return work(); }) as Promise<T>)
      .catch((err) => { throw started ? err : new Error(t('Another sync is still running. Try again when it is done.')); });
  }
  const mine = queue.then(work, work);
  queue = mine.catch(() => {});
  return mine;
}

/** Which account, bucket or folder of a service this device is connected to, or '' when
 *  that cannot be told. Kept on this device only, beside the connection it is read from. */
async function homeIdOf(kind: string): Promise<string> {
  if (kind === 'icloud') return (await import('./icloud-sync.ts')).icloudAccount();
  const conn = await getConnection(kind);
  if (!conn) return '';
  const { endpoint, bucket, prefix, baseUrl, username, folder, clientId } = conn.config ?? {};
  return JSON.stringify([conn.account, endpoint, bucket, prefix, baseUrl, username, folder, clientId].map((part) => part ?? ''));
}

/** The settings for the place connected now. When the account, bucket or folder changed
 *  since the last sync, the record of that sync is dropped, so the next one is a first
 *  join: it asks, and never reads the other place's copy as a newer version. */
export async function currentSyncConfig(): Promise<SyncConfig> {
  const cfg = await getSyncConfig();
  if (!cfg.providerKind) return cfg;
  const homeId = await homeIdOf(cfg.providerKind);
  return homeId && homeId !== cfg.homeId ? chooseSyncHome(cfg.providerKind, homeId) : cfg;
}

const testRemotes = new Map<string, (path?: string) => SyncRemote>();

/** Test seam: resolve `kind` to in-memory stores (one per path) instead of a driver. */
export function setSyncRemoteForTests(kind: string, loader: ((path?: string) => SyncRemote) | null): void {
  if (loader) testRemotes.set(kind, loader); else testRemotes.delete(kind);
}

async function requireRemote(kind: string, slot: SyncSlot = 'snapshot'): Promise<SyncRemote> {
  const remote = await remoteFor(kind, slot);
  if (!remote) throw new Error(clearSignal.writesBlocked() ? clearedMessage() : t('Pick a connected provider for sync first.'));
  return remote;
}

/** Can this remote work without an interactive sign-in right now? Credential
 *  remotes omit the check (always silent); OAuth remotes answer per their token
 *  state. Used to keep the AUTO paths from popping a sign-in outside a gesture. */
async function isSilent(remote: SyncRemote): Promise<boolean> {
  return remote.canSyncSilently ? await remote.canSyncSilently() : true;
}

const megabytes = (bytes: number): number => Math.ceil(bytes / (1024 * 1024));

/** A sync that trying again will not fix (the data is too large). Automatic sync
 *  records it for the status line and stops retrying. */
export class SyncRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SyncRefusedError';
  }
}

/** A size refusal in words, or null when `err` is something else. */
async function tooLargeMessage(err: unknown): Promise<string | null> {
  const { SyncTooLargeError } = await import('./sync-engine.ts');
  if (!(err instanceof SyncTooLargeError)) return null;
  if (err.limit === 'restore-entry') {
    return t('One item is too large to sync ({size} MB; the limit is {max} MB). Remove it or keep it out of your library, then sync again.', { size: megabytes(err.bytes), max: megabytes(err.max) });
  }
  if (err.limit === 'upload') {
    return t('Your data is too large to sync from this app ({size} MB; the limit is {max} MB). Sync from a browser, or remove large items.', { size: megabytes(err.bytes), max: megabytes(err.max) });
  }
  return t('Your data is too large to sync ({size} MB; the limit is {max} MB). Remove large items, then sync again.', { size: megabytes(err.bytes), max: megabytes(err.max) });
}

/** What a push did. */
export type SyncNowResult =
  | { status: 'pushed'; meta: SnapshotMeta }
  /** Both sides already hold the same thing, so nothing was sent. */
  | { status: 'current' }
  /** The store has a newer copy and this device has nothing of its own to add:
   *  the next step is to apply it, which is not a conflict. */
  | { status: 'newer'; remote: SnapshotMeta | null }
  | { status: 'conflict'; remote: SnapshotMeta | null };

/** Keep the reason a sync failed for the status line, then pass it on. */
async function failWith(cfg: SyncConfig, err: unknown): Promise<never> {
  const refused = await tooLargeMessage(err);
  const error = refused ? new SyncRefusedError(refused) : err instanceof Error ? err : new Error(String(err));
  await saveSyncResult(cfg, { lastError: error.message });
  throw error;
}

/**
 * Keep the copy in the store before this device replaces that copy. Stops the replace
 * when it cannot be kept: the person was told they can go back to it. A copy this device
 * already synced needs no second one. `shown` is the revision the person was asked about:
 * a copy that has moved on since is not theirs to replace yet, so nothing is kept or
 * replaced and `moved` is true.
 */
async function keepReplacedCopy(cfg: SyncConfig, shown: string | undefined): Promise<{ meta: SnapshotMeta | null; moved: boolean }> {
  const remote = await requireRemote(cfg.providerKind);
  const moved = (meta: SnapshotMeta): boolean => shown !== undefined && meta.rev !== shown;
  const head = await remote.head();
  if (!head || moved(head) || head.rev === cfg.lastSyncedRev) return { meta: head, moved: !!head && moved(head) };
  const stored = await remote.get();
  if (!stored || moved(stored.meta)) return { meta: stored?.meta ?? null, moved: !!stored };
  try {
    await (await requireRemote(cfg.providerKind, 'replaced')).put(stored.bytes);
  } catch (err) {
    const reason = (err as Error)?.message ?? String(err);
    throw new Error(tRaw('Nothing was replaced: the synced copy could not be kept first. {reason}', { reason }));
  }
  return { meta: stored.meta, moved: false };
}

/**
 * Push this device's state to the configured sync home now. Refused as a conflict
 * when the synced copy changed elsewhere. Throws with a user-presentable message when
 * nothing is configured or the data is too large.
 */
export function syncNow(deps: BackupDeps): Promise<SyncNowResult> {
  return oneAtATime(() => push(deps));
}

/** The work of a push, for a caller that holds the lock. `replace` says the person chose
 *  this device's version; `shown` is the revision they were shown, and a copy that has
 *  moved on since is a new question rather than a copy to replace. */
async function push(deps: BackupDeps, { replace = false, shown }: { replace?: boolean; shown?: string | undefined } = {}): Promise<SyncNowResult> {
  const cfg = await currentSyncConfig();
  const remote = await requireRemote(cfg.providerKind);
  const engine = await import('./sync-engine.ts');
  let result: Awaited<ReturnType<SyncEngine['pushSnapshot']>>;
  try {
    let state = syncStateOf(cfg);
    if (replace) {
      const { meta, moved } = await keepReplacedCopy(cfg, shown);
      if (moved) {
        await recordConflict(cfg, meta);
        return { status: 'conflict', remote: meta };
      }
      // Push as a device that has seen the copy just kept: a device that writes in
      // between is still met as a conflict, and never overwritten.
      state = { ...state, lastSyncedRev: meta?.rev ?? null };
    } else if (!cfg.dirty && !cfg.resend && cfg.lastSyncedRev !== null && (await remote.head())?.rev === cfg.lastSyncedRev) {
      await saveSyncResult(cfg, { conflict: null, lastError: null });
      return { status: 'current' };
    }
    result = await engine.pushSnapshot(deps, remote, { state, passphrase: cfg.passphrase || undefined, maxUploadBytes: maxUploadBytes() });
  } catch (err) { return failWith(cfg, err); }
  if (result.status === 'conflict') {
    if (!replace && !cfg.dirty && cfg.lastSyncedRev !== null) {
      await saveSyncResult(cfg, { lastError: null });
      return { status: 'newer', remote: result.remote };
    }
    await recordConflict(cfg, result.remote);
    return result;
  }
  await saveSyncBase(result.ids);
  await saveInStep(cfg, result.state);
  // A daily copy beside the snapshot. Best-effort: the push already succeeded.
  const kind = cfg.providerKind;
  const slots = new Map<number, SyncRemote>();
  for (let day = 1; day <= engine.DAILY_SLOTS; day++) {
    const slotRemote = await remoteFor(kind, `day-${day}`);
    if (slotRemote) slots.set(day, slotRemote);
  }
  try {
    await engine.writeDailyCopy(result.bytes, result.meta, (day) => slots.get(day)!);
  } catch (err) {
    console.warn('Sync: the daily copy was not written:', err);
  }
  return { status: 'pushed', meta: result.meta };
}

async function recordConflict(cfg: SyncConfig, remote: SnapshotMeta | null): Promise<void> {
  const known = cfg.conflict?.rev === remote?.rev;
  await saveSyncResult(cfg, {
    conflict: remote ?? { rev: '', updatedAt: '', size: 0 },
    lastError: null,
    ...(known ? {} : { conflictCount: (cfg.conflictCount ?? 0) + 1 }),
  });
}

/** Is there a snapshot in the cloud this device hasn't written or applied? Cheap
 *  (head only). Returns {hasNewer:false} when no provider is configured. */
export async function checkNewer(): Promise<{ hasNewer: boolean; meta: SnapshotMeta | null }> {
  const cfg = await currentSyncConfig();
  const remote = await remoteFor(cfg.providerKind);
  if (!remote) return { hasNewer: false, meta: null };
  const { checkForNewer } = await import('./sync-engine.ts');
  return checkForNewer(remote, syncStateOf(cfg));
}

/**
 * The first-join question (WP-S1): this device has never synced with the chosen
 * store, and the store already holds a copy. Returns that copy's meta, or null
 * when there is nothing to ask.
 */
export async function existingCopyForFirstJoin(): Promise<SnapshotMeta | null> {
  const cfg = await currentSyncConfig();
  if (cfg.lastSyncedRev !== null) return null;
  const remote = await remoteFor(cfg.providerKind);
  return remote ? remote.head() : null;
}

/** How an apply treats this device. 'sync' is the normal case: remove only what
 *  another device deleted, and take the copy's profile record. 'merge' adds and
 *  updates only, and merges the profile record: the folders, favourites,
 *  templates and settings on this device stay (a first join, plans/277 P7). 'all'
 *  makes this device match the copy exactly (restoring an earlier copy). */
export type ApplyMode = 'sync' | 'merge' | 'all';

/** This device changed after a routine apply began, so the person has a choice to make. */
class ChangedMeanwhile extends Error {}

/** How often the safety copy is made again because the person kept editing. */
const UNDO_ATTEMPTS = 3;

/**
 * Download a copy and apply it to this device, after saving this device to one of its
 * safety slots. Throws with a user-presentable message on any failure, with
 * this device unchanged. Callers reload the page afterwards. `undo: null` saves nothing:
 * only for a repeat of an apply that already did. `routine` stops with ChangedMeanwhile
 * when this device has work of its own by the time the copy would be written. `from` in
 * the answer is the config as it was when this device was saved, for `saveInStep`.
 */
async function applyFrom(deps: BackupDeps, slot: SyncSlot, mode: ApplyMode, undo: SyncSlot | null, routine = false): Promise<Awaited<ReturnType<SyncEngine['pullAndApply']>> & { from: SyncConfig }> {
  const cfg = await currentSyncConfig();
  let from = cfg;
  const remote = await requireRemote(cfg.providerKind, slot);
  const undoSlot = undo && await requireRemote(cfg.providerKind, undo);
  const engine = await import('./sync-engine.ts');
  const base = await getSyncBase();
  const replace = mode === 'all' ? 'all' as const
    : mode === 'sync' && cfg.lastSyncedRev !== null && base ? { removable: base } : undefined;
  const opts = { passphrase: cfg.passphrase || undefined, maxUploadBytes: maxUploadBytes() };
  const profile = mode === 'merge' ? 'merge' as const : 'replace' as const;
  const stopped = (reason: string): Error => new Error(isTauriShell()
    ? tRaw('Nothing was changed: this device could not be saved to your sync home first. {reason}', { reason })
    : tRaw('Nothing was changed: this browser’s data could not be saved to your sync home first. {reason}', { reason }));
  let resume: (() => void) | null = null;
  const beforeApply = async (): Promise<void> => {
    for (let attempt = 1; undoSlot; attempt++) {
      from = await getSyncConfig();
      try {
        await engine.saveCopy(deps, undoSlot, opts);
      } catch (err) {
        throw stopped((await tooLargeMessage(err)) ?? (err as Error)?.message ?? String(err));
      }
      const now = await getSyncConfig();
      if (routine && now.dirty) throw new ChangedMeanwhile();
      // An edit made during that upload is not in the safety copy yet.
      if (now.changes === from.changes) break;
      if (attempt === UNDO_ATTEMPTS) throw stopped(t('Your work was still changing. Try again in a moment.'));
    }
    resume = quietLocalChanges();
  };
  try {
    return { ...await engine.pullAndApply(deps, remote, { ...opts, replace, profile, beforeApply }), from };
  } catch (err) {
    if (err instanceof ChangedMeanwhile) throw err;
    return await failWith(cfg, err);
  } finally { (resume as (() => void) | null)?.(); }
}

/** What an apply did. On a conflict nothing changed here, and the person has a choice to
 *  make. After 'applied' the page must reload, because its views hold the old state. */
export type ApplyResult = { status: 'applied' } | { status: 'conflict' };

/**
 * Apply the synced copy to this device. A device with changes of its own is not
 * overwritten unless `useSynced` says the person chose the synced copy; without
 * it, the conflict is recorded and the call reports that instead.
 */
export function applyNewer(deps: BackupDeps, { useSynced = false }: { useSynced?: boolean } = {}): Promise<ApplyResult> {
  return oneAtATime(async () => {
    const cfg = await currentSyncConfig();
    const ask = async (): Promise<ApplyResult> => {
      await recordConflict(cfg, (await checkNewer()).meta);
      return { status: 'conflict' };
    };
    if (!useSynced && (cfg.dirty || cfg.lastSyncedRev === null)) return ask();
    try {
      const { state, ids, from } = await applyFrom(deps, 'snapshot', 'sync', 'before-apply', !useSynced);
      await saveSyncBase(ids);
      await saveInStep(from, state);
      return { status: 'applied' };
    } catch (err) {
      if (err instanceof ChangedMeanwhile) return ask();
      throw err;
    }
  });
}

/** How often a join takes the store's copy again when another device writes in between. */
const JOIN_ATTEMPTS = 3;

/**
 * First join, "Bring it here": add the synced copy to this device without removing
 * anything (folders, favourites, templates and Trash are merged, and this device's
 * settings stay), then push, so the store also gets what only this device had. When
 * another device writes between the two, its copy is merged the same way. Once a copy is
 * here the join is done: a push that fails stays waiting for automatic sync, and a copy
 * that keeps moving on is the open choice in the service's row.
 */
export function joinBringHere(deps: BackupDeps): Promise<ApplyResult> {
  return oneAtATime(async () => {
    for (let attempt = 1; attempt <= JOIN_ATTEMPTS; attempt++) {
      const first = attempt === 1;
      const got = await applyFrom(deps, 'snapshot', 'merge', first ? 'before-apply' : null).catch((err) => {
        if (first) throw err;
        return null;
      });
      if (!got) break;
      await saveSyncBase(got.ids);
      await saveInStep(got.from, got.state);
      await countLocalChange();   // what only this device had is not in the store yet
      const sent = await push(deps).catch(() => null);
      if (sent?.status !== 'conflict') break;
    }
    return { status: 'applied' };
  });
}

/** "Keep this device": replace the synced copy the person was shown with this device.
 *  The replaced copy is kept first. A copy that changed since is a new choice. */
export function keepThisDevice(deps: BackupDeps): Promise<SyncNowResult> {
  return oneAtATime(async () => push(deps, { replace: true, shown: (await currentSyncConfig()).conflict?.rev || undefined }));
}

/**
 * Turn sync on through `kind`. The service is reached first, so a place that is offline
 * or refuses the sign-in never costs the one that works.
 */
export function startSync(kind: string): Promise<SyncConfig> {
  return oneAtATime(async () => {
    await (await requireRemote(kind)).head();
    await chooseSyncHome(kind, await homeIdOf(kind));
    return saveSyncConfig({ enabled: true, lastError: null });
  });
}

/** Save the passphrase. After a change the synced copy is sent again under the new one,
 *  even when no work changed. It is not a change to the person's work: the second device
 *  gets the passphrase in order to open a copy, and must not be asked what to keep. */
export async function saveSyncPassphrase(passphrase: string): Promise<void> {
  if (((await getSyncConfig()).passphrase ?? '') !== passphrase) await saveSyncConfig({ passphrase, resend: true });
}

/** How sync is doing: 'on', or the one thing that keeps it from running. */
export type SyncHealth = 'off' | 'on' | 'choose' | 'sign-in' | 'failed';

export async function syncHealth(cfg: SyncConfig): Promise<SyncHealth> {
  if (!cfg.enabled || !cfg.providerKind) return 'off';
  if (cfg.conflict) return 'choose';
  // iCloud signs in with the device; every other service has a saved connection.
  if (cfg.providerKind !== 'icloud' && cfg.providerKind in REMOTES && !(await getConnection(cfg.providerKind))) return 'sign-in';
  const remote = await remoteFor(cfg.providerKind);
  if (!remote || !(await isSilent(remote))) return 'sign-in';
  return cfg.lastError ? 'failed' : 'on';
}

/** One copy the person can restore from. */
export interface RestorePoint {
  slot: SyncSlot;
  meta: SnapshotMeta;
}

/** The daily copies and this device's safety copies that exist in the store, newest first. */
export async function listRestorePoints(): Promise<RestorePoint[]> {
  const cfg = await currentSyncConfig();
  const { DAILY_SLOTS } = await import('./sync-engine.ts');
  const slots: SyncSlot[] = [...OWN_SLOTS, 'before-apply-shared'];
  for (let day = 1; day <= DAILY_SLOTS; day++) slots.push(`day-${day}`);
  // A slot that does not exist answers null; a store that cannot be reached throws,
  // and that must reach the person rather than read as "no earlier copies".
  const found = await Promise.all(slots.map(async (slot) => {
    const remote = await requireRemote(cfg.providerKind, slot);
    const meta = await remote.head();
    return meta ? { slot, meta } : null;
  }));
  return found
    .filter((p): p is RestorePoint => p !== null)
    .sort((a, b) => (Date.parse(b.meta.updatedAt) || 0) - (Date.parse(a.meta.updatedAt) || 0));
}

/**
 * Make this device match an earlier copy, then make that the synced copy. This device
 * is saved first, in a slot other than the one being restored, so neither is lost when
 * the restore stops part way. Once the copy is here the restore is done: an upload that
 * fails is left to automatic sync, because a second restore would save the restored
 * state over the work it replaced.
 */
export function restoreFrom(deps: BackupDeps, slot: SyncSlot): Promise<ApplyResult> {
  return oneAtATime(async () => {
    const cfg = await currentSyncConfig();
    await applyFrom(deps, slot, 'all', slot === 'before-restore' ? 'before-apply' : 'before-restore');
    await saveSyncResult(cfg, { conflict: null, lastError: null });
    await countLocalChange();
    await push(deps, { replace: true }).catch(() => null);
    return { status: 'applied' };
  });
}

// ── Automatic sync ─────────────────────────────────────────────────────────────

/** Debounce window for coalescing a burst of edits into one push. The apps get a
 *  shorter one: a phone gives a backgrounded app only seconds (Tier D, R6). */
const PUSH_DEBOUNCE_MS = 8000;
const APP_PUSH_DEBOUNCE_MS = 2000;

let scheduler: SyncScheduler | null = null;
/** In flight or settled `armScheduler()` load, so the engine is fetched at most once. */
let arming: Promise<void> | null = null;
/** Set by initSyncAutoPush; also the "auto-push is wired" flag. */
let getBackupDeps: (() => BackupDeps) | null = null;
/** A change arrived while the engine was still loading - replayed on arrival, so the
 *  very first edit of a session can't fall through the lazy-load window. */
let dirtyBeforeArmed = false;
/** One notice per visit is enough; the service's row keeps the state. */
let noticeShown = false;
let unsubscribe: (() => void) | null = null;

/** Say once per visit that sync waits for the person: a choice, or a sign-in that ended. */
async function showWaiting(why: 'choose' | 'sign-in', kind: string): Promise<void> {
  if (noticeShown || typeof document === 'undefined') return;
  noticeShown = true;
  const { showSyncConflictNotice, showSyncSignInNotice } = await import('./sync-apply-prompt.ts');
  if (why === 'choose') showSyncConflictNotice();
  else showSyncSignInNotice(syncProviderLabel(kind), kind, kind === 'icloud' ? await readICloud() : undefined);
}

/** One automatic push, with every outcome recorded for the status line. */
async function autoPush(getDeps: () => BackupDeps): Promise<void> {
  // Read inside the lock: a manual sync that just finished may have sent this already.
  const waiting = await oneAtATime(async () => {
    const cfg = await getSyncConfig();
    if (!cfg.enabled || !cfg.dirty || cfg.conflict) return null;
    const remote = await remoteFor(cfg.providerKind);
    // Never pop a sign-in outside a user gesture.
    if (!remote || !(await isSilent(remote))) return { why: 'sign-in' as const, kind: cfg.providerKind };
    // A device that never synced with this store must not overwrite a copy there;
    // the push turns that into a conflict, which the notice then explains.
    try {
      const result = await push(getDeps());
      return result.status === 'conflict' ? { why: 'choose' as const, kind: cfg.providerKind } : null;
    } catch (err) {
      if (err instanceof SyncRefusedError) return null;  // retrying will not help; the status says why
      throw err;                                         // network or server trouble: retry later
    }
  });
  if (waiting) await showWaiting(waiting.why, waiting.kind);
}

/**
 * Build the debounced scheduler, pulling sync-engine (and, behind it, data-transfer +
 * fflate) in on demand. Called from the FIRST local change, not from boot: with
 * nothing dirty there is nothing to push, so a visit that never edits anything never
 * pays for the backup/zip stack at all. Idempotent and safe to call concurrently.
 */
function armScheduler(): Promise<void> {
  const getDeps = getBackupDeps;
  if (!getDeps) return Promise.resolve();
  arming ??= (async () => {
    const { makeSyncScheduler, RETRY_DELAYS_MS } = await import('./sync-engine.ts');
    // A reset (tests) or re-wire that happened while the engine was loading wins: arming
    // a scheduler over deps nobody holds any more would push stale state.
    if (scheduler || getDeps !== getBackupDeps) return;
    scheduler = makeSyncScheduler(() => autoPush(getDeps),
      isTauriShell() ? APP_PUSH_DEBOUNCE_MS : PUSH_DEBOUNCE_MS,
      { onError: (err) => console.warn('Sync push failed:', err), retryDelays: RETRY_DELAYS_MS });
    if (dirtyBeforeArmed) { dirtyBeforeArmed = false; scheduler.notifyChange(); }
  })();
  return arming;
}

/** Push now if this device has changes waiting (foreground, back online). */
async function pushIfWaiting(): Promise<void> {
  const cfg = await getSyncConfig();
  if (!cfg.enabled || !cfg.dirty || cfg.conflict) return;
  await armScheduler();
  await scheduler?.flush();
}

/** Flush whatever is pending on app-background/close. Returns immediately - without
 *  loading anything - when nothing has been marked dirty this session. */
async function flushPending(): Promise<void> {
  if (!scheduler && !arming) return;
  await arming;
  await scheduler?.flush();
}

/** Back on screen or back online: send what waits here, or look for newer work from
 *  another device before the person starts to edit an older version. */
let lastCheck = 0;
const CHECK_EVERY_MS = 60_000;
async function catchUp(): Promise<void> {
  await pushIfWaiting();
  if (!getBackupDeps || Date.now() - lastCheck < CHECK_EVERY_MS) return;
  await offerNewer(getBackupDeps(), true);
}

function onChange(): void {
  void countLocalChange().catch(() => {});
  if (scheduler) { scheduler.notifyChange(); return; }
  if (!getBackupDeps) return;
  dirtyBeforeArmed = true;
  void armScheduler();
}

/**
 * Wire automatic sync once at boot. `getDeps` returns the live backup deps (host +
 * storage). A local change → a debounced push; going to the background flushes it;
 * coming back to the foreground or back online pushes changes that are still
 * waiting. Every push re-reads the config and does nothing while sync is off or a
 * conflict is open, so enabling/disabling needs no re-wiring.
 */
export function initSyncAutoPush(getDeps: () => BackupDeps): void {
  if (getBackupDeps) return; // idempotent (re-entrant boot / HMR)
  getBackupDeps = getDeps;
  unsubscribe = onLocalChange(onChange);

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      void (document.hidden ? flushPending() : catchUp());
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => { void flushPending(); });
    window.addEventListener('online', () => { void catchUp(); });
    // The mobile apps send these when the app leaves or returns to the screen
    // (shells/tauri-mobile/src-tauri/src/lib.rs), where visibilitychange may not
    // fire. Waiting changes, whether from this visit or an earlier one, go now,
    // while the app may still run.
    window.addEventListener('lolly:app-suspended', () => { void pushIfWaiting(); });
    window.addEventListener('lolly:app-resumed', () => { void catchUp(); });
  }
  // Changes left waiting by an earlier visit (offline, closed too soon).
  void getSyncConfig().then((cfg) => {
    if (cfg.enabled && cfg.dirty && !cfg.conflict) {
      dirtyBeforeArmed = true;
      void armScheduler();
    }
  }).catch(() => {});
}

/** Signal that the user's state changed. The bridge reports its own writes
 *  (lib/sync-changes.ts); this stays for the few changes that bypass it. */
export function markSyncDirty(): void {
  noteLocalChange();
}

/** The newer copy already offered in this visit, so each one is offered once. */
let offered: string | null = null;

/**
 * If sync is on and another device left a NEWER copy, offer to apply it. A device with
 * changes of its own gets the conflict notice instead, and so does one whose choice from
 * an earlier visit is still open, because sync stays paused until that choice is made.
 * Best-effort and non-blocking; a copy that cannot be opened sends the person to the
 * service's row, which says why. Applying reloads so the new state is live everywhere.
 * `inUse` is for a check while Lolly is already open: the offer is then a line the person
 * can leave alone, because they may be in the middle of a piece of work.
 */
async function offerNewer(deps: BackupDeps, inUse = false): Promise<void> {
  lastCheck = Date.now();
  let newer: { hasNewer: boolean; meta: SnapshotMeta | null };
  let cfg: SyncConfig;
  try {
    cfg = await currentSyncConfig();
    if (!cfg.enabled) return;
    if (cfg.conflict) { await showWaiting('choose', cfg.providerKind); return; }
    const remote = await remoteFor(cfg.providerKind);
    if (!remote || !(await isSilent(remote))) { await showWaiting('sign-in', cfg.providerKind); return; }
    // Behind a push that is still running, the store's own answer would look like news.
    newer = await oneAtATime(() => checkNewer());
    cfg = await getSyncConfig();
  } catch { return; }
  if (!newer.hasNewer || !newer.meta || newer.meta.rev === offered) return;
  if (cfg.dirty || cfg.lastSyncedRev === null) {
    await recordConflict(cfg, newer.meta);
    await showWaiting('choose', cfg.providerKind);
    return;
  }
  offered = newer.meta.rev;
  const { promptSyncApply, showNewerNotice } = await import('./sync-apply-prompt.ts');
  const ask = (): Promise<void> => promptSyncApply(() => applyNewer(deps));
  if (inUse) showNewerNotice(() => { void ask(); }); else await ask();
}

/** Boot touchpoint: see {@link offerNewer}. */
export const maybeApplyNewerAtBoot = (deps: BackupDeps): Promise<void> => offerNewer(deps);

/** Test seam: drop the scheduler so initSyncAutoPush can be re-armed. */
export function resetSyncServiceForTests(): void {
  scheduler?.cancel();
  scheduler = null;
  arming = null;
  getBackupDeps = null;
  dirtyBeforeArmed = false;
  noticeShown = false;
  offered = null;
  lastCheck = 0;
  queue = Promise.resolve();
  unsubscribe?.();
  unsubscribe = null;
}
