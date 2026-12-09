// SPDX-License-Identifier: MPL-2.0
/** Projects layout changes preserve previews, selection and shared-folder activity. */
import { applyLayout, layoutAttr, syncLayoutControls, type BrowseLayout } from '../components/browse-layout.ts';
import { readFavStripOn } from '../components/view-options.ts';
import type { ProjectsViewMode } from './projects-view-options.ts';

export const projectLayout = (view: ProjectsViewMode): BrowseLayout => view === 'preview' ? 'grid' : view;
export const projectLayoutAttrs = (view: ProjectsViewMode): string => layoutAttr(projectLayout(view));

export function applyProjectsLayout(root: HTMLElement, view: ProjectsViewMode): void {
  const mode = projectLayout(view);
  for (const grid of root.querySelectorAll('.projects-grid')) {
    grid.classList.toggle('projects-list', mode === 'list');
    applyLayout(grid, mode);
  }
  const panel = document.querySelector('.projects-viewmenu');
  if (panel) syncLayoutControls(panel, mode, 'data-vm');
  root.querySelector<HTMLElement>('.projects-featured')?.toggleAttribute('hidden', mode !== 'grid' || !readFavStripOn('projects'));
}
