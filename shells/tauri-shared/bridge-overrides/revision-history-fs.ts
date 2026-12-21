// SPDX-License-Identifier: MPL-2.0
/**
 * Filesystem-backed local revision history for both Tauri shells.
 *
 * Implements the web bridge's `RevisionHistoryAPI` over the injected `StateFs`
 * adapter so desktop (macOS, Windows, Linux) and mobile (iOS, Android) expose
 * the same History sidebar, automatic checkpoints, recovery drafts, and visual
 * comparison workflows as the web shell.
 *
 * Storage lives under `saved-state/history/` with encoded filenames so raw
 * slots and revision ids are never used as path segments:
 *   saved-state/history/docs/<token>.json       DocumentHead per slot
 *   saved-state/history/revisions/<token>.json  RevisionEntry metadata
 *   saved-state/history/payloads/<token>.json   SavedStateData snapshot
 *   saved-state/history/previews/<token>.txt    Preview data URL
 *   saved-state/history/recovery/<token>.json   RecoveryRecord (entry + data)
 */

import { encodeFsToken, sessionVersionStamp } from '@lolly/engine';
import { assetDependency } from '../../../engine/src/asset-version.ts';
import { textFontAssetIds } from '../../../engine/src/text-assets.ts';
import { stripAssetModifiers } from '@lolly/engine';
import { pictureDataUrl } from '../../../engine/src/session-preview.ts';
import type { PictureInput } from '../../web/src/bridge/preview-store.ts';
import type { SavedStateData, StateRecord } from '../../web/src/bridge/state.ts';
import type {
  CommitResult,
  DiscardResult,
  RevisionEntry,
  RevisionHistoryAPI,
  RevisionOptions,
  RevisionPage,
  RevisionQuery,
  RevisionUsage,
} from '../../web/src/bridge/revision-history.ts';
import type { RecoveryEntry, RecoveryOptions, RecoveryRecord } from '../../web/src/bridge/revision-recovery.ts';
import type { RevisionArchive, RevisionArchiveRestoreOptions, RevisionArchiveSummary } from '../../web/src/bridge/revision-archive-format.ts';
import {
  documentVersion,
  holdsUnsavedWork,
  needsAdopt,
  savedPointer,
  type DocumentHead,
  type SavedPointer,
} from '../../web/src/bridge/revision-records.ts';
import type { StateFs } from './state-fs.ts';

const HISTORY_DIR = 'saved-state/history';
const DOCS_DIR = `${HISTORY_DIR}/docs`;
const REVS_DIR = `${HISTORY_DIR}/revisions`;
const PAYLOADS_DIR = `${HISTORY_DIR}/payloads`;
const PREVIEWS_DIR = `${HISTORY_DIR}/previews`;
const RECOVERY_DIR = `${HISTORY_DIR}/recovery`;

const DAY_MS = 86_400_000;
const RETENTION_MS = 30 * DAY_MS;

export interface FsHistoryHooks {
  /** Read the current saved-state record for a slot (null if absent). */
  readRecord(slot: string): Promise<StateRecord | null>;
  /** Write the current saved-state data while preserving any existing preview. */
  writeCurrentData(slot: string, data: SavedStateData, opts: { reason: 'automatic' | 'save' | 'recovery'; at: string; toolId: string }): Promise<void>;
  /** Update the current saved-state record's preview (when this revision is the head). */
  attachHeadPreview(slot: string, picture: PictureInput): Promise<void>;
  /** Remove the current saved-state record (used by discard on never-saved creations). */
  removeRecord(slot: string): Promise<void>;
  /** Atomic JSON writer shared with state-fs.ts. */
  writeDocument(path: string, text: string): Promise<void>;
}

export interface FsRevisionHistory extends RevisionHistoryAPI {
  /** Mark a slot as modified outside history so the next editor open adopts the state. */
  noteExternalWrite(slot: string): Promise<void>;
  /** Remove all files under saved-state/history/ (for Clear all my data). */
  clearAll(): Promise<void>;
}

function docPath(slot: string): string { return `${DOCS_DIR}/${encodeFsToken(slot)}.json`; }
function revPath(id: string): string { return `${REVS_DIR}/${encodeFsToken(id)}.json`; }
function payloadPath(id: string): string { return `${PAYLOADS_DIR}/${encodeFsToken(id)}.json`; }
function previewPath(id: string): string { return `${PREVIEWS_DIR}/${encodeFsToken(id)}.txt`; }
function recoveryPath(id: string): string { return `${RECOVERY_DIR}/${encodeFsToken(id)}.json`; }

function newId(prefix: string): string {
  const uuid = typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${uuid}`;
}

function canonicalJson(value: unknown): string {
  const normalize = (v: unknown): unknown => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(normalize);
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as Record<string, unknown>).sort()) {
      const next = (v as Record<string, unknown>)[k];
      if (next !== undefined) out[k] = normalize(next);
    }
    return out;
  };
  return JSON.stringify(normalize(value));
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

function collectRefs(value: unknown, refs: Set<string>): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, refs);
    return;
  }
  const node = value as Record<string, unknown>;
  for (const id of textFontAssetIds(node.textDocument)) {
    const dep = assetDependency({ id });
    if (dep.pin?.version != null && dep.pin.format) refs.add(`${dep.id}:${dep.pin.format}:${dep.pin.version}`);
  }
  if (node.source === 'library' && node.id && node.format && node.version != null) {
    refs.add(`${stripAssetModifiers(String(node.id))}:${String(node.format)}:${String(node.version)}`);
    return;
  }
  for (const v of Object.values(node)) collectRefs(v, refs);
}

function labelOf(data: SavedStateData, fallback: string): string {
  const raw = typeof data.__export_filename === 'string' && data.__export_filename.trim()
    ? data.__export_filename.trim()
    : typeof data.__label === 'string' && data.__label.trim()
      ? data.__label.trim()
      : '';
  return raw || fallback;
}

function toolIdOf(slot: string, data: SavedStateData, existing?: string): string {
  if (typeof data.__toolId === 'string' && data.__toolId) return data.__toolId;
  if (existing) return existing;
  const idx = slot.indexOf(':');
  return idx > 0 ? slot.slice(0, idx) : slot;
}

async function pictureToDataUrl(picture: PictureInput): Promise<string | null> {
  if (!picture) return null;
  if (typeof picture === 'string') return picture.startsWith('data:image/') ? picture : null;
  if (picture instanceof Uint8Array) return pictureDataUrl(picture, 'image/webp');
  if (typeof Blob !== 'undefined' && picture instanceof Blob) {
    const bytes = new Uint8Array(await picture.arrayBuffer());
    const mime = picture.type;
    const safeMime = mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp' || mime === 'image/gif' || mime === 'image/svg+xml' || mime === 'image/avif'
      ? mime
      : 'image/webp';
    return pictureDataUrl(bytes, safeMime);
  }
  if (typeof picture === 'object' && 'bytes' in picture && picture.bytes instanceof Uint8Array && 'ref' in picture && picture.ref?.type) {
    return pictureDataUrl(picture.bytes, picture.ref.type);
  }
  return null;
}

function stripData(rec: RecoveryRecord): RecoveryEntry {
  const { data: _data, ...entry } = rec;
  return entry;
}

function compareDesc(a: { at: string; id: string }, b: { at: string; id: string }): number {
  const byTime = b.at.localeCompare(a.at);
  return byTime !== 0 ? byTime : b.id.localeCompare(a.id);
}

async function safeRemove(fs: StateFs, path: string): Promise<void> {
  try {
    if (await fs.exists(path)) await fs.remove(path);
  } catch { /* ignore concurrent delete */ }
}

async function safeReadJson<T>(fs: StateFs, path: string): Promise<T | null> {
  try {
    if (!await fs.exists(path)) return null;
    return JSON.parse(await fs.readTextFile(path)) as T;
  } catch {
    return null;
  }
}

async function safeReadDir(fs: StateFs, dir: string): Promise<string[]> {
  try { return await fs.readDirNames(dir); } catch { return []; }
}

export function createFsRevisionHistory(fs: StateFs, hooks: FsHistoryHooks): FsRevisionHistory {
  let queue: Promise<unknown> = Promise.resolve();
  let dirsReady: Promise<void> | null = null;

  const ensureDirs = (): Promise<void> => {
    dirsReady ??= Promise.all([
      fs.mkdirRecursive(DOCS_DIR),
      fs.mkdirRecursive(REVS_DIR),
      fs.mkdirRecursive(PAYLOADS_DIR),
      fs.mkdirRecursive(PREVIEWS_DIR),
      fs.mkdirRecursive(RECOVERY_DIR),
    ]).then(() => {});
    return dirsReady;
  };

  function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const next = queue.then(async () => {
      await ensureDirs();
      return fn();
    }, async () => {
      await ensureDirs();
      return fn();
    });
    queue = next.catch(() => {});
    return next;
  }

  async function readDoc(slot: string): Promise<DocumentHead | null> {
    return safeReadJson<DocumentHead>(fs, docPath(slot));
  }

  async function writeDoc(doc: DocumentHead): Promise<void> {
    await hooks.writeDocument(docPath(doc.slot), JSON.stringify(doc));
  }

  async function readAllRevisions(): Promise<RevisionEntry[]> {
    const names = await safeReadDir(fs, REVS_DIR);
    const out: RevisionEntry[] = [];
    for (const name of names) {
      if (!name?.endsWith('.json')) continue;
      const entry = await safeReadJson<RevisionEntry>(fs, `${REVS_DIR}/${name}`);
      if (entry?.id && entry.slot && entry.at) out.push(entry);
    }
    return out;
  }

  async function readAllDocs(): Promise<DocumentHead[]> {
    const names = await safeReadDir(fs, DOCS_DIR);
    const out: DocumentHead[] = [];
    for (const name of names) {
      if (!name?.endsWith('.json')) continue;
      const doc = await safeReadJson<DocumentHead>(fs, `${DOCS_DIR}/${name}`);
      if (doc?.slot && doc.documentId) out.push(doc);
    }
    return out;
  }

  async function readAllRecoveries(): Promise<RecoveryRecord[]> {
    const names = await safeReadDir(fs, RECOVERY_DIR);
    const out: RecoveryRecord[] = [];
    for (const name of names) {
      if (!name?.endsWith('.json')) continue;
      const rec = await safeReadJson<RecoveryRecord>(fs, `${RECOVERY_DIR}/${name}`);
      if (rec?.id && rec.slot && rec.at) out.push(rec);
    }
    return out;
  }

  async function readSaved(doc: DocumentHead): Promise<SavedPointer | null> {
    if (doc.saved !== undefined) return doc.saved;
    const saves = (await readAllRevisions())
      .filter((r) => r.documentId === doc.documentId && r.reason === 'save')
      .sort(compareDesc);
    const latest = saves[0];
    return latest ? { id: latest.id, hash: latest.hash } : null;
  }

  async function clearCommittedRecovery(slot: string, all = false): Promise<void> {
    const list = await readAllRecoveries();
    for (const rec of list) {
      if (rec.slot === slot && (all || !rec.diverged)) {
        await safeRemove(fs, recoveryPath(rec.id));
      }
    }
  }

  async function deleteRevisionFiles(id: string): Promise<number> {
    const rev = await safeReadJson<RevisionEntry>(fs, revPath(id));
    await Promise.all([
      safeRemove(fs, revPath(id)),
      safeRemove(fs, payloadPath(id)),
      safeRemove(fs, previewPath(id)),
    ]);
    return rev?.stored ?? rev?.bytes ?? 0;
  }

  return {
    backup: {
      async export(): Promise<RevisionArchive> {
        await ensureDirs();
        const docs = await readAllDocs();
        const documents: RevisionArchive['documents'] = [];
        for (const document of docs) {
          const state = await hooks.readRecord(document.slot);
          if (state) documents.push({ document, state });
        }
        const entries = (await readAllRevisions()).sort(compareDesc);
        const revisions: RevisionArchive['revisions'] = [];
        for (const entry of entries) {
          const data = await safeReadJson<SavedStateData>(fs, payloadPath(entry.id));
          if (!data) continue;
          let preview: string | undefined;
          try {
            if (await fs.exists(previewPath(entry.id))) preview = await fs.readTextFile(previewPath(entry.id));
          } catch { /* optional */ }
          revisions.push({ entry, data, ...(preview ? { preview } : {}) });
        }
        const recoveries = await readAllRecoveries();
        return { version: 1, documents, revisions, recoveries };
      },

      async restore(archive: unknown, options?: RevisionArchiveRestoreOptions): Promise<RevisionArchiveSummary> {
        return runExclusive(async () => {
          const parsed = archive as Partial<RevisionArchive> | null;
          if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.documents) || !Array.isArray(parsed.revisions)) {
            throw new Error('Invalid revision history in this backup. Nothing from its history was restored.');
          }
          let added = 0;
          let kept = 0;
          let replaced = 0;
          let revisionsAdded = 0;
          let recoveryDrafts = 0;
          let skippedCheckpoints = 0;

          for (const item of parsed.documents) {
            if (!item?.document?.slot || !item.state) continue;
            const slot = item.document.slot;
            const local = await hooks.readRecord(slot);
            if (!local) {
              await hooks.writeCurrentData(slot, item.state.data, {
                reason: 'save',
                at: item.state.updatedAt || new Date().toISOString(),
                toolId: toolIdOf(slot, item.state.data, item.state.toolId),
              });
              await writeDoc(item.document);
              const pic = options?.pictures?.get(slot);
              if (pic) await hooks.attachHeadPreview(slot, pic);
              added++;
            } else if (options?.sameId === 'incoming') {
              await hooks.writeCurrentData(slot, item.state.data, {
                reason: 'save',
                at: item.state.updatedAt || new Date().toISOString(),
                toolId: toolIdOf(slot, item.state.data, item.state.toolId),
              });
              await writeDoc(item.document);
              replaced++;
            } else {
              kept++;
            }
          }

          for (const item of parsed.revisions) {
            if (!item?.entry?.id || !item.data) continue;
            const existing = await safeReadJson<RevisionEntry>(fs, revPath(item.entry.id));
            if (existing) {
              if (existing.hash !== item.entry.hash) skippedCheckpoints++;
              continue;
            }
            await hooks.writeDocument(payloadPath(item.entry.id), JSON.stringify(item.data));
            await hooks.writeDocument(revPath(item.entry.id), JSON.stringify(item.entry));
            if (item.preview) await hooks.writeDocument(previewPath(item.entry.id), item.preview);
            revisionsAdded++;
          }

          for (const rec of parsed.recoveries ?? []) {
            if (!rec?.id || !rec.slot || !rec.data) continue;
            if (await fs.exists(recoveryPath(rec.id))) continue;
            await hooks.writeDocument(recoveryPath(rec.id), JSON.stringify(rec));
            recoveryDrafts++;
          }

          return { revisions: revisionsAdded, recoveryDrafts, added, kept, replaced, skippedCheckpoints };
        });
      },
    },

    recovery: {
      async save(slot: string, data: SavedStateData, options: RecoveryOptions): Promise<RecoveryEntry> {
        return runExclusive(async () => {
          const prior = await readDoc(slot);
          const head = prior?.head ?? null;
          const version = documentVersion(prior ?? undefined);
          const diverged = Boolean(options.branch || head !== options.expectedHead || (options.expectedVersion !== undefined && version !== options.expectedVersion));
          const json = canonicalJson(data);
          const hash = await sha256Hex(json);
          const bytes = utf8Bytes(json);
          const refs = new Set<string>();
          collectRefs(data, refs);
          const at = new Date().toISOString();
          const documentId = prior?.documentId ?? newId('doc');
          const toolId = toolIdOf(slot, data);
          const id = newId('rec');
          const nextVersion = newId('ver');
          const rec: RecoveryRecord = {
            id,
            slot,
            documentId,
            version: nextVersion,
            baseHead: options.expectedHead,
            baseVersion: options.expectedVersion,
            toolId,
            label: labelOf(data, toolId),
            at,
            hash,
            bytes,
            diverged,
            assetRefs: [...refs],
            data,
          };
          await hooks.writeDocument(recoveryPath(id), JSON.stringify(rec));
          if (!diverged) {
            await hooks.writeCurrentData(slot, data, { reason: 'recovery', at, toolId });
            await writeDoc({
              slot,
              documentId,
              head,
              hash: prior?.hash ?? null,
              version: nextVersion,
              workingHash: hash,
              saved: prior?.saved ?? null,
            });
          }
          return stripData(rec);
        });
      },

      async list({ slot, before, limit = 30 } = {}) {
        await ensureDirs();
        const cap = Math.max(1, Math.min(100, limit));
        let all = (await readAllRecoveries())
          .filter((r) => !slot || r.slot === slot)
          .sort(compareDesc);
        if (before) {
          let cursor: [string, string] | null = null;
          try { cursor = JSON.parse(before) as [string, string]; } catch { cursor = null; }
          if (cursor) {
            const [bt, bi] = cursor;
            all = all.filter((r) => r.at < bt || (r.at === bt && r.id < bi));
          }
        }
        const slice = all.slice(0, cap);
        const last = slice.at(-1);
        return {
          entries: slice.map(stripData),
          ...(all.length > cap && last ? { before: JSON.stringify([last.at, last.id]) } : {}),
        };
      },

      async read(id: string): Promise<SavedStateData | null> {
        await ensureDirs();
        const rec = await safeReadJson<RecoveryRecord>(fs, recoveryPath(id));
        return rec?.data ?? null;
      },
    },

    async head(slot: string): Promise<string | null> {
      await ensureDirs();
      return (await readDoc(slot))?.head ?? null;
    },

    async current(slot: string) {
      await ensureDirs();
      const doc = await readDoc(slot);
      return {
        head: doc?.head ?? null,
        version: documentVersion(doc ?? undefined),
        ...(doc?.workingHash !== undefined ? { workingHash: doc.workingHash } : {}),
        ...(needsAdopt(doc ?? undefined) ? { adopt: true } : {}),
      };
    },

    async open(slot: string) {
      await ensureDirs();
      const doc = await readDoc(slot);
      const record = await hooks.readRecord(slot);
      const saved = doc ? await readSaved(doc) : null;
      const unsaved = Boolean(record && holdsUnsavedWork(doc ?? undefined, saved));
      return {
        record,
        head: doc?.head ?? null,
        version: documentVersion(doc ?? undefined),
        unsaved,
        ...(doc?.workingHash !== undefined ? { workingHash: doc.workingHash } : {}),
        ...(record && needsAdopt(doc ?? undefined) ? { adopt: true } : {}),
        ...(record && doc?.saved === null && doc.workingHash !== '' ? { neverSaved: true } : {}),
      };
    },

    async checkpoint(slot: string, data: SavedStateData, options: RevisionOptions): Promise<CommitResult> {
      return runExclusive(async () => {
        const prior = await readDoc(slot);
        if ((prior?.head ?? null) !== options.expectedHead || (options.expectedVersion !== undefined && documentVersion(prior ?? undefined) !== options.expectedVersion)) {
          throw new Error('This document changed elsewhere. Reopen it before saving more history.');
        }
        const json = canonicalJson(data);
        const hash = await sha256Hex(json);
        const bytes = utf8Bytes(json);
        const refs = new Set<string>();
        collectRefs(data, refs);
        const existingRecord = options.adopt ? await hooks.readRecord(slot) : null;
        const at = existingRecord?.updatedAt || new Date().toISOString();
        const toolId = toolIdOf(slot, data, existingRecord?.toolId);
        const documentId = prior?.documentId ?? newId('doc');

        const existingHead = prior?.head && prior.hash === hash
          ? await safeReadJson<RevisionEntry>(fs, revPath(prior.head))
          : null;
        if (prior && existingHead) {
          let updated = existingHead;
          if (options.reason === 'save' && existingHead.reason === 'automatic') {
            updated = { ...existingHead, reason: 'save' };
            await hooks.writeDocument(revPath(updated.id), JSON.stringify(updated));
          }
          const nextSaved = options.reason === 'save'
            ? savedPointer(updated, existingRecord ?? {})
            : prior.saved;
          const nextVersion = options.reason === 'save' ? newId('ver') : documentVersion(prior) ?? newId('ver');
          await writeDoc({ ...prior, version: nextVersion, workingHash: hash, ...(nextSaved !== undefined ? { saved: nextSaved } : {}) });
          if (options.reason === 'save' && !options.adopt) {
            await hooks.writeCurrentData(slot, data, { reason: 'save', at, toolId });
          }
          await clearCommittedRecovery(slot);
          return { ...updated, currentVersion: nextVersion };
        }

        const stamp = sessionVersionStamp();
        const id = newId('rev');
        const nextVersion = newId('ver');
        const entry: RevisionEntry = {
          id,
          documentId,
          slot,
          parentId: prior?.head ?? null,
          toolId,
          label: labelOf(data, toolId),
          at,
          reason: options.reason,
          hash,
          bytes,
          stored: bytes,
          assetRefs: [...refs],
          ...(typeof stamp.formatVersion === 'number' ? { formatVersion: stamp.formatVersion } : {}),
          ...(typeof stamp.engineVersion === 'string' ? { engineVersion: stamp.engineVersion } : {}),
        };
        await hooks.writeDocument(payloadPath(id), JSON.stringify(data));
        await hooks.writeDocument(revPath(id), JSON.stringify(entry));
        if (!options.adopt) {
          await hooks.writeCurrentData(slot, data, { reason: options.reason, at, toolId });
        }
        const saved = options.reason === 'save'
          ? savedPointer(entry, existingRecord ?? {})
          : (prior?.saved ?? null);
        await writeDoc({
          slot,
          documentId,
          head: id,
          hash,
          version: nextVersion,
          workingHash: hash,
          saved,
        });
        await clearCommittedRecovery(slot);
        return { ...entry, currentVersion: nextVersion };
      });
    },

    async list(query: RevisionQuery = {}): Promise<RevisionPage> {
      await ensureDirs();
      const limit = Number.isFinite(query.limit) ? Math.max(1, Math.min(100, Math.floor(query.limit!))) : 30;
      const from = query.from ?? '';
      const to = query.to ?? '\uffff';
      if (from > to) return { entries: [] };
      const term = (query.search ?? '').slice(0, 200).normalize('NFKC').toLocaleLowerCase();
      let entries = (await readAllRevisions()).sort(compareDesc);
      if (query.slot) {
        const doc = await readDoc(query.slot);
        if (!doc) return { entries: [] };
        entries = entries.filter((e) => e.documentId === doc.documentId);
      } else {
        entries = entries.filter((e) => !e.slot.startsWith('__trash__:'));
      }
      if (query.toolId) entries = entries.filter((e) => e.toolId === query.toolId);
      if (query.milestones) entries = entries.filter((e) => Boolean(e.milestone));
      entries = entries.filter((e) => e.at >= from && e.at <= to);
      if (term) {
        entries = entries.filter((e) => `${e.label} ${e.milestone ?? ''} ${e.toolId}`.normalize('NFKC').toLocaleLowerCase().includes(term));
      }
      if (query.before) {
        let cursor: [string, string] | null = null;
        try { cursor = JSON.parse(query.before) as [string, string]; } catch { cursor = null; }
        if (cursor) {
          const [bt, bi] = cursor;
          entries = entries.filter((e) => e.at < bt || (e.at === bt && e.id < bi));
        }
      }
      const slice = entries.slice(0, limit);
      const last = slice.at(-1);
      return {
        entries: slice,
        ...(entries.length > limit && last ? { before: JSON.stringify([last.at, last.id]) } : {}),
      };
    },

    async name(id: string, name: string): Promise<void> {
      await runExclusive(async () => {
        const entry = await safeReadJson<RevisionEntry>(fs, revPath(id));
        if (!entry) return;
        const trimmed = name.trim();
        const updated: RevisionEntry = {
          ...entry,
          ...(trimmed ? { milestone: trimmed, label: trimmed } : { milestone: undefined }),
        };
        if (!trimmed) delete updated.milestone;
        await hooks.writeDocument(revPath(id), JSON.stringify(updated));
      });
    },

    async read(id: string): Promise<SavedStateData | null> {
      await ensureDirs();
      const data = await safeReadJson<SavedStateData>(fs, payloadPath(id));
      return data ?? null;
    },

    async preview(id: string): Promise<string | null> {
      await ensureDirs();
      const path = previewPath(id);
      try {
        if (!await fs.exists(path)) return null;
        const text = await fs.readTextFile(path);
        return text.startsWith('data:image/') ? text : null;
      } catch {
        return null;
      }
    },

    async attachPreview(id: string, picture: PictureInput): Promise<void> {
      const url = await pictureToDataUrl(picture);
      if (!url) return;
      await runExclusive(async () => {
        const entry = await safeReadJson<RevisionEntry>(fs, revPath(id));
        if (!entry) return;
        await hooks.writeDocument(previewPath(id), url);
        const doc = await readDoc(entry.slot);
        if (doc?.head === id) {
          await hooks.attachHeadPreview(entry.slot, url);
        }
      });
    },

    async move(from: string, to: string): Promise<void> {
      if (from === to) return;
      await runExclusive(async () => {
        const doc = await readDoc(from);
        if (doc) {
          await writeDoc({ ...doc, slot: to });
          await safeRemove(fs, docPath(from));
        }
        for (const rev of await readAllRevisions()) {
          if (rev.slot === from) {
            await hooks.writeDocument(revPath(rev.id), JSON.stringify({ ...rev, slot: to }));
          }
        }
        for (const rec of await readAllRecoveries()) {
          if (rec.slot === from) {
            await hooks.writeDocument(recoveryPath(rec.id), JSON.stringify({ ...rec, slot: to }));
          }
        }
      });
    },

    async delete(slot: string): Promise<void> {
      await runExclusive(async () => {
        await safeRemove(fs, docPath(slot));
        for (const rev of await readAllRevisions()) {
          if (rev.slot === slot) await deleteRevisionFiles(rev.id);
        }
        await clearCommittedRecovery(slot, true);
      });
    },

    async discard(slot: string): Promise<DiscardResult> {
      return runExclusive(async () => {
        const doc = await readDoc(slot);
        if (!doc) return { outcome: 'unchanged', slot };
        const saved = await readSaved(doc);
        if (!saved) {
          await hooks.removeRecord(slot);
          await clearCommittedRecovery(slot, true);
          return { outcome: 'removed', slot };
        }
        const data = await safeReadJson<SavedStateData>(fs, payloadPath(saved.id));
        if (!data) return { outcome: 'unchanged', slot };
        await hooks.writeCurrentData(slot, data, {
          reason: 'save',
          at: new Date().toISOString(),
          toolId: toolIdOf(slot, data),
        });
        await writeDoc({
          ...doc,
          head: saved.id,
          hash: saved.hash,
          workingHash: saved.hash,
          version: newId('ver'),
          saved,
        });
        await clearCommittedRecovery(slot);
        return { outcome: 'restored', slot };
      });
    },

    async assetRefs(): Promise<Set<string>> {
      await ensureDirs();
      const refs = new Set<string>();
      for (const rev of await readAllRevisions()) {
        for (const ref of rev.assetRefs ?? []) refs.add(ref);
      }
      for (const rec of await readAllRecoveries()) {
        for (const ref of rec.assetRefs ?? []) refs.add(ref);
      }
      return refs;
    },

    async recentSessions() {
      await ensureDirs();
      const docs = await readAllDocs();
      const out: Array<{ slot: string; toolId: string; label?: string; filename?: string; updatedAt: string }> = [];
      for (const doc of docs) {
        const record = await hooks.readRecord(doc.slot);
        if (!record) continue;
        out.push({
          slot: record.slot,
          toolId: toolIdOf(record.slot, record.data, record.toolId),
          ...(record.label ? { label: record.label } : {}),
          ...(typeof record.data?.__export_filename === 'string' ? { filename: record.data.__export_filename } : {}),
          updatedAt: record.updatedAt,
        });
      }
      return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async usage(): Promise<RevisionUsage> {
      await ensureDirs();
      let checkpoints = 0;
      let previews = 0;
      let recovery = 0;
      for (const rev of await readAllRevisions()) checkpoints += Math.max(0, rev.stored ?? rev.bytes ?? 0);
      for (const name of await safeReadDir(fs, PREVIEWS_DIR)) {
        if (!name?.endsWith('.txt')) continue;
        try { previews += utf8Bytes(await fs.readTextFile(`${PREVIEWS_DIR}/${name}`)); } catch { /* ignore */ }
      }
      for (const rec of await readAllRecoveries()) recovery += Math.max(0, rec.bytes ?? 0);
      return { checkpoints, previews, recovery };
    },

    async sweep() {
      return runExclusive(async () => {
        const cutoff = Date.now() - RETENTION_MS;
        let drafts = 0;
        for (const rec of await readAllRecoveries()) {
          if (Date.parse(rec.at) < cutoff) {
            await safeRemove(fs, recoveryPath(rec.id));
            drafts++;
          }
        }
        return { discarded: 0, drafts };
      });
    },

    async pruneAutomatic() {
      return runExclusive(async () => {
        const cutoff = Date.now() - RETENTION_MS;
        const docs = await readAllDocs();
        const protectedIds = new Set<string>(docs.map((d) => d.head).filter((id): id is string => Boolean(id)));
        let removed = 0;
        let bytes = 0;
        for (const rev of await readAllRevisions()) {
          if (rev.reason !== 'automatic' || rev.milestone || protectedIds.has(rev.id)) continue;
          if (Date.parse(rev.at) < cutoff) {
            bytes += await deleteRevisionFiles(rev.id);
            removed++;
          }
        }
        return { removed, bytes };
      });
    },

    async noteExternalWrite(slot: string): Promise<void> {
      await runExclusive(async () => {
        const doc = await readDoc(slot);
        if (!doc) return;
        await writeDoc({ ...doc, workingHash: '' });
      });
    },

    async clearAll(): Promise<void> {
      for (const dir of [DOCS_DIR, REVS_DIR, PAYLOADS_DIR, PREVIEWS_DIR, RECOVERY_DIR]) {
        for (const name of await safeReadDir(fs, dir)) {
          await safeRemove(fs, `${dir}/${name}`);
        }
      }
    },
  };
}
