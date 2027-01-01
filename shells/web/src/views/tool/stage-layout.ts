// SPDX-License-Identifier: MPL-2.0
/**
 * tool view: sidebar width, canvas fit, paged and carousel canvases, the filmstrip.
 *
 * Every function takes the shared `tview: ToolViewCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `tview.<module>.<fn>`. Extracted verbatim
 * from mountTool() by scripts/split-closure.ts.
 */
import { closeButtonHtml } from '../../lib/close-button.ts';
import { flushAddressWrites, replaceRouteUrl, updateRouteParams } from '../../lib/url-state.ts';
import { acquireCollabSession } from '../../lib/collab-session-source.ts';
import { mountPeerViewport } from '../tool-peer-view.ts';
import { mountViewAddress } from '../tool-view-address.ts';
import { mountStageMotion } from '../../lib/stage-lod.ts';
import { stageBottomReserve, stageSideReserve } from '../../lib/design-panel-layout.ts';
import { hudClearance } from '../../lib/stage-hud-clearance.ts';
import { carryMountState, willRemountForCollab } from '../../lib/collab-live-mount.ts';
import { carryRenderMount, willRemountForRender } from '../tool-render-mode.ts';
import { releaseTeamSessionOrigin } from '../../org/team-session-origin.ts';
import type { ToolCollab } from '../tool-collab.ts';
import { stopFrameFps } from '../../lib/frame-fps.ts';
import { escape as escapeText } from '../../utils.ts';
import { backPillHtml } from '../../components/back-pill.ts';
import { guideButtonHtml, hasGuide } from '../../components/tool-guide.ts';
import { docsAppHref, t, tRaw } from '../../i18n.ts';
import { isTauriShell } from '../../lib/instance-choice.ts';
import { announce } from '../../a11y.ts';
import { applyBrandVars } from '../../brand-vars.ts';
import { createDocumentThemeController, syncThemesRoute, themedHost } from '../../lib/document-theme.ts';
import { createThemeComparePreviewer } from '../../lib/theme-compare-preview.ts';
import { refreshSwatches, setSwatches } from '../../components/color-field.ts';
import { mountThemeSection, refreshThemeSwatches, trackToolTokenUsage, suggestAppearance, type InitialAppearance } from './theme-section.ts';
import { currentPiece, partnerKitOffer, setCurrentPiece } from '../../lib/partner-kit-state.ts';
import { readPartnerKitAttachment } from '../../../../../engine/src/url-mode.ts';
import { toolTokenUsage } from '../../lib/theme-relevance.ts';
import { createThemeToggle } from '../../components/theme-toggle.ts';
import { createSoundToggle } from '../../components/sound-toggle.ts';
import { createProfileControl } from '../../components/profile-menu.ts';
import { createSearchFab } from '../../components/search-bar.ts';
import { toggleAssetsShelf } from '../../components/assets-shelf.ts';
import { mountBodyPopover } from '../../components/body-popover.ts';
import { addFallbackSlots } from '../../lib/fallback-slots.ts';
import { mountScopedStyle, removeStyleWithMarkup } from '../../lib/scope-css.ts';
import { holdUntilGone, releaseLeavingMarkup } from '../../lib/markup-leave.ts';
import { DragVelocity, setupMobileSheet } from '../../lib/mobile-sheet.ts';
import { mountSheetNoticeChip } from '../sheet-notice-chip.ts';
import { wireExportPanelFloat } from '../../lib/export-panel-float.ts';
import { dockedFullCount, isDocked, releaseDock } from '../../lib/edge-dock.ts';
import { playSfx } from '../../lib/sfx.ts';
import { attachCanvasCommit } from '../../lib/canvas-commit.ts';
import { mountUndoControls } from '../tool-history-controls.ts';
import { icon } from '../../lib/icons.ts';
import { isTypingTarget } from '../../lib/typing-target.ts';
import { setupStageNav } from '../tool-stage-nav.ts';
import { stopSlotPreview } from '../tool-inputs.ts';
import { armViewEnter } from '../../view-enter.ts';
import type { PanelEl } from './shared.ts';
import { bindOp, type ToolViewCtx } from './context.ts';
import { offerViewControls } from './stage-kit.ts';
import { isIframeMode } from '../../lib/iframe-mode.ts';
import { isPhoneLayout, isSplitLayout, phoneLayoutQuery } from '../../lib/layout-posture.ts';
import { mountSplitView } from '../../lib/split-panes.ts';
import { publishStageScale } from '../../lib/stage-scale.ts';

export function setSidebarWidth(tview: ToolViewCtx, w: number, save = true): void {
  const { SIDEBAR_MIN, fullscreenToggle, layout, sidebarEl } = tview;
  if (!sidebarEl) return;
  const snapped = w < SIDEBAR_MIN ? 0 : w;
  sidebarEl.style.width = snapped + 'px';
  // Freeze the content width at the open size so collapsing to 0 clips rather
  // than reflows (kept on collapse - only updated while the panel is open).
  if (snapped > 0) sidebarEl.style.setProperty('--sb-open-w', snapped + 'px');
  // Publish the open width so the desktop export panel can match the sidebar.
  if (snapped > 0) layout.style.setProperty('--sidebar-w', snapped + 'px');
  const isOpen = snapped > 0;
  layout.dataset.sidebar = isOpen ? 'open' : 'closed';
  if (fullscreenToggle) {
    fullscreenToggle.toggleAttribute('open', isOpen);
    fullscreenToggle.setAttribute('aria-expanded', String(isOpen));
    const label = isOpen ? t('Collapse sidebar') : t('Expand sidebar');
    fullscreenToggle.setAttribute('aria-label', label);
    fullscreenToggle.dataset.tip = label;
  }
  if (save) localStorage.setItem('sidebarWidth', String(snapped));
}
// The live param string, whichever URL form the bar is in: the path's ?search once
// syncUrl has prettified it, or the hash's #…?query in the instant after boot. A write
// still waiting for its edits to settle goes out first, so the caller reads the latest.
export function currentQuery(_tview: ToolViewCtx): string {
  flushAddressWrites();
  if (window.location.search) return window.location.search.slice(1);
  const qi = window.location.hash.indexOf('?');
  return qi >= 0 ? window.location.hash.slice(qi + 1) : '';
}
export function getRestoreWidth(tview: ToolViewCtx): number {
  const { SIDEBAR_DEFAULT, SIDEBAR_MIN } = tview;
  const v = Number(localStorage.getItem('sidebarWidth'));
  return v > SIDEBAR_MIN ? v : SIDEBAR_DEFAULT;
}
export function updateFullParam(tview: ToolViewCtx, shouldBeFull: boolean): void {
  if (isIframeMode()) return; // a framed tool never rewrites its address
  const { TOOL_URL_BASE } = tview;
  const sp = new URLSearchParams(currentQuery(tview));
  if (shouldBeFull) sp.set('full', '');
  else sp.delete('full');
  const parts: string[] = [];
  for (const [k, v] of sp.entries()) parts.push(v ? `${k}=${encodeURIComponent(v)}` : k);
  const q = parts.join('&');
  replaceRouteUrl(q ? `${TOOL_URL_BASE}?${q}` : TOOL_URL_BASE);
}
// ── Responsive canvas ─────────────────────────────────────────────────────
//
// The canvas stays at its DOM-declared pixel dimensions so that CSS
// getComputedStyle and exports work correctly. A CSS transform scales it
// visually to fit the available stage width. The outer wrapper is sized to
// the visual (scaled) dimensions so the layout doesn't leave a gap.

export function fitCanvas(tview: ToolViewCtx): void {
  if (tview.stageZoom?.isSuspended()) return;
  const { canvasEl, nativeH, nativeW, outerEl, pagedDoc, pagesMode, stageEl, visitorPage } = tview;
  if (visitorPage) return; // a visitor page flows as a document - never scaled to fit
  if (!canvasEl || !outerEl) return;
  if (tview.stageZoom?.isZoomed()) return; // preserve pan/zoom across window/sidebar resize
  if (pagesMode) {
    fitPages(tview);
    return;
  } // carousel: fit the page strip, not one page
  if (pagedDoc) {
    fitPagedDoc(tview);
    return;
  } // multi-page doc: fit one page's width; the stage scrolls
  const canvasW = parseInt(canvasEl.style.width, 10) || nativeW;
  const canvasH = parseInt(canvasEl.style.height, 10) || nativeH;
  const stageRect = stageEl.getBoundingClientRect();

  // On mobile the controls sheet overlaps the top of the (static) preview stage.
  // Pad the stage down by however much the sheet currently covers it, so Fit
  // sizes AND centres the canvas within the area the sheet leaves visible - not
  // behind it. getBoundingClientRect is the border-box (padding-independent), so
  // the scale math stays stable as we set the padding.
  const topPad = sheetOverlap(tview, stageRect);
  const padPx = topPad ? `${topPad}px` : '';
  if (stageEl.style.paddingTop !== padPx) stageEl.style.paddingTop = padPx; // guard the ResizeObserver

  // A view can reserve top/bottom chrome bands (via --stage-reserve-* on the stage) so the
  // fitted canvas sits BETWEEN its docked toolbars instead of under them - the deck editor
  // uses this to lift its freeform toolbars out of the canvas. Default 0 → wholly inert for
  // every other tool. Reserved as flex MARGINS on the centred outer (not stage padding - the
  // overlay is inset to the stage's padding box, so padding would drag the toolbars in with
  // it); justify-content:center then honours the margins, floating the canvas into the band.
  const cs = getComputedStyle(stageEl);
  const pill = stageEl.parentElement?.querySelector<HTMLElement>('.render-pill')?.getBoundingClientRect();
  const pillReserve = pill?.width && pill.height && pill.left < stageRect.right && pill.right > stageRect.left
    ? Math.max(0, stageRect.bottom - pill.top)
    : 0;
  const reserveBottom = Math.max(stageBottomReserve(cs), pillReserve);
  // Fit the preview in the space beside or below the phone zoom controls.
  const hud = window.matchMedia('(max-width: 640px)').matches
    ? stageEl.querySelector<HTMLElement>('.stage-nav')?.getBoundingClientRect()
    : null;
  const hudClear = hudClearance(hud, {
    left: stageRect.left, top: stageRect.top + topPad, right: stageRect.right, bottom: stageRect.bottom - reserveBottom,
  });
  const reserveTop = Math.max(stageSideReserve(cs, 'top'), hudClear.top);
  // Left band: the free-canvas rail docks into a fixed-width left panel while the
  // timeline is open (see dockRailForTimeline). Same margin mechanism as top/bottom -
  // centring the margin box puts the canvas exactly centred in the remaining band.
  const reserveLeft = Math.max(stageSideReserve(cs, 'left'), hudClear.left);
  const reserveRight = Math.max(stageSideReserve(cs, 'right'), hudClear.right);
  // The edge dock reduces the stage itself. Rules uses an explicit right reserve.
  const availW = Math.max(40, stageRect.width - reserveLeft - reserveRight - 32);
  const availH = Math.max(40, stageRect.height - topPad - reserveTop - reserveBottom - 32);
  const scale = Math.min(1, availW / canvasW, availH / canvasH);
  canvasEl.style.transform = scale < 1 ? `scale(${scale.toFixed(4)})` : '';
  outerEl.style.width = Math.round(canvasW * scale) + 'px';
  outerEl.style.height = Math.round(canvasH * scale) + 'px';
  outerEl.style.marginTop = reserveTop ? `${reserveTop}px` : '';
  outerEl.style.marginBottom = reserveBottom ? `${reserveBottom}px` : '';
  outerEl.style.marginLeft = reserveLeft ? `${reserveLeft}px` : '';
  outerEl.style.marginRight = reserveRight ? `${reserveRight}px` : '';
  // Here the canvas scale is the whole on-screen scale: a zoomed view returned above.
  publishStageScale(canvasEl, scale);
  tview.stageZoom?.sync(); // refresh the zoom % readout after a re-fit
}
// Reset pan/zoom and re-fit. Passed to renderActions so a dimension change always
// returns to a clean fitted view rather than leaving a panned/zoomed canvas.
//
// The fit is the CONTENT fit (`stageZoom.fit()`), the same one `refitStage` and the
// `canvas-resize` listener use since plan 179 C5 - not `reset() + fitCanvas()`, which
// frames the export box alone. `setCanvasSize` calls this, and `importAsArtboards`
// calls `setCanvasSize` the moment its rows commit: a 20-slide .pptx was therefore
// framed on slide 1 with slides 2-20 off the right edge and nothing saying they were
// there, on the newest path, with no later re-fit (the ResizeObserver watches the
// stage, whose size did not change). `fit()` resets first, so the "return to a clean
// fitted view" contract is unchanged; a tool with no artboards cannot tell the
// difference, since the content rect is then null and fit() is exactly what this was.
export function resetView(tview: ToolViewCtx): void {
  if (tview.stageZoom) tview.stageZoom.fit({ animate: false });
  else fitCanvas(tview);
}
// ── Multi-page document canvas (render.paged) ──────────────────────────────
// A paged tool stacks its [data-pdf-page] boxes vertically and the STAGE scrolls the
// whole document - every page visible at full length, not one page clipped with an
// inner scroll (the old behaviour where pages "appeared out of nowhere"). We fit ONE
// page's width to the surface with `zoom` (not a transform: zoom shrinks the layout
// box too, so the scroll surface measures the pages at their on-screen size and scrolls
// correctly). Height grows via CSS (#tool-canvas + its root are height:auto here), so
// adding a page just makes the surface taller. `zoom` is neutralised during export
// (exportUnscaled) so each page still prints at its true, unscaled page size.
/** How far the phone controls sheet covers the top of the stage, in px. 0 off a phone. */
function sheetOverlap(tview: ToolViewCtx, stageRect: DOMRect): number {
  const { sidebarEl } = tview;
  if (!sidebarEl || !isPhoneLayout()) return 0;
  return Math.max(0, Math.min(stageRect.height, sidebarEl.getBoundingClientRect().bottom - stageRect.top));
}
export function fitPagedDoc(tview: ToolViewCtx): void {
  const { canvasEl, nativeW, outerEl, stageEl, webDoc } = tview;
  if (!canvasEl) return;
  // The scroll surface fills the stage, and on a phone the controls sheet covers the top
  // of the stage. Start the surface at the sheet's edge, as fitCanvas pads a single
  // canvas, so the top of the page (a scan result, the first page) is not under the sheet.
  if (outerEl) {
    const top = sheetOverlap(tview, stageEl.getBoundingClientRect());
    const topPx = top ? `${Math.round(top)}px` : '';
    if (outerEl.style.top !== topPx) outerEl.style.top = topPx;
  }
  // A web-page preview never zooms: the canvas IS the viewport, CSS gives it
  // the pane's full width and the content reflows there like a real page.
  if (webDoc) {
    canvasEl.style.zoom = '';
    tview.stageZoom?.sync();
    return;
  }
  const stageRect = stageEl.getBoundingClientRect();
  // Leave the surface's side padding (24px each) PLUS room for each page's drop-shadow,
  // so the left/right shadows aren't clipped by the scroll surface.
  const availW = Math.max(40, stageRect.width - 96);
  const zoom = Math.min(1, availW / nativeW); // never upscale past 1:1
  canvasEl.style.zoom = zoom < 1 ? String(Number(zoom.toFixed(4))) : '';
  tview.stageZoom?.sync();
}
// ── Multi-page (carousel) canvas ──────────────────────────────────────────
// The editor canvas is a horizontal strip of N same-size page frames. render.width/
// height stay ONE page's size (each [data-pdf-page] frame + PDF page is page-sized);
// the STRIP width is derived from the live page-count + page-size inputs and applied
// to #tool-canvas so the free-canvas overlay's coordinate math (which reads
// canvasEl.style.width) stays correct. Fit shows up to three pages at a workable size
// (fit-to-single-page is off) - the zoom/pan HUD reaches the rest.
export function pageGeom(tview: ToolViewCtx): { count: number; pw: number; ph: number; gap: number; stripW: number } {
  const { nativeH, nativeW, pagesCfg } = tview;
  const cfg = pagesCfg!;
  const gap = cfg.gap ?? 56;
  const min = cfg.min ?? 1,
    max = cfg.max ?? 6;
  const read = (id: string, dflt: number): number => {
  const { runtime } = tview;
    const v = runtime.getModel().find((i) => i.id === id)?.value;
    const n = typeof v === 'number' ? v : parseFloat(v as string);
    return Number.isFinite(n) ? n : dflt;
  };
  const count = Math.max(min, Math.min(max, Math.round(read(cfg.count, 3))));
  const pw = Math.max(1, Math.round(read(cfg.width, nativeW)));
  const ph = Math.max(1, Math.round(read(cfg.height, nativeH)));
  return { count, pw, ph, gap, stripW: count * pw + (count - 1) * gap };
}
export function fitPages(tview: ToolViewCtx): void {
  const { canvasEl, outerEl, pagesCfg, stageEl } = tview;
  if (!canvasEl || !outerEl || !pagesCfg) return;
  const g = pageGeom(tview);
  const stageRect = stageEl.getBoundingClientRect();
  const availW = Math.max(40, stageRect.width - 32);
  const availH = Math.max(40, stageRect.height - 32);
  // Fit up to three pages wide (identical to the whole strip when count ≤ 3); the
  // strip scales as one unit (transform-origin: top left) so overlay geometry holds.
  const shown = Math.min(g.count, 3);
  const viewW = shown * g.pw + (shown - 1) * g.gap;
  const scale = Math.min(1, availW / viewW, availH / g.ph);
  canvasEl.style.transform = scale !== 1 ? `scale(${scale.toFixed(4)})` : '';
  outerEl.style.width = Math.round(g.stripW * scale) + 'px';
  outerEl.style.height = Math.round(g.ph * scale) + 'px';
  tview.stageZoom?.sync();
}
export function syncStrip(tview: ToolViewCtx): void {
  const { canvasEl, pagesMode } = tview;
  if (!pagesMode || !canvasEl) return;
  const g = pageGeom(tview);
  const key = g.stripW + 'x' + g.ph;
  if (key === tview.prevStripKey) return;
  tview.prevStripKey = key;
  canvasEl.style.width = g.stripW + 'px';
  canvasEl.style.height = g.ph + 'px';
  tview.stageZoom?.reset();
  fitPages(tview);
} // size the strip before the first fit

// Re-fit after the stage (or the canvas) changed size. At Fit this is the FULL fit,
// which since plan 179 C5 means "the canvas, then the artboard union on top of it" -
// so a deck's framing tracks a window resize, and a template load that brings in new
// artboards is framed rather than left half off-screen. A view the USER zoomed or
// panned is untouched, exactly as before (fitCanvas's own isZoomed guard), and a tool
// with no artboards cannot tell the difference: stageZoom.fit() is then reset() (a
// no-op at Fit) plus the same fitCanvas call this always made.
export function refitStage(tview: ToolViewCtx): void {
  if (tview.stageZoom && !tview.stageZoom.isUserZoomed()) tview.stageZoom.fit({ animate: false });
  else fitCanvas(tview);
}
function missingModelField(tview: ToolViewCtx): string | undefined {
  const [missing] = tview.unresolved;
  if (!missing || tview.unresolved.length !== 1) return;
  const input = tview.runtime.getModel().find(item => item.id === missing.inputId);
  if (input?.assetType === 'model' && input.allowUpload) return missing.label;
}

/** Sidebar width, dropped lines and inputs. */
export async function wireSidebar(tview: ToolViewCtx): Promise<void> {
  const { backPillOpts, bareExport, bulkFilesId, canBulk, canSaveSession, canvasRole, captureHint, chromeless, designChrome, documentLayout, dsRegistry, exportUiEmpty, hasInputs, hideSidebar, isFull, madeWith, nativeH, nativeW, noAside, onDevice, pagedDoc, privacyBadge, runtime, showAside, showExportPanel, toolId, transcribeSpec, viewEl, visitorPage, webDoc } = tview;
  const SIDEBAR_DEFAULT = 272; tview.SIDEBAR_DEFAULT = SIDEBAR_DEFAULT;
  const SIDEBAR_MIN = 40; tview.SIDEBAR_MIN = SIDEBAR_MIN;
  const savedWidth = Number(localStorage.getItem('sidebarWidth') ?? SIDEBAR_DEFAULT); tview.savedWidth = savedWidth;
  // The desktop export panel anchors to the sidebar's bottom edge, so ?options
  // needs the sidebar open even if this device last left it collapsed (width 0).
  const sidebarOpen =
    isFull || hideSidebar || chromeless ? false : showExportPanel || savedWidth > 0; tview.sidebarOpen = sidebarOpen;
  const openWidth = savedWidth > 0 ? savedWidth : SIDEBAR_DEFAULT; tview.openWidth = openWidth;

  // A saved design (or a shared URL) can reference an image the user has since
  // deleted from their device library. The runtime resolves those to null and
  // reports them here; tell the user the field was left blank rather than leaving
  // a silent gap. Worded by DroppedAsset.reason: a frozen (baked) image whose
  // stored data was missing reads differently from an image that no longer resolves.
  const dropped = runtime.droppedAssets ?? []; tview.dropped = dropped;
  const bakedLost = dropped.filter((d) => d.reason === 'baked-bytes-lost'); tview.bakedLost = bakedLost;
  const unresolved = dropped.filter((d) => d.reason !== 'baked-bytes-lost'); tview.unresolved = unresolved;
  const _fieldsWere = (n: number): string => (n > 1 ? t('fields were') : t('field was'));
  const modelField = missingModelField(tview);
  const droppedLines = [
    modelField
      ? t('The 3D model is missing. Choose the original file in <strong>{field}</strong> to restore the scene.', { field: modelField })
      : unresolved.length
      ? t(
          'An image used in this saved design is no longer available, so the <strong>{fields}</strong> {were} left blank.',
          { fields: unresolved.map((d) => d.label).join(', '), were: tview.history.fieldsWere(unresolved.length) }
        )
      : '',
    bakedLost.length
      ? t(
          "A frozen image's data was missing from this saved design, so the <strong>{fields}</strong> {were} left blank.",
          { fields: bakedLost.map((d) => d.label).join(', '), were: tview.history.fieldsWere(bakedLost.length) }
        )
      : '',
  ].filter(Boolean); tview.droppedLines = droppedLines;
  const droppedNotice = droppedLines.length
    ? `
    <div class="tool-notice" role="status" id="dropped-assets-notice">
      <span class="tool-notice-text">${droppedLines.join(' ')}</span>
      ${closeButtonHtml({ size: 'sm', inherit: true, className: 'tool-notice-close', label: t('Dismiss this message'), attrs: { id: 'dropped-assets-dismiss' } })}
    </div>`
    : ''; tview.droppedNotice = droppedNotice;

  // Capture tool without the extension (see the gate above): mounted for composition,
  // so tell the author capture-to-file needs the extension/desktop while compose works.
  const captureNotice = captureHint
    ? `
    <div class="tool-notice" role="status" id="capture-hint-notice">
      ${/* nosemgrep: lolly-href-escape-is-not-scheme-validation - docsAppHref() over a build-time slug constant, always '#/docs/…' */ ''}
      <span class="tool-notice-text">${t('Compose a shot and copy its recipe here. Saving it to a file needs the desktop app or browser extension.')} <a href="${escapeText(docsAppHref('create/extension'))}" target="_blank" rel="noopener">${t('Get the extension')}</a></span>
      ${closeButtonHtml({ size: 'sm', inherit: true, className: 'tool-notice-close', label: t('Dismiss this message'), attrs: { id: 'capture-hint-dismiss' } })}
    </div>`
    : ''; tview.captureNotice = captureNotice;

  // A resumed session made under another design system (plans/186 section 3.8):
  // report it, and offer the switch when that system is on this device. Rendering
  // continues with the active one meanwhile - a missing ref keeps its cached hex,
  // which is the half-rebrand the notice is warning about.
  const madeWithOnDevice =
    madeWith && dsRegistry ? await dsRegistry.get(madeWith.id).catch(() => null) : null; tview.madeWithOnDevice = madeWithOnDevice;
  // Its own tab can hold it, beside another tab on another brand, unless it comes with a connection.
  const canUseInTab = !!madeWithOnDevice && await import('../../lib/design-system/switch.ts').then(({ tabMayUse }) => tabMayUse(tview.host.designSystems as Parameters<typeof tabMayUse>[0], madeWith!.id)).catch(() => false);
  const madeWithNotice = madeWith
    ? `
    <div class="tool-notice" role="status" id="made-with-notice">
      <span class="tool-notice-text">${
        madeWithOnDevice
          ? t('Made with <strong>{name}</strong>. This design system is not the active one.', {
              name: escapeText(madeWith.label),
            })
          : isTauriShell()
            ? t(
                'Made with <strong>{name}</strong>, which is not on this device. Rendering with the active design system.',
                { name: escapeText(madeWith.label) }
              )
            : t(
                'Made with <strong>{name}</strong>, which is not in this browser. Rendering with the active design system.',
                { name: escapeText(madeWith.label) }
              )
      }
        ${madeWithOnDevice && canUseInTab ? ` <button type="button" class="tool-notice-link" id="made-with-tab">${t('Use {name} in this tab', { name: escapeText(madeWith.label) })}</button>` : ''}
        ${madeWithOnDevice ? ` <button type="button" class="tool-notice-link" id="made-with-switch">${t('Switch to {name}', { name: escapeText(madeWith.label) })}</button>` : ''}</span>
      ${closeButtonHtml({ size: 'sm', inherit: true, className: 'tool-notice-close', label: t('Dismiss this message'), attrs: { id: 'made-with-dismiss' } })}
    </div>`
    : ''; tview.madeWithNotice = madeWithNotice;

  // The layout below replaces whatever tool was here. Its sheet and the teardown steps
  // that change its picture were kept for as long as its markup showed
  // (lib/markup-leave.ts); they all go in this one step.
  releaseLeavingMarkup();
  viewEl.innerHTML = `
    ${
      /* The editor layout's Home pill moves INTO the design top bar's left slot (plan 179
          M1), so the free-floating corner pill is gated off there - two pills would sit on
          top of each other. mountBackPill() scans the whole view, so the one the bar emits
          (backHomeHtml, below) is wired by the same call, unsaved-changes intercept and all. */ ''
    }
    ${
      /* With no sidebar there is no header for the help button, so it sits beside the
          floating pill in the shared top-left island (overrides.css .chrome-topleft),
          hidden until the tool has steps or docs rows to show (plan 354 D6). */ ''
    }
    ${noAside && !visitorPage && !isIframeMode() && !designChrome
      ? `<div class="chrome-topleft">${backPillHtml(backPillOpts)}${guideButtonHtml('tool-guide-fab', { hidden: !hasGuide(tview.tool.manifest), className: 'filter-fab tool-guide-fab' })}</div>`
      : ''}
    <div class="tool-layout${chromeless ? ' is-editor' : ''}${documentLayout ? ' is-document' : ''}${pagedDoc ? ' is-paged' : ''}${webDoc ? ' is-webdoc' : ''}${visitorPage ? ' is-visitor' : ''}${hideSidebar && !visitorPage ? ' is-bare' : ''}" id="tool-layout"${documentLayout ? ' data-theme="light"' : ''} data-sidebar="${noAside ? 'hidden' : sidebarOpen ? 'open' : 'closed'}">
      ${
        showAside
          ? `
        <aside class="sidebar" id="tool-sidebar">
          <div class="sidebar-header">
            <div class="sidebar-back-row">
              ${backPillHtml({ ...backPillOpts, class: 'sidebar-back' })}
            </div>
            <div class="sidebar-header-row">
              <span class="sidebar-title-wrap">
                <span class="sidebar-title" title="${escapeText(tview.tool.manifest.name)}">${escapeText(tview.tool.manifest.name)}</span>
                ${guideButtonHtml('tool-guide-btn', { hidden: !hasGuide(tview.tool.manifest) })}
                <button type="button" class="multi-edit-btn" id="tool-menu-trigger" data-tip="${escapeText(t('More actions'))}" aria-label="${escapeText(t('More actions for {name}', { name: tview.tool.manifest.name }))}" aria-haspopup="menu" aria-expanded="false">${icon('chevronDown')}</button>
                <span id="sidebar-tool-commands" hidden>
                  ${canSaveSession ? `<button type="button" role="menuitem" class="folder-menu-item" id="multi-edit-btn" aria-haspopup="menu">${icon('grid')}${t('Make variants')}</button>` : ''}
                  ${canBulk ? `<button type="button" role="menuitem" class="folder-menu-item" id="bulk-rows-btn">${icon('table')}${t('Bulk from rows')}</button>` : ''}
                  <button type="button" role="menuitem" class="folder-menu-item" id="templates-btn"${tview.hasTemplates ? '' : ' hidden'}>${icon('filePlus')}${t('Templates')}</button>
                  ${bulkFilesId ? `<button type="button" role="menuitem" class="folder-menu-item" id="bulk-files-btn" data-tip="${escapeText(t('Bulk from files'))}">${icon('layersStack')}${t('Bulk from files')}</button>` : ''}
                  ${runtime.getModel().some(input => input.control === 'asset-picker') ? `<button type="button" role="menuitem" class="folder-menu-item" data-tool-assets>${icon('photos')}${t('Assets')}</button>` : ''}
                </span>
                <button type="button" class="fullscreen-toggle" id="fullscreen-toggle" aria-controls="tool-sidebar" aria-expanded="${sidebarOpen}" ${sidebarOpen ? 'open' : ''} data-tip-align="end" data-tip="${escapeText(sidebarOpen ? t('Collapse sidebar') : t('Expand sidebar'))}" aria-label="${escapeText(sidebarOpen ? t('Collapse sidebar') : t('Expand sidebar'))}">${icon('panelLeft', { className: 'fullscreen-toggle-collapse' })}${icon('arrowRight', { className: 'fullscreen-toggle-expand' })}</button>
              </span>
            </div>
          </div>
          <div class="sidebar-body">
            ${privacyBadge}
            ${droppedNotice}
            ${captureNotice}
            ${madeWithNotice}
            <div id="tool-inputs" class="tool-inputs"></div>
            ${
              /* The design system's choices for this document (plans/319 A4):
                  colourway, mode and any other theme group. Chrome for the same
                  reason as Emoji below, and outside #tool-inputs for the same
                  reason. Hidden until the controller reports a group whose
                  options change what this tool draws (views/tool/theme-section.ts). */ ''
            }
            <details class="input-section" id="theme-section" hidden>
              <summary class="input-section-summary"><span class="input-section-title"><span class="input-section-icon" aria-hidden="true">${icon('palette', { size: 14 })}</span>${escapeText(t('Design system'))}</span></summary>
              <div class="input-section-body" id="theme-section-body"></div>
            </details>
            ${
              /* Emoji (plans/252). OUTSIDE #tool-inputs on purpose: renderInputs wipes
                  that container with innerHTML on every model change and only emits
                  section heads for declared inputs, and this is not an input - it is
                  chrome for a runtime service every tool gets. Hidden until the runtime
                  reports the host can load sets (onEmojiChange), so a shell with no
                  packs shows nothing rather than an empty promise. */ ''
            }
            <details class="input-section" id="emoji-section" hidden>
              <summary class="input-section-summary"><span class="input-section-title"><span class="input-section-icon" aria-hidden="true">${icon('smile', { size: 14 })}</span>${escapeText(t('Emoji'))}</span></summary>
              <div class="input-section-body" id="emoji-section-body"></div>
            </details>
            ${
              hasInputs
                ? `
              <div class="sidebar-utils" id="sidebar-utils">
                ${toolId === 'darkroom' && typeof (window as { VideoDecoder?: unknown }).VideoDecoder !== 'undefined' && typeof (window as { VideoEncoder?: unknown }).VideoEncoder !== 'undefined' ? `<button type="button" id="grade-video-btn" class="clear-inputs-btn" title="${escapeText(t('Apply this look to a video from your library - runs on-device as a background job'))}">${t('Grade a video…')}</button>` : ''}
                ${transcribeSpec ? `<button type="button" id="transcribe-btn" class="clear-inputs-btn" disabled title="${escapeText(t('Add a clip first'))}">${t('Transcribe')}</button>` : ''}
                <button type="button" id="clear-inputs-btn" class="clear-inputs-btn" title="${escapeText(t('Reset all inputs to defaults'))}">${t('Clear changes')}</button>
              </div>
            `
                : ''
            }
            <div class="tool-actions" id="tool-actions"></div>
          </div>
          <div class="sidebar-drag-handle resize-grip" id="sidebar-drag-handle"></div>
        </aside>
        <!-- Grip lives OUTSIDE the sheet (it's position:fixed): keeps it from being
             clipped by the sheet's overflow, which must stay hidden so the form
             can't spill past the sheet's rounded edge. -->
        <button type="button" class="sheet-grip" id="sheet-grip" aria-label="${escapeText(t('Drag to resize controls, tap to expand'))}"></button>
      `
          : chromeless || bareExport
            ? `<div class="tool-actions" id="tool-actions"></div>`
            : ''
      }
      <div class="tool-stage" id="tool-stage">
        ${runtime.manifest.render.urlSync !== false && !exportUiEmpty && !visitorPage && !isIframeMode() ? `<div class="share-meter-toast" id="share-meter-toast" role="status" aria-live="polite" hidden></div>` : ''}
        ${showAside && !isIframeMode() ? `<button type="button" class="fullscreen-toggle-float" id="fullscreen-toggle-float" aria-controls="tool-sidebar" aria-expanded="false" data-tip-below data-tip-align="start" data-tip="${escapeText(t('Expand sidebar'))}" aria-label="${escapeText(t('Expand sidebar'))}">${icon('arrowRight')}</button>` : ''}
        ${
          hideSidebar && onDevice && !isIframeMode()
            ? `<div class="on-device-badge on-device-badge--float">
          ${icon('shield')}
          <span>${t('Runs entirely on your device')}</span>
        </div>`
            : ''
        }
        ${
          hideSidebar
            ? `<div id="tool-content" role="${canvasRole}" aria-label="${escapeText(tview.history.canvasLabel())}"></div>`
            : `
        <div class="tool-canvas-outer" id="tool-canvas-outer">
          ${
            /* Visitor page: a real document, not a picture of one - no role="img"
                (its links must stay in the accessibility tree) and no fixed px
                frame (the page flows at viewport width, CSS owns the height). */ ''
          }
          <div class="tool-canvas" id="tool-canvas"${
            visitorPage
              ? ' style="width: 100%;"'
              : ` role="${canvasRole}" aria-label="${escapeText(tview.history.canvasLabel())}"
               style="width: ${nativeW}px; height: ${nativeH}px;"`
          }></div>
        </div>`
        }
      </div>
      ${
        (!hideSidebar || bareExport) && !exportUiEmpty && !visitorPage && !isIframeMode()
          ? `
        <div class="render-pill" id="render-pill" role="group" aria-label="${escapeText(t('Export and save'))}">
          <button type="button" class="render-pill-btn render-pill-get" id="render-fab" data-sfx="hydraulicOpen" aria-label="${escapeText(t('Export options'))}">
            <svg class="render-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
            <span>${t('Export')}</span>
          </button>
          ${
            canSaveSession
              ? `
          <span class="render-pill-sep" aria-hidden="true"></span>
          ${
            /* A quick save in place, like the export sheet's own Save. The "Save as…"
                dialog (a project, or a template) is on the export panel and the Design menu. */ ''
          }
          <button type="button" class="render-pill-btn render-pill-save" id="render-save" data-sfx="save" aria-label="${escapeText(t('Save'))}" title="${escapeText(t('Save'))}">
            <svg class="render-pill-icon render-pill-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            <span data-save-label>${t('Save')}</span>
          </button>`
              : ''
          }
        </div>
        <div class="export-overlay" id="export-overlay">
          <div class="export-overlay-scrim" data-export-close></div>
          ${
            /* data-canvas-keys="off": the canvas editor binds its bare-key verbs on
                `window`, so this sheet's own buttons were a live canvas surface - Delete
                on Download removed the selected box, the arrows nudged it. The attribute
                travels WITH the element the dock re-parents, so it covers the sheet
                docked in the right column and floating over the stage alike. */ ''
          }
          <div class="export-popup" role="dialog" aria-modal="true" data-canvas-keys="off" aria-label="${escapeText(t('Export'))}">
            <div class="export-popup-head">
              <span class="export-popup-title">${t('Export')}</span>
              ${closeButtonHtml({ className: 'export-popup-close', attrs: { 'data-export-close': true } })}
            </div>
            <div class="export-popup-body" id="export-popup-body"></div>
          </div>
        </div>
      `
          : ''
      }
    </div>
  `;

  // Entrance settle (plans/142): a tool mounts as one brief fade instead of an
  // instant cut. The worst measured transition was a full-bleed dark canvas
  // (countdown) arriving over a near-white page - ΔL 0.90 with no easing. Armed
  // synchronously with the innerHTML above (view-enter.ts contract) so the first
  // paint already carries the hidden `from` state; reduced motion (OS or app
  // pref) skips arming entirely and renders instantly. The animated nodes are
  // the sidebar and the STAGE WRAPPER - never #tool-canvas itself, whose paint
  // is the user's artwork and is shared with the export path.
  armViewEnter(viewEl, '#tool-sidebar, .tool-stage');

  const canvasScope = hideSidebar ? '#tool-content' : '#tool-canvas'; tview.canvasScope = canvasScope;

  // Chromeless editors own their on-canvas affordances; ordinary tools get a focus hint.
  const focusHint = chromeless ? '' : `
[data-pose-rig] [data-pose-joint] { touch-action: none; cursor: grab; }
[data-pose-rig] [data-pose-gaze] { touch-action: none; cursor: move; }
[data-pose-orbit] { touch-action: none; }
[data-pose-view] { cursor: grab; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
[data-pose-held] :is(image, [data-pose-words], [data-pose-plane]) { visibility: hidden; }
[data-canvas-input]:not([data-canvas-fixed]) { cursor: pointer; }
[data-canvas-input]:not([data-canvas-fixed]):hover { outline: 2px dashed rgba(128,128,128,0.35); outline-offset: 3px; border-radius: 2px; }`; tview.focusHint = focusHint;
  const styleEl = mountScopedStyle(`${tview.tool.styles ?? ''}${focusHint}`, canvasScope); tview.styleEl = styleEl;
  // A tool that sets its own fonts draws a script they lack in the same fallback font on
  // the page as in its export (lib/fallback-slots.ts). The CSSOM only: the text stays.
  addFallbackSlots(styleEl.sheet);

  const layout = viewEl.querySelector<HTMLElement>('#tool-layout')!; tview.layout = layout;
  const inputsEl = viewEl.querySelector<PanelEl>('#tool-inputs'); tview.inputsEl = inputsEl;
  const canvasEl = hideSidebar ? null : viewEl.querySelector<HTMLElement>('#tool-canvas'); tview.canvasEl = canvasEl;
  // Measure the editor normally, but reveal its content only after chrome and the
  // first clean template paint have supplied the artboard fit target.
  tview.initialCanvasPending = !!(designChrome && canvasEl);
  if (tview.initialCanvasPending) canvasEl!.style.visibility = 'hidden';
  const outerEl = hideSidebar ? null : viewEl.querySelector<HTMLElement>('#tool-canvas-outer'); tview.outerEl = outerEl as ToolViewCtx['outerEl'];
  const contentEl = (hideSidebar ? viewEl.querySelector<HTMLElement>('#tool-content') : canvasEl)!; tview.contentEl = contentEl;
  // The node the export/thumbnail actions target. Normally the fixed render canvas;
  // a bareExport full-bleed tool has no #tool-canvas, so it's the mounted #tool-content
  // (whose [data-export-root] mirror exportTargetNode then retargets). Non-null wherever
  // export is offered, unlike canvasEl which is null for every hideSidebar layout.
  const exportSourceNode = bareExport ? contentEl : canvasEl; tview.exportSourceNode = exportSourceNode;

  // Shell chrome a full-bleed tool can host INSIDE its own top toolbar via
  // [data-shell-slot] hooks: the render/export control. Re-applied after each
  // template paint (paint() swaps innerHTML, recreating the empty slots).
  // The theme slot ([data-shell-slot="theme"]) is retired (2026-08-27, Andy):
  // full-bleed utilities now dock the consolidated profile menu top-right - theme,
  // sound/Neurospicy and Language all live inside it - so the standalone toggle
  // would be a duplicate control. Tools that still author the slot get an empty
  // span, which renders nothing.
  tview.placeRenderPill = null;
}

export function wireFilmstrip(tview: ToolViewCtx): void {
  const { bakedLost, contentEl, dropped, madeWith, runtime, unresolved, viewEl } = tview;
  // Slide-sorter filmstrip for paged tools - mounted lazily on the first paint (below),
  // refreshed on each re-render, and torn down with the view. See lib/page-filmstrip.ts.
  tview.filmstrip = null;
  // Interactive tools (gradient, street-map) commit canvas edits through
  // this per-canvas channel bound to the one runtime; the marker persists across
  // every innerHTML paint. (The legacy global-sidebar-poke path stays as their
  // fallback for offscreen export, where no canvas is mounted.)
  attachCanvasCommit(contentEl, runtime);
  offerViewControls(tview);
  // Inject the brand's semantic colour slots (--brand-primary, --brand-surface,
  // …) from the active tokens onto the canvas root, so templates can consume
  // `var(--brand-primary, <fallback>)`. Like the token-sourced swatches above
  // (setSwatches), this is best-effort and non-blocking for the interactive
  // mount: a missing tokens doc leaves the template fallbacks in charge. The
  // promise IS captured, though - the deep-link auto-export/copy/preview paths
  // await it (raced with a short cap so a stalled tokens fetch can't hold up a
  // capture beyond quiescence) so a `?export=` capture doesn't race the tokens
  // fetch and ship fallback colours. Namespaced --brand-* so the vars can never
  // collide with the shell's :root shadcn HSL triples (see brand-vars.ts).
  // The document's own theme (plan 291 W4) scopes these vars, as it scopes the
  // runtime's token reads: a reopened session's `__tokenSelection` is in the runtime
  // but not yet in the address, and the address form `/design?…` carries no hash for
  // the token bridge to read. Its selection goes into the address here as well.
  // The colour field's swatches were read before the runtime existed, under the
  // address as it was; when the address moves to the document's choice here (a
  // reopened session, or a tool whose `tokenAxes` pinned a group) they are read again.
  if (syncThemesRoute(runtime.tokenSelection)) {
    void refreshThemeSwatches(themedHost(tview.host, runtime.tokenSelection), viewEl, { setSwatches, refreshSwatches }).catch(() => { /* keep the swatches read at mount */ });
  }
  const brandVarsReady: Promise<unknown> = Promise.race([
    applyBrandVars(contentEl, themedHost(tview.host, runtime.tokenSelection)),
    new Promise<void>((resolve) => setTimeout(resolve, 3000)),
  ]).catch(() => {
    /* cosmetic - never block a mount or fail an export on brand vars */
  }); tview.brandVarsReady = brandVarsReady;
  // The document's theme choices (plans/319 A4): ONE controller per mount. The
  // sidebar's Design system section mounts on it here, and the Design inspector's
  // Document section (session.ts) subscribes to the same object, so the two can
  // never show different choices. A switch moves the runtime, the address, the
  // canvas variables, the colour field's swatches and the saved session together.
  // A group is offered only when switching it changes what this tool draws
  // (plans/319 decision 9), so the controller is told what the tool reads, and told
  // again when an edit links or unlinks a colour.
  const documentTheme = createDocumentThemeController({
    runtime, host: tview.host, canvas: () => tview.contentEl ?? null,
    tokenAxes: tview.tool.manifest.tokenAxes ?? null,
    usage: toolTokenUsage(tview.tool, runtime.getModel()),
    markDirty: () => { tview.session.markUserDirty(); tview.session.syncUrl(); },
    refresh: (themed) => refreshThemeSwatches(themed, viewEl, { setSwatches, refreshSwatches }),
    previewSelection: createThemeComparePreviewer({
      host: tview.host,
      manifest: tview.tool.manifest,
      runtime,
      canvas: () => tview.canvasEl ?? tview.contentEl ?? null,
      stage: () => tview.stageEl ?? null,
      actions: () => tview.actionsEl ?? null,
    }),
  }); tview.documentTheme = documentTheme;
  const stopUsage = trackToolTokenUsage(documentTheme, tview.tool, runtime);
  const hint = (tview.tool.manifest.render as { initialAppearance?: InitialAppearance } | undefined)?.initialAppearance;
  if (hint && tview.allowInitialAppearance) {
    tview.mountLifecycle.add('initial appearance', suggestAppearance(documentTheme, runtime, hint));
  }
  // A workspace template that keeps its colourway and mode offers neither, with no
  // note: what cannot change is simply not offered (lib/workspace-templates.ts).
  setCurrentPiece(runtime);
  tview.mountLifecycle.add('current piece', () => { if (currentPiece() === runtime) setCurrentPiece(null); });
  let kitLineVisible = (): boolean => false;
  let memberLineVisible = (): boolean => false;
  let commLineVisible = (): boolean => false;
  const themeSection: { refresh?(): void; destroy(): void } = tview.templateFixedTheme ? { destroy: () => {} } : mountThemeSection({ root: viewEl, controller: documentTheme,
    after: (tview.tool.manifest.render as { themeChoicesAfter?: string } | undefined)?.themeChoicesAfter,
    extraVisible: () => kitLineVisible() || memberLineVisible() || commLineVisible() });
  tview.mountLifecycle.add('document theme', () => { stopUsage(); themeSection.destroy(); documentTheme.dispose(); });
  if (!tview.templateFixedTheme) {
    void import('./comm-line.ts').then(({ mountCommLine }) => {
      if (!viewEl.isConnected) return;
      const commLine = mountCommLine({
        root: viewEl,
        host: tview.host,
        runtime,
        markDirty: () => { tview.session.markUserDirty(); tview.session.syncUrl(); },
        refreshSection: () => themeSection.refresh?.(),
      });
      commLineVisible = () => commLine.visible();
      themeSection.refresh?.();
      tview.mountLifecycle.add('communication kind', () => commLine.destroy());
    });
    void import('./member-line.ts').then(({ mountMemberLine }) => {
      if (!viewEl.isConnected) return;
      const memberLine = mountMemberLine({
        root: viewEl,
        host: tview.host,
        runtime,
        documentTheme,
        markDirty: () => { tview.session.markUserDirty(); tview.session.syncUrl(); },
        refreshSection: () => themeSection.refresh?.(),
      });
      memberLineVisible = () => memberLine.visible();
      themeSection.refresh?.();
      tview.mountLifecycle.add('brand member', () => memberLine.destroy());
    });
  }
  // The partner kit this piece carries as a guest (plans/82 M8): its line heads the Design
  // system section for a programme member only. The line and the kit reader load only when
  // the piece opened with a kit or the person's company has one (views/tool/partner-kit-line.ts).
  const openingKit = readPartnerKitAttachment(tview.initialValues.__partnerKit);
  if (openingKit || partnerKitOffer()) {
    void import('./partner-kit-line.ts').then(({ mountPartnerKitLine }) => {
      if (!viewEl.isConnected) return;
      const line = mountPartnerKitLine({ root: viewEl, host: tview.host, runtime, attachment: openingKit,
        markDirty: () => { tview.session.markUserDirty(); tview.session.syncUrl(); },
        refreshSection: () => themeSection.refresh?.() });
      kitLineVisible = () => line.visible();
      themeSection.refresh?.();
      tview.mountLifecycle.add('partner kit', () => line.destroy());
    });
  }
  // Always present in the template (both layouts render #tool-stage), so treat it
  // as non-null - mirrors mountTool's unguarded uses (ro.observe, fitCanvas, …).
  const stageEl = viewEl.querySelector<HTMLElement>('#tool-stage')!; tview.stageEl = stageEl;

  // Sidebar tools use the shared header controls; Design supplies its top bar.
  const backRow = viewEl.querySelector<HTMLElement>('.sidebar-back-row'); tview.backRow = backRow as ToolViewCtx['backRow'];
  if (backRow) {
    tview.historyControls = mountUndoControls(backRow, tview.history.undoHistory, tview.history.redoHistory);
    tview.history.refreshHistoryUI();
    if (!backRow.querySelector('[data-spotlight-open]')) {
      backRow.appendChild(createSearchFab({ className: 'history-btn tool-search-btn' }));
    }

  }

  const trigger = viewEl.querySelector<HTMLButtonElement>('#tool-menu-trigger');
  const commands = viewEl.querySelector<HTMLElement>('#sidebar-tool-commands');
  if (trigger && commands) {
    const buttons = [...commands.querySelectorAll<HTMLButtonElement>('button')];
    commands.querySelector('[data-tool-assets]')?.addEventListener('click', toggleAssetsShelf);
    const menu = mountBodyPopover(trigger, panel => {
      trigger.setAttribute('aria-expanded', 'true');
      panel.append(...buttons);
      panel.addEventListener('click', event => {
        if ((event.target as Element).closest('button')) menu.close(true);
      }, true);
      return buttons.find(button => !button.hidden && !button.disabled);
    }, {
      className: 'folder-menu ctx-menu',
      ariaLabel: t('More actions'),
      menuNavigation: true,
      onClose: () => commands.append(...buttons),
    });
    trigger.addEventListener('click', () => menu.isOpen() ? menu.close(true) : menu.open());
    tview.mountLifecycle.add('tool actions menu', () => menu.close());
  }

  if (tview.designChrome) {
    tview.designPreferences = {
      themeToggle: createThemeToggle(tview.host),
      soundToggle: createSoundToggle(tview.host as unknown as Parameters<typeof createSoundToggle>[0]),
    };
  }
  // The same avatar opens the profile menu on the canvas and in the dock.
  const profileToggle = createProfileControl(
    tview.host as unknown as Parameters<typeof createProfileControl>[0],
    { className: 'stage-nav-profile' }
  ); tview.profileToggle = profileToggle;

  // Removed-image notice: announce it (live region) and let the user dismiss it.
  if (dropped.length) {
    const modelField = missingModelField(tview);
    announce(
      [
        modelField
          ? tRaw('The 3D model is missing. Choose the original file in {field} to restore the scene.', { field: modelField })
          : unresolved.length
          ? tRaw(
              'An image used in this saved design is no longer available; the {fields} {were} left blank.',
              {
                fields: unresolved.map((d) => d.label).join(', '),
                were: tview.history.fieldsWere(unresolved.length),
              }
            )
          : '',
        bakedLost.length
          ? tRaw("A frozen image's data was missing; the {fields} {were} left blank.", {
              fields: bakedLost.map((d) => d.label).join(', '),
              were: tview.history.fieldsWere(bakedLost.length),
            })
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      { assertive: true }
    );
    viewEl
      .querySelector('#dropped-assets-dismiss')
      ?.addEventListener('click', () => viewEl.querySelector('#dropped-assets-notice')?.remove());
  }
  viewEl
    .querySelector('#capture-hint-dismiss')
    ?.addEventListener('click', () => viewEl.querySelector('#capture-hint-notice')?.remove());
  viewEl
    .querySelector('#made-with-dismiss')
    ?.addEventListener('click', () => viewEl.querySelector('#made-with-notice')?.remove());
  const useMadeWith = async (tab: boolean): Promise<void> => {
    if (!madeWith) return;
    const { switchDesignSystem } = await import('../../lib/design-system/switch.ts');
    // The person asked for this session under its own design system: switch, then
    // remount this very route so the render is born with it (a just-opened saved
    // session holds no unsaved work yet).
    await switchDesignSystem(
      tview.host as unknown as Parameters<typeof switchDesignSystem>[0],
      madeWith.id,
      { noRemount: true, tab }
    );
    window.dispatchEvent(new Event('lolly:remount'));
  };
  viewEl.querySelector('#made-with-tab')?.addEventListener('click', () => { void useMadeWith(true); });
  viewEl.querySelector('#made-with-switch')?.addEventListener('click', () => { void useMadeWith(false); });
}

export function wireStageZoom(tview: ToolViewCtx): void {
  const { dragHandle, fullscreenToggle, fullscreenToggleFloat, layout, openWidth, showAside, sidebarEl, sidebarOpen } = tview;
  // Canvas pan/zoom handle for the stage, assigned once the canvas is wired
  // (see setupStageNav below). Reset whenever the stage is resized by a
  // sidebar toggle so the preview returns to a clean fit.
  tview.stageZoom = null;
  tview.poseTurn = null;
  // The Design mark menu lives on the free-canvas handle, which mounts after the stage
  // nav; the docked HUD's swirl reaches it through this late-bound slot.
  tview.onFocusRect = null;

  if (showAside) {
    fullscreenToggle!.addEventListener('click', () => {
      const opening = layout.dataset.sidebar !== 'open';
      tview.stageLayout.setSidebarWidth(opening ? tview.stageLayout.getRestoreWidth() : 0);
      tview.stageLayout.updateFullParam(!opening);
      tview.stageZoom?.reset();
      setTimeout(tview.stageLayout.fitCanvas, 220);
    });

    // Absent in a framed tool (`?iframe`), which has no chrome to expand.
    fullscreenToggleFloat?.addEventListener('click', () => {
      tview.stageLayout.setSidebarWidth(tview.stageLayout.getRestoreWidth());
      tview.stageLayout.updateFullParam(false);
      tview.stageZoom?.reset();
      setTimeout(tview.stageLayout.fitCanvas, 220);
    });

    // Drag to resize
    {
      let dragging = false;
      let startX = 0;
      let startW = 0;

      dragHandle!.addEventListener('pointerdown', (e) => {
        dragging = true;
        startX = e.clientX;
        startW = sidebarEl!.getBoundingClientRect().width;
        sidebarEl!.classList.add('is-dragging');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        dragHandle!.setPointerCapture(e.pointerId);
      });

      dragHandle!.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const w = Math.min(600, Math.max(0, startW + (e.clientX - startX)));
        tview.stageLayout.setSidebarWidth(w, false);
      });

      dragHandle!.addEventListener('pointerup', () => {
        if (!dragging) return;
        dragging = false;
        sidebarEl!.classList.remove('is-dragging');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        tview.stageLayout.setSidebarWidth(sidebarEl!.getBoundingClientRect().width);
        tview.stageLayout.fitCanvas();
      });
    }

    // Apply saved/initial width without triggering a save
    tview.stageLayout.setSidebarWidth(sidebarOpen ? openWidth : 0, false);

    // Two panes (lib/split-panes.ts): on a foldable or a near-square touch screen the
    // sidebar is the control pane and the stage the canvas pane, with the hinge as the
    // divider. Nothing is re-mounted when the layout changes; the panes are placed by
    // styles/parts/split.css from the custom properties the module writes. Design has
    // its own control pane (the docked inspector), so it mounts its split in free-canvas.
    if (!tview.designChrome && sidebarEl) {
      const split = mountSplitView({ id: 'tool', host: tview.host });
      const swap = split.swapButton();
      sidebarEl.querySelector('.sidebar-back-row')?.append(swap);
      tview.mountLifecycle.add('split panes', () => split.destroy());
    }

    // `\` hides and shows the side panels, the same key Design uses to clear its
    // chrome (free-canvas/keys.ts onPreviewKey). It only fires while nothing is
    // being typed into, so a backslash in a field stays a backslash, and it waits
    // for any open dialog. Hiding also closes an open export panel. Desktop only:
    // on a phone the sidebar is the bottom sheet, which has its own grip.
    // The phone layout, not the raw width: a 626px foldable in two panes has no sheet.
    const mqPhone = phoneLayoutQuery();
    const onPanelKey = (e: KeyboardEvent): void => {
      if (e.key !== '\\' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (mqPhone.matches || isTypingTarget() || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      const hiding = layout.dataset.sidebar === 'open';
      if (hiding && layout.classList.contains('export-open')) {
        layout.querySelector<HTMLElement>('[data-export-close]')?.click();
      }
      fullscreenToggle!.click();
      announce(hiding ? t('Side panels hidden. Press \\ to show them.') : t('Side panels shown.'));
    };
    document.addEventListener('keydown', onPanelKey);
    tview.panelKeyTeardown = () => document.removeEventListener('keydown', onPanelKey);
  }
}

/** Responsive canvas observers, multi-page canvases and presence chrome. */
export async function wireCanvas(tview: ToolViewCtx): Promise<void> {
  const { actionsEl, bareExport, canvasEl, chromeless, collab, contentEl, designChrome, editorLayout, hideSidebar, inputsEl, isFull, layout, libraryHost, mountLifecycle, nativeW, outerEl, pagedDoc, profileToggle, runtime, sheetGrip, showExportPanel, shutter, sidebarEl, slot, stageEl, styleEl, toolId, viewEl, visitorPage } = tview;
  // The stage resized, so the canvas re-fits - and every remote focus ring and
  // cursor was anchored from rects that just moved. `collabReanchor` is null unless
  // a collab is live, so this stays the one-call observer it has always been.
  // Fitting can change the observed stage's padding on compact screens. Defer
  // those writes so WebKit can finish delivering this batch of resize entries.
  let resizeFrame = 0;
  const ro = new ResizeObserver(() => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      tview.stageLayout.refitStage();
      tview.collabReanchor?.();
    });
  }); tview.ro = ro;
  ro.observe(stageEl);
  tview.stageLayout.fitCanvas();
  if (canvasEl) canvasEl.addEventListener('canvas-resize', tview.stageLayout.refitStage);

  // A tool with a live canvas stage (its own preview, a sidebar, not a paged document or
  // the visitor page). These are the tools that consolidate their right-hand chrome into
  // the one edge-dock column - the HUD follows the sidebar and the export sheet opens in it
  // - so the right side reads like the Design editor's (Andy, 2026-09-07). Computed once
  // because the stage-nav mount (below) and the export-panel wiring (further down, outside
  // this block) both need it.
  // A framed tool (`?iframe`) has no stage chrome: no zoom HUD and no pan or zoom
  // gestures, so the canvas simply fits the frame.
  const canvasStage = !!(stageEl && !hideSidebar && !visitorPage && !isIframeMode() && outerEl && canvasEl && !pagedDoc); tview.canvasStage = canvasStage;

  // Canvas navigation - one module for both pointer types. Touch gets pinch-zoom +
  // drag-pan; desktop gets trackpad-native zoom/pan (Cmd/Ctrl-wheel & pinch zoom
  // about the cursor, Space/middle-drag pan, 0/1/+/- keys) plus a Fit/% HUD.
  if (canvasStage) {
    // The other direction of the `fc-focus-rect` seam (plan 179 C5): the stage ASKS the
    // overlay for a rect worth framing - the union of the document's artboards for Fit,
    // the selection's AABB for Shift+2. The dispatch is synchronous, so the answer is on
    // `detail.rect` by the time it returns; with no overlay mounted (every tool but the
    // canvas editors) or no artboards in the document it stays null, and Fit then does
    // exactly what it always did.
    const askRect =
      (what: 'content' | 'selection' | 'active') =>
      (): { x: number; y: number; w: number; h: number } | null => {
        const detail: {
          what: string;
          rect: { x: number; y: number; w: number; h: number } | null;
        } = { what, rect: null };
        try {
          stageEl.dispatchEvent(new CustomEvent('fc-query-rect', { detail }));
        } catch {
          return null;
        }
        return detail.rect;
      };
    const contentRect = askRect('content');
    // Fit uses the current layout, including the space left by the mobile sheet.
    // Desktop Design keeps one set of zoom controls visible. They live in the right
    // dock when open, and in the top bar when closed. Compact Design uses the picker.
    tview.stageZoom = setupStageNav(
      stageEl,
      outerEl,
      canvasEl,
      nativeW,
      tview.stageLayout.fitCanvas,
      profileToggle,
      {
        contentRect,
        activeRect: askRect('active'),
        selectionRect: askRect('selection'),
        hud: !designChrome,
        editorLayout: !!designChrome,
        // Every OTHER canvas tool (Timezone, Darkroom, …) consolidates the HUD into the
        // one right column too - the pill stays visible when undocked, but rides into the
        // column as the compact bar whenever a full panel is docked there. Andy 2026-09-07.
        autoDockHud: !designChrome,
      }
    );
    const zoom = tview.stageZoom;
    tview.mountLifecycle.add('peer viewport', mountPeerViewport(tview.runtime, stageEl, canvasEl, zoom));
    tview.mountLifecycle.add('viewport URL', mountViewAddress(zoom, stageEl));
    // `data-fc-moving` on the stage while the view moves, so the compositor scales the
    // last raster instead of re-rastering every layer (lib/stage-lod.ts, editor.css).
    tview.mountLifecycle.add('stage motion', mountStageMotion(zoom, stageEl));
    const linkedView = tview.urlFlags.get('_view');
    if (linkedView && !designChrome) requestAnimationFrame(() => {
      if (!viewEl.isConnected) return;
      try { zoom.applyView(JSON.parse(linkedView)); } catch { /* unreadable viewport */ }
    });
    // The Artboards navigator (free-canvas) asks the stage to frame one artboard by
    // dispatching `fc-focus-rect` with the frame's native rect - the overlay never
    // touches the pan/zoom transform itself. Wired here because only tool.ts holds the
    // StageNav handle; torn down with the view in _cleanup below.
    tview.onFocusRect = (e: Event): void => {
      const d = (e as CustomEvent<{ x: number; y: number; w: number; h: number; viewport?: { x: number; y: number; w: number; h: number } }>).detail;
      if (d?.viewport) tview.stageZoom?.revealRect?.(d, d.viewport);
      else if (d) tview.stageZoom?.focusRect(d.x, d.y, d.w, d.h);
    };
    stageEl.addEventListener('fc-focus-rect', tview.onFocusRect);
  } else if (stageEl && pagedDoc) {
    // Paged documents scroll natively. Keep the profile menu within reach.
    const hud = document.createElement('div');
    hud.className = 'stage-nav stage-nav--chrome';
    hud.append(profileToggle);
    stageEl.appendChild(hud);
  } else if (hideSidebar && !visitorPage && !isFull) {
    // Full-bleed utility (is-bare): no zoom HUD, but the consolidated profile menu
    // (theme, sound/Neurospicy, Language, Settings) docks top-right in the reserved
    // chrome strip - the mirror of the back pill's top-left pin, reusing the main
    // views' .gallery-topright cluster (chrome layer, globally loaded). This replaces
    // the standalone theme toggle these tools used to host in their own toolbars.
    // Appended to the layout so the view's innerHTML swap tears it down; the menu
    // popover itself already closes on any navigation (NAV_EVENTS).
    const cluster = document.createElement('div');
    cluster.className = 'gallery-topright';
    cluster.appendChild(createSearchFab());
    cluster.appendChild(
      createProfileControl(tview.host as unknown as Parameters<typeof createProfileControl>[0])
    );
    layout.appendChild(cluster);
  }

  // ── Live collab: presence chrome (plan 100 section 4.6, section 5) ───────────────────────
  //
  // The ONE place a mounted tool becomes a collab, and the only place in this view
  // that knows presence exists. It is DEAD in this repo: nothing registers a session
  // source (lib/collab-session-source.ts), so `acquireCollabSession` returns null
  // having allocated nothing, the presence chunk is never fetched, no node is
  // created, no listener or timer is armed, and the mount stays byte-identical to
  // the single-player one it has always been.
  //
  // It sits HERE, and not beside the op plumbing it belongs to (search "Live collab
  // (plan 100 section 5)"), for two reasons that are both about the DOM: presence is chrome,
  // so it needs the stage, the render surface and the sidebar root, which the view's
  // innerHTML only creates further up; and the pill shares the stage's top-inline-end
  // lane with the zoom HUD, so it can only measure what it is clearing after
  // setupStageNav has built it.
  //
  // The composition itself lives in ./tool-collab.ts - see that file's header for why
  // it is a module rather than a hundred lines here (it is the half of this that can
  // actually be tested, and the half that must not ride the tool chunk).
  const collabHandle = acquireCollabSession(tview.tool.manifest.id, slot ?? null); tview.collabHandle = collabHandle;
  if (collabHandle) {
    // ONE transport per mount. The plumbing attached at mount time talks to whatever
    // `canvas-sync-provider` holds; the session attaches its OWN against this handle's
    // adapter (and wraps it for an observer's role, which the bare plumbing cannot
    // know about). Two attachments over one adapter would emit every local edit
    // twice, so the session's is the one that survives. `detach()` is idempotent, so
    // _cleanup calling it again later is free.
    collab?.detach();

    // The teardown holder is armed BEFORE the await, which is the whole reason this
    // shape is not a plain `const collab = await …`. A navigation during the import
    // (or during the token read behind it) runs _cleanup while nothing is mounted
    // yet: `aborted` latches, and the composition that arrives a moment later is torn
    // straight back down instead of taking over a view that is already gone - with
    // its presence heartbeat running, in a detached tree, forever.
    let mounted: ToolCollab | null = null;
    let aborted = false;
    tview.collabTeardown = () => {
      aborted = true;
      tview.collabReanchor = null;
      mounted?.teardown();
      mounted = null;
    };
    try {
      const { mountToolCollab } = await import('../tool-collab.ts');
      const built = await mountToolCollab({
        handle: collabHandle,
        runtime,
        toolManifest: tview.tool.manifest,
        host: tview.host,
        // Where a RECEIVED beam arrives (the same object as `host` unless this mount is an
        // acceptor's), and the export bar's `__export_*` markers, read at press time so a
        // beamed session reopens at the size, unit, DPI and profile it was sent at rather
        // than at tool defaults. `actionsApi` is built further down; both are closures, so
        // neither is read until the human presses send.
        libraryHost,
        exportSettings: () => { const { actionsApi } = tview; return actionsApi?.sessionState?.() ?? null; },
        // The stage hosts the pill and the overlay layer; the render surface is
        // passed to be MEASURED and never written to, which is what keeps an export
        // byte-identical whether or not anyone is watching (section 4.6, section 8).
        stage: stageEl,
        canvas: contentEl,
        sidebar: inputsEl,
      });
      if (aborted) built.teardown();
      else {
        mounted = built;
        tview.collabReanchor = () => built.reanchor();
      }
    } catch (e) {
      // A presence stack that fails to load costs the user their collab, never their
      // tool: the transport is closed and the mount carries on single-player.
      console.warn('[lolly:collab] presence failed to mount', e);
      tview.collabTeardown = null;
      try {
        collabHandle.close();
      } catch {
        /* the transport's failure is not the view's */
      }
    }
  }

  // Mobile (≤640px): the sidebar becomes a top-anchored controls panel with the
  // grip on its bottom edge; the preview fills below. Dragging the grip down grows
  // the controls (grip tracks the finger), releasing snaps to peek/half/full, and
  // the preview re-fits to whatever space the panel leaves.
  if (!hideSidebar && !isIframeMode() && sheetGrip && sidebarEl) {
    // The preview is a static backdrop the sheet slides over, so half/full snaps
    // leave it untouched. But collapsing to peek (grip dragged to the top) vacates
    // most of the screen - re-fit there so the canvas grows into the freed space.
    // fitCanvas no-ops if the user has zoomed/panned, so this only fires at Fit.
    // Wait out the 0.34s height settle so it measures the final sheet position.
    const sheet = setupMobileSheet(layout, sidebarEl, sheetGrip, {
      excludeTopPadding: true,
      onChange: (snap) => {
        // A paged or web-page surface scrolls under the sheet's edge, so it follows every snap.
        if (snap === 'peek' || tview.pagedDoc) setTimeout(tview.stageLayout.fitCanvas, 360);
        if (snap) tview.refreshViewControls?.();
      },
    });
    tview.controlsSheet = sheet;
    // A warning under an input the sheet is not showing gets one chip on the sheet's edge.
    mountSheetNoticeChip({ layout, sidebar: sidebarEl, sheet });
  }

  // Collapse the export/actions panel behind a "Render" button on BOTH mobile and
  // desktop: the wired #tool-actions node moves into the popup (its listeners
  // survive the move). Mobile presents it as a full-screen sheet; desktop as a
  // non-modal panel anchored to the sidebar bottom - pure CSS difference (app.css).
  tview.exportTeardown = null;
  // The image-framing overlay's unsubscribe (plans/148). Null unless the tool
  // declares a framing control; torn down with the view like the export chrome.
  tview.framingTeardown = null;
  // The "Save" half of the render pill - assigned just below, but declared out here
  // so the dirty-state helpers (markSessionDirty / markSessionSaved, defined later)
  // can flash and clear it from the input-change chokepoint.
  tview.renderSaveBtn = null;
  const renderPill = viewEl.querySelector<HTMLElement>('#render-pill'); tview.renderPill = renderPill;
  // The share-link meter (plan 115 P1), drawn inside the Share buttons: the share-link cost
  // of the current edit (reads the P0 cost model, never the address bar). Only its toast is
  // markup here, and only where links are shared at all; the instance is created in setup,
  // the holder is declared here so syncUrl + _cleanup (both above that point) can see it.
  const shareToastEl = viewEl.querySelector<HTMLElement>('#share-meter-toast'); tview.shareToastEl = shareToastEl;
  tview.urlGauge = null;
  const renderFab = viewEl.querySelector<HTMLButtonElement>('#render-fab'); tview.renderFab = renderFab as ToolViewCtx['renderFab']; // the "Export" half (opens export)
  tview.renderSaveBtn = viewEl.querySelector<HTMLButtonElement>('#render-save'); // the "Save" half (outer-scoped)
  const exportOverlay = viewEl.querySelector<HTMLElement>('#export-overlay'); tview.exportOverlay = exportOverlay as ToolViewCtx['exportOverlay'];
  const exportBody = viewEl.querySelector<HTMLElement>('#export-popup-body'); tview.exportBody = exportBody;
  if (
    (!hideSidebar || bareExport) &&
    renderFab &&
    exportOverlay &&
    exportBody &&
    actionsEl &&
    renderPill
  ) {
    // The phone layout, not the raw width: in two panes (split) the export panel rises
    // inside the control pane, non-modal, as it does on a desk.
    const mqMobile = phoneLayoutQuery();
    const exportPopup = exportOverlay.querySelector<HTMLElement>('.export-popup')!;
    // The export panel is modal ONLY on mobile, where it's a full bottom sheet over a
    // scrim. On desktop it's a NON-modal panel anchored to the sidebar bottom - the
    // inputs above and the resize handle must stay live (users routinely open Export,
    // then go back to editing before downloading), so we neither inert the background
    // nor trap Tab there. The markup hard-codes aria-modal; we correct it per
    // breakpoint here. applyModality reconciles inert + aria-modal with both the open
    // state and the current breakpoint, so it's safe to re-run on resize too.
    const isModal = (): boolean => mqMobile.matches;
    const applyModality = (): void => {
      const modal = layout.classList.contains('export-open') && isModal();
      for (const child of layout.children) {
        if (child !== exportOverlay) (child as HTMLElement).inert = modal; // pointer + Tab blocked behind the sheet
      }
      exportPopup.setAttribute('aria-modal', modal ? 'true' : 'false');
    };
    // `quiet` is the sheet leaving on its own (lib/export-panel-float.ts): it opened with
    // no sound and no focus move, and it closes the same way.
    const closeExport = ({ quiet = false }: { quiet?: boolean } = {}): void => {
      const { actionsApi } = tview;
      // A tab beside other panels in the right sidebar stays open while that sidebar is
      // on (lib/export-panel-float.ts); closing it there would only bring it straight back.
      if (isDocked('export') && dockedFullCount() > 1) return;
      const wasOpen = layout.classList.contains('export-open');
      // If edge-docked, undock first so the popup returns to its overlay and the
      // export-open removal actually hides it (docked, it lives outside the overlay).
      if (isDocked('export')) releaseDock('export');
      layout.classList.remove('export-open');
      if (!isIframeMode() && wasOpen) updateRouteParams({ options: null });
      renderFab.setAttribute('aria-expanded', 'false');
      actionsApi?.stopAudioPreview?.(); // silence any audio audition when the popup closes
      // The pneumatic 'pushhh' as the door seals shut - here (not on the close controls)
      // so every dismissal path (✕, scrim, Escape, flick-down) sounds it exactly once, and
      // only when a panel was actually open (defensive/duplicate closes stay silent). The
      // matching 'shhhht' open rides the trigger's data-sfx, which every open path clicks.
      if (wasOpen && !quiet) playSfx('hydraulicClose');
      // The mirror of 'lolly:export-open': anything showing a value the sheet also edits
      // has to re-read it on the way OUT too. The document name is the case that bit -
      // the sheet's Filename field and the design top bar's name field are two views of
      // one string, and a rename that was normalised or reverted as the sheet closed left
      // the bar showing the value the user no longer had.
      if (wasOpen) actionsEl.dispatchEvent(new CustomEvent('lolly:export-close'));
      applyModality(); // un-inert before returning focus to the trigger
      if (quiet) return;   // it never had focus, so focus stays where the person is working
      // Return focus to the trigger. In editor mode the render pill is hidden, so the
      // visible Export control is the real trigger: the design top bar's when it is
      // mounted (plan 179 M1 - it is the primary now), the rail icon otherwise.
      const focusTarget =
        (chromeless
          ? (viewEl.querySelector<HTMLElement>('[data-topbar="export"]') ??
            viewEl.querySelector<HTMLElement>('.fc-action-primary'))
          : null) ?? renderFab;
      focusTarget.focus();
    };
    // Subscribers to "the sheet just opened" - today only the float wiring below, which
    // uses it to put the sheet back in the right-hand column the user keeps it in.
    const exportOpenHooks = new Set<() => void>();
    const openExport = ({ focus = true }: { focus?: boolean } = {}): void => {
      layout.classList.add('export-open');
      if (!isIframeMode()) updateRouteParams({ options: '' });
      renderFab.setAttribute('aria-expanded', 'true');
      applyModality();
      // Let the panel refresh anything derived from live state (the auto
      // filename placeholder follows the inputs and the provenance toggles).
      actionsEl.dispatchEvent(new CustomEvent('lolly:export-open'));
      // …and tell the float wiring, which is where the sheet decides whether it belongs
      // in the one right-hand column. A plain event will not do: the actions panel is a
      // DESCENDANT of the popup, so an event fired on it never reaches a listener on the
      // popup, and the sheet has to be placed before focus moves into it.
      for (const cb of [...exportOpenHooks]) {
        try {
          cb();
        } catch (e) {
          console.error(e);
        }
      }
      // Move focus into the dialog (its close button) for keyboard/SR users - but
      // not when auto-opened from ?options on load, where grabbing focus is jarring.
      if (focus) exportOverlay.querySelector<HTMLElement>('.export-popup-close')?.focus();
    };
    // Actions live in the Render popup on every breakpoint. The Get|Save pill
    // lives INSIDE the sidebar on desktop (a centred footer) but must sit OUTSIDE
    // it on mobile, where it's a viewport FAB the sheet's overflow would clip.
    const placeActions = (): void => {
      if (actionsEl.parentElement !== exportBody) exportBody.appendChild(actionsEl);
      // A full-bleed tool can host the pill INSIDE its own toolbar via
      // [data-shell-slot="export"] (desktop). Otherwise: no sidebar in chromeless
      // modes → the pill floats over the stage (like mobile); else it docks under
      // the sidebar. The slot only exists once the template has painted, so this is
      // re-run from paint() via placeRenderPill below.
      const exportSlot = !mqMobile.matches
        ? contentEl.querySelector<HTMLElement>('[data-shell-slot="export"]')
        : null;
      const fabDest =
        exportSlot ?? (mqMobile.matches || chromeless || !sidebarEl ? layout : sidebarEl);
      if (renderPill.parentElement !== fabDest) fabDest.appendChild(renderPill);
    };
    tview.placeRenderPill = placeActions;
    renderFab.setAttribute('aria-haspopup', 'dialog');
    renderFab.setAttribute('aria-expanded', 'false');
    renderFab.addEventListener('click', () => openExport());
    exportOverlay
      .querySelectorAll('[data-export-close]')
      .forEach((el) => { el.addEventListener('click', () => closeExport()); });
    // Escape closes the export popup; Tab is wrapped so focus stays within the
    // sheet (a belt-and-braces companion to the inert background above - inert
    // alone can let Tab graze the browser chrome between the last and first stop).
    const onExportKey = (e: KeyboardEvent): void => {
      if (!layout.classList.contains('export-open')) return;
      if (e.key === 'Escape') {
        closeExport();
        return;
      }
      if (e.key !== 'Tab' || !isModal()) return; // only trap Tab in the modal (mobile) sheet
      const focusables = [
        ...exportOverlay.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ),
      ].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusables.length === 0) return;
      const first = focusables[0]!,
        last = focusables[focusables.length - 1]!;
      // Only wrap when focus is already at an edge of the popup - if it's elsewhere
      // (e.g. an auto-opened panel the user hasn't tabbed into yet) leave Tab alone.
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onExportKey);

    // Flick-down to dismiss the export popup - the same instinct as swiping a
    // bottom sheet away. The popup follows the finger; release past a threshold
    // (or a fast flick) closes the panel, otherwise it springs back. Drags from
    // the (scrollable) body only engage at the top, so the list still scrolls.
    let px = 0,
      py = 0,
      pdrag = false,
      pAxisLocked = false;
    const pvel = new DragVelocity();
    const popupStart = (e: TouchEvent): void => {
      pdrag = mqMobile.matches && e.touches.length === 1;
      pAxisLocked = false;
      // Never engage the flick-to-dismiss when the touch ends up on a scrubbable
      // control or horizontal slider - those controls own horizontal drags, so a
      // diagonal scrub must not also drag the sheet down.
      if (
        pdrag &&
        (e.target as HTMLElement).closest?.('[data-scrub], .custom-slider, .pill-slider, input[type="range"]')
      ) {
        pdrag = false;
      }
      if (pdrag && exportBody.contains(e.target as Node) && exportBody.scrollTop > 0) pdrag = false;
      if (!pdrag) return;
      px = e.touches[0]!.clientX;
      py = e.touches[0]!.clientY;
      pvel.reset(py, e.timeStamp);
    };
    const popupMove = (e: TouchEvent): void => {
      if (!pdrag) return;
      const touch = e.touches[0]!;
      const dx = touch.clientX - px;
      const dy = touch.clientY - py;
      if (!pAxisLocked) {
        if (Math.hypot(dx, dy) <= 6) return;
        if (Math.abs(dx) >= Math.abs(dy)) {
          pdrag = false;
          exportPopup.classList.remove('is-popup-dragging');
          exportPopup.style.transform = '';
          return;
        }
        pAxisLocked = true;
      }
      pvel.push(touch.clientY, e.timeStamp);
      if (dy <= 0) {
        exportPopup.style.transform = '';
        return;
      } // upward → ignore
      e.preventDefault(); // claim the gesture from scroll
      exportPopup.classList.add('is-popup-dragging');
      exportPopup.style.transform = `translateY(${dy}px)`;
    };
    const popupEnd = (e: TouchEvent): void => {
      if (!pdrag) return;
      pdrag = false;
      pAxisLocked = false;
      const dy = (e.changedTouches[0]?.clientY ?? py) - py;
      exportPopup.classList.remove('is-popup-dragging');
      exportPopup.style.transform = ''; // hand back to the CSS transition
      if (e.type === 'touchcancel') return;
      const threshold = Math.min(140, (exportPopup.offsetHeight || 420) * 0.32);
      const flick = pvel.read(e.timeStamp);
      if (dy > 0 && (dy >= threshold || (flick.dy > 18 && flick.dir === 1))) closeExport();
    };
    exportPopup.addEventListener('touchstart', popupStart, { passive: true });
    exportPopup.addEventListener('touchmove', popupMove, { passive: false });
    exportPopup.addEventListener('touchend', popupEnd, { passive: true });
    exportPopup.addEventListener('touchcancel', popupEnd, { passive: true });

    // Free-floating desktop behaviour: drag the head to move, grips to resize,
    // maximise to full height, dock to snap back - persisted per device. A "free"
    // layout (canvas/chromeless, no sidebar to dock under) opens floated. Mobile
    // keeps its bottom-sheet + flick-dismiss; the module no-ops under 641px.
    const exportHead = exportPopup.querySelector<HTMLElement>('.export-popup-head');
    const floatTeardown = exportHead
      ? wireExportPanelFloat({
          overlay: exportOverlay,
          popup: exportPopup,
          head: exportHead,
          usesSheet: () => mqMobile.matches || (!editorLayout && isSplitLayout()),
          freeLayout: chromeless || !sidebarEl,
          editorLayout,
          // Ordinary canvas tools open the export sheet in the one right column too, so the
          // right side matches the Design editor (Andy, 2026-09-07). editorLayout already
          // does this for Design, so only the non-editor canvas tools need the extra nudge.
          preferEdge: canvasStage && !editorLayout,
          isOpen: () => layout.classList.contains('export-open'),
          openQuietly: () => openExport({ focus: false }),
          closeQuietly: () => closeExport({ quiet: true }),
          onOpen: (cb) => {
            exportOpenHooks.add(cb);
            return () => {
              exportOpenHooks.delete(cb);
            };
          },
        })
      : null;

    placeActions();
    applyModality();
    // ?options share-links land with the export panel already open (no focus grab).
    if (showExportPanel) openExport({ focus: false });
    // A change of layout restyles the sheet from one look to the other, and its fade
    // and slide are for opening and closing. Played on a layout change, they showed the
    // closed sheet's scrim over the whole screen for a moment: a window narrowed past
    // 640px, a phone turned upright. The sheet takes its new look at once instead.
    const settleSheet = (): void => {
      for (const el of [exportOverlay, exportPopup]) {
        for (const anim of el.getAnimations?.() ?? []) if ('transitionProperty' in anim) anim.finish();
      }
    };
    const onBreakpoint = (): void => {
      placeActions();
      applyModality();
      settleSheet();
      // The layout is decided inside the resize event, ahead of the listeners that
      // move a docked sheet back to its overlay, and that move restyles the sheet
      // again. The frame that follows settles whatever they started, before any paint.
      requestAnimationFrame(settleSheet);
    };
    mqMobile.addEventListener('change', onBreakpoint);
    tview.exportTeardown = () => {
      mqMobile.removeEventListener('change', onBreakpoint);
      document.removeEventListener('keydown', onExportKey);
      floatTeardown?.();
    };
  }

  // Cleanup: remove injected <style>, disconnect observer, tear down canvas nav + export.
  viewEl._cleanup = () => {
    const { actionsApi } = tview;
    // Abort late continuations and release scope-owned resources before dismantling
    // the DOM they are allowed to address. The scope is idempotent and failure-isolated.
    mountLifecycle.dispose();
    window.removeEventListener('lolly:design-system-changed', tview.designSystem.onDesignSystemChanged);
    // Release the live camera FIRST and guarded: it's the one teardown step whose failure
    // leaves hardware running, and a throw anywhere in this teardown used to abort the whole
    // navigation (the scanner trap - see the router guard in main.ts). Idempotent, so the
    // ordered call below re-runs harmlessly.
    try {
      runtime.stopLive?.();
    } catch (e) {
      console.error('[tool] stopLive on teardown:', e);
    }
    tview.urlGauge?.dispose(); // clear the Share buttons' meter and take the toast down with the tool
    // FIRST, because everything below destroys the thing it reads. Starting a collab
    // remounts this tool through a route that cannot carry an uploaded asset, a picked
    // file, a long paragraph or the slot - so when (and only when) that remount is the
    // reason we are being torn down, the live model crosses in memory instead. The
    // predicate is three comparisons and no allocation, which is the whole cost every
    // ordinary teardown pays for this.
    // A mount replaced because its render settings changed (`render.when`) hands its
    // values over the same way (views/tool-render-mode.ts).
    if (willRemountForCollab(toolId) || willRemountForRender(toolId)) {
      const live: Record<string, unknown> = {};
      // `undefined` is skipped rather than carried: the carry is applied ON TOP of the
      // route, so a value the model does not hold would otherwise blank one the route
      // (or the resumed slot) did.
      for (const item of runtime.getModel())
        if (item.value !== undefined) live[item.id] = item.value;
      carryMountState(toolId, slot ?? null, live);
      carryRenderMount(toolId, slot ?? null, live, tview.dirtyParams);
    }
    // Latch first: the template chooser is un-awaited and outlives nothing else here,
    // so this is the ONLY thing that stops it landing on a torn-down runtime. Closing
    // takes the modal itself down with the view (it was never inside viewEl's subtree -
    // it's appended to document.body - so nothing below would otherwise touch it) and
    // resolves its promise blank; the latch then short-circuits the pick handler even
    // if a fetch already in flight resolves with a real (now-irrelevant) selection.
    tview.templatePickTornDown = true;
    tview.templatePickClose?.();
    tview.templatePickClose = null;
    runtime.stopLive?.(); // release the camera if a live session is running
    (tview.host.media as unknown as { armAnimSource?: (m: string | null) => void }).armAnimSource?.(null); // drop any armed anim source
    stopFrameFps(); // stop the dev fps meter if it was running
    runtime.stopMeter?.();
    runtime.cancelRecording?.(); // release the mic / abort any take
    runtime.destroy?.(); // release per-mount executor resources (a Worker-isolated tool's run)
    (stageEl as (HTMLElement & { _recordCleanup?: () => void }) | null)?._recordCleanup?.(); // viewfinder + timers
    (stageEl as (HTMLElement & { _animCleanup?: () => void }) | null)?._animCleanup?.(); // animation transport bar + its rAF poll
    actionsApi?.stopAudioPreview?.(); // a detached <audio> keeps playing - stop it on navigation
    stopSlotPreview(); // and the sidebar slot's own sound preview (also a detached <audio>)
    actionsApi?.dispose?.(); // unsubscribe the cost-authoring registry listener + tear down its extension
    tview.lottieModule?.destroyLottiePlayers(); // else animationManager ticks detached trees
    tview.videoModule?.destroyVideoPlayers(); // drop remembered <video> positions
    tview.vizModule?.destroyToolViz(); // else a WebGL2 context stays pinned per visited tool
    // The studio's canvas, its renderer and its controls stay until the markup has left.
    tview.studioModule?.destroyToolStudio(tview.contentEl, holdUntilGone(stageEl ?? tview.contentEl));
    if (tview.onFocusRect && stageEl) stageEl.removeEventListener('fc-focus-rect', tview.onFocusRect);
    // The markup outlives this teardown: it fades out in the cross-view layer, or stays
    // in place until the next tool has loaded. The sheet goes when the markup does.
    removeStyleWithMarkup(styleEl, viewEl.querySelector(tview.canvasScope));
    shutter.destroy();
    ro.disconnect();
    // A held step (the stage kit giving back its band) asks for a fit once the markup has
    // left; nothing is fitted after the teardown.
    canvasEl?.removeEventListener('canvas-resize', tview.stageLayout.refitStage);
    cancelAnimationFrame(resizeFrame);
    tview.stageZoom?.destroy();
    tview.exportTeardown?.();
    tview.panelKeyTeardown?.();
    tview.panelKeyTeardown = null;
    tview.framingTeardown?.();
    tview.framingTeardown = null; // framing overlay: listeners + its layer
    tview.canvasRoleStop?.();
    tview.canvasRoleStop = null;
    tview.filmstrip?.destroy(holdUntilGone(stageEl ?? tview.contentEl)); // the rail stays while the page fades
    window.removeEventListener('keydown', tview.history.onHistoryKey);
    // Presence chrome first, transport last: the pill/rings/cursors come down, then
    // the session says goodbye and closes the channel (see the block's own note).
    // Null unless a collab was live, and idempotent when it was.
    tview.collabTeardown?.();
    tview.collabTeardown = null;
    collab?.detach(); // restore the un-wrapped setInput; drop any queued remote ops
    // The team-session id belongs to THIS mount and dies with it: the Share dialog can be
    // opened again from the Projects view over a LOCAL session of the same tool, and an
    // origin that outlived its mount would key a room on the wrong session. A remount
    // (the collab adoption path) re-earns it or does without - it is never resurrected.
    releaseTeamSessionOrigin();
    clearTimeout(tview.historyToastTimer);
    tview.historyToastEl?.remove();
    if (tview.rafId) {
      cancelAnimationFrame(tview.rafId);
      tview.rafId = 0;
    }
    // Everything renderInputs parked outside the sidebar's subtree - the document-
    // level capture dismissers + body-mounted flatpickr calendars - in one call, so
    // a detached sidebar tree isn't pinned alive across tool navigation.
    inputsEl?._inputsDispose?.();
    // The export popup (actionsEl) wires its own help tip for the C2PA card
    // (renderActions, not renderInputs - outside the disposer's remit).
    if (actionsEl?._helpTipDismiss)
      document.removeEventListener('click', actionsEl._helpTipDismiss, true);
    tview.openGuide?.close();
    tview.openGuide = null;
  };

  // Temporarily remove the CSS scale so dom-to-image sees native dimensions.
  // Also strips data-canvas-input attrs so they don't appear in exported files,
  // restoring them after so click-to-focus keeps working post-export.
  // Serialized behind exportChain: overlapping exports (e.g. a Download click while
  // the fire-and-forget history thumbnail captures) would otherwise both read
  // prevTransform and the later one restore a stale '', leaving the canvas unscaled.
  tview.exportChain = Promise.resolve();
}

export function wireCanvasEditor(tview: ToolViewCtx): void {
  tview.canvasObjects.wireCanvasObjects();

  // Deferred-preview tools (manifest.render.preview): the live canvas is only a
  // placeholder until an explicit, expensive render runs - e.g. url-shot, which
  // screenshots a real page in beforeExport. The template supplies a [data-preview]
  // control; here we drive it (busy/error state) and run the render into the frame.
  // Wired by delegation on the canvas so it survives the innerHTML rebuild that the
  // runtime subscriber does on every input change.
  const previewCfg = tview.tool.manifest.render.preview as
    | { auto?: boolean; format?: string }
    | undefined; tview.previewCfg = previewCfg;
}

export function stageLayoutOps(tview: ToolViewCtx) {
  return {
    setSidebarWidth: bindOp(tview, setSidebarWidth),
    currentQuery: bindOp(tview, currentQuery),
    getRestoreWidth: bindOp(tview, getRestoreWidth),
    updateFullParam: bindOp(tview, updateFullParam),
    fitCanvas: bindOp(tview, fitCanvas),
    resetView: bindOp(tview, resetView),
    fitPagedDoc: bindOp(tview, fitPagedDoc),
    pageGeom: bindOp(tview, pageGeom),
    fitPages: bindOp(tview, fitPages),
    syncStrip: bindOp(tview, syncStrip),
    refitStage: bindOp(tview, refitStage),
    wireSidebar: bindOp(tview, wireSidebar),
    wireFilmstrip: bindOp(tview, wireFilmstrip),
    wireStageZoom: bindOp(tview, wireStageZoom),
    wireCanvas: bindOp(tview, wireCanvas),
    wireCanvasEditor: bindOp(tview, wireCanvasEditor),
  };
}
