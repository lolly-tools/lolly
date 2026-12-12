// SPDX-License-Identifier: MPL-2.0
/**
 * Files dropped from the desktop onto an open folder land in that folder (lolly plan
 * 299): a local folder files each upload there, and a shared project or shared folder
 * uploads each file to the project and files it in that folder. At the top of
 * Projects, and for `.lolly` files, the drop chooser runs as before, because there
 * the person still has a choice to make.
 */
import { startCardDrag } from '../lib/card-drag-motion.ts';
import { setProjectsRefresh, wireAssetFolderDrops } from '../lib/projects-tab-drop.ts';
import type { PickerHost } from './picker.ts';
import type { DropChooserHooks } from '../lib/drop-router.ts';
import { holdEarlyDrops } from '../lib/drop-early.ts';
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';

/** Local project tiles use the same move payload in the grid and list. */
export function wireProjectDragSources(root: HTMLElement, selected: ReadonlyMap<string, string>, onAction: (action: 'folder' | 'batch', ref: string) => void): void {
  let source: HTMLElement | null = null;
  let active: HTMLElement | null = null;
  function clear(): void {
    active?.classList.remove('is-drop');
    active = null;
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-create-btn="folder"], .projects-batch-btn')) {
    const action = button.matches('.projects-batch-btn') ? 'batch' : 'folder';
    button.addEventListener('dragover', event => {
      if (!source || source.dataset.kind === 'folder' || !event.dataTransfer) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = action === 'batch' ? 'copy' : 'move';
      if (active !== button) clear();
      active = button;
      button.classList.add('is-drop');
    });
    button.addEventListener('dragleave', event => {
      if (!button.contains(event.relatedTarget as Node | null)) clear();
    });
    button.addEventListener('drop', event => {
      clear();
      if (!source || source.dataset.kind === 'folder') return;
      const ref = source.dataset.ref!;
      if (event.dataTransfer?.getData('text/lolly-' + source.dataset.kind) !== ref) return;
      event.preventDefault();
      event.stopPropagation();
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
