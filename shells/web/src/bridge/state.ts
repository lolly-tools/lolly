// SPDX-License-Identifier: MPL-2.0
/**
 * StateAPI - saved tool states.
 *
 * Stored per-slot in IndexedDB. The slot key is user-facing (they name their
 * saves); the toolId/version are recorded for forward compatibility - when a
 * tool bumps a major version, the runtime can decide whether to migrate or
 * warn the user.
 */

import { tabOr } from '../lib/design-system/tab-system.ts';
import { indexSavedWork } from './history-index.ts';
import { sessionEmojiStamp, sessionRightsDecisions, sessionRetainedPackage, sessionVersionStamp, migrateSessionRecord, sessionPreviewRef } from '../../../../engine/src/session-record.ts';
import type { SessionEmojiStamp } from '../../../../engine/src/session-record.ts';
import type { RetainedPackageStateV1 } from '@lolly-tools/core/outcome-v1';
import { pictureDataUrl } from '../../../../engine/src/session-preview.ts';
import type { IDBPDatabase } from 'idb';
import {
  PREVIEW_BLOBS, STATE_LIST, hasPreviewStores, isPrepared, preparePicture, scopeFor, readPictureRow, blobOfRow, dataUrlOfRow,
  type PictureInput, type PreparedPicture, type SessionPreviewRef,
} from './preview-store.ts';
import { putStateRecord, deleteStateRecord, recordDataUrl, leanList, leanSizes, type StateListRow } from './state-rows.ts';
import {
  accountScopeKey,
  currentAccountScope,
  currentAccountScopeKey,
  isAccountScopeAuthorised,
  type AccountScopeIdentity,
} from '../lib/account-scope.ts';
import type { RightsDecisionV1 } from '@lolly-tools/core/rights-v1';
import type { StateAPI, StateEntry } from '@lolly-tools/core/host-v1';
import type { RevisionHistoryAPI, RevisionStore } from './revision-history.ts';

/** The saved payload: input values plus the runtime's `__`-prefixed markers. */
export interface SavedStateData {
  __toolArtifact?: string;
  __designTool?: import('@lolly-tools/core/design-tool-v1').DesignToolDraftV1;
  __toolId?: string;
  __toolVersion?: string;
  __label?: string;
  __export_filename?: string;
  /** Every other key is a persisted input value (written from the live model). */
  [inputId: string]: unknown;
}

export interface StateRecord {
  slot: string;
  toolId: string | undefined;
  toolVersion: string | undefined;
  label: string | undefined;
  data: SavedStateData;
  /** The picture as a data URL: what every record carried before session format 5,
   *  and what a record still carries where the preview store is missing. A record
   *  with a `preview` reference has none. */
  thumb: string | null;
  /** The picture by reference into the preview store (session format 5, plan 373). */
  preview?: SessionPreviewRef;
  updatedAt: string;
  /** First-save time, preserved across re-saves (save() rewrites updatedAt but
   *  carries this forward) - the "Date added" sort key. Optional: rows written
   *  before it existed have none; readers fall back to the slot's minted
   *  timestamp (`<toolId>:<Date.now()>`) and then updatedAt. */
  createdAt?: string;
  documentId?: string;
  openedAt?: string;
  historyKey?: string[];
  /** Record-layout version + the engine that wrote it (see engine/session-record.ts).
   *  Optional so records written before versioning still type-check on read. */
  formatVersion?: number;
  engineVersion?: string;
  /** Which design system the session was made with (plans/186 section 3.8) - the
   *  active record's id and label at save time. Optional: rows written before
   *  this existed, and devices with no registry, have none. */
  designSystem?: { id: string; label: string };
  /** When this work was last explicitly saved (plan 277 P7): what the newer-copy
   *  rule in lib/backup-sessions.ts compares. Unlike updatedAt it does not move for
   *  a recovery draft, an automatic checkpoint, a rename or a Trash move. Absent
   *  on records written before it existed; readers fall back to updatedAt. */
  savedAt?: string;
  /** Which emoji set and brand treatment the session's text was drawn with
   *  (plans/252), as the two reserved params verbatim. Optional: a session saved
   *  before this existed, or with no set chosen, carries none and reopens on the
   *  person's own preference. */
  emoji?: SessionEmojiStamp;
  /** The licence choices and recorded permissions a person made about this
   *  document's sources (plan 253). Optional: a session with nothing to decide,
   *  and every session saved before this existed, carries none. */
  rightsDecisions?: RightsDecisionV1[];
  /** Preserved unknown manifest keys and zip parts from an opened .lolly archive. */
  retainedPackage?: RetainedPackageStateV1;
  /** Account/organisation scope active when this session was saved (strict isolation). */
  accountScope?: string;
}

/**
 * The emoji stamp the next save writes. One mounted tool at a time, so one
 * holder, set by the tool view when the chosen set changes and cleared on
 * unmount. A registration rather than a database read (the design-system stamp's
 * shape) because this is DOCUMENT state: only the view that is editing the
 * document knows what it chose.
 */
let emojiStampSource: SessionEmojiStamp | null = null;

/** Record the set the current document is drawn with, or clear it with null. */
export function setSessionEmojiStamp(stamp: SessionEmojiStamp | null): void {
  emojiStampSource = stamp?.emoji ? { ...stamp, emojifx: stamp.emojifx ?? '' } : null;
}

/** The licence decisions the next save writes, registered the same way and for
 *  the same reason: only the view editing the document knows what was chosen. */
let rightsDecisionSource: RightsDecisionV1[] | null = null;

/** Record the decisions made about this document's sources, or clear them with null. */
export function setSessionRightsDecisions(decisions: readonly RightsDecisionV1[] | null): void {
  rightsDecisionSource = decisions?.length ? decisions.map((decision) => ({ ...decision })) : null;
}

let retainedPackageSource: RetainedPackageStateV1 | null = null;

/** Stage retained package parts and manifest extras for the next session save. */
export function setSessionRetainedPackage(retained: RetainedPackageStateV1 | null): void {
  retainedPackageSource = retained ? structuredClone(retained) : null;
}

/** Where migrateSessionRecord reports a record from a newer app build. */
function stateLog(level: 'warn' | 'info', message: string, meta?: Record<string, unknown>): void {
  (level === 'warn' ? console.warn : console.info)(`[lolly:state] ${message}`, meta ?? '');
}

/** The slice of the idb database this API touches (the 'state' object store). */
export interface StateDb {
  put(store: 'state', record: StateRecord): Promise<unknown>;
  get(store: 'state', slot: string): Promise<StateRecord | undefined>;
  /** The two reads the design-system stamp makes (plans/186); both optional on a
   *  narrow test stub, which then saves unstamped records as before. */
  get(store: 'profile' | 'design-systems', key: string): Promise<unknown>;
  getAll(store: 'state'): Promise<StateRecord[]>;
  delete(store: 'state', slot: string): Promise<void>;
}

/** One row of `list()`. `thumb` is a legacy data URL, set only for a record whose
 *  picture has not moved into the preview store yet; `preview` is the reference
 *  the reader resolves (components/preview-image.ts). */
export type StateListEntry = StateEntry & {
  filename: string | null;
  thumb: string | null;
  preview?: SessionPreviewRef;
  createdAt?: string;
  openedAt?: string;
  savedAt?: string;
  designSystem?: { id: string; label: string };
  member?: string;
  /** Account/organisation scope stamped at save time for strict Resume isolation. */
  accountScope?: string;
};

/** The web shell's state surface: HostV1's StateAPI plus shell extensions. */
export interface WebStateAPI extends StateAPI {
  /** Device-only metadata, excluded from session lists and session transfers. */
  renderRecipes?: import('../lib/render-recovery.ts').RecipeStore;
  /** Device-local history. Absent for ephemeral guests and native drivers until
   * they implement an atomic revision transaction. Never inferred from shell type. */
  history?: RevisionHistoryAPI;
  /** Save a session. `picture` is the session's picture: prepared bytes from the
   *  preview writer, a reference to a picture already stored (a copy, a rename), or
   *  a data URL (an import, an older caller). Left out or null, the record keeps the
   *  picture it had when the work is unchanged (a rename) and drops it when the work
   *  changed, so a tile never shows an old picture for new work. */
  save(slot: string, data: SavedStateData, picture?: PictureInput): Promise<void>;
  /** A save that keeps the session's own save time instead of stamping now: a
   *  backup import writes restored work through this, so the newer-copy rule
   *  (lib/backup-sessions.ts) compares when the work was saved, not when it was
   *  imported. Optional; a shell without one falls back to save(). */
  restore?(slot: string, data: SavedStateData, picture: PictureInput, updatedAt: string, savedAt?: string): Promise<void>;
  load(slot: string): Promise<SavedStateData | null>;
  /** Every saved session, without its document or its picture bytes: names,
   *  times and a picture reference (plan 373). */
  list(): Promise<StateListEntry[]>;
  /** Bytes used per slot (rough: the JSON-serialised record size plus its picture). */
  sizes(): Promise<Record<string, number>>;
  /** A session's picture bytes, by its list row's reference or by slot. Null when it
   *  has none. Optional: a shell with no preview store reads `thumb` instead. */
  picture?(ref: SessionPreviewRef | { slot: string }): Promise<Blob | null>;
  /** A session's picture as the data URL a `.lolly`, a backup, device sync or beam
   *  carries: rebuilt from the stored bytes in the form the field always had. By
   *  the list row's reference (no record is read) or by slot. Optional for the
   *  same reason. */
  pictureDataUrl?(ref: SessionPreviewRef | { slot: string }): Promise<string | null>;
  /** Blob keys (id:format:version) referenced across all saved sessions -
   *  used by sync to avoid evicting on-demand blobs a session still needs. */
  _getAssetRefs(): Promise<Set<string>>;
  /** The emoji set a saved session was made with (plans/252), or null when it
   *  names none. Optional on the surface so a shell whose state lives elsewhere
   *  (the Tauri filesystem bridge) is not forced to grow one before it can. */
  emojiStamp?(slot: string): Promise<SessionEmojiStamp | null>;
  /** The licence decisions a saved session recorded (plan 253), or null when it
   *  recorded none. Optional on the surface for the same reason as the stamp above. */
  rightsDecisions?(slot: string): Promise<RightsDecisionV1[] | null>;
  retainedPackage?(slot: string): Promise<RetainedPackageStateV1 | null>;
  /** Remove every saved session this bridge holds, for "Clear all my data"
   *  (plan 277 P2). The Tauri filesystem bridge implements it over its
   *  saved-state files; the web bridge needs none, because that clear empties
   *  every IndexedDB store the app owns. */
  _clearAll?(): Promise<void>;
}

/**
 * Which design system a session was made with (plans/186 section 3.8): the
 * active record's id and label, read straight off the same database so the
 * bridge needs no host. Absent on a device with no registry yet, and never a
 * reason for a save to fail.
 */
async function activeDesignSystemStamp(db: StateDb): Promise<{ designSystem?: { id: string; label: string } }> {
  try {
    const id = tabOr(await db.get('profile', 'active-design-system'));
    if (typeof id !== 'string' || !id) return {};
    const record = await db.get('design-systems', id) as { id?: string; label?: string } | undefined;
    if (!record || typeof record.label !== 'string') return {};
    return { designSystem: { id, label: record.label } };
  } catch { return {}; }
}

/** How a write sets the record's savedAt: 'now' for an explicit save, 'carry'
 *  for a write that is not one (a recovery draft, an automatic checkpoint),
 *  'auto' for save(), which counts as a save only when the work changed, and a
 *  given time for a restore. */
type SavedAtRule = 'now' | 'carry' | 'auto' | { time: string };

/** The work a save time is about: the document without its name, so a rename
 *  (which writes `__label`, and `__export_filename` for a single-tool session)
 *  is not new work. */
export function workOf(data: unknown): string {
  if (!data || typeof data !== 'object') return JSON.stringify(data ?? null);
  const { __label: _label, __export_filename: _filename, ...work } = data as Record<string, unknown>;
  return JSON.stringify(work);
}

/** The full database the preview store and the lean list need. A narrow test stub
 *  or the memory driver lacks `transaction` and keeps the pre-373 behaviour. */
function isFullDb(db: StateDb | IDBPDatabase): db is IDBPDatabase {
  return typeof (db as Partial<IDBPDatabase>).transaction === 'function' && !!(db as Partial<IDBPDatabase>).objectStoreNames;
}
function modernDb(db: StateDb): IDBPDatabase | null {
  return isFullDb(db) && hasPreviewStores(db) && db.objectStoreNames.contains(STATE_LIST) ? db : null;
}

/** A list row as `list()` returns it: the lean row without its bookkeeping. */
function entryOf(row: StateListRow): StateListEntry {
  const { legacyThumb: _legacy, bytes: _bytes, ...entry } = row as StateListRow & { bytes?: number };
  return entry as StateListEntry;
}

/** A list row read off a whole record, the pre-373 way. */
function entryOfRecord(r: StateRecord): StateListEntry {
  const preview = sessionPreviewRef(r);
  return {
    slot: r.slot,
    toolId: r.toolId!,
    toolVersion: r.toolVersion!,
    label: r.label,
    filename: r.data?.__export_filename || null,
    thumb: preview ? null : r.thumb ?? null,
    ...(preview ? { preview } : {}),
    updatedAt: r.updatedAt,
    ...(r.createdAt ? { createdAt: r.createdAt } : {}),
    ...(r.savedAt ? { savedAt: r.savedAt } : {}),
    // When the web app last reopened this item in a tool (revision-history
    // open()). Absent for work never reopened, and on hosts that do not record
    // opens, so a caption reads "Last opened" only where one was recorded.
    ...(r.openedAt ? { openedAt: r.openedAt } : {}),
    ...(r.designSystem ? { designSystem: r.designSystem } : {}),
    ...(typeof r.data?.__member === 'string' && r.data.__member.trim() ? { member: r.data.__member.trim() } : {}),
    ...(r.accountScope ? { accountScope: r.accountScope } : {}),
  };
}

/** A picture that arrived from outside (a pack, a backup, sync, beam) and could not
 *  be kept (an SVG the sanitiser would not pass, bytes that are not a picture)
 *  leaves the session with none; it is drawn here from its own document on idle
 *  time instead (lib/preview-events.ts), so the tile does not stay empty. */
function redrawIfRefused(record: StateRecord, picture: PictureInput): void {
  if (typeof picture !== 'string' || !picture || record.preview || record.thumb || typeof document === 'undefined') return;
  void import('../lib/preview-events.ts').then(({ staleTile }) => staleTile({ slot: record.slot, toolId: record.toolId })).catch(() => {});
}

export function createStateAPI(db: StateDb, revisions?: RevisionStore): WebStateAPI {
  const full = modernDb(db);
  /** The picture a write carries, prepared before any transaction opens. Prepared
   *  bytes are stored first in a transaction of their own, so the record write can
   *  reference them, and held in memory until the save finishes (holdStaged);
   *  bytes nothing ends up referencing are swept after an hour. */
  const stagePicture = async (picture: PictureInput, holds: Array<() => void>): Promise<{ preview?: SessionPreviewRef; thumb?: string } | null> => {
    // No preview store (a database the upgrade could not reach, the memory driver):
    // the picture stays on the record as a data URL, exactly as before plan 373.
    if (!full && typeof picture === 'string') return picture ? { thumb: picture } : null;
    const prepared = await preparePicture(picture, 'received').catch(() => null);
    if (!prepared) return null;
    if (!full) return isPrepared(prepared) ? { thumb: pictureDataUrl(prepared.bytes, prepared.ref.type, prepared.form) } : null;
    if (isPrepared(prepared)) {
      const { putPictureBytes, holdStaged } = await import('./preview-store.ts');
      holds.push(holdStaged(prepared as PreparedPicture));
      const tx = full.transaction([PREVIEW_BLOBS], 'readwrite');
      await putPictureBytes(tx, prepared as PreparedPicture);
      await tx.done;
      return { preview: prepared.ref };
    }
    return { preview: prepared };
  };
  const priorMatchesScope = (prior: StateRecord | undefined, scope: AccountScopeIdentity, scopeKey: string): boolean => {
    if (!prior) return true;
    if (prior.accountScope) return prior.accountScope === scopeKey;
    return isAccountScopeAuthorised(undefined, scope);
  };
  /** Read an existing record fail-closed: an unreadable store returns `{ ok: false }`
   *  instead of pretending the slot is empty. */
  const readPriorFailClosed = async (slot: string): Promise<{ ok: true; prior: StateRecord | undefined } | { ok: false }> => {
    try {
      return { ok: true, prior: await db.get('state', slot) };
    } catch {
      return { ok: false };
    }
  };
  const makeRecord = async (
    slot: string,
    data: SavedStateData,
    picture: PictureInput,
    at?: string,
    saved: SavedAtRule = 'auto',
    holds: Array<() => void> = [],
  ): Promise<{ record: StateRecord; scope: AccountScopeIdentity; scopeKey: string } | null> => {
    // Capture the active account/org scope BEFORE any async work so a sign-out or
    // account switch mid-save can never stamp or overwrite another account's slot.
    const capturedScope = currentAccountScope();
    const capturedScopeKey = accountScopeKey(capturedScope);
    const read = await readPriorFailClosed(slot);
    if (!read.ok) return null;
    const prior = read.prior;
    if (!priorMatchesScope(prior, capturedScope, capturedScopeKey)) return null;
    if (currentAccountScopeKey() !== capturedScopeKey) return null;
    const now = at ?? new Date().toISOString();
    const priorSaved = prior ? prior.savedAt ?? prior.updatedAt : undefined;
    const sameWork = !!prior && workOf(prior.data) === workOf(data);
    const savedAt = typeof saved === 'object' ? saved.time
      : saved === 'now' ? now
        : saved === 'carry' ? priorSaved
          : sameWork ? priorSaved : now;
    // The picture: the one given, else the prior record's when the work is the same
    // (a rename, a re-save of unchanged work), else none until a capture attaches one.
    const given = picture === undefined || picture === null ? null : await stagePicture(picture, holds);
    const carried = !given && sameWork && prior
      ? (sessionPreviewRef(prior) ? { preview: sessionPreviewRef(prior)! } : prior.thumb ? { thumb: prior.thumb } : null)
      : null;
    const pictureFields = given ?? carried;
    const dsStamp = await activeDesignSystemStamp(db);
    if (currentAccountScopeKey() !== capturedScopeKey) return null;
    const record: StateRecord = { slot, toolId: data.__toolId, toolVersion: data.__toolVersion, label: data.__label,
      data, thumb: pictureFields?.thumb ?? null, ...(pictureFields?.preview ? { preview: pictureFields.preview } : {}),
      updatedAt: now, createdAt: prior?.createdAt ?? now, openedAt: prior?.openedAt,
      ...(savedAt ? { savedAt } : {}),
      ...sessionVersionStamp(), ...dsStamp,
      // Carried from the prior record when nothing is mounted (a save from the
      // Projects view re-writes a session this tab never opened), so re-saving
      // never quietly strips the set the work was drawn with.
      ...(emojiStampSource ? { emoji: emojiStampSource } : prior?.emoji ? { emoji: prior.emoji } : {}),
      // Carried from the prior record for the same reason as the stamp above: a
      // re-save from a view that is not editing this document must not quietly
      // drop the licence choice someone made in it.
      ...(rightsDecisionSource ? { rightsDecisions: rightsDecisionSource }
        : prior?.rightsDecisions ? { rightsDecisions: prior.rightsDecisions } : {}),
      ...(retainedPackageSource ? { retainedPackage: retainedPackageSource }
        : prior?.retainedPackage ? { retainedPackage: prior.retainedPackage } : {}),
      accountScope: capturedScopeKey };
    return { record, scope: capturedScope, scopeKey: capturedScopeKey };
  };
  /** Write a record with no history: verify ownership atomically inside the write
   *  transaction right before putStateRecord so concurrent cross-account writes cannot race. */
  const writePlain = async (record: StateRecord, scope: AccountScopeIdentity, scopeKey: string): Promise<boolean> => {
    if (!full) {
      const latest = await readPriorFailClosed(record.slot);
      if (!latest.ok || !priorMatchesScope(latest.prior, scope, scopeKey) || currentAccountScopeKey() !== scopeKey) return false;
    }
    if (!full) { await db.put('state', indexSavedWork(record)); return true; }
    const tx = full.transaction(scopeFor(full, ['state']), 'readwrite');
    const latest = await tx.objectStore('state').get(record.slot) as StateRecord | undefined;
    if (!priorMatchesScope(latest, scope, scopeKey) || currentAccountScopeKey() !== scopeKey) {
      await tx.done;
      return false;
    }
    await putStateRecord(tx, record);
    await tx.done;
    return true;
  };
  const write = async (record: StateRecord, scope: AccountScopeIdentity, scopeKey: string): Promise<boolean> => {
    if (currentAccountScopeKey() !== scopeKey) return false;
    if (revisions) {
      const latest = await readPriorFailClosed(record.slot);
      if (!latest.ok || !priorMatchesScope(latest.prior, scope, scopeKey)) return false;
      if (currentAccountScopeKey() !== scopeKey) return false;
      await revisions.replace(record);
      return true;
    }
    return writePlain(record, scope, scopeKey);
  };
  return {
    ...(full ? { renderRecipes: {
      async list(scope: string) {
        const prefix = 'render-recipe:' + scope + ':';
        return full.getAll('profile', IDBKeyRange.bound(prefix, prefix + '~'));
      },
      async put(row) { await full.put('profile', row, 'render-recipe:' + row.scope + ':' + row.id); },
      async remove(scope, id) { await full.delete('profile', 'render-recipe:' + scope + ':' + id); },
    } } : {}),
    ...(revisions ? { history: {
      ...revisions,
      // A draft or an automatic checkpoint is not a save: the record keeps its save time.
      recovery: { ...revisions.recovery, save: async (slot, data, options) => {
        const prepared = await makeRecord(slot, data, null, undefined, 'carry');
        if (!prepared || currentAccountScopeKey() !== prepared.scopeKey) {
          throw new Error('Account scope changed before draft save completed.');
        }
        return revisions.recovery.write(prepared.record, options);
      } },
      checkpoint: async (slot, data, options) => {
        const prepared = await makeRecord(slot, data, null, undefined, options.reason === 'save' ? 'now' : 'carry');
        if (!prepared || currentAccountScopeKey() !== prepared.scopeKey) {
          throw new Error('Account scope changed before checkpoint completed.');
        }
        return revisions.commit(prepared.record, options);
      },
    } satisfies RevisionHistoryAPI } : {}),
    async save(slot, data, picture = null) {
      // The picture's bytes are held until the record that points at them is written.
      const holds: Array<() => void> = [];
      try {
        const prepared = await makeRecord(slot, data, picture, undefined, 'auto', holds);
        if (!prepared) return;
        const wrote = await write(prepared.record, prepared.scope, prepared.scopeKey);
        if (wrote) redrawIfRefused(prepared.record, picture);
      } finally { for (const release of holds) release(); }
    },

    async restore(slot, data, picture, updatedAt, savedAt) {
      const at = Number.isFinite(Date.parse(updatedAt)) ? updatedAt : undefined;
      const saved = savedAt && Number.isFinite(Date.parse(savedAt)) ? savedAt : at;
      const holds: Array<() => void> = [];
      try {
        const prepared = await makeRecord(slot, data, picture, at, saved ? { time: saved } : 'auto', holds);
        if (!prepared) return;
        const wrote = await write(prepared.record, prepared.scope, prepared.scopeKey);
        if (wrote) redrawIfRefused(prepared.record, picture);
      } finally { for (const release of holds) release(); }
    },

    async load(slot) {
      const record = await db.get('state', slot);
      // Read the record's version stamps through the shared migrate-or-warn
      // branch (engine/session-record.ts) rather than reaching for `.data`
      // directly - records predating versioning migrate as v0 (a no-op today),
      // and a record written by a newer app is read as-is but reported.
      return migrateSessionRecord(record, stateLog) as SavedStateData | null;
    },

    async list() {
      if (full) {
        const lean = await leanList(full);
        if (lean) return lean.map(entryOf);
      }
      // Before the lean list is built (or with no preview store): every record, whole.
      return (await db.getAll('state')).map(entryOfRecord);
    },

    async picture(ref) {
      if (!full) return null;
      let key = 'key' in ref ? ref.key : null;
      if (!key && 'slot' in ref) key = sessionPreviewRef(await db.get('state', ref.slot).catch(() => undefined))?.key ?? null;
      if (!key) return null;
      const row = await readPictureRow(full, key);
      return row ? blobOfRow(row) : null;
    },

    async pictureDataUrl(ref) {
      if ('key' in ref) {
        const row = full ? await readPictureRow(full, ref.key) : null;
        return row ? dataUrlOfRow(row) : null;
      }
      const record = await db.get('state', ref.slot).catch(() => undefined);
      if (!record) return null;
      if (!full) return record.thumb ?? null;
      const tx = full.transaction([PREVIEW_BLOBS]);
      return recordDataUrl(tx, record);
    },

    async emojiStamp(slot) {
      // Read off the RECORD, not the saved data: the stamp is bookkeeping about
      // the document, not one of its values, so it never rides in the model.
      const record = await db.get('state', slot).catch(() => undefined);
      return sessionEmojiStamp(record);
    },

    async rightsDecisions(slot) {
      // Off the RECORD, like the stamp above: a decision is bookkeeping about
      // the document's sources, not one of the document's values.
      const record = await db.get('state', slot).catch(() => undefined);
      return sessionRightsDecisions(record);
    },

    async retainedPackage(slot) {
      const record = await db.get('state', slot).catch(() => undefined);
      return sessionRetainedPackage(record);
    },

    async delete(slot) {
      if (revisions) await revisions.delete(slot);
      else if (full) {
        const tx = full.transaction(scopeFor(full, ['state']), 'readwrite');
        await deleteStateRecord(tx, slot);
        await tx.done;
      } else await db.delete('state', slot);
    },

    async sizes() {
      if (full) {
        const sizes = await leanSizes(full);
        if (sizes) return sizes;
      }
      const all = await db.getAll('state');
      const result: Record<string, number> = {};
      for (const r of all) {
        result[r.slot] = new Blob([JSON.stringify(r)]).size;
      }
      return result;
    },

    // Returns the set of blob keys (id:format:version) referenced across all saved sessions.
    // Used by sync to avoid evicting on-demand blobs that a session still needs.
    async _getAssetRefs() {
      const { collectAssetRefs } = await import('./asset-ref-collector.ts');
      const refs = new Set<string>();
      if (full) {
        // One record at a time: a library of large documents is never held whole.
        let cursor = await full.transaction('state').store.openCursor();
        while (cursor) { collectAssetRefs((cursor.value as StateRecord).data, refs); cursor = await cursor.continue(); }
      } else for (const record of await db.getAll('state')) collectAssetRefs(record.data, refs);
      if (revisions) for (const ref of await revisions.assetRefs()) refs.add(ref);
      return refs;
    },
  };
}
