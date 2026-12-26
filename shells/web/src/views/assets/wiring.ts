// SPDX-License-Identifier: MPL-2.0
/**
 * catalog: treatment re-theming and the event wiring.
 *
 * Every function takes the shared `cat: CatCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `cat.<module>.<fn>`. Extracted verbatim
 * from mountCatalog() by scripts/split-closure.ts.
 */
import { startAssetCardDrag } from '../../lib/card-drag-motion.ts';
import { launchAssetCard } from '../../lib/card-launch.ts';
import { updateRouteParams } from '../../lib/url-state.ts';
import { withCatalogFacet, type CatalogFacet, type CatSort, type TypeFilter } from '../assets-filter.ts';
import { t, tRaw } from '../../i18n.ts';
import { announce } from '../../a11y.ts';
import type { FeaturedViewMode } from '../../components/featured-row.ts';
import { mountViewTopbar } from '../../components/view-topbar.ts';
import { toggleTileAudition } from '../../lib/audio-tile-audition.ts';
import { clearSearchBar, setSearchBarQuery } from '../../components/search-bar.ts';
import { applyLayout, applyDensity, parseLayout, writeLayout, writeDensity, syncLayoutControls } from '../../components/browse-layout.ts';
import { applyCardSize, syncSortDir, wireCardSize, writeFavStripOn } from '../../components/view-options.ts';
import { wireDisclosure } from '../../components/body-popover.ts';
import { playSfx } from '../../lib/sfx.ts';
import type { PickerHost } from '../picker.ts';
import { exportSwatches, paletteEntriesToSwatches } from '../../lib/swatch-export.ts';
import type { SwatchExportFormat } from '../../lib/swatch-export.ts';
import { staggerReveal } from '../../lib/reveal.ts';
import { restyleIconTheme, treatmentFilterSvg } from '@lolly/engine';
import { CAT_ICONS, applyAssetGround, iconThemeById, iconThemeForGround, isThemable, readAssetGround, setCatToggle, svgTextToDataUrl, writeAssetGround } from './shared.ts';
import { isHeicRef } from '../../lib/heic-preview.ts';
import { ensureUploadThumb } from '../../lib/upload-thumbs.ts';
import { bindOp, type CatCtx } from './context.ts';
import { findFacetOption, withProviderFacet } from '../assets-provider.ts';

// ── wiring ───────────────────────────────────────────────────────────────────
// Recolour every themable icon in a category group in place (the category "Colours"
// switcher). A null theme restores the base URL; base SVGs are cached (iconSvgCache) so
// flipping between colours never re-fetches. Best-effort per tile - a failure leaves it.
export async function retheemeGroup(cat: CatCtx, group: HTMLElement, themeId: string | null): Promise<void> {
  const { iconSvgCache } = cat;
  const th = iconThemeById(cat, themeId) ?? null;
  group.dataset.iconTheme = themeId ?? '';
  // Recolour every icon in the group concurrently. The old serial `for…await`
  // did up to ~111 network round-trips one after another on the first colour
  // pick (before iconSvgCache warms), stalling the whole group visibly.
  await Promise.all([...group.querySelectorAll<HTMLElement>('.cat-tile')].map(async tile => {
    const id = tile.dataset.id;
    const ref = id ? cat.assetById.get(id) : null;
    const img = tile.querySelector<HTMLImageElement>('.cat-thumb');
    if (!ref || !img || !isThemable(ref)) return;
    if (!th) { img.src = ref.url; return; }   // back to base
    try {
      let base = iconSvgCache.get(id!);
      if (!base) { base = await (await fetch(ref.url)).text(); iconSvgCache.set(id!, base); }
      if (group.dataset.iconTheme !== themeId) return;
      img.src = svgTextToDataUrl(restyleIconTheme(base, th) || base);
    } catch { /* leave this tile on its current art */ }
  }));
}
// Put the grid, an open details sheet and every Dark ground switch on the current ground:
// after the switch is pressed, and when the app's theme changes under the view.
export function syncAssetGround(cat: CatCtx): void {
  const { viewEl } = cat;
  applyAssetGround(viewEl.querySelector('.catalog'));
  applyAssetGround(cat.detailsDialog);
  const dark = readAssetGround() === 'dark';
  const switches = [...viewEl.querySelectorAll<HTMLElement>('.cat-ground'), ...(cat.detailsDialog?.querySelectorAll<HTMLElement>('.cat-ground') ?? [])];
  for (const btn of switches) {
    btn.classList.toggle('is-on', dark);
    btn.setAttribute('aria-pressed', String(dark));
  }
  void syncIconPairs(cat);
}
// The icon colours follow the ground (views/assets/shared.ts iconThemeForGround). After
// the ground changes, every swatch in the view and in an open details sheet takes its
// colourway's pairing for the new ground, and each group that has a pair chosen is drawn
// in that colourway's pairing for the new ground. All in place, so scroll is kept.
export async function syncIconPairs(cat: CatCtx): Promise<void> {
  const { host, viewEl } = cat;
  const ground = readAssetGround();
  if (cat.iconThemeGround === ground || !cat.iconThemes.length || typeof host.assets._iconThemes !== 'function') return;
  const themes = await host.assets._iconThemes(undefined, ground).catch(() => null);
  // A second press while the read was out: the later call has the ground now.
  if (!themes?.length || !cat.mounted || readAssetGround() !== ground || cat.iconThemeGround === ground) return;
  cat.iconThemes = themes;
  cat.iconThemeGround = ground;
  cat.catIconTheme = iconThemeForGround(cat.catIconTheme, ground);
  for (const root of [viewEl, cat.detailsDialog]) {
    for (const btn of root?.querySelectorAll<HTMLElement>('.cat-dl-theme:not(.cat-dl-treat)') ?? []) {
      const th = iconThemeById(cat, btn.dataset.theme);
      if (!th) continue;
      btn.dataset.theme = th.id;
      const [base, accent] = btn.querySelectorAll<HTMLElement>('.cat-dl-duo i');
      if (base) base.style.background = th.c2;
      if (accent) accent.style.background = th.c1;
    }
  }
  for (const group of viewEl.querySelectorAll<HTMLElement>('.cat-group')) {
    const chosen = iconThemeForGround(group.dataset.iconTheme, ground);
    if (chosen) void retheemeGroup(cat, group, chosen);
  }
}
// Inject the treatment <filter> defs once (a hidden 0×0 SVG in the view root) so the
// grid can preview a wash with a live CSS `filter: url(#…)` - no re-encode, and
// pixel-identical to the baked result (treatmentFilterSvg uses sRGB interpolation).
// Re-injected after a full render() (which wipes viewEl); a no-op otherwise.
export function ensureTreatmentDefs(cat: CatCtx): void {
  const { TREATMENT_FILTER_PREFIX, viewEl } = cat;
  if (!cat.photoTreatments.length || viewEl.querySelector('#lolly-pt-defs')) return;
  const defs = cat.photoTreatments.map(t => treatmentFilterSvg(t, `${TREATMENT_FILTER_PREFIX}${t.id}`)).join('');
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.id = 'lolly-pt-defs';
  holder.setAttribute('width', '0'); holder.setAttribute('height', '0'); holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  holder.innerHTML = `<defs>${defs}</defs>`;
  viewEl.appendChild(holder);
}
// The bitmap sibling of retheemeGroup: wash every raster tile in the group with the
// chosen treatment via the live CSS filter (or clear it when null). Cheaper than the
// icon path - no fetch/re-serialise; raster just points at the injected <filter> def.
export function retreatGroup(cat: CatCtx, group: HTMLElement, treatmentId: string | null): void {
  const { TREATMENT_FILTER_PREFIX } = cat;
  const def = treatmentId ? cat.photoTreatments.find(t => t.id === treatmentId) : null;
  for (const tile of group.querySelectorAll<HTMLElement>('.cat-tile')) {
    const ref = tile.dataset.id ? cat.assetById.get(tile.dataset.id) : null;
    const img = tile.querySelector<HTMLElement>('.cat-thumb');
    if (ref?.type !== 'raster' || !(img instanceof HTMLImageElement)) continue;
    img.style.filter = def ? `url(#${TREATMENT_FILTER_PREFIX}${def.id})` : '';
  }
}
// Restore each group's active colours on the fresh tiles after the grid rebuilds.
export function reapplyTreatment(cat: CatCtx): void {
  const { viewEl } = cat;
  ensureTreatmentDefs(cat);
  viewEl.querySelectorAll<HTMLElement>('.cat-group').forEach(group => {
    const themeId = group.querySelector<HTMLElement>('.cat-dl-theme:not(.cat-dl-treat)[aria-pressed="true"]')?.dataset.theme;
    if (themeId) void retheemeGroup(cat, group, themeId);
    const treatmentId = group.querySelector<HTMLElement>('.cat-dl-treat[aria-pressed="true"]')?.dataset.treatment;
    retreatGroup(cat, group, treatmentId || null);
  });
}
export function wire(cat: CatCtx): void {
  const { collapsed, host, viewEl } = cat;
  const body = viewEl.querySelector<HTMLElement>('.catalog-body');
  if (!body) return;

  body.addEventListener('change', e => {
    // A long filter list's search field (assets-provider.ts): typed text picks a value.
    const find = (e.target as HTMLElement).closest<HTMLInputElement>('[data-provider-find]');
    if (find) {
      const facet = find.dataset.providerFind as CatalogFacet, option = findFacetOption(cat.allAssets, facet, find.value);
      if (option) setSearchBarQuery(withProviderFacet(cat.allAssets, cat.query, facet, option.name));
      return;
    }
    const select = (e.target as HTMLElement).closest<HTMLSelectElement>('[data-provider-facet]');
    if (!select) return;
    setSearchBarQuery(withProviderFacet(cat.allAssets, cat.query, select.dataset.providerFacet as CatalogFacet, select.value));
    const facet = select.dataset.providerFacet;
    requestAnimationFrame(() => body.querySelector<HTMLSelectElement>(`[data-provider-facet="${facet}"]`)?.focus());
  });

  body.addEventListener('click', async (e) => {
  const { tileSelect } = cat;
    const target = e.target as HTMLElement;
    const more = target.closest<HTMLElement>('[data-cat-more]');
    if (more) {
      // Appended in place (sections.appendPage): the tiles already drawn stay put.
      cat.sections.appendPage(more)?.focus({ preventScroll: true });
      return;
    }
    const tag = target.closest<HTMLElement>('[data-provider-tag]');
    if (tag) { setSearchBarQuery(withProviderFacet(cat.allAssets, cat.query, 'tag', tag.getAttribute('aria-pressed') === 'true' ? '' : tag.dataset.providerTag!)); return; }
    if (target.closest('[data-provider-clear]')) {
      let query = cat.query;
      for (const facet of ['source', 'category', 'collection', 'tag'] as const) query = withCatalogFacet(query, facet, '');
      setSearchBarQuery(query);
      return;
    }

    // "Clear search" link in the no-results copy (the shell bar owns its own ✕;
    // its onQuery('') notification ends up in the claim below and re-renders).
    const clr = target.closest<HTMLElement>('[data-search-clear]');
    if (clr) { e.preventDefault(); clearSearchBar({ focus: true }); return; }

    // Swatches-section palette download - exports the palette exactly as shown.
    const sdl = target.closest<HTMLElement>('[data-swatch-dl]');
    if (sdl) {
      try {
        const { blob, filename } = exportSwatches(paletteEntriesToSwatches(cat.palette), sdl.dataset.swatchDl as SwatchExportFormat);
        await host.export.download(blob, filename);
        announce(tRaw('Palette downloaded as {filename}', { filename }));
      } catch { announce(t('Couldn’t export the palette.')); }
      return;
    }

    // Retry the catalogue load after a total sync failure (the failed state's control).
    const retry = target.closest<HTMLButtonElement>('.cat-retry');
    if (retry) {
      retry.disabled = true; retry.textContent = t('Retrying…');
      await cat.tiles.reload();
      if (cat.mounted) cat.sections.render();
      return;
    }

    // A swatch card's selection dot: its own selection (swatch-set.ts).
    const swatchDot = target.closest<HTMLElement>('[data-swatch-select]');
    if (swatchDot) { cat.swatchSet.onDot(swatchDot.dataset.swatchSelect!, e.shiftKey); return; }

    // Selection dot. Shift-click extends from the anchor instead of toggling - see
    // lib/tile-select.ts (the same gesture Projects uses).
    const check = target.closest<HTMLElement>('[data-select]');
    if (check) {
      const id = check.dataset.select!;
      tileSelect.onDotClick(id, e.shiftKey, () => cat.bulk.toggleSelect(id));
      return;
    }

    const menuBtn = target.closest<HTMLElement>('[data-tile-menu]');
    if (menuBtn) {
      const id = menuBtn.dataset.tileMenu!;
      const tile = menuBtn.closest<HTMLElement>('.cat-tile');
      const r = menuBtn.getBoundingClientRect();
      if (cat.selected.size > 1 && cat.selected.has(id)) cat.tileMenu.openBulkAt(r.right, r.bottom);
      else cat.tileMenu.openAt(r.right, r.bottom, { ref: id, tile }, menuBtn);
      return;
    }

    const sortBtn = target.closest<HTMLElement>('[data-catsort]');
    if (sortBtn) {
      const key = sortBtn.dataset.catsort as CatSort;
      if (!cat.CAT_SORTS.includes(key)) return;
      if (cat.catSort === key) cat.catSortRev = !cat.catSortRev;
      else { cat.catSort = key; cat.catSortRev = false; }
      updateRouteParams({ sort: cat.catSort, rev: cat.catSortRev ? '1' : '0' });
      try {
        localStorage.setItem(cat.SORT_PREF_KEY, cat.catSort);
        localStorage.setItem(`${cat.SORT_PREF_KEY}-rev`, cat.catSortRev ? '1' : '0');
      } catch { /* storage off */ }
      cat.sections.rerender();
      return;
    }

    const selectAll = target.closest<HTMLElement>('[data-selectall]');
    if (selectAll) { cat.bulk.selectAllUploads(); return; }

    // "Script audio" (uploads section): the lazy TTS dialog; a saved clip ends up in
    // "Your uploads", so reload + repaint exactly like a dropzone ingest.
    const scriptAudioBtn = target.closest<HTMLElement>('[data-script-audio]');
    if (scriptAudioBtn) {
      const { openScriptAudioDialog } = await import('../script-audio.ts');
      const ref = await openScriptAudioDialog(host as unknown as PickerHost);
      if (ref && cat.mounted) { await cat.tiles.reload(); if (cat.mounted) cat.sections.rerender(); }
      return;
    }

    // "Trash" (uploads section, plan 277 P3): the shared Trash dialog. A restore
    // brings the upload back into the grid, so reload + repaint on every change.
    if (target.closest('[data-open-trash]')) {
      const [{ createTrash }, { openTrashDialog }] = await Promise.all([import('../../lib/trash.ts'), import('../../components/trash-dialog.ts')]);
      await openTrashDialog({
        trash: createTrash(host),
        onChange: async () => { if (cat.mounted) { await cat.tiles.reload(); if (cat.mounted) cat.sections.rerender(); } },
        returnFocus: () => cat.viewEl.querySelector<HTMLElement>('[data-open-trash]'),
      });
      return;
    }

    // "Paste text" (uploads section): the lazy paste dialog; the saved text
    // asset ends up in "Your uploads", so reload + repaint like a dropzone ingest.
    const pasteTextBtn = target.closest<HTMLElement>('[data-paste-text]');
    if (pasteTextBtn) {
      const { openPasteTextDialog } = await import('../paste-text.ts');
      const ref = await openPasteTextDialog(host as unknown as PickerHost);
      if (ref && cat.mounted) { await cat.tiles.reload(); if (cat.mounted) cat.sections.rerender(); }
      return;
    }

    // Category "Colour" treatment swatch - wash this group's raster photos in place
    // (checked before the icon branch: treatment buttons also carry .cat-dl-theme).
    const treatSw = target.closest<HTMLElement>('.cat-dl-treat');
    const treatGroup = treatSw?.closest<HTMLElement>('.cat-group');
    if (treatSw && treatGroup) {
      cat.catPhotoTreatment = treatSw.dataset.treatment || null;
      treatGroup.querySelectorAll<HTMLElement>('.cat-dl-treat').forEach(b => {
        const on = b === treatSw; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on));
      });
      retreatGroup(cat, treatGroup, cat.catPhotoTreatment);
      return;
    }

    // Category "Colours" swatch - recolour this group's themable icons in place.
    const catSw = target.closest<HTMLElement>('.cat-dl-theme');
    const catGroup = catSw?.closest<HTMLElement>('.cat-group');
    if (catSw && catGroup) {
      cat.catIconTheme = catSw.dataset.theme || null;   // "Original" is the empty id
      catGroup.querySelectorAll<HTMLElement>('.cat-dl-theme').forEach(b => {
        const on = b === catSw; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on));
      });
      await retheemeGroup(cat, catGroup, cat.catIconTheme);
      return;
    }

    const audioPlayBtn = target.closest<HTMLElement>('[data-audio-play]');
    if (audioPlayBtn) {
      e.preventDefault();
      e.stopPropagation();
      const ref = cat.assetById.get(audioPlayBtn.dataset.audioPlay ?? '');
      if (ref) toggleTileAudition(viewEl, ref);
      return;
    }

    const openBtn = target.closest<HTMLElement>('[data-open]');
    if (openBtn) {
      const id = openBtn.dataset.open!;
      const isApple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
      if (e.shiftKey || e.metaKey || (!isApple && e.ctrlKey)) {
        e.preventDefault();
        tileSelect.onDotClick(id, e.shiftKey, () => cat.bulk.toggleSelect(id));
        return;
      }
      const ref = cat.assetById.get(id);
      // Carry the category grid's colour choice into the details modal - an icon opens on
      // its category theme, a photo on its category treatment (openDetails picks the one
      // that applies to the asset's type; passing both is harmless).
      if (ref) {
        const appearance = cat.downloads.gridDownloadAppearance(ref);
        cat.details.openDetails(ref, appearance.theme?.id ?? null, appearance.treatment?.id ?? null, launchAssetCard(openBtn));
      }
      return;
    }

    const toggle = target.closest<HTMLElement>('[data-cat-toggle]');
    if (toggle) {
      const key = toggle.dataset.catToggle!;
      const sec = toggle.closest('.cat-group')!;
      const collapse = !sec.classList.contains('is-collapsed');
      sec.classList.toggle('is-collapsed', collapse);
      toggle.setAttribute('aria-expanded', String(!collapse));
      if (collapse) collapsed.add(key); else collapsed.delete(key);
      cat.tiles.persistCollapsed();
      cat.tiles.syncSectionUrl();
      cat.tiles.syncCatalogViewOpts();
      // A folded group's tiles are built the first time it opens (tiles.groupSection).
      if (!collapse && cat.sections.expandDeferred(sec)) cat.sections.afterTilesAdded();
      // Expanding → cascade the category's tiles in with a soft shuffle (like the gallery).
      if (!collapse) staggerReveal([...sec.querySelectorAll('.cat-tile')]);
      return;
    }

    // Show puts the role colours where the card was. Hide takes them from above the
    // card, so the page scrolls by what left and the card stays under the pointer.
    const reveal = target.closest<HTMLElement>('[data-swatch-reveal]');
    if (reveal) {
      const top = reveal.getBoundingClientRect().top, hiding = cat.showSwatches;
      cat.sections.setShowSwatches(!hiding);
      const next = body.querySelector<HTMLElement>('[data-swatch-reveal]');
      if (next && hiding) window.scrollBy(0, next.getBoundingClientRect().top - top);
      if (e.detail === 0) next?.focus({ preventScroll: true });
      return;
    }

    // A swatch card opens that swatch's details, like any other asset card.
    const swatchCard = target.closest<HTMLElement>('[data-swatch-open]');
    if (swatchCard) { cat.swatches.openSwatch(Number(swatchCard.dataset.swatchOpen)); return; }
  });

  // ── Whole-view file drop (anywhere on Assets delegates file drops to .updz) ──
  // #view outlives both this render and this view, so each wiring replaces the last and
  // leaving takes them off: left on, they took every file dropped on a later page.
  cat.viewDrops?.abort();
  cat.viewDrops = new AbortController();
  const { signal } = cat.viewDrops;
  const catalogEl = () => viewEl.querySelector<HTMLElement>('.catalog') ?? body;
  viewEl.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    catalogEl().classList.add('is-dragover');
  }, { signal });
  viewEl.addEventListener('dragleave', (e) => {
    if (!(e.relatedTarget && viewEl.contains(e.relatedTarget as Node))) {
      catalogEl().classList.remove('is-dragover');
    }
  }, { signal });
  viewEl.addEventListener('drop', (e) => {
    catalogEl().classList.remove('is-dragover');
    if (!e.dataTransfer?.files.length) return;
    if ((e.target as Element | null)?.closest('.updz')) return;
    e.preventDefault();
    collapsed.delete('uploads');
    const group = viewEl.querySelector<HTMLElement>('.cat-group--uploads');
    if (group?.classList.contains('is-collapsed')) group.querySelector<HTMLElement>('[data-cat-toggle]')?.click();
    const zone = viewEl.querySelector<HTMLElement>('.updz') ?? cat.dropzoneMount?.querySelector<HTMLElement>('.updz');
    if (!zone) return;
    const forwarded = new Event('drop', { bubbles: false, cancelable: true });
    Object.defineProperty(forwarded, 'dataTransfer', { value: e.dataTransfer });
    zone.dispatchEvent(forwarded);
  }, { signal });

  // ── Uploads drop area ────────────────────────────────────────────────────────
  // The dropzone + its ingest loop live in the shared lib/upload-dropzone.ts component,
  // mounted once per view by mountDropzone() and put back after every innerHTML rebuild
  // (its listeners sit on the zone itself, not delegated here).

  // Capture-phase broken-image fallback: a grid thumbnail whose bytes fail to load (a
  // stale/missing derivative) is swapped for the same cat-thumb-stub the placeholder path
  // renders, so a tile never shows a broken image. Error events don't bubble, so listen in
  // the capture phase (mirrors gallery.ts's hero-preview morph). Delegated on the persistent
  // .catalog-body so it survives the innerHTML rebuilds in renderBody().
  body.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('cat-thumb')) return;
    const id = img.closest<HTMLElement>('.cat-tile')?.dataset.id ?? '';
    const ref = cat.assetById.get(id);
    const stub = document.createElement('span');
    stub.className = 'cat-thumb cat-thumb-stub';
    stub.textContent = ref?.type ?? 'image';
    img.replaceWith(stub);
    if (ref && ref.source === 'user' && ref.type === 'raster' && isHeicRef(ref) && !img.dataset.heicTried) {
      void ensureUploadThumb(ref).then((url) => {
        if (!url || !stub.isConnected) return;
        const next = document.createElement('img');
        next.className = 'cat-thumb';
        next.alt = '';
        next.loading = 'lazy';
        next.decoding = 'async';
        next.dataset.heicTried = '1';
        next.src = url;
        stub.replaceWith(next);
      });
    }
  }, true);

  // ── Bulk-action bar (lives in .catalog, outside .catalog-body) ──────────────
  viewEl.querySelector<HTMLElement>('.cat-bulkbar')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-bulk]');
    if (b) cat.bulk.handleBulk(b.dataset.bulk!);
  });
  // The swatch selection's bar, the same component in its own wrapper.
  cat.swatchSet.wireBar();

  // (The search field, its ✕, debounce and Escape ladder live in the shell's
  // persistent bar - see the claimSearchBar call in the mount section. Its input
  // sits outside this view's DOM entirely, so renderBody() can never touch it - 
  // the old footer-outside-the-body focus trick, now structural.)

  // ── View-options popover (favourites view mode + strip on/off) ──────────────
  const voBtn = viewEl.querySelector<HTMLElement>('.cat-viewopts-btn');
  const voPop = viewEl.querySelector<HTMLElement>('.cat-viewopts');
  // Same lifecycle as the gallery's filter popover (toggle `hidden`, aria-expanded,
  // outside-pointerdown dismissal, Escape, focus restore) - shared in
  // components/body-popover.ts. `onToggle` keeps the render-time `viewOptsOpen` flag
  // in sync so a re-render of the topbar reproduces the popover's current state.
  const voDisclosure = wireDisclosure(voBtn, voPop, {
    backdrop: viewEl.querySelector<HTMLElement>('.filter-backdrop'),
    onToggle: (open) => { cat.viewOptsOpen = open; },
  });
  cat.closeViewOpts = () => voDisclosure.close();
  // Card size: the grid reflows live while the slider moves; no re-render.
  if (voPop) wireCardSize(voPop, 'catalog', step => { cat.cardSize = step; applyCardSize(viewEl.querySelector('.catalog'), step); });
  // Gallery ↔ Cover Flow: switch the live strip in place (no full re-render).
  viewEl.querySelector('.catalog')?.addEventListener('click', (e) => {
    const { FAV_VIEW_KEY, SORT_PREF_KEY } = cat;
    const target = e.target as HTMLElement;
    const layoutSeg = target.closest<HTMLElement>('[data-catlayout]');
    if (layoutSeg) {
      const next = parseLayout(layoutSeg.dataset.catlayout);
      if (!next || next === cat.catLayout) return;
      cat.catLayout = next;
      writeLayout('catalog', next); updateRouteParams({ layout: next === 'grid' ? null : next });
      applyLayout(viewEl.querySelector('.catalog'), next); syncLayoutControls(viewEl, next, 'data-catlayout');
      return;
    }
    const densitySeg = target.closest<HTMLElement>('[data-catdensity]');
    if (densitySeg) {
      const next = densitySeg.dataset.catdensity === 'compact' ? 'compact' : 'comfortable';
      if (next === cat.catDensity) return;
      cat.catDensity = next;
      writeDensity('catalog', next); applyDensity(viewEl.querySelector('.catalog'), next);
      for (const button of viewEl.querySelectorAll('[data-catdensity]')) button.setAttribute('aria-pressed', String(button.getAttribute('data-catdensity') === next));
      return;
    }
    if (target.closest('.view-options-dir')) {
      cat.catSortRev = !cat.catSortRev; updateRouteParams({ rev: cat.catSortRev ? '1' : '0' });
      try { localStorage.setItem(`${SORT_PREF_KEY}-rev`, cat.catSortRev ? '1' : '0'); } catch { /* storage off */ }
      syncSortDir(voPop?.querySelector<HTMLElement>('.view-options-dir') ?? null, cat.catSortRev);
      cat.sections.rerender();
      return;
    }
    if (target.closest('.cat-ground')) {
      writeAssetGround(readAssetGround() === 'dark' ? 'light' : 'dark');
      syncAssetGround(cat);
      return;
    }
    const collapseAll = target.closest<HTMLElement>('.cat-collapse-all');
    if (collapseAll) {
      const groups = [...body.querySelectorAll<HTMLElement>('.cat-group')];
      const anyOpen = groups.some(g => !g.classList.contains('is-collapsed'));
      for (const g of groups) {
        g.classList.toggle('is-collapsed', anyOpen);
        g.querySelector('.cat-group-head')?.setAttribute('aria-expanded', String(!anyOpen));
        const key = g.dataset.group;
        if (key) { if (anyOpen) collapsed.add(key); else collapsed.delete(key); }
      }
      if (!anyOpen && groups.map(g => cat.sections.expandDeferred(g)).some(Boolean)) cat.sections.afterTilesAdded();
      cat.tiles.persistCollapsed();
      cat.tiles.syncSectionUrl();
      setCatToggle(collapseAll, anyOpen ? CAT_ICONS.expand : CAT_ICONS.collapse, anyOpen ? t('Expand all') : t('Collapse all'));
      return;
    }
    const typeBtn = target.closest<HTMLElement>('[data-typefilter]');
    if (typeBtn) {
      const next = (typeBtn.dataset.typefilter || 'all') as TypeFilter;
      if (next !== cat.typeFilter) { cat.typeFilter = next; updateRouteParams({ type: next }); cat.sections.renderBody(); }
      return;
    }
    if (target.closest('.cat-allsystems')) {
      cat.allSystems = !cat.allSystems;
      updateRouteParams({ systems: cat.allSystems ? 'all' : null });
      void cat.tiles.reload().then(() => { if (cat.mounted) cat.sections.rerender(); });
      return;
    }
    if (target.closest('[data-show-hidden]')) {
      cat.showHidden = !cat.showHidden;
      updateRouteParams({ hidden: cat.showHidden ? '' : null });
      cat.sections.rerender();
      return;
    }
    const seg = target.closest<HTMLElement>('[data-be-seg="featured-view"] [data-view]');
    if (!seg) return;
    const next: FeaturedViewMode = seg.dataset.view === 'coverflow' ? 'coverflow' : 'gallery';
    const changed = next !== cat.favView;
    cat.favView = next;
    updateRouteParams({ view: next });
    try { localStorage.setItem(FAV_VIEW_KEY, cat.favView); } catch { /* storage off */ }
    voPop?.querySelectorAll<HTMLElement>('[data-be-seg="featured-view"] [data-view]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.view === cat.favView)); });
    cat.featuredHandle?.setViewMode(cat.favView);
    if (changed) playSfx(cat.favView === 'coverflow' ? 'coverflow' : 'gallery');
  });
  // Sort key (plans/132 WP-A): re-orders every section in place.
  const sortSelect = voPop?.querySelector<HTMLSelectElement>('#catalog-sort');
  syncSortDir(voPop?.querySelector<HTMLElement>('.view-options-dir') ?? null, cat.catSortRev);
  sortSelect?.addEventListener('change', () => {
    const { CAT_SORTS, SORT_PREF_KEY } = cat;
    const next = sortSelect.value as CatSort;
    if (!CAT_SORTS.includes(next) || next === cat.catSort) return;
    cat.catSort = next;
    updateRouteParams({ sort: next });
    try { localStorage.setItem(SORT_PREF_KEY, cat.catSort); } catch { /* storage off */ }
    cat.sections.rerender();
  });
  // Show / hide the favourites strip - mount or tear down in place (no full re-render,
  // so the open popover isn't disturbed).
  voPop?.querySelector<HTMLInputElement>('[data-favstrip-toggle], .cat-favstrip-toggle')?.addEventListener('change', (e) => {
    cat.favStripOn = (e.target as HTMLInputElement).checked;
    updateRouteParams({ favourites: cat.favStripOn ? '1' : '0' });
    writeFavStripOn('catalog', cat.favStripOn);
    if (cat.favStripOn) cat.sections.refreshFavStrip();
    else {
      cat.featuredHandle?.destroy(); cat.featuredHandle = null;
      viewEl.querySelector('.cat-fav-strip')?.remove();
    }
  });

  // Mobile: the avatar opens the shared profile menu (theme + settings); desktop
  // keeps it a plain link to /profile. Matches Tools + Projects. `headshotUrl` is
  // already resolved (in reload(), before the first render) so no deferred fetch here.
  mountViewTopbar(viewEl, host);
}
// Drag-out (plans/132 WP-F): a tile drag carries the asset id in the app's
// own `text/lolly-asset` type (tool slots + free-canvas accept it) and as
// plain text. Delegated on the persistent viewEl; bound once per mount.
export const onTileDragStart = (cat: CatCtx, e: DragEvent): void => {
  const tile = (e.target as HTMLElement).closest?.('.cat-tile[data-id]') as HTMLElement | null;
  if (!tile || !e.dataTransfer) return;
  const id = tile.dataset.id!;
  startAssetCardDrag(e, tile, id, [...cat.selected], cat.assetById.get(id));
};
export function wiringOps(cat: CatCtx) {
  return {
    retheemeGroup: bindOp(cat, retheemeGroup),
    syncAssetGround: bindOp(cat, syncAssetGround),
    syncIconPairs: bindOp(cat, syncIconPairs),
    ensureTreatmentDefs: bindOp(cat, ensureTreatmentDefs),
    retreatGroup: bindOp(cat, retreatGroup),
    reapplyTreatment: bindOp(cat, reapplyTreatment),
    wire: bindOp(cat, wire),
    onTileDragStart: bindOp(cat, onTileDragStart),
  };
}
