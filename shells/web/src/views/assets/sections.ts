// SPDX-License-Identifier: MPL-2.0
/**
 * catalog: swatch and font sections, body render, thumb grids, dropzone, details and URL sync.
 *
 * Every function takes the shared `cat: CatCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `cat.<module>.<fn>`. Extracted verbatim
 * from mountCatalog() by scripts/split-closure.ts.
 */
import { observeFontTiles } from '../../lib/font-tiles.ts';
import { replaceRouteUrl, updateRouteParams } from '../../lib/url-state.ts';
import { escape as escapeText } from '../../utils.ts';
import { t, tRaw } from '../../i18n.ts';
import { announce } from '../../a11y.ts';
import { fmtBytes } from '../../lib/format.ts';
import { mountFeaturedRow } from '../../components/featured-row.ts';
import type { FeaturedEntry } from '../../components/featured-row.ts';
import { autoplayLottieThumbs } from '../lottie-mount.ts';
import { armMotionPreviews } from '../../lib/preview-media.ts';
import { armViewEnter } from '../../view-enter.ts';
import { assetBaseId } from '../../lib/asset-favourites.ts';
import { mountUploadDropzone } from '../../lib/upload-dropzone.ts';
import { fitLabels } from '../../lib/fit-labels.ts';
import { mountActionToolbar } from '../../components/action-button.ts';
import { bulkBarHtml as buildBulkBar } from '../../lib/bulk-bar.ts';
import { mountAudioThumbs } from '../audio-thumbs.ts';
import type { PickerHost } from '../picker.ts';
import { mountTextThumbs } from '../../lib/text-thumbs.ts';
import { isTextKind } from '../../lib/text-kinds.ts';
import { mountPdfThumbs } from '../../lib/pdf-thumbs.ts';
import { mountSvgzThumbs } from '../../lib/svgz-thumbs.ts';
import { mountEmojiSpecimens } from '../../lib/emoji-specimen.ts';
import { groupPalette, paletteInDisplayOrder, splitPalette, type PaletteRamp } from '../../lib/swatches.ts';
import { prefersReducedMotion } from '../../lib/a11y-prefs.ts';
import { FONT_LICENSE, WEIGHT_RAMP } from '../../lib/typefaces.ts';
import { prepareAssetForVerify, setPendingVerify } from '../../lib/verify-handoff.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { ASSET_PAGE_SIZE, CAT_ICONS, DOWNLOAD_ICON, emojiPackMeta, emojiPackSource, groundFlipped, showMoreHtml } from './shared.ts';
import { bindOp, type CatCtx } from './context.ts';
import { isMobileUploadsFirst } from './send-to-dam.ts';
import { appPathname } from '../../lib/any-site.ts';
import { layoutAttr, densityAttr } from '../../components/browse-layout.ts';
import { cardSizeAttr } from '../../components/view-options.ts';

// Open on a favourite-swatch tile → reveal the Swatches reference panel below.
export function revealSwatches(cat: CatCtx): void {
  const { viewEl } = cat;
  const sec = viewEl.querySelector<HTMLElement>('.cat-group[data-group="swatches"]');
  if (!sec) return;
  if (sec.classList.contains('is-collapsed')) sec.querySelector<HTMLElement>('[data-cat-toggle]')?.click();
  sec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}
export function mountFavStrip(cat: CatCtx): void {
  const { host, viewEl } = cat;
  cat.featuredHandle?.destroy();
  cat.featuredHandle = null;
  const mount = viewEl.querySelector<HTMLElement>('.cat-fav-strip');
  if (!mount) return;
  const items = cat.filters.favItems();
  const swatchEntries: FeaturedEntry[] = cat.filters.favSwatches().map(c => ({
    id: cat.filters.swatchFavKey(c.label),
    name: c.label,
    icon: cat.filters.swatchStripArt(c),
    href: '#/a',
    featured: { blurb: cat.filters.swatchStripBlurb(c) },
  }));
  if (!items.length && !swatchEntries.length) return;
  const entries: FeaturedEntry[] = items.map(a => ({
    id: a.id,
    name: String(a.meta?.name ?? a.id),
    // A user-uploaded lottie's url is JSON, a video's is mp4/webm, an AUDIO asset's is
    // an .opus/.mp3/.xm, and a TEXT/data asset's bytes ARE the text - an <img> (what
    // the featured-row renders) breaks on all of them, so omit the preview rather than
    // ship a broken tile.
    preview: (a.meta?._placeholder || (a.type === 'lottie' && a.source === 'user') || a.type === 'video' || a.type === 'audio' || isTextKind(a.type) || a.type === 'data') ? undefined : a.url,
    // ...and fill the strip's `icon` slot so those tiles still carry art. Audio gets
    // the SAME waveform the grid draws; motion and text get their type glyphs (the
    // icon-hero treatment) - otherwise a starred one is a card with a name and
    // nothing above it (the fourth renderer to hit this).
    icon: a.type === 'audio' ? cat.details.audioCardArt(a)
      : (a.type === 'video' || a.type === 'lottie') ? CAT_ICONS.motion
      : (isTextKind(a.type) || a.type === 'data') ? CAT_ICONS.text
      : undefined,
    formats: a.format ? [a.format] : undefined,
    href: `#/a?asset=${encodeURIComponent(a.id)}`,   // → this view + the details modal
    featured: {},                                     // no tool variants: strip just shows the preview
  }));
  cat.featuredHandle = mountFeaturedRow(mount, [...entries, ...swatchEntries], host, {
    viewMode: cat.favView,
    collection: 'assets',
    favourites: cat.favSet,
    ariaLabel: t('Favourite assets'),
    // Open the asset's details modal in place. The tiles' hrefs point at this same view
    // (#/a?asset=…), so a route navigation would be swallowed by the router's same-route
    // dedupe (→ "Open does nothing"); opening the modal directly also preserves the grid's
    // scroll/expansion state and lets the same favourite be reopened repeatedly.
    // A swatch tile opens that swatch's details, the way an asset tile opens its own.
    onActivate: (id) => {
      if (id.startsWith('swatch:')) { if (!cat.swatches.openSwatchByLabel(id.slice('swatch:'.length))) revealSwatches(cat); return; }
      const ref = cat.assetById.get(id); if (ref) cat.details.openDetails(ref, cat.catIconTheme, cat.catPhotoTreatment);
    },
  });
}
// Reflect a favourites-MEMBERSHIP change (add/remove) in the strip without a full
// re-render. The featured-row handle has no incremental entry API, so re-mount just the
// strip (cheap next to rebuilding the whole grid) - creating or dropping its placeholder
// as the favourites set crosses empty↔non-empty, exactly like the .cat-favstrip-toggle
// handler. No-op while the strip is off or a search is active (it isn't shown then).
export function refreshFavStrip(cat: CatCtx): void {
  const { viewEl } = cat;
  if (!cat.favStripOn || cat.query) return;
  const assets = viewEl.querySelector<HTMLElement>('.cat-assets');
  if (!assets) return;
  let mount = viewEl.querySelector<HTMLElement>('.cat-fav-strip');
  if (cat.filters.favItems().length || cat.filters.favSwatches().length) {
    if (!mount) {
      mount = document.createElement('div'); mount.className = 'cat-fav-strip';
      assets.insertBefore(mount, assets.firstChild);
    }
    mountFavStrip(cat);
    void cat.details.warmFavAudioArt();
  } else {
    cat.featuredHandle?.destroy(); cat.featuredHandle = null; mount?.remove();
  }
}
// Flip every grid tile sharing this base id to the given favourite state, in place,
// matching what assetTile() would render. Favourited assets keep their category-bucket
// tile (the strip is a shortcut, not a bucket move), so this + refreshFavStrip() fully
// cover a fav toggle.
export function reflectFavInGrid(cat: CatCtx, base: string, on: boolean): void {
  const { viewEl } = cat;
  if (base.startsWith('swatch:')) {
    for (const tile of viewEl.querySelectorAll<HTMLElement>('.cat-swatch-tile')) {
      if (tile.dataset.favKey === base) tile.classList.toggle('is-fav', on);
    }
    return;
  }
  for (const tile of viewEl.querySelectorAll<HTMLElement>('.cat-tile')) {
    const id = tile.dataset.id ?? '';
    if (assetBaseId(id) !== base) continue;
    tile.classList.toggle('is-fav', on);
  }
}
export function swatchesSectionHtml(cat: CatCtx): string {
  const { SWATCH_DOWNLOADS } = cat;
  // The brand's own colours always show. The role colours (semantic slots, document
  // roles, app chrome, colourway leads and copies of brand colours) wait behind the
  // card below, because most exist for the interface and read as clutter in a library.
  const { core, roles } = splitPalette(cat.palette);
  const buildBody = (): string => {
    const { brand, spectrum, ramps } = groupPalette(core);
    // One card per colour (swatch-set.ts). A card's ref is its index in the palette's
    // display order, the list selection, downloads and paging all read. Looked up by
    // entry rather than counted as the grids are built, because the ramps below are
    // built before the brand grid that leads the panel.
    const order = new Map(paletteInDisplayOrder(cat.palette).map((c, i) => [c, i]));
    const grid = (list: typeof brand) => `<div class="cat-grid cat-swatch-grid">${list.map(c => cat.swatchSet.cardHtml(c, order.get(c) ?? -1)).join('')}</div>`;
    const block = ([name, cols]: PaletteRamp) => `<h3 class="cat-panel-subhead">${escapeText(name)}</h3>${grid(cols)}`;
    const roleBlocks = cat.showSwatches ? roles.map(([layer, cols]) => block([roleLayerName(layer), cols])).join('') : '';
    const downloads = `<div class="cat-font-downloads cat-swatch-downloads">${SWATCH_DOWNLOADS.map(d =>
        `<button type="button" class="cat-download" data-swatch-dl="${d.fmt}" data-sfx="whoosh">${DOWNLOAD_ICON}<span>${escapeText(t(d.label))}</span></button>`).join('')}</div>`;
    return `
      ${downloads}
      ${brand.length ? `<h3 class="cat-panel-subhead">${t('Brand')}</h3>${grid(brand)}` : ''}
      ${spectrum.length ? `<h3 class="cat-panel-subhead">${t('Spectrum')}</h3>${grid(spectrum)}` : ''}
      ${ramps.map(block).join('')}
      ${roleBlocks}${swatchRevealHtml(cat)}`;
  };
  const defer = Boolean(cat.collapsed?.has('swatches') && !cat.query);
  return cat.tiles.groupSection('swatches', 'Swatches', core.length, defer ? buildBody : buildBody(), 'cat-group--ref');
}
// A role layer's heading. The copies keep the bucket they were found in.
function roleLayerName(layer: string): string {
  switch (layer) {
    case 'semantic': return t('Semantic');
    case 'role': return t('Roles');
    case 'chrome': return t('App chrome');
    case 'colourway': return t('Colourway');
    case 'spectrum': return t('Spectrum');
    case 'brand': return t('Brand');
    default: return layer ? layer[0]!.toUpperCase() + layer.slice(1) : t('Colours');
  }
}
// The role colours wait behind a grey card at the foot of the section, like the
// gallery's "Show hidden tools" box. Shown, they sit above the card, so the same
// card hides them again. No card when the brand has none.
export function swatchRevealHtml(cat: CatCtx): string {
  const n = splitPalette(cat.palette).roles.reduce((sum, [, cols]) => sum + cols.length, 0);
  if (!n) return '';
  const label = cat.showSwatches ? t('Hide colour roles') : t('Show colour roles ({n})', { n });
  return `<button type="button" class="cat-swatch-reveal" data-swatch-reveal aria-pressed="${cat.showSwatches}"><span>${escapeText(label)}</span></button>`;
}
export function setShowSwatches(cat: CatCtx, on: boolean): void {
  cat.showSwatches = on;
  // A ticked role colour nobody can see would still drive the selection bar. The
  // brand's own colours lead the list, so their refs stay below the core count.
  if (!on && cat.swatchSelected.size) {
    const own = splitPalette(cat.palette).core.length;
    cat.swatchSet.setSelection([...cat.swatchSelected].filter(ref => Number(ref) < own));
  }
  updateRouteParams({ swatches: on ? '' : null });
  renderBody(cat);
}
export function fontsSectionHtml(cat: CatCtx): string {
  if (!cat.catFonts.length) return ''; // a brand with no declared/added fonts shows no section
  const buildBody = (): string => {
    const cards = cat.catFonts.map(f => `
      <article class="plat-font cat-font">
        <header class="plat-font-head">
          <span class="plat-font-name" style="font-family:${f.stack}">${escapeText(f.family)}</span>
          <span class="plat-font-role">${escapeText(f.role)}</span>
        </header>
        <div class="plat-font-specimen" style="font-family:${f.stack}">
          <div class="plat-font-aa">Aa</div>
          <p class="plat-font-pangram">The quick brown fox jumps over the lazy dog 0123456789</p>
          <div class="plat-font-weights">
            ${WEIGHT_RAMP.map(w => `<span style="font-weight:${w}">${w}</span>`).join('')}
          </div>
        </div>
        <dl class="plat-kv">
          <div><dt>${t('Type')}</dt><dd>${escapeText(f.typeLine)}</dd></div>
        </dl>
        ${f.downloads.length ? `<div class="cat-font-downloads">
          ${f.downloads.map(d => `<a class="cat-download" href="${d.href}" download>${DOWNLOAD_ICON}<span>${escapeText(d.label)}</span></a>`).join('')}
        </div>` : ''}
      </article>`).join('');
    // Show the licence line only when a bundled (downloadable) face is present.
    const anyBundled = cat.catFonts.some(f => f.downloads.length);
    return `
      <div class="plat-font-grid cat-font-grid">${cards}</div>
      ${anyBundled ? `<p class="cat-panel-foot">${tRaw('Bundled faces licensed under the {link}.', { link: `<a href="${FONT_LICENSE.href}" target="_blank" rel="noopener">${escapeText(FONT_LICENSE.label)}</a>` })}</p>` : ''}`;
  };
  const defer = Boolean(cat.collapsed?.has('fonts') && !cat.query);
  return cat.tiles.groupSection('fonts', 'Fonts', cat.catFonts.length, defer ? buildBody : buildBody());
}
// The scrollable content. Swatches + Fonts are reference material, not searchable
// assets - drop them while a search is active so the results grid stands alone.
export const bodyHtml = (cat: CatCtx): string => {
  cat.deferredBodies.clear();
  cat.assetPageItems.clear();
  return bodyMarkup(cat);
};
const bodyMarkup = (cat: CatCtx): string => {
  if (cat.projects?.active()) return cat.projects.html();
  const remoteHtml = cat.remote?.html() ?? '';
  const assetsHtml = cat.filters.assetsSectionHtml();
  const refsHtml = (cat.query || cat.typeFilter !== 'all' || !['all', 'catalog'].includes(cat.sourceSelection ?? 'all'))
    ? ''
    : swatchesSectionHtml(cat) + fontsSectionHtml(cat);
  return isMobileUploadsFirst(cat)
    ? `${assetsHtml}${remoteHtml}${refsHtml}`
    : `${remoteHtml}${assetsHtml}${refsHtml}`;
};
export const bulkBarHtml = (cat: CatCtx): string => { const { bulkBarCfg } = cat; return buildBulkBar(bulkBarCfg); };
export function render(cat: CatCtx): void {
  const { viewEl } = cat;
  cat.projects?.sync(); cat.remote?.sync(); cat.remote?.reconcile(); cat.projects?.reconcile();
  cat.bulk.pruneSelection();
  viewEl.innerHTML = `
      <div class="catalog"${cardSizeAttr(cat.cardSize)}${layoutAttr(cat.catLayout)}${densityAttr(cat.catDensity)}${groundFlipped() ? ' data-ground-flipped' : ''}>
        ${cat.tiles.catalogTopbarHtml()}
        <div class="filter-backdrop"${cat.viewOptsOpen ? '' : ' hidden'}></div>
        <h1 class="visually-hidden">${t('Assets')}</h1>
        <div class="catalog-workspace"><div class="asset-sources-column"><aside class="asset-sources" aria-label="${t('Sources')}"></aside></div><div class="catalog-body">${bodyHtml(cat)}</div></div>
        ${bulkBarHtml(cat)}
        ${cat.swatchSet.barHtml()}
      </div>`;
  cat.wiring.wire();
  cat.sources.wire();
  mountFavStrip(cat);
  cat.bulk.syncBulkBar();
  cat.wiring.reapplyTreatment();
  mountLottieThumbs(cat);
  mountAudioThumbGrid(cat);
  mountTextThumbGrid(cat);
  cat.remote?.mountThumbs?.();
  mountMotionThumbs(cat);
  mountPdfThumbGrid(cat);
  mountSvgzThumbGrid(cat);
  observeFontTiles(cat.viewEl, id => cat.assetById.get(id));
  autoShowMore(cat);
  mountEmojiSpecimenGrid(cat);
  mountDropzone(cat);
  fillStorageChip(cat);
  fitToolbar(cat);
  cat.tiles.syncCatalogViewOpts();
  cat.tileSelect?.syncRoving();
  cat.uploadToolbarDispose?.();
  const uploadActions = viewEl.querySelector<HTMLElement>('.cat-uploads-strip, .cat-uploads-tts');
  cat.uploadToolbarDispose = uploadActions ? mountActionToolbar(uploadActions) : undefined;
  if (cat.firstPaint) { armViewEnter(viewEl, '.cat-assets, .cat-group--ref'); cat.firstPaint = false; }
}
// Search re-render: rebuild ONLY the body so the fixed footer - and the search input's
// focus + caret - survive between keystrokes. The body's delegated click handler is
// bound to the persistent .catalog-body element, so it survives too.
// (Re)mount the on-screen-gated lottie autoplayer over the current grid. Called after every
// body (re)render; destroys the prior observer first so re-renders don't stack players.
export function mountLottieThumbs(cat: CatCtx): void {
  const { viewEl } = cat;
  cat.lottieThumbs?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.lottieThumbs = body ? autoplayLottieThumbs(body, { isCurrent: () => cat.mounted }) : null;
}
// (Re)mount the waveform upgrader over the current grid - the audio sibling of
// mountLottieThumbs, called from the same places. Only tiles the user scrolls to are
// decoded: SUSE ships 52 audio assets, and analysing all of them because a grid painted
// would be minutes of decoding nobody asked for.
export function mountAudioThumbGrid(cat: CatCtx): void {
  const { host, viewEl } = cat;
  cat.audioThumbs?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.audioThumbs = body
    ? mountAudioThumbs(body, host, (id) => cat.assetById.get(id), () => cat.mounted)
    : null;
}
// The text sibling: upgrade ¶ stubs to brand-inked, signal-focused excerpts
// (lib/text-thumbs.ts). Same lifecycle as the waveform upgrader, called from
// the same places; models cache module-side so re-renders repaint instantly.
// The playback gate every video thumbnail in the grid goes through (lib/preview-media.ts):
// hover/focus on a mouse, the most-centered tile on touch, nothing at all under reduced
// motion. Same lifecycle as the upgraders above - a re-render replaced the elements the
// previous observer was holding.
export function mountMotionThumbs(cat: CatCtx): void {
  const { viewEl } = cat;
  cat.motionThumbs?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.motionThumbs = body ? armMotionPreviews(body, { isCurrent: () => cat.mounted }) : null;
}
export function mountTextThumbGrid(cat: CatCtx): void {
  const { host, viewEl } = cat;
  cat.textThumbs?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.textThumbs = body
    ? mountTextThumbs(body, host, (id) => cat.assetById.get(id), () => cat.mounted)
    : null;
}
// The document sibling (plans/140 S6): upgrade a stored PDF's ▦ stub to a
// first-page vector preview (lib/pdf-thumbs.ts). Same lifecycle again; the
// PDF interpreter chunk loads only when a PDF tile scrolls on screen.
export function mountPdfThumbGrid(cat: CatCtx): void {
  const { viewEl } = cat;
  cat.pdfThumbs?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.pdfThumbs = body
    ? mountPdfThumbs(body, (id) => cat.assetById.get(id), () => cat.mounted)
    : null;
}
export function mountSvgzThumbGrid(cat: CatCtx): void {
  const { viewEl } = cat;
  cat.svgzThumbs?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.svgzThumbs = body
    ? mountSvgzThumbs(body, (id) => cat.assetById.get(id), () => cat.mounted)
    : null;
}
// The emoji sibling (plans/252): fill each set's tile with five glyphs drawn from
// that set's own artwork. Same lifecycle as the upgraders above. The five glyphs
// ride in the catalog entry (scripts/emoji-pack-specimens.ts), so a tile draws them
// without fetching anything; an entry with no bake falls back to loading the pack,
// which is why the on-screen gate is still here.
export function mountEmojiSpecimenGrid(cat: CatCtx): void {
  const { host, viewEl } = cat;
  cat.emojiSpecimens?.destroy();
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  cat.emojiSpecimens = body
    ? mountEmojiSpecimens(body, host, (id) => { const meta = emojiPackMeta(cat.assetById.get(id)); return meta ? emojiPackSource(meta) : null; }, () => cat.mounted)
    : null;
}
// Mount the shared upload dropzone into the uploads section's placeholder once per view,
// then put that same element back in place of the placeholder every later paint emits.
// A body re-render (a search keystroke, a shared-library page arriving, a finished
// upload) rebuilds the markup around the zone, but its file input has to stay the one
// a person is choosing files for: the native picker delivers its files to the input
// that opened the picker, and a replaced input has no listener left, so those files
// would be dropped without a word. Only the placeholder's attributes (data-empty) are
// copied over. Files ingest through the SAME storeUserUpload path as the asset picker
// (downscale/sanitise/credential-preserve/animated-sniff); onAdded reloads so the new
// tiles appear in "Your uploads".
export function mountDropzone(cat: CatCtx): void {
  const { host, viewEl } = cat;
  const placeholder = viewEl.querySelector<HTMLElement>('[data-dropzone-mount]');
  if (!placeholder) { disposeDropzone(cat); return; }   // no uploads section this paint (a total sync failure)
  let mount = cat.dropzoneMount;
  if (mount && cat.dropzoneDispose) {
    if (placeholder !== mount) {
      for (const name of mount.getAttributeNames()) if (!placeholder.hasAttribute(name)) mount.removeAttribute(name);
      for (const { name, value } of Array.from(placeholder.attributes)) mount.setAttribute(name, value);
      placeholder.replaceWith(mount);
    }
  } else {
    mount = cat.dropzoneMount = placeholder;
    cat.dropzoneDispose = mountUploadDropzone(mount, host as unknown as PickerHost, {
      compact: true,
      allowUrl: true,
      onAdded: async () => { if (!cat.mounted) return; await cat.tiles.reload(); if (cat.mounted) rerender(cat); },
    });
  }
  // The roomier "this IS the section" layout when there are no uploads yet.
  mount.querySelector('.updz')?.classList.toggle('updz--empty', mount.hasAttribute('data-empty'));
}
/** End the dropzone: the view is leaving, or this paint has no uploads section. An
 *  ingest still running finishes without asking anything more (lib/upload-dropzone.ts). */
export function disposeDropzone(cat: CatCtx): void {
  cat.dropzoneDispose?.();
  cat.dropzoneDispose = null;
  cat.dropzoneMount = null;
}
export function renderBody(cat: CatCtx): void {
  const { viewEl } = cat;
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  if (!body) { render(cat); return; }
  cat.projects?.sync(); cat.remote?.sync(); cat.remote?.reconcile(); cat.projects?.reconcile();
  cat.bulk.pruneSelection();
  body.innerHTML = bodyHtml(cat);
  mountFavStrip(cat);
  cat.bulk.syncBulkBar();
  cat.wiring.reapplyTreatment();
  mountLottieThumbs(cat);
  mountAudioThumbGrid(cat);
  mountTextThumbGrid(cat);
  cat.remote?.mountThumbs?.();
  mountMotionThumbs(cat);
  mountPdfThumbGrid(cat);
  mountSvgzThumbGrid(cat);
  mountEmojiSpecimenGrid(cat);
  mountDropzone(cat);
  fillStorageChip(cat);
  fitToolbar(cat);
  cat.tiles.syncCatalogViewOpts();
  cat.tileSelect?.syncRoving();
  cat.uploadToolbarDispose?.();
  const uploadActions = viewEl.querySelector<HTMLElement>('.cat-uploads-strip, .cat-uploads-tts');
  cat.uploadToolbarDispose = uploadActions ? mountActionToolbar(uploadActions) : undefined;
}
// Repaint the shared-library section alone when a shared load changed nothing else, so
// device tiles keep their elements and with them focus, hover and playing previews. The
// section always leads the body. False when this body has no place for the section; the
// caller then repaints the whole body.
/** Reorder existing Assets sections in the DOM when crossing the mobile breakpoint, preserving nodes and focus. */
export function syncMobileUploadsOrder(cat: CatCtx): void {
  const body = cat.viewEl.querySelector<HTMLElement>('.catalog-body');
  if (!body || cat.projects?.active()) return;
  const doc = body.ownerDocument;
  const active = doc.activeElement as HTMLElement | null;
  const prevFocus = active && typeof active.focus === 'function' && body.contains(active) ? active : null;
  const uploadsFirst = isMobileUploadsFirst(cat);
  const assetsEl = body.querySelector<HTMLElement>(':scope > .cat-assets, :scope > .cat-group--uploads');
  const sharedEl = body.querySelector<HTMLElement>(':scope > [data-shared-library]');
  if (assetsEl && sharedEl) {
    const sharedBeforeAssets = Boolean(sharedEl.compareDocumentPosition(assetsEl) & sharedEl.DOCUMENT_POSITION_FOLLOWING);
    if (uploadsFirst && sharedBeforeAssets) assetsEl.after(sharedEl);
    else if (!uploadsFirst && !sharedBeforeAssets) body.prepend(sharedEl);
  }
  if (assetsEl?.classList.contains('cat-assets')) {
    const uploadsEl = assetsEl.querySelector<HTMLElement>(':scope > .cat-group--uploads');
    const providerEl = assetsEl.querySelector<HTMLElement>(':scope > .cat-provider-browser');
    if (uploadsEl && providerEl) {
      const providerBeforeUploads = Boolean(providerEl.compareDocumentPosition(uploadsEl) & providerEl.DOCUMENT_POSITION_FOLLOWING);
      if (uploadsFirst && providerBeforeUploads) uploadsEl.after(providerEl);
      else if (!uploadsFirst && !providerBeforeUploads) uploadsEl.before(providerEl);
    }
  }
  if (prevFocus?.isConnected && doc.activeElement !== prevFocus) prevFocus.focus({ preventScroll: true });
}
export function renderShared(cat: CatCtx): boolean {
  const body = cat.viewEl.querySelector<HTMLElement>('.catalog-body');
  if (!body || cat.projects?.active()) return false;
  const html = cat.remote?.html() ?? '';
  const existing = body.querySelector(':scope > [data-shared-library]');
  if (html) {
    const assetsEl = !existing && isMobileUploadsFirst(cat)
      ? body.querySelector(':scope > .cat-assets, :scope > .cat-group--uploads')
      : null;
    const target = existing ?? assetsEl ?? body;
    const position: InsertPosition = existing || assetsEl ? 'afterend' : isMobileUploadsFirst(cat) ? 'beforeend' : 'afterbegin';
    target.insertAdjacentHTML(position, html);
  }
  existing?.remove();
  syncMobileUploadsOrder(cat);
  cat.bulk.pruneSelection();
  cat.bulk.syncBulkBar();
  afterTilesAdded(cat);
  return true;
}
// The sticky toolbar drops labels only when they do not fit (lib/fit-labels.ts):
// first the Collapse all / Show hidden labels, then the type-filter labels. Every
// one of those buttons carries its own aria-label and title, so assets.css may
// display:none the label. Without this a tablet pushed the last buttons past the
// right edge and the whole page scrolled sideways.
function fitToolbar(cat: CatCtx): void {
  const bar = cat.viewEl.querySelector<HTMLElement>('.cat-toolbar');
  if (bar) fitLabels(bar, ['is-tight', 'is-compact']);
}
// Device-storage chip in the uploads bar (plans/132 WP-K item 2) - the same
// navigator.storage.estimate() read the /profile meter uses, one quiet line.
// Async fill after paint; absent API (or a refusal) just leaves it hidden.
export function fillStorageChip(cat: CatCtx): void {
  const { viewEl } = cat;
  const chip = viewEl.querySelector<HTMLElement>('[data-storage-chip]');
  if (!chip || !navigator.storage?.estimate) return;
  void navigator.storage.estimate().then(({ usage = 0, quota = 0 }) => {
    if (!cat.mounted || !quota) return;
    chip.textContent = tRaw('{used} of {total} device storage used', { used: fmtBytes(usage), total: fmtBytes(quota) });
    chip.hidden = false;
  }).catch(() => { /* leave hidden */ });
}
// Re-render from state, preserving the document scroll position so an in-page action
// (star / hide / recategorise) doesn't jump the page to the top.
export function rerender(cat: CatCtx): void {
  if (!cat.mounted || cat.preview) return;
  const y = window.scrollY;
  render(cat);
  window.scrollTo(0, y);
}
export function closeDetails(cat: CatCtx): void {
  // Paging replaces an open dialog in the same tick; skip the exit fade so the
  // old cleanup runs synchronously and the backdrop does not blink out.
  cat.detailsModal?.close(undefined, cat.detailsOpening ? { immediate: true } : undefined);
}
/** Keep the address bar as shareable as the Share button: the open asset
 *  rides `?asset=` (the share link's exact shape) so copy/pasting the URL
 *  bar reopens the same view. replaceState, deliberately: paging must not
 *  stack history entries, and the hash router only reacts to hashchange,
 *  which replaceState never fires. Other catalog params are preserved. */
export function syncAssetUrl(cat: CatCtx, id: string | null): void {
  if (cat.preview) {
    const ref = id ? cat.assetById.get(id) : null;
    const link = ref ? cat.preview.link?.(ref) : null;
    if (link) replaceRouteUrl(`${location.pathname}${link}`);
    return;
  }
  const [path = '', query = ''] = location.hash.split('?');
  if (path !== '#/a' && path !== '#/assets') return; // only rewrite this view's own URL
  const params = new URLSearchParams(query);
  params.delete('swatch');
  if (id) params.set('asset', id);
  else params.delete('asset');
  const q = params.toString();
  replaceRouteUrl(`${location.pathname}${path}${q ? `?${q}` : ''}`);
}
// Open the Verify checker (#/verify) on this asset and auto-run the on-device C2PA
// check - the authoritative source for the AI provenance the badge summarises. The
// stored copy is the source of truth: if it still carries a Content Credential (catalog
// assets, verbatim uploads) we check it verbatim; if ingest re-encoded it and dropped
// the in-file manifest, we re-attach the captured credential store so the provenance
// still surfaces (flagged, since a re-encode makes the binding read as modified).
export async function checkCredentials(cat: CatCtx, ref: AssetRef): Promise<void> {
  const { host } = cat;
  try {
    // Shared preparation (lib/verify-handoff.ts): fetch, TTS heal, captured-
    // credential re-attach - the same pipeline the #/verify?asset= deep link
    // runs cold, so this warm hop and a shared link reach the same verdict.
    const sourceRef = ref.source === 'remote' && ref.original ? { ...ref, url: ref.original.url, format: ref.original.format } : ref;
    const prep = await prepareAssetForVerify(host, sourceRef);
    if (!prep) {
      announce(t('Could not open the credential checker for this asset.'));
      return;
    }
    if (prep.healed) {
      // The record now serves a fresh object URL - swap the grid's ref so a
      // later open or download reads the stamped bytes, not the stale URL.
      try {
        const fresh = await host.assets.get(ref.id);
        if (fresh) cat.assetById.set(ref.id, fresh);
      } catch { /* next reload catches up */ }
    }
    setPendingVerify({ files: prep.files, note: prep.note });
    // The address is shareable (plan 171): a cold #/verify?asset=<id> load
    // re-runs the same preparation; the in-memory handoff covers this hop.
    location.hash = `#/verify?asset=${encodeURIComponent(ref.id)}`;
  } catch {
    announce(t('Could not open the credential checker for this asset.'));
  }
}
// Opportunistic sibling of the heal in checkCredentials: when the details
// dialog opens on a user TTS clip, sniff its stored bytes for the RIFF C2PA
// chunk and re-stamp a pre-embed clip in the background, so the Check button
// (and any share or download) already reads credentialed bytes. Cheap on the
// miss: the meta.tts gate below filters everything else before any fetch.
export async function maybeHealTtsClip(cat: CatCtx, ref: AssetRef): Promise<void> {
  const { host } = cat;
  try {
    const { shouldHealTts, healTtsProvenance } = await import('../../lib/tts-provenance.ts');
    const bytes = new Uint8Array(await (await fetch(ref.url)).arrayBuffer());
    if (!shouldHealTts(ref, bytes)) return;
    if (!(await healTtsProvenance(host, ref, bytes))) return;
    const fresh = await host.assets.get(ref.id);
    if (fresh) cat.assetById.set(ref.id, fresh);
  } catch { /* best-effort - checkCredentials heals on click too */ }
}
// The canonical shareable link that reopens this modal from the catalog view.
export const assetLink = (cat: CatCtx, ref: AssetRef): string =>
  ref.meta?.projectFileId ? `${location.origin}${appPathname()}#/p?team=${encodeURIComponent(String(ref.meta.projectId))}&asset=${encodeURIComponent(String(ref.meta.projectFileId))}` :
  `${location.origin}${appPathname()}${cat.preview?.link?.(ref) ?? `#/a?asset=${encodeURIComponent(ref.id)}`}`;
// The previous/next asset for the details modal's lightbox paging - in on-screen grid
// order, skipping tiles inside a collapsed group so paging matches what's visible.
export function navRefs(cat: CatCtx, ref: AssetRef): { prev: AssetRef | null; next: AssetRef | null } {
  if (cat.preview) {
    const refs = cat.preview.refs ?? [cat.preview.ref];
    const i = refs.findIndex(asset => asset.id === ref.id);
    const at = (index: number) => {
      const asset = refs[index];
      return asset ? cat.assetById.get(asset.id) ?? asset : null;
    };
    return { prev: i > 0 ? at(i - 1) : null, next: i >= 0 ? at(i + 1) : null };
  }
  const { viewEl } = cat;
  const ids = [...viewEl.querySelectorAll<HTMLElement>('[data-open]')]
    .filter(el => !el.closest('.cat-group.is-collapsed'))
    .map(el => el.dataset.open!)
    .filter(Boolean);
  const i = ids.indexOf(ref.id);
  const at = (k: number): AssetRef | null => {
    const id = k >= 0 && k < ids.length ? ids[k] : undefined;
    return id ? cat.assetById.get(id) ?? null : null;
  };
  return { prev: i > 0 ? at(i - 1) : null, next: i >= 0 ? at(i + 1) : null };
}
// Build a folded group's tiles the first time it opens (see groupSection); true when it
// built any. The caller re-arms the thumbnail upgraders once for however many it opened.
export function expandDeferred(cat: CatCtx, section: Element): boolean {
  const key = (section as HTMLElement).dataset?.group;
  const holder = section.querySelector<HTMLElement>(':scope > .cat-group-body > [data-cat-deferred]');
  const build = key ? cat.deferredBodies.get(key) : undefined;
  if (!holder || !build || !key) return false;
  cat.deferredBodies.delete(key);
  holder.insertAdjacentHTML('beforebegin', build());
  holder.remove();
  return true;
}
// Tiles were added in place (an opened group, an appended page): give them the same
// colours, players and upgraders a full paint gives every tile.
export function afterTilesAdded(cat: CatCtx): void {
  cat.wiring.reapplyTreatment();
  mountLottieThumbs(cat);
  mountAudioThumbGrid(cat);
  mountTextThumbGrid(cat);
  cat.remote?.mountThumbs?.();
  mountMotionThumbs(cat);
  mountPdfThumbGrid(cat);
  mountSvgzThumbGrid(cat);
  mountEmojiSpecimenGrid(cat);
  cat.tileSelect?.syncRoving();
}
// Show more: append the next page to that grid in place. Nothing already drawn is
// rebuilt, so scroll, focus, selection and playing previews all stay as they were.
export function appendPage(cat: CatCtx, button: HTMLElement): HTMLElement | null {
  const scope = button.dataset.catMore ?? '', shown = Number(button.dataset.shown) || 0;
  const items = cat.assetPageItems.get(scope);
  const grid = button.previousElementSibling;
  if (!items || !grid?.classList.contains('cat-grid')) return null;
  const next = items.slice(shown, shown + ASSET_PAGE_SIZE);
  const total = shown + next.length;
  cat.assetPageSizes.set(scope, total);
  grid.insertAdjacentHTML('beforeend', next.map(cat.thumbs.assetTile).join(''));
  button.insertAdjacentHTML('afterend', showMoreHtml(scope, total, items.length));
  button.remove();
  afterTilesAdded(cat);
  return grid.querySelectorAll<HTMLElement>('.cat-tile-open')[shown] ?? null;
}
let moreObserver: IntersectionObserver | null = null;
/**
 * The last section loads its next page as it scrolls near, so a photo library reads as
 * one grid. A section with others below keeps its button, or they could not be reached.
 */
function autoShowMore(cat: CatCtx): void {
  moreObserver?.disconnect();
  const body = cat.viewEl.querySelector('.catalog-body');
  const button = [...body?.querySelectorAll<HTMLElement>('.cat-group:last-of-type [data-cat-more]') ?? []].at(-1);
  if (!button || typeof IntersectionObserver !== 'function') return;
  moreObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    moreObserver?.disconnect();
    if (cat.mounted && button.isConnected) appendPage(cat, button);
  }, { rootMargin: '900px' });
  moreObserver.observe(button);
}
export function sectionsOps(cat: CatCtx) {
  return {
    expandDeferred: bindOp(cat, expandDeferred),
    afterTilesAdded: bindOp(cat, afterTilesAdded),
    appendPage: bindOp(cat, appendPage),
    revealSwatches: bindOp(cat, revealSwatches),
    mountFavStrip: bindOp(cat, mountFavStrip),
    refreshFavStrip: bindOp(cat, refreshFavStrip),
    reflectFavInGrid: bindOp(cat, reflectFavInGrid),
    swatchesSectionHtml: bindOp(cat, swatchesSectionHtml),
    swatchRevealHtml: bindOp(cat, swatchRevealHtml),
    setShowSwatches: bindOp(cat, setShowSwatches),
    fontsSectionHtml: bindOp(cat, fontsSectionHtml),
    bodyHtml: bindOp(cat, bodyHtml),
    bulkBarHtml: bindOp(cat, bulkBarHtml),
    render: bindOp(cat, render),
    mountLottieThumbs: bindOp(cat, mountLottieThumbs),
    mountAudioThumbGrid: bindOp(cat, mountAudioThumbGrid),
    mountMotionThumbs: bindOp(cat, mountMotionThumbs),
    mountTextThumbGrid: bindOp(cat, mountTextThumbGrid),
    mountPdfThumbGrid: bindOp(cat, mountPdfThumbGrid),
    mountSvgzThumbGrid: bindOp(cat, mountSvgzThumbGrid),
    mountEmojiSpecimenGrid: bindOp(cat, mountEmojiSpecimenGrid),
    mountDropzone: bindOp(cat, mountDropzone),
    disposeDropzone: bindOp(cat, disposeDropzone),
    renderBody: bindOp(cat, renderBody),
    renderShared: bindOp(cat, renderShared),
    syncMobileUploadsOrder: bindOp(cat, syncMobileUploadsOrder),
    fillStorageChip: bindOp(cat, fillStorageChip),
    rerender: bindOp(cat, rerender),
    closeDetails: bindOp(cat, closeDetails),
    syncAssetUrl: bindOp(cat, syncAssetUrl),
    checkCredentials: bindOp(cat, checkCredentials),
    maybeHealTtsClip: bindOp(cat, maybeHealTtsClip),
    assetLink: bindOp(cat, assetLink),
    navRefs: bindOp(cat, navRefs),
  };
}
