// SPDX-License-Identifier: MPL-2.0
import type { FolderItem, createFolderStore } from '../folders.ts';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';

type GroupMember = FolderItem | { type: 'folder'; ref: string };
const kinds = ['folder', 'session', 'image'] as const;

export function wireGroupDrop(root: HTMLElement, store: ReturnType<typeof createFolderStore>, selected: ReadonlyMap<string, string>, refresh: () => Promise<void>): void {
  let saving = false;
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
    if (!tile) return;
    event.preventDefault();
    event.dataTransfer!.dropEffect = 'move';
    tile.classList.add('is-drop');
  });
  root.addEventListener('dragleave', event => {
    const tile = (event.target as Element).closest(targets);
    if (!(event.relatedTarget instanceof Node && tile?.contains(event.relatedTarget))) tile?.classList.remove('is-drop');
  });
  root.addEventListener('dragend', () => root.querySelectorAll(targets).forEach(tile => { tile.classList.remove('is-drop'); }));
  root.addEventListener('drop', async event => {
    const tile = targetFor(event);
    if (!tile) return;
    event.preventDefault();
    tile.classList.remove('is-drop');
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
      if (group) { await refresh(); announce(group.name); }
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
