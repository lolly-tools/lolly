// SPDX-License-Identifier: MPL-2.0
/**
 * Concise completion and rejection toasts for Projects moves, duplicates, and renders.
 * Shows the destination folder or newly created item and provides an immediate Open
 * action (plus Undo for moves).
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { announce } from '../a11y.ts';
import type { createFolderStore, Folder } from '../folders.ts';
import type { SessionEntry } from '../folder-tiles.ts';
import { t, tRaw } from '../i18n.ts';
import { showUndoToast } from '../lib/undo-toast.ts';
import { navigateTo } from '../nav.ts';

export interface MovedOrigin {
  kind: 'session' | 'image' | 'folder';
  ref: string;
  priorFolderId: string | null;
}

/** Snapshot where items lived before a move so Undo can put each one back. */
export function snapshotMoveOrigins(
  items: ReadonlyArray<{ kind: string; ref: string }>,
  folders: readonly Folder[],
  ownerByRef: ReadonlyMap<string, Folder>,
): MovedOrigin[] {
  const out: MovedOrigin[] = [];
  for (const item of items) {
    if (item.kind === 'folder') {
      const f = folders.find((x) => x.id === item.ref);
      out.push({ kind: 'folder', ref: item.ref, priorFolderId: f?.parentId ?? null });
    } else if (item.kind === 'session' || item.kind === 'image') {
      out.push({ kind: item.kind, ref: item.ref, priorFolderId: ownerByRef.get(item.ref)?.id ?? null });
    }
  }
  return out;
}

/** Show a rejected-drop notice toast explaining why the drop did not apply. */
export function showDropRejectedToast(message: string): void {
  announce(message, { assertive: true });
  showUndoToast({
    message,
    actionLabel: t('Dismiss'),
    undo: () => {},
    duration: 4000,
  });
}

/** Show a move completion toast naming the destination folder, with Undo and Open. */
export function showProjectMoveToast(opts: {
  origins: readonly MovedOrigin[];
  dest: string | null;
  currentFolderId: string | null;
  folders: readonly Folder[];
  store: ReturnType<typeof createFolderStore>;
  onReload: () => Promise<void>;
}): void {
  const { origins, dest, currentFolderId, folders, store, onReload } = opts;
  if (!origins.length) return;
  const destName = dest ? (folders.find((f) => f.id === dest)?.name || t('Folder')) : t('Projects');
  const message = origins.length === 1
    ? tRaw('Moved to {folder}', { folder: destName })
    : tRaw('Moved {n} items to {folder}', { n: origins.length, folder: destName });
  const destHref = dest ? `#/p/${encodeURIComponent(dest)}` : '#/p';
  const canOpenDest = dest !== currentFolderId;
  showUndoToast({
    message,
    undo: async () => {
      for (const origin of origins) {
        if (origin.kind === 'folder') {
          await store.moveFolder(origin.ref, origin.priorFolderId).catch(() => {});
        } else if (origin.kind === 'image') {
          if (dest) await store.removeItem(dest, origin.ref).catch(() => {});
          if (origin.priorFolderId) await store.addItem(origin.priorFolderId, { type: 'image', ref: origin.ref }).catch(() => {});
        } else {
          if (origin.priorFolderId) await store.moveItem(origin.ref, origin.priorFolderId, 'session').catch(() => {});
          else if (dest) await store.removeItem(dest, origin.ref).catch(() => {});
        }
      }
      await onReload();
    },
    ...(canOpenDest
      ? {
          acceptLabel: t('Open'),
          onAccept: () => { navigateTo(destHref); },
        }
      : {}),
    duration: 6000,
  });
}

/** Show a completion toast naming a duplicated session with an immediate Open button. */
export function showDuplicatedSessionToast<E extends SessionEntry>(
  entry: E | undefined,
  resumeHref: (entry: E) => string,
): void {
  if (!entry) return;
  const name = entry.label || entry.filename || entry.toolId || t('Copy');
  showUndoToast({
    message: tRaw('Created “{name}”', { name }),
    actionLabel: t('Open'),
    undo: () => { navigateTo(resumeHref(entry)); },
    duration: 6000,
  });
}

/** Show a completion toast after a drop Duplicate or Render output run finishes. */
export function showProjectOutputsToast<E extends SessionEntry>(opts: {
  action: 'duplicate' | 'render';
  createdSlots: readonly string[];
  createdAssets: readonly string[];
  folderId: string | null;
  entryMap: ReadonlyMap<string, E>;
  imageRefs: ReadonlyMap<string, AssetRef>;
  resumeHref: (entry: E) => string;
  assetHref: (folderId: string | null, assetId: string) => string;
}): void {
  const { action, createdSlots, createdAssets, folderId, entryMap, imageRefs, resumeHref, assetHref } = opts;
  if (createdSlots.length === 1 && !createdAssets.length) {
    showDuplicatedSessionToast(entryMap.get(createdSlots[0]!), resumeHref);
    return;
  }
  if (createdAssets.length === 1 && !createdSlots.length) {
    const assetId = createdAssets[0]!;
    const ref = imageRefs.get(assetId);
    const name = String(ref?.meta?.name || assetId.split('/').pop() || t('Output'));
    const verb = action === 'render' ? tRaw('Rendered “{name}”', { name }) : tRaw('Created “{name}”', { name });
    const href = folderId ? assetHref(folderId, assetId) : '#/assets';
    showUndoToast({
      message: verb,
      actionLabel: t('Open'),
      undo: () => { navigateTo(href); },
      duration: 6000,
    });
    return;
  }
  const total = createdSlots.length + createdAssets.length;
  if (total > 1) {
    const msg = action === 'render'
      ? tRaw('Rendered {n} items', { n: total })
      : tRaw('Created {n} copies', { n: total });
    const firstSlot = createdSlots[0] ? entryMap.get(createdSlots[0]) : undefined;
    const href = firstSlot
      ? resumeHref(firstSlot)
      : createdAssets[0] && folderId
        ? assetHref(folderId, createdAssets[0])
        : '#/assets';
    showUndoToast({
      message: msg,
      actionLabel: t('Open'),
      undo: () => { navigateTo(href); },
      duration: 6000,
    });
  }
}
