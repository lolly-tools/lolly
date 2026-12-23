// SPDX-License-Identifier: MPL-2.0
/**
 * Finds an upload that already holds the same bytes, without reading any stored
 * file. Every upload record keeps its SHA-256 (bridge/asset-history.ts), so one
 * pass over the records gives a map from digest to id. The map is kept for the
 * page and brought up to date from the store's keys, so the thousandth file of a
 * folder import costs the same as the first.
 */
import { openDB } from '../bridge/db.ts';
import { FROZEN_PREFIX } from '../bridge/version-assets.ts';
import { storedAssetSize } from '../bridge/user-asset-storage.ts';

/** Larger files are not hashed: Web Crypto needs the whole file in memory. */
const MAX_HASHED_BYTES = 256 * 1024 * 1024;

interface Row { id: string; checksum?: string; trashedAt?: string; blob?: Blob; storedAssetBytes?: ArrayBuffer }
interface IndexDb {
  get(store: 'user-assets', key: string): Promise<Row | undefined>;
  getAll(store: 'user-assets'): Promise<Row[]>;
  getAllKeys(store: 'user-assets'): Promise<IDBValidKey[]>;
}

const byDigest = new Map<string, Set<string>>();
/** Records written before checksums were kept, by size, so they are still compared. */
const unhashed = new Map<string, number>();
const known = new Set<string>();

async function digestOf(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

function add(row: Row): void {
  known.add(row.id);
  if (row.id.startsWith(FROZEN_PREFIX)) return;
  if (row.checksum) {
    const ids = byDigest.get(row.checksum);
    if (ids) ids.add(row.id); else byDigest.set(row.checksum, new Set([row.id]));
  } else unhashed.set(row.id, storedAssetSize(row));
}

async function refresh(db: IndexDb): Promise<void> {
  if (!known.size) { for (const row of await db.getAll('user-assets')) add(row); return; }
  for (const key of await db.getAllKeys('user-assets')) {
    const id = String(key);
    if (known.has(id)) continue;
    const row = await db.get('user-assets', id);
    if (row) add(row);
  }
}

/** The id of a live upload with exactly these bytes, or null. */
export async function findUploadWithBytes(file: Blob, given?: IndexDb): Promise<string | null> {
  if (!globalThis.crypto?.subtle || !file.size || file.size > MAX_HASHED_BYTES) return null;
  if (!given) return findUploadWithBytes(file, await openDB());
  const db = given;
  await refresh(db);
  const want = await digestOf(file);
  for (const [id, size] of unhashed) {
    if (size !== file.size) continue;
    const row = await db.get('user-assets', id);
    unhashed.delete(id);
    if (row?.blob) add({ ...row, checksum: row.checksum ?? await digestOf(row.blob) });
  }
  for (const id of byDigest.get(want) ?? []) {
    // The record may have gone, been replaced or been moved to the Trash since.
    const row = await db.get('user-assets', id);
    if (row && !row.trashedAt && (row.checksum ?? want) === want) return id;
  }
  return null;
}

/** For tests: forget the index. */
export function resetUploadIndex(): void { byDigest.clear(); unhashed.clear(); known.clear(); }
