// SPDX-License-Identifier: MPL-2.0
import type { Profile } from '@lolly-tools/core/host-v1';
import { announce } from '../a11y.ts';
import { mountModal } from '../components/modal.ts';
import { t } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { loadLauncherLayout, type LauncherProfileHost, type LauncherSurface } from '../lib/launcher-store.ts';
import { MULTI_EDIT_MAX } from '../lib/multi-edit-limits.ts';
import { planCopies } from '../lib/plan-copies.ts';
import { fold, scoreHaystack, type SearchField } from '../lib/search/match.ts';
import { escape as escapeHtml } from '../utils.ts';
import { createGalleryLauncher, type GalleryLauncherController, type GalleryLauncherOptions } from './gallery-launcher.ts';

export type { GalleryLauncherController };

export function hasSavedLauncherOrder(profile: Profile | null | undefined, surface: LauncherSurface): boolean {
  const layout = loadLauncherLayout(profile, surface);
  return Boolean(layout && (layout.order.length > 0 || layout.groups.length > 0));
}

export function mountGalleryLauncher(
  profile: Profile | null | undefined,
  surface: LauncherSurface,
  opts: Omit<GalleryLauncherOptions, 'surface' | 'initialLayout'> & { host: LauncherProfileHost },
): GalleryLauncherController {
  return createGalleryLauncher({
    ...opts,
    surface,
    initialLayout: loadLauncherLayout(profile, surface),
  });
}

export function openGalleryCopiesDialog(
  ids: readonly string[],
  nameOf: (id: string) => string,
  saveSlot: (slot: string, data: Record<string, unknown>) => Promise<void>,
): void {
  if (ids.length < 2) return;
  const sheetIcon = icon('table');
  const editIcon = icon('pen');
  const rows = ids.map(id => `
      <li class="copies-row">
        <span class="copies-name">${escapeHtml(nameOf(id))}</span>
        <input class="field-input copies-count" type="number" inputmode="numeric" min="1" max="99" value="1"
          data-copy-id="${escapeHtml(id)}" aria-label="${t('Copies of {name}', { name: nameOf(id) })}">
      </li>`).join('');
  const content = `
      <h2 class="modal-title" id="copies-title">${escapeHtml(t('Make copies'))}</h2>
      <p class="modal-msg">${escapeHtml(t('Pick how many of each to start with. You can add more later.'))}</p>
      <ul class="copies-list">${rows}</ul>
      <p class="copies-total" aria-live="polite"></p>
      <div class="modal-actions">
        <button type="button" class="btn" data-act="cancel"><span>${escapeHtml(t('Cancel'))}</span></button>
        <button type="button" class="btn" data-dest="batch">${sheetIcon}<span>${escapeHtml(t('Edit as sheet'))}</span></button>
        <button type="button" class="btn modal-primary" data-dest="multi">${editIcon}<span>${escapeHtml(t('Edit together'))}</span></button>
      </div>`;
  const modal = mountModal(content, {
    className: 'modal copies-dialog',
    ariaLabel: t('Make copies'),
    initialFocus: (el) => el.querySelector<HTMLElement>('.copies-count'),
  });
  const countInputs = (): HTMLInputElement[] => [...modal.el.querySelectorAll<HTMLInputElement>('.copies-count')];
  const counts = (): Array<{ id: string; n: number }> =>
    countInputs().map(inp => ({ id: inp.dataset.copyId!, n: Math.max(1, Math.min(99, Math.floor(Number(inp.value) || 1))) }));
  const total = (): number => counts().reduce((s, c) => s + c.n, 0);
  const together = modal.el.querySelector<HTMLButtonElement>('[data-dest="multi"]')!;
  const totalLine = modal.el.querySelector<HTMLElement>('.copies-total')!;
  const refresh = (): void => {
    const n = total();
    totalLine.textContent = t('{n} copies in total', { n });
    together.disabled = n > MULTI_EDIT_MAX;
    together.title = n > MULTI_EDIT_MAX ? t('Up to {n} for editing together - use a sheet for more', { n: MULTI_EDIT_MAX }) : '';
  };
  refresh();
  let busy = false;
  modal.el.addEventListener('input', (e) => { if ((e.target as HTMLElement).classList?.contains('copies-count')) refresh(); });
  modal.el.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-dest]');
    if (!el) return;
    if (el.dataset.act === 'cancel') { modal.close(); return; }
    const dest = el.dataset.dest === 'multi' ? 'multi' : 'batch';
    if (busy) return;
    busy = true;
    for (const b of modal.el.querySelectorAll<HTMLButtonElement>('button')) b.disabled = true;
    void (async () => {
      try {
        const plan = planCopies(counts(), nameOf, Date.now());
        for (const p of plan) await saveSlot(p.slot, { __toolId: p.toolId, __label: p.label });
        announce(t('{n} copies added to your projects', { n: plan.length }));
        modal.close();
        window.location.hash = `#/${dest}?s=${plan.map(p => encodeURIComponent(p.slot)).join(',')}`;
      } catch (err) {
        console.error('Make copies failed:', err);
        announce(t('Couldn’t make the copies'), { assertive: true });
        busy = false;
        for (const b of modal.el.querySelectorAll<HTMLButtonElement>('button')) b.disabled = false;
        refresh();
      }
    })();
  });
}

export function galleryPillsHtml(opts: {
  activeCat: string;
  favCat: string;
  query: string;
  total: number;
  favCount: number;
  categories: readonly { id: string; label: string; count: number }[];
}): string {
  const allActive = opts.activeCat === 'all' && !opts.query;
  const favActive = opts.activeCat === opts.favCat && !opts.query;
  let html = `<button class="gallery-pill${allActive ? ' active' : ''}" data-cat="all" type="button" aria-pressed="${allActive}">${t('All')}<span class="ct">${opts.total}</span></button>`;
  html += `<button class="gallery-pill gallery-pill--fav${favActive ? ' active' : ''}" data-cat="${opts.favCat}" type="button" aria-pressed="${favActive}"><span class="pill-star" aria-hidden="true">★</span>${t('Favourites')}<span class="ct">${opts.favCount}</span></button>`;
  for (const cat of opts.categories) {
    const active = opts.activeCat === cat.id && !opts.query;
    html += `<button class="gallery-pill${active ? ' active' : ''}" data-cat="${escapeHtml(cat.id)}" type="button" aria-pressed="${active}">${escapeHtml(t(cat.label))}<span class="ct">${cat.count}</span></button>`;
  }
  return html;
}

/**
 * The gallery's search and category predicate, without the sort. One policy for every
 * layout: Grid and Card hide the same tiles, because the view toggles `.is-filtered`
 * on live nodes and every layout rule leaves a filtered tile hidden.
 */
export function matchesGalleryFilter(tool: { id: string; category?: string }, options: {
  onlyUtilities: boolean; query: string; queryTokens: readonly string[];
  fields: ReadonlyMap<string, SearchField[]>; category: string; favouriteCategory: string; favourites: ReadonlySet<string>;
}): boolean {
  // Utilities live in their own `#/u` view and never appear in the main gallery, not
  // even through search (the Utilities view has its own search box). In that view they
  // are ordinary tiles and take the normal path below.
  if (tool.category === 'utility' && !options.onlyUtilities) return false;
  // Tags carry the words the name and description do not: a tool called "Finish
  // Preview" is what someone searching "foil" or "spot uv" wants. Tags are search-only
  // and never rendered. lib/search semantics (plans/99 M3): folded, multi-word queries
  // AND across tokens over name, English stash, description and tags.
  if (options.query.trim()) return scoreHaystack(options.fields.get(tool.id) ?? [], [...options.queryTokens]) > 0;
  if (options.category === options.favouriteCategory) return options.favourites.has(tool.id);
  return options.category === 'all' || tool.category === options.category;
}

export type GallerySortKey = 'custom' | 'recent' | 'az' | 'za' | 'format' | 'category';
export type GallerySortDir = 'desc' | 'asc';

export function gallerySortKeys(onlyUtilities: boolean): readonly GallerySortKey[] {
  return onlyUtilities ? ['custom', 'recent', 'az', 'format'] : ['custom', 'recent', 'az', 'format', 'category'];
}

/**
 * Normalize stored or URL gallery sort preferences. Migrates legacy `za` / `name-desc`
 * to `az` with reversed direction (`asc`), and drops `category` in Utilities-only view.
 */
export function normalizeGallerySort(
  rawKey: string | null | undefined,
  rawDir: string | null | undefined,
  onlyUtilities: boolean,
  defaultKey: GallerySortKey = 'recent',
): { sortKey: GallerySortKey; sortDir: GallerySortDir; migrated: boolean } {
  const dir: GallerySortDir = rawDir === 'asc' || rawDir === 'desc' ? rawDir : 'desc';
  if (rawKey === 'za' || rawKey === 'name-desc') {
    return { sortKey: 'az', sortDir: rawDir === 'asc' ? 'desc' : 'asc', migrated: true };
  }
  const allowed = gallerySortKeys(onlyUtilities);
  if (rawKey && (allowed as readonly string[]).includes(rawKey)) {
    return { sortKey: rawKey as GallerySortKey, sortDir: dir, migrated: false };
  }
  return { sortKey: defaultKey, sortDir: dir, migrated: rawKey === 'category' && onlyUtilities };
}

export function readGallerySort(
  routeParams: URLSearchParams,
  onlyUtilities: boolean,
  keyStorage: string,
  dirStorage: string,
  hasCustomLauncher = false,
): { sortKey: GallerySortKey; sortDir: GallerySortDir } {
  const defaultKey: GallerySortKey = hasCustomLauncher ? 'custom' : 'recent';
  let sortKey: GallerySortKey = defaultKey;
  let sortDir: GallerySortDir = 'desc';
  try {
    const storedKey = localStorage.getItem(keyStorage);
    const norm = normalizeGallerySort(storedKey, localStorage.getItem(dirStorage), onlyUtilities, defaultKey);
    sortKey = !storedKey && hasCustomLauncher ? 'custom' : norm.sortKey;
    sortDir = norm.sortDir;
    if (norm.migrated) {
      localStorage.setItem(keyStorage, sortKey);
      localStorage.setItem(dirStorage, sortDir);
    }
  } catch { /* storage off */ }
  if (routeParams.has('sort') || routeParams.has('dir')) {
    const urlNorm = normalizeGallerySort(routeParams.get('sort') ?? sortKey, routeParams.get('dir') ?? sortDir, onlyUtilities, defaultKey);
    sortKey = urlNorm.sortKey;
    sortDir = urlNorm.sortDir;
  }
  return { sortKey, sortDir };
}

export interface SortableGalleryTool {
  id: string;
  name: string;
  status?: string;
  packOwned?: boolean;
  category?: string;
}

/** True when a tool belongs to the active brand or instance pack rather than the shared community catalog. */
export function isPackOwnedTool(
  tool: Pick<SortableGalleryTool, 'id' | 'status' | 'packOwned'>,
  packToolIds?: ReadonlySet<string>,
): boolean {
  return tool.status === 'brand' || tool.packOwned === true || (packToolIds?.has(tool.id) ?? false);
}

/**
 * Compare two gallery tools by the active sort. In the default browse order
 * (`recent`), tools supplied by the active pack appear ahead of pinned leads
 * and community tools (plan 384 M6); explicit sorts (`az`, `za`, `category`,
 * `format`) behave strictly as labelled.
 */
export function compareGalleryTools<T extends SortableGalleryTool>(
  a: T,
  b: T,
  options: {
    sortKey: GallerySortKey;
    sortDir: GallerySortDir;
    leadRank: ReadonlyMap<string, number>;
    orderById: ReadonlyMap<string, number>;
    categoryRank: (category: string) => number;
    primaryFmt: (tool: T) => string;
    packToolIds?: ReadonlySet<string>;
  },
): number {
  const byName = (x: T, y: T): number => x.name.localeCompare(y.name, undefined, { sensitivity: 'base' });
  const r = ((): number => {
    switch (options.sortKey) {
      case 'az': return byName(a, b);
      case 'za': return byName(b, a);
      case 'custom':
      case 'recent': {
        const pa = isPackOwnedTool(a, options.packToolIds);
        const pb = isPackOwnedTool(b, options.packToolIds);
        if (pa !== pb) return pa ? -1 : 1;
        const la = options.leadRank.get(a.id) ?? -1;
        const lb = options.leadRank.get(b.id) ?? -1;
        if (la !== lb) return la < 0 ? 1 : lb < 0 ? -1 : la - lb;
        return ((options.orderById.get(b.id) ?? 0) - (options.orderById.get(a.id) ?? 0)) || byName(a, b);
      }
      case 'category': return (options.categoryRank(a.category ?? 'other') - options.categoryRank(b.category ?? 'other')) || byName(a, b);
      case 'format': {
        const fa = options.primaryFmt(a);
        const fb = options.primaryFmt(b);
        if (fa !== fb) { if (!fa) return 1; if (!fb) return -1; return fa.localeCompare(fb); }
        return byName(a, b);
      }
      default: return byName(a, b);
    }
  })();
  return options.sortDir === 'asc' ? -r : r;
}

export function syncUtilityViewCards(
  masonry: ParentNode,
  views: readonly { id: string; name: string; description: string }[],
  opts: {
    query: string;
    queryTokens: readonly string[];
    activeCat: string;
    favCat: string;
    favourites: ReadonlySet<string>;
    hiddenTools: ReadonlySet<string>;
    showHiddenTools: boolean;
    viewFavKey: (id: string) => string;
  },
): number {
  let shown = 0;
  const q = opts.query.trim();
  for (const v of views) {
    const el = masonry.querySelector<HTMLElement>(`[data-view-card="${v.id}"]`);
    if (!el) continue;
    const favKey = opts.viewFavKey(v.id);
    const vHidden = opts.hiddenTools.has(favKey);
    const match = (!q || scoreHaystack([{ text: fold(`${v.name} ${v.description}`), weight: 1 }], [...opts.queryTokens]) > 0)
      && (opts.activeCat !== opts.favCat || opts.favourites.has(favKey))
      && (!vHidden || opts.showHiddenTools);
    el.classList.toggle('is-filtered', !match);
    el.classList.toggle('is-hidden-tool', vHidden);
    if (match) shown++;
  }
  return shown;
}

