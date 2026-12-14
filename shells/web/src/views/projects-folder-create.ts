// SPDX-License-Identifier: MPL-2.0
import type { FolderItem, createFolderStore } from '../folders.ts';
import { iconNode } from '../lib/icon-node.ts';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';

type GroupMember = FolderItem | { type: 'folder'; ref: string };
const kinds = ['folder', 'session', 'image'] as const;

// Keep the original cover in place as the first member of the folder preview.
function groupPreview(tile: HTMLElement, source: HTMLElement | null, kind: string): HTMLElement | undefined {
  const figure = tile.querySelector('.tile-figure');
  if (!figure) return;
  const cover = document.createElement('span');
  cover.className = 'folder-cover group-drop-cover';
  cover.ariaHidden = 'true';
  const picture = source?.querySelector<HTMLImageElement>('img.tile-cover, img.folder-cell, img.ftile-img');
  const src = picture?.currentSrc || picture?.getAttribute('src');
  if (src) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    cover.append(img);
  } else {
    const glyph = iconNode(kind === 'folder' ? 'folder' : kind === 'image' ? 'image' : 'document');
    if (glyph) cover.append(glyph);
  }
  if (figure.querySelector('.tile-cover--empty')) {
    const fallback = document.createElement('span');
    fallback.className = 'group-drop-empty';
    const glyph = iconNode(tile.dataset.kind === 'image' ? 'image' : 'document');
    if (glyph) fallback.append(glyph);
    cover.append(fallback);
  }
  figure.prepend(cover);
  return cover;
}

export function wireGroupDrop(root: HTMLElement, store: Pick<ReturnType<typeof createFolderStore>, 'groupOnItem'>, selected: ReadonlyMap<string, string>, refresh: (folderId: string) => Promise<void>): void {
  let saving = false;
  let active: HTMLElement | null = null;
  let preview: HTMLElement | undefined;
  function clearPreview(): void {
    active?.classList.remove('is-drop', 'is-group-drop');
    preview?.remove();
    active = null;
    preview = undefined;
  }
  const targets = '.folder-tile[data-kind="session"], .folder-tile[data-kind="image"]';
  function targetFor(event: DragEvent): HTMLElement | null {
    if (!event.dataTransfer || !kinds.some(kind => event.dataTransfer!.types.includes('text/lolly-' + kind))) return null;
    const tile = (event.target as Element).closest<HTMLElement>(targets);
    if (!tile || tile.classList.contains('is-dragging')) return null;
    const source = root.querySelector<HTMLElement>('.folder-tile.is-dragging');
    if (source && selected.has(source.dataset.ref!) && selected.has(tile.dataset.ref!)) return null;
    return tile;
  }
  root.addEventListener('dragover', event => {
    if (event.clientY < 90) window.scrollBy(0, -14);
    else if (window.innerHeight - event.clientY < 90) window.scrollBy(0, 14);
    const tile = targetFor(event);
    if (active !== tile) clearPreview();
    if (!tile) return;
    event.preventDefault();
    event.dataTransfer!.dropEffect = 'move';
    if (active === tile) return;
    active = tile;
    tile.classList.add('is-drop', 'is-group-drop');
    const source = root.querySelector<HTMLElement>('.is-dragging');
    const kind = kinds.find(kind => event.dataTransfer!.types.includes('text/lolly-' + kind))!;
    preview = groupPreview(tile, source, kind);
  });
  root.addEventListener('dragleave', event => {
    if (active?.contains(event.target as Node) && !(event.relatedTarget instanceof Node && active.contains(event.relatedTarget))) clearPreview();
  });
  root.addEventListener('dragend', clearPreview);
  root.addEventListener('drop', async event => {
    const tile = targetFor(event);
    clearPreview();
    if (!tile) return;
    event.preventDefault();
    if (saving) return;
    const transfer = event.dataTransfer!;
    const type = kinds.find(kind => transfer.getData('text/lolly-' + kind));
    if (!type) return;
    const ref = transfer.getData('text/lolly-' + type);
    const members: GroupMember[] = selected.has(ref)
      ? Array.from(selected, ([ref, type]) => ({ ref, type })).filter((item): item is GroupMember => kinds.some(kind => kind === item.type))
      : [{ ref, type }];
    saving = true;
    try {
      const group = await store.groupOnItem({ ref: tile.dataset.ref!, type: tile.dataset.kind as FolderItem['type'] }, members, t('New folder'));
      if (group) { await refresh(group.id); announce(group.name); }
    } catch (error) {
      announce(String(error instanceof Error ? error.message : error), { assertive: true });
    } finally {
      saving = false;
    }
  });
}


export async function groupSelectionInFolder(store: Pick<ReturnType<typeof createFolderStore>, 'create' | 'moveItem' | 'moveFolder'>, name: string, parent: string | null, selected: { sessions: string[]; images: string[]; folders: string[] }): Promise<void> {
  const created = await store.create(name, parent);
  for (const ref of selected.sessions) await store.moveItem(ref, created.id, 'session');
  for (const ref of selected.images) await store.moveItem(ref, created.id, 'image');
  for (const id of selected.folders) if (id !== created.id) await store.moveFolder(id, created.id);
}
