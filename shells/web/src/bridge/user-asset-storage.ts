// SPDX-License-Identifier: MPL-2.0
/** WebKit can accept IndexedDB bytes while refusing Blob values in a private session. */
import { unwrap, type IDBPDatabase } from 'idb';
import type { VersionedUserAsset } from './asset-history-types.ts';

const support = new WeakMap<IDBDatabase, Promise<boolean>>();

function nativeBlobSupport(db: object): Promise<boolean> {
  const raw = unwrap(db as IDBPDatabase);
  if (!raw?.objectStoreNames.contains('asset-blob')) return Promise.resolve(true);
  const known = support.get(raw);
  if (known) return known;
  const probe = new Promise<boolean>((resolve, reject) => {
    const tx = raw.transaction('asset-blob', 'readwrite');
    const request = tx.objectStore('asset-blob').add(new Blob(['x']), 'blob-probe:' + crypto.randomUUID());
    request.onsuccess = () => { tx.abort(); resolve(true); };
    request.onerror = (event) => {
      const error = request.error;
      if (error?.name === 'UnknownError' || error?.name === 'DataCloneError') {
        event.preventDefault();
        resolve(false);
      }
      else reject(error);
    };
    tx.onabort = () => { if (tx.error && tx.error.name !== 'UnknownError' && tx.error.name !== 'DataCloneError') reject(tx.error); };
  });
  support.set(raw, probe);
  void probe.catch(() => support.delete(raw));
  return probe;
}

export interface StoredBlobFallback {
  storedAssetBytes: ArrayBuffer;
  storedAssetMime: string;
}

export async function storeCachedBlob(db: object, blob: Blob): Promise<Blob | StoredBlobFallback> {
  if (await nativeBlobSupport(db)) return blob;
  return { storedAssetBytes: await blob.arrayBuffer(), storedAssetMime: blob.type };
}

export function restoreCachedBlob(value: unknown): Blob | undefined {
  if (value instanceof Blob) return value;
  if (!value || typeof value !== 'object' || !('storedAssetBytes' in value)
    || !(value.storedAssetBytes instanceof ArrayBuffer) || !('storedAssetMime' in value)
    || typeof value.storedAssetMime !== 'string') return undefined;
  return new Blob([value.storedAssetBytes], { type: value.storedAssetMime });
}

export function storedCachedBlobSize(value: unknown): number {
  if (value instanceof Blob) return value.size;
  if (value && typeof value === 'object' && 'storedAssetBytes' in value && value.storedAssetBytes instanceof ArrayBuffer) {
    return value.storedAssetBytes.byteLength;
  }
  return 0;
}

type StoredAsset = VersionedUserAsset & { storedAssetBytes?: ArrayBuffer; storedAssetMime?: string };
export async function storeAssetRecord(db: object, record: VersionedUserAsset): Promise<StoredAsset> {
  if (!record.blob || await nativeBlobSupport(db)) return record;
  const { blob, ...fields } = record;
  return { ...fields, storedAssetBytes: await blob.arrayBuffer(), storedAssetMime: blob.type };
}

export function storedAssetSize(record: { blob?: Blob; storedAssetBytes?: ArrayBuffer }): number {
  return record.blob?.size ?? record.storedAssetBytes?.byteLength ?? 0;
}

export function restoreAssetRecord<T>(record: T): T {
  if (!record || typeof record !== 'object' || !('storedAssetBytes' in record)
    || !(record.storedAssetBytes instanceof ArrayBuffer) || !('storedAssetMime' in record)
    || typeof record.storedAssetMime !== 'string') return record;
  const { storedAssetBytes, storedAssetMime, ...fields } = record;
  return { ...fields, blob: new Blob([storedAssetBytes], { type: storedAssetMime }) } as T;
}
