// SPDX-License-Identifier: MPL-2.0
/** Shared projects are folder screens inside Projects, with ordinary cards and routes. */
import '../styles/parts/team-projects.css';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { getSessionSource, readSourceProjects, readSourceSessions } from '../lib/session-source.ts';
import { folderTile, sessionTile } from '../folder-tiles.ts';
import { createTeamFolder, listTeamFolders, moveTeamFolderItem, teamFolderHref, teamFolderPath, teamItemFolder, TeamFolderError } from './team-folders.ts';
import { icon, type IconName } from '../lib/icons.ts';
import { chooseFiles } from '../lib/drop-file-picker.ts';
import { pickProjectUpload, uploadProjectFiles } from './team-project-upload.ts';
import { actionButton, mountActionToolbar } from '../components/action-button.ts';
import { tRaw } from '../i18n.ts';
import type { ProjectsViewMode } from '../views/projects-view-options.ts';
import { applyDensity, readDensity } from '../components/browse-layout.ts';
import { applyCardSize, readCardSize } from '../components/view-options.ts';
import { confirmDialog, promptDialog } from '../components/confirm-dialog.ts';
import { mountModal } from '../components/modal.ts';
import { duplicateProjectItem } from './team-project-duplicate.ts';
import { mountTeamProjectActions } from './team-project-actions.ts';
import { orgConfig } from './index.ts';
import { activityLabel, canWriteProject, invitePolicy, isManagerPlus, peopleAccess, projectAudienceLabel, roleLabel } from './team-access.ts';
import { buildNewProjectForm } from './team-project-form.ts';
import { buildPeoplePanel, copyText } from './team-people.ts';
import { deleteTeamSession, renameTeamProject, renameTeamSession, teamProjectLinkUrl } from './project-members.ts';
import { fetchTeamSession } from './session-source.ts';
import { getInstanceBase } from '../lib/instance.ts';
import { openTeamSession, teamOpenMessage } from './team-open.ts';
import { noteProjectOpened } from './opened-projects.ts';
import { buildTeamFilesPanel } from './team-files-panel.ts';
import { listTeamFiles, teamFileMessage, type TeamFile } from './team-files.ts';
import type { ProjectAssetPageOptions } from '../components/project-asset-page.ts';
import { buildProjectAsset, teamAssetTiles } from './team-project-assets.ts';
import { hydrateInstanceImages } from '../lib/instance-image.ts';
import { hydrateSharedPreviews } from './team-previews.ts';
import { tokenize } from '../lib/search/match.ts';
import { buildFolderHaystack, matchesHaystack } from '../lib/search/projects-source.ts';
import { mountInviteLinkControl } from '../components/invite-link-control.ts';
import { projectInviteLinks } from './project-invite-links.ts';
import { showProjectInviteLink, canManageSharedProject, convertSharedProjectToLocalWithConfirm, deleteSharedProjectWithConfirm } from './project-sharing.ts';
import type { FolderHost } from '../folders.ts';
import type { BodyPopoverHandle } from '../components/body-popover.ts';
import { openNewFileDialog } from '../lib/project-text-file.ts';
import { mountProjectAgentsPanel } from './project-agents-panel.ts';

interface ProjectViewOptions {
  host: HostV1;
  projectId: string;
  create: boolean;
  tab: string;
  fileId?: string;
  toolName: (id: string) => string;
  tools?: Array<{ id: string; name: string }>;
  beforeNavigate: () => void;
  isMounted: () => boolean;
  query?: string;
  list?: boolean;
  layout?: () => ProjectsViewMode;
  head?: () => string;
  sort?: string;
  reversed?: boolean;
  assetId?: string;
  assetPreview?(projectId: string, file: TeamFile): ProjectAssetPageOptions['preview'];
  folderId?: string;
  /** Save one session to disk as a `.lolly` file (views/projects-team-download.ts). */
  downloadSession?(sessionId: string, name: string, current: () => boolean): Promise<void>;
}

export interface TeamProjectViewUpdate {
  query?: string;
  list?: boolean;
  layout?: () => ProjectsViewMode;
  head?: () => string;
  sort?: string;
  reversed?: boolean;
}

export type TeamProjectViewHandle = (() => void) & {
  updateView?: (next: TeamProjectViewUpdate) => boolean;
};

export function mountTeamProjectView(container: HTMLElement, opts: ProjectViewOptions): TeamProjectViewHandle {
  const source = getSessionSource(), abort = new AbortController();
  let disposed = false, ticket = 0, opening = false;
  let currentQuery = opts.query ?? '';
  let currentList = opts.list ?? false;
  let currentLayout = opts.layout;
  let currentHead = opts.head;
  let currentSort = opts.sort ?? 'modified';
  let currentReversed = opts.reversed ?? false;
  let renderLoadedContents: (() => void) | undefined;
  let clearToolbar: (() => void) | undefined;
  let clearPreviews: (() => void) | undefined;
  let clearAssetPreview: (() => void) | undefined;
  let clearActions: (() => void) | undefined;
  let clearAgents: (() => void) | undefined;
  let clearPresence: (() => void) | undefined;
  let clearInvite: (() => void) | undefined, invitation: BodyPopoverHandle | undefined;
  let createFileAction: (() => void) | undefined, closeNewFile: (() => void) | undefined, closeNewSession: (() => void) | undefined;
  let createFolderAction: (() => void) | undefined;
  let uploadFilesAction: (() => void) | undefined;
  container.addEventListener('lolly:team-file-create', () => createFileAction?.(), { signal: abort.signal });
  container.addEventListener('lolly:team-folder-create', () => createFolderAction?.(), { signal: abort.signal });
  container.addEventListener('lolly:team-file-upload', () => uploadFilesAction?.(), { signal: abort.signal });
  const current = () => !disposed && container.isConnected && opts.isMounted() && source === getSessionSource();
  const node = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el;
  };
  const button = (label: string, action: () => void, primary = false, symbol?: IconName) => {
    const el = symbol ? actionButton(label, symbol, primary) : node('button', label, `btn${primary ? ' btn--primary' : ''}`); el.type = 'button'; el.addEventListener('click', action, { signal: abort.signal }); return el;
  };
  const breadcrumbs = node('nav', undefined, 'projects-crumbs'); breadcrumbs.setAttribute('aria-label', tRaw('Folder path'));
  const root = node('a', tRaw('Projects')); root.href = '#/p'; breadcrumbs.append(root);
  container.append(breadcrumbs);
  const setBreadcrumbs = (entries: Array<{ name: string; href: string; folder?: string | null }>) => {
    breadcrumbs.replaceChildren(root);
    for (const [index, entry] of entries.entries()) {
      const separator = node('span', '/', 'projects-crumb-sep'); separator.setAttribute('aria-hidden', 'true');
      const crumb = index === entries.length - 1 ? node('span', entry.name) : node('a', entry.name);
      // A crumb with data-team-folder takes dropped shared items (team-project-actions.ts).
      if (crumb instanceof HTMLAnchorElement) { crumb.href = entry.href; if (entry.folder !== undefined) crumb.dataset.teamFolder = entry.folder ?? ''; } else crumb.setAttribute('aria-current', 'page');
      breadcrumbs.append(separator, crumb);
    }
  };
  const body = node('div', undefined, 'team-project-content'); container.append(body);
  const failure = (status: number, retry: () => void) => {
    body.replaceChildren(node('p', teamOpenMessage(status), 'team-project-notice'), button(tRaw('Try again'), retry));
  };
  if (!source) { body.append(node('p', tRaw('Sign in to your workspace to open shared projects.'), 'team-project-notice')); return () => { closeNewFile?.(); disposed = true; abort.abort(); }; }
  if (opts.create) {
    const writer = source.write;
    body.append(node('h2', tRaw('New team project')), node('p', tRaw('Create a shared folder for your team’s sessions. Choose people after creating the project.'), 'team-project-notice'));
    if (!writer?.projectOptions().canCreate) body.append(node('p', tRaw('This instance does not let you create projects.'), 'team-project-notice'));
    else body.append(buildNewProjectForm(writer, { onCreated: project => {
      if (current()) window.location.hash = `#/p?team=${encodeURIComponent(project.id)}&tab=people`;
    }, onCancel: () => { window.location.hash = '#/p'; } }));
  } else void load();

  const refresh = () => {
    if (!opts.create && opts.tab === 'sessions' && !opening && current() && document.visibilityState === 'visible' && !body.querySelector('form') && !document.querySelector('dialog[open]')) void load();
  };
  window.addEventListener('focus', refresh, { signal: abort.signal });
  const timer = window.setInterval(refresh, 60_000);

  async function load(message?: string): Promise<void> {
    if (!source || !current()) return;
    const my = ++ticket;
    createFolderAction = undefined; createFileAction = undefined; uploadFilesAction = undefined; renderLoadedContents = undefined; closeNewFile?.(); closeNewSession?.();
    clearToolbar?.(); clearToolbar = undefined;
    clearPreviews?.(); clearPreviews = undefined;
    clearAssetPreview?.(); clearAssetPreview = undefined;
    clearActions?.(); clearActions = undefined;
    clearPresence?.(); clearPresence = undefined;
    clearAgents?.(); clearAgents = undefined;
    clearInvite?.(); clearInvite = undefined; invitation?.close(); invitation = undefined;
    body.replaceChildren(node('p', tRaw('Loading…'), 'team-project-notice'));
    const projects = await readSourceProjects(source);
    if (!current() || my !== ticket) return;
    if (!projects.ok) { failure(projects.status, () => { void load(); }); return; }
    const project = projects.items.find(p => p.id === opts.projectId);
    if (!project) { failure(403, () => { void load(); }); return; }
    const projectId = project.id, projectRole = project.myRole;
    setBreadcrumbs([{ name: project.name, href: teamFolderHref(project.id) }]);
    noteProjectOpened(project.id);
    document.title = tRaw('{name} - Lolly', { name: project.name });
    const head = node('header', undefined, 'team-project-head'), identity = node('div', undefined, 'team-project-identity');
    const glyph = node('span', undefined, 'team-project-glyph'); glyph.innerHTML = icon('folderUsers'); glyph.setAttribute('aria-hidden', 'true');
    const title = node('div'), name = node('h2', project.name); name.tabIndex = -1;
    title.append(name, node('p', [projectAudienceLabel(project), project.myRole ? roleLabel(project.myRole) : ''].filter(Boolean).join(' · '), 'team-project-notice'));
    identity.append(glyph, title); head.append(identity);
    const actions = node('div', undefined, 'team-project-actions action-toolbar');
    if (isManagerPlus(projectRole)) {
      actions.append(button(tRaw('Share'), () => { window.location.hash = `#/p?team=${encodeURIComponent(projectId)}&tab=people`; }, false, 'users'));
      clearInvite = mountInviteLinkControl(actions, projectInviteLinks(projectId, invitePolicy(orgConfig()), () => current() && my === ticket));
    }
    const copy = button(tRaw('Copy project link'), () => { void copyText(teamProjectLinkUrl(project.id)).then(ok => {
      if (current()) notice.textContent = ok ? tRaw('Link copied') : tRaw('Could not copy. Try again.');
    }); }, false, 'link'); actions.append(copy);
    const canWrite = canWriteProject(project.myRole) && orgConfig()?.can?.['session.edit'] !== false;
    const canCreateSession = canWrite && orgConfig()?.can?.['session.create'] !== false && source.write?.projectOptions().canSave !== false;
    const canUpload = canWrite && opts.tab === 'sessions' && orgConfig()?.sharing?.projectFiles;
    const uploadActions: HTMLButtonElement[] = [];
    if (canUpload) {
      const add = async (files: File[]) => {
        if (!current() || my !== ticket || uploadActions.some(btn => btn.disabled)) return;
        for (const btn of uploadActions) btn.disabled = true;
        try {
          const result = await uploadProjectFiles(project.id, opts.folderId || null, files, msg => {
            if (current() && my === ticket) notice.textContent = msg;
          });
          if (current() && my === ticket) void load(result.error ?? result.message);
        } finally { for (const btn of uploadActions) btn.disabled = false; }
      };
      uploadFilesAction = () => chooseFiles('', add);
      uploadActions.push(button(tRaw('Add files'), uploadFilesAction, false, 'upload'));
      uploadActions.push(button(tRaw('Add from…'), async () => {
        try {
          const file = await pickProjectUpload(opts.host, project.name, msg => {
            if (current() && my === ticket) notice.textContent = msg;
          });
          if (file) await add([file]);
        } catch (error) { notice.textContent = teamFileMessage(error, 'upload'); }
      }, false, 'image'));
      // A folder must be resolved before its files can be placed.
      for (const btn of uploadActions) btn.disabled = true;
      actions.append(...uploadActions);
    }
    if (source.write && canCreateSession && opts.tab === 'sessions') actions.append(button(tRaw('New file'), () => createFileAction?.(), false, 'filePlus'));
    if (source.write && canCreateSession) actions.append(button(tRaw('New session'), () => showNewSession(), true, 'filePlus'));
    if (canWrite) actions.append(button(tRaw('New folder'), () => createFolderAction?.(), false, 'folderPlus'));
    if (isManagerPlus(projectRole)) actions.append(button(tRaw('Rename'), () => { void (async () => {
      const name = await promptDialog({ title: tRaw('Rename shared project'), message: tRaw('Project name'), value: project.name, confirmLabel: tRaw('Save') });
      if (!current() || !name?.trim() || name.trim() === project.name) return;
      const got = await renameTeamProject(projectId, name.trim().slice(0, 200));
      if (!current()) return;
      if (got.ok) void load(); else notice.textContent = tRaw('Could not rename this project. Refresh and try again.');
    })(); }, false, 'pen'));
    if (canManageSharedProject(projectRole)) {
      actions.append(button(tRaw('Convert to local only'), () => { void (async () => {
        const res = await convertSharedProjectToLocalWithConfirm(opts.host as HostV1 & FolderHost, project, () => current() && my === ticket);
        if (!current()) return;
        if (res.ok) window.location.hash = res.folderId ? `#/p/${encodeURIComponent(res.folderId)}` : '#/p';
      })(); }, false, 'download'));
      actions.append(button(tRaw('Delete project'), () => { void (async () => {
        const ok = await deleteSharedProjectWithConfirm(opts.host as HostV1 & FolderHost, project, () => current() && my === ticket);
        if (ok && current()) window.location.hash = '#/p';
      })(); }, false, 'trash'));
    }
    actions.append(button(tRaw('Refresh'), () => { void load(); }, false, 'refresh')); head.append(actions);
    const tabs = node('nav', undefined, 'team-project-tabs'); tabs.setAttribute('aria-label', tRaw('Shared project'));
    const addTab = (label: string, tab: string) => {
      const link = node('a', label, 'btn btn--sm btn--ghost'); link.href = `#/p?team=${encodeURIComponent(project.id)}&tab=${tab}`;
      if (opts.tab === tab || opts.tab === 'sessions' && tab === 'sessions') link.setAttribute('aria-current', 'page'); tabs.append(link);
    };
    addTab(tRaw('Contents'), 'sessions');
    addTab(tRaw('Agents'), 'agents');
    if (peopleAccess(project.myRole, invitePolicy(orgConfig())) !== 'hidden') addTab(tRaw('People'), 'people');
    if (orgConfig()?.sharing?.projectFiles) addTab(tRaw('Files'), 'files');
    const notice = node('p', message, 'team-project-notice'); notice.setAttribute('role', 'status');
    const content = node('div'); body.replaceChildren(head, tabs, notice, content);
    clearToolbar = mountActionToolbar(actions);
    if (opts.tab === 'agents') {
      clearAgents = mountProjectAgentsPanel(content, { projectId: project.id, projectName: project.name, isCurrent: () => current() && my === ticket }); return;
    }
    if (opts.tab === 'people') {
      content.append(buildPeoplePanel({ projectId: project.id, projectName: project.name, policy: invitePolicy(orgConfig()) })); return;
    }
    if (opts.tab === 'files') {
      if (orgConfig()?.sharing?.projectFiles) content.append(buildTeamFilesPanel({ projectId: project.id, fileId: opts.fileId, canUpload: canWrite, canRename: canWrite, canManage: isManagerPlus(projectRole), onBack: () => { window.location.hash = `#/p?team=${encodeURIComponent(project.id)}`; } }));
      else content.append(node('p', tRaw('Shared files are not available on this instance.'), 'team-project-notice'));
      return;
    }
    const [got, assets, folderData] = await Promise.all([
      readSourceSessions(source!, project.id),
      orgConfig()?.sharing?.projectFiles ? listTeamFiles(project.id).then(data => ({ files: data.files, error: '' }), error => ({ files: [], error: teamFileMessage(error, 'list') })) : Promise.resolve({ files: [], error: '' }),
      listTeamFolders(project.id).then(folders => ({ folders, error: '', missing: false }), error => ({ folders: [], error: String(error instanceof Error ? error.message : error),
        missing: error instanceof TeamFolderError && error.status === 404 })),
    ]);
    if (!current() || my !== ticket) return;
    if (!got.ok) { content.append(node('p', teamOpenMessage(got.status), 'team-project-notice'), button(tRaw('Try again'), () => { void load(); })); return; }
    if (assets.error) content.append(node('p', assets.error, 'team-project-notice'), button(tRaw('Try again'), () => { void load(); }));
    // An instance without shared folders shows the project flat; any other failure is
    // reported, and moves stay off until the folders can be read again.
    if (folderData.error && !folderData.missing) content.append(node('p', folderData.error, 'team-project-notice'));
    const folders = folderData.folders, folderId = opts.folderId || null, canOrganize = canWrite && !folderData.error;
    const folder = folders.find(f => f.id === folderId);
    if (folderId && !folder) { content.append(node('p', tRaw('This shared folder is unavailable. Return to the project or refresh.'), 'team-project-notice')); return; }
    const chain = []; let ancestor = folder; const seen = new Set<string>();
    while (ancestor && !seen.has(ancestor.id)) { seen.add(ancestor.id); chain.unshift(ancestor); ancestor = folders.find(f => f.id === ancestor!.parentId); }
    setBreadcrumbs([{ name: project.name, href: teamFolderHref(project.id), folder: null }, ...chain.map(entry => ({ name: entry.name, href: teamFolderHref(project.id, entry.id), folder: entry.id }))]);
    if (folder) head.querySelector('h2')!.textContent = folder.name;
    if (!folderId || canOrganize) for (const btn of uploadActions) btn.disabled = false;
    if (canOrganize) createFolderAction = showNewFolder;
    if (source.write && canCreateSession && (!folderId || canOrganize)) createFileAction = () => {
      closeNewFile?.();
      let savedId: string | undefined;
      closeNewFile = openNewFileDialog(async (file, stillWanted) => {
        if (!savedId) {
          const saved = await source.write!.createSession(projectId, { toolId: 'write', inputs: file.inputs, meta: { label: file.name } });
          if (saved.kind !== 'saved') throw new Error(saved.kind === 'file-error' ? saved.message : teamOpenMessage(saved.kind === 'error' ? saved.status : 409));
          savedId = saved.id;
        }
        if (!stillWanted()) return;
        if (folderId) await moveTeamFolderItem(projectId, folderId, 'session', savedId);
        if (stillWanted()) await open(savedId, notice);
      }, () => current() && my === ticket);
    };
    if (opts.assetId) {
      const file = assets.files.find(file => file.id === opts.assetId);
      if (file) {
        const page = buildProjectAsset(project.id, file, folderId, opts.assetPreview?.(project.id, file));
        clearAssetPreview = () => page.dispose();
        content.append(page);
      } else content.append(node('p', tRaw('This asset is unavailable. Return to the project or refresh to check your access.'), 'team-project-notice'));
      return;
    }
    const allSessions = got.items, allFiles = assets.files;
    const resultsSlot = node('div', undefined, 'team-project-results');
    content.append(resultsSlot);

    async function sessionAction(action: string, id: string, tile: HTMLElement | null): Promise<boolean | undefined> {
      const session = allSessions.find(s => s.id === id); if (!session || !current()) return;
      if (action === 'download-lolly' && opts.downloadSession) {
        notice.textContent = tRaw('Preparing the .lolly file…');
        await opts.downloadSession(id, session.label || opts.toolName(session.toolId) || session.toolId, () => current() && my === ticket);
        if (current()) notice.textContent = ''; return;
      }
      if (action === 'invite' && tile && isManagerPlus(projectRole)) {
        invitation?.close(); invitation = showProjectInviteLink(tile.querySelector<HTMLElement>('.tile-menu-btn') || tile, projectId, () => current() && my === ticket, id); return;
      }
      if (action === 'copy') {
        const ok = await copyText(`${getInstanceBase() || window.location.origin}/#/team/${encodeURIComponent(id)}`);
        if (current()) notice.textContent = ok ? tRaw('Link copied') : tRaw('Could not copy. Try again.');
        return;
      }
      if (action === 'rename' && canWrite) {
        const label = await promptDialog({ title: tRaw('Rename shared session'), message: tRaw('Session name'), value: session.label || opts.toolName(session.toolId), confirmLabel: tRaw('Save') });
        if (!current() || !label?.trim()) return;
        const fresh = await fetchTeamSession(id); if (!current()) return;
        if (!fresh.ok || fresh.data.rev === undefined) { notice.textContent = teamOpenMessage(fresh.ok ? 0 : fresh.status); return; }
        const gotRename = await renameTeamSession(id, label.trim().slice(0, 200), fresh.data.rev, fresh.data.meta);
        if (!current()) return;
        if (gotRename.ok) void load(); else notice.textContent = gotRename.code === 'COLLAB_ACTIVE' ? tRaw('Close the live session before renaming it, then try again.') : tRaw('This session changed or your access changed. Refresh and try again.');
      } else if ((action === 'delete' || action === 'delete-confirmed') && isManagerPlus(projectRole)) {
        const accepted = action === 'delete-confirmed' || await confirmDialog({ title: tRaw('Delete shared session?'), message: tRaw('Delete {name} for everyone in this project?', { name: session.label || opts.toolName(session.toolId) }), confirmLabel: tRaw('Delete') });
        if (!accepted || !current()) return;
        const gotDel = await deleteTeamSession(id); if (!current()) return;
        if (action === 'delete-confirmed') { if (!gotDel.ok) throw new Error(tRaw('Could not delete this session. Refresh and try again.')); return true; }
        if (gotDel.ok) void load(); else notice.textContent = tRaw('Could not delete this session. Refresh and try again.');
      }
    }

    const renderContents = (): void => {
      if (!current() || my !== ticket) return;
      clearActions?.(); clearActions = undefined;
      clearPresence?.(); clearPresence = undefined;
      clearPreviews?.(); clearPreviews = undefined;

      const tokens = tokenize(currentQuery || '');
      // A search reaches the open folder's whole subtree (the whole project at its top),
      // as a local search does, and each result from elsewhere says where it lives.
      const inScope = (home: string | null) => !folderId || home !== null && teamFolderPath(folders, home).some(f => f.id === folderId);
      const homeOf = (kind: 'session' | 'file', ref: string) => teamItemFolder(folders, { kind, ref });
      const belongs = (kind: 'session' | 'file', ref: string) => tokens.length ? inScope(homeOf(kind, ref)) : homeOf(kind, ref) === folderId;
      const place = (home: string | null) => !tokens.length || home === folderId ? ''
        : tRaw('In {place}', { place: home ? teamFolderPath(folders, home).map(f => f.name).join(' / ') : project.name });
      const dir = currentReversed ? -1 : 1;
      const sessions = allSessions.filter(session => belongs('session', session.id) && (!tokens.length || matchesHaystack(buildFolderHaystack(`${session.label || ''} ${opts.toolName(session.toolId)}`), tokens)));
      sessions.sort((a, b) => dir * (currentSort === 'name' ? (a.label || a.toolId).localeCompare(b.label || b.toolId) : currentSort === 'tool' ? opts.toolName(a.toolId).localeCompare(opts.toolName(b.toolId)) : (b.updatedAt || '').localeCompare(a.updatedAt || '')));
      const files = allFiles.filter(file => belongs('file', file.id) && (!tokens.length || matchesHaystack(buildFolderHaystack(file.name), tokens)));
      files.sort((a, b) => dir * (currentSort === 'name' ? a.name.localeCompare(b.name) : currentSort === 'tool' ? a.contentType.localeCompare(b.contentType) : (b.createdAt || '').localeCompare(a.createdAt || '')));
      const children = folders.filter(f => (tokens.length ? f.id !== folderId && inScope(f.id) : f.parentId === folderId) && (!tokens.length || matchesHaystack(buildFolderHaystack(f.name), tokens)))
        .sort((a, b) => (currentSort === 'name' ? dir : 1) * a.name.localeCompare(b.name));

      const layout = currentLayout?.() ?? (currentList ? 'list' : 'preview');
      const grid = node('div', undefined, `folder-grid projects-grid${layout === 'list' ? ' projects-list' : ''}`);
      grid.innerHTML = (currentHead?.() || '') + children.map(f => folderTile(f, { count: f.items.length + folders.filter(child => child.parentId === f.id).length, href: teamFolderHref(project.id, f.id), shared: { subfolder: true, subtitle: [tRaw('Shared folder'), place(f.parentId)].filter(Boolean).join(' · '), openLabel: tRaw('Open shared folder {name}', { name: f.name }) } })).join('') + sessions.map(session => {
        const name = session.label || opts.toolName(session.toolId) || session.toolId;
        return sessionTile({ slot: session.id, toolId: session.toolId, label: name, updatedAt: session.updatedAt }, {
          toolName: opts.toolName(session.toolId), href: `#/team/${encodeURIComponent(session.id)}`,
          shared: { subtitle: [opts.toolName(session.toolId), activityLabel(session), place(homeOf('session', session.id))].filter(Boolean).join(' · '), openLabel: tRaw('Open shared session {name}', { name }) },
        });
      }).join('') + teamAssetTiles(project.id, files, folderId, file => tokens.length ? { folderId: homeOf('file', file.id), label: place(homeOf('file', file.id)) } : null);
      // In the apps a shared picture needs the session, which the web view does not hold.
      hydrateInstanceImages(grid);
      applyCardSize(grid, readCardSize('projects')); applyDensity(grid, readDensity('projects'));
      if (layout !== 'preview') grid.dataset.browseLayout = layout;
      clearActions = mountTeamProjectActions({ grid, content, projectId, projectName: project.name, folderId, folders, files, crumbs: breadcrumbs,
        canWrite, canOrganize, canDownload: !!opts.downloadSession, canManage: isManagerPlus(projectRole), canDeleteSession: isManagerPlus(projectRole) && orgConfig()?.can?.['session.delete'] !== false,
        current: () => current() && my === ticket, reload: msg => { void load(msg); },
        duplicate: (id, kind, placeOpts) => duplicateProjectItem({ projectId, id, kind, folderId: placeOpts?.folderId !== undefined ? placeOpts.folderId : folderId, folders, writer: source?.write,
          name: placeOpts?.name || grid.querySelector<HTMLElement>(`[data-ref="${CSS.escape(id)}"] .tile-title`)?.textContent || id, current: () => current() && my === ticket }),
        createFile: createFileAction, createFolder: createFolderAction,
        notice: msg => { if (current() && my === ticket) notice.textContent = msg; }, sessionAction,
      });
      grid.addEventListener('click', event => {
        const link = (event.target as Element).closest<HTMLElement>('[data-open-team-session]');
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); event.stopPropagation(); void open(link.dataset.openTeamSession!, notice);
      }, { signal: abort.signal });
      resultsSlot.replaceChildren(children.length || sessions.length || files.length ? grid : node('p', tokens.length ? tRaw('No shared folders, sessions or assets match your search.') : tRaw('No contents yet. Create a folder or session to start working together.'), 'team-project-empty'));
      let activePresence = true;
      const prevPresenceStop = () => { activePresence = false; };
      clearPresence = prevPresenceStop;
      void import('./team-session-presence.ts').then(({ mountTeamSessionPresence }) => {
        if (activePresence && current() && my === ticket && grid.isConnected) {
          const stopPresence = mountTeamSessionPresence(grid, projectId, () => activePresence && current() && my === ticket);
          clearPresence = () => { activePresence = false; stopPresence(); };
        }
      });
      clearPreviews = hydrateSharedPreviews(grid, source!, opts.host, current);
    };

    renderLoadedContents = renderContents;
    renderContents();

    function showNewFolder(): void {
      if (!canWrite || !current() || my !== ticket) return;
      void (async () => {
        const folderName = await promptDialog({
          title: tRaw('New shared folder'),
          message: tRaw('Folder name'),
          placeholder: tRaw('Folder name'),
          confirmLabel: tRaw('Create folder'),
        });
        if (!current() || my !== ticket || !folderName?.trim()) return;
        try {
          await createTeamFolder(projectId, folderName.trim(), folderId);
          if (current()) void load();
        } catch (error) {
          if (current()) notice.textContent = String(error instanceof Error ? error.message : error);
        }
      })();
    }

    function showNewSession(): void {
      closeNewSession?.();
      const modal = mountModal('', { className: 'modal', ariaLabel: tRaw('New session') });
      closeNewSession = () => modal.close();
      const heading = node('h2', tRaw('New session'), 'modal-title');
      const form = node('form', undefined, 'team-new-project');
      const titleLabel = node('label', tRaw('Session name')), titleInput = node('input', undefined, 'field-input'); titleInput.required = true; titleInput.maxLength = 200; titleLabel.append(titleInput);
      const toolLabel = node('label', tRaw('Tool')), tool = node('select', undefined, 'field-select');
      for (const item of opts.tools ?? []) { const option = node('option', item.name); option.value = item.id; tool.append(option); }
      if ([...tool.options].some(o => o.value === 'design')) tool.value = 'design'; toolLabel.append(tool);
      const create = node('button', tRaw('Create session'), 'btn btn--primary'); create.type = 'submit';
      const status = node('p', undefined, 'team-project-notice'); status.setAttribute('role', 'status');
      const cancelBtn = node('button', tRaw('Cancel'), 'btn'); cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => modal.close());
      const controls = node('div', undefined, 'modal-actions'); controls.append(cancelBtn, create);
      form.append(titleLabel, toolLabel, status, controls);
      modal.el.append(heading, form);
      titleInput.focus();
      let savedId: string | undefined;
      form.addEventListener('submit', async event => {
        event.preventDefault(); if (create.disabled || !tool.value || !titleInput.value.trim()) return; create.disabled = true;
        try {
          if (!savedId) {
            const saved = await source!.write!.createSession(projectId, { toolId: tool.value, inputs: {}, meta: { label: titleInput.value.trim() } });
            if (!current()) return;
            if (saved.kind !== 'saved') { status.textContent = saved.kind === 'file-error' ? saved.message : teamOpenMessage(saved.kind === 'error' ? saved.status : 409); return; }
            savedId = saved.id; titleInput.disabled = true; tool.disabled = true;
          }
          if (folderId) await moveTeamFolderItem(projectId, folderId, 'session', savedId);
          modal.close();
          if (current()) await open(savedId, notice);
        } catch { if (current()) status.textContent = savedId ? tRaw('Your session is saved. Try again to move the session into this folder and open the document.') : tRaw('Could not create the session. Check your connection and try again.'); }
        finally { create.disabled = false; }
      }, { signal: abort.signal });
    }
  }
  async function open(id: string, notice: HTMLElement): Promise<void> {
    if (opening || !current()) return; opening = true; notice.textContent = tRaw('Opening shared session…');
    try {
      const got = await openTeamSession(id, { host: opts.host, projectId: opts.projectId, beforeNavigate: opts.beforeNavigate, stillWanted: current });
      if (!got.ok && current()) notice.textContent = teamOpenMessage(got.status);
    } finally { opening = false; }
  }
  const teardown: TeamProjectViewHandle = () => { closeNewFile?.(); closeNewSession?.(); disposed = true; ++ticket; renderLoadedContents = undefined; clearToolbar?.(); clearPresence?.(); clearActions?.(); clearAgents?.(); clearAssetPreview?.(); clearPreviews?.(); clearInvite?.(); invitation?.close(); window.clearInterval(timer); abort.abort(); };
  teardown.updateView = (next: TeamProjectViewUpdate): boolean => {
    if (next.query !== undefined) currentQuery = next.query;
    if (next.list !== undefined) currentList = next.list;
    if (next.layout) currentLayout = next.layout;
    if (next.head) currentHead = next.head;
    if (next.sort !== undefined) currentSort = next.sort;
    if (next.reversed !== undefined) currentReversed = next.reversed;
    if (!current() || !renderLoadedContents) return false;
    renderLoadedContents();
    return true;
  };
  return teardown;
}
