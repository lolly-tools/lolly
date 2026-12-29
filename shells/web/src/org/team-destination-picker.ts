// SPDX-License-Identifier: MPL-2.0
import '../styles/parts/team-projects.css';
import { getSessionSource, readSourceProjects } from '../lib/session-source.ts';
import { getInstanceBase } from '../lib/instance.ts';
import { announce } from '../a11y.ts';
import { tRaw } from '../i18n.ts';
import { actionButton } from '../components/action-button.ts';
import { mountModal } from '../components/modal.ts';
import { canWriteProject } from './team-access.ts';
import { listTeamFolders, teamFolderPath, TeamFolderError } from './team-folders.ts';

const NEW_PROJECT_VALUE = '__new_team_project__';

function showPickerError(message: string): void {
  announce(message, { assertive: true });
  void import('../lib/undo-toast.ts')
    .then(({ showUndoToast }) => { showUndoToast({ message, actionLabel: tRaw('Dismiss'), undo: () => {}, duration: 6000 }); })
    .catch(() => { /* the announcement stands on its own */ });
}

/** Ask which shared project, and which folder in it, takes the items (or create a new shared project). */
export async function chooseTeamDestination(action: 'Move' | 'Copy' = 'Move', suggestedProjectName = ''): Promise<{ project: string; folder: string | null } | undefined> {
  const source = getSessionSource(), base = getInstanceBase();
  if (!source?.write || source.write.projectOptions().canSave === false) return;
  const canCreate = source.write.projectOptions().canCreate === true;
  const got = await readSourceProjects(source);
  if (source !== getSessionSource() || base !== getInstanceBase()) return;
  if (!got.ok) { showPickerError(tRaw('Shared projects could not be loaded. Try again.')); return; }
  const projects = got.items.filter(project => canWriteProject(project.myRole));
  if (!projects.length && !canCreate) { showPickerError(tRaw('There is no shared project you can save to.')); return; }
  return new Promise(resolve => {
    let request = 0, ready = false, creating = false;
    const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
      const el = document.createElement(tag); el.className = cls; el.textContent = text; return el;
    };
    const modal = mountModal<{ project: string; folder: string | null }>('', {
      className: 'modal team-move-dialog', ariaLabel: tRaw(action === 'Copy' ? 'Copy to a shared project' : 'Move to a shared project'),
      onClose: value => { ++request; resolve(value ?? undefined); },
    });
    const title = node('h2', 'modal-title', tRaw(action === 'Copy' ? 'Copy to a shared project' : 'Move to a shared project'));
    const projectLabel = node('label', 'document-agent-field', tRaw('Shared project')), projectSelect = node('select', 'field-select');
    for (const project of projects) { const option = node('option', '', project.name); option.value = project.id; projectSelect.append(option); }
    if (canCreate) {
      const createOpt = node('option', '', tRaw('New shared project…'));
      createOpt.value = NEW_PROJECT_VALUE;
      projectSelect.append(createOpt);
      if (!projects.length || suggestedProjectName) projectSelect.value = NEW_PROJECT_VALUE;
    }
    projectSelect.setAttribute('aria-label', tRaw('Shared project'));
    projectLabel.append(projectSelect);
    const newNameLabel = node('label', 'document-agent-field', tRaw('New project name')), newNameInput = node('input', 'field-input');
    newNameInput.type = 'text'; newNameInput.maxLength = 200; newNameInput.value = suggestedProjectName;
    newNameInput.placeholder = tRaw('Project name'); newNameInput.setAttribute('aria-label', tRaw('New project name'));
    newNameLabel.append(newNameInput);
    const folderLabel = node('label', 'document-agent-field', tRaw('Folder')), folderSelect = node('select', 'field-select');
    folderSelect.setAttribute('aria-label', tRaw('Folder'));
    folderLabel.append(folderSelect);
    const status = node('p', 'team-project-notice'); status.setAttribute('role', 'status');
    const controls = node('div', 'modal-actions'), cancel = actionButton(tRaw('Cancel'), 'close'), move = actionButton(tRaw(action), 'move', true);
    move.disabled = true;
    controls.append(cancel, move); modal.el.append(title, projectLabel, newNameLabel, folderLabel, status, controls);
    const syncMoveEnabled = (): void => {
      const isNew = projectSelect.value === NEW_PROJECT_VALUE;
      move.disabled = creating || (!isNew && !ready) || (isNew && !newNameInput.value.trim());
    };
    const load = async (): Promise<void> => {
      const isNew = projectSelect.value === NEW_PROJECT_VALUE;
      newNameLabel.hidden = !isNew;
      folderLabel.hidden = isNew;
      if (isNew) {
        ++request; ready = true; status.textContent = ''; syncMoveEnabled();
        return;
      }
      const ticket = ++request, project = projects.find(entry => entry.id === projectSelect.value)!;
      ready = false; syncMoveEnabled(); folderSelect.replaceChildren(); status.textContent = tRaw('Loading…');
      let folders: Awaited<ReturnType<typeof listTeamFolders>> = [];
      try { folders = await listTeamFolders(projectSelect.value); }
      catch (error) {
        // An instance without shared folders still takes items at the project root.
        if (!(error instanceof TeamFolderError && error.status === 404)) {
          if (modal.el.isConnected && ticket === request) status.textContent = tRaw('Folders could not be loaded. Choose another project or try again.');
          return;
        }
      }
      if (!modal.el.isConnected || ticket !== request || source !== getSessionSource() || base !== getInstanceBase()) return;
      const root = node('option', '', project.name); root.value = ''; folderSelect.append(root);
      for (const folder of folders) {
        const option = node('option', '', teamFolderPath(folders, folder.id).map(part => part.name).join(' / '));
        option.value = folder.id; folderSelect.append(option);
      }
      ready = true; syncMoveEnabled(); status.textContent = action === 'Copy' ? tRaw('Copies are visible to everyone with access to this project. Folders inherit project access. Originals stay where they are. Copies carry the file and its name; source tags and library fields stay with the source.') : '';
    };
    projectSelect.addEventListener('change', () => { void load(); if (projectSelect.value === NEW_PROJECT_VALUE) newNameInput.focus(); });
    newNameInput.addEventListener('input', syncMoveEnabled);
    cancel.addEventListener('click', () => modal.close());
    move.addEventListener('click', async () => {
      if (source !== getSessionSource() || base !== getInstanceBase()) { ready = false; syncMoveEnabled(); status.textContent = tRaw('The connected workspace changed. Close this dialog and choose again.'); return; }
      if (projectSelect.value === NEW_PROJECT_VALUE) {
        const name = newNameInput.value.trim().slice(0, 200);
        if (!name || creating || !source.write) return;
        creating = true; syncMoveEnabled(); status.textContent = tRaw('Creating shared project…');
        const created = await source.write.createProject({ name, visibility: 'private' });
        creating = false;
        if (!modal.el.isConnected) return;
        if (created.kind !== 'created') { syncMoveEnabled(); status.textContent = tRaw('Could not create the shared project. Try again.'); return; }
        modal.close({ project: created.project.id, folder: null });
        return;
      }
      if (ready) modal.close({ project: projectSelect.value, folder: folderSelect.value || null });
    });
    void load();
    if (projectSelect.value === NEW_PROJECT_VALUE) newNameInput.focus(); else projectSelect.focus();
  });
}

