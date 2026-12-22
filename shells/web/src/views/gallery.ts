// SPDX-License-Identifier: MPL-2.0
/**
 * Gallery view - preview-forward masonry of available tools.
 *
 * Each tool is a card. When the tool has a saved session, the card leads with a
 * preview of the most-recent one at its natural aspect (portrait previews show
 * in full - no crop, no letterbox); the masonry packs the varying heights.
 * Tools with no session show a compact "open to start" tile instead.
 *
 * Feature flags hide whole categories; the remaining categories surface as
 * single-select filter pills, so any mix of flags just reflows the grid.
 *
 * Cards carry no per-card action buttons: every tile action (favourite, keep
 * offline, About, saved sessions, hide, copy link) lives in the context menu
 * and in the selection toolbar.
 */

import { openCardDestination } from '../lib/card-launch.ts';
import { routeParams as currentRouteParams, updateRouteParams } from '../lib/url-state.ts';
import { escape } from '../utils.ts';
import { cssEscape } from '../lib/util/escape.ts';
import { presentApis } from '@lolly-tools/core/host-v1';
import { isHiddenSlot } from '../lib/batch-slots.ts';
import { noteSessionOpen } from '../lib/open-intent.ts';
import { t, tRaw, tn } from '../i18n.ts';
import { toolDragOut } from '../lib/tool-lolly-file.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { icon } from '../lib/icons.ts';
import { mountUtilityDualTones, utilityToolIcon, utilityViewIcon } from '../lib/utility-icons.ts';
import { claimSearchBar, clearSearchBar, setSearchBarValue } from '../components/search-bar.ts';
import { fold, tokenize, type SearchField } from '../lib/search/match.ts';
import { toolSupport, capabilityLabel } from '../capabilities.ts';
import { isPhoneLayout } from '../lib/layout-posture.ts';
import { hiddenCategories, perfUiOn } from '../feature-flags.ts';
import { canStartCollab, startCollab } from '../lib/collab-availability.ts';
import { syncCatalog, prefetchAssetsById, defaultHiddenToolIds } from '../catalog/sync.ts';
import { shippedTemplateRef, userTemplateRef } from '../lib/template-ref.ts';
import { createUserTemplateStore, type UserTemplate } from '../lib/user-templates.ts';
import { taskVisit } from '../lib/arrival-intent.ts';
import { renderGalleryEntryMarkup, syncFirstMinuteVisibility, syncResumeVisibility, wireResumeCard } from './gallery-first-minute.ts';
import { isAccountScopeAuthorised, onAccountScopeChange } from '../lib/account-scope.ts';
import { galleryTemplates, templateChip, templateSearchTerms, templateMotionPreviews, infoTemplates, NO_INFO_TEMPLATES, type InfoTemplates } from './gallery-templates.ts';
import { CAR_WANTED_ATTR, activeExampleIndex, markLookFailed, stripCarouselNav, wantLooks, wireCarousel, wireLookInterest } from './gallery-carousel.ts';
import { cardMarkup, catLabel, fmtLabel, galleryExampleLooks, statusLabel, viewCardMarkup, viewFavKey, type SavedEntry } from './gallery-tiles.ts';
import { registerGalleryUpgrader, upgradeMountedGallery } from './gallery-upgrade.ts';
export { upgradeMountedGallery };
import { compareGalleryTools, copyGalleryTileLink, galleryPillsHtml, gallerySortKeys, hasSavedLauncherOrder, matchesGalleryFilter, mountGalleryLauncher, openGalleryCopiesDialog, readGallerySort, resolveGalleryLauncherItemMeta, runGalleryPinSelection, syncUtilityViewCards, toggleOneGalleryPin, type GalleryLauncherController, type GallerySortKey } from './gallery-filter.ts';
import { getPackMeta } from '../lib/pack-store.ts';
import { pinTool, unpinTool, pinnedToolIds, pinnedRenderLayouts } from '../lib/offline-pins.ts';
import { getInjectedTools } from '../lib/injected-tools.ts';
import { LEAD_TOOL_ORDER } from '../lib/lead-tools.ts';
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { mountPrivacyNotice } from './privacy-notice.ts';
import { mountPersonalizeNudge } from './personalize-nudge.ts';
import { mountOfflineNudge } from './offline-nudge.ts';
import { holdFirstRunBanner, settleFirstRunBanner } from '../lib/first-run-prompts.ts';
import { firstRunBannerMarkup } from './first-run-banner.ts';
import { viewTopbarHtml, mountViewTopbar, historyFabHtml, syncHistoryFab } from '../components/view-topbar.ts';
import { mountFeaturedRow, resolveExamples } from '../components/featured-row.ts';
import { galleryMotionToggleHtml, wireGalleryMotionToggle } from './gallery-motion-toggle.ts';
import { targetSlide, reconcileSlides } from './gallery-poster.ts';
import { retainPreviewImages } from '../lib/preview-urls.ts';
import { previewGeneration, onPreviewReset } from '../lib/preview-scope.ts';
import { catalogRefused } from '../lib/catalog-access.ts';
import { heldGalleryLook, galleryPreviewLooks, galleryLookHref, renderGalleryLook, storedGalleryLook, galleryPreviewPriority } from '../lib/gallery-preview.ts';
import { holdWhileBusy, type PreviewMeasure } from '../lib/preview-queue.ts';
import { galleryWelcomeStep, placeGalleryWelcome } from './gallery-welcome.ts';
import { redirectToDefaultView } from '../lib/default-view.ts';
import { isProgrammeMember } from '../lib/workspace-templates.ts';
import { bakedCoverSet } from '../lib/gallery-covers.ts';
import { pruneGalleryLoads, currentPoster, createLookQueue, loadGalleryLook, lookTask, placeBakedCovers, readStoredLook, slideFinished, withHeldLook } from './gallery-look-loader.ts';
import { hydratePaged } from './gallery-paged-deck.ts';
import { renderFeaturedVariant, coverFormats, displayFormatOf } from '../lib/featured-render.ts';
import { currentTheme } from '../theme.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { wireStripMenu } from './gallery-strip-menu.ts';
import { applyCardSize, cardSizeAttr, cardSizeHtml, favouritesViewSection, readCardSize, readFavStripOn, sortSection, syncSortDir, viewOptionsButtonHtml, viewOptionsSection, wireCardSize, writeFavStripOn } from '../components/view-options.ts';
import { wireDisclosure } from '../components/body-popover.ts';
import { applyDensity, applyLayout, densityAttr, densityHtml, layoutAttr, layoutControlHtml, readDensity, readLayout, syncDescriptions, wireDensityControl, wireLayoutControl, type BrowseLayout } from '../components/browse-layout.ts';
import type { FeaturedEntry, FeaturedManifest, FeaturedVariant, FeaturedRowHandle, FeaturedViewMode } from '../components/featured-row.ts';
import { loadFavourites, saveFavourites } from '../lib/favourites.ts';
import { resolveFirstRunToolIds, resolveFirstRunUtilityEntries } from '../lib/org-first-experience.ts';
import { loadHiddenTools, saveHiddenTools } from '../lib/hidden-tools.ts';
import type { BulkBarConfig } from '../lib/bulk-bar.ts';
import { galleryToProjects } from './gallery-to-projects.ts';
import { attachGalleryPlay, gallerySheetHead, openGalleryOptionsMenu } from './gallery-play.ts';
import { mountModal } from '../components/modal.ts';
import type { PickerHost } from './picker.ts';
import { announce } from '../a11y.ts';
import { playSfx, playGalleryAah, cancelArrivalAah } from '../lib/sfx.ts';
import { sessionRow } from '../folder-tiles.ts';

import type { HostV1, StateEntry } from '@lolly-tools/core/host-v1';
import type { WebStateAPI } from '../bridge/state.ts';
import type { WebProfileAPI } from '../bridge/profile.ts';
import type { createAssetsAPI } from '../bridge/assets.ts';
import type { WebTokensAPI } from '../bridge/tokens.ts';
import type { PreviewCacheAPI } from '../lib/preview-cache.ts';
export { showGalleryWelcome } from './gallery-welcome.ts';

/**
 * The slice of a catalog index entry that this view reads. Kept local: the index
 * is a denormalised, gallery-facing projection of the tool manifest, not a domain
 * type the engine owns.
 */
export interface GalleryTool {
  id: string;
  name: string;
  description?: string;
  /** Pristine English name/description, stashed by catalog/sync.ts's
   *  localizeToolIndex before it overlays a translation - searched alongside
   *  the localized strings so "compress" finds Compress PDF in any session
   *  language (plans/99 section 2e). Absent in English sessions. */
  en?: { name?: string; description?: string };
  version?: string;
  status?: string;
  packOwned?: boolean;
  category?: string;
  capabilities?: readonly string[];
  privacy?: string;
  tags?: readonly string[];   // searched alongside name/description; never displayed
  listed?: boolean;   // false = unlisted from the gallery (a mechanism invoked from context, e.g. asset-export)
  /** The workspace template a rules tool was built from. Such a tool is a card on the
   *  workspace's shelf (views/published-shelf.ts onShelf), so the grid leaves it out. */
  templateId?: string;
  formats?: readonly string[];
  width?: number;
  height?: number;
  unit?: string;
  exportable?: boolean;
  /** YYYY-MM-DD the tool was first added to its pack (index `added`, from the
   *  committed git-derived map). Info-dialog only - the retired "New" badge's
   *  honest replacement. Full index only, absent on the slim boot cut. */
  added?: string;
  icon?: string;
  preview?: string;
  /** The tool's MOTION preview (tools/<id>/card.webm or an APNG card.png), when its content
   *  genuinely animates - see lib/preview-media.ts. `preview` stays the still poster; this
   *  file is fetched only once a hover, a focus or the centered tile asks for it. */
  anim?: string;
  personalized?: boolean;
  featured?: FeaturedManifest;
  examples?: FeaturedVariant[];
  paged?: boolean;
  new?: boolean;
  galleryArt?: 'render' | 'icon';
  /** URL-mode query an injected url-source tool opens with (#/tool/<id>?<openQuery>). */
  openQuery?: string;
  /** "New from template" starting points - METADATA ONLY (the index never carries
   *  the heavy values seed; see scripts/build-catalog-index.ts). Listed in the
   *  info dialog; each deep-links to #/tool/<id>?template=<tid>. A template's
   *  `presets` (plans/142) are its curated variants - id/name(/description) only;
   *  a preset deep-links as ?template=<tid>&preset=<pid>. */
  templates?: Array<{
    id: string; name: string; category?: string; description?: string; thumb?: string;
    galleryCover?: boolean;
    galleryTheme?: 'light' | 'dark';
    motion?: import('../lib/template-motion.ts').TemplateMotion;
    presets?: Array<{ id: string; name: string; description?: string }>;
  }>;
}

// Sort options for the gallery masonry. 'category' groups tools by
// their catalog category (offline utilities last, see categoryRank); 'recent' (the default)
// surfaces the most recently-added tools first - the featured content the hero leads with.
type SortKey = GallerySortKey;
const SORT_LABELS: Record<SortKey, string> = {
  custom: 'Personal order',
  recent: 'Recently updated',
  az: 'Name (A–Z)',
  za: 'Name (Z–A)',
  format: 'Format',
  category: 'Category',
};
const SORT_KEY_STORAGE = 'lolly-gallery-sort';
// The browse layouts Tools and Utilities offer (plan 302): List arrives with its columns.
const GALLERY_LAYOUTS: readonly BrowseLayout[] = ['grid', 'card', 'list'];
// Featured hero view mode: the current strip ('gallery') or the Cover Flow player-select.
const FEATURED_VIEWS: readonly FeaturedViewMode[] = ['gallery', 'coverflow'];
const FEATURED_VIEW_STORAGE = 'lolly-featured-view';
// Sort DIRECTION, orthogonal to the key: 'desc' is each label's natural order
// (Recently updated = newest first, A→Z, …); 'asc' reverses it so the last
// results show first. Persisted alongside the sort key.
const SORT_DIR_STORAGE = 'lolly-gallery-sort-dir';
// Fixed leads for the default browse order ('recent' sort, which every fresh
// install starts on) - lib/lead-tools.ts, shared with the native app menus.
// Only the default sort pins them - picking any sort in the filter popover, or
// reversing direction, behaves exactly as labelled.
const leadRank = new Map(LEAD_TOOL_ORDER.map((id, i) => [id, i]));
// How many tiles count as "above the fold" for image priority. Roughly two masonry rows
// on a desktop viewport and the first three or four cards on a phone - deliberately a
// small over-estimate, since an eager tile the user never sees costs one preview file,
// while having NO eager tile costs the page its LCP candidate.
const EAGER_TILES = 8;
// Same, for a mount that also shows the featured hero row. The strip pushes the grid down by
// its own height, so only about the first masonry row is still above the fold - and the hero's
// own first tile is already eager + fetchpriority=high (featured-row.ts tileMarkup) and sits
// ABOVE the masonry in document order, so it wins the equal-priority race and is the LCP
// candidate. Hinting all eight grid tiles here would only put them in that image's way.
const EAGER_TILES_WITH_HERO = 4;
// How many manifest-curated tools stand in for a first-run visitor's (empty) favourites in the
// hero strip - see firstRunFeatured(). About one screen of the filmstrip and a full Cover Flow
// fan; a first visit should read as a curated shelf, not the catalog listed twice. Set to 0 to
// go back to a flat grid on first run - it is the only switch this behaviour has.
const FIRST_RUN_FEATURED_MAX = 6;
/** What the UTILITIES shelf promotes for a visitor who has never starred anything,
 *  in this order (Andy, 2026-09-03: "if we must have favourites in the utility view,
 *  they should be verify, jump, sandbox, unpack"). Two are view cards (`view:` keys,
 *  see utilityViews) and two are tools, so this cannot live in tool data the way the
 *  main shelf's `featured.order` does; the main shelf is untouched. Derived, never
 *  written to the profile - the first star replaces it with the user's own list. */
const UTILITY_FIRST_RUN: readonly string[] = ['view:verify', 'jump', 'sandbox', 'view:pdf-extract'];

/** Open the saved session a `[data-resume][data-slot]` control names. First hands the
 *  tool view the name and thumbnail this list already shows for it, for its "Opening…"
 *  card (lib/open-intent.ts). */
function openResume(el: HTMLElement, entries: readonly StateEntry[]): void {
  const slot = el.dataset.slot!;
  // host.state.list() rows ARE SavedEntry-shaped; the host type widens them (see
  // entriesByTool below), so this re-narrows the one it found. Erased cast.
  noteSessionOpen(slot, entries.find((e) => e.slot === slot) as SavedEntry | undefined);
  window.location.hash = `#/tool/${el.dataset.resume}?slot=${encodeURIComponent(slot)}`;
}

/**
 * The host surface the gallery touches: HostV1 plus the web-shell extras this view
 * uses (WebStateAPI's richer list/sizes, WebProfileAPI's set, the concrete assets
 * factory's private user-asset helpers, and the previews cache). The web shell's
 * concrete WebHost interface is not exported, so this is reconstructed from the
 * factory return types.
 */
export type GalleryHost = HostV1 & {
  state: WebStateAPI;
  profile: WebProfileAPI;
  assets: ReturnType<typeof createAssetsAPI>;
  tokens?: WebTokensAPI;
  previews?: PreviewCacheAPI;
};

// Section order for the filter pills. 'utility' is intentionally absent: the
// on-device Offline Utilities pill always sorts last (see categoryRank()).
const CATEGORY_ORDER = ['everyone', 'designer', 'event', 'product'];

function categoryRank(cat: string): number {
  if (cat === 'utility') return Infinity;
  const i = CATEGORY_ORDER.indexOf(cat);
  return i === -1 ? CATEGORY_ORDER.length : i;
}

// The info dialog's "Added" line: the index's YYYY-MM-DD in the viewer's own
// date order (toLocaleDateString picks up the browser locale, same convention
// as the Projects tiles' dates). Noon UTC so no timezone shifts the DAY.
const addedDateText = (iso: string): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

// Export-format families, so the info dialog can group + order chips (vector first,
// then raster, then motion, then data) rather than dumping the raw manifest order.
// Mirrors engine VECTOR_FORMATS (inputs.ts) plus the raster/video/data buckets.
type FmtKind = 'vector' | 'raster' | 'video' | 'data';
const FMT_KIND: Record<string, FmtKind> = {
  svg: 'vector', 'svg-anim': 'vector', pdf: 'vector', 'pdf-cmyk': 'vector',
  eps: 'vector', 'eps-cmyk': 'vector', emf: 'vector', dxf: 'vector',
  png: 'raster', jpg: 'raster', jpeg: 'raster', webp: 'raster', 'webp-anim': 'raster',
  avif: 'raster', gif: 'raster', apng: 'raster', tiff: 'raster', 'cmyk-tiff': 'raster', ico: 'raster',
  webm: 'video', mp4: 'video',
};
const fmtKind = (f: string): FmtKind => FMT_KIND[f] ?? 'data';
// Group order + human label for the dialog's chip sections.
const FMT_KIND_ORDER: readonly FmtKind[] = ['vector', 'raster', 'video', 'data'];
const FMT_KIND_LABEL: Record<FmtKind, string> = { vector: 'Vector', raster: 'Raster', video: 'Video', data: 'Data' };

// "1080 × 1080 px" - the tool's intended output canvas (render.width/height carried
// into the index entry, at the manifest unit; px when unset). Empty when a tool
// declares no size, so callers can drop the line entirely.
/** Keep unavailable tools out of phone launchers. Larger layouts show their availability badge. */
function visibleGalleryTools(tools: GalleryTool[], hidden: ReadonlySet<string | undefined>, unavailable: ReadonlySet<string>): GalleryTool[] {
  const phone = isPhoneLayout();
  return tools.filter(tool => !hidden.has(tool.category) && !(phone && unavailable.has(tool.id)));
}

function dimText(tool: GalleryTool | undefined): string {
  const w = tool?.width, h = tool?.height;
  if (!w || !h) return '';
  const u = tool!.unit && tool!.unit !== 'px' ? tool!.unit : 'px';
  return `${w} × ${h} ${u}`;
}

// Shared, /pro-free batch-slot helpers (finding #13) - the gallery still takes
// zero dependency on the removable /pro folder.
import { isBatchSlot } from '../lib/batch-slots.ts';
import { captureNeutralPinned, settleForCapture } from '../lib/capture-neutral.ts';
import { appPathname } from '../lib/any-site.ts';
import { holdEarlyDrops } from '../lib/drop-early.ts';

// Lucide "info" and "history" - context-menu / bulk-bar action icons. Path data
// lives in lib/icons.ts; 'info' is deduped against profile.ts's identical
// INFO_ICON (component-audit rec 5).
const INFO_ICON = icon('info');
const HISTORY_ICON = icon('history');
// Context-menu row glyphs (the bulk bar reuses OPEN/LINK/EYE too).
const OPEN_ICON = icon('externalLink');
const CHECK_ICON = icon('check');
const LINK_ICON = icon('link');
const EYE_ICON = icon('eye');
// "Start a collab" row - a two-person glyph, matching the collab presence chrome's
// avatar-cluster idiom (collab-pill / collab-tile-state) so the affordance reads as
// live co-editing rather than a plain share.
const USERS_ICON = icon('users');

// Lucide "star" - the favourite toggle (bulk bar + context menu).
const STAR_ICON = icon('star');
// Lucide "download" - the "available offline" action (bulk bar + context menu).
const DOWNLOAD_ICON = icon('download');
// "Make copies…" (bulk bar + menu) → the how-many dialog. Stack glyph = copies;
// the dialog's two destinations reuse Projects' Edit-together (pen) / Edit-as-sheet
// (Batch's table) marks so the vocabulary reads the same across views.
const COPIES_ICON = icon('layersStack');
const FOLDER_PLUS_ICON = icon('folderPlus');
// Sentinel category id for the starred-favourites filter (not a real catalog category).
const FAV_CAT = 'favourites';

// (Footer nav links + their glyphs live in components/footer-nav.ts, shared with
// Projects and the Catalogue so all three bottom bars stay identical.)
// Sort-direction toggle - paired up/down arrows. CSS emphasizes the .sd-up or
// .sd-down group depending on the button's .is-asc state, so the lit arrow shows
// which way the results run.

// lucide "package" - placeholder thumbnail for batch sessions, which have no
// single render to show (they resume into #/pro). Deduped against projects.ts's
// and folder-tiles.ts's identical PACKAGE_ICON.
const PACKAGE_ICON = icon('package');

// Entrance reveal. Cold load wants "wow, instant" with a quick build-up; an
// IntersectionObserver gives us both: the above-the-fold tiles fire in the first
// callback and cascade by a tiny per-tile delay, while everything below fades in
// only as it scrolls into view (the mobile single-column win). The CSS does the
// actual fade - JS just arms it (.reveal-armed) and toggles .is-in per tile.
// Returns the observer so the caller can disconnect it before the next render.
const REVEAL_STEP_MS = 30;  // delay between tiles within one reveal batch
// Reading order: top-to-bottom, then left-to-right within a row - a gentle wave that
// reads left-to-right regardless of the column-major order the masonry packs the DOM
// into. The 8px top-bucket tolerates sub-pixel row misalignment between columns.
// Ordered from rects the IntersectionObserver already computed, so nothing forces a
// synchronous layout read here.
function orderByRects<T extends Element>(items: { el: T; rect: { top: number; left: number } }[]): T[] {
  const keyed = items.map(({ el, rect }) => ({ el, top: Math.round(rect.top / 8), left: rect.left }));
  keyed.sort((a, b) => (a.top - b.top) || (a.left - b.left));
  return keyed.map(k => k.el);
}
function reveal(el: HTMLElement, i: number): void {
  el.style.setProperty('--reveal-delay', `${i * REVEAL_STEP_MS}ms`);
  el.classList.add('is-in');
}
// Handed from the mount that painted from the SLIM index to the mount that upgrades it to
// the full one. The cascade is a first-impression animation and it already played on the
// slim tiles; replaying it a few hundred milliseconds later, over the same tiles, reads as
// a stutter rather than an entrance. Module scope because each mount gets a fresh
// `firstPaint` - but a bare "spent" boolean was NOT enough: it was consumed by whichever
// gallery mount came next, so a slim paint followed by a trip into a tool cost the return
// visit its own entrance, minutes later and for no reason the user could see. Holding the
// slim paint's GRID scopes it to the mount it belongs to: the upgrade is a same-route
// refresh, and navigate() deliberately leaves a same-name view's markup in place, so that
// grid is still connected when its replacement mounts - while any other route swaps #view's
// children first, detaching it. Read before this mount writes its own shell (below), and
// one-shot either way. WeakRef so a session that never returns to the gallery doesn't hold
// a detached tile tree (with its decoded preview art) for the rest of its life.
let slimPaintedGrid: WeakRef<HTMLElement> | null = null;

function revealCards(masonry: HTMLElement, animate: boolean): IntersectionObserver | null {
  // Not animating - returning from a tool, reduced motion, or no IO support:
  // leave tiles un-armed so the CSS renders them at full opacity immediately.
  if (!animate || typeof IntersectionObserver === 'undefined') {
    masonry.classList.remove('reveal-armed');
    return null;
  }
  const all = [...masonry.querySelectorAll<HTMLElement>('.gtile')];
  if (!all.length) {
    masonry.classList.remove('reveal-armed');
    return null;
  }
  masonry.classList.add('reveal-armed');
  // Observe every tile through a single IntersectionObserver instead of calling
  // getBoundingClientRect() synchronously right after masonry.innerHTML. The
  // observer delivers each entry's boundingClientRect after the browser's own
  // layout pass, so orderByRects sorts each visible batch top-to-bottom,
  // left-to-right with zero forced synchronous layout.
  const io = new IntersectionObserver((entries, obs) => {
    orderByRects(entries.filter(e => e.isIntersecting).map(e => ({ el: e.target as HTMLElement, rect: e.boundingClientRect })))
      .forEach((el, i) => { reveal(el, i); obs.unobserve(el); });
  // Pull the trigger up a touch from the bottom edge so scroll reveals read as
  // "fades in as it arrives" rather than only once fully on-screen.
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.02 });
  all.forEach(el => io.observe(el));
  return io;
}

// Demo-preview heroes (a tool with no saved session yet) start hidden on the cold
// paint and fade in per-card as each image decodes - so the first view never shows a
// broken/blank preview, and they "appear as they are" ready. Armed only on the first
// cold paint: when returning from a tool or re-rendering on a filter/search, previews
// must show instantly, and reduced motion opts out entirely (animate is false in all
// those cases, mirroring revealCards). Images already complete (warm cache / a
// re-arm) are revealed at once; the delegated load listener catches the rest and a
// cached 404 is left to the error handler, which morphs the hero to a text tile.
function armPreviewReveal(masonry: HTMLElement, animate: boolean, coverIntro: boolean): void {
  // The slim grid may already be visible when its first real covers arrive.
  masonry.toggleAttribute('data-cover-intro', coverIntro);
  if (!animate) { masonry.classList.remove('previews-armed'); return; }
  masonry.classList.add('previews-armed');
  masonry.querySelectorAll<HTMLElement>('.gtile-hero--preview').forEach(hero => {
    const img = hero.querySelector<HTMLImageElement>('.gtile-hero-img');
    if (img?.complete && img.naturalWidth > 0) hero.classList.add('is-ready');
  });
}

export interface GalleryMountOpts {
  /** Show ONLY this tool category (the `#/u` Utilities view = `only: 'utility'`).
   *  Bypasses the per-category feature flags - a deep link to the Utilities tab
   *  shows utilities even when the user hid that section from the main gallery. */
  only?: string;
  /** Raw route query string. `q` seeds the search field - read at mount only,
   *  never written back while typing (plans/99 M0). */
  params?: string;
}

function observeGalleryTheme(theme: { dark: boolean }, patch: () => void): () => void {
  let appearance = currentTheme();
  const observer = new MutationObserver(() => {
    const next = currentTheme();
    if (appearance === next) return;
    appearance = next;
    theme.dark = next !== 'light';
    patch();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function createGalleryLifecycle(viewEl: HTMLElement) {
  // Cleanup registry - main.js's navigate() calls viewEl._cleanup on unmount. Both
  // the featured row (timers + drift loop) and the preview queue below
  // register their teardown here so neither keeps running after the user moves on.
  const cleanups: Array<() => void> = [];
  const previewQueue = createLookQueue();
  previewQueue.setPaused(true); // Wait for the welcome decision before rendering behind it.
  cleanups.push(() => previewQueue.destroy());
  cleanups.push(holdWhileBusy(previewQueue));   // no render starts while the person scrolls or types
  // What a card looks like before its preview is drawn. A Back from a tool that is still
  // opening shows the old snapshot until this gallery looks the same (view-fade.ts
  // viewSettled, which reads this attribute), so no card shows empty at the swap.
  viewEl.setAttribute('data-settle-pending', '.gtile-hero--preview:not(.is-ready), .gcar:not(.has-art)');
  cleanups.push(() => viewEl.removeAttribute('data-settle-pending'));
  (viewEl as HTMLElement & { _cleanup?: () => void })._cleanup = () => {
    for (const fn of cleanups.splice(0)) { try { fn(); } catch { /* best-effort teardown */ } }
  };
  return { cleanups, previewQueue };
}

/** The gallery with nothing to show: the tool index failed to load, or every category
 *  is switched off in the feature flags. */
function galleryEmptyHtml(loadFailed: boolean): string {
  return loadFailed ? `
        <div class="gallery-empty" role="status">
          <p class="gallery-empty-title">${t("Couldn't load the tools.")}</p>
          <p class="gallery-empty-hint">${tRaw('Check your connection, then {button}.', { button: `<button type="button" class="gallery-retry">${t('retry')}</button>` })}</p>
        </div>
      ` : `
        <div class="gallery-empty" role="status">
          <p class="gallery-empty-title">${t('It looks like there are no tools available.')}</p>
          <p class="gallery-empty-hint">${tRaw('Try turning on categories in {link}.', { link: `<a href="#/profile?focus=feature-flags">${t('your additional options')}</a>` })}</p>
        </div>
      `;
}

/** Fill the workspace's shelf, then draw each card's preview when the page is idle. It
 *  takes the whole index, unlisted tools included: a tool the workspace set to templates
 *  only is unlisted, and its templates belong on the shelf all the more. Called once the
 *  catalog answers, so the shelf never holds the grid back; with nothing published (every
 *  plain build) the mount stays empty and the gallery is as it was. */
async function fillPublishedShelf(viewEl: HTMLElement, host: GalleryHost, tools: readonly GalleryTool[], initialQuery = ''): Promise<void> {
  try {
    const mount = viewEl.querySelector<HTMLElement>('.published-mount');
    if (!mount) return;
    const [{ listWorkspaceTemplates, fetchWorkspaceValues, companyValuesFor }, { publishedItems, publishedShelfHtml, fillShelfCopies, wireShelfCopies }, { getSessionSource }] = await Promise.all([
      import('../lib/workspace-templates.ts'), import('./published-shelf.ts'), import('../lib/session-source.ts'),
    ]);
    const templates = await listWorkspaceTemplates(host as never);
    const items = publishedItems(templates, tools);
    // The person's company card leads the shelf (plans/82 M3, views/company-card.ts),
    // asked for only when the workspace says which company the person is in.
    const { workspaceCompany } = await import('../lib/workspace-templates.ts');
    const companyCard = workspaceCompany() ? await import('./company-card.ts') : null;
    const company = companyCard ? await companyCard.loadCompanyView() : null;
    if ((!items.length && !company) || !mount.isConnected) return;
    mount.innerHTML = publishedShelfHtml(items, getSessionSource()?.label, company && companyCard ? companyCard.companyCardHtml(company) : '');
    const card = mount.querySelector<HTMLElement>('[data-company-card]');
    if (card && company && companyCard) {
      let view = company;
      void companyCard.drawCardLogo(card, view, host as never);
      card.addEventListener('click', () => companyCard.openCompanySheet(view, host as never, (next) => { view = next; void companyCard.drawCardLogo(card, next, host as never); }));
    }
    // The home search filters the shelf with the tiles (plans/82 M6): a search typed
    // before the shelf arrived, or handed over by a #/?q= link, applies at once.
    searchShelf(viewEl, shelfSearch.get(viewEl) ?? tokenize(initialQuery));
    // The person's copies, once the page is idle: "Your copy" and "New version".
    wireShelfCopies(mount);
    whenIdle(() => { void fillShelfCopies(mount, host, items).catch(() => { /* the cards stay as drawn */ }); });
    // Previews: the template's own values, or a rules tool's starting values, drawn the
    // way the Start chooser draws its tiles, with the person's company details where the
    // tool would take them (plans/82 M3): the same values the tool opens with. A
    // preview that cannot be drawn keeps the icon.
    const { coverFormats, renderFeaturedVariant } = await import('../lib/featured-render.ts');
    const { toolStartValues } = await import('../lib/input-policy.ts');
    for (const item of items) {
      if (!mount.isConnected) return;
      const formats = coverFormats({ formats: item.formats });
      if (!formats?.length) continue;
      const tpl = templates.find((x) => x.id === item.key && x.toolId === item.toolId);
      const own = tpl ? await fetchWorkspaceValues(tpl) : {};
      if (!own) continue;
      const values = tpl ? { ...own, ...companyValuesFor(tpl.bindings, 'light') } : { ...toolStartValues(item.toolId), ...own };
      try {
        const src = await renderFeaturedVariant(host as Parameters<typeof renderFeaturedVariant>[0], item.toolId, formats, `published:${item.key}`, values, 'published');
        const media = mount.querySelector<HTMLElement>(`.published-card[data-published-key="${CSS.escape(item.key)}"] .published-card-media`);
        if (!src || !media) continue;
        const img = document.createElement('img');
        img.className = 'published-card-thumb';
        img.alt = '';
        img.src = src;
        media.prepend(img);
      } catch { /* the icon stays */ }
    }
  } catch { /* the shelf is an offer, never something the gallery waits on */ }
}

/** The home search's words per gallery mount, so a shelf drawn after the person started
 *  typing opens filtered. */
const shelfSearch = new WeakMap<HTMLElement, readonly string[]>();

/** Filter the workspace's shelf with the home search (views/published-shelf.ts). The
 *  module is asked for only when a shelf is on screen, so a plain build loads nothing.
 *  When the shelf answers the search, the grid's "No tools match" line stands down, as
 *  the matching card sits right above the grid. */
function searchShelf(viewEl: HTMLElement, tokens: readonly string[]): void {
  shelfSearch.set(viewEl, tokens);
  if (!viewEl.querySelector('.published-shelf')) return;
  void import('./published-shelf.ts').then(({ filterShelf }) => {
    if (filterShelf(viewEl, tokens) > 0) viewEl.querySelector<HTMLElement>('.gallery-no-results')?.setAttribute('hidden', '');
  });
}

/** Run `fn` when the page is idle, or soon where there is no idle callback. */
function whenIdle(fn: () => void): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 2000 });
  else setTimeout(fn, 200);
}

/** The home shelf under the featured strip: the mount the workspace's published
 *  templates fill later (fillPublishedShelf). The Utilities view omits this mount. */
function homeShelvesHtml(only: GalleryMountOpts['only']): string {
  return only ? '' : '<div class="published-mount"></div>';
}

function placeGalleryBulkBar(viewEl: HTMLElement, parent: Element | null): void {
  const bar = viewEl.querySelector('.gallery-bulkbar');
  if (bar && parent && bar.parentElement !== parent) parent.append(bar);
}

// Grouped tiles can be detached from the grid while their folder is closed.
function galleryCarousels(grid: HTMLElement, tiles: Iterable<HTMLElement>): HTMLElement[] {
  const cars = new Set(grid.querySelectorAll<HTMLElement>('.gcar'));
  for (const tile of tiles) {
    const card = tile.querySelector<HTMLElement>('.gcar');
    if (card) cars.add(card);
  }
  return [...cars];
}

function paintGallerySelection(viewEl: HTMLElement, selected: ReadonlySet<string>): void {
  for (const el of viewEl.querySelectorAll<HTMLElement>('.gtile[data-select-ref]')) {
    const on = selected.has(el.dataset.selectRef!);
    el.classList.toggle('is-selected', on);
    el.querySelector('.tile-check')?.setAttribute('aria-pressed', String(on));
  }
}

function wireGalleryCardMenus(viewEl: HTMLElement, selected: ReadonlySet<string>, ctxMenu: import('../lib/context-menu.ts').TileContextMenuHandle): () => void {
  const openCardMenu = (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-gallery-menu]');
    const tile = button?.closest<HTMLElement>('.gtile[data-select-ref]');
    const ref = tile?.dataset.selectRef;
    if (!button || !tile || !ref) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = button.getBoundingClientRect();
    if (selected.size > 1 && selected.has(ref)) ctxMenu.openBulkAt(rect.right, rect.bottom, button);
    else ctxMenu.openAt(rect.right, rect.bottom, { ref, tile }, button);
  };
  viewEl.addEventListener('click', openCardMenu, true);
  return () => {
    viewEl.removeEventListener('click', openCardMenu, true);
    ctxMenu.destroy();
  };
}

function wireGallerySelectionDots(gallery: HTMLElement | null | undefined, select: (ref: string, shift: boolean) => void): void {
  gallery?.addEventListener('click', event => {
    const dot = (event.target as Element).closest<HTMLElement>('.tile-check[data-select]');
    if (!dot) return;
    event.preventDefault();
    event.stopPropagation();
    select(dot.dataset.select!, event.shiftKey);
  });
}

function createGalleryPosters(ctx: {
  host: GalleryHost;
  masonry: HTMLElement | null;
  toolById: ReadonlyMap<string, GalleryTool>;
  tileById: ReadonlyMap<string, HTMLElement>;
  unavailableIds: ReadonlySet<string>;
  latestByTool: (id: string) => SavedEntry | undefined;
  previewQueue: ReturnType<typeof createLookQueue>;
  theme: { dark: boolean };
  active: () => boolean;
  refreshLauncher: () => void;
  refreshFeaturedTheme: () => void;
}) {
  const { host, masonry, toolById, tileById, unavailableIds, latestByTool, previewQueue, theme } = ctx;

  // Finish covers before any extra template, across both gallery consumers. An extra
  // template waits until the person shows interest in its card (wireLookInterest).
  function previewPriority(gcar: HTMLElement, cover: boolean, measure: PreviewMeasure): number | null {
    return perfUiOn() ? null : galleryPreviewPriority(gcar, cover, captureNeutralPinned(), gcar.hasAttribute(CAR_WANTED_ATTR), measure);
  }
  const scheduled = new WeakSet<HTMLElement>();
  function queueCarousel(gcar: HTMLElement): void {
    if (!ctx.active() || gcar.hasAttribute('data-retired')) return;
    const toolId = gcar.dataset.tool;
    const tool = toolId ? toolById.get(toolId) : undefined;
    if (!tool) return;
    const fmt = displayFormatOf(coverFormats(tool));
    if (!fmt) return;
    // perf-ui: skip the live grid-tile preview render (renderFeaturedVariant / renderFeaturedPages
    // rasterise on the main thread) - settle the tile on its static icon instead. Adding has-art
    // stops the waiting tracer so it reads as done, not stuck. Off by default ⇒ byte-identical.
    // No look will ever render here, so the strip's nav and dots would point at panes
    // that are not coming - drop them rather than leave every dot pending forever.
    if (perfUiOn()) { gcar.classList.add('has-art'); stripCarouselNav(gcar); return; }
    const looks = resolveExamples(tool);
    const slides = [...gcar.querySelectorAll<HTMLElement>('.gcar-slide--ex')];
    slides.forEach((slide, position) => {
      if (slideFinished(slide) || !slide.isConnected) return;
      const target = targetSlide(slide);
      if (scheduled.has(target)) return;
      const i = Number(target.dataset.exIndex);
      const look = looks[i];
      if (!look) { markLookFailed(gcar, slide); return; }
      scheduled.add(target);
      const valid = currentPoster(gcar, slide);
      const href = galleryLookHref(tool.id, look);
      let failedRead = false;
      const task = lookTask(previewQueue, gcar, measure => previewPriority(gcar, position === 0 || targetSlide(slide) !== slide, measure), {
        read: async () => {
          let found = false;
          const read = (skipBaked: boolean) => readStoredLook(gcar, slide, async () => {
            const thumb = await storedGalleryLook(host, tool, i, look, skipBaked);
            found = !!thumb;
            return thumb;
          }, () => href);
          if (await read(false)) return true;
          if (!found) return false;
          failedRead = true;
          return read(true);
        },
        draw: async () => {
          if (!valid()) return;
          await loadGalleryLook(gcar, slide, async () => ({
            thumb: await renderGalleryLook(host, tool, i, look, failedRead), href: await href,
          }), 30_000, () => { scheduled.delete(target); queueCarousel(gcar); });
        },
        done: () => !valid() || slideFinished(slide),
      });
      previewQueue.add(withHeldLook(gcar, slide, heldGalleryLook(host, tool, i, look, true), href, {
        ...task, stale: () => {
          if (valid() && !slideFinished(slide)) return false;
          scheduled.delete(target);
          return true;
        },
      }));
    });
    // A paged document also gets its single cover before we export the full deck.
    if (gcar.dataset.paged === '1' && !scheduled.has(gcar) && gcar.isConnected) {
      scheduled.add(gcar);
      previewQueue.add(lookTask(previewQueue, gcar, measure => previewPriority(gcar, false, measure), {
        read: () => hydratePaged(host, gcar, toolId!, tool, { storedOnly: true }),
        draw: () => hydratePaged(host, gcar, toolId!, tool, { fresh: true }), done: () => gcar.dataset.pagedDone === '1',
      }));
    }
  }

  // The tool and first look of a card, for the baked cover pass (gallery-look-loader.ts).
  const coverTarget = (gcar: HTMLElement, slide: HTMLElement) => {
    const tool = gcar.dataset.tool ? toolById.get(gcar.dataset.tool) : undefined;
    const index = Number(targetSlide(slide).dataset.exIndex);
    const look = tool ? resolveExamples(tool)[index] : undefined;
    return tool && look ? { tool, look, index } : null;
  };

  const distant = new WeakSet<Element>();
  let carouselObserver: IntersectionObserver | null = null;
  let baked = captureNeutralPinned() ? null : bakedCoverSet(host);
  function placeNearby(nearby: HTMLElement[], restoreOnly = false): void {
    const observer = carouselObserver;
    const requested = baked;
    void requested?.then(set => {
      if (!ctx.active() || !set || observer !== carouselObserver || requested !== baked) return;
      // A fast scroll can leave a card behind before the manifest arrives.
      const current = nearby.filter(card => !distant.has(card));
      if (placeBakedCovers(set, current, coverTarget, target => galleryLookHref(target.tool.id, target.look), queueCarousel, scheduled, restoreOnly)) ctx.refreshLauncher();
    });
  }
  // With no pointer to hover, a card on the screen is the only sign of interest there is.
  const hoverless = typeof matchMedia === 'function' && !matchMedia('(hover: hover)').matches;
  function armCarousels(): void {
    carouselObserver?.disconnect();
    carouselObserver = null;
    if (!masonry) return;
    const cars = galleryCarousels(masonry, tileById.values());
    cars.forEach(queueCarousel);
    // Signed catalogs fetch and verify a cover before assigning its image src.
    // Native image lazy loading therefore cannot keep distant cards off the network.
    // The observer wakes parked work as a card approaches, and on a touch screen marks
    // the cards in view as wanted.
    if (typeof IntersectionObserver !== 'undefined') {
      carouselObserver = new IntersectionObserver((entries, observer) => {
        if (observer !== carouselObserver) return;
        const nearby: HTMLElement[] = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            distant.delete(entry.target);
            nearby.push(entry.target as HTMLElement);
          } else distant.add(entry.target);
        }
        if (nearby.length < entries.length) pruneGalleryLoads(masonry.ownerDocument, distant);
        nearby.forEach(queueCarousel);
        placeNearby(nearby);
        if (hoverless) for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= 0.5) wantLooks(entry.target as HTMLElement);
        previewQueue.wake();
      }, { rootMargin: '250px 0px', threshold: [0, 0.5] });
      placeNearby(cars, true);
      cars.forEach(g => carouselObserver!.observe(g));
    } else placeNearby(cars);
  }

  function patchTheme(): void {
    if (!ctx.active()) return;
    baked = captureNeutralPinned() ? null : bakedCoverSet(host);
    ctx.refreshFeaturedTheme();
    for (const [id, tile] of tileById) {
      const tool = toolById.get(id);
      if (!tool?.examples?.some(v => v.theme) || unavailableIds.has(id)) continue;
      const car = tile.querySelector<HTMLElement>('.gcar');
      const Parser = document.defaultView?.DOMParser ?? DOMParser;
      const parsed = new Parser().parseFromString(cardMarkup(tool, latestByTool(id), host.capabilities, theme.dark), 'text/html');
      const next = parsed.body.querySelector<HTMLElement>('.gcar');
      if (!next) continue;
      if (car) {
        reconcileSlides(car, next);
        queueCarousel(car);
      } else {
        tile.querySelector('.gtile-tile')?.replaceWith(next);
        tile.classList.add('gtile--has-preview');
        wireCarousel(next);
        queueCarousel(next);
      }
      const changed = car ?? next;
      if (carouselObserver) {
        carouselObserver.unobserve(changed);
        carouselObserver.observe(changed);
      } else placeNearby([changed]);
    }
    previewQueue.wake();
  }

  return { armCarousels, patchTheme, disconnect: () => carouselObserver?.disconnect() };
}

/** Warm the matching lazy editor chunk for a pinned tool so offline boot succeeds. */
function warmEditorChunk(layout: string | undefined): void {
  if (layout === 'editor') void import('./free-canvas.ts').catch(() => {});
  else if (layout === 'document') void import('./doc-editor.ts').catch(() => {});
  else if (layout === 'deck') void import('./deck-editor.ts').catch(() => {});
}

/** Convert a catalog tool into a featured-strip entry (utility tools lead with their icon). */
function toFeaturedEntry(t: GalleryTool): FeaturedEntry {
  const iconHero = t.category === 'utility';
  const featured = t.featured ?? { blurb: t.description };
  return {
    id: t.id, name: t.name, icon: iconHero ? utilityToolIcon(t.id, t.icon) : t.icon, version: t.version, galleryPreview: !iconHero,
    formats: coverFormats(t), status: t.status,
    examples: iconHero ? undefined : t.examples,
    featured: iconHero && featured.variants ? { ...featured, variants: undefined } : featured,
  };
}

export async function mountGallery(viewEl: HTMLElement, host: GalleryHost, opts: GalleryMountOpts = {}): Promise<void> {
  if (!opts.only && redirectToDefaultView()) return;
  const generation = previewGeneration();
  const authorised = () => generation === previewGeneration() && !catalogRefused();
  document.title = opts.only ? 'Utilities - Lolly' : 'Lolly';
  holdEarlyDrops(viewEl); // a file dropped before the drop router loads waits for it (see below)
  // #/?q=<text> restores a handed-off search (plans/99 section 2c): raw for the field's
  // display value, lowercased below for `query` (same normalisation as each keystroke).
  const initialQuery = (new URLSearchParams(opts.params || '').get('q') || '').trim();
  // Whether the on-device speech bridge exists - computed ONCE so every
  // utilityViews(speechOk) call in this mount sees the same card set.
  const speechOk = !!host.speech?.isAvailable();
  // `window as unknown as …` bypasses the global Window['__toolIndex'] augmentation
  // (typed as the loosely-shaped ToolIndex in catalog/sync); this view reads it as the
  // denormalised GalleryTool slice. Erased cast - no runtime effect.
  // On a cold first visit the full index is still downloading, and the SLIM one
  // (plans/155 Task 3.8 - grid fields only: icon, name, description, category, tags,
  // preview) has already arrived. Painting from it is the whole point of that task:
  // named, icon-led tiles now instead of a blank screen until 168 KB gz of i18n
  // blocks, templates and example bodies arrive. main.ts re-navigates the moment the
  // full index arrives, which is what fills in the example strips and translations - so
  // this fallback is only ever on screen for the length of that download.
  const slimIndex = (window as unknown as { __toolIndexSlim?: { tools: GalleryTool[] } }).__toolIndexSlim;
  const syncedIndex: { tools: GalleryTool[] } = (window as unknown as { __toolIndex?: { tools: GalleryTool[] } }).__toolIndex ?? slimIndex ?? { tools: [] };
  // True while this mount is drawing the slim entries - the tiles are deliberately
  // incomplete (no example carousels, since a slim entry carries no `formats`), and
  // two places below need to know: the preview reveal, and the entrance cascade of
  // the mount that replaces this one.
  const paintedFromSlim = !(window as unknown as { __toolIndex?: unknown }).__toolIndex && !!slimIndex;
  // …and this is the ONE mount that upgrades such a paint to the full index (see
  // slimPaintedGrid). Read HERE, at the top of the mount, because the shell innerHTML
  // further down detaches the previous mount's grid - by then the question can't be asked.
  const upgradesSlimPaint = !paintedFromSlim && !!slimPaintedGrid?.deref()?.isConnected;
  slimPaintedGrid = null;
  // Fold in any tools the instance injects (lib/injected-tools, populated by the
  // control-plane seam in src/org/). Empty by default ⇒ byte-identical. An injected
  // tool never overrides a pack/catalog tool of the same id (the synced set wins).
  const present = new Set(syncedIndex.tools.map((tt) => tt.id));
  const injected: GalleryTool[] = getInjectedTools()
    .filter((it) => !present.has(it.id))
    .map((it) => ({ id: it.id, name: it.name, category: it.category ?? 'other', listed: true, ...(it.openQuery ? { openQuery: it.openQuery } : {}) }));
  const rawIndex: { tools: GalleryTool[] } = { tools: [...syncedIndex.tools, ...injected] };
  // Unlisted tools (manifest `listed:false`) are mechanisms invoked from context - e.g.
  // asset-export, reached from the catalog's per-asset Download - not gallery destinations.
  // Drop them once, here, so every downstream membership set (grid, search, favourites,
  // featured + utility strips, pill counts) excludes them with no per-site guard. They
  // still load via #/tool/<id>, URL mode and the CLI - this only hides them from the listing.
  const index: { tools: GalleryTool[] } = { tools: rawIndex.tools.filter(t => t.listed !== false && typeof t.templateId !== 'string').map(tool => ({
    ...tool,
    // Discovery artwork is rendered with this device's active tokens. Static
    // posters and historic session thumbnails may belong to another brand;
    // bounded tool motion clips stay deferred behind explicit Play or hover dwell.
    preview: undefined,
    examples: galleryPreviewLooks(tool),
  })) };
  const [savedEntriesRaw, profile, sessionSizes, pinnedTools, myTemplates] = await Promise.all([
    host.state.list(),
    host.profile.get(),
    host.state.sizes().catch((): Record<string, number> => ({})),
    // Tools pinned "available offline" (lib/offline-pins.ts) - drives each card's
    // pin toggle state. Unreadable pins just render every card unpinned.
    pinnedToolIds().catch(() => new Set<string>()),
    // The templates this person saved (plans/226): read WITH the profile beside it, so
    // the first paint waits on nothing new. Unreadable ones leave the shipped counts as they were.
    createUserTemplateStore(host).list().catch((): UserTemplate[] => []),
  ]);
  // Trashed sessions (`__trash__:`) and cross-account sessions never list here.
  const savedEntries = savedEntriesRaw.filter(e => !isHiddenSlot(e.slot) && isAccountScopeAuthorised((e as { accountScope?: string }).accountScope));

  // Per-tool saved sessions (newest first), batch sessions excluded - they have
  // no toolId and resume into #/pro, so they're not a tool's history.
  const entriesByTool = new Map<string, SavedEntry[]>();
  for (const entry of savedEntries) {
    if (isBatchSlot(entry.slot)) continue;
    if (!entriesByTool.has(entry.toolId)) entriesByTool.set(entry.toolId, []);
    // host.state.list() returns SavedEntry-shaped rows; the intersected host type widens
    // the element to the base StateEntry, so re-narrow at the push. Erased cast.
    entriesByTool.get(entry.toolId)!.push(entry as SavedEntry);
  }
  for (const arr of entriesByTool.values()) {
    arr.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }
  const latestByTool = (id: string): SavedEntry | undefined => entriesByTool.get(id)?.[0];
  const countByTool = (id: string): number => entriesByTool.get(id)?.length ?? 0;
  const toolById = new Map(index.tools.map(t => [t.id, t]));

  // Catalog order = authoring order with new tools appended, so a tool's position is
  // our recency signal: the index → position map drives the 'recent' sort. It reads
  // the whole catalog (not the filtered view), so a filter never changes recency.
  // (The "New" recency BADGE is gone - Andy, 2026-08-28: it collided with the
  // "+New" start-blank chip, two meanings of new on one card. Recency now lives
  // as the info dialog's "Added" line, from the index's `added` date.)
  const orderById = new Map(index.tools.map((t, i) => [t.id, i]));

  // All saved sessions (tool + batch) newest first - the global drawer's list.
  const sortedSaved = [...savedEntries].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const nameById = new Map(index.tools.map(t => [t.id, t.name]));

  // Group by category; feature flags hide whole categories. In only-mode
  // (the Utilities view) every OTHER category goes into the hidden set instead - 
  // reusing the one membership mechanism every downstream surface (grid, search,
  // favourites count, featured strip, pill counts) already respects. The main
  // gallery ALWAYS hides 'utility' now: utilities moved wholesale to the `#/u`
  // view (their old feature flag governs that view, not a gallery section).
  const grouped: Record<string, GalleryTool[]> = {};
  for (const t of index.tools) (grouped[t.category ?? 'other'] ??= []).push(t);
  const hidden = opts.only
    // `?? 'other'` matters: `grouped` keys uncategorised tools under 'other', so
    // the hidden set must name that key too or they'd leak into the only-view.
    ? new Set<string | undefined>([...new Set(index.tools.map(t => t.category ?? 'other'))].filter(c => c !== opts.only))
    : hiddenCategories(profile).add('utility');

  // The user's starred tools - held in memory for this mount, persisted to the profile
  // on every toggle. Read here (before the featured row) because a favourite is also
  // promoted INTO the featured hero strip - see featuredEntriesNow().
  const favourites = loadFavourites(profile);

  // The user's hidden tools (+ `view:<id>` utility cards) - "Hide tool" removes the
  // tile from the browse grid, search results and the featured strip, behind the
  // grey "Show hidden tools" box that sits last in the grid. Deep links (#/tool/<id>,
  // URL mode, the CLI) keep working - this is a browse-surface overlay, like the
  // catalog's hidden assets. A fresh profile starts with the brand's shipped
  // `defaultHiddenTools` merged in (until the user first edits the overlay), so a
  // curated gallery opens tidy - exactly how hidden ASSETS seed their defaults.
  const hiddenTools = loadHiddenTools(profile, defaultHiddenToolIds());
  let showHiddenTools = false;   // ephemeral reveal, per mount (matches the catalog's showHidden)

  // The starting points a card can offer (plans/226 section 4.5): the shipped templates
  // this person has not hidden, plus the ones they saved. Both overlays are read from the
  // profile record already in hand, so nothing here delays the first paint; every surface
  // below asks views/gallery-templates.ts for them rather than reading the index raw.
  const gtpl = galleryTemplates(host, profile, myTemplates, toolById, viewEl);

  // Multi-selection of tiles - tool ids plus `view:<id>` card keys. A closure Set so
  // it survives the render() that wipes the masonry; repainted in place (never via a
  // re-render) so marquee drags and scroll position are preserved.
  const selected = new Set<string>();
  const isViewRef = (ref: string): boolean => ref.startsWith('view:');
  const viewByRef = (ref: string): UtilityView | undefined => utilityViews(speechOk).find(v => viewFavKey(v.id) === ref);
  // Desktop-only tools: selectable (favourite/hide still apply) but never pinnable.
  const unavailableIds = new Set(index.tools.filter(t => toolSupport(t, host.capabilities, presentApis(host)).status === 'unavailable').map(t => t.id));
  const selectedToolIds = (): string[] => [...selected].filter(r => !isViewRef(r));
  const pinnableIds = (): string[] => selectedToolIds().filter(id => !unavailableIds.has(id));
  const allSelectedPinned = (): boolean => { const ids = pinnableIds(); return ids.length > 0 && ids.every(id => pinnedTools.has(id)); };
  const allSelectedFav = (): boolean => selected.size > 0 && [...selected].every(r => favourites.has(r));
  const allSelectedHidden = (): boolean => selected.size > 0 && [...selected].every(r => hiddenTools.has(r));
  const sessionToolIds = (): string[] => selectedToolIds().filter(id => countByTool(id) > 0);
  // Tools we can spin fresh sessions from + edit in THIS shell (excludes desktop-only
  // "unavailable" tools, which can't mount here - same gate as pinnableIds).
  const copyableIds = (): string[] => selectedToolIds().filter(id => !unavailableIds.has(id));
  const galleryScope = opts.only === 'utility' ? 'gallery-utilities' : 'gallery-tools';
  const toProjects = galleryToProjects(host, (ref) => (unavailableIds.has(ref) ? undefined : toolById.get(ref)), {
    scope: galleryScope,
    originHash: opts.only === 'utility' ? '#/u' : '#/tools',
    tileOf: (ref) => viewEl.querySelector<HTMLElement>(`.gtile[data-select-ref="${cssEscape(ref)}"]`) ?? undefined,
  });

  // The floating selection bar (lib/bulk-bar.ts - shared with projects/catalog).
  // Labels are smart toggles read at sync time: all-favourited → Unfavourite, etc.
  const bulkBarCfg: BulkBarConfig = {
    prefix: 'gallery-bulkbar',
    rootSelector: '.gallery',
    count: () => selected.size,
    actions: [
      { id: 'group', icon: FOLDER_PLUS_ICON, label: () => t('Group'), title: () => t('Group the selected items into a folder'), hidden: () => selected.size < 2 },
      { id: 'pin', icon: DOWNLOAD_ICON, label: () => allSelectedPinned() ? t('Remove from offline') : t('Available offline'), disabled: () => pinnableIds().length === 0 },
      { id: 'sessions', icon: HISTORY_ICON, label: () => t('View sessions'), title: () => t('Open Projects filtered to the selected tools’ saved sessions'), disabled: () => sessionToolIds().length === 0 },
      { id: 'copies', icon: COPIES_ICON, label: () => t('Make copies…'), title: () => t('Make copies of the selected tools and edit them together or as a sheet'), hidden: () => copyableIds().length < 2 },
      { id: 'to-projects', icon: icon('folder'), label: () => t('Add to Projects'), title: () => t('Save each selected tool as a session in Projects'), hidden: () => !toProjects.canAdd(selected) },
      { id: 'fav', icon: STAR_ICON, label: () => allSelectedFav() ? t('Unfavourite') : t('Favourite') },
      { id: 'hide', icon: EYE_ICON, label: () => allSelectedHidden() ? t('Unhide') : t('Hide') },
      // Single-selection extras: the same About + Copy link the context menu carries,
      // here so touch users reach them from the selection toolbar too.
      { id: 'info', icon: INFO_ICON, label: () => t('About'), hidden: () => selected.size !== 1 },
      { id: 'copylink', icon: LINK_ICON, label: () => t('Copy link'), hidden: () => selected.size !== 1 },
    ],
  };
  // The floating selection bar is lazy-loaded (lib/bulk-bar.ts, ~8 KB) OFF the boot
  // path - it is position:fixed and hidden until a tile is selected, so it never paints
  // on first frame. ensureBulkBar() injects + wires it (dispatch + Escape-clears) on the
  // first selection, a user gesture, and is idempotent; syncBulkBar() drives it after
  // (a no-op before the first selection, when the module isn't loaded and there's nothing
  // to show or hide). handleBulk/dropSelection are hoisted declarations below.
  let bulkMod: typeof import('../lib/bulk-bar.ts') | null = null;
  let bulkReady: Promise<typeof import('../lib/bulk-bar.ts')> | null = null;
  const ensureBulkBar = (): Promise<typeof import('../lib/bulk-bar.ts')> =>
    (bulkReady ??= import('../lib/bulk-bar.ts').then((m) => {
      bulkMod = m;
      const root = viewEl.querySelector('.launcher-folder-popover') ?? viewEl.querySelector('.gallery');
      if (root && !viewEl.querySelector('.gallery-bulkbar')) {
        root.insertAdjacentHTML('beforeend', m.bulkBarHtml(bulkBarCfg));
        // Bulk-action dispatch - delegated on the now-present, stable bar node.
        viewEl.querySelector<HTMLElement>('.gallery-bulkbar')?.addEventListener('click', (e) => {
          const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-bulk]');
          if (!btn) return;
          e.preventDefault();
          void handleBulk(btn.dataset.bulk!);
        });
        // Escape drops the selection (yielding to any open menu/dialog/field first).
        cleanups.push(m.wireEscapeClearsSelection({ active: () => selected.size > 0, clear: () => dropSelection() }));
      }
      return m;
    }));
  const syncBulkBar = (): void => {
    if (selected.size > 0) void ensureBulkBar().then((m) => m.syncBulkBar(viewEl, bulkBarCfg));
    else bulkMod?.syncBulkBar(viewEl, bulkBarCfg);
  };

  if (pinnedTools.size) {
    void pinnedRenderLayouts().then(layouts => layouts.forEach(warmEditorChunk)).catch(() => {});
  }
  // Favourites visible in the current catalog (not hidden by a flag) - the pill count.
  // Starred VIEW cards (their `view:`-keyed favourites) count too, but only in the
  // Utilities grid, the one place those tiles exist.
  const favCount = (): number => index.tools.filter(t => favourites.has(t.id) && !hidden.has(t.category) && !hiddenTools.has(t.id)).length
    + (opts.only === 'utility' ? utilityViews(speechOk).filter(v => favourites.has(viewFavKey(v.id)) && !hiddenTools.has(viewFavKey(v.id))).length : 0);

  const firstRunSpec = () => (profile?.favourites !== undefined || isProgrammeMember())
    ? null
    : resolveFirstRunToolIds(index.tools, hidden, hiddenTools, FIRST_RUN_FEATURED_MAX);
  const firstRunFeatured = (): Set<string> | null => {
    const spec = firstRunSpec();
    return spec ? new Set(spec.ids) : null;
  };
  const utilityFirstRun = (): FeaturedEntry[] | null => {
    if (opts.only !== 'utility' || profile?.favourites !== undefined || isProgrammeMember()) return null;
    return resolveFirstRunUtilityEntries(
      UTILITY_FIRST_RUN,
      index.tools,
      hidden,
      hiddenTools,
      (ref, order) => {
        const v = viewByRef(ref);
        return v ? { id: ref, name: v.name, icon: utilityViewIcon(v.id, v.icon), href: v.href, featured: { blurb: v.description, order } } : null;
      },
      (t, order) => { const e = toFeaturedEntry(t); return { ...e, featured: { ...e.featured, order } }; },
    );
  };
  const featuredEntriesNow = (): FeaturedEntry[] => {
    const seededUtilities = utilityFirstRun();
    if (seededUtilities) return seededUtilities;
    const seen = new Set<string>();
    const out: FeaturedEntry[] = [];
    const spec = firstRunSpec();
    if (spec?.custom) {
      for (const id of spec.ids) {
        const t = index.tools.find(x => x.id === id);
        if (t && !seen.has(t.id)) { const e = toFeaturedEntry(t); out.push({ ...e, featured: { ...e.featured, order: out.length } }); seen.add(t.id); }
      }
      return out;
    }
    const promoted = firstRunFeatured() ?? favourites;
    for (const t of index.tools) {
      if (!seen.has(t.id) && promoted.has(t.id) && !hidden.has(t.category) && !hiddenTools.has(t.id)) { out.push(toFeaturedEntry(t)); seen.add(t.id); }
    }
    // Starred VIEW cards (Verify, Unpack, Colour Lab) promote into the
    // hero strip exactly like starred tools - as icon-hero tiles, since a view has
    // no preview or render path. `href` routes the tile to the view (the same
    // non-tool-tile mechanism the Projects ribbon uses), and the `view:`-prefixed
    // id can never collide with a tool's. Utilities grid only - the tiles
    // themselves exist nowhere else.
    if (opts.only === 'utility') {
      for (const v of utilityViews(speechOk)) {
        if (favourites.has(viewFavKey(v.id)) && !hiddenTools.has(viewFavKey(v.id))) {
          out.push({ id: viewFavKey(v.id), name: v.name, icon: utilityViewIcon(v.id, v.icon), href: v.href, featured: { blurb: v.description } });
        }
      }
    }
    return out;
  };
  const featuredEntries: FeaturedEntry[] = featuredEntriesNow();

  // Featured hero view mode (Gallery strip vs Cover Flow), persisted like the sort.
  // Declared here (before the markup) since the popover's segmented control reads it.
  // The shared looping fan supports touch at every viewport size.
  let featuredView: FeaturedViewMode = 'coverflow';
  try {
    const savedView = localStorage.getItem(FEATURED_VIEW_STORAGE);
    if (savedView && (FEATURED_VIEWS as readonly string[]).includes(savedView)) featuredView = savedView as FeaturedViewMode;
  } catch { /* storage off */ }
  const urlFeaturedView = new URLSearchParams(opts.params || '').get('view');
  if (urlFeaturedView && (FEATURED_VIEWS as readonly string[]).includes(urlFeaturedView)) featuredView = urlFeaturedView as FeaturedViewMode;
  // An automated screenshot run always frames the filmstrip, never Cover Flow - the
  // house rule for docs shots, and it is about the OUTPUT format, not taste. Cover
  // Flow fans its covers with a 3-D `rotateY`; `parseCssMatrix` refuses 3-D matrices,
  // so a vector capture falls back to the axis-aligned box and the covers come out
  // mis-scaled or blank. Cover Flow also has to keep its rAF loop running to lay the
  // fan out (see featured-row.ts, `if (coverflow || !reduced) startRaf()`), so it can
  // never be fully still. The filmstrip is both vector-expressible and static.
  // perf-ui forces the flat filmstrip too (reusing the capture path): Cover Flow's 3-D fan
  // keeps a rAF loop running just to lay itself out, so it can never be still - the whole
  // point of the perf mode. Off by default ⇒ byte-identical.
  if (captureNeutralPinned() || perfUiOn()) featuredView = 'gallery';

  // Utilities live in the grid like every other category now - their own "Utilities"
  // filter pill, always sorted LAST (categoryRank → Infinity). The old bottom carousel
  // is gone; a utility renders as a regular tile.
  const visibleCats = Object.keys(grouped)
    .filter(cat => !hidden.has(cat))
    .sort((a, b) => categoryRank(a) - categoryRank(b));

  // At most ONE non-modal first-run surface per visit (plans/137 A1). The
  // candidates keep their own flags and copy; the ladder only decides which one
  // gets the slot: privacy notice, else the personalise nudge, else the offline
  // nudge. It renders HIDDEN and is revealed by revealFirstRunBanner() below,
  // once the welcome modal has been ruled out - on a visit where the welcome
  // shows, nothing else does, and the answer to that is async (token discovery).
  // Placed ahead of the content so the phone-width nudge reads as an in-flow
  // card at the top of the gallery (A4); the privacy strip is fixed either way.
  const firstRunBanner = taskVisit() ? '' : firstRunBannerMarkup(profile, isProgrammeMember());

  const cardSizeView = opts.only ? 'utilities' : 'tools', cardSize = readCardSize(cardSizeView);
  let browseLayout = readLayout(cardSizeView, opts.params, GALLERY_LAYOUTS);
  const browseDensity = readDensity(cardSizeView);
  let favStripOn = readFavStripOn(cardSizeView);
  const launcherSurface = opts.only === 'utility' ? 'utilities' : 'tools';
  const hasInitialLauncher = hasSavedLauncherOrder(profile, launcherSurface);
  const sortOptions = gallerySortKeys(opts.only === 'utility'), visibleTools = index.tools.filter(t => !hidden.has(t.category)), deepLinkEarly = new URLSearchParams(opts.params || ''), entryBanner = taskVisit() ? { hasResume: false, html: '' } : renderGalleryEntryMarkup({ only: opts.only, hasDirectTask: Boolean(toolById.get(deepLinkEarly.get('tool') ?? deepLinkEarly.get('history') ?? '')), savedEntries: sortedSaved, tools: visibleTools, hiddenTools, capabilities: host.capabilities }, { only: opts.only, savedCount: savedEntries.length, userTemplateCount: gtpl.own.length, tools: visibleTools, hiddenTools, capabilities: host.capabilities, gtpl });
  // Render shell. The pill bar + masonry are filled by render(); the footer
  // (Pro link, search, info link) is left exactly as before.
  viewEl.classList.add('has-masonry');
  viewEl.innerHTML = `
    <div class="gallery${featuredEntries.length && favStripOn ? ' has-featured' : ''}">
      <h1 class="visually-hidden">${opts.only ? t('Lolly - utilities') : t('Lolly - tools gallery')}</h1>
      ${viewTopbarHtml({
        active: opts.only ? 'utilities' : 'tools',
        right: `
          ${visibleCats.length ? viewOptionsButtonHtml('gallery-viewopts', { controls: 'filter-popover' }) : ''}
          ${historyFabHtml(sortedSaved.length)}`,
        popover: visibleCats.length ? `
          <div class="filter-popover view-options" id="filter-popover" role="group" aria-label="${escape(t('View options'))}" hidden>
            ${featuredEntries.length ? favouritesViewSection(featuredView, { show: favStripOn }) : ''}
            ${viewOptionsSection(t('Layout'), layoutControlHtml('gallery-layout', browseLayout) + cardSizeHtml(cardSize, browseLayout === 'list') + densityHtml('gallery-density', browseDensity) + (opts.only ? '' : galleryMotionToggleHtml()))}
            ${sortSection('gallery-sort', sortOptions.map(k => ({ id: k, label: t(SORT_LABELS[k]) })), hasInitialLauncher ? 'custom' : 'recent', false)}
            ${viewOptionsSection(t('Filter'), `<div class="filter-pop-pills" aria-label="${escape(t('Filter tools by category'))}"></div>`)}
          </div>` : '',
        profile: { firstname: profile.firstname },
      })}
      ${visibleCats.length ? `<div class="filter-backdrop" hidden></div>` : ''}

      ${firstRunBanner}

      ${visibleCats.length === 0 ? galleryEmptyHtml(index.tools.length === 0) : `
        <div class="featured-mount"></div>
        ${entryBanner.html}
        ${homeShelvesHtml(opts.only)}
        <p class="gallery-search-status visually-hidden" role="status" aria-live="polite"></p>
        <div class="tool-masonry${opts.only === 'utility' ? ' tool-masonry--utility' : ''}"${cardSizeAttr(cardSize)}${layoutAttr(browseLayout)}${densityAttr(browseDensity)}></div>
      `}
    </div>
  `;

  if (!opts.only) void fillPublishedShelf(viewEl, host, rawIndex.tools, initialQuery); // views/published-shelf.ts

  // Hidden until the ladder reveals it (see revealFirstRunBanner) - and hidden
  // from the accessibility tree with it, so a screen reader isn't told about a
  // banner this visit may never show. Pending until the ladder decides, so a waiting
  // notice (lib/first-run-prompts.ts) cannot appear over the banner.
  const firstRunEl = holdFirstRunBanner(viewEl.querySelector<HTMLElement>('.privacy-notice, .personalize-nudge'));

  /** Show the one banner this visit is allowed, if there is one. Each mount is a
   *  no-op when its own markup isn't the one that won the slot.
   *
   *  "Visit" means the FIRST gallery mount of this browser session (plans/142
   *  W3): an operator bouncing home between tools all afternoon used to be
   *  dealt the next ladder rung on every return - covering the top-right
   *  controls they were reaching for, mid-flow. A sessionStorage flag keeps the
   *  later mounts of the same session quiet; a new browser session (tomorrow)
   *  deals the next rung as before, so the ladder still empties - just one rung
   *  per sitting, not one per bounce. */
  const BANNER_DEALT_KEY = 'lolly-banner-dealt';
  // Grace window: the boot fast-path can re-mount this gallery seconds later
  // when the post-sync tool index arrives (main.ts), and that re-mount must
  // re-reveal the SAME banner - only a genuinely later return stays quiet.
  const BANNER_REDEAL_GRACE_MS = 15_000;
  const revealFirstRunBanner = (): boolean => {
    if (!firstRunEl) return false;
    try {
      const stamp = Number(sessionStorage.getItem(BANNER_DEALT_KEY));
      if (stamp && Date.now() - stamp > BANNER_REDEAL_GRACE_MS) return false;
      if (!stamp) sessionStorage.setItem(BANNER_DEALT_KEY, String(Date.now()));
    } catch { /* storage off - fall through and show, matching the old cadence */ }
    firstRunEl.hidden = false;
    mountPrivacyNotice(viewEl);
    mountPersonalizeNudge(viewEl, host);
    mountOfflineNudge(viewEl, host);
    return true;
  };

  // Wires the language menu + the profile pill's mobile menu, and (via `headshotId`)
  // resolves the profile-pill avatar OFF the first-paint path - the headshot is a blob
  // fetch + createObjectURL (and the stored object URL goes stale across reloads, so
  // it must be re-fetched by id) - awaiting it before the initial innerHTML delayed
  // the whole gallery. The pill renders name-only immediately; once the headshot
  // resolves the <img> swaps in. `openHistoryOverlay` is a hoisted function
  // declaration, so referencing it here (before its textual definition) is safe.
  mountViewTopbar(viewEl, host, {
    profileMenu: { savedCount: sortedSaved.length, onHistory: openHistoryOverlay },
    headshotId: profile.headshot?.id,
  });

  // Universal drop front door: any file dragged onto the gallery is sniffed and routed
  // (design → Design, PDF → import/compress, media → library or /verify). Scoped to this
  // view's root (its listeners die with the node on navigation) - never a window/document-global
  // handler. drop-router is dynamic-imported off the boot path, seconds after the paint on a slow
  // first visit, so holdEarlyDrops() above keeps a file dropped before then for it (lib/drop-early.ts).
  // The cast is erased: the concrete web host carries the picker's upload surface.
  void import('../lib/drop-router.ts').then((m) => m.attachDropRouter(viewEl, host as unknown as PickerHost));

  // Empty catalog: re-sync, then remount through navigate() ('lolly:remount'), which cleans up and keeps the WebGPU guard.
  viewEl.querySelector('.gallery-retry')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    btn.textContent = t('Retrying…');
    await syncCatalog(host as unknown as Parameters<typeof syncCatalog>[0]);
    if (btn.isConnected) window.dispatchEvent(new Event('lolly:remount'));
  });

  const pillbar    = viewEl.querySelector<HTMLElement>('.filter-pop-pills'); // category pills now live in the filter popover
  const masonry    = viewEl.querySelector<HTMLElement>('.tool-masonry');
  const gallery = masonry?.closest<HTMLElement>('.gallery');

  const { cleanups, previewQueue } = createGalleryLifecycle(viewEl); wireResumeCard(viewEl, masonry, (el) => openResume(el, savedEntries)); cleanups.push(onAccountScopeChange(() => purgeGalleryScope(viewEl, savedEntries, sortedSaved, entriesByTool, () => mounted && render())));
  // False once this gallery is no longer the mounted view - a background job that
  // outlives it (pinSelection) checks this before touching the bar.
  let mounted = true;
  cleanups.push(() => { mounted = false; });
  cleanups.push(retainPreviewImages(viewEl));

  // A single punchy, bassy, breathy "ahhh" on arrival at the gallery - one-shot (no loop),
  // gesture-gated, silent when sound is off. Cancel on leave so a pending one can't fire elsewhere.
  playGalleryAah();
  cleanups.push(() => cancelArrivalAah());

  // ── Multi-select: marquee + Shift-range (lib/tile-select.ts, shared with
  // projects/catalog) over the tiles' top-left selection dots. Everything repaints
  // IN PLACE - applyView()'s live-node model must never see a re-render here.
  const selectableTiles = (): HTMLElement[] =>
    [...(viewEl.querySelector('.launcher-folder-grid') ?? masonry ?? viewEl).querySelectorAll<HTMLElement>('.gtile[data-select-ref]')];
  function paintSelection(): void {
    paintGallerySelection(viewEl, selected);
    syncBulkBar();
  }
  // Marquee + Shift-range wiring (lib/tile-select.ts) is lazy-loaded OFF the boot path:
  // the select dots are already-painted HTML, and the drag-marquee / shift-anchor is a
  // gesture surface, never first paint. Imported fire-and-forget at mount (~ms same-origin);
  // a dot-click or marquee-start in that sliver just no-ops once. resetAnchor/onDotClick
  // below guard on the handle for exactly that window.
  let tileSelect: ReturnType<typeof import('../lib/tile-select.ts')['wireTileSelect']> | null = null;
  void import('../lib/tile-select.ts').then((m) => {
    // Torn down before the chunk arrived: wiring now would put listeners on the
    // persistent #view host whose cleanup already ran, so nothing would remove them.
    if (!mounted) return;
    tileSelect = m.wireTileSelect({
      host: viewEl,
      tiles: selectableTiles,
      refOf: (el) => el.dataset.selectRef!,
      current: () => new Set(selected),
      setRefs: (refs) => { selected.clear(); for (const r of refs) selected.add(r); paintSelection(); },
      clear: () => dropSelection(),
      // Never start a box on a tile, the strips, the chrome bars, a popover, or any
      // control - only in a genuine gap between cards.
      noStart: '.gtile, .featured, .featured-mount, .gallery-topbar, .gallery-footer, '
        + '.filter-popover, .filter-backdrop, .gallery-bulkbar, .gallery-no-results, '
        + 'button, a, input, select, label, dialog',
    });
    cleanups.push(() => tileSelect?.destroy());
  });
  // Empty the selection AND forget the Shift-anchor together (a stale anchor would
  // become the far end of the next Shift-click's range).
  function dropSelection(): void {
    selected.clear();
    tileSelect?.resetAnchor();
    paintSelection();
  }
  // Escape-clears-selection is installed WITH the lazy bulk bar (ensureBulkBar above):
  // there is nothing to clear until a first selection exists, and that first selection
  // is what loads the bar module that owns the handler.

  // Selection dots - delegated on the persistent masonry node so the per-render
  // innerHTML rebuilds don't orphan the handler. Shift-click extends from the anchor.
  wireGallerySelectionDots(gallery, (ref, shiftKey) => {
    tileSelect?.onDotClick(ref, shiftKey, () => {
      if (selected.has(ref)) selected.delete(ref); else selected.add(ref);
      paintSelection();
    });
  });

  // Bulk-bar dispatch is delegated inside ensureBulkBar() at injection time (the bar is
  // lazily built on the first selection), so it can't be bound here to a not-yet-present node.

  // ── Context menu: right-click / long-press on any tile (bulk variant inside a
  // multi-selection) - lib/context-menu.ts, lazy-loaded OFF the boot path (a right-click
  // surface, never first paint). Imported fire-and-forget at mount so it resolves in ~ms
  // same-origin; a right-click landing in that sliver just no-ops that once. ctxMod backs
  // tileMenuHtml/bulkMenuHtml's menuItemHtml, which only run via the callbacks below.
  let ctxMod: typeof import('../lib/context-menu.ts') | null = null;
  let ctxMenuRef: import('../lib/context-menu.ts').TileContextMenuHandle | null = null;
  void import('../lib/context-menu.ts').then((m) => {
    // Boot mounts the gallery twice in quick succession (the first paint, then the
    // catalog-sync remount). A first mount torn down before this chunk arrived used to
    // wire its menu onto #view anyway, after its cleanup had run, so the listener was
    // never removed. Registered first, that stale menu took every right-click: it acted
    // on the torn-down mount's state (Add to favourites changed nothing on screen) and
    // its preventDefault made the live mount's handler stand aside.
    if (!mounted) return;
    ctxMod = m;
    const ctxMenu = m.wireTileContextMenu({
      host: viewEl,
      tileSelector: '.gtile[data-select-ref], .gtile[data-launcher-group]',
      refOf: (el) => el.dataset.launcherGroup ? `group:${el.dataset.launcherGroup}` : (el.dataset.selectRef ?? null),
      isBulkTarget: (ref) => !ref.startsWith('group:') && selected.size > 1 && selected.has(ref),
      singleHtml: (tgt) => tileMenuHtml(tgt.ref),
      bulkHtml: () => bulkMenuHtml(),
      presentation: 'sheet',
      head: (tgt, kind) => gallerySheetHead(tgt, kind, (ref) => (isViewRef(ref) ? viewByRef(ref)?.name : toolById.get(ref)?.name)),
      onAction: (act, tgt) => { void onMenuAction(act, tgt?.ref ?? null); },
    });
    ctxMenuRef = ctxMenu;
    cleanups.push(wireGalleryCardMenus(viewEl, selected, ctxMenu));
    // The favourites strip's own tile menu: Open / Unfavourite / Share (gallery-strip-menu.ts).
    if (!featuredMount || !authorised()) return;
    const stripMenu = wireStripMenu(m, {
      host: featuredMount, tileAt: (x, y) => featuredHandle?.tileAt(x, y) ?? null,
      nameOf: (ref) => isViewRef(ref) ? viewByRef(ref)?.name : toolById.get(ref)?.name,
      openable: (ref) => !unavailableIds.has(ref), isFavourite: (ref) => favourites.has(ref),
      linkFor, copyLink, onAction: (act, ref) => { void onMenuAction(act, ref); },
    });
    cleanups.push(() => stripMenu.destroy());
  });

  // Mount the cinematic featured hero row (the user's favourited tools) at the top. It
  // renders + caches its own looks lazily; the gallery toggles its visibility as the
  // search / filter / hide-previews state changes, and drives the view mode
  // (Gallery | Cover Flow) from one control. Empty (no favourites yet) → not mounted.
  const featuredMount = viewEl.querySelector<HTMLElement>('.featured-mount');
  let featuredHandle: FeaturedRowHandle | null = null;
  cleanups.push(() => featuredHandle?.destroy());
  // (Re)mount the featured hero strip with the given entries, destroying any prior
  // instance first. Called on mount and again whenever favourites change (a starred tool
  // joins the strip). Toggles `has-featured` so the layout collapses if the strip empties.
  function mountFeatured(entries: FeaturedEntry[]): void {
    if (!featuredMount || !authorised()) return;
    featuredHandle?.destroy();
    const shown = favStripOn ? entries : [];
    if (!shown.length) featuredMount.replaceChildren();   // destroy() leaves the markup for a re-mount to rewrite
    featuredHandle = shown.length
      // The 'gallery' favourites strip is STATIC now (Andy 2026-08-10): no marquee drift,
      // no example/preset cross-fade - a favourite is the tool's single template, swipe/drag
      // only. Cover Flow keeps its own motion, so only opt the gallery mode into staticStrip.
      ? mountFeaturedRow(featuredMount, shown, host, { viewMode: featuredView, favourites, staticStrip: featuredView === 'gallery', previewQueue })
      : null;
    viewEl.querySelector('.gallery')?.classList.toggle('has-featured', shown.length > 0);
  }
  // Rebuild the strip from the current favourites, then re-apply visibility (a filtered /
  // searched view keeps it hidden).
  function refreshFeatured(): void { mountFeatured(featuredEntriesNow()); utilTones?.stamp(); updateFeaturedVisibility(); }
  if (featuredMount) mountFeatured(featuredEntries);
  // Featured view-mode segmented control (Gallery | Cover Flow) in the filter popover - 
  // drives BOTH strips.
  // Scoped to the Featured-view seg specifically - the hook is segHtml()'s own
  // `data-be-seg` name, not the (translated) aria-label, so another .view-seg landing in
  // this popover later can't be grabbed by mistake.
  // The popover is view options only: Theme lives in the profile menu + /profile
  // Appearance, Sound/Neurospicy on the /profile sound card, so neither is duplicated here.
  const viewSeg = viewEl.querySelector<HTMLElement>('.view-seg[data-be-seg="featured-view"]');
  const paintViewSeg = (): void => viewSeg?.querySelectorAll<HTMLElement>('[data-view]').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.view === featuredView)));
  paintViewSeg();
  viewSeg?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-view]');
    if (!btn) return;
    const next = btn.dataset.view as FeaturedViewMode;
    const changed = next !== featuredView;
    featuredView = next;
    updateRouteParams({ view: featuredView });
    try { localStorage.setItem(FEATURED_VIEW_STORAGE, featuredView); } catch { /* storage off */ }
    paintViewSeg();
    // Re-mount (not setViewMode) so the strip re-reads `staticStrip` for the new mode:
    // Gallery is static, Cover Flow animates. setViewMode only flips `coverflow` and leaves
    // `reduced`/the variant queue armed from mount, so a Cover Flow → Gallery switch would
    // keep drifting - exactly the marquee we're killing (Andy 2026-08-10).
    if (changed) {
      refreshFeatured();
      // Each mode has its own character: Cover Flow = cool & futuristic, Gallery = refined.
      playSfx(featuredView === 'coverflow' ? 'coverflow' : 'gallery');
    }
  });
  viewEl.querySelector<HTMLInputElement>('#filter-popover [data-favstrip-toggle]')?.addEventListener('change', (e) => {
    favStripOn = (e.target as HTMLInputElement).checked;
    writeFavStripOn(cardSizeView, favStripOn);
    refreshFeatured();
  });
  cleanups.push(wireGalleryMotionToggle(viewEl));
  // Landing state only: the strip is noise above a searched/filtered grid. It is KEPT
  // (collapsed to icon + text via .hide-previews) when previews are off - it doesn't
  // disappear, so the featured picks stay reachable.
  function updateFeaturedVisibility(): void {
    const show = !query && activeCat === 'all';
    if (featuredMount && featuredHandle) { featuredMount.hidden = !show; featuredHandle.setVisible(show); }
  }

  // A demo preview can be absent - it's a build artifact (catalog/previews/) that,
  // though committed, can be missing on a fresh checkout / before `pnpm run previews`,
  // or drift from the index. The hero img then errors; drop the broken <img> and let
  // the always-present icon backdrop (rendered behind every preview) stand in, so the
  // card shows the tool's own icon rather than a broken image - never a blank or
  // broken tile. Error events don't bubble, so listen in the capture phase. Saved-
  // session thumbs are data: URLs and never hit this path.
  gallery?.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('gtile-hero-img')) return;
    const hero = img.closest('.gtile-hero--preview');
    if (!hero) return; // a saved-session hero failing is handled elsewhere; only demo previews
    // Reveal the hero: the armed cascade keys off .is-ready, normally added on img
    // *load* - which now never fires - so add it here or the tile stays invisible
    // under .previews-armed. The icon backdrop behind the (now-removed) img shows through.
    img.remove();
    hero.classList.add('is-ready', 'gtile-hero--icononly');
  }, true);

  // Demo previews start hidden on the cold paint (the masonry is "previews-armed" - 
  // see armPreviewReveal) and fade in only once their image has actually decoded, so
  // the first view never flashes a blank or half-loaded preview - each appears on its
  // own as it arrives. Like the error handler above, load doesn't bubble → capture.
  gallery?.addEventListener('load', (e) => {
    // A committed preview is usually an <img>, but an animated HTML card is an <iframe>
    // (see previewMedia) - both fire a capture-phase load, and both reveal the hero.
    const el = e.target;
    if (!((el instanceof HTMLImageElement || el instanceof HTMLIFrameElement) && el.classList.contains('gtile-hero-img'))) return;
    el.closest('.gtile-hero--preview')?.classList.add('is-ready');
  }, true);

  // First-visit "open what you see": a left-click on an example preview - or anywhere on a
  // card whose strip is currently showing an example look - opens the tool SEEDED with that
  // exact look, rather than a blank session. So the carousel state you're looking at is the
  // first setup you land in (openExample). Modified / middle clicks fall through to the
  // slide's plain href, so cmd/ctrl/middle-click still open a fresh tab. Delegated on the
  // persistent masonry node (attached once) so it survives the innerHTML rebuilds in render().
  gallery?.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const target = e.target as HTMLElement;
    // Controls with their own behaviour (resume, the selection dot, carousel nav/dots)
    // already stopPropagation or preventDefault; skip anything inside them defensively.
    // The "+ New" chip and Card's quiet "+ New" icon too: each must reach the template
    // chooser un-seeded, so the example-look hijack below must never claim its click.
    if (target.closest('.gcar-dot, [data-resume], [data-select], .gtile-tpl, .gtile-new-icon')) return;
    const tile = target.closest<HTMLElement>('.gtile');
    const gcar = tile?.querySelector<HTMLElement>('.gcar');
    if (!tile || !gcar) return;
    // A click landing ON an example slide uses THAT slide; a click on the card's name / body
    // uses whichever look is currently centred. Either way, null → not an example (paged page,
    // resume frame, or no strip) → leave the default new-session open untouched.
    const clickedSlide = target.closest<HTMLElement>('.gcar-slide[data-ex-index]');
    const idx = clickedSlide ? Number(clickedSlide.dataset.exIndex) : activeExampleIndex(gcar);
    if (idx === null || Number.isNaN(idx)) return;
    e.preventDefault();
    void openExample(tile.dataset.toolId!, idx, tile);
  });

  // The cover links (.gcar-open carousel covers, .gtile-hero tile previews) are
  // aria-hidden duplicates of the card's real name link, kept clickable for mouse +
  // right-click-open. They must never RECEIVE focus: focus inside an aria-hidden
  // subtree is exactly what trips Chrome's "Blocked aria-hidden ... descendant retained
  // focus" console warning. Preventing mousedown's default blocks the focus move (and
  // text-selection) without cancelling the click, so navigation and open-in-new-tab
  // still fire. tabindex="-1" already keeps them out of the tab order.
  gallery?.addEventListener('mousedown', (e) => {
    if ((e.target as HTMLElement).closest('.gcar-open, .gtile-hero')) e.preventDefault();
  });

  const searchStatus = viewEl.querySelector<HTMLElement>('.gallery-search-status');
  const filterFab  = viewEl.querySelector<HTMLButtonElement>('.filter-fab');
  const filterPop  = viewEl.querySelector<HTMLElement>('.filter-popover');
  const filterBackdrop = viewEl.querySelector<HTMLElement>('.filter-backdrop');

  // `#/?cat=&sort=&dir=` seed the browse state for THIS mount - the shape a shared
  // link, a docs recipe or a screenshot run needs to land on a known view. They
  // OUTRANK the stored preferences below but are never written back into
  // localStorage: a link someone pasted must not rewrite their own sort. Like `q`
  // and the dialog flags, they restore this view without saving a preference.
  // User changes update the address. Unknown values keep the stored default.
  const routeParams = new URLSearchParams(opts.params || '');
  let activeCat = 'all';   // active category pill
  // The pill vocabulary exactly: 'all', the favourites sentinel, and whatever
  // categories this profile actually shows (feature flags + only-mode already
  // pruned them). A Set, so an inherited key like 'constructor' can't answer yes.
  const urlCat = routeParams.get('cat');
  if (urlCat && new Set<string>(['all', FAV_CAT, ...visibleCats]).has(urlCat)) activeCat = urlCat;
  let query = initialQuery.toLowerCase();  // current search text (lowercased)
  // The query folded + tokenized ONCE per change (mount + each debounced
  // keystroke), not per tile - matchesQuery runs over every tile per applyView.
  let queryTokens = tokenize(initialQuery);
  let { sortKey, sortDir } = readGallerySort(routeParams, opts.only === 'utility', SORT_KEY_STORAGE, SORT_DIR_STORAGE, hasInitialLauncher);
  const syncBrowseUrl = (): void => updateRouteParams({ q: query || null, cat: activeCat, sort: sortKey, dir: sortDir });
  // Entrance reveal runs the cascade once, on the cold mount - not when returning
  // from a tool (cards are already known) nor on filter/search re-renders (those
  // show instantly). Tracked here so render() can decide and disconnect cleanly.
  const isReturning = viewEl.classList.contains('is-returning');
  // (…and not on the mount that upgrades a slim paint to the full index either -
  // upgradesSlimPaint, decided at the top of this mount. See slimPaintedGrid.)
  // Read once at mount: the hero rotation timer and the
  // entrance cascade are both decided as the view is built, so a toggle mid-session
  // takes effect on the next gallery visit.
  // A capture run counts as reduced motion for the same reason the featured row does:
  // the tile cross-fade and the entrance cascade are JS-driven, so the harness's
  // FREEZE_CSS cannot still them, and a tile that has flipped to a different example
  // look between two runs rewrites the baseline. See featured-row.ts's `reduced`.
  const prefersReduced = prefersReducedMotion() || captureNeutralPinned();
  // Which theme-tagged example looks the tiles show (transparent-ink looks are filtered
  // to the matching UI theme - see galleryExampleLooks).
  const theme = { dark: currentTheme() !== 'light' };
  let firstPaint = true;
  let revealObserver: IntersectionObserver | null = null;
  cleanups.push(() => revealObserver?.disconnect());   // render() replaces it; unmount drops the last one

  // toolId → its live tile node, rebuilt only on a full render() (rare). applyView()
  // reads it to reorder + hide-show the existing tiles without re-stringifying them.
  const tileById = new Map<string, HTMLElement>();
  const { armCarousels, patchTheme, disconnect } = createGalleryPosters({
    host, masonry, toolById, tileById, unavailableIds, latestByTool, previewQueue, theme,
    active: () => mounted && authorised(),
    refreshLauncher: () => launcher?.refreshPreviews(),
    refreshFeaturedTheme: () => featuredHandle?.refreshTheme(),
  });
  cleanups.push(disconnect);
  if (masonry) cleanups.push(wireLookInterest(masonry, () => previewQueue.wake()));

  // Motion previews (plan 420): one dedicated player per visible shell.
  const tplMotion = templateMotionPreviews(host, openExample);
  const armMotion = (): void => { tplMotion.arm(masonry); };
  cleanups.push(() => { tplMotion.destroy(); });

  // Open a tool seeded with one of its manifest example looks - the first-visit path where
  // the preview the user clicked (or is watching) becomes the tool's opening configuration.
  // The seeded URL is built by the shared `toolSeedHref` helper (also used by the featured
  // row) so parseUrlState in the tool view seeds the identical inputs the tile rendered from,
  // and the two surfaces never drift; any failure falls back to a blank session.
  async function openExample(toolId: string, exIndex: number, tile?: HTMLElement | null): Promise<void> {
    tile?.classList.add('is-navigating');
    const tool = toolById.get(toolId);
    const look = tool ? resolveExamples(tool)[exIndex] : undefined;
    await openCardDestination(tile, toolId, galleryLookHref(toolId, look));
  }

  // No auto-advance: the example strips move only when the USER moves them
  // (arrows, dots, swipe/scroll). The old shared ticker rotated every visible
  // strip on a stagger - retired 2026-07-09 by request; a busy grid of
  // self-scrolling cards read as noise, and reduced-motion users already had
  // the static behaviour this makes universal.

  const primaryFmt = (t: GalleryTool) =>
    (t.exportable !== false && Array.isArray(t.formats) && t.formats.length) ? fmtLabel(t.formats[0]!) : '';
  const packToolIds = new Set(getPackMeta()?.toolIds ?? []);

  // Compare two filtered tools by the active sort. Every sort falls back to name so
  // the order is fully stable (ties never reshuffle between renders).
  const sortCompare = (a: GalleryTool, b: GalleryTool): number => compareGalleryTools(a, b, {
    sortKey, sortDir, leadRank, orderById, categoryRank, primaryFmt, packToolIds,
  });

  // The stable, full tile set: every tool that could ever show in the grid (feature
  // flags hide whole categories). Utilities live in the bottom strip in the default
  // browse view, but they ARE rendered as (hidden) grid tiles too so a search can
  // surface them - matchesQuery gates them to query-only (see below).
  // Search / category / sort only ever hide-show or reorder THIS set's tiles - they
  // never change membership - so we render it to the DOM once and mutate in place.
  const allTools = visibleGalleryTools(index.tools, hidden, unavailableIds);

  // Per-tool search haystacks, folded ONCE at mount (the tool set is stable - 
  // see allTools above): localized name/description PLUS the pristine English
  // stash (`en`, written by localizeToolIndex - plans/99 section 2e) so a Spanish
  // session still finds "Compress PDF" by "compress", plus the tags. Weights
  // are all 1 - this view only gates on match/no-match, it never ranks.
  const searchFields = new Map<string, SearchField[]>(allTools.map(t => [
    t.id,
    [t.name, t.en?.name, t.description, t.en?.description, ...(t.tags ?? []),
      // Template + preset names/categories (plans/142): the curated starting points
      // are the discovery layer - "poster" must find Design via its Poster template
      // even though no tool is called poster. Both overlays apply (plans/226).
      ...templateSearchTerms(gtpl, t),
    ]
      .filter((s): s is string => !!s)
      .map(text => ({ text: fold(text), weight: 1 })),
  ]));

  // The search + active-category predicate, WITHOUT the sort (assumes the tool is
  // already in allTools). Drives the in-place hide-show; sort is applied separately.
  const matchesQuery = (tool: GalleryTool): boolean => matchesGalleryFilter(tool, { onlyUtilities: !!opts.only, query, queryTokens, fields: searchFields, category: activeCat, favouriteCategory: FAV_CAT, favourites });

  function renderPills(): void {
    if (!pillbar) return;
    const total = index.tools.filter(t => !hidden.has(t.category ?? 'other') && !hiddenTools.has(t.id)).length
      + (opts.only === 'utility' ? utilityViews(speechOk).filter(v => !hiddenTools.has(viewFavKey(v.id))).length : 0);
    const categories = (opts.only === 'utility' ? [] : visibleCats).map(id => ({
      id, label: catLabel(id), count: grouped[id]!.filter(t => !hiddenTools.has(t.id)).length,
    }));
    pillbar.innerHTML = galleryPillsHtml({ activeCat, favCat: FAV_CAT, query, total, favCount: favCount(), categories });
  }

  // Persistent empty-state line - a real node (not markup) so it survives the in-place
  // filter passes; shown/hidden + re-messaged by applyView(). Lives inside the masonry
  // after the tiles, so with every tile hidden it's the only flowed column item.
  const noResults = document.createElement('p');
  noResults.className = 'gallery-no-results';
  noResults.hidden = true;

  // The grey "Show hidden tools" box - a persistent non-tile node like noResults,
  // kept LAST in the grid by applyView(). Present only while something in this
  // view's scope is hidden; clicking toggles the (per-mount) reveal, under which
  // hidden tiles show dimmed at the end of the grid with Unhide in their menus.
  // textContent only - no markup, so no new raw-HTML sink.
  const hiddenBox = document.createElement('button');
  hiddenBox.type = 'button';
  hiddenBox.className = 'gtile gtile--hiddenbox';
  hiddenBox.hidden = true;
  hiddenBox.addEventListener('click', () => { showHiddenTools = !showHiddenTools; applyView(); });
  // Everything hidden in THIS view's scope: grid tools (allTools already excludes
  // hidden categories) plus, in the Utilities view, hidden view cards.
  const hiddenInScope = (): number =>
    allTools.filter(t => hiddenTools.has(t.id)).length
    + (opts.only === 'utility' ? utilityViews(speechOk).filter(v => hiddenTools.has(viewFavKey(v.id))).length : 0);

  const defaultRecentTools = (): GalleryTool[] =>
    [...allTools]
      .filter(t => opts.only === 'utility' || t.category !== 'utility')
      .sort((a, b) => compareGalleryTools(a, b, { sortKey: 'recent', sortDir: 'desc', leadRank, orderById, categoryRank, primaryFmt, packToolIds }));
  const availableLauncherRefs = (): string[] =>
    opts.only === 'utility'
      ? [...utilityViews(speechOk).map(v => viewFavKey(v.id)), ...defaultRecentTools().map(t => t.id)]
      : defaultRecentTools().map(t => t.id);
  const canUseLauncherGrid = (): boolean =>
    browseLayout === 'grid' && !query.trim() && activeCat === 'all' && !showHiddenTools;
  let launcher: GalleryLauncherController | null = null;
  let wasLauncherView = false;
  const isLauncherGestureEnabled = (): boolean =>
    Boolean(launcher && canUseLauncherGrid() && (sortKey === 'custom' || (!launcher.hasPersonalOrder() && sortKey === 'recent' && sortDir === 'desc')));
  const isLauncherLayoutActive = (): boolean => Boolean(launcher?.hasPersonalOrder() && canUseLauncherGrid() && sortKey === 'custom');
  if (masonry) {
    launcher = mountGalleryLauncher(profile, launcherSurface, {
      gridEl: masonry,
      portalRoot: viewEl.querySelector<HTMLElement>('.gallery') ?? viewEl,
      host,
      getAvailableRefs: availableLauncherRefs,
      getHiddenRefs: () => hiddenTools,
      getSelectedRefs: () => selected,
      getItemMeta: (ref) => resolveGalleryLauncherItemMeta(ref, {
        onlyUtility: opts.only === 'utility',
        viewOf: viewByRef,
        toolOf: (id) => toolById.get(id),
        tileOf: (id) => tileById.get(id),
      }),
      isEnabled: isLauncherGestureEnabled,
      holdPreviews: previewQueue.hold,
      onDragMove: () => ctxMenuRef?.close(),
      onStationaryHold: (ref, tile, coords) => openGalleryOptionsMenu(ctxMenuRef, selected, ref, tile, coords),
      dragOut: toolDragOut(host, (ref) => (unavailableIds.has(ref) ? undefined : toolById.get(ref)?.name), announce), dropTarget: toProjects.target,
      onCloseGroup: () => placeGalleryBulkBar(viewEl, viewEl.querySelector('.gallery')),
      onOpenGroup: (_groupId, popoverGridEl) => {
        placeGalleryBulkBar(viewEl, popoverGridEl.parentElement);
        paintSelection();
        for (const car of popoverGridEl.querySelectorAll<HTMLElement>('.gcar')) wantLooks(car);
        previewQueue.wake();
      },
      onLayoutChange: () => {
        if (sortKey !== 'custom') {
          sortKey = 'custom';
          try { localStorage.setItem(SORT_KEY_STORAGE, 'custom'); } catch { /* storage off */ }
          const sel = viewEl.querySelector<HTMLSelectElement>('.gallery-sort');
          if (sel) sel.value = 'custom';
        }
        wasLauncherView = true;
        filterFab?.classList.toggle('has-active', activeCat !== 'all');
        utilTones?.stamp();
      },
      t: (s) => t(s),
    });
    cleanups.push(() => launcher?.destroy());
  }
  const galleryPlay = attachGalleryPlay(masonry, cleanups, {
    viewEl,
    scope: galleryScope,
    canAddToProjects: (ref) => toProjects.canAdd([ref]),
    onAddToProjects: (ref, tile) => toProjects.add([ref], null, { sourceEl: tile }),
    onOpenOptions: (ref, tile, coords, anchor) => openGalleryOptionsMenu(ctxMenuRef, selected, ref, tile, coords, anchor ?? null),
    isTouchShortcutSuppressed: () => isLauncherGestureEnabled(),
  });
  const utilTones = mountUtilityDualTones(viewEl, host, () => launcher?.refreshPreviews());
  cleanups.push(() => utilTones.destroy());

  // FULL rebuild: re-stringify EVERY tile in the stable set. Costly (re-inlines base64
  // session thumbs, re-hydrates example <img>s, recreates observers), so it runs only
  // on mount and when the underlying tool SET changes (a saved session deleted). Search
  // / category / sort / direction go through applyView() instead - nodes stay live.
  function render(): void {
    if (!masonry || !authorised()) return;
    // View-backed tiles lead the utility grid; they carry no data-tool-id, so the
    // sort pass below (which re-appends tool tiles in order) leaves them in place
    // at the front rather than shuffling them among the tools.
    const viewCards = opts.only === 'utility' ? utilityViews(speechOk).map(v => viewCardMarkup(v)).join('') : '';
    // Which tiles get eager, high-priority art. Sorted the way applyView() is about to
    // reorder the live nodes - `allTools`' own order is NOT the on-screen order, so
    // taking the first N of it would hand the priority hint to tiles further down the
    // grid. Search/category can still filter an eager tile out of view, but neither is
    // set on the cold load this exists for. mountFeatured() has already run by here, so
    // featuredHandle answers whether a hero row is taking the top of the viewport (and
    // the LCP image with it) - fewer grid tiles are above the fold when it is.
    const eagerIds = new Set(
      [...allTools].sort(sortCompare).filter(t => !hiddenTools.has(t.id))
        .slice(0, featuredHandle ? EAGER_TILES_WITH_HERO : EAGER_TILES).map(t => t.id),
    );
    masonry.innerHTML = viewCards + allTools
      .map(t => cardMarkup(t, latestByTool(t.id), host.capabilities, theme.dark, opts.only === 'utility', eagerIds.has(t.id), templateChip(gtpl, t)))
      .join('');
    syncDescriptions(masonry, browseLayout);
    masonry.append(noResults);
    masonry.append(hiddenBox);
    tileById.clear();
    tileOrderDirty = true;
    for (const el of masonry.querySelectorAll<HTMLElement>('.gtile')) { const id = el.dataset.toolId; if (id) tileById.set(id, el); }
    utilTones?.capture(masonry);
    launcher?.harvest();
    wireCards(masonry);
    // Order + hide-show the fresh tiles BEFORE measuring geometry for the reveal
    // cascade, so the wave reads in final on-screen order.
    revealObserver?.disconnect();
    const animateReveal = firstPaint && !document.documentElement.hasAttribute('data-browse-swap') && !isReturning && !prefersReduced && !upgradesSlimPaint;
    applyView();
    revealObserver = revealCards(masonry, animateReveal);
    // The preview reveal is the one thing a slim paint must NOT arm (plans/155 Task
    // 4.3). Armed, a demo-preview hero sits at opacity:0 until its image decodes - and
    // the icon backdrop lives INSIDE that hero, so arming it on the paint whose whole
    // purpose is "named tiles before any art" would hide the very placeholder the task
    // asks for. Un-armed, each tile shows its icon + the .gtile-iconfill-trace shimmer
    // immediately and the art appears over it as it arrives (the delegated load handler
    // still stamps .is-ready, which is what stops the shimmer - it is not gated on the
    // armed class).
    armPreviewReveal(masonry, animateReveal && !paintedFromSlim, firstPaint && !opts.only && !isReturning && !prefersReduced);
    armCarousels();   // covers first across the entire grid; extra templates remain lazy
    armMotion();      // motion previews: hover/focus on a mouse, the centered tile on touch
    galleryPlay?.sync();
    // Restore return focus for both Tools and Utilities (not gated on isReturning, which only tracks tool routes).
    if (firstPaint) galleryPlay?.restoreReturnFocus();
    firstPaint = false;
    // Hand THIS grid to the mount that will upgrade it, if it is a slim paint (see
    // slimPaintedGrid). Nothing to hand on otherwise - the top of the mount already
    // cleared the slot, so a paint from the full index can't leave one standing.
    if (paintedFromSlim) slimPaintedGrid = new WeakRef(masonry);
    // Capture only: stamp the view once every image (including the strips armCarousels
    // is still hydrating) has decoded, so a `waitSelector=` recipe frames a final page.
    settleForCapture(viewEl);
  }

  // IN-PLACE update for search / category / sort / direction - the hot path. Reorders
  // the existing tile nodes (append keeps them live, preserving hydrated <img src> and
  // IntersectionObserver registrations) and toggles a hide class on non-matching ones;
  // it never touches innerHTML, so nothing re-decodes and no observer is recreated.
  let tileOrderDirty = true;
  let sortedOrderKey = '';
  let orderedTools: GalleryTool[] = [];
  function applyView(): void {
    if (!masonry) return;
    renderPills();
    const nonDefaultSort = sortKey === 'custom' ? false : (sortKey !== 'recent' || sortDir !== 'desc');
    filterFab?.classList.toggle('has-active', activeCat !== 'all' || nonDefaultSort);
    updateFeaturedVisibility();

    let shown = 0;
    for (const t of allTools) {
      const el = tileById.get(t.id);
      if (!el) continue;
      const isHidden = hiddenTools.has(t.id);
      const match = matchesQuery(t) && (!isHidden || showHiddenTools);
      el.classList.toggle('is-filtered', !match);
      el.classList.toggle('is-hidden-tool', isHidden);
      if (match) shown++;
    }
    if (opts.only === 'utility') {
      shown += syncUtilityViewCards(masonry, utilityViews(speechOk), { query, queryTokens, activeCat, favCat: FAV_CAT, favourites, hiddenTools, showHiddenTools, viewFavKey });
    }

    if (isLauncherLayoutActive() && launcher) {
      shown = launcher.sync({ availableRefs: availableLauncherRefs(), hiddenRefs: hiddenTools }).length;
      wasLauncherView = true; tileOrderDirty = true; utilTones?.stamp();
    } else {
      if (wasLauncherView && launcher) {
        launcher.restoreFlatDom();
        wasLauncherView = false;
        tileOrderDirty = true;
      }
      const orderKey = `${sortKey}:${sortDir}`;
      if (orderKey !== sortedOrderKey) {
        orderedTools = [...allTools].sort(sortCompare);
        sortedOrderKey = orderKey;
        tileOrderDirty = true;
      }
      if (tileOrderDirty) {
        if (opts.only === 'utility') {
          const views = [...utilityViews(speechOk)];
          if (sortKey === 'az') views.sort((a, b) => (sortDir === 'asc' ? -1 : 1) * a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
          for (const v of views) { const el = masonry.querySelector<HTMLElement>(`[data-view-card="${v.id}"]`); if (el) masonry.append(el); }
        }
        for (const t of orderedTools) { if (hiddenTools.has(t.id)) continue; const el = tileById.get(t.id); if (el) masonry.append(el); }
        for (const t of orderedTools) { if (!hiddenTools.has(t.id)) continue; const el = tileById.get(t.id); if (el) masonry.append(el); }
        masonry.append(noResults, hiddenBox);
        tileOrderDirty = false;
        utilTones?.stamp();
      }
    }
    syncFirstMinuteVisibility(viewEl, browseLayout !== 'grid' || savedEntries.length > 0 || gtpl.own.length > 0 || Boolean(query.trim()) || activeCat !== 'all' || nonDefaultSort); syncResumeVisibility(viewEl, Boolean(query.trim()) || activeCat !== 'all');
    // The Show-hidden box: last in the grid, only while this view's scope has hidden
    // tiles, label flipping with the reveal. Plain text (see its creation above).
    const nHidden = hiddenInScope();
    hiddenBox.hidden = nHidden === 0;
    hiddenBox.textContent = showHiddenTools ? t('Hide hidden tools') : t('Show hidden tools ({n})', { n: nHidden });
    hiddenBox.setAttribute('aria-pressed', String(showHiddenTools));
    // Re-apply the selection highlight - render() rebuilds tiles unselected, and a
    // filter pass may have moved tiles under a live selection.
    paintSelection();
    galleryPlay?.sync();
    previewQueue.wake();
    if (shown === 0) {
      noResults.innerHTML = query
        ? tRaw('No tools match "<strong>{query}</strong>" - {button}', { query: escape(query.trim()), button: `<button type="button" class="gallery-retry" data-search-clear>${t('clear search')}</button>` })
        : activeCat === FAV_CAT
          ? t('No favourites yet - tap the <span class="star-inline" aria-hidden="true">★</span> on any tool to add it here.')
          : t('No tools to show.');
    }
    noResults.hidden = shown > 0;
    if (searchStatus) {
      searchStatus.textContent = query ? (tn('1 result', '{n} results', { n: shown })) : '';
    }
  }

  function wireCards(container: HTMLElement): void {
    // Example preview strips: arrows, dots, and pause-on-interaction. Re-wired each
    // render since innerHTML replaced the elements the prior listeners were bound to.
    container.querySelectorAll<HTMLElement>('.gcar').forEach(wireCarousel);
    // Prefetch tool files on hover; gallery-motion-player owns deliberate hover dwell.
    container.querySelectorAll<HTMLElement>('[data-new-tool]').forEach(el => {
      el.addEventListener('pointerenter', () => { prefetchTool(el.dataset.newTool); });
      el.addEventListener('click', () => el.closest('.gtile')?.classList.add('is-navigating'));
    });
    // Resume the latest session (the hero preview).
    container.querySelectorAll<HTMLElement>('[data-resume]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        el.closest('.gtile')?.classList.add('is-navigating');
        openResume(el, savedEntries);
      });
    });
    // Favourite / offline / About / history moved off the card: they live in the
    // context menu (right-click / long-press) and the selection toolbar, so the
    // card itself stays a clean open-or-resume surface.
  }

  if (pillbar) {
    pillbar.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
      if (!btn) return;
      activeCat = btn.dataset.cat!;
      if (query) { query = ''; queryTokens = []; setSearchBarValue(''); }
      syncBrowseUrl();
      applyView();
      // applyView() rebuilds the pills, dropping focus - restore it to the active one
      // so keyboard users aren't bounced to the top of the tab order. The popover
      // stays open so the choice (and the Hide-previews toggle) remain in reach.
      pillbar.querySelector<HTMLElement>('.gallery-pill.active')?.focus();
    });
  }

  // ── Filter popover: anchored dropdown on desktop, bottom sheet on mobile. ──
  // Matches the color-field popover conventions (Escape + outside-pointerdown
  // close, focus returns to the trigger).
  // The lifecycle (toggle `hidden`, aria-expanded, outside-pointerdown dismissal,
  // Escape, backdrop, focus restore) is the shared one in components/body-popover.ts - 
  // the catalog's view-options popover rides the same helper.
  const filterDisclosure = wireDisclosure(filterFab, filterPop, {
    backdrop: filterBackdrop,
    // Land on the active category pill so the popover's main choice is under the
    // keyboard immediately.
    initialFocus: pop => pop.querySelector<HTMLElement>('.gallery-pill.active, .gallery-pill'),
  });
  // If the view is torn down with the popover open, its document-level pointerdown
  // listener would outlive the detached tree - close() is idempotent and its default
  // returnFocus=false makes this a no-op when already closed.
  cleanups.push(() => filterDisclosure.close());

  // Sound + Neurospicy are no longer in this popover either: the app-level prefs live on
  // the /profile sound card (components/sound-toggle.ts's soundSwitchHtml), so the gallery
  // no longer imports sound-toggle at all - the ambient-audio modules it statically pulls
  // (atmosphere/neurospicy) stay off this route entirely, not just off the boot chunk.

  // "Hide previews" is no longer a per-gallery toggle: it moved to the profile's
  // Accessibility card as the "Hide colourful previews" pref (lib/a11y-prefs.ts),
  // and the CSS that collapses cards + the featured strip now keys off
  // html[data-a11y-previews="hidden"] directly - nothing to wire here.

  if (filterPop) wireCardSize(filterPop, cardSizeView, step => applyCardSize(viewEl.querySelector('.tool-masonry'), step));
  if (filterPop) {
    wireLayoutControl(viewEl.querySelector<HTMLElement>('.gallery')!, { view: cardSizeView, current: browseLayout, onChange: (mode) => { browseLayout = mode; applyLayout(masonry, mode); if (wasLauncherView || isLauncherLayoutActive()) applyView(); else syncFirstMinuteVisibility(viewEl, mode !== 'grid' || savedEntries.length > 0 || gtpl.own.length > 0 || Boolean(query.trim()) || activeCat !== 'all' || (sortKey !== 'custom' && (sortKey !== 'recent' || sortDir !== 'desc'))); } });
    wireDensityControl(filterPop, { view: cardSizeView, current: browseDensity, onChange: (density) => applyDensity(masonry, density) });
  }

  // Global sort - persisted like the theme; re-renders the grid in place.
  const sortSelect = viewEl.querySelector<HTMLSelectElement>('.gallery-sort');
  if (sortSelect) {
    sortSelect.value = sortKey;
    sortSelect.addEventListener('change', () => {
      sortKey = sortSelect.value as SortKey;
      try { localStorage.setItem(SORT_KEY_STORAGE, sortKey); } catch { /* storage off */ }
      syncBrowseUrl();
      applyView();   // reorder the live tiles in place - no re-render
    });
  }

  // Direction toggle: flips the active sort so the last results show first.
  const sortDirBtn = viewEl.querySelector<HTMLButtonElement>('.gallery-sort-dir');
  if (sortDirBtn) {
    const syncDirBtn = (): void => syncSortDir(sortDirBtn, sortDir === 'asc');
    syncDirBtn();
    sortDirBtn.addEventListener('click', () => {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      try { localStorage.setItem(SORT_DIR_STORAGE, sortDir); } catch { /* storage off */ }
      syncDirBtn();
      syncBrowseUrl();
      applyView();   // reorder the live tiles in place - no re-render
    });
  }

  // The search field lives in the persistent shell bar (components/search-bar.ts,
  // plans/99 M1) - the view claims it with its placeholder + the live-filter tap
  // and releases on unmount. The ✕, Escape ladder and debounce are the bar's.
  cleanups.push(claimSearchBar({
    placeholder: t('Search Lolly…'),
    ariaLabel: t('Search Lolly'),
    value: initialQuery,
    // Type-to-find on fine-pointer devices (the bar skips touch so the keyboard
    // doesn't pop over the gallery).
    autoFocus: true,
    onQuery: (raw) => { query = raw.toLowerCase(); queryTokens = tokenize(raw); syncBrowseUrl(); applyView(); searchShelf(viewEl, queryTokens); },
  }));

  // "clear search" link inside the empty-state line (rebuilt by applyView). The <p> node
  // persists across renders, so one delegated listener covers every future message.
  noResults.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-search-clear]')) clearSearchBar({ focus: true });
  });

  // Global saved-sessions overlay (folders over all tool + batch sessions),
  // opened from the history button beside the profile pill - and, on mobile, from
  // the consolidated profile menu (the standalone history button is hidden there).
  // User images are loaded lazily so folders that also hold images render here too.
  const historyFab = viewEl.querySelector<HTMLButtonElement>('.history-fab');
  async function openHistoryOverlay(): Promise<void> {
    // The thin recents dialog (plans/133 WP-10): the reopen rail + a Projects
    // hand-off. The full folder manager lives in /p now - one folder UI to
    // maintain; per-tool resume stays on the gallery cards' saved badges.
    // One-click resume (plans/142 W4): the freshest sessions, captioned by
    // filename first, else their tool's display name. The opener is shared with
    // Projects' avatar menu (plan 277 P10), so both open exactly this.
    // The web state bridge's list() carries filename + thumb beyond the HostV1
    // StateEntry (bridge/state.ts); the gallery's own type is the narrow one.
    const { openSavedSessionsDialog } = await import('../components/recents-dialog.ts');
    await openSavedSessionsDialog(sortedSaved as Array<typeof sortedSaved[number] & { filename?: string | null; thumb?: string | null }>,
      (id) => nameById.get(id) || id);
  }
  historyFab?.addEventListener('click', openHistoryOverlay);

  // A tool's saved-sessions dialog (the context menu's sessions row and the ?history deep-link
  // both land here). Deletes update the in-memory lists + FAB count immediately;
  // the heavy masonry re-render is deferred to onClose, which also restores focus
  // to the card's (stable) info button so keyboard focus isn't dropped to <body>.
  function openHistoryFor(tool: GalleryTool): void {
    showHistoryDialog(tool, entriesByTool.get(tool.id) ?? [], sessionSizes, host, {
      // Undo from the Trash toast (plan 277 P3) puts the row back. With the dialog still open the
      // redraw waits for its close (onClose), so the browser's focus return is not broken.
      onRestore: (entry, dialogOpen) => { reinsertSavedEntry(entry, tool.id, entriesByTool, sortedSaved, historyFab); if (!dialogOpen) render(); },
      onDelete: (slot) => {
        const arr = entriesByTool.get(tool.id) ?? [];
        const ai = arr.findIndex(x => x.slot === slot);
        if (ai >= 0) arr.splice(ai, 1);
        const si = sortedSaved.findIndex(x => x.slot === slot);
        if (si >= 0) sortedSaved.splice(si, 1);
        // Keep .history-fab mounted on Tools and Utilities even at zero saved sessions,
        // matching Projects and Assets so the desktop tab toggle never shifts sideways.
        syncHistoryFab(historyFab, sortedSaved.length);
      },
      onClose: () => {
        render();
        // Focus lands on the card's name link (the stable per-card control now that
        // the icon row is gone), so keyboard focus isn't dropped to <body>.
        tileById.get(tool.id)?.querySelector<HTMLElement>('.gtile-name')?.focus();
      },
    });
  }

  // ── Group actions (bulk bar + bulk context menu) and the per-tile context menu ──

  /** A tile's display name - tool name or view-card name - for announcements. */
  function refName(ref: string): string {
    return isViewRef(ref) ? (viewByRef(ref)?.name ?? ref) : (toolById.get(ref)?.name ?? ref);
  }

  /** Star or unstar the whole selection (smart toggle: all starred → unstar all). */
  function favouriteSelection(): void {
    if (!selected.size) return;
    const on = !allSelectedFav();
    for (const ref of selected) { if (on) favourites.add(ref); else favourites.delete(ref); }
    void saveFavourites(host, profile, favourites);
    refreshFeatured();
    applyView();
    announce(on ? t('{n} added to favourites', { n: selected.size }) : t('{n} removed from favourites', { n: selected.size }));
  }

  /** Hide (or unhide, when the whole selection is already hidden) the selection. */
  async function hideSelection(): Promise<void> {
    if (!selected.size) return;
    const unhide = allSelectedHidden();
    const n = selected.size;
    for (const ref of selected) { if (unhide) hiddenTools.delete(ref); else hiddenTools.add(ref); }
    tileOrderDirty = true;
    await saveHiddenTools(host, profile, hiddenTools);
    dropSelection();
    refreshFeatured();   // a hidden tool leaves the hero strip
    applyView();
    announce(unhide ? t('{n} unhidden', { n }) : t('{n} hidden - find them under “Show hidden tools”', { n }));
  }

  /** Hide/unhide one tile from its context menu. */
  async function hideOne(ref: string): Promise<void> {
    const unhide = hiddenTools.has(ref);
    if (unhide) hiddenTools.delete(ref); else hiddenTools.add(ref);
    tileOrderDirty = true;
    await saveHiddenTools(host, profile, hiddenTools);
    if (selected.delete(ref)) paintSelection();
    refreshFeatured();
    applyView();
    announce(unhide ? tRaw('{name} unhidden', { name: refName(ref) }) : tRaw('{name} hidden - find it under “Show hidden tools”', { name: refName(ref) }));
  }

  async function pinOne(id: string): Promise<void> {
    if (isViewRef(id) || unavailableIds.has(id)) return;
    await toggleOneGalleryPin({
      id, name: toolById.get(id)?.name ?? id, pinnedTools,
      pinOneTool: async (tid) => (await pinTool(tid, ids => prefetchAssetsById(host as unknown as Parameters<typeof prefetchAssetsById>[0], ids))).render?.layout,
      unpinOneTool: unpinTool, warmChunk: warmEditorChunk,
      onLogWarn: (tid, err) => host.log('warn', 'Offline pin failed', { toolId: tid, error: String(err) }),
    });
  }

  /**
   * Pin (or unpin) every pinnable tool in the selection as a BACKGROUND JOB, so the
   * run survives leaving the gallery and cancels from the global job toast. The bulk
   * bar is free again the moment the job is handed off - the toast owns the progress
   * line now, which is what stops a long run from disabling its own ✕ Clear.
   *
   * heavy: false - fetch + IndexedDB writes, no wasm inference, so this must neither
   * queue behind nor block a model job (the same rule lib/offline-run.ts states).
   * Cancel is cooperative: pinTool has no abort, so the loop polls between tools and
   * whatever was already pinned stays pinned. Failures are logged, the run continues.
   */
  function pinSelection(): void {
    const unpin = allSelectedPinned();
    const ids = pinnableIds().filter(id => (unpin ? pinnedTools.has(id) : !pinnedTools.has(id)));
    runGalleryPinSelection({
      unpin,
      ids,
      pinnedTools,
      nameOf: (id) => toolById.get(id)?.name ?? id,
      pinOneTool: async (id) => (await pinTool(id, arr => prefetchAssetsById(host as unknown as Parameters<typeof prefetchAssetsById>[0], arr))).render?.layout,
      unpinOneTool: unpinTool,
      warmChunk: warmEditorChunk,
      onLogWarn: (id, err) => host.log('warn', 'Offline pin failed', { toolId: id, error: String(err) }),
      onSyncBar: () => { if (mounted) syncBulkBar(); },
    });
  }

  /** Land in Projects filtered to the selected tools' saved sessions. */
  /** Copy the canonical link for one tile: /t/<id> for a tool (the crawler-visible
   *  share stub), the app route for a view card. Flashes "Copied!" on the trigger. */
  /** The shareable link for a tile: a view's own route, or a tool's short /t/ link. */
  function linkFor(ref: string): string {
    const v = isViewRef(ref) ? viewByRef(ref) : null;
    return v ? `${location.origin}${appPathname()}${v.href}` : `${location.origin}/t/${encodeURIComponent(ref)}`;
  }

  async function copyLink(ref: string | null, feedbackBtn: HTMLElement | null = null): Promise<void> {
    if (!ref) return;
    await copyGalleryTileLink(linkFor(ref), feedbackBtn);
  }

  /** Group two or more selected items into a new launcher folder and open its rename popover. */
  function groupSelection(): void {
    if (!launcher || selected.size < 2) return;
    const visibleOrder = selectableTiles().map(el => el.dataset.selectRef!).filter(ref => selected.has(ref));
    const orderedRefs = [...new Set([...visibleOrder, ...selected])];
    if (orderedRefs.length < 2) return;
    dropSelection();
    if (browseLayout !== 'grid' || query || activeCat !== 'all' || showHiddenTools || sortKey !== 'custom') {
      if (browseLayout !== 'grid') { browseLayout = 'grid'; applyLayout(masonry, 'grid'); }
      if (query) { query = ''; queryTokens = []; setSearchBarValue(''); }
      activeCat = 'all'; showHiddenTools = false; sortKey = 'custom';
      try { localStorage.setItem(SORT_KEY_STORAGE, 'custom'); } catch { /* storage off */ }
      const sel = viewEl.querySelector<HTMLSelectElement>('.gallery-sort');
      if (sel) sel.value = 'custom';
      syncBrowseUrl();
      applyView();
    }
    if (launcher.groupItems(orderedRefs, { open: true, editName: true })) {
      launcher.refreshPreviews();
      announce(t('Grouped {n} items', { n: orderedRefs.length }));
    }
  }

  /** Bulk bar (and bulk context menu) dispatch. */
  async function handleBulk(action: string): Promise<void> {
    if (action === 'clear') { dropSelection(); return; }
    if (action === 'group') { groupSelection(); return; }
    if (action === 'fav') { favouriteSelection(); return; }
    if (action === 'hide') { await hideSelection(); return; }
    if (action === 'pin') { pinSelection(); return; }
    if (action === 'copies') { openGalleryCopiesDialog(copyableIds(), (id) => toolById.get(id)?.name ?? id, (slot, data) => host.state.save(slot, data, null)); return; }
    if (action === 'to-projects') { await toProjects.add([...selected]); return; }
    if (action === 'sessions') { const ids = sessionToolIds(); if (ids.length) window.location.hash = `#/p?tools=${ids.map(encodeURIComponent).join(',')}`; return; }
    if (action === 'info') {
      const ref = [...selected][0];
      if (!ref) return;
      if (isViewRef(ref)) { const v = viewByRef(ref); if (v) showViewInfoDialog(v); }
      else showInfoDialog(toolById.get(ref), host, theme.dark, infoTemplates(gtpl, ref));
      return;
    }
    if (action === 'copylink') {
      await copyLink([...selected][0] ?? null, viewEl.querySelector<HTMLElement>('.gallery-bulkbar [data-bulk="copylink"]'));
    }
  }

  /** The per-tile context menu rows (right-click / long-press). */
  function tileMenuHtml(ref: string): string {
    const menuItemHtml = ctxMod!.menuItemHtml;   // set: only reached via the lazy ctx-menu callbacks
    const launcherRows = launcher && isLauncherGestureEnabled()
      ? launcher.buildLauncherMenuItems(ref).map(m => menuItemHtml(m.id, m.iconHtml, m.label)).join('')
      : '';
    if (ref.startsWith('group:')) return launcherRows;
    const fav = favourites.has(ref);
    const hiddenNow = hiddenTools.has(ref);
    const selRow = menuItemHtml('select', CHECK_ICON, selected.has(ref) ? t('Deselect') : t('Select'));
    if (isViewRef(ref)) {
      const v = viewByRef(ref);
      if (!v) return '';
      return [
        menuItemHtml('open', OPEN_ICON, t('Open')), selRow,
        menuItemHtml('fav', STAR_ICON, fav ? t('Remove from favourites') : t('Add to favourites')),
        launcherRows,
        menuItemHtml('copylink', LINK_ICON, t('Copy link')),
        menuItemHtml('info', INFO_ICON, t('About')),
        menuItemHtml('hide', EYE_ICON, hiddenNow ? t('Unhide') : t('Hide')),
      ].join('');
    }
    const tool = toolById.get(ref);
    if (!tool) return '';
    const unavailable = unavailableIds.has(ref);
    const n = countByTool(ref);
    // Ask lib/collab-availability.ts fresh on every open so tile menu and Share dialog agree.
    const collabStart = canStartCollab({ kind: 'tool', toolId: ref, mountable: !unavailable }, 'private');
    return [
      unavailable ? '' : menuItemHtml('open', OPEN_ICON, t('Open')), selRow,
      menuItemHtml('fav', STAR_ICON, fav ? t('Remove from favourites') : t('Add to favourites')),
      unavailable ? '' : menuItemHtml('to-projects', icon('folder'), t('Add to Projects')),
      unavailable ? '' : menuItemHtml('pin', DOWNLOAD_ICON, pinnedTools.has(ref) ? t('Remove from offline') : t('Available offline')),
      launcherRows,
      n > 0 ? menuItemHtml('history', HISTORY_ICON, tn('1 saved session', '{n} saved sessions', { n })) : '',
      collabStart ? menuItemHtml('collab', USERS_ICON, t('Start a collab')) : '',
      menuItemHtml('copylink', LINK_ICON, t('Copy link')),
      menuItemHtml('info', INFO_ICON, t('About')),
      menuItemHtml('hide', EYE_ICON, hiddenNow ? t('Unhide tool') : t('Hide tool')),
    ].join('');
  }

  /** The bulk context menu (right-click inside a multi-selection) - mirrors the bar.
   *  Head outside the nested role="menu" list, per the shared a11y shape. */
  function bulkMenuHtml(): string {
    const menuItemHtml = ctxMod!.menuItemHtml;   // set: only reached via the lazy ctx-menu callbacks
    return `<p class="folder-menu-head">${t('{n} selected', { n: selected.size })}</p>`
      + `<div class="folder-menu-list" role="menu" aria-label="${escape(t('Selection actions'))}">${[
        selected.size >= 2 ? menuItemHtml('group', FOLDER_PLUS_ICON, t('Group')) : '',
        pinnableIds().length ? menuItemHtml('pin', DOWNLOAD_ICON, allSelectedPinned() ? t('Remove from offline') : t('Available offline')) : '',
        copyableIds().length >= 2 ? menuItemHtml('copies', COPIES_ICON, t('Make copies…')) : '',
        toProjects.canAdd(selected) ? menuItemHtml('to-projects', icon('folder'), t('Add to Projects')) : '',
        sessionToolIds().length ? menuItemHtml('sessions', HISTORY_ICON, t('View sessions')) : '',
        menuItemHtml('fav', STAR_ICON, allSelectedFav() ? t('Unfavourite') : t('Favourite')),
        menuItemHtml('hide', EYE_ICON, allSelectedHidden() ? t('Unhide') : t('Hide')),
      ].join('')}</div>`;
  }

  /** Context-menu dispatch - `ref` null means the bulk menu. */
  async function onMenuAction(act: string, ref: string | null): Promise<void> {
    if (ref === null) { await handleBulk(act); return; }
    if (act.startsWith('launcher:') && launcher?.handleMenuAction(act, ref)) return;
    if (act === 'open') {
      if (isViewRef(ref)) { const v = viewByRef(ref); if (v) window.location.hash = v.href; }
      else {
        const tool = toolById.get(ref);
        window.location.hash = `#/tool/${ref}${tool?.openQuery ? `?${tool.openQuery}` : ''}`;
      }
      return;
    }
    if (act === 'select') {
      const flip = (): void => { if (selected.has(ref)) selected.delete(ref); else selected.add(ref); paintSelection(); };
      if (tileSelect) tileSelect.onDotClick(ref, false, flip); else flip();
      return;
    }
    if (act === 'fav') {
      const on = !favourites.has(ref);
      if (on) favourites.add(ref); else favourites.delete(ref);
      void saveFavourites(host, profile, favourites);
      // The hero strip is favourites-only now, so any star toggle changes its membership.
      refreshFeatured();
      if (activeCat === FAV_CAT) applyView(); else renderPills();
      return;
    }
    if (act === 'pin') { await pinOne(ref); return; }
    if (act === 'history') { const tool = toolById.get(ref); if (tool) openHistoryFor(tool); return; }
    if (act === 'collab') {
      // A tile has no mounted runtime, so there is no live state to seed - a `'tool'`
      // target carries none, and the collab starts at the tool's defaults (a blank-slate
      // co-edit). The opener re-checks the flag itself and the ceremony overlay takes
      // over; on connect its own remount ('lolly:remount') brings the tool up on the
      // inviter's side. startCollab re-asks the seam and inherits openCollabLaunch's
      // tolerance, so a throwing or absent opener reads as a plain false here.
      if (startCollab({ kind: 'tool', toolId: ref, mountable: !unavailableIds.has(ref) }, 'private')) announce(t('Starting a collab'));
      return;
    }
    if (act === 'copylink') { await copyLink(ref); return; }
    if (act === 'to-projects') { await toProjects.add([ref]); return; }
    if (act === 'info') {
      if (isViewRef(ref)) { const v = viewByRef(ref); if (v) showViewInfoDialog(v); }
      else showInfoDialog(toolById.get(ref), host, theme.dark, infoTemplates(gtpl, ref));
      return;
    }
    if (act === 'hide') { await hideOne(ref); }
  }

  const retire = (): void => {
    disconnect();
    previewQueue.destroy();
    featuredHandle?.destroy();
    for (const tile of tileById.values()) tile.querySelector('.gcar')?.setAttribute('data-retired', '');
    pruneGalleryLoads(viewEl.ownerDocument);
  };
  cleanups.push(retire, onPreviewReset(() => {
    retire();
    for (const tile of tileById.values()) tile.querySelector('.gcar')?.replaceChildren();
    featuredMount?.replaceChildren();
    launcher?.refreshPreviews();
  }));
  if (!authorised()) { retire(); featuredMount?.replaceChildren(); return; }
  render();
  cleanups.push(observeGalleryTheme(theme, () => { if (!opts.only) { tplMotion.stop(); patchTheme(); } }), registerGalleryUpgrader(viewEl, { masonry, only: opts.only, host, theme, index, toolById, nameById, orderById, grouped, hidden, visibleCats, unavailableIds, allTools, searchFields, tileById, gtpl, hadFeatured: featuredEntries.length > 0, featuredCountNow: () => featuredEntriesNow().length, latestByTool, primaryFmt, prefetchTool, armCarousels, armMotion, refreshFeatured, onUpgraded: () => { slimPaintedGrid = null; if (query || sortKey === 'format' || sortKey === 'az' || sortKey === 'za') { tileOrderDirty = true; sortedOrderKey = ''; applyView(); } } }));

  // Restore the gallery dialog named by this address. Unknown tool ids open nothing.
  const deepLink = new URLSearchParams(opts.params || '');
  const deepLinkTool = toolById.get(deepLink.get('tool') ?? deepLink.get('history') ?? '');
  if (deepLinkTool) {
    if (deepLink.has('history')) openHistoryFor(deepLinkTool);
    else showInfoDialog(deepLinkTool, host, theme.dark, infoTemplates(gtpl, deepLinkTool.id));
  }

  // ── First-run ladder: welcome dialog, else ONE banner ───────────────────────
  // The welcome is for unbranded installs only, and whether the
  // welcome shows is what decides the banner slot (plans/137 A1), so the whole
  // ladder runs from here - after the unbranded answer, and after the search bar
  // has been claimed (the privacy strip measures that bar to pin itself).
  //
  // Unbranded = the shipped design system is the active one, or (with no
  // registry to ask) token discovery still resolves the lolly-start placeholder
  // `lolly/tokens/brand`; once the user installs a brand, neither is true and
  // this never fires again. The placeholder check rides on the
  // SYNCED asset metadata, so it can resolve null on a pre-sync mount (the
  // boot fast-path paints from the cached tool index before the asset sync
  // lands - including the eviction case where IndexedDB was dropped but the
  // localStorage index survived; main.ts's post-sync re-mount is gated on the
  // TOOL index bytes changing, which says nothing about the asset-meta store).
  // On null we re-run the check ONCE against the catalog index itself - the
  // same cold-load fallback the tokens bridge uses (bridge/tokens.ts
  // findTokensAsset). That's faithful: user tokens live in the same IndexedDB
  // as the asset meta, so a null here means the user store had none either,
  // and the index's first `tokens` asset is exactly what discovery will return
  // once the sync settles. We still only ever prompt off a non-null answer, so
  // the dialog can't flash on a genuinely branded install. Lazy-loaded, so
  // branded installs pay nothing; the continuation re-checks this gallery is
  // still mounted before touching the DOM (the trigger must never surface on
  // another view), and the dialog itself closes on any route change (see
  // components/welcome-dialog.ts) - no cleanup entry here, so the same-route
  // post-sync re-mount keeps it open without a flash. The decision and the open
  // dialog both hold lib/welcome-gate.ts, so boot-time maintenance waits for them.
  const galleryRoot = viewEl.querySelector<HTMLElement>('.gallery'), welcomeHost = host as unknown as GalleryHost & PickerHost, classicWelcome = deepLink.get('welcome') === 'classic', welcomeContext = { classic: classicWelcome, only: opts.only, hasDirectTask: Boolean(deepLinkTool), hasAuthorisedWork: entryBanner.hasResume }; placeGalleryWelcome(galleryRoot, welcomeHost, welcomeContext);
  void (async () => {
    const step = await galleryWelcomeStep(welcomeHost, () => !!galleryRoot?.isConnected, deepLink.has('welcome'), { ...welcomeContext, root: () => galleryRoot });
    if (!step || !galleryRoot?.isConnected) return;
    // Branded (or locked): no welcome to wait for, so the banner slot is free.
    // The branded intro strip that used to come first ("Your brand is loaded")
    // was removed on 19 October 2026 as unhelpful, so the banner ladder has the
    // slot to itself.
    if (!step.unbranded) {
      revealFirstRunBanner();
      return;
    }
    // The step opened the welcome when due (the greeting in place, or the classic dialog
    // at #/?welcome=classic). A welcome visit is the whole ask: the banner waits for a
    // later visit, and previews wait for the dialog but never for the greeting.
    // `#/?welcome` forces it open past the dismissed flag, so docs and screenshot
    // runs can capture the greeting deterministically instead of needing a virgin
    // profile. It rides INSIDE the ladder on purpose: everything above still
    // applies, so a locked or already-branded install has already returned and the
    // flag is silently ignored there - a deep link can't nag someone who has a brand.
    if (step.closed) {
      if (step.inPlace) previewQueue.setPaused(false);
      await step.closed;
      return;
    }
    revealFirstRunBanner();
  })().finally(() => { previewQueue.setPaused(false); settleFirstRunBanner(firstRunEl); });


}

// ── Utility views (their card markup is in views/gallery-tiles.ts) ────────

/**
 * Utility surfaces that are VIEWS rather than tools - pages in the app that
 * belong in the Utilities grid but have no manifest, no render and no session.
 *
 * They get a real tile, the same shape as a tool's, because to a user they are
 * the same kind of thing: something you open from this grid - including a
 * favourite action and a details dialog (via the context menu and the
 * selection toolbar, like every tile). A view's favourite lives in the SAME
 * profile favourites list as a tool's, under a `view:`-prefixed key
 * (viewFavKey) so it can never collide with a tool id (ids are permanent
 * contracts, so the namespace must be carved out, not hoped about). What a view
 * still doesn't get is keep-offline or saved-sessions: it ships with the app
 * shell (always offline-capable, nothing to pin) and has no session store - 
 * wiring those in WOULD mean inventing a fake tool for other subsystems to
 * believe in.
 */
export interface UtilityView {
  id: string;
  href: string;
  icon: Parameters<typeof icon>[0];
  name: string;
  description: string;
}

/**
 * `speechOk` gates the Script-audio card on `host.speech?.isAvailable()` - 
 * every call site inside mountGallery passes the one flag computed at mount, so
 * the grid, the featured strip, search and the fav/info wiring can never
 * disagree about whether the card exists.
 */
const utilityViews = (speechOk: boolean): UtilityView[] => [{
  id: 'music', href: '#/music', icon: 'music', name: t('Music generator'),
  description: t('Make a track in any Lolly Sings style: pick a seed, lock the instruments you like, mix it, then download it or save it to your library. A link opens the same track for anyone.'),
}, {
  id: 'compare', href: '#/compare', icon: 'document', name: t('Compare'),
  description: t('Compare text, JSON, YAML, tables, documents, images, PDFs and saved versions locally. See what changed without changing either source.'),
}, {
  // Convert Image and Convert Font retired into this view (lib/tool-retired-views.ts).
  id: 'convert', href: '#/convert', icon: 'convert', name: t('Convert'),
  description: t('Change a picture, font, video, document or data file into another format on your device. Resize a photo, keep its details or leave them out, and cut a font down to the glyphs you use. Nothing is uploaded.'),
}, {
  id: 'prepare',
  href: '#/prepare',
  icon: 'shieldCheck',
  name: t('Prepare for sharing'),
  description: t('Review private text, credentials and technical files on your device. Choose replacements, compare the result and share a copy.'),
}, {
  id: 'verify',
  href: '#/verify',
  // The footer's Verify pill uses this glyph too. The card exists because people
  // miss that pill, so it has to read as the same destination rather than as a
  // second, separate thing.
  icon: 'shieldCheck',
  name: t('Verify & Inspect'),
  description: t('Check any file on-device: who made it, what it has been through, and what it hides. Metadata, attachments, scripts and tracking links.'),
}, {
  id: 'pdf-extract',
  href: '#/unpack',
  icon: 'document',
  name: t('Unpack'),
  description: t('Take a design file apart: the words, images, fonts, colours and marks inside a PDF, SVG, InDesign, Penpot, Figma, PowerPoint or Photoshop file, each one viewable and keepable. Nothing is uploaded.'),
}, {
  id: 'extract',
  href: '#/extract',
  icon: 'transcript',
  name: t('Read and extract'),
  description: t('Get the words, tables and pictures of a PowerPoint deck, PDF or Photoshop file page by page, as text, Markdown or JSON. Words read from a scan say which model read them and how sure it was. Nothing is uploaded.'),
}, {
  id: 'rebrand',
  href: '#/rebrand',
  icon: 'paintbrush',
  name: t('Rebrand'),
  description: isTauriShell() ? t('Move a PowerPoint deck onto the design system on this device, slide by slide or by swapping only its theme, colours and fonts.') : t('Move a PowerPoint deck onto the design system in this browser, slide by slide or by swapping only its theme, colours and fonts.'),
}, {
  id: 'color-lab',
  href: '#/lab',
  icon: 'palette',
  name: t('Colour Lab'),
  description: t('Inspect any colour: where it lands in OKLCH, which displays can show it, how much chroma is left, and every notation.'),
}, {
  id: 'spreadsheet',
  href: '#/data',
  icon: 'grid',
  name: t('Spreadsheet'),
  description: t('Open, read and edit an .xlsx, .csv or .tsv on your device - no Excel or internet needed. Switch sheets, edit cells, download as CSV or Excel.'),
},
// Script audio only where the speech bridge exists - a card that opened a dead
// surface would break the grid's promise that every tile is something you can
// actually use here and now.
...(speechOk ? [{
  id: 'script-audio',
  href: '#/script',
  icon: 'speech' as const,
  name: t('Script audio'),
  description: t('Write a script and turn it into natural speech, generated on your device. Nothing you type is uploaded.'),
}] : [])];

/** Details dialog for a utility VIEW card - the same spec-sheet chrome as a
 *  tool's, on the facts a view actually has (no manifest, no formats, no
 *  defaults - it's a page of the app). */
function showViewInfoDialog(v: UtilityView): void {
  const content = `
    <div class="meta-dialog-body">
      <header class="meta-dialog-head">
        <span class="tool-card-icon meta-dialog-icon" aria-hidden="true">${utilityViewIcon(v.id, v.icon, { size: 24 })}</span>
        <div>
          <h2 id="tool-info-title">${escape(v.name)}</h2>
          <p class="meta-dialog-sub">${escape(t('Utility'))} · ${escape(t('Built into the app'))}</p>
        </div>
      </header>
      <p class="meta-dialog-desc">${escape(v.description)}</p>
      <dl class="meta-dialog-facts">
        <div><dt>${t('Privacy')}</dt><dd>${t('Runs entirely on your device')}</dd></div>
        <div><dt>${t('Offline')}</dt><dd>${t('Ships with the app, so it always works offline')}</dd></div>
      </dl>
      <div class="meta-dialog-actions">
        ${/* nosemgrep: lolly-href-escape-is-not-scheme-validation - same hardcoded utilityViews() table route as the card link */ ''}
        <a class="btn meta-dialog-open" href="${escape(v.href)}">${t('Open utility')}</a>
        <button type="button" class="btn meta-dialog-close">${t('Close')}</button>
      </div>
    </div>`;
  playSfx('whisper'); // same airy elevation as the tool details dialog
  const modal = mountModal(content, { className: 'tool-meta-dialog' });
  modal.el.setAttribute('aria-labelledby', 'tool-info-title');
  modal.el.querySelectorAll('.meta-dialog-close').forEach(b => b.addEventListener('click', () => modal.close()));
  modal.el.querySelector('.meta-dialog-open')?.addEventListener('click', () => modal.close());
}

// ── Info modal ──────────────────────────────────────────────────────────────

// A tool's starting points as the About dialog sees them (plans/226 section 4.5) are
// composed by the mount, where both overlays live: see views/gallery-templates.ts for
// the InfoTemplates contract and the empty NO_INFO_TEMPLATES a bare call falls back to.
function recordGalleryDialog(toolId: string, historyOpen: boolean): () => void {
  const base = (): string => location.pathname + location.hash.split('?')[0];
  const openedAt = base();
  updateRouteParams({ tool: toolId, history: historyOpen ? toolId : null });
  return () => {
    if (base() === openedAt && currentRouteParams().get('tool') === toolId) updateRouteParams({ tool: null, history: null });
  };
}

function showInfoDialog(tool: GalleryTool | undefined, host: GalleryHost, darkTheme: boolean, tpl: InfoTemplates = NO_INFO_TEMPLATES): void {
  if (!tool) return;
  const dismissUrl = recordGalleryDialog(tool.id, false);
  const caps = Array.isArray(tool.capabilities) ? tool.capabilities : [];
  // Formats + privacy come straight from the catalog index entry - no fetch.
  // Transform-vs-export is decided by the `exportable` flag alone (NOT by whether
  // formats happen to be present), so a tool that declares formats always lists
  // them; only genuinely non-exporting utilities show the transform note.
  // Export formats moved off the tile into this dialog: chips grouped into vector /
  // raster / video / data sections (each keeping the tool's declared order within the
  // group), with the DEFAULT (first-declared) format filled with the accent so a browser
  // sees at a glance what they'll get and the full range on offer.
  const rawFormats = tool.exportable === false || !Array.isArray(tool.formats) ? [] : tool.formats;
  const defaultFmt = rawFormats[0];
  const fmtChip = (f: string): string =>
    `<li class="meta-fmt${f === defaultFmt ? ' meta-fmt--default' : ''}"${f === defaultFmt ? ` title="${escape(t('Default format'))}"` : ''}>${escape(fmtLabel(f))}${f === defaultFmt ? `<span class="visually-hidden"> ${t('(default)')}</span>` : ''}</li>`;
  const fmtGroupsHtml = FMT_KIND_ORDER
    .map(kind => ({ kind, list: rawFormats.filter(f => fmtKind(f) === kind) }))
    .filter(g => g.list.length)
    .map(g => `<div class="meta-fmt-grp"><span class="meta-fmt-kind">${t(FMT_KIND_LABEL[g.kind])}</span><ul class="meta-fmts">${g.list.map(fmtChip).join('')}</ul></div>`)
    .join('');
  const hasFmtChips = tool.exportable !== false && rawFormats.length > 0;
  const exportsDd = tool.exportable === false
    ? t('On-device transform (no file export)')
    : hasFmtChips ? `<div class="meta-fmt-groups">${fmtGroupsHtml}</div>` : '-';
  // Intended canvas size - paired with the format list so the modal answers both
  // "what file" and "how big". Omitted for transforms (size isn't meaningful) and for
  // any tool that declares no render size.
  const dims = tool.exportable === false ? '' : dimText(tool);

  // Templates and presets share ONE tile shape (.meta-look: media slot + name +
  // optional description) so the two starting-point kinds read as the same idea,
  // and both echo the in-tool Start chooser's tile.
  // "New from template" starting points - metadata carried on the index entry, so
  // this list costs no fetch. Each tile deep-links to the tool's `?template=<tid>`
  // launcher, the same path the in-tool chooser resolves. A template with no
  // authored thumb leads with a category glyph (same mapping as the chooser's
  // glyphFor - kept local so the chooser chunk stays off the gallery boot path).
  const tplGlyph = (tp: { name: string; category?: string }): string => {
    const hay = `${tp.category ?? ''} ${tp.name}`.toLowerCase();
    const key = /carousel|slides?|deck|grid|gallery/.test(hay) ? 'grid'
      : /poster|flyer|cover|image|photo|banner/.test(hay) ? 'image'
      : /story|social|post/.test(hay) ? 'photos'
      : /card|badge|label/.test(hay) ? 'shapes' : 'layers';
    return icon(key as Parameters<typeof icon>[0], { size: 26 });
  };
  // A hidden shipped template is not listed here (the person removed it from view); the
  // templates they saved themselves follow the shipped ones under their own heading, in
  // the same tile shape, deep-linking through the `user:<id>` ref the launcher resolves.
  const templates = tpl.shipped;
  const mine = tpl.mine;
  // Per tile: set this tool to open with it. A second click on the one already chosen
  // goes back to asking, so the chip is the whole toggle - the line below the heading
  // says which it is, and offers the same way out in words.
  const startChip = (ref: string): string =>
    `<button type="button" class="meta-look-start" data-start-ref="${escape(ref)}" aria-pressed="false"></button>`;
  const lookTile = (opts: { attr: string; id: string; ref: string; href: string; name: string; description?: string; glyph: string }): string =>
    `<li class="meta-look-item"><a class="meta-look" ${opts.attr}="${escape(opts.id)}" href="${opts.href}">
            <span class="meta-look-thumb"><span class="meta-look-glyph" aria-hidden="true">${opts.glyph}</span><img class="meta-look-img" alt="" decoding="async"></span>
            <span class="meta-look-name">${escape(opts.name)}</span>
            ${opts.description ? `<span class="meta-look-desc">${escape(opts.description)}</span>` : ''}
          </a>${startChip(opts.ref)}
          </li>`;
  const tplHtml = (templates.length || mine.length) ? `
      <section class="meta-sec" aria-label="${escape(t('Templates'))}">
        <h3 class="meta-sec-title">${t('Templates')}</h3>
        <p class="meta-start" hidden><span class="meta-start-text"></span> <button type="button" class="meta-start-clear">${t('Ask me every time')}</button></p>
        ${templates.length ? `<ul class="meta-look-list">
          ${templates.map(tp => lookTile({
            attr: 'data-tpl',
            id: tp.id,
            ref: shippedTemplateRef(tool.id, tp.id),
            href: `#/tool/${escape(tool.id)}?template=${escape(encodeURIComponent(tp.id))}`,
            name: tp.name,
            description: tp.description,
            glyph: tplGlyph(tp),
          })).join('')}
        </ul>` : ''}
        ${mine.length ? `<h4 class="meta-sec-sub">${t('Yours')}</h4>
        <ul class="meta-look-list">
          ${mine.map(ut => lookTile({
            attr: 'data-utpl',
            id: ut.id,
            ref: userTemplateRef(ut.id),
            href: `#/tool/${escape(tool.id)}?template=${escape(encodeURIComponent(userTemplateRef(ut.id)))}`,
            name: ut.name,
            description: ut.description,
            glyph: tplGlyph(ut),
          })).join('')}
        </ul>` : ''}
      </section>` : '';

  // Preset looks (manifest examples) - the same looks the card's preview strip
  // shows, uncapped here. Thumbs live-render lazily through the shared
  // featured:<id>:<i> cache (hydrateInfoPresets), so anything the grid already
  // rendered resolves instantly; a click opens the tool seeded with that look.
  const looks = (templates.length || mine.length) ? [] : galleryExampleLooks(tool, darkTheme, Infinity);
  // "Examples", not "Presets" (plans/142): a preset now means a template's curated
  // variant; these are the manifest example looks the card strip shows.
  const exHtml = looks.length ? `
      <section class="meta-sec" aria-label="${escape(t('Examples'))}">
        <h3 class="meta-sec-title">${t('Examples')}</h3>
        <ul class="meta-look-list">
          ${looks.map(({ v, i }, k) => `<li><a class="meta-look" href="#/tool/${escape(tool.id)}" data-ex="${i}">
            <span class="meta-look-thumb"><img class="meta-look-img" alt="" decoding="async"></span>
            <span class="meta-look-name">${escape(v.label || tRaw('Example {n}', { n: k + 1 }))}</span>
          </a></li>`).join('')}
        </ul>
      </section>` : '';

  // Templates or presets fill a second column on desktop; without them the dialog
  // keeps its single-column spec-sheet shape (the CSS keys off the wide class).
  const wide = !!(tplHtml || exHtml);
  const content = `
    <div class="meta-dialog-body">
      <header class="meta-dialog-head">
        ${tool.icon ? `<span class="tool-card-icon meta-dialog-icon" aria-hidden="true">${tool.category === 'utility' ? (utilityToolIcon(tool.id, tool.icon) ?? tool.icon) : tool.icon}</span>` : ''}
        <div>
          <h2 id="tool-info-title">${escape(tool.name)}</h2>
          <p class="meta-dialog-sub">${escape(t(catLabel(tool.category)))} · ${escape(t(statusLabel(tool.status) || ''))}</p>
        </div>
      </header>
      <div class="meta-dialog-cols">
        <div class="meta-dialog-main">
          <p class="meta-dialog-desc">${escape(tool.description ?? '')}</p>
          <dl class="meta-dialog-facts">
            <div${hasFmtChips ? ' class="meta-fmts-row"' : ''}><dt>${t('Exports')}</dt><dd>${exportsDd}</dd></div>
            ${dims ? `<div><dt>${t('Size')}</dt><dd>${escape(dims)}</dd></div>` : ''}
            ${caps.length ? `<div><dt>${t('Uses')}</dt><dd>${caps.map(c => escape(capabilityLabel(c))).join(', ')}</dd></div>` : ''}
            ${tool.privacy === 'on-device' ? `<div><dt>${t('Privacy')}</dt><dd>${t('Runs entirely on your device')}</dd></div>` : ''}
            ${tool.version ? `<div><dt>${t('Version')}</dt><dd>${escape(tool.version)}</dd></div>` : ''}
            ${tool.added ? `<div><dt>${t('Added')}</dt><dd>${escape(addedDateText(tool.added))}</dd></div>` : ''}
          </dl>
        </div>
        <div class="meta-dialog-side">
          ${tplHtml}
          ${exHtml}
          <section class="meta-defaults" aria-label="${escape(t('Default settings'))}" hidden>
            <h3 class="meta-sec-title">${t('Defaults')}</h3>
            <dl class="meta-defaults-list"></dl>
          </section>
        </div>
      </div>
      <div class="meta-dialog-actions">
        <a class="btn meta-dialog-open" href="#/tool/${escape(tool.id)}">${tool.category === 'utility' ? t('Open utility') : t('Open tool')}</a>
        <button type="button" class="btn meta-dialog-close">${t('Close')}</button>
      </div>
    </div>`;
  playSfx('whisper'); // airy elevation as the tool details rise in
  const modal = mountModal(content, { className: `tool-meta-dialog${wide ? ' tool-meta-dialog--wide' : ''}`, onClose: dismissUrl });
  modal.el.setAttribute('aria-labelledby', 'tool-info-title');
  modal.el.querySelectorAll('.meta-dialog-close').forEach(b => b.addEventListener('click', () => modal.close()));
  modal.el.querySelector('.meta-dialog-open')?.addEventListener('click', () => modal.close());
  // A template link navigates via its href; just take the dialog down with it.
  modal.el.querySelectorAll('.meta-look:not([data-ex])').forEach(a => a.addEventListener('click', () => modal.close()));
  // A preset opens the tool seeded with that exact look (same path as clicking the
  // card's example slide). Modified / middle clicks keep the plain href fallback.
  modal.el.querySelectorAll<HTMLElement>('.meta-look[data-ex]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const hit = looks.find(l => l.i === Number(a.dataset.ex));
      void galleryLookHref(tool.id, hit?.v).then(href => { modal.close(); window.location.hash = href; });
    });
  });
  // "Start with" (plans/226 section 4.4): every tile can become this tool's opening
  // document, and the line under the heading says which one currently is. Read straight
  // back off the setting after each write, so the dialog can never claim a state the
  // profile does not hold.
  const syncStart = (): void => {
    const current = tpl.start();
    const name = tpl.startName();
    const line = modal.el.querySelector<HTMLElement>('.meta-start');
    const text = modal.el.querySelector<HTMLElement>('.meta-start-text');
    if (line && text) {
      line.hidden = !name;
      text.textContent = name ? tRaw('Starts with {name}', { name }) : '';
    }
    modal.el.querySelectorAll<HTMLButtonElement>('[data-start-ref]').forEach(btn => {
      const on = !!current && btn.dataset.startRef === current;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? t('Starts here') : t('Start with this');
      btn.title = on ? t('Ask me every time instead') : tRaw('Start new {name} documents with this', { name: tool.name });
    });
  };
  modal.el.querySelectorAll<HTMLButtonElement>('[data-start-ref]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ref = btn.dataset.startRef ?? '';
      void tpl.setStart(tpl.start() === ref ? null : ref).then(syncStart);
    });
  });
  modal.el.querySelector('.meta-start-clear')?.addEventListener('click', () => {
    void tpl.setStart(null).then(syncStart);
  });
  syncStart();
  void fillDefaultsList(modal.el, tool.id);
  void hydrateInfoPresets(modal.el, host, tool, looks);
  void hydrateInfoTemplates(modal.el, host, tool, templates, mine);
}

/** Live-render the template tiles (plans/142 WP-2), serially, through the SAME
 *  template:<toolId>:<tid> cache the in-tool Start chooser uses - a template the
 *  chooser already rendered resolves instantly, and vice versa. Values are fetched
 *  per template (the index is metadata-only); a failure leaves the glyph. */
async function hydrateInfoTemplates(
  dialog: HTMLElement,
  host: GalleryHost,
  tool: GalleryTool,
  metas: NonNullable<GalleryTool['templates']>,
  mine: readonly UserTemplate[] = [],
): Promise<void> {
  if (!metas.length && !mine.length) return;
  const esc = cssEscape;
  const { fetchTemplateValues } = await import('./template-chooser.ts');
  for (const tp of metas) {
    if (!dialog.isConnected) return;
    const img = dialog.querySelector<HTMLImageElement>(`.meta-look[data-tpl="${esc(tp.id)}"] .meta-look-img`);
    if (!img || img.getAttribute('src')) continue;
    try {
      const values = await fetchTemplateValues(tool.id, tp.id);
      if (!values || !dialog.isConnected) continue;
      const thumb = await renderFeaturedVariant(host, tool.id, coverFormats(tool), tp.id, values as Record<string, unknown>, 'template', tp.motion?.posterMs);
      if (!dialog.isConnected || !thumb) continue;
      img.src = thumb;   // the [src] CSS reveals it; the glyph sits behind
    } catch { /* leave the glyph */ }
  }
  // The person's own carry their values inline (they ride the profile), so there is
  // nothing to fetch - only the render, through the same cache under their own id.
  for (const ut of mine) {
    if (!dialog.isConnected) return;
    const img = dialog.querySelector<HTMLImageElement>(`.meta-look[data-utpl="${esc(ut.id)}"] .meta-look-img`);
    if (!img || img.getAttribute('src')) continue;
    try {
      const thumb = await renderFeaturedVariant(host, tool.id, coverFormats(tool), ut.id, ut.values, 'template');
      if (!dialog.isConnected || !thumb) continue;
      img.src = thumb;
    } catch { /* leave the glyph */ }
  }
}

/** Live-render the preset thumbs, serially, through the same featured:<id>:<i>
 *  cache the card strips and the hero row use - a look the grid already rendered
 *  resolves from cache instantly. Stops when the dialog closes; a failed render
 *  just leaves that tile's flat placeholder. */
async function hydrateInfoPresets(dialog: HTMLElement, host: GalleryHost, tool: GalleryTool, looks: Array<{ v: FeaturedVariant; i: number }>): Promise<void> {
  for (const { v, i } of looks) {
    if (!dialog.isConnected) return;
    const img = dialog.querySelector<HTMLImageElement>(`.meta-look[data-ex="${i}"] .meta-look-img`);
    if (!img || img.getAttribute('src')) continue;
    try {
      const thumb = await renderGalleryLook(host, tool, i, v);
      if (!dialog.isConnected || !thumb) continue;
      img.src = thumb;   // the [src] CSS reveals it once set
    } catch { /* leave the placeholder */ }
  }
}

// ── Info dialog: the defaults spec list ──────────────────────────────────────
// The gallery index deliberately carries no input model, so the dialog fetches
// the manifest on open and renders each input's out-of-the-box value - a small
// spec sheet, not a settings UI. Failure (offline, tool gated) just leaves the
// section hidden; the dialog stands on the index data alone.

/** One input's default, formatted for the spec list. null = skip the row. */
function defaultText(input: Record<string, unknown>): { text: string; swatch?: string } | null {
  const d = input.default;
  const type = String(input.type ?? 'text');
  if (type === 'file') return null;                       // user-supplied by nature - no default exists
  if (d === undefined || d === null || d === '') return { text: '-' };
  switch (type) {
    case 'boolean': return { text: d ? t('On') : t('Off') };
    case 'color': {
      const v = String(d);
      return { text: v, swatch: /^(#[0-9a-fA-F]{3,8}|transparent)$/.test(v) ? v : undefined };
    }
    case 'select': {
      const opts = Array.isArray(input.options) ? input.options as Array<{ value?: unknown; label?: unknown }> : [];
      const hit = opts.find(o => (o && typeof o === 'object' ? o.value : o) === d);
      return { text: String((hit && typeof hit === 'object' && hit.label) || d) };
    }
    case 'blocks': return { text: Array.isArray(d) ? (tn('1 item', '{n} items', { n: d.length })) : '-' };
    case 'vector': return { text: Array.isArray(d) ? d.join(' × ') : String(d) };
    case 'number': return { text: String(d) + (input.unit ? ` ${input.unit}` : '') };
    default: {
      const s = String(d);
      return { text: s.length > 42 ? `${s.slice(0, 41)}…` : s };
    }
  }
}

async function fillDefaultsList(dialog: HTMLElement, toolId: string): Promise<void> {
  let inputs: Array<Record<string, unknown>>;
  try {
    const resp = await instanceFetch(instancePath(`/tools/${encodeURIComponent(toolId)}/tool.json`));
    if (!resp.ok) return;
    const manifest = await resp.json() as { inputs?: Array<Record<string, unknown>> };
    inputs = Array.isArray(manifest.inputs) ? manifest.inputs : [];
  } catch { return; }
  const section = dialog.querySelector<HTMLElement>('.meta-defaults');
  const list = dialog.querySelector<HTMLElement>('.meta-defaults-list');
  if (!section || !list || !dialog.isConnected || !inputs.length) return;

  const MAX_ROWS = 14; // a spec sheet, not a scroll chore - the tool itself shows the rest
  const rows: string[] = [];
  for (const input of inputs) {
    if (rows.length >= MAX_ROWS) break;
    const v = defaultText(input);
    if (!v) continue;
    const label = String(input.label ?? input.id ?? '');
    const fromProfile = typeof input.bindToProfile === 'string'
      ? `<span class="meta-default-note">${t('from profile')}</span>` : '';
    rows.push(`<div class="meta-default-row">
      <dt>${escape(label)}</dt>
      <dd>${v.swatch ? `<span class="meta-default-swatch${v.swatch === 'transparent' ? ' color-swatch--transparent' : ''}"${v.swatch !== 'transparent' ? ` style="background:${escape(v.swatch)}"` : ''} aria-hidden="true"></span>` : ''}<span class="meta-default-value">${escape(v.text)}</span>${fromProfile}</dd>
    </div>`);
  }
  const skipped = inputs.filter(i => String(i.type) !== 'file').length - rows.length;
  if (!rows.length) return;
  list.innerHTML = rows.join('') +
    (skipped > 0 ? `<div class="meta-default-row meta-default-more"><dt></dt><dd>${t('+ {n} more in the tool', { n: skipped })}</dd></div>` : '');
  section.hidden = false;
}

// ── History modal ───────────────────────────────────────────────────────────

/** Put back a saved-session row that the Trash toast's Undo restored (plan 277 P3):
 *  into its tool's list and the all-sessions list, each kept newest first, and into
 *  the history button's count. */
function reinsertSavedEntry(entry: SavedEntry, toolId: string, byTool: Map<string, SavedEntry[]>, all: StateEntry[], fab: HTMLElement | null): void {
  const newestFirst = (a: StateEntry, b: StateEntry): number => String(b.updatedAt).localeCompare(String(a.updatedAt));
  const arr = byTool.get(toolId) ?? [];
  if (!arr.some(x => x.slot === entry.slot)) { arr.push(entry); arr.sort(newestFirst); byTool.set(toolId, arr); }
  if (!all.some(x => x.slot === entry.slot)) { all.push(entry); all.sort(newestFirst); }
  // Badge count tracks restored entries while .history-fab stays mounted.
  // Keeping line parity avoids spurious maintainability baseline churn.
  syncHistoryFab(fab, all.length);
}

interface ShowHistoryDialogOpts {
  onDelete?(slot: string): void;
  /** The Trash toast's Undo put this row back (plan 277 P3). `dialogOpen`: the
   *  dialog is still up, so the gallery's redraw waits for onClose. */
  onRestore?(entry: SavedEntry, dialogOpen: boolean): void;
  onClose?(): void;
}

/** Purge session-derived gallery state and close open History dialogs on account scope change. */
function purgeGalleryScope(
  viewEl: HTMLElement,
  savedEntries: unknown[],
  sortedSaved: unknown[],
  entriesByTool: Map<string, SavedEntry[]>,
  rerenderIfMounted: () => unknown,
): void {
  closeOpenHistoryDialogs(viewEl.ownerDocument ?? document);
  viewEl.querySelector('[data-resume-card]')?.remove();
  savedEntries.length = 0;
  sortedSaved.length = 0;
  entriesByTool.clear();
  syncHistoryFab(viewEl.querySelector<HTMLButtonElement>('.history-fab'), 0);
  if (rerenderIfMounted()) window.dispatchEvent(new Event('lolly:remount'));
}

/** Close any open History or Recents modal dialogs (called on account/org scope changes). */
export function closeOpenHistoryDialogs(doc: Document = document): void {
  for (const dlg of doc.querySelectorAll<HTMLDialogElement>('dialog[data-history-dialog], dialog.tool-history-dialog[open], dialog.recents-modal[open], dialog.history-dialog[open]')) {
    if (typeof dlg.close === 'function') dlg.close();
    dlg.removeAttribute('open');
    dlg.remove();
  }
}

function showHistoryDialog(tool: GalleryTool | undefined, entries: SavedEntry[], sizes: Record<string, number>, host: GalleryHost, { onDelete, onRestore, onClose }: ShowHistoryDialogOpts = {}): void {
  if (!tool) return;
  const dismissUrl = recordGalleryDialog(tool.id, true);
  const countText = (n: number) => (tn('1 saved session', '{n} saved sessions', { n }));
  // Defer the gallery re-render until the dialog closes: rebuilding the masonry
  // (and the (h) trigger button) mid-dialog would break the UA's focus restore.
  let changed = false;
  const content = `
    <div class="meta-dialog-body">
      <header class="meta-dialog-head">
        ${tool.icon ? `<span class="tool-card-icon meta-dialog-icon" aria-hidden="true">${tool.category === 'utility' ? (utilityToolIcon(tool.id, tool.icon) ?? tool.icon) : tool.icon}</span>` : ''}
        <div>
          <h2 id="tool-history-title">${escape(tool.name)}</h2>
          <p class="meta-dialog-sub history-count">${countText(entries.length)}</p>
        </div>
      </header>
      <ul class="saved-list history-list">
        ${entries.map(e => savedItem(e, sizes[e.slot])).join('')}
      </ul>
      <div class="meta-dialog-actions">
        <button type="button" class="btn meta-dialog-close">${t('Close')}</button>
      </div>
    </div>`;
  let offScope: (() => void) | null = null;
  const modal = mountModal(content, {
    className: 'tool-meta-dialog tool-history-dialog',
    onClose: () => { offScope?.(); offScope = null; dismissUrl(); if (changed) onClose?.(); },
  });
  modal.el.dataset.historyDialog = '1';
  offScope = onAccountScopeChange(() => modal.close());
  modal.el.setAttribute('aria-labelledby', 'tool-history-title');
  modal.el.querySelectorAll('.meta-dialog-close').forEach(b => b.addEventListener('click', () => modal.close()));

  // One delegated listener, so the rows can be redrawn after an Undo (below).
  const listEl = modal.el.querySelector<HTMLElement>('.history-list');
  const countEl = modal.el.querySelector('.history-count');
  const repaint = (): void => {
    if (listEl) listEl.innerHTML = entries.map(e => savedItem(e, sizes[e.slot])).join('');
    if (countEl) countEl.textContent = countText(entries.length);
  };
  modal.el.addEventListener('click', async (e) => {
    const resume = (e.target as Element).closest<HTMLElement>('[data-resume]');
    if (resume) {
      e.stopPropagation();
      modal.close();
      openResume(resume, entries);
      return;
    }
    const el = (e.target as Element).closest<HTMLElement>('[data-delete]');
    if (!el) return;
    e.stopPropagation();
    const slot = el.dataset.delete!;
    // A web delete goes to the Trash (plan 277 P3), the same as Projects: no
    // confirm, an Undo toast, and the item's history kept until it is deleted
    // forever. The Trash modules are lazy-loaded here, off the boot path.
    const [{ createTrash }, { showTrashUndoToast }] = await Promise.all([
      import('../lib/trash.ts'), import('../components/trash-dialog.ts'),
    ]);
    const trash = createTrash(host);
    const row = entries.find(x => x.slot === slot);
    const moved = await trash.trashSessions([slot], () => row?.filename || row?.label || tool.name);
    if (!moved.length) { announce(t('That did not work. Try again.'), { assertive: true }); return; }
    el.closest('.saved-row')?.remove();
    onDelete?.(slot);            // update in-memory state only - render happens on close
    changed = true;
    // Undo puts the row back in the gallery's lists (onRestore, which shares the
    // `entries` array) and, while this dialog is still open, in its list too.
    showTrashUndoToast(trash, moved, (restored) => {
      if (!restored) return;
      const open = modal.el.isConnected;
      if (row) onRestore?.(row, open);
      if (open) { changed = true; repaint(); }
    });
    const left = modal.el.querySelectorAll('.saved-row').length;
    if (countEl) countEl.textContent = countText(left);
    if (left === 0) modal.close();
  });
}

// ── Saved-session row (shared by the history modal) ─────────────────────────
// Builds on folder-tiles.ts's sessionRow() - the shared row primitive behind
// this history list AND the profile Storage manager's session list
// (component-audit rec 6). Only this view's chrome (a full-row resume trigger,
// the h4/small tags its own stylesheets key off) lives here; the batch/thumb/
// size resolution is shared. (A data-search row attribute used to be built here
// too - nothing ever read it; dropped per plans/99 M3's sweep.)

function savedItem(entry: SavedEntry, bytes: number | undefined): string {
  const batch = isBatchSlot(entry.slot);
  const when = entry.updatedAt ? fmtDateTime(new Date(entry.updatedAt)) : '';
  const title = batch ? (entry.label || t('Batch session')) : (entry.filename || entry.toolId);
  // The tool name is the row's title (h4) just above, so the sub-line only needs
  // the timestamp - no need to repeat the name.
  // sessionRow() escapes `subtitle` itself - tRaw keeps that the single escaping step.
  const subtitle = batch ? tRaw('Batch · {when}', { when }) : when;
  // Tool sessions resume into #/tool; batch sessions resume into #/pro.
  const resumeAttrs = batch
    ? `data-batch data-slot="${escape(entry.slot)}"`
    : `data-resume="${escape(entry.toolId)}" data-slot="${escape(entry.slot)}"`;
  return sessionRow(entry, {
    rowClass: `saved-row${batch ? ' saved-row--batch' : ''}`,
    thumbClass: 'saved-thumb',
    thumbImgAttrs: 'aria-hidden="true"',
    batchIcon: PACKAGE_ICON,
    openClass: 'saved-resume',
    openAttrs: resumeAttrs,
    openLabel: `${batch ? t('Open batch') : t('Resume')} ${entry.label ?? entry.slot}`,
    metaClass: 'saved-label',
    titleTag: 'h4',
    title,
    subTag: 'small',
    subtitle,
    sizeBytes: bytes,
    deleteAttr: { 'data-delete': entry.slot },
    deleteClass: 'saved-delete',
    deleteTitle: t('Delete'),
    deleteLabel: t('Delete'),
  });
}

// ── Misc helpers ────────────────────────────────────────────────────────────

/** Tools already prefetched this page-load. The hover hook used to be `{ once: true }`,
 *  which guarded this incidentally; it now fires on every enter (it drives motion playback
 *  too), so the guard has to be here - and it is the better place regardless, since one
 *  tool can appear in both the featured row and the grid. */
const prefetched = new Set<string>();

function prefetchTool(toolId: string | undefined): void {
  if (!toolId || prefetched.has(toolId)) return;
  prefetched.add(toolId);
  const base = `/tools/${toolId}`;
  for (const file of ['tool.json', 'template.html', 'hooks.js']) {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'fetch';
    link.href = `${base}/${file}`;
    document.head.appendChild(link);
  }
}

function fmtDateTime(d: Date): string {
  const date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `${date} ${time}`;
}
