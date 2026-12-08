// SPDX-License-Identifier: MPL-2.0
/** Browse one shared project's folders without importing its files onto the device. */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { getSessionSource, readSourceProjects, type TeamProjectRef } from '../../lib/session-source.ts';
import type { AssetSourceNode } from '../../lib/asset-source-tree.ts';
import { getInstanceBase } from '../../lib/instance.ts';
import { listTeamFiles, type TeamFile } from '../../org/team-files.ts';
import { listTeamFolders, teamItemFolder, teamFolderPath, type TeamFolder } from '../../org/team-folders.ts';
import { projectFileUrl, prepareProjectAsset } from '../../org/team-project-assets.ts';
import { updateRouteParams } from '../../lib/url-state.ts';
import { icon } from '../../lib/icons.ts';
import { escape as esc } from '../../utils.ts';
import { t, tn } from '../../i18n.ts';
import type { CatCtx } from './context.ts';

export const projectSourceId = (project = '', folder = '') => JSON.stringify(['team-projects', project, folder]);
export function projectSourceSelection(value: string): { project: string; folder: string } | null {
  try { const parts: unknown = JSON.parse(value); return Array.isArray(parts) && parts.length === 3 && parts[0] === 'team-projects' && typeof parts[1] === 'string' && typeof parts[2] === 'string' ? { project: parts[1], folder: parts[2] } : null; }
  catch { return null; }
}
export function projectFileRef(file: TeamFile): AssetRef {
  const format = String(file.asset.format ?? file.name.split('.').at(-1) ?? '').toLowerCase();
  const type: AssetRef['type'] = file.contentType.startsWith('image/') ? format === 'svg' ? 'vector' : 'raster' : file.contentType.startsWith('video/') ? 'video' : file.contentType.startsWith('audio/') ? 'audio' : file.contentType.startsWith('font/') ? 'font' : 'data';
  return { source: 'remote', id: `project/${file.projectId}/${file.id}`, type, format, url: projectFileUrl(file.projectId, file.id), checksum: file.checksum, version: file.checksum,
    meta: { name: file.name, bytes: file.size, projectId: file.projectId, projectFileId: file.id, projectChecksum: file.checksum, fileRole: 'original', _placeholder: true } };
}

export function projectsOps(cat: CatCtx) {
  let projects: TeamProjectRef[] = [], folders: TeamFolder[] = [], files: TeamFile[] = [];
  let scopeSource = getSessionSource(), scopeBase = getInstanceBase();
  let signature = '', generation = 0, preloading = false, loading = false, error = '', page = 0, disposed = false;
  const prepared = new Map<string, Awaited<ReturnType<typeof prepareProjectAsset>>>();
  const active = () => !!projectSourceSelection(cat.sourceSelection);
  const shared = (ref: AssetRef | undefined) => typeof ref?.meta?.projectFileId === 'string';
  const reconcile = () => {
    for (const [id, ref] of cat.assetById) if (shared(ref) && !cat.selected.has(id)) cat.assetById.delete(id);
    for (const file of files) { const ref = projectFileRef(file); if (!cat.selected.has(ref.id)) cat.assetById.set(ref.id, ref); }
  };
  const paint = () => { if (!disposed && cat.mounted) { reconcile(); cat.sections.renderBody(); cat.sources.mount(); } };
  const preloadProjects = async () => {
    const source = getSessionSource(), base = getInstanceBase();
    if (!source || preloading || projects.length > 0) return;
    preloading = true;
    try {
      const got = await readSourceProjects(source);
      if (disposed || !cat.mounted || source !== getSessionSource() || base !== getInstanceBase() || !got.ok) return;
      projects = got.items;
      cat.sources.mount();
    } catch { /* Source listing remains lazy until selected. */ }
    finally { preloading = false; }
  };
  const load = async () => {
    const selection = projectSourceSelection(cat.sourceSelection), source = getSessionSource(), base = getInstanceBase(), ticket = ++generation;
    if (!selection || !source) return;
    loading = true; error = ''; files = []; folders = []; paint();
    try {
      const got = await readSourceProjects(source);
      if (!got.ok) throw new Error('Shared projects could not be loaded.');
      let nextFiles: TeamFile[] = [], nextFolders: TeamFolder[] = [];
      if (selection.project) {
        if (!got.items.some(project => project.id === selection.project)) throw new Error('This shared project is unavailable.');
        const [listed, tree] = await Promise.all([listTeamFiles(selection.project), listTeamFolders(selection.project)]);
        nextFiles = listed.files; nextFolders = tree;
        if (selection.folder && !tree.some(folder => folder.id === selection.folder)) throw new Error('This shared folder is unavailable.');
      }
      if (disposed || ticket !== generation || base !== getInstanceBase() || source !== getSessionSource()) return;
      projects = got.items; files = nextFiles; folders = nextFolders;
      if (selection.project) {
        cat.sourceExpanded.add(projectSourceId()); cat.sourceExpanded.add(projectSourceId(selection.project));
        for (const folder of teamFolderPath(folders, selection.folder || null)) cat.sourceExpanded.add(projectSourceId(selection.project, folder.id));
      }
    } catch (cause) {
      if (disposed || ticket !== generation || base !== getInstanceBase() || source !== getSessionSource()) return;
      projects = []; files = []; folders = []; error = (cause as Error).message;
      for (const [id, ref] of cat.assetById) if (shared(ref)) { cat.assetById.delete(id); cat.selected.delete(id); }
      cat.sections.closeDetails();
    } finally { if (!disposed && ticket === generation) { loading = false; paint(); } }
  };
  const sync = () => {
    if (scopeSource !== getSessionSource() || scopeBase !== getInstanceBase()) {
      scopeSource = getSessionSource(); scopeBase = getInstanceBase(); projects = [];
      for (const [id, ref] of cat.assetById) if (shared(ref)) { cat.assetById.delete(id); cat.selected.delete(id); }
      cat.sections.closeDetails();
    }
    const key = JSON.stringify([getSessionSource()?.scope, getInstanceBase(), cat.sourceSelection]);
    if (key === signature) return;
    signature = key; page = 0; ++generation; files = []; folders = [];
    if (active()) queueMicrotask(() => { void load(); });
    else if (getSessionSource() && projects.length === 0) queueMicrotask(() => { void preloadProjects(); });
  };
  const tree = (): AssetSourceNode | null => {
    if (!getSessionSource()) return null;
    const selection = projectSourceSelection(cat.sourceSelection);
    const branch = (project: string, parent: string | null, seen = new Set<string>()): AssetSourceNode[] => folders.filter(folder => folder.parentId === parent && !seen.has(folder.id)).map(folder => ({ id: projectSourceId(project, folder.id), label: folder.name, children: branch(project, folder.id, new Set([...seen, folder.id])) }));
    return { id: projectSourceId(), label: t('Shared projects'), children: projects.map(project => ({ id: projectSourceId(project.id), label: project.name, ...(selection?.project === project.id ? { children: branch(project.id, null) } : {}) })) };
  };
  const visible = () => {
    const selection = projectSourceSelection(cat.sourceSelection);
    return files.filter(file => teamItemFolder(folders, { kind: 'file', ref: file.id }) === (selection?.folder || null))
      .map(projectFileRef).filter(ref => !cat.hiddenSet.has(ref.id) && cat.filters.matchesType(ref) && String(ref.meta?.name ?? '').toLowerCase().includes(cat.query.trim().toLowerCase()));
  };
  const html = () => {
    if (!active()) return '';
    const selection = projectSourceSelection(cat.sourceSelection)!, project = projects.find(row => row.id === selection.project), refs = visible();
    page = Math.min(page, Math.max(0, Math.ceil(refs.length / 100) - 1));
    const heading = [project?.name ?? t('Shared projects'), ...teamFolderPath(folders, selection.folder || null).map(folder => folder.name)].join(' / ');
    const statusText = loading ? t('Loading…') : error || (!selection.project ? tn('1 shared project', '{count} shared projects', { count: projects.length }) : tn('1 file in this folder', '{count} files in this folder', { count: refs.length }));
    const filteredProjects = !selection.project ? projects.filter(p => !cat.query || p.name.toLowerCase().includes(cat.query)) : [];
    const rootGrid = !selection.project && !loading
      ? `<div class="cat-grid">${filteredProjects.map(p => `<button type="button" class="cat-project-card" data-project-pick="${esc(p.id)}"><span class="cat-project-card-icon">${icon('folderUsers')}</span><span class="cat-project-card-name">${esc(p.name)}</span></button>`).join('')}</div>`
      : `<div class="cat-grid">${refs.slice(page * 100, (page + 1) * 100).map(cat.thumbs.assetTile).join('')}</div>`;
    return `<section class="cat-remote" aria-label="${t('Shared projects')}" aria-busy="${loading}"><h2>${esc(heading)}</h2><div class="cat-remote-controls"><button type="button" class="btn btn--ghost${cat.sourcesOpen ? ' is-on' : ''}" data-browse-sources aria-expanded="${cat.sourcesOpen}">${icon('folder', { size: 15 })} <span>${t('Sources')}</span></button><button type="button" class="btn btn--ghost" data-project-assets="refresh">${t('Refresh')}</button></div><p role="${error ? 'alert' : 'status'}">${esc(statusText)}</p>${rootGrid}${refs.length > 100 ? `<div class="cat-remote-controls"><button type="button" class="btn" data-project-assets="previous"${page ? '' : ' disabled'}>${t('Previous page')}</button><span>${page + 1}</span><button type="button" class="btn" data-project-assets="next"${(page + 1) * 100 < refs.length ? '' : ' disabled'}>${t('Next page')}</button></div>` : ''}</section>`;
  };
  const click = (event: Event) => {
    const pick = (event.target as Element).closest<HTMLElement>('[data-project-pick]')?.dataset.projectPick;
    if (pick) {
      cat.sourceSelection = projectSourceId(pick);
      cat.sourceExpanded.add(projectSourceId());
      updateRouteParams({ sourceNode: cat.sourceSelection });
      sync();
      paint();
      return;
    }
    const action = (event.target as Element).closest<HTMLElement>('[data-project-assets]')?.dataset.projectAssets;
    if (!action) return;
    if (action === 'refresh') void load(); else { page += action === 'next' ? 1 : -1; paint(); }
  };
  cat.viewEl.addEventListener('click', click);
  const prepare = async (ref: AssetRef): Promise<AssetRef> => {
    const file = files.find(file => file.id === ref.meta?.projectFileId);
    if (!file || file.checksum !== ref.checksum) throw new Error('This shared file is unavailable or changed. Refresh the folder.');
    const source = getSessionSource(), base = getInstanceBase();
    const got = await prepareProjectAsset(file.projectId, file);
    if (disposed || source !== getSessionSource() || base !== getInstanceBase()) { got.dispose(); throw new Error('The connected workspace changed.'); }
    prepared.get(ref.id)?.dispose(); prepared.set(ref.id, got);
    return { ...got.ref, id: ref.id };
  };
  return { active, shared, sync, reconcile, tree, html, visible, prepare, dispose() { disposed = true; ++generation; for (const value of prepared.values()) value.dispose(); cat.viewEl.removeEventListener('click', click); } };
}
