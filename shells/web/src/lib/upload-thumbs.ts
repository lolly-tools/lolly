// SPDX-License-Identifier: MPL-2.0
/**
 * Small stored pictures for the photos and 3D files a person uploads, so a grid of
 * them draws from a few kilobytes each and not from the originals.
 *
 * They live in the 'derived-media' store: made on the device, never backed up,
 * cleared with the other caches and made again when missing. A row holds the
 * version it was made from, so replaced bytes never show an old picture.
 *
 * `meta.thumbUrl` is where a catalog asset already carries its small picture, and
 * every tile reads that field. Here it is defined non-enumerable: a caller that
 * copies `meta` to save it again (a tag edit, a backup) never writes a
 * page-lifetime blob: URL into a record.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { openDB } from '../bridge/db.ts';
import { restoreAssetRecord, restoreCachedBlob, storeCachedBlob } from '../bridge/user-asset-storage.ts';
import { drawModelStill, drawUploadThumb } from './model-still.ts';
import { isHeicRef } from './heic-preview.ts';
import { onIdle } from './preview-work-gate.ts';

/** Pictures at or under both of these are already cheap to draw. */
const SMALL_PIXELS = 1_200_000;
const SMALL_BYTES = 400 * 1024;
const PREFIX = 'thumb:';

interface ThumbRow { key: string; version: string; picture: unknown; at: number }
interface ThumbDb {
  get(store: string, key: string): Promise<unknown>;
  getAll(store: string, range?: IDBKeyRange): Promise<unknown[]>;
  put(store: string, value: unknown): Promise<unknown>;
  delete(store: string, key: string): Promise<void>;
}

const versionOf = (ref: Pick<AssetRef, 'version' | 'checksum'>): string => ref.checksum || String(ref.version ?? '');
const cacheKeyOf = (ref: Pick<AssetRef, 'id' | 'version' | 'checksum'>): string => `${ref.id}|${versionOf(ref)}`;

/** A 3D file, a HEIC/HEIF still, or a still photo heavy enough that a small copy pays for itself. */
export function wantsUploadThumb(ref: AssetRef): boolean {
  if (ref.source === 'user' && ref.type === 'model') return !ref.meta?.posterUrl;
  if (ref.source !== 'user' || ref.type !== 'raster' || ref.original || ref.meta?.animated) return false;
  if (ref.meta?.thumbUrl || String(ref.format).toLowerCase() === 'svg') return false;
  if (isHeicRef(ref)) return true;
  const pixels = (Number(ref.width) || 0) * (Number(ref.height) || 0);
  return pixels > SMALL_PIXELS || Number(ref.meta?.bytes ?? 0) > SMALL_BYTES;
}

/** HEIC photos and 3D models whose stored thumbnail failed before (e.g. missing decoder or WebGL) retry once per session. */
export function shouldRetryNullThumb(ref: Pick<AssetRef, 'source' | 'type' | 'format' | 'meta'>): boolean {
  return ref.source === 'user' && (ref.type === 'model' || isHeicRef(ref));
}

/** id -> the stored picture, for this page. `null` marks one that cannot be made. */
interface Held { version: string; blob: Blob | null; url?: string }
const held = new Map<string, Held>();
/** Retried `blob: null` keys for this page so a genuinely unreadable file never loops. */
const retriedNullThumb = new Set<string>();
const inflight = new Map<string, Promise<string | null>>();
let loaded: Promise<void> | null = null;

async function load(db: ThumbDb): Promise<void> {
  const rows = await db.getAll('derived-media', IDBKeyRange.bound(PREFIX, `${PREFIX}\uffff`)) as ThumbRow[];
  for (const row of rows) {
    const id = row.key.slice(PREFIX.length);
    if (!held.has(id)) held.set(id, { version: row.version, blob: restoreCachedBlob(row.picture) ?? null });
  }
}

function urlOf(row: Held): string {
  if (!row.url && row.blob) row.url = URL.createObjectURL(row.blob);
  return row.url ?? '';
}

function attach(ref: AssetRef): boolean {
  const row = held.get(ref.id);
  if (row?.version !== versionOf(ref)) return false;
  if (!row.blob && shouldRetryNullThumb(ref) && !retriedNullThumb.has(cacheKeyOf(ref))) return false;
  if (row.blob) {
    ref.meta ??= {};
    // A model's tile reads its still from posterUrl, as a catalog model's does.
    Object.defineProperty(ref.meta, ref.type === 'model' ? 'posterUrl' : 'thumbUrl', { configurable: true, enumerable: false, get: () => urlOf(row) });
  }
  return true;
}

/** Make and keep one thumbnail from bytes in hand. Never throws: a missing one is only slower. */
export async function storeUploadThumb(ref: AssetRef, blob: Blob, made?: { picture: Blob | null }): Promise<void> {
  if (!wantsUploadThumb(ref)) return;
  try {
    const db: ThumbDb = await openDB();
    const picture = made ? made.picture
      : ref.type === 'model' ? (await drawModelStill(new Uint8Array(await blob.arrayBuffer()), ref.format, String(ref.meta?.name ?? ''))).picture
      : await drawUploadThumb(blob, ref.width, ref.height);
    const version = versionOf(ref);
    await db.put('derived-media', { key: PREFIX + ref.id, version, picture: picture ? await storeCachedBlob(db, picture) : null, at: Date.now() } satisfies ThumbRow);
    const old = held.get(ref.id)?.url;
    if (old) URL.revokeObjectURL(old);
    held.set(ref.id, { version, blob: picture });
    if (shouldRetryNullThumb(ref) && !picture) retriedNullThumb.add(cacheKeyOf(ref));
    attach(ref);
  } catch { /* the tile draws the original */ }
}

/**
 * Ensure a user upload has a decoded thumbnail URL on demand (used when a grid tile
 * fails native `<img>` decoding, e.g. a HEIC photo rendered before idle decoding finished).
 */
export async function ensureUploadThumb(ref: AssetRef): Promise<string | null> {
  if (!wantsUploadThumb(ref)) {
    const field = ref.type === 'model' ? ref.meta?.posterUrl : ref.meta?.thumbUrl;
    return typeof field === 'string' ? field : null;
  }
  const key = cacheKeyOf(ref);
  if (inflight.has(key)) return inflight.get(key)!;
  const task = (async (): Promise<string | null> => {
    try {
      const db: ThumbDb = await openDB();
      loaded ??= load(db);
      await loaded;
      if (!attach(ref)) {
        const row = restoreAssetRecord(await db.get('user-assets', ref.id) as { blob?: Blob } | undefined);
        if (!row?.blob) return null;
        if (shouldRetryNullThumb(ref)) retriedNullThumb.add(key);
        await storeUploadThumb(ref, row.blob);
      }
      const next = held.get(ref.id);
      return next?.blob && next.version === versionOf(ref) ? urlOf(next) : null;
    } catch {
      return null;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, task);
  return task;
}

let queue: AssetRef[] = [];
let running = false;

async function drain(stop: () => boolean): Promise<boolean> {
  while (queue.length) {
    if (stop()) return false;
    const ref = queue.shift()!;
    if (attach(ref)) continue;
    try {
      const row = restoreAssetRecord(await (await openDB()).get('user-assets', ref.id) as { blob?: Blob } | undefined);
      if (row?.blob) await storeUploadThumb(ref, row.blob);
    } catch { /* the tile keeps drawing the original */ }
  }
  running = false;
  return true;
}

/**
 * Give listed uploads their stored thumbnails, and make the missing ones in idle
 * time, in list order. Call before drawing; it changes the refs in place.
 * `complete` says the list holds every live upload, so rows for the rest go.
 */
export async function attachUploadThumbs(refs: Iterable<AssetRef>, opts: { complete?: boolean } = {}): Promise<void> {
  try {
    const all = [...refs].filter(ref => ref.source === 'user');
    const wanted = all.filter(wantsUploadThumb);
    if (!wanted.length) return;
    const db: ThumbDb = await openDB();
    loaded ??= load(db);
    await loaded;
    queue = wanted.filter(ref => !attach(ref));
    if (opts.complete) {
      const live = new Set(all.map(ref => ref.id));
      for (const [id, row] of held) {
        if (live.has(id)) continue;
        if (row.url) URL.revokeObjectURL(row.url);
        held.delete(id);
        void db.delete('derived-media', PREFIX + id).catch(() => {});
      }
    }
    if (queue.length && !running) { running = true; onIdle(drain); }
  } catch { loaded = null; }
}
