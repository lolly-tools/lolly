// SPDX-License-Identifier: MPL-2.0
/**
 * Files dropped from the desktop onto an open folder land in that folder (lolly plan
 * 299): a local folder files each upload there, and a shared project or shared folder
 * uploads each file to the project and files it in that folder. At the top of
 * Projects, and for `.lolly` files, the drop chooser runs as before, because there
 * the person still has a choice to make.
 */
import type { createFolderStore } from '../folders.ts';
import { wireBrowseTouchDrag } from '../lib/browse-touch-drag.ts';
import { acceptActiveBrowseDrop, rejectActiveBrowseDrop, setActiveBrowseDragVerb, startCardDrag } from '../lib/card-drag-motion.ts';
import { setProjectsRefresh, wireAssetFolderDrops } from '../lib/projects-tab-drop.ts';
import { showDropRejectedToast } from './projects-move-toast.ts';
import type { PickerHost } from './picker.ts';
import type { DropChooserHooks } from '../lib/drop-router.ts';
import { holdEarlyDrops } from '../lib/drop-early.ts';
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';

export type ProjectDropAction = 'duplicate' | 'render' | 'folder' | 'batch';

/** Local project tiles use the same move payload in the grid and list. */
export function wireProjectDragSources(root: HTMLElement, selected: ReadonlyMap<string, string>, onAction: (action: ProjectDropAction, ref: string) => void): void {
  wireBrowseTouchDrag(root, '.folder-tile[draggable="true"]');
  let source: HTMLElement | null = null;
  let active: HTMLElement | null = null;
  let label: { node: HTMLElement; text: string } | null = null;
  function clear(): void {
    if (label) label.node.textContent = label.text;
    label = null;
    active?.classList.remove('is-drop');
    active = null;
    setActiveBrowseDragVerb(null);
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-create-btn="folder"], [data-create-btn="file"], [data-create-btn="tool"], .projects-batch-btn')) {
    const action: ProjectDropAction = button.dataset.createBtn === 'file' ? 'duplicate'
      : button.dataset.createBtn === 'tool' ? 'render' : button.dataset.createBtn === 'folder' ? 'folder' : 'batch';
    button.addEventListener('dragover', event => {
      if (!source || source.dataset.kind === 'folder' || !event.dataTransfer) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = action === 'folder' ? 'move' : 'copy';
      if (active === button) return;
      clear();
      active = button;
      const sourceName = source.querySelector('.tile-title')?.textContent?.trim() || t('Selection');
      const verb = action === 'duplicate' ? t('Duplicate')
        : action === 'render' ? t('Render')
        : action === 'folder' ? t('New folder with {name}', { name: sourceName })
        : t('Open in Multi-edit');
      setActiveBrowseDragVerb(verb);
      const node = button.querySelector<HTMLElement>(':scope > span');
      if (node && (action === 'duplicate' || action === 'render')) {
        label = { node, text: node.textContent ?? '' };
        node.textContent = action === 'duplicate' ? t('Duplicate') : t('Render');
      }
      button.classList.add('is-drop');
    });
    button.addEventListener('dragleave', event => {
      if (active === button && !button.contains(event.relatedTarget as Node | null)) clear();
    });
    button.addEventListener('drop', event => {
      clear();
      if (!source) return;
      if (source.dataset.kind === 'folder') {
        rejectActiveBrowseDrop();
        showDropRejectedToast(t('Drop a session or image onto this action'));
        return;
      }
      const ref = source.dataset.ref!;
      if (event.dataTransfer?.getData('text/lolly-' + source.dataset.kind) !== ref) return;
      event.preventDefault();
      event.stopPropagation();
      acceptActiveBrowseDrop(button);
      onAction(action, ref);
    });
  }
  for (const tile of root.querySelectorAll<HTMLElement>('.folder-tile:is([data-kind="session"], [data-kind="image"], [data-kind="folder"])')) {
    const kind = tile.dataset.kind!;
    tile.draggable = true;
    tile.addEventListener('dragstart', event => {
      const ref = tile.dataset.ref!;
      const count = selected.has(ref) ? [...selected.values()].filter(value => value !== 'template').length : 1;
      startCardDrag(event, tile, 'move', { ['text/lolly-' + kind]: ref }, count);
      source = tile;
      if (kind !== 'folder' && event.dataTransfer) event.dataTransfer.effectAllowed = 'copyMove';
      tile.classList.add('is-dragging');
      root.classList.add(kind === 'folder' ? 'is-dragging-folder' : 'is-dragging-session');
    });
    tile.addEventListener('dragend', () => {
      source = null;
      clear();
      tile.classList.remove('is-dragging');
      root.classList.remove('is-dragging-session', 'is-dragging-folder');
    });
  }
}

export interface ProjectsDropContext {
  host: PickerHost;
  /** The local folder on screen, or null at the top of Projects. */
  folderTarget: () => string | null;
  /** File an upload into a local folder. */
  addToFolder: (folderId: string, assetId: string) => Promise<void>;
  /** Draw the view again after files arrived. */
  refresh: () => Promise<void>;
  mounted: () => boolean;
}

/** The shared project and folder in the address, when a shared project is open. Pure. */
export function sharedDropTarget(hash: string): { projectId: string; folderId: string | null } | null {
  const query = hash.split('?')[1];
  if (!hash.startsWith('#/p') || !query) return null;
  const params = new URLSearchParams(query);
  const projectId = params.get('team');
  if (!projectId || params.get('tab') && params.get('tab') !== 'sessions' && params.get('tab') !== 'files') return null;
  return { projectId, folderId: params.get('folder') || null };
}

const isLolly = (file: File): boolean => /\.lolly$/i.test(file.name);

export function projectsDropHooks(o: ProjectsDropContext): DropChooserHooks {
  const sayAdded = (n: number): void => announce(n === 1 ? t('Added 1 file to this folder.') : tRaw('Added {n} files to this folder.', { n }));
  return {
    hint: () => (sharedDropTarget(window.location.hash) || o.folderTarget() ? t('Drop to add to this folder') : ''),
    async direct(files) {
      if (files.some(isLolly)) return false;
      const shared = sharedDropTarget(window.location.hash);
      // A workspace that keeps no shared files cannot take an upload, so the chooser
      // runs instead and the files go to the person's own library.
      if (shared && !(await import('../org/index.ts')).orgConfig()?.sharing?.projectFiles) return false;
      if (shared) {
        const [{ uploadTeamFile, teamFileMessage }, { moveTeamFolderItem }] = await Promise.all([import('../org/team-files.ts'), import('../org/team-folders.ts')]);
        let added = 0;
        for (const file of files) {
          try {
            const stored = await uploadTeamFile(shared.projectId, file, file.name);
            if (shared.folderId) await moveTeamFolderItem(shared.projectId, shared.folderId, 'file', stored.id);
            added++;
          } catch (error) {
            announce(teamFileMessage(error, 'upload'), { assertive: true });
          }
        }
        if (added) sayAdded(added);
        if (o.mounted()) await o.refresh();
        return true;
      }
      const folderId = o.folderTarget();
      if (!folderId) return false;
      const { storeUserUpload } = await import('./picker.ts');
      let added = 0;
      for (const file of files) {
        try {
          const stored = await storeUserUpload(o.host, file, { sourceHint: 'drop' });
          await o.addToFolder(folderId, stored.id);
          added++;
        } catch (error) {
          const message = (error as { code?: unknown }).code ? (error as Error).message : tRaw('Upload failed: {message}', { message: (error as Error).message });
          announce(message, { assertive: true });
        }
      }
      if (added) sayAdded(added);
      if (o.mounted()) await o.refresh();
      return true;
    },
  };
}

/**
 * Open the Projects drop door at mount. Projects reads the whole library before it first
 * paints, and on a first visit that read also waits for a module to download. A file
 * dropped meanwhile, on the boot screen or on the route's Loading card, is held while
 * the view loads (lib/drop-early.ts), and this call keeps it held past the mount until
 * the router listens on the root. The view calls the returned attach after each render:
 * the router then takes over the root, the held file is dropped again where it was, and
 * the router files what it stores into the folder on screen. Attaching again replaces
 * the live attachment.
 */
export function projectsDropDoor(viewEl: HTMLElement, o: ProjectsDropContext): () => void {
  holdEarlyDrops(viewEl);
  let router: Promise<typeof import('../lib/drop-router.ts')> | undefined;
  let folderDropsAbort: AbortController | undefined;
  return () => {
    folderDropsAbort?.abort();
    folderDropsAbort = wireFolderTileFileDrops(viewEl, o);
    // Cards carried over from Tools and Assets land here too (lib/projects-tab-drop.ts).
    setProjectsRefresh(() => { if (o.mounted()) void o.refresh(); });
    wireAssetFolderDrops(viewEl, o.host, o.folderTarget, folderDropsAbort.signal);
    router ??= import('../lib/drop-router.ts');
    void router.then(({ attachDropRouter }) => {
      if (!o.mounted()) return;
      attachDropRouter(viewEl, o.host, { ...projectsDropHooks(o), onStored: (ids) => {
        const target = o.folderTarget();
        void (async () => { if (target) for (const id of ids) await o.addToFolder(target, id); await o.refresh(); })();
      } });
    });
  };
}

/**
 * External OS files dropped directly onto a local folder tile, rail chip, breadcrumb or
 * writable shared project tile file straight into that target folder without opening a
 * modal chooser. `.lolly` files still bubble to attachDropRouter so its session intake runs.
 */
export function wireFolderTileFileDrops(root: HTMLElement, o: ProjectsDropContext): AbortController {
  const ac = new AbortController();
  const { signal } = ac;
  const isExternalFileDrag = (dt: DataTransfer | null | undefined): boolean =>
    Boolean(dt?.types?.includes('Files') && !dt.types.some(type => type === 'application/x-lolly-local-items' || type.startsWith('text/lolly-')));

  const ingestLocalFolderDrop = async (folderId: string | null, rawFiles: readonly File[]): Promise<void> => {
    const [{ storeUserUpload }, { expandArchiveFiles, isIgnoredUploadName }] = await Promise.all([
      import('./picker.ts'),
      import('../lib/archive-ingest.ts'),
    ]);
    const files = (await expandArchiveFiles([...rawFiles])).filter(f => !isIgnoredUploadName(f.name));
    let added = 0;
    for (const file of files) {
      try {
        const stored = await storeUserUpload(o.host, file, { sourceHint: 'drop' });
        if (folderId) await o.addToFolder(folderId, stored.id);
        added++;
      } catch (error) {
        const message = (error as { code?: unknown }).code ? (error as Error).message : tRaw('Upload failed: {message}', { message: (error as Error).message });
        announce(message, { assertive: true });
      }
    }
    if (added) announce(added === 1 ? t('Added 1 file to this folder.') : tRaw('Added {n} files to this folder.', { n: added }));
    if (o.mounted()) await o.refresh();
  };

  const ingestSharedProjectDrop = async (projectId: string, folderId: string | null, rawFiles: readonly File[]): Promise<boolean> => {
    if (!(await import('../org/index.ts')).orgConfig()?.sharing?.projectFiles) return false;
    const [{ uploadTeamFile, teamFileMessage }, { moveTeamFolderItem }, { expandArchiveFiles, isIgnoredUploadName }] = await Promise.all([
      import('../org/team-files.ts'),
      import('../org/team-folders.ts'),
      import('../lib/archive-ingest.ts'),
    ]);
    const files = (await expandArchiveFiles([...rawFiles])).filter(f => !isIgnoredUploadName(f.name));
    let added = 0;
    for (const file of files) {
      try {
        const stored = await uploadTeamFile(projectId, file, file.name);
        if (folderId) await moveTeamFolderItem(projectId, folderId, 'file', stored.id);
        added++;
      } catch (error) {
        announce(teamFileMessage(error, 'upload'), { assertive: true });
      }
    }
    if (added) announce(added === 1 ? t('Added 1 file to this folder.') : tRaw('Added {n} files to this folder.', { n: added }));
    if (o.mounted()) await o.refresh();
    return true;
  };

  for (const el of root.querySelectorAll<HTMLElement>('.folder-tile[data-kind="folder"][data-ref], [data-drop-folder], .projects-crumbs [data-open-folder-nav]')) {
    const rawDest = el.dataset.ref ?? el.dataset.dropFolder ?? el.dataset.openFolderNav ?? '';
    if (rawDest === '__templates__') continue;
    const destId = rawDest === '' || rawDest === '__root__' || rawDest === '__uncategorised__' ? null : rawDest;
    if (!destId && el.matches('.folder-tile')) continue;
    el.addEventListener('dragover', (e) => {
      if (!isExternalFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      el.classList.add('is-drop');
    }, { signal });
    el.addEventListener('dragleave', (e) => {
      if (!(e.relatedTarget && el.contains(e.relatedTarget as Node))) el.classList.remove('is-drop');
    }, { signal });
    el.addEventListener('drop', (e) => {
      el.classList.remove('is-drop');
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!isExternalFileDrag(e.dataTransfer) || !files.length || files.some(isLolly)) return;
      e.preventDefault();
      e.stopPropagation();
      void ingestLocalFolderDrop(destId, files);
    }, { signal });
  }

  for (const tile of root.querySelectorAll<HTMLElement>('.folder-tile[data-kind="team-project"][data-team-writable="true"][data-ref]')) {
    const projectId = tile.dataset.ref!;
    const href = tile.querySelector<HTMLAnchorElement>('a.tile-primary')?.getAttribute('href') ?? '';
    const subFolder = new URLSearchParams(href.split('?')[1] ?? '').get('folder') || null;
    tile.addEventListener('dragover', (e) => {
      if (!isExternalFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      tile.classList.add('is-drop');
    }, { signal });
    tile.addEventListener('dragleave', (e) => {
      if (!(e.relatedTarget && tile.contains(e.relatedTarget as Node))) tile.classList.remove('is-drop');
    }, { signal });
    tile.addEventListener('drop', (e) => {
      tile.classList.remove('is-drop');
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!isExternalFileDrag(e.dataTransfer) || !files.length || files.some(isLolly)) return;
      e.preventDefault();
      e.stopPropagation();
      void ingestSharedProjectDrop(projectId, subFolder, files);
    }, { signal });
  }
  return ac;
}

export function wireProjectFolderTargets(
  root: HTMLElement, parentId: string | null, uncategorised: string,
  { store, selected, applySelectionMove }: {
    store: ReturnType<typeof createFolderStore>;
    selected: ReadonlyMap<string, string>;
    applySelectionMove(dest: string | null): Promise<void>;
  },
  afterMove: (destination: string | null, movedItems: Array<{ kind: string; ref: string }>) => Promise<void>,
): void {
  const readMoveItems = (dt: DataTransfer): Array<{ kind: string; ref: string }> => {
    const folder = dt.getData('text/lolly-folder');
    const image = dt.getData('text/lolly-image');
    const ref = folder || image || dt.getData('text/lolly-session');
    if (!ref) return [];
    if (selected.size > 1 && selected.has(ref)) {
      return [...selected].filter(([, k]) => k !== 'template').map(([r, k]) => ({ kind: k, ref: r }));
    }
    return [{ kind: folder ? 'folder' : image ? 'image' : 'session', ref }];
  };
  async function moveDragged(dt: DataTransfer, dest: string | null): Promise<Array<{ kind: string; ref: string }> | null> {
    const folder = dt.getData('text/lolly-folder');
    const image = dt.getData('text/lolly-image');
    const ref = folder || image || dt.getData('text/lolly-session');
    if (!ref) return null;
    const moved = readMoveItems(dt);
    if (selected.size > 1 && selected.has(ref)) await applySelectionMove(dest);
    else if (folder && folder === dest) {
      rejectActiveBrowseDrop();
      showDropRejectedToast(t('A folder cannot move into itself'));
      return null;
    }
    else if (folder) await store.moveFolder(folder, dest);
    else await store.moveItem(ref, dest, image ? 'image' : 'session');
    return moved;
  }
  // A folder tile accepts a drop on its open button.
  const targets: HTMLElement[] = [
    ...root.querySelectorAll<HTMLElement>('[data-drop-folder]'),
    ...[...root.querySelectorAll('.folder-tile--folder')].map(t => t.querySelector<HTMLElement>('[data-open-folder]')).filter(Boolean) as HTMLElement[],
  ];
  // Hovering over a folder for 650 ms opens the next level during the drag.
  let springTimer: ReturnType<typeof setTimeout> | undefined;
  const armSpring = (dest: string | null): void => {
    clearTimeout(springTimer);
    springTimer = setTimeout(() => {
      window.location.hash = dest ? `#/p/${dest}` : '#/p';
    }, 650);
  };
  const disarmSpring = (): void => clearTimeout(springTimer);
  root.addEventListener('dragend', disarmSpring);
  // Breadcrumbs and the back arrow accept drops into an ancestor.
  for (const crumb of root.querySelectorAll<HTMLElement>('.projects-crumbs [data-open-folder-nav], .projects-back')) {
    const dest = crumb.dataset.openFolderNav ?? parentId ?? '';
    const destId = dest === '' ? null : dest;
    const crumbLabel = crumb.textContent?.trim() || t('Projects');
    crumb.addEventListener('dragover', (e) => {
      if ((e as DragEvent).dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      crumb.classList.add('is-drop');
      setActiveBrowseDragVerb(t('Move to {folder}', { folder: crumbLabel }));
      armSpring(destId);
    });
    crumb.addEventListener('dragleave', () => {
      crumb.classList.remove('is-drop');
      setActiveBrowseDragVerb(null);
      disarmSpring();
    });
    crumb.addEventListener('drop', async (e) => {
      if ((e as DragEvent).dataTransfer?.types.includes('Files')) return;
      e.preventDefault(); crumb.classList.remove('is-drop'); setActiveBrowseDragVerb(null); disarmSpring();
      const dt = (e as DragEvent).dataTransfer!;
      const moved = await moveDragged(dt, destId);
      if (!moved) return;
      acceptActiveBrowseDrop(crumb);
      await afterMove(destId, moved);
    });
  }
  targets.forEach(target => {
    const folderRef = (target.dataset.dropFolder || target.dataset.openFolder)!;
    const hit = target.closest<HTMLElement>('[data-drop-folder]') || target.closest<HTMLElement>('.folder-tile');
    const springDest = (folderRef === uncategorised || folderRef === '__root__') ? null : folderRef;
    const destLabel = hit?.querySelector('.tile-title')?.textContent?.trim() || hit?.textContent?.trim() || t('Projects');
    target.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types.includes('Files') || hit?.classList.contains('is-dragging')) return;
      e.preventDefault();
      (e as DragEvent).dataTransfer!.dropEffect = 'move';
      setActiveBrowseDragVerb(t('Move to {folder}', { folder: destLabel }));
      if (target.closest('.folder-tile--folder') && !hit?.classList.contains('is-drop')) armSpring(springDest);
      hit?.classList.add('is-drop');
    });
    target.addEventListener('dragleave', e => {
      if (e.relatedTarget instanceof Node && target.contains(e.relatedTarget)) return;
      hit?.classList.remove('is-drop');
      setActiveBrowseDragVerb(null);
      disarmSpring();
    });
    target.addEventListener('drop', async (e) => {
      if ((e as DragEvent).dataTransfer?.types.includes('Files')) return;
      e.preventDefault(); hit?.classList.remove('is-drop'); setActiveBrowseDragVerb(null); disarmSpring();
      const dt = (e as DragEvent).dataTransfer!;
      const moved = await moveDragged(dt, springDest);
      if (!moved) return;
      acceptActiveBrowseDrop(hit);
      await afterMove(springDest, moved);
      announce(t('Moved'));
    });
  });
}

export function settleFolder(viewEl: HTMLElement, folderId: string): void {
  viewEl.querySelector(`.folder-tile[data-kind="folder"][data-ref="${CSS.escape(folderId)}"]`)?.classList.add('is-just-grouped');
}
