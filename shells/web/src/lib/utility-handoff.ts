// SPDX-License-Identifier: MPL-2.0
/** Original files travel in memory and are consumed once by the destination. */
export type FileUtility = 'unpack' | 'prepare';
export interface PendingUtilityMeta {
  /** Catalog asset id when the file came from the library (plan 387 M2). */
  assetId?: string;
}
export interface PendingUtilityEntry {
  file: File;
  assetId?: string;
}
let pending: { target: FileUtility; file: File; assetId?: string } | null = null;

export function setPendingUtility(target: FileUtility, file: File, meta?: PendingUtilityMeta): () => void {
  const handoff = { target, file, ...(meta?.assetId ? { assetId: meta.assetId } : {}) };
  pending = handoff;
  return () => { if (pending === handoff) pending = null; };
}

export function takePendingUtilityEntry(target: FileUtility): PendingUtilityEntry | null {
  if (pending?.target !== target) return null;
  const entry: PendingUtilityEntry = { file: pending.file, ...(pending.assetId ? { assetId: pending.assetId } : {}) };
  pending = null;
  return entry;
}

export function takePendingUtility(target: FileUtility): File | null {
  return takePendingUtilityEntry(target)?.file ?? null;
}
