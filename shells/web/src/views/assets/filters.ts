import { assetListHead } from './layout.ts';
// SPDX-License-Identifier: MPL-2.0
/**
 * catalog: filtering and search, the uploads and assets sections, the swatch strip.
 *
 * Every function takes the shared `cat: CatCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `cat.<module>.<fn>`. Extracted verbatim
 * from mountCatalog() by scripts/split-closure.ts.
 */
import { escape as escapeText } from '../../utils.ts';
import { buildSearchHaystack, favItems as favItemsRule, matchesQuery as matchesQueryRule, matchesType as matchesTypeRule, sortAssets, visibleAssets as visibleAssetsRule } from '../assets-filter.ts';
import type { TypeFilter } from '../assets-filter.ts';
import { t, tRaw } from '../../i18n.ts';
import { LIB_GROUPS, categoryLabel, libCategory } from '../../lib/asset-category.ts';
import { assetBaseId } from '../../lib/asset-favourites.ts';
import { isModuleFormat } from '../../lib/mod-render.ts';
import { isTransparent } from '../../lib/swatches.ts';
import { fold } from '../../lib/search/match.ts';
import { hexToOklch, parseHex } from '../../../../../engine/src/brand-derive.ts';
import { rgbToCmyk } from '../../../../../engine/src/color.ts';
import { categoryGlyph } from '../../lib/category-icons.ts';
import { icon } from '../../lib/icons.ts';
import type { PaletteEntry } from '../../palette.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { ASSET_PAGE_SIZE, CAT_ICONS, CHEVRON, TYPE_FILTERS, emojiPackMeta, groundSwitchHtml, isThemable, showMoreHtml } from './shared.ts';
import { bindOp, type CatCtx } from './context.ts';
import { getSessionSource } from '../../lib/session-source.ts';
import { matchesAssetSource } from '../../lib/asset-source-tree.ts';
import { providerBrowserHtml, providerGroups } from '../assets-provider.ts';
import { actionButtonContent } from '../../components/action-button.ts';

/** Search and selection use every record; only the expensive tile DOM is batched. */
export function assetGridHtml(cat: CatCtx, group: string, items: AssetRef[]): string {
  const scope = encodeURIComponent(JSON.stringify([group, cat.query, cat.typeFilter, cat.sourceSelection, cat.catSort, cat.catSortRev]));
  const shown = Math.min(items.length, cat.assetPageSizes.get(scope) ?? ASSET_PAGE_SIZE);
  if (shown < items.length) cat.assetPageItems.set(scope, items);
  return `<div class="cat-grid">${assetListHead(cat.catSort, cat.catSortRev)}${items.slice(0, shown).map(cat.thumbs.assetTile).join('')}</div>${showMoreHtml(scope, shown, items.length)}`;
}


// The rules below live in ./assets-filter.ts - pure, DOM-free and unit-tested
// (assets-filter.test.ts). This view keeps the mutable state; the module owns
// the logic. These wrappers just bind the current state to it, so every call
// site in mountCatalog reads exactly as it did before the extraction.
export const visibleAssets = (cat: CatCtx): AssetRef[] => cat.projects?.active() ? cat.projects.visible() : visibleAssetsRule(cat.allAssets, cat.hiddenSet, assetBaseId).filter(a => matchesAssetSource(a, cat.sourceSelection));
export const matchesType = (cat: CatCtx, a: AssetRef): boolean => matchesTypeRule(a, cat.typeFilter);
// The active type filter matches no device asset, as when a delete empties its bucket.
export const typeBucketEmpty = (cat: CatCtx): boolean => cat.typeFilter !== 'all' && !cat.allAssets.some(a => matchesTypeRule(a, cat.typeFilter));
export const playableHere = (cat: CatCtx, a: AssetRef): boolean =>
  (cat.modulesPlayable !== false || !isModuleFormat(a.format))
  // A rondocode song renders in QuickJS inside a Worker; without both there is nothing to play.
  && (a.format !== 'rondo' || (typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'))
  // A saved station tune is composed and rendered with Web Audio.
  && (a.format !== 'lofi' || typeof OfflineAudioContext !== 'undefined');
// The search index, memoised across keystrokes and dropped whenever the asset
// set or the category overrides change (see setOverrides and the reload path).
// Built on FIRST SEARCH, never merely on render - indexing every asset for a
// user who never types in the box would be pure waste.
export function haystack(cat: CatCtx): ReadonlyMap<string, string> {
  if (!cat.searchHaystack) {
    const index = buildSearchHaystack(cat.allAssets, x => categoryLabel(libCategory(x, cat.overrides)));
    // An emoji set is looked for by the things a person knows about it: the family
    // and style ("openmoji black"), its display name, and the licence it carries
    // ("cc-by-sa"). None of those is the asset's name or a tag, so none of them
    // was findable. Folded the same way the rest of the row is.
    for (const a of cat.allAssets) {
      const pack = emojiPackMeta(a);
      if (!pack) continue;
      index.set(a.id, `${index.get(a.id) ?? ''} ${fold(`${pack.family} ${pack.style} ${pack.label} ${pack.license}`)}`);
    }
    cat.searchHaystack = index;
  }
  return cat.searchHaystack;
}
export const matchesQuery = (cat: CatCtx, a: AssetRef): boolean =>
  !cat.query || matchesQueryRule(a, cat.query, haystack(cat));
export const favItems = (cat: CatCtx): AssetRef[] => favItemsRule(visibleAssets(cat), cat.favSet, assetBaseId);
// Favourite SWATCHES ride the same favourites set under a `swatch:` prefix (a palette
// entry has no asset id; its stable key is its label). Prefixed keys never match an
// asset id, so every asset-only consumer of the set ignores them.
export const swatchFavKey = (_cat: CatCtx, label: string): string => `swatch:${label}`;
export const favSwatches = (cat: CatCtx): PaletteEntry[] => cat.palette.filter(c => cat.favSet.has(swatchFavKey(cat, c.label)));
export function catalogFilterHtml(cat: CatCtx): string {
  const { collapsed, viewEl } = cat;
  const hiddenItems = cat.allAssets.filter(a => cat.hiddenSet.has(assetBaseId(a.id)));
  const showTypes = cat.allAssets.length > 0 || Boolean(cat.remote?.browser.supported);
  const filterSeg = `<div class="cat-typefilter" role="group" aria-label="${escapeText(t('Filter by file type'))}"${showTypes ? '' : ' hidden'}>${TYPE_FILTERS.map(f => {
    const hasBucket = f.key === 'all' || cat.allAssets.some(a => matchesTypeRule(a, f.key as TypeFilter));
    return `<button type="button" class="cat-typefilter-opt${cat.typeFilter === f.key ? ' is-on' : ''}" data-typefilter="${f.key}"${f.sfx ? ` data-sfx="${f.sfx}"` : ''} aria-pressed="${cat.typeFilter === f.key}" aria-label="${escapeText(t(f.label))}" title="${escapeText(t(f.label))}"${hasBucket ? '' : ' hidden'}>${f.icon}<span class="cat-btn-label">${t(f.label)}</span></button>`;
  }).join('')}</div>`;
  const groups = viewEl ? [...viewEl.querySelectorAll<HTMLElement>('.catalog-body .cat-group')] : [];
  const anyExpanded = groups.length
    ? groups.some(g => !g.classList.contains('is-collapsed'))
    : cat.ALL_SECTION_KEYS.some(k => !collapsed.has(k));
  const collapseLabel = anyExpanded ? t('Collapse all') : t('Expand all');
  const showHiddenLabel = cat.showHidden ? t('Hide hidden') : t('Show hidden ({n})', { n: hiddenItems.length });
  const allSystemsLabel = t('All design systems');
  const sourcesLabel = t('Sources');
  const hasExternalSources = cat.sourceStatuses.length > 0 || Boolean(getSessionSource()) || cat.remote?.browser.supported === true || cat.sourceSelection !== 'all' || cat.sourcesOpen;
  const toggles = [
    groundSwitchHtml(),
    `<button type="button" class="cat-showhidden cat-allsystems${cat.allSystems ? ' is-on' : ''}" aria-pressed="${cat.allSystems}" aria-label="${escapeText(allSystemsLabel)}" title="${escapeText(allSystemsLabel)}"${cat.scope ? '' : ' hidden'}>${icon('layersStack', { size: 15 })}<span class="cat-btn-label">${allSystemsLabel}</span></button>`,
    `<button type="button" class="cat-showhidden cat-sources-btn${cat.sourcesOpen ? ' is-on' : ''}" data-browse-sources aria-expanded="${cat.sourcesOpen}" aria-label="${escapeText(sourcesLabel)}" title="${escapeText(sourcesLabel)}"${hasExternalSources ? '' : ' hidden'}>${icon('folder', { size: 15 })}<span class="cat-btn-label">${escapeText(sourcesLabel)}</span></button>`,
    `<button type="button" class="cat-showhidden cat-collapse-all" aria-label="${escapeText(collapseLabel)}" title="${escapeText(collapseLabel)}"${!cat.query && cat.allAssets.length > 0 ? '' : ' hidden'}>${anyExpanded ? CAT_ICONS.collapse : CAT_ICONS.expand}<span class="cat-btn-label">${collapseLabel}</span></button>`,
    `<button type="button" class="cat-showhidden${cat.showHidden ? ' is-on' : ''}" data-show-hidden aria-pressed="${cat.showHidden}" aria-label="${escapeText(showHiddenLabel)}" title="${escapeText(showHiddenLabel)}"${hiddenItems.length && !cat.query ? '' : ' hidden'}>${cat.showHidden ? CAT_ICONS.eyeOff : CAT_ICONS.eye}<span class="cat-btn-label">${showHiddenLabel}</span></button>`,
  ].join('');
  return `${filterSeg}<div class="cat-viewopts-toggles">${toggles}</div>`;
}

// The "Your uploads" section - a standard `.cat-group` that is ALWAYS rendered in the
// browse view (even with zero uploads): its body leads with one compact authoring toolbar,
// and the whole section accepts dropped files.
export function uploadsSectionHtml(cat: CatCtx, items: AssetRef[]): string {
  const { collapsed, host, selected } = cat;
  const key = 'your-uploads';
  const isCollapsed = collapsed.has(key) && !cat.query;
  const allSel = items.length > 0 && items.every(a => selected.has(a.id));
  const treatable = cat.photoTreatments.length > 0 && items.some(a => a.type === 'raster');
  const colourRow = treatable
    ? `<div class="cat-dl-section cat-group-colours"><span class="cat-dl-label">${t('Colour')}</span>${cat.thumbs.treatmentSwatchRow(cat.catPhotoTreatment)}</div>`
    : '';
  const dropzone = `<div data-dropzone-mount${items.length ? '' : ' data-empty'}></div>`;
  const trashLabel = cat.trashCount ? tRaw('Open Trash, {n} items', { n: cat.trashCount }) : t('Open Trash, empty');
  const actions = `<div class="cat-uploads-tts"><button type="button" class="btn btn--labelled" data-paste-text>${actionButtonContent(t('Paste text'), 'filePlus')}</button>${
    host.speech?.isAvailable() ? `<button type="button" class="btn btn--labelled" data-script-audio>${actionButtonContent(t('Script audio'), 'mic')}</button>` : ''
  }<button type="button" class="btn btn--labelled cat-uploads-trash" data-open-trash aria-label="${escapeText(trashLabel)}">${actionButtonContent(t('Trash'), 'trash')}${cat.trashCount ? ` <span class="cat-uploads-trash-count">${cat.trashCount}</span>` : ''}</button></div>`;
  const selectBar = items.length ? `<div class="cat-uploads-bar"><button type="button" class="cat-uploads-selectall" data-selectall aria-pressed="${allSel}">${allSel ? t('Deselect all') : t('Select all')}</button><span class="cat-storage-chip" data-storage-chip hidden></span></div>` : '';
  return `<section class="cat-group cat-group--uploads${isCollapsed ? ' is-collapsed' : ''}" data-group="${key}">
      <button type="button" class="cat-group-head" data-cat-toggle="${key}" aria-expanded="${!isCollapsed}">
        <span class="cat-group-chevron">${CHEVRON}</span>
        <span class="cat-group-icon">${categoryGlyph('uploads')}</span>
        <span class="cat-group-title">${t('Your uploads')}</span>
        ${items.length ? `<span class="cat-group-count">${items.length}</span>` : ''}
      </button>
      <div class="cat-group-body">
        <div class="cat-uploads-toolbar"><div class="cat-uploads-strip" role="group" aria-label="${escapeText(t('Your uploads'))}">${dropzone}${actions}</div>${selectBar}</div>
        ${colourRow}
        ${items.length ? assetGridHtml(cat, key, items) : ''}
      </div>
    </section>`;
}
export function assetsSectionHtml(cat: CatCtx): string {
  const hiddenItems = cat.allAssets.filter(a => cat.hiddenSet.has(assetBaseId(a.id)));
  if ((!cat.remote || cat.remote.browser.supported === false) && typeBucketEmpty(cat)) cat.typeFilter = 'all';
  const visible = visibleAssets(cat).filter(cat.filters.matchesQuery).filter(cat.filters.matchesType).filter(cat.filters.playableHere);

  if (cat.loadFailed && cat.allAssets.length === 0) {
    return `<div class="cat-empty" role="alert">
        <p>${t("Couldn't load the catalogue. Check your connection, then retry.")}</p>
        <button type="button" class="btn cat-retry" style="margin-top:1rem">${t('Retry')}</button>
      </div>`;
  }

  if (cat.allAssets.length === 0 && cat.remote?.browser.supported) return uploadsSectionHtml(cat, []);
  if (cat.allAssets.length === 0) {
    return `${uploadsSectionHtml(cat, [])}<p class="cat-empty" role="status">${t("No catalogue assets found. Once the catalogue syncs they'll appear here - or drop your own images in above.")}</p>`;
  }

  const showStrip = cat.favStripOn && cat.catLayout === 'grid' && !cat.query && (favItems(cat).length > 0 || favSwatches(cat).length > 0);
  const userItems = sortAssets(visible.filter(a => a.source === 'user'), cat.catSort, cat.catSortRev);
  const isPack = (a: AssetRef): boolean => a.source !== 'user' && !!emojiPackMeta(a);
  const packItems = sortAssets(visible.filter(isPack), cat.catSort, cat.catSortRev);
  const catalogItems = visible.filter(a => a.source !== 'user' && !isPack(a));

  const buckets = new Map<string, AssetRef[]>();
  for (const a of catalogItems.filter(a => !a.meta?.provider)) {
    const k = libCategory(a, cat.overrides);
    (buckets.get(k) ?? buckets.set(k, []).get(k)!).push(a);
  }

  const parts: string[] = [];
  const showUploads = userItems.length > 0 || !cat.query;
  if (showUploads) parts.push(uploadsSectionHtml(cat, userItems));
  const connectedGroups = providerGroups(catalogItems);
  for (const group of connectedGroups) {
    const items = sortAssets(group.items, cat.catSort, cat.catSortRev);
    parts.push(cat.tiles.groupSection(group.key, `${group.source} · ${group.label}`, items.length,
      () => assetGridHtml(cat, group.key, items)));
  }
  for (const g of LIB_GROUPS) {
    const items = buckets.get(g.key) && sortAssets(buckets.get(g.key)!, cat.catSort, cat.catSortRev);
    if (!items?.length) continue;
    const themableGroup = cat.iconThemes.length > 0 && items.some(isThemable);
    const treatableGroup = !themableGroup && cat.photoTreatments.length > 0 && items.some(a => a.type === 'raster');
    const colourRow = themableGroup
      ? `<div class="cat-dl-section cat-group-colours"><span class="cat-dl-label">${t('Colours')}</span><div class="cat-group-colours-row">${cat.thumbs.iconSwatchRow(cat.catIconTheme)}</div></div>`
      : treatableGroup
        ? `<div class="cat-dl-section cat-group-colours"><span class="cat-dl-label">${t('Colour')}</span>${cat.thumbs.treatmentSwatchRow(cat.catPhotoTreatment)}</div>`
        : '';
    parts.push(cat.tiles.groupSection(g.key, g.label, items.length, () => colourRow + assetGridHtml(cat, g.key, items)));
  }
  if (packItems.length) {
    parts.push(cat.tiles.groupSection('emoji-sets', categoryLabel('emoji-sets'), packItems.length, () => assetGridHtml(cat, 'emoji-sets', packItems)));
  }
  if (cat.showHidden && !cat.query && hiddenItems.length) {
    parts.push(cat.tiles.groupSection('hidden', 'Hidden', hiddenItems.length, () => assetGridHtml(cat, 'hidden', sortAssets(hiddenItems, cat.catSort, cat.catSortRev))));
  }

  if (!visible.length && (cat.query || cat.typeFilter !== 'all')) {
    const typeLabel = cat.typeFilter === 'all' ? '' : t((TYPE_FILTERS.find(f => f.key === cat.typeFilter)?.label ?? '')).toLowerCase();
    const msg = cat.query && typeLabel
      ? t('No {type} assets match “{query}”.', { type: typeLabel, query: cat.query })
      : cat.query
        ? t('No assets match “{query}”.', { query: cat.query })
        : t('No {type} assets to show.', { type: typeLabel });
    const clearBtn = cat.query ? ` <button type="button" class="projects-linkbtn" data-search-clear>${t('Clear search')}</button>` : '';
    parts.push(`<p class="cat-empty" role="status">${msg}${clearBtn}</p>`);
  }

  return `
      <section class="cat-assets">
        ${showStrip ? '<div class="cat-fav-strip"></div>' : ''}
        ${providerBrowserHtml(visibleAssets(cat), cat.query)}${parts.join('')}
      </section>`;
}
// Mount (or re-mount) the favourites strip into its placeholder using the shared
// featured-row component - same Gallery/Cover-Flow presentation as the Tools hero,
// but each tile links to the asset's share deep link (→ its details modal).
// A favourite swatch's tile art: pure fills only (no strokes), because the strip's
// icon-hero CSS restyles glyph strokes and must leave a colour chip untouched.
export function swatchStripArt(_cat: CatCtx, c: PaletteEntry): string {
  const trans = isTransparent(c.hex);
  const fill = trans ? 'hsl(var(--muted-foreground) / .25)' : c.hex;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="7" width="53" height="53" rx="14" fill="#00000033"/><rect x="5" y="5" width="53" height="53" rx="14" fill="${escapeText(fill)}"/></svg>`;
}
// The detail line under a favourite swatch: hex, RGB, ink (measured CMYK/spot when
// locked, generic RGB→CMYK otherwise) and OKLCH - the "what do I put in the deck /
// the CSS / the print job" readout, in one glance.
export function swatchStripBlurb(_cat: CatCtx, c: PaletteEntry): string {
  if (isTransparent(c.hex)) return '';
  const parts: string[] = [c.hex.toUpperCase()];
  const rgba = parseHex(c.hex);
  if (rgba) {
    parts.push(`RGB ${rgba[0]} ${rgba[1]} ${rgba[2]}`);
    const cmyk = Array.isArray(c.cmyk)
      ? c.cmyk
      : rgbToCmyk(rgba[0] / 255, rgba[1] / 255, rgba[2] / 255).map(v => Math.round(v * 100));
    parts.push(`CMYK ${cmyk.join(' ')}`);
  }
  const ok = hexToOklch(c.hex);
  if (ok) parts.push(`OKLCH ${ok.l.toFixed(2)} ${ok.c.toFixed(3)} ${Number.isFinite(ok.h) ? Math.round(ok.h) : 0}`);
  if (c.spot) parts.push(`Spot · ${c.spot.name}`);
  return parts.join(' · ');
}
export function filtersOps(cat: CatCtx) {
  return {
    visibleAssets: bindOp(cat, visibleAssets),
    matchesType: bindOp(cat, matchesType),
    typeBucketEmpty: bindOp(cat, typeBucketEmpty),
    playableHere: bindOp(cat, playableHere),
    haystack: bindOp(cat, haystack),
    matchesQuery: bindOp(cat, matchesQuery),
    favItems: bindOp(cat, favItems),
    swatchFavKey: bindOp(cat, swatchFavKey),
    favSwatches: bindOp(cat, favSwatches),
    catalogFilterHtml: bindOp(cat, catalogFilterHtml),
    uploadsSectionHtml: bindOp(cat, uploadsSectionHtml),
    assetsSectionHtml: bindOp(cat, assetsSectionHtml),
    swatchStripArt: bindOp(cat, swatchStripArt),
    swatchStripBlurb: bindOp(cat, swatchStripBlurb),
  };
}
