import '../../styles/parts/asset-shared.css';
import { assetListHead } from './layout.ts';
// SPDX-License-Identifier: MPL-2.0
/**
 * catalog: tile and bulk menus, section grouping, the top bar, reload.
 *
 * Every function takes the shared `cat: CatCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `cat.<module>.<fn>`. Extracted verbatim
 * from mountCatalog() by scripts/split-closure.ts.
 */
import { attachUploadThumbs } from '../../lib/upload-thumbs.ts';
import { updateRouteParams } from '../../lib/url-state.ts';
import { createTrash } from '../../lib/trash.ts';
import { escape as escapeText } from '../../utils.ts';
import { t } from '../../i18n.ts';
import { isTauriShell } from '../../lib/instance-choice.ts';
import { announce } from '../../a11y.ts';
import { viewTopbarHtml } from '../../components/view-topbar.ts';
import { layoutControlHtml, densityHtml } from '../../components/browse-layout.ts';
import { cardSizeHtml, favouritesViewSection, sortSection, viewOptionsButtonHtml, viewOptionsSection } from '../../components/view-options.ts';
import { loadAssetCategories } from '../../lib/asset-category.ts';
import { assetBaseId, loadFavouriteAssets, loadHiddenAssets } from '../../lib/asset-favourites.ts';
import { icon } from '../../lib/icons.ts';
import { menuItemHtml } from '../../lib/context-menu.ts';
import { shareFile } from '../../lib/share-file.ts';
import { audioThumbPool, audioThumbLeads } from '../../lib/audio-thumb-colour.ts';
import type { ThumbTheme } from '../../lib/audio-thumb-colour.ts';
import { loadAudioCovers } from '../../lib/audio-covers.ts';
import { categoryGlyph } from '../../lib/category-icons.ts';
import { livePalette } from '../../lib/live-palette.ts';
import { FONTS } from '../../lib/typefaces.ts';
import type { FontDownload } from '../../lib/typefaces.ts';
import { familyFromTokenValue, listUserFonts } from '../../user-fonts.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import type { PhotoTreatment } from '../../../../../engine/src/photo-treatment.ts';
import type { IconTheme } from '../../../../../engine/src/icon-theme.ts';
import { CAT_ICONS, CHEVRON, HEADSHOT_ID, downloadName, gridAdmits, iconThemeForGround, isThemable, readAssetGround, setCatToggle } from './shared.ts';
import type { CatFont } from './shared.ts';
import { bindOp, type CatCtx } from './context.ts';
import { providerGroups } from '../assets-provider.ts';
import { matchesType as matchesTypeRule, takenAt, type TypeFilter } from '../assets-filter.ts';
import { getSessionSource } from '../../lib/session-source.ts';
import { damSendMenuHtml, parseDamSendAction } from './send-to-dam.ts';

export const setOverrides = (cat: CatCtx, v: Record<string, string>) => { cat.overrides = v; cat.searchHaystack = null; };
// ── multi-select gestures (marquee + Shift-range) ───────────────────────────
// Shared verbatim with Projects (lib/tile-select.ts) so the two grids behave the same:
// drag a box through the gaps between cards to select what it touches, Shift-click a dot
// to sweep up everything back to the anchor. Catalog assets and uploads both select;
// actions that change files check for an all-upload selection before they run.
//
// Wired ONCE per mount against viewEl (the persistent element): render() replaces
// `.catalog` wholesale and renderBody() replaces the grid, so anything bound inside would
// be orphaned - and re-wiring per render would reset the Shift-anchor under the user.
export const selectableTiles = (cat: CatCtx): HTMLElement[] =>
  { const { viewEl } = cat; return [...viewEl.querySelectorAll<HTMLElement>('.cat-tile .cat-check[data-select]')]
    .map(dot => dot.closest<HTMLElement>('.cat-tile'))
    .filter((tile): tile is HTMLElement => !!tile); };
// ── Context menu: right-click / long-press on any asset tile (lib/context-menu.ts,
// shared with gallery + projects). Exposes the actions that previously lived only
// behind the details modal; a tile inside a multi-selection of uploads opens the
// BULK menu mirroring the bulk bar. Single-item Duplicate/Delete reuse the
// (confirmed) bulk flows over a one-item selection - see onTileMenuAction.
export function catTileMenuHtml(cat: CatCtx, id: string): string {
  const { selected } = cat;
  const ref = cat.assetById.get(id);
  if (!ref) return '';
  const base = assetBaseId(id);
  const isUser = ref.source === 'user';
  return [
    menuItemHtml('open', icon('externalLink'), t('Details')),
    menuItemHtml('fav', icon('star'), cat.favSet.has(base) ? t('Remove from favourites') : t('Add to favourites')),
    menuItemHtml('download', icon('download'), t('Download…')),
    cat.actions.menuHtml([ref]),
    isUser ? menuItemHtml('saved-versions', icon('duplicate'), t('Saved versions…')) : '',
    damSendMenuHtml(ref),
    menuItemHtml('send', icon('upload'), t('Send to…')),
    menuItemHtml('share', icon('link'), t('Copy link')),
    menuItemHtml('select', icon('check'), selected.has(id) ? t('Deselect') : t('Select')),
    menuItemHtml('add-to-project', icon('folder'), t('Add to project…')),
    isUser ? menuItemHtml('duplicate', icon('duplicate'), t('Duplicate')) : '',
    menuItemHtml('hide', icon('eye'), cat.hiddenSet.has(base) ? t('Unhide') : t('Hide')),
    // Deleting an upload moves it to the Trash (plan 277 P3); the row says so, as
    // the Projects menus do.
    isUser ? menuItemHtml('delete', icon('trash'), t('Move to Trash'), { danger: true }) : '',
  ].join('');
}
// Mirrors the bulk bar's gating: favourite/hide for any selection, the
// destructive rows only when the whole selection is the user's own uploads.
export function catBulkMenuHtml(cat: CatCtx): string {
  const { selected } = cat;
  const uploads = cat.bulk.allSelectedUploads();
  return `<p class="folder-menu-head">${t('{n} selected', { n: selected.size })}</p>`
    + `<div class="folder-menu-list" role="menu" aria-label="${escapeText(t('Selection actions'))}">${[
        cat.actions.menuHtml(cat.actions.selection()),
        cat.bulk.canCompareSelection() ? menuItemHtml('compare', icon('duplicate'), t('Compare…')) : '',
        menuItemHtml('fav', icon('star'), cat.bulk.allSelectedFav() ? t('Unfavourite') : t('Favourite')),
        menuItemHtml('add-to-project', icon('folder'), t('Add to project…')),
        menuItemHtml('download', icon('download'), selected.size > 1 ? t('Download selection') : t('Download')),
        menuItemHtml('hide', icon('eye'), cat.bulk.allSelectedHidden() ? t('Unhide') : t('Hide')),
        uploads ? menuItemHtml('duplicate', icon('duplicate'), t('Duplicate')) : '',
        uploads ? menuItemHtml('delete', icon('trash'), t('Delete'), { danger: true }) : '',
      ].join('')}</div>`;
}
export async function onTileMenuAction(cat: CatCtx, act: string, id: string | null): Promise<void> {
  const { host, selected, viewEl } = cat;
  if (id === null) { cat.bulk.handleBulk(act); return; }   // bulk menu mirrors the bulk bar
  if (act === 'share-favourite') { await shareFavourite(cat, id); return; }
  const ref = cat.assetById.get(id);
  if (!ref) return;
  if (act === 'open') {
    const appearance = cat.downloads.gridDownloadAppearance(ref);
    cat.details.openDetails(ref, appearance.theme?.id ?? null, appearance.treatment?.id ?? null);
    return;
  }
  if (act === 'fav') { await cat.userAssets.toggleFavourite(id); return; }
  if (act === 'download') { await cat.downloads.openAssetDownloadDialog(ref); return; }
  if (act === 'saved-versions') { const { openAssetVersions } = await import('../asset-versions.ts'); await openAssetVersions(id, host, cat.tiles.reload); return; }
  if (act === 'open-with') { cat.actions.openWith([ref], viewEl.querySelector<HTMLElement>(`.cat-tile[data-id="${CSS.escape(ref.id)}"] .cat-tile-open`) ?? undefined); return; }
  if (act === 'convert') { await cat.actions.convert([ref]); return; }
  if (act === 'send') { await cat.downloads.openSendDialog(ref); return; }
  const damSend = parseDamSendAction(act);
  if (damSend) { cat.damSend?.openConfirmDialog(ref, damSend.destinationId); return; }
  if (act === 'share') {
    try { await navigator.clipboard.writeText(cat.sections.assetLink(ref)); announce(t('Link copied')); }
    catch { announce(t('Couldn’t copy the link'), { assertive: true }); }
    return;
  }
  if (act === 'select') { cat.bulk.toggleSelect(id); return; }
  if (act === 'add-to-project') { await cat.bulk.addToProject([id]); return; }
  if (act === 'duplicate' || act === 'delete') {
    // "This tile", not "the selection": a multi-selection containing the tile would
    // have opened the bulk menu instead, so replacing the selection here is faithful.
    selected.clear(); selected.add(id);
    for (const tile of viewEl.querySelectorAll<HTMLElement>('.cat-tile')) {
      const on = selected.has(tile.dataset.id ?? '');
      tile.classList.toggle('is-selected', on);
      tile.querySelector('.cat-check')?.setAttribute('aria-pressed', String(on));
    }
    cat.bulk.syncSelectAll(); cat.bulk.syncBulkBar();
    cat.bulk.handleBulk(act);
    return;
  }
  if (act === 'hide') { await cat.userAssets.setHidden(assetBaseId(id), !cat.hiddenSet.has(assetBaseId(id))); }
}

async function shareFavourite(cat: CatCtx, id: string): Promise<void> {
  try {
    const swatch = cat.palette.find(color => cat.filters.swatchFavKey(color.label) === id);
    if (swatch) {
      await navigator.clipboard.writeText(swatch.hex);
      announce(t('Copied!'));
      return;
    }
    const ref = cat.assetById.get(id);
    if (!ref) return;
    if (ref.source === 'user') {
      await shareFile(cat.host.export, await cat.bulk.credentialedBytes(ref), downloadName(ref, String(ref.format || 'bin')));
      return;
    }
    await onTileMenuAction(cat, 'share', id);
  } catch (error) { announce(error instanceof Error ? error.message : t('Sharing failed. You can still download the file.'), { assertive: true }); }
}
export const persistCollapsed = (cat: CatCtx): void => {
  const { COLLAPSE_KEY, collapsed } = cat;
  try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...collapsed])); } catch { /* storage off */ }
};
// Keep the address bar in step with the currently-EXPANDED sections (…#/a?section=a,b)
// via replaceState - no navigation / no remount - so the live view is itself a copy-able
// deep link. A bare #/a when everything is folded. Runs on user fold/unfold only.
export const syncSectionUrl = (cat: CatCtx): void => {
  const { ALL_SECTION_KEYS, collapsed } = cat;
  const open = ALL_SECTION_KEYS.filter(k => !collapsed.has(k));
  updateRouteParams({ section: open.join(',') });
};
// The active brand's fonts: its declared font tokens (matched to a bundled spec
// when the family is one Lolly ships, so it keeps downloads + licence), then any
// Google fonts the user installed on this device. De-duped by family.
export async function computeBrandFonts(cat: CatCtx): Promise<CatFont[]> {
  const { host } = cat;
  const out: CatFont[] = [];
  const seen = new Set<string>();
  const push = (family: string, role: string, stack: string, typeLine: string, downloads: FontDownload[], onDevice: boolean): void => {
    const key = family.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ family, role, stack, typeLine, downloads, onDevice });
  };
  const tokenFonts: Array<[string, string]> = [['{font.brand}', t('Brand - UI & body')], ['{font.mono}', t('Brand - monospace')]];
  const [resolvedTokens, userFonts] = await Promise.all([
    Promise.all(tokenFonts.map(async ([ref, role]) => {
      try { return { family: familyFromTokenValue(await host.tokens?.resolve?.(ref)), role }; }
      catch { return { family: '', role }; }
    })),
    listUserFonts(host as unknown as Parameters<typeof listUserFonts>[0]).catch(() => null),
  ]);
  for (const { family, role } of resolvedTokens) {
    if (!family) continue;
    const spec = FONTS.find(f => f.family.toLowerCase() === family.toLowerCase());
    if (spec) push(spec.family, role, spec.stack, `${spec.variable ? t('Variable') : t('Static')} · ${spec.weights}`, spec.downloads, false);
    else push(family, role, `'${family}', var(--font-brand, ui-sans-serif, sans-serif)`, t('Brand font · on this device'), [], true);
  }
  if (userFonts) {
    for (const uf of userFonts) {
      push(uf.family, uf.primary ? t('Brand - primary') : t('Added font'),
        `'${uf.family}', ui-sans-serif, sans-serif`, `${uf.weights}${uf.italic ? ` · ${t('italic')}` : ''} · ${isTauriShell() ? t('on this device') : t('in this browser')}`, [], true);
    }
  }
  return out;
}
export async function reload(cat: CatCtx): Promise<void> {
  const { host, pendingDeletes } = cat;
  // A thrown catalog query is a TOTAL sync failure - track it so the render can show a
  // distinct "couldn't load" state (with a Retry) rather than the identical-looking empty
  // catalogue. The other two loads degrade quietly (uploads/profile are best-effort).
  let failed = false;
  const coverTheme = (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light') as ThumbTheme;
  // The design system's own material plus what is shared, unless this viewer asked for
  // everything. A catalog with no scope lists the same rows either way.
  const everySystem = cat.allSystems && typeof host.assets._queryEverySystem === 'function';
  const [catalog, user, prof, livePal, trashEntries, scope, thumbLeads, brandFonts] = await Promise.all([
    (everySystem ? host.assets._queryEverySystem!({ includeDeprecated: true }) : host.assets.query({ includeDeprecated: true })).catch(() => { failed = true; return [] as AssetRef[]; }),
    host.assets._listUserAssets().catch(() => [] as AssetRef[]),
    host.profile.get().catch(() => null),
    livePalette(host),
    // The Trash's size for the uploads section's Trash button (plan 277 P3).
    createTrash(host).list({ sessions: false }).catch(() => []),
    host.assets._assetScope?.().catch(() => null) ?? null,
    audioThumbLeads(host, coverTheme),
    computeBrandFonts(cat).catch(() => [] as CatFont[]),
  ]);
  if (!cat.mounted) return;
  cat.scope = scope;
  cat.trashCount = trashEntries.length;
  cat.palette = livePal;
  cat.coverMap = loadAudioCovers(prof);
  cat.coverPool = audioThumbPool(livePal, host, coverTheme, thumbLeads);
  cat.catFonts = brandFonts;
  cat.loadFailed = failed;
  cat.profile = prof;
  cat.favSet = loadFavouriteAssets(prof);
  cat.hiddenSet = loadHiddenAssets(prof);
  setOverrides(cat, loadAssetCategories(prof));
  await attachUploadThumbs(user, { complete: true });
  if (!cat.mounted) return;
  const userVisual = user.filter(a => a.id !== HEADSHOT_ID);
  // Catalog first, then user uploads; the rule itself is gridAdmits in shared.ts,
  // so a test can ask what the grid shows without mounting the view.
  cat.allAssets = [...catalog, ...userVisual].filter(gridAdmits);
  const knownSections = new Set(cat.ALL_SECTION_KEYS);
  for (const group of providerGroups(cat.allAssets)) {
    if (!knownSections.has(group.key)) { cat.ALL_SECTION_KEYS.push(group.key); knownSections.add(group.key); }
  }
  if (pendingDeletes.size) cat.allAssets = cat.allAssets.filter(a => !pendingDeletes.has(a.id));
  cat.assetById = new Map(cat.allAssets.map(a => [a.id, a]));
  if (cat.preview) {
    for (const ref of [cat.preview.ref, ...cat.preview.refs ?? []]) {
      if (!cat.assetById.has(ref.id)) cat.assetById.set(ref.id, ref);
    }
  }
  cat.searchHaystack = null; // asset set changed - drop the stale search index

  const wantIconThemes = cat.allAssets.some(isThemable) && typeof host.assets._iconThemes === 'function';
  const wantPhotoTreatments = cat.allAssets.some(a => a.type === 'raster') && typeof host.assets._photoTreatments === 'function';
  const ground = wantIconThemes ? readAssetGround() : undefined;
  const [headshotAsset, iconThemes, photoTreatments] = await Promise.all([
    prof?.headshot?.id ? host.assets.get(prof.headshot.id).catch(() => null) : null,
    wantIconThemes ? host.assets._iconThemes!(undefined, ground!).catch(() => [] as IconTheme[]) : null,
    wantPhotoTreatments ? host.assets._photoTreatments!().catch(() => [] as PhotoTreatment[]) : null,
  ]);
  cat.headshotUrl = headshotAsset?.url || '';
  if (iconThemes && ground) {
    cat.iconThemes = iconThemes;
    cat.iconThemeGround = ground;
    cat.catIconTheme = iconThemeForGround(cat.catIconTheme, ground);
  }
  if (photoTreatments) {
    cat.photoTreatments = photoTreatments;
    if (cat.catPhotoTreatment && !cat.photoTreatments.some(t => t.id === cat.catPhotoTreatment)) cat.catPhotoTreatment = null;
  }
}
// ── markup ───────────────────────────────────────────────────────────────────
// The shared .gallery-topbar shell (component-audit rec 11) - the view-toggle + the
// language FAB + profile pill are unified in view-topbar.ts; only the "view options"
// button (`right`) and its popover are catalog's own.
export function catalogHasActiveOptions(cat: CatCtx): boolean {
  return cat.typeFilter !== 'all'
    || cat.catSort !== 'modified'
    || cat.catSortRev
    || cat.allSystems
    || cat.showHidden
    || (Boolean(cat.sourceSelection) && cat.sourceSelection !== 'all');
}

export function syncCatalogViewOpts(cat: CatCtx): void {
  const { collapsed, viewEl } = cat;
  if (!viewEl) return;
  viewEl.querySelector<HTMLElement>('.cat-viewopts-btn')?.classList.toggle('has-active', catalogHasActiveOptions(cat));
  const filterBox = viewEl.querySelector<HTMLElement>('[data-cat-viewopts-filter]');
  if (!filterBox) return;
  const showTypes = cat.allAssets.length > 0 || Boolean(cat.remote?.browser.supported);
  filterBox.querySelector<HTMLElement>('.cat-typefilter')?.toggleAttribute('hidden', !showTypes);
  for (const btn of filterBox.querySelectorAll<HTMLElement>('[data-typefilter]')) {
    const key = (btn.dataset.typefilter || 'all') as TypeFilter;
    const hasBucket = key === 'all' || cat.allAssets.some(a => matchesTypeRule(a, key));
    btn.hidden = !hasBucket;
    const on = cat.typeFilter === key;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
  }
  const allSys = filterBox.querySelector<HTMLElement>('.cat-allsystems');
  if (allSys) {
    allSys.hidden = !cat.scope;
    allSys.classList.toggle('is-on', cat.allSystems);
    allSys.setAttribute('aria-pressed', String(cat.allSystems));
  }
  const hasExternalSources = cat.sourceStatuses.length > 0 || Boolean(getSessionSource()) || cat.remote?.browser.supported === true || cat.sourceSelection !== 'all' || cat.sourcesOpen;
  const srcBtn = filterBox.querySelector<HTMLElement>('[data-browse-sources]');
  if (srcBtn) {
    srcBtn.hidden = !hasExternalSources;
    srcBtn.classList.toggle('is-on', cat.sourcesOpen);
    srcBtn.setAttribute('aria-expanded', String(cat.sourcesOpen));
  }
  const groups = [...viewEl.querySelectorAll<HTMLElement>('.catalog-body .cat-group')];
  const anyExpanded = groups.length ? groups.some(g => !g.classList.contains('is-collapsed')) : cat.ALL_SECTION_KEYS.some(k => !collapsed.has(k));
  const collapseBtn = filterBox.querySelector<HTMLElement>('.cat-collapse-all');
  if (collapseBtn) {
    collapseBtn.hidden = Boolean(cat.query) || cat.allAssets.length === 0;
    setCatToggle(collapseBtn, anyExpanded ? CAT_ICONS.collapse : CAT_ICONS.expand, anyExpanded ? t('Collapse all') : t('Expand all'));
  }
  const hiddenCount = cat.allAssets.filter(a => cat.hiddenSet.has(assetBaseId(a.id))).length;
  const hiddenBtn = filterBox.querySelector<HTMLElement>('[data-show-hidden]');
  if (hiddenBtn) {
    hiddenBtn.hidden = hiddenCount === 0 || Boolean(cat.query);
    hiddenBtn.classList.toggle('is-on', cat.showHidden);
    hiddenBtn.setAttribute('aria-pressed', String(cat.showHidden));
    setCatToggle(hiddenBtn, cat.showHidden ? CAT_ICONS.eyeOff : CAT_ICONS.eye, cat.showHidden ? t('Hide hidden') : t('Show hidden ({n})', { n: hiddenCount }));
  }
}

export function catalogTopbarHtml(cat: CatCtx): string {
  const history = `<a class="history-fab" href="#/history" aria-label="${escapeText(t('History'))}" title="${escapeText(t('History'))}">${icon('history')}</a>`;
  return viewTopbarHtml({
    active: 'catalog',
    right: `${viewOptionsButtonHtml('cat-viewopts-btn', { expanded: cat.viewOptsOpen, hasActive: catalogHasActiveOptions(cat) })}${history}`,
    popover: `
        <div class="cat-viewopts filter-popover view-options" role="group" aria-label="${escapeText(t('View options'))}"${cat.viewOptsOpen ? '' : ' hidden'}>
          ${favouritesViewSection(cat.favView, { show: cat.favStripOn, toggleClass: 'cat-favstrip-toggle' })}
          ${viewOptionsSection(t('Layout'), layoutControlHtml('catalog-layout', cat.catLayout, 'data-catlayout') + cardSizeHtml(cat.cardSize, cat.catLayout === 'list') + densityHtml('catalog-density', cat.catDensity).replaceAll('data-density-mode', 'data-catdensity'))}
          ${sortSection('catalog-sort', [
            { id: 'default', label: t('Default') },
            { id: 'name', label: t('Name') },
            { id: 'added', label: t('Date added') },
            ...(cat.allAssets.some(takenAt) ? [{ id: 'taken', label: t('Date taken') }] : []),
            { id: 'modified', label: t('Last modified') },
            { id: 'size', label: t('Size') },
            { id: 'type', label: t('Type') },
          ], cat.catSort, cat.catSortRev)}
          <div class="filter-pop-sort" data-cat-viewopts-filter><p class="filter-pop-head">${escapeText(t('Filter'))}</p>${cat.filters.catalogFilterHtml()}</div>
        </div>`,
    profile: { firstname: cat.profile?.firstname, headshotUrl: cat.headshotUrl },
  });
}
// One collapsible section shell - the category, hidden, Swatches and Fonts groups all
// use it, so "Collapse all" and the [data-cat-toggle] handler treat them uniformly.
// Driven by the `collapsed` Set; an active search force-expands every group so matches
// are never hidden behind a fold. `count` is optional (null → no pill); `extraClass`
// lets a group opt into extra chrome (e.g. the reference-panel divider). A body passed
// as a function is built only when the group is open: a folded group keeps a placeholder
// and cat.deferredBodies holds the builder until expandDeferred() runs it, so a library
// with dozens of folded groups builds none of their tiles up front.
export function groupSection(cat: CatCtx, key: string, label: string, count: number | null, body: string | (() => string), extraClass = '', headerControls = ''): string {
  const { collapsed } = cat;
  const isCollapsed = collapsed.has(key) && !cat.query;
  let bodyHtml = typeof body === 'string' ? body : '';
  if (typeof body === 'function') {
    if (isCollapsed) { cat.deferredBodies.set(key, body); bodyHtml = '<div data-cat-deferred></div>'; } else bodyHtml = body();
  }
  return `<section class="cat-group${isCollapsed ? ' is-collapsed' : ''}${extraClass ? ' ' + extraClass : ''}" data-group="${escapeText(key)}">
      <button type="button" class="cat-group-head" data-cat-toggle="${escapeText(key)}" aria-expanded="${!isCollapsed}">
        <span class="cat-group-icon">${categoryGlyph(key)}</span>
        <span class="cat-group-title">${escapeText(t(label))}</span>
        ${count != null ? `<span class="cat-group-count">${count}</span>` : ''}
        <span class="cat-group-chevron">${CHEVRON}</span>
      </button>
      ${headerControls}
      <div class="cat-group-body">${bodyHtml}</div>
    </section>`;
}
// Asset groups wrap their tiles in the responsive .cat-grid.
export const sectionHtml = (cat: CatCtx, key: string, label: string, count: number, tilesHtml: string): string =>
  groupSection(cat, key, label, count, `<div class="cat-grid">${assetListHead(cat.catSort, cat.catSortRev)}${tilesHtml}</div>`);
export function tilesOps(cat: CatCtx) {
  return {
    setOverrides: bindOp(cat, setOverrides),
    selectableTiles: bindOp(cat, selectableTiles),
    catTileMenuHtml: bindOp(cat, catTileMenuHtml),
    catBulkMenuHtml: bindOp(cat, catBulkMenuHtml),
    onTileMenuAction: bindOp(cat, onTileMenuAction),
    persistCollapsed: bindOp(cat, persistCollapsed),
    syncSectionUrl: bindOp(cat, syncSectionUrl),
    computeBrandFonts: bindOp(cat, computeBrandFonts),
    reload: bindOp(cat, reload),
    catalogHasActiveOptions: bindOp(cat, catalogHasActiveOptions),
    syncCatalogViewOpts: bindOp(cat, syncCatalogViewOpts),
    catalogTopbarHtml: bindOp(cat, catalogTopbarHtml),
    groupSection: bindOp(cat, groupSection),
    sectionHtml: bindOp(cat, sectionHtml),
  };
}
