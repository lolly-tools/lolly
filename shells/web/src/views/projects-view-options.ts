// SPDX-License-Identifier: MPL-2.0
import { mountBodyPopover, type BodyPopoverHandle, type PopoverAnchor } from '../components/body-popover.ts';
import { applyCardSize, cardSizeAttr, cardSizeHtml, favouritesViewSection, readCardSize, readFavStripOn, sortSection, syncSortDir, viewOptionsSection, wireCardSize, writeFavStripOn } from '../components/view-options.ts';
import type { FeaturedViewMode } from '../components/featured-row.ts';
import { applyDensity, densityAttr, densityHtml, layoutControlHtml, parseLayout, readDensity, wireDensityControl } from '../components/browse-layout.ts';
import { playSfx } from '../lib/sfx.ts';
import { captureNeutralPinned } from '../lib/capture-neutral.ts';
import { perfUiOn } from '../feature-flags.ts';
import { t } from '../i18n.ts';
import { escape as escapeHtml } from '../utils.ts';
import type { Folder } from '../folders.ts';

export type ProjectsViewMode = 'preview' | 'card' | 'list';
export type ProjectsSort = 'name' | 'added' | 'modified' | 'size' | 'tool';
export type ProjectsRootKindFilter = 'all' | 'folders' | 'sessions' | 'shared';

export function sortProjectFolders(
  arr: readonly Folder[],
  sortBy: ProjectsSort,
  sortRev: boolean,
  favourites: ReadonlySet<string>,
  countOf: (f: Folder) => number,
): Folder[] {
  const a = [...arr];
  if (sortBy === 'name') a.sort((x, y) => x.name.localeCompare(y.name));
  else if (sortBy === 'added') a.sort((x, y) => +new Date(y.createdAt || 0) - +new Date(x.createdAt || 0));
  else if (sortBy === 'modified') a.sort((x, y) => +new Date(y.updatedAt || y.createdAt || 0) - +new Date(x.updatedAt || x.createdAt || 0));
  else if (sortBy === 'size') a.sort((x, y) => countOf(y) - countOf(x));
  if (sortRev) a.reverse();
  a.sort((x, y) => Number(favourites.has(y.id)) - Number(favourites.has(x.id)));
  return a;
}

export function sortProjectSessions<T extends { slot: string; toolId: string; label?: string | null; filename?: string | null; createdAt?: string | null; updatedAt?: string | null }>(
  arr: readonly T[],
  sortBy: ProjectsSort,
  sortRev: boolean,
  toolName: (id: string) => string,
  sizes: Readonly<Record<string, number>>,
): T[] {
  const titleOf = (e: T): string => (e.label || e.filename || toolName(e.toolId) || '').toLowerCase();
  const addedOf = (e: T): number => {
    if (e.createdAt) return +new Date(e.createdAt);
    const m = /:(\d{12,})$/.exec(e.slot);
    return m ? Number(m[1]) : +new Date(e.updatedAt || 0);
  };
  const a = [...arr];
  if (sortBy === 'name') a.sort((x, y) => titleOf(x).localeCompare(titleOf(y)));
  else if (sortBy === 'tool') a.sort((x, y) => (toolName(x.toolId) || '').localeCompare(toolName(y.toolId) || '') || titleOf(x).localeCompare(titleOf(y)));
  else if (sortBy === 'added') a.sort((x, y) => addedOf(y) - addedOf(x));
  else if (sortBy === 'size') a.sort((x, y) => (sizes[y.slot] || 0) - (sizes[x.slot] || 0));
  else a.sort((x, y) => +new Date(y.updatedAt || 0) - +new Date(x.updatedAt || 0));
  if (sortRev) a.reverse();
  return a;
}

export function sessionSpecInfo(tool: { exportable?: boolean; formats?: readonly string[]; width?: number; height?: number; unit?: string } | undefined): { format: string; dimensions: string } {
  if (!tool || tool.exportable === false) return { format: '', dimensions: '' };
  return {
    format: (tool.formats?.[0] ?? '').toUpperCase(),
    dimensions: tool.width && tool.height ? `${tool.width}×${tool.height} ${tool.unit || 'px'}` : '',
  };
}

export function resolveProjectsRootFilter(opts: {
  filter: ProjectsRootKindFilter;
  hasWorkspace: boolean;
  nothingSaved: boolean;
  hasFolders: boolean;
  hasLoose: boolean;
}): {
  active: ProjectsRootKindFilter;
  barHtml: string;
  emptyHtml: string;
  showShared: boolean;
  showFolders: boolean;
  showSessions: boolean;
  showLocalGrid: boolean;
} {
  const active: ProjectsRootKindFilter = (!opts.hasWorkspace && opts.filter === 'shared') ? 'all' : opts.filter;
  const pills: Array<{ key: ProjectsRootKindFilter; label: string }> = [
    { key: 'all', label: t('All') },
    { key: 'folders', label: t('Folders') },
    { key: 'sessions', label: t('Sessions') },
    ...(opts.hasWorkspace ? [{ key: 'shared' as const, label: t('Shared') }] : []),
  ];
  const barHtml = (!opts.nothingSaved || opts.hasWorkspace)
    ? `<div class="projects-kindfilter" role="group" aria-label="${escapeHtml(t('Filter projects'))}">${pills.map(p => `<button type="button" class="projects-kindfilter-opt${active === p.key ? ' is-on' : ''}" data-projects-filter="${p.key}" aria-pressed="${active === p.key}">${escapeHtml(p.label)}</button>`).join('')}</div>`
    : '';
  const emptyHtml = active === 'folders' && !opts.hasFolders
    ? `<p class="projects-empty" role="status">${t('No folders yet.')}</p>`
    : active === 'sessions' && !opts.hasLoose
      ? `<p class="projects-empty" role="status">${t('No uncategorised sessions.')}</p>`
      : '';
  return {
    active,
    barHtml,
    emptyHtml,
    showShared: active === 'all' || active === 'shared',
    showFolders: active === 'all' || active === 'folders',
    showSessions: active === 'all' || active === 'sessions',
    showLocalGrid: active !== 'shared',
  };
}

interface ProjectViewPrefs { view: ProjectsViewMode; sort: ProjectsSort; reversed: boolean }
const isSort = (value: unknown): value is ProjectsSort => ['name', 'tool', 'added', 'modified', 'size'].includes(String(value));

export function readProjectsViewPrefs(scope: string, fallback: ProjectViewPrefs, shared = false): ProjectViewPrefs {
  const prefs = { ...fallback };
  if (captureNeutralPinned()) return prefs;
  try {
    if (localStorage.getItem('lolly:projectsView') === 'list') prefs.view = 'list';
    const sort = localStorage.getItem('lolly:projectsSort');
    if (isSort(sort)) prefs.sort = sort; else if (sort === 'date') prefs.sort = 'modified';
    const map = JSON.parse(localStorage.getItem('lolly:projectsViewPrefs') || '{}') as Record<string, { v?: unknown; s?: unknown; r?: unknown }>;
    const own = map[scope] ?? (scope.startsWith('team:') && scope.endsWith(':') ? map[scope.slice(0, -1)] : undefined);
    if (own) {
      if (own.v === 'list' || own.v === 'card' || own.v === 'preview') prefs.view = own.v;
      else if (own.v === 'grid') prefs.view = 'preview';
      if (isSort(own.s)) prefs.sort = own.s;
      prefs.reversed = !!own.r;
    }
  } catch { /* Storage unavailable. */ }
  if (shared && (prefs.sort === 'size' || prefs.sort === 'added')) prefs.sort = 'modified';
  return prefs;
}

export function writeProjectsViewPrefs(scope: string, prefs: ProjectViewPrefs): void {
  try {
    const map = JSON.parse(localStorage.getItem('lolly:projectsViewPrefs') || '{}') as Record<string, unknown>;
    map[scope] = { v: prefs.view, s: prefs.sort, r: prefs.reversed };
    localStorage.setItem('lolly:projectsViewPrefs', JSON.stringify(map));
  } catch { /* Storage unavailable. */ }
}

/** URL choices override the saved view for this visit. */
export function projectsViewFromUrl(query: string | undefined, current: {
  view: ProjectsViewMode; sort: ProjectsSort; reversed: boolean;
}): typeof current {
  const params = new URLSearchParams(query ?? '');
  const view = parseLayout(params.get('layout')) ?? parseLayout(params.get('view'));
  const sort = params.get('sort');
  return {
    view: view === 'grid' ? 'preview' : view ?? current.view,
    sort: sort === 'name' || sort === 'added' || sort === 'modified' || sort === 'size' || sort === 'tool' ? sort : current.sort,
    reversed: params.has('rev') ? params.get('rev') !== '0' : current.reversed,
  };
}

/** The Projects view options: the same sections and controls as the Tools and Catalogue
 *  menus (components/view-options.ts), mounted through the body popover so the panel
 *  survives the view re-rendering under it. A change applies at once and the panel stays
 *  open, as it does in the other views. `favView` is null where no favourites strip shows. */
export function mountProjectsViewOptions(anchor: PopoverAnchor, options: {
  view: ProjectsViewMode;
  sort: ProjectsSort;
  reversed: boolean;
  atRoot: boolean;
  shared?: boolean;
  favView: FeaturedViewMode | null;
  filterHtml?: string;
  onView(value: ProjectsViewMode): void;
  onSort(value: ProjectsSort): void;
  onReverse(value: boolean): void;
  onFavView(value: FeaturedViewMode): void;
  onFavStrip?(on: boolean): void;
  onRootFilter?(value: ProjectsRootKindFilter): void;
}): BodyPopoverHandle {
  return mountBodyPopover(anchor, (el) => {
    let reversed = options.reversed;
    el.innerHTML = [
      options.favView ? favouritesViewSection(options.favView, { show: readFavStripOn('projects'), hidden: options.view !== 'preview' }) : '',
      viewOptionsSection(t('Layout'), layoutControlHtml('projects-layout', options.view === 'preview' ? 'grid' : options.view, 'data-vm') + cardSizeHtml(readCardSize('projects'), options.view === 'list') + densityHtml('projects-density', readDensity('projects'))),
      sortSection('projects-sort', [
        { id: 'name', label: t('Name') },
        ...(options.shared ? [] : [{ id: 'added', label: t('Date added') }]),
        { id: 'modified', label: t('Last modified') },
        ...(options.shared ? [] : [{ id: 'size', label: t('Size') }]),
        ...(options.atRoot ? [] : [{ id: 'tool', label: t('By tool') }]),
      ], options.sort, reversed),
      options.filterHtml ? viewOptionsSection(t('Filter'), options.filterHtml) : '',
    ].join('');
    const dir = el.querySelector<HTMLElement>('.view-options-dir');
    syncSortDir(dir, reversed);
    const press = (group: string, attr: string, value: string): void =>
      el.querySelectorAll<HTMLElement>(`[data-be-seg="${group}"] [${attr}]`).forEach(b => { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value)); });
    el.addEventListener('click', event => {
      const target = event.target as HTMLElement;
      const clicked = target.closest<HTMLElement>('[data-vm]')?.dataset.vm;
      const vm = clicked === 'grid' ? 'preview' : clicked === 'card' || clicked === 'list' ? clicked : undefined;
      if (vm) {
        press('projects-layout', 'data-vm', vm === 'preview' ? 'grid' : vm);
        el.querySelector<HTMLElement>('.view-options-size')?.toggleAttribute('hidden', vm === 'list');
        el.querySelector('[data-be-seg="featured-view"]')?.closest<HTMLElement>('.filter-pop-sort')?.toggleAttribute('hidden', vm !== 'preview');
        options.onView(vm);
        return;
      }
      const fav = target.closest<HTMLElement>('[data-be-seg="featured-view"] [data-view]')?.dataset.view;
      if (fav === 'gallery' || fav === 'coverflow') { press('featured-view', 'data-view', fav); options.onFavView(fav); return; }
      const kindBtn = target.closest<HTMLElement>('[data-projects-filter]');
      if (kindBtn) {
        const next = kindBtn.dataset.projectsFilter as ProjectsRootKindFilter;
        if (next) {
          el.querySelectorAll<HTMLElement>('[data-projects-filter]').forEach(b => {
            const on = b.dataset.projectsFilter === next;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', String(on));
          });
          options.onRootFilter?.(next);
        }
        return;
      }
      if (target.closest('.view-options-dir')) { reversed = !reversed; syncSortDir(dir, reversed); options.onReverse(reversed); }
    });
    el.querySelector<HTMLInputElement>('[data-favstrip-toggle]')?.addEventListener('change', event => {
      const on = (event.target as HTMLInputElement).checked;
      writeFavStripOn('projects', on);
      options.onFavStrip?.(on);
    });
    // Card size reflows the live grids as the slider moves; the view reads the saved
    // step back through projectsGridAttrs on its next render.
    wireCardSize(el, 'projects', step => { for (const g of document.querySelectorAll('.projects-grid')) applyCardSize(g, step); });
    // Density switches the live grids in place too, and every later render reads it back.
    wireDensityControl(el, { view: 'projects', current: readDensity('projects'), onChange: density => { for (const g of document.querySelectorAll('.projects-grid')) applyDensity(g, density); } });
    el.querySelector<HTMLSelectElement>('#projects-sort')?.addEventListener('change', event => {
      options.onSort((event.target as HTMLSelectElement).value as ProjectsSort);
    });
    return el.querySelector<HTMLElement>('[aria-pressed="true"]');
  }, { className: 'view-options projects-viewmenu', role: 'dialog', ariaLabel: t('View options'), trackScroll: true });
}

/** The saved card size and density as grid attributes (empty at the defaults). */
export const projectsGridAttrs = (): string => cardSizeAttr(readCardSize('projects')) + densityAttr(readDensity('projects'));

/** An anchor that follows whichever button `current` finds now: the Projects view
 *  re-renders its top bar on every change, replacing the button the panel hangs from. */
export function liveAnchor(current: () => HTMLElement): PopoverAnchor {
  return {
    getBoundingClientRect: () => current().getBoundingClientRect(),
    contains: node => current().contains(node),
    focus: () => current().focus({ preventScroll: true }),
    setAttribute: (name, value) => current().setAttribute(name, value),
  };
}

/** The favourites strip's mode, shared with the Tools view: the gallery persists it
 *  under this key, and the Projects strips (favourites, Uncategorised) read the same one
 *  so a mode chosen in either place carries over. */
export const FEATURED_VIEW_STORAGE = 'lolly-featured-view';

export function readFeaturedView(): FeaturedViewMode {
  try {
    const v = localStorage.getItem(FEATURED_VIEW_STORAGE);
    if (v === 'gallery' || v === 'coverflow') return v;
  } catch { /* storage off */ }
  return captureNeutralPinned() || perfUiOn() ? 'gallery' : 'coverflow';
}

/** Store the favourites strip's mode, switch the live strip in place, and play the
 *  same cue as the Tools menu's switch when it actually changed. */
export function switchFavouritesView(value: FeaturedViewMode, strip: { setViewMode(mode: FeaturedViewMode): void } | null): void {
  const changed = value !== readFeaturedView();
  try { localStorage.setItem(FEATURED_VIEW_STORAGE, value); } catch { /* storage off */ }
  strip?.setViewMode(value);
  if (changed) playSfx(value === 'coverflow' ? 'coverflow' : 'gallery');
}
