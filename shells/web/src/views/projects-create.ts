// SPDX-License-Identifier: MPL-2.0
import { escape as escapeHtml } from '../utils.ts';
import { t } from '../i18n.ts';
import { learningEnabled } from '../lib/learning-feature.ts';
import { icon } from '../lib/icons.ts';
import { actionButtonContent } from '../components/action-button.ts';
import { menuItemHtml } from '../lib/context-menu.ts';
import { childFolders, folderPath, type Folder } from '../folders.ts';
import { closeButtonHtml } from '../lib/close-button.ts';
import { FOLDER_ICON } from '../folder-tiles.ts';

const FOLDER_PLUS_ICON = icon('folderPlus', { strokeWidth: 1.8 });
const FILE_PLUS_ICON = icon('filePlus', { strokeWidth: 1.8 });
const UPLOAD_ICON = icon('upload', { strokeWidth: 1.8 });
const TEMPLATE_ICON = icon('layersStack', { strokeWidth: 1.8 });

/** The compact create buttons UP TOP (Andy, 2026-08-22): one toolbar, in the
 *  root's own header row and in a folder view's header before "Render folder",
 *  in BOTH view modes (plans/245). The root grid keeps its create tiles in grid
 *  mode; a folder grid carries none. */
export function listCreateBtns(isUncat = false, hasBlueprints = false): string {
  const btn = (kind: string, glyph: string, label: string): string =>
    `<button type="button" class="btn btn--labelled projects-create-btn" data-create-btn="${kind}">${glyph}<span class="btn-label">${escapeHtml(label)}</span></button>`;
  return [
    isUncat ? '' : btn('folder', FOLDER_PLUS_ICON, t('New folder')),
    btn('upload', UPLOAD_ICON, t('Add files')),
    btn('file', FILE_PLUS_ICON, t('New file')),
    btn('tool', FILE_PLUS_ICON, t('New asset')),
    !isUncat && hasBlueprints ? btn('template', TEMPLATE_ICON, t('New project from a blueprint')) : '',
  ].join('');
}

/** The empty-folder blank state (Andy, 2026-08-22): no grid, an invitation to
 *  the available actions instead. The buttons reuse the header's
 *  [data-create-btn] wiring. Uncategorised cannot hold subfolders. */
export function emptyFolderHtml(isUncat: boolean): string {
  return `
    <div class="projects-blank">
      <span class="projects-blank-icon" aria-hidden="true">${isUncat ? FILE_PLUS_ICON : FOLDER_ICON}</span>
      <p class="projects-blank-title">${isUncat ? t('Nothing is uncategorised') : t('This folder is empty')}</p>
      <p class="projects-blank-sub">${isUncat ? t('Sessions you save without filing them are kept here.') : t('Add your first creation, or group work in a sub-folder.')}</p>
      <div class="projects-blank-actions">
        <button type="button" class="btn projects-render projects-create-btn" data-create-btn="upload">${UPLOAD_ICON}<span>${t('Add files')}</span></button>
        <button type="button" class="btn projects-render projects-create-btn" data-create-btn="file">${FILE_PLUS_ICON}<span>${t('New file')}</span></button>
        <button type="button" class="btn projects-render projects-create-btn" data-create-btn="tool">${FILE_PLUS_ICON}<span>${t('New asset')}</span></button>
        ${isUncat ? '' : `<button type="button" class="btn btn--labelled projects-create-btn" data-create-btn="folder">${FOLDER_PLUS_ICON}<span>${t('New folder')}</span></button>`}
      </div>
    </div>`;
}

/** Learning and Batch actions retain the folder as their return destination. */
export function projectLearningActionsHtml(folderId: string | null, batchFrom: string | null): string {
  const query = batchFrom ? `?from=${encodeURIComponent(batchFrom)}` : '';
  const course = learningEnabled() && folderId ? `<button type="button" class="btn btn--labelled projects-create-btn" data-course-folder="${escapeHtml(folderId)}">${actionButtonContent(t('Export course'), 'graduationCap')}</button>` : '';
  const learning = learningEnabled() ? `<a class="btn btn--labelled projects-create-btn" href="#/learning${query}">${actionButtonContent(t('Create learning module'), 'graduationCap')}</a>` : '';
  return `${course}${learning}<a href="#/batch${query}" class="btn btn--labelled projects-batch-btn" title="${escapeHtml(t('Batch'))}">${actionButtonContent(t('Batch'), 'table')}</a>`;
}

/** The background creation menu shares the toolbar's file and folder actions. */
export function projectBackgroundMenu(hasTemplates: boolean, canPaste: boolean): string {
  return [
    menuItemHtml('new-folder', FOLDER_PLUS_ICON, t('New folder')),
    menuItemHtml('new-file', FILE_PLUS_ICON, t('New file')),
    menuItemHtml('new-asset', FILE_PLUS_ICON, t('New asset')),
    hasTemplates ? menuItemHtml('new-from-template', TEMPLATE_ICON, t('New project from a blueprint…')) : '',
    canPaste ? menuItemHtml('paste', icon('checklist', { strokeWidth: 1.9 }), t('Paste')) : '',
    menuItemHtml('select-all', icon('circleCheck', { strokeWidth: 1.9 }), t('Select all')),
  ].join('');
}


/** Uploads need a real folder. Moves can also send a session back to the top level. */
export function folderDestinationHtml({ title, adding, folders, cursor, blocked, children, teamAction }: {
  title: string; adding: boolean; folders: readonly Folder[]; cursor: string | null;
  blocked: ReadonlySet<string>; children: readonly Folder[]; teamAction: string;
}): string {
  const path = cursor ? folderPath(folders, cursor) : [];
  const curName = cursor ? (path[path.length - 1]?.name ?? t('Folder')) : t('Top level');
  const canDropHere = cursor == null || !blocked.has(cursor);
  const confirm = adding ? (cursor ? t('Add to {name}', { name: curName }) : t('Add files')) : t('Move to {name}', { name: curName });
  return `
    <div class="movepicker-head">
      <h2 class="movepicker-title">${escapeHtml(title)}</h2>
      ${closeButtonHtml({ className: 'movepicker-close' })}</div>
    <nav class="movepicker-crumbs" aria-label="${escapeHtml(t('Folder path'))}">
      <button type="button" class="movepicker-crumb${cursor == null ? ' is-current' : ''}" data-cursor="">${t('Projects')}</button>
      ${path.map(f => `<span class="projects-crumb-sep" aria-hidden="true">/</span><button type="button" class="movepicker-crumb${f.id === cursor ? ' is-current' : ''}" data-cursor="${escapeHtml(f.id)}">${escapeHtml(f.name)}</button>`).join('')}
    </nav>
    <div class="movepicker-list">
      ${children.length ? children.map(f => {
        const isBlocked = blocked.has(f.id);
        const kidCount = childFolders(folders, f.id).length;
        return `<button type="button" class="movepicker-row${isBlocked ? ' is-blocked' : ''}" data-into="${escapeHtml(f.id)}"${isBlocked ? ' disabled' : ''}>
          <span class="movepicker-row-icon" aria-hidden="true">${FOLDER_ICON}</span>
          <span class="movepicker-row-name">${escapeHtml(f.name)}</span>
          ${kidCount ? `<span class="movepicker-row-chev" aria-hidden="true">${icon('chevronRight')}</span>` : ''}
        </button>`;
      }).join('') : `<p class="movepicker-empty">${t('No sub-folders here.')}</p>`}
    </div>
    <div class="movepicker-foot">
      <button type="button" class="btn movepicker-newfolder"${canDropHere ? '' : ' disabled'}>${FOLDER_PLUS_ICON}<span>${t('New folder')}</span></button>${teamAction}
      <span class="projects-head-spacer"></span>
      <button type="button" class="btn movepicker-cancel">${t('Cancel')}</button>
      <button type="button" class="btn projects-render movepicker-confirm"${canDropHere && (!adding || cursor) ? '' : ' disabled'}>${confirm}</button>
    </div>`;
}
