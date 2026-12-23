// SPDX-License-Identifier: MPL-2.0
/**
 * Small stored pictures for the photos a person uploads, so a grid of them draws
 * from a few kilobytes each and not from the camera originals.
 *
 * They live in the 'derived-media' store: made on the device, never backed up,
 * cleared with the other caches and made again when missing. A row names the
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
import { onIdle } from './preview-idle.ts';

/** Longest edge of a stored thumbnail. The largest card draws at about 320 CSS px. */
export const UPLOAD_THUMB_EDGE = 640;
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

/** A still photo of the person's own, heavy enough that a small copy pays for itself. */
export function wantsUploadThumb(ref: AssetRef): boolean {
  if (ref.source !== 'user' || ref.type !== 'raster' || ref.original || ref.meta?.animated) return false;
  if (ref.meta?.thumbUrl || String(ref.format).toLowerCase() === 'svg') return false;
  const pixels = (Number(ref.width) || 0) * (Number(ref.height) || 0);
  return pixels > SMALL_PIXELS || Number(ref.meta?.bytes ?? 0) > SMALL_BYTES;
}

/** Decode and shrink off the main thread. Null when this browser cannot read the picture. */
export async function drawUploadThumb(blob: Blob, width?: number, height?: number): Promise<Blob | null> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') return null;
  const tall = (height ?? 0) > (width ?? 0);
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(blob, { ...(tall ? { resizeHeight: UPLOAD_THUMB_EDGE } : { resizeWidth: UPLOAD_THUMB_EDGE }), resizeQuality: 'high' });
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const webp = await canvas.convertToBlob({ type: 'image/webp', quality: 0.82 });
    // Safari has no WebP encoder and answers with PNG. A camera format has no transparency to lose.
    const out = webp.type !== 'image/webp' && /jpe?g|hei[cf]|avif/i.test(blob.type)
      ? await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 }) : webp;
    return out.size < blob.size ? out : null;
  } catch { return null; }
  finally { bitmap?.close(); }
}

/** id -> the stored picture, for this page. `null` marks one that cannot be made. */
const held = new Map<string, { version: string; blob: Blob | null; url?: string }>();
let loaded: Promise<void> | null = null;

async function load(db: ThumbDb): Promise<void> {
  const rows = await db.getAll('derived-media', IDBKeyRange.bound(PREFIX, `${PREFIX}\uffff`)) as ThumbRow[];
  for (const row of rows) {
    const id = row.key.slice(PREFIX.length);
    if (!held.has(id)) held.set(id, { version: row.version, blob: restoreCachedBlob(row.picture) ?? null });
  }
}

function attach(ref: AssetRef): boolean {
  const row = held.get(ref.id);
  if (row?.version !== versionOf(ref)) return false;
  if (row.blob) {
    ref.meta ??= {};
    Object.defineProperty(ref.meta, 'thumbUrl', { configurable: true, enumerable: false, get: () => (row.url ??= URL.createObjectURL(row.blob!)) });
  }
  return true;
}

/** Make and keep one thumbnail from bytes in hand. Never throws: a missing one is only slower. */
export async function storeUploadThumb(ref: AssetRef, blob: Blob, given?: ThumbDb): Promise<void> {
  if (!wantsUploadThumb(ref)) return;
  try {
    const db = given ?? await openDB() as unknown as ThumbDb;
    const picture = await drawUploadThumb(blob, ref.width, ref.height);
    const version = versionOf(ref);
    await db.put('derived-media', { key: PREFIX + ref.id, version, picture: picture ? await storeCachedBlob(db, picture) : null, at: Date.now() } satisfies ThumbRow);
    const old = held.get(ref.id)?.url;
    if (old) URL.revokeObjectURL(old);
    held.set(ref.id, { version, blob: picture });
  } catch { /* the tile draws the original */ }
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
    const db = await openDB() as unknown as ThumbDb;
    await (loaded ??= load(db));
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
