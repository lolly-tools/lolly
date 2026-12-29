// SPDX-License-Identifier: MPL-2.0
import '../styles/parts/team-projects.css';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { getSessionSource, type TeamProjectRef } from '../lib/session-source.ts';
import { isOwnProject } from '../lib/team-project-listing.ts';
import { getInstanceBase } from '../lib/instance.ts';
import type { FolderHost } from '../folders.ts';
import { menuItemHtml, wireTileContextMenu } from '../lib/context-menu.ts';
import { icon } from '../lib/icons.ts';
import { mountBodyPopover, type BodyPopoverHandle } from '../components/body-popover.ts';
import { mountInviteLinkControl } from '../components/invite-link-control.ts';
import { confirmDialog, promptDialog } from '../components/confirm-dialog.ts';
import { copyText } from '../lib/copy-text.ts';
import { announce } from '../a11y.ts';
import { tRaw } from '../i18n.ts';
import { orgConfig } from './index.ts';
import { invitePolicy, isManagerPlus } from './team-access.ts';
import { projectInviteLinks } from './project-invite-links.ts';
import { archiveTeamProject, renameTeamProject, teamProjectLinkUrl } from './project-members.ts';
import type { TeamRole } from '../lib/session-source.ts';

function notifyError(message: string): void {
  announce(message, { assertive: true });
  void import('../lib/undo-toast.ts')
    .then(({ showUndoToast }) => { showUndoToast({ message, actionLabel: tRaw('Dismiss'), undo: () => {}, duration: 6000 }); })
    .catch(() => { /* the announcement stands on its own */ });
}

/** True when the signed-in user may archive, restore or convert this shared project. */
export function canManageSharedProject(myRole?: TeamRole): boolean {
  return isManagerPlus(myRole) || orgConfig()?.can?.['project.manage'] === true;
}

/** Warn and archive a shared project on the connected server, unlinking local shortcuts. */
export async function deleteSharedProjectWithConfirm(
  app: (HostV1 & FolderHost) | undefined,
  project: Pick<TeamProjectRef, 'id' | 'name'>,
  current: () => boolean,
): Promise<boolean> {
  const workspace = getSessionSource()?.label || tRaw('the connected server');
  const accepted = await confirmDialog({
    title: tRaw('Delete shared project'),
    message: tRaw('Remove "{name}" from {workspace}? Teammates will no longer see it in active shared projects. Project managers can restore it from Show archived.', { name: project.name, workspace }),
    confirmLabel: tRaw('Delete shared project'),
    danger: true,
  });
  if (!accepted || !current()) return false;
  const got = await archiveTeamProject(project.id);
  if (!current()) return false;
  if (!got.ok) {
    notifyError(tRaw('Could not delete this shared project. Refresh and try again.'));
    return false;
  }
  if (app) {
    const { createFolderStore } = await import('../folders.ts');
    await createFolderStore(app).clearSharedBinding(getInstanceBase() || location.origin, project.id);
  }
  announce(tRaw('Deleted shared project "{name}".', { name: project.name }));
  return true;
}

/** Warn, copy every session/folder/file onto this device, verify 0 failures, and archive the remote project. */
export async function convertSharedProjectToLocalWithConfirm(
  app: HostV1 & FolderHost,
  project: Pick<TeamProjectRef, 'id' | 'name'>,
  current: () => boolean,
): Promise<{ ok: true; folderId: string | null } | { ok: false }> {
  const workspace = getSessionSource()?.label || tRaw('the connected server');
  const accepted = await confirmDialog({
    title: tRaw('Convert to local only'),
    message: tRaw('Copy every session, file and folder in "{name}" onto this device, then remove the shared project from {workspace}. Teammates will lose access to the shared copy, and future edits will stay on this device only.', { name: project.name, workspace }),
    confirmLabel: tRaw('Convert to local only'),
    danger: true,
  });
  if (!accepted || !current()) return { ok: false };
  announce(tRaw('Converting "{name}" to a local folder…', { name: project.name }));
  try {
    const { convertTeamProjectToLocalOnly } = await import('./team-local-copy.ts');
    const result = await convertTeamProjectToLocalOnly(app as Parameters<typeof convertTeamProjectToLocalOnly>[0], project);
    if (!current()) return { ok: false };
    if (!result.ok) {
      notifyError(
        result.reason === 'incomplete'
          ? tRaw('Some items in "{name}" could not be copied locally ({failed} failed), so the shared project was kept unchanged.', { name: project.name, failed: result.failed })
          : tRaw('Copied "{name}" locally, but could not remove the shared project from {workspace}. Try again.', { name: project.name, workspace }),
      );
      return { ok: false };
    }
    announce(tRaw('"{name}" is now stored on this device only.', { name: project.name }));
    return { ok: true, folderId: result.folderId };
  } catch {
    if (current()) notifyError(tRaw('Could not convert this shared project. The shared copy has not changed.'));
    return { ok: false };
  }
}

/** A small standard popover keeps the invitation role beside its copy action. */
export function showProjectInviteLink(anchor: HTMLElement, projectId: string, current: () => boolean, sessionId?: string): BodyPopoverHandle {
  let clear: (() => void) | undefined;
  const popover = mountBodyPopover(anchor, panel => {
    const heading = document.createElement('p'); heading.className = 'folder-menu-head'; heading.textContent = tRaw('Copy invite link'); panel.append(heading);
    clear = mountInviteLinkControl(panel, projectInviteLinks(projectId, invitePolicy(orgConfig()), current, sessionId));
  }, { className: 'folder-menu project-invite-popover', role: 'group', ariaLabel: tRaw('Copy invite link'), trackSize: true, onClose: () => { clear?.(); clear = undefined; } });
  popover.open(); return popover;
}

/** Shared folders offer the same right-click and touch actions as local folders. */
export interface SharedMenuExtras {
  /** The app host, for copying shared work into the person's own projects. */
  host?: HostV1;
  /** Shared project id to the local shortcut folder that points at that project. */
  shortcuts?: ReadonlyMap<string, string>;
}

export function mountSharedProjectMenus(host: HTMLElement, projects: readonly TeamProjectRef[], current: () => boolean, refresh: () => void, localCopies: ReadonlyMap<string, string> = new Map(), extras: SharedMenuExtras = {}): () => void {
  const shortcuts = extras.shortcuts ?? new Map<string, string>();
  const app = extras.host as (HostV1 & FolderHost) | undefined;
  let invitation: BodyPopoverHandle | undefined;
  const find = (id: string) => projects.find(project => project.id === id);
  const menu = wireTileContextMenu({ host, tileSelector: '.folder-tile[data-kind="team-project"]', refOf: tile => tile.dataset.ref ?? null,
    singleHtml: target => {
      const project = find(target.ref); if (!project) return '';
      const canManage = canManageSharedProject(project.myRole);
      return menuItemHtml('open', icon('folder'), tRaw('Open'))
        + (isManagerPlus(project.myRole) ? menuItemHtml('share', icon('users'), tRaw('Share')) + menuItemHtml('invite', icon('link'), tRaw('Copy invite link')) : '')
        + menuItemHtml('copy', icon('link'), tRaw('Copy project link'))
        + (localCopies.has(project.id) ? menuItemHtml('local', icon('folder'), tRaw('Open local copy')) : '')
        + (app ? menuItemHtml('copy-local', icon('duplicate'), tRaw('Copy to my projects')) + menuItemHtml('shortcut', icon('folder'), tRaw('Add to a folder…')) : '')
        + (app && canManage ? menuItemHtml('convert-local', icon('download'), tRaw('Convert to local only…')) : '')
        + (shortcuts.has(project.id) ? menuItemHtml('unshortcut', icon('close'), tRaw('Remove shortcut')) : '')
        + (getSessionSource()?.setProjectListing && project.via !== 'owner'
          ? (isOwnProject(project) ? menuItemHtml('mine-remove', icon('close'), tRaw('Remove from my projects')) : menuItemHtml('mine-add', icon('check'), tRaw('Add to my projects')))
          : '')
        + (isManagerPlus(project.myRole) ? menuItemHtml('rename', icon('pen'), tRaw('Rename folder')) : '')
        + (canManage ? menuItemHtml('delete-shared', icon('trash'), tRaw('Delete shared project…'), { danger: true }) : '');
    },
    onAction: (action, target) => { if (target) void act(action, target.ref, target.tile); },
    className: 'folder-menu projects-menu', presentation: 'sheet', head: target => ({ name: find(target?.ref ?? '')?.name || tRaw('Shared project') }),
  });
  const click = (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>('.folder-tile[data-kind="team-project"] .tile-menu-btn'); if (!button) return;
    event.preventDefault(); event.stopPropagation(); const tile = button.closest<HTMLElement>('.folder-tile')!, rect = button.getBoundingClientRect();
    menu.openAt(rect.right, rect.bottom, { ref: tile.dataset.ref!, tile }, button);
  };
  host.addEventListener('click', click);
  // A manager's "Show archived" switch under the shared projects (org/team-projects.ts),
  // loaded only for someone who manages a project. Restoring one reads the list again.
  let archived: HTMLElement | null = null;
  let gone = false;
  void import('./team-projects.ts').then((m) => {
    const section = host.querySelector<HTMLElement>('.projects-shared');
    if (gone || !current() || !section || !m.managesProjects(projects)) return;
    archived = m.buildArchivedProjects({ current: () => !gone && current(), onRestored: () => refresh() });
    section.append(archived);
  }).catch(() => { /* additive; the shared projects stand without it */ });
  async function act(action: string, id: string, tile: HTMLElement | null): Promise<void> {
    const project = find(id); if (!project || !current()) return;
    if (action === 'local' && localCopies.has(id)) { window.location.hash = `#/p/${encodeURIComponent(localCopies.get(id)!)}`; return; }
    if (action === 'open' || action === 'share') { window.location.hash = `#/p?team=${encodeURIComponent(id)}${action === 'share' ? '&tab=people' : ''}`; return; }
    if (action === 'invite' && tile && isManagerPlus(project.myRole)) { invitation?.close(); invitation = showProjectInviteLink(tile.querySelector<HTMLElement>('.tile-menu-btn') || tile, id, current); return; }
    if (action === 'copy') {
      const copied = await copyText(teamProjectLinkUrl(id));
      if (current()) {
        if (copied) announce(tRaw('Link copied'));
        else notifyError(tRaw('Could not copy. Try again.'));
      }
      return;
    }
    if (action === 'mine-add' || action === 'mine-remove') {
      const ok = await getSessionSource()?.setProjectListing?.(id, action === 'mine-add' ? 'pinned' : 'hidden');
      if (!current()) return;
      if (ok) {
        announce(action === 'mine-add' ? tRaw('{name} is now in your projects.', { name: project.name }) : tRaw('{name} is no longer in your projects.', { name: project.name }));
        refresh();
      } else {
        notifyError(tRaw('Could not save that change. Try again.'));
      }
      return;
    }
    if (action === 'unshortcut' && app && shortcuts.has(id)) {
      const { createFolderStore } = await import('../folders.ts');
      await createFolderStore(app).remove(shortcuts.get(id)!);
      if (current()) { announce(tRaw('Shortcut removed.')); refresh(); }
      return;
    }
    if ((action === 'shortcut' || action === 'copy-local') && app) {
      const { chooseLocalFolder } = await import('./local-folder-chooser.ts');
      const parent = await chooseLocalFolder(app, action === 'shortcut'
        ? { title: tRaw('Add a shortcut to {name}', { name: project.name }), confirmLabel: tRaw('Add shortcut') }
        : { title: tRaw('Copy {name} to my projects', { name: project.name }), confirmLabel: tRaw('Copy') });
      if (parent === undefined || !current()) return;
      if (action === 'shortcut') {
        const { createFolderStore } = await import('../folders.ts');
        await createFolderStore(app).createLink(project.name, parent, { instance: getInstanceBase() || location.origin, projectId: id });
        if (current()) { announce(tRaw('Shortcut added.')); refresh(); }
        return;
      }
      announce(tRaw('Copying {name} to your projects…', { name: project.name }));
      try {
        const { copyTeamProjectToLocal } = await import('./team-local-copy.ts');
        const result = await copyTeamProjectToLocal(app as Parameters<typeof copyTeamProjectToLocal>[0], project, parent);
        if (!current()) return;
        if (result.failed) notifyError(tRaw('Copied {n} sessions to your projects. {failed} could not be copied.', { n: result.copied, failed: result.failed }));
        else announce(tRaw('Copied {n} sessions to your projects.', { n: result.copied }));
        refresh();
      } catch {
        if (current()) notifyError(tRaw('Could not copy this project. Try again.'));
      }
      return;
    }
    if (action === 'convert-local' && app && canManageSharedProject(project.myRole)) {
      const converted = await convertSharedProjectToLocalWithConfirm(app, project, current);
      if (converted.ok && current()) refresh();
      return;
    }
    if (action === 'delete-shared' && canManageSharedProject(project.myRole)) {
      const deleted = await deleteSharedProjectWithConfirm(app, project, current);
      if (deleted && current()) refresh();
      return;
    }
    if (action !== 'rename' || !isManagerPlus(project.myRole)) return;
    const name = await promptDialog({ title: tRaw('Rename shared project'), message: tRaw('Project name'), value: project.name, confirmLabel: tRaw('Save') });
    if (!current() || !name?.trim() || name.trim() === project.name) return;
    const result = await renameTeamProject(id, name.trim().slice(0, 200)); if (!current()) return;
    if (result.ok) refresh(); else notifyError(tRaw('Could not rename this project. Refresh and try again.'));
  }
  return () => { gone = true; archived?.remove(); host.removeEventListener('click', click); menu.destroy(); invitation?.close(); };
}
