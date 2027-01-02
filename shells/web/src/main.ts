// SPDX-License-Identifier: MPL-2.0
import { protectTeamReturn } from './lib/team-return.ts';
import { deepLinkToHash } from './lib/deep-link.ts';
import { isDocsFolder } from './lib/docs-paths.ts';
import { arrivalIntent, ceremonyParams, prepareArrival } from './lib/arrival-intent.ts';
import { cancelUrlFileOpening, consumeUrlFileOpening, fetchUrlFileOpening, stageUrlFileOpening } from './lib/open-file-url.ts';
import type { RegisterFontsHost } from './lib/register-user-fonts.ts';
import { installToolByteVerification } from './catalog/tool-bytes.ts';
import { installVerifiedToolElements } from './catalog/tool-elements.ts';
import { installVerifiedPreviews } from './lib/preview-media.ts';
import { installStaleShellRecovery, looksLikeChunkError } from './lib/stale-shell.ts';
/**
 * Web shell entry.
 *
 * Responsibilities:
 *   1. Construct the capability bridge (web implementations of each API).
 *   2. Sync the tool & asset catalogs (or load from cache when offline).
 *   3. Route between gallery / tool / profile / saved views.
 *   4. Hand the engine runtime a mounted node to render into.
 */
import { recordFeaturedRoute } from './lib/featured-activity.ts';
import { retiredViewRoute } from './lib/tool-retired-views.ts';
import { clearSiteToolSources } from './lib/site-tools-context.ts';
import { hasSiteModelContext } from './lib/site-model-context.ts';
import { mountIOSTextScale } from './lib/ios-text-scale.ts';
import { installPreventUiZoom } from './lib/prevent-ui-zoom.ts';
import { overlayAbsorbsPopstate } from './lib/overlay-back.ts';
import { releaseGone } from './lib/when-gone.ts';
import { createBridge } from './bridge/index.ts';
import { noteCatalogSync } from './bridge/fallback-font-source.ts';
import { setSceneManifestLoader, SCENE_TOOL_ID } from './bridge/scene-manifest.ts';
import { CATALOG_DESIGN_SYSTEM_EVENT, prepareAssetCatalogFetch, syncCatalog, syncCorePrefetch, defaultFavouriteAssetIds, toolIndexChanged, localizeToolIndex, loadSlimToolIndex, primeFullToolIndexFromCache } from './catalog/sync.ts';
import { primeToolIndexSync } from './catalog/tool-index-cache.ts';
import { mergeInstalledToolsIntoIndex } from './lib/installed-tools.ts';
import { saveFavouriteAssets } from './lib/asset-favourites.ts';
import { settingsRoute } from './views/settings-route.ts';
import { showGalleryWelcome } from './views/gallery-welcome.ts';
import { openDropFilePicker } from './lib/drop-file-picker.ts';
import { expectWelcomeDecision, isWelcomeDismissed, settleWelcomeDecision, welcomeSettled } from './lib/welcome-gate.ts';
import { initTheme, applyTheme, openingTheme, urlThemeOverride } from './theme.ts';
import { isThemeLockedByOrg, USER_THEME_SET_KEY } from './lib/org-first-experience.ts';
import { hydrateA11yPrefs, currentA11yPrefs, setA11yPref, prefersReducedMotion } from './lib/a11y-prefs.ts';
import { hydrateHand } from './lib/hand-pref.ts';
import { startLayoutPosture } from './lib/layout-posture.ts';
import { startFoldSegments } from './lib/fold-segment.ts';
import { initTrustedSites } from './lib/trusted-sites.ts';
import { appPathname } from './lib/any-site.ts';
import { applyIframeModeAttr, forwardDeckKeys, isIframeMode } from './lib/iframe-mode.ts';
import { hydrateChromeFollow } from './lib/chrome-follow.ts';
import { computeViewportInsets } from './lib/viewport-insets.ts';
import { guardRenderTab } from './lib/render-tab.ts';
import { initI18n, loadedLang, tRaw } from './i18n.ts';
import { hydrateSfxMuted, hydrateSfxShape, hydrateSfxVolume, installGlobalSfx, playSfx } from './lib/sfx.ts';
import { hydrateFeatureFlags, flagEnabledSync, isFlagOnSync, applyPerfUi, perfUiOn, PERFORMANCE_UI_FLAG } from './feature-flags.ts';
import { perfUiAutoPending } from './lib/perf-ui-auto-state.ts';
// The collab + nearby WIRING is installed after first paint (see installCollabWiring
// below the import block): five registration modules whose bodies do nothing until a
// human opens a Share dialog or arrives on #/join, but whose static graph - the private
// opener, the live-mount stitch, the mount seam, the LAN provider, the accept side -
// was 94.7 KB of source (~7 KB gz) on the render-blocking preload set of every visit
// (plans/155 WP-3).
import { initSearchBar, applySearchBarRoute, prepareSearchBarNavigation } from './components/search-bar.ts';
import { initSpotlightBoot } from './components/spotlight-boot.ts';
import { ensureJelly, jellyEnabled } from './lib/jelly.ts';
import { applyCaptureNeutral, ROUTE_MOUNTING_ATTR } from './lib/capture-neutral.ts';
import { wireViewPrewarmIntent } from './lib/view-prewarm-intent.ts';
import { peekNeuroDemo, peekLofiLinked, peekNeuroShared } from './lib/neuro-demo-peek.ts';
import { syncJellyNavToggle, UTILITIES_FLAG_ID, type ViewToggleKey } from './components/view-toggle.ts';
import { installGlobalReveal } from './lib/reveal.ts';
import { installDetailsFold, installFoldSettle } from './lib/disclosure-motion.ts';
import { isTauriShell } from './lib/instance-choice.ts';
import { isTauriMobileShell } from './lib/native-shell.ts';
import { settlePageScroll } from './lib/page-scroll-settle.ts';
// The memoised instance-base load. Boot has no wiring of its own to do here (every
// syncing entry point awaits the same promise itself) - it needs the handle only to
// hold the control-plane probe back until the base it fetches through is known.
import { initInstanceBase, instanceFetch } from './lib/instance.ts';
import { mountViewAsBanner, stopViewAs } from './org/view-as.ts';
// The PROBE leaf, not org/index.ts: a deployment with no control plane - which is
// every public one - answers dormant from a negative cache or one 404 and never loads
// the 47 KB of gate/policy/injectable code behind it (plans/155 WP-3). Governance
// comes from its own registry leaf for the same reason.
import { cleanAnswerRemembered, initOrgProbeFirst, onGateShown } from './org/probe.ts';
import { setApprovalPdfPreview } from './lib/approval-request.ts';
import type { BackupDeps } from './lib/sync-engine.ts';
import { initSelectPreview } from './select-preview.ts';
import { installDepthSeam } from './lib/depth-seam.ts';
import { recordTool, recordBatch, bumpMetric, recordFormat } from './metrics.ts';
import { noteBatchExport, noteToolView } from './lib/usage-events.ts';
import { announce } from './a11y.ts';
import { takeCardLaunch, watchCardActivation } from './lib/card-launch.ts';
import { afterNextPaint, beginViewFade, isBrowseTabChange, navigateBrowseTabs, reclaimViewFade, TOOL_OPEN_BEAT_MS, viewSettled } from './view-fade.ts';
import { beginViewLoading, type ViewLoading } from './components/view-loading.ts';
import { installDropHold, viewFailed, viewLoading, viewReady, type DropNote } from './lib/drop-early.ts';
import { noteLeavingHref, takeLeavingHref, recordLeave, noteMountedView, rememberViewOnLeave } from './lib/back-nav.ts';
import { startWebGpuCheck, webGpuChecked } from './lib/webgpu/device.ts';
import { STARTUP_PENDING_ATTRIBUTE } from './lib/startup-motion.ts';
import { takeViewInput } from './lib/view-input.ts';
import { createLateGate } from './lib/late-gate.ts';
import { setPinCodeLoader } from './lib/offline-pins.ts';

// A first gallery can load more than 250 files before a service worker
// controls the page. Keep the addresses for the first offline pin.
if (import.meta.env?.PROD && !isTauriShell() && 'serviceWorker' in navigator) {
  performance.setResourceTimingBufferSize?.(1500);
  setPinCodeLoader(async manifest => {
    if (!navigator.serviceWorker.controller) return;
    const { warmPinnedTool } = await import('./views/pinned-tool-code.ts');
    await warmPinnedTool(manifest.render?.layout, manifest.isolate);
  });
}

// The collab + nearby wiring, installed once the critical load is done rather than at
// module scope. All five are REGISTRATIONS - a Share-dialog row, the opener that row
// consults, the live-mount stitch, the LAN provider and the accept side - and none of
// them can be reached without a human gesture that is many seconds away: opening a
// Share dialog, or completing a #/join ceremony. The one race that exists is the one
// lib/collab-mount.ts was built for and documents: a connection made before anyone
// registered is PARKED, and `installLiveCollabMount()` drains what it finds - which is
// exactly why registration deliberately does not drain by itself.
//
// Order matters: the nearby provider must be registered before the accept side
// listens for invites over it.
function installCollabWiring(): void {
  void import('./lib/collab-share-private.ts');
  void import('./lib/share-through-section.ts');
  void import('./collab/private-opener.ts');
  void import('./lib/collab-live-mount.ts').then(m => m.installLiveCollabMount());
  void import('./lib/nearby-boot.ts')
    .then(m => { m.installNearbyBoot(); return import('./collab/nearby-accept.ts'); })
    .then(m => m.installNearbyAccept());
}
// A file dropped while Lolly is still loading is kept, not opened by the browser, and
// given to the page under it once that page is ready (lib/drop-early.ts). Installed
// first, so it takes over from index.html's boot script with no gap. A drop nothing on
// the page took opens the front door's chooser, once boot has the host (it waits in
// `unclaimedDrop` until then); a framed tool shows a note instead.
let openFrontDoor: ((files: File[]) => void) | null = null;
let unclaimedDrop: File[] | null = null;
let dropNotes: Promise<typeof import('./lib/drop-hold-note.ts')> | undefined;
const dropNote = (note: DropNote): void => {
  dropNotes ??= import('./lib/drop-hold-note.ts');
  void dropNotes.then(m => m.showDropHoldNote(note));
};
installDropHold({
  tell: dropNote,
  unclaimed: files => {
    if (isIframeMode()) dropNote({ kind: 'unclaimed', files: files.map(file => file.name) });
    else if (openFrontDoor) openFrontDoor(files);
    else unclaimedDrop = files;
  },
});
// A tool shown with `?iframe` inside another page keeps nothing and joins nothing
// (lib/iframe-mode.ts): no collab or nearby listeners in a frame.
applyIframeModeAttr();
if (!isIframeMode()) onWindowLoad(installCollabWiring);
// ...and a framed tool on a Design slide passes a clicker's PageUp/PageDown to the deck.
if (isIframeMode()) forwardDeckKeys();
// Publish window.__lollyDepth, the on-device depth seam for canvas tools
// (plans/160). Progressive enhancement in both directions: with no seam a tool
// renders flat, and with DEPTH_STAGED false the seam resolves null rather than
// offering a download that cannot succeed.
installDepthSeam();
setApprovalPdfPreview((blob) => import('./views/pdf-first-page.ts').then(m => m.pdfFirstPage(blob)));
onWindowLoad(() => { void welcomeSettled().then(() => import('./lib/tooltips.ts')).then(m => m.mountTooltips()); });

/** The web capability bridge, as produced by createBridge. */
type WebHost = Awaited<ReturnType<typeof createBridge>>;

/** Route names the shell can be in. */
type RouteName = 'learning' | 'gallery' | 'utilities' | 'tool' | 'profile' | 'dashboard' | 'pro' | 'projects' | 'history' | 'catalog' | 'verify' | 'convert' | 'data' | 'prepare' | 'rebrand' | 'compare' | 'music' | 'start' | 'multi' | 'components' | 'document-model' | 'lab' | 'pdf' | 'extract' | 'script' | 'ask' | 'docs' | 'join' | 'join-reply' | 'team' | 'open';

/** A parsed route: a discriminated union on `name`. */
type Route =
  | { name: 'tool'; toolId: string; params: string }
  | { name: 'profile'; params: string }
  | { name: 'dashboard'; params?: string }
  | { name: 'verify'; params?: string }
  | { name: 'convert'; params?: string }
  | { name: 'prepare' }
  | { name: 'rebrand'; params?: string }
  | { name: 'compare'; params?: string }
  | { name: 'music'; params?: string }
  | { name: 'data'; params?: string }
  | { name: 'pro'; params?: string }
  | { name: 'learning'; params?: string }
  | { name: 'projects'; folderId: string | null; params?: string }
  | { name: 'history'; params?: string }
  | { name: 'catalog'; params?: string }
  | { name: 'start'; params?: string }
  | { name: 'multi'; params?: string }
  | { name: 'components'; params?: string }
  | { name: 'document-model'; slug: string | null; params?: string }
  | { name: 'utilities'; params?: string }
  | { name: 'lab'; params?: string }
  | { name: 'pdf'; params?: string }
  | { name: 'extract'; params?: string }
  | { name: 'script'; params?: string }
  | { name: 'ask'; params?: string }
  | { name: 'docs'; slug: string; lang: string | null; params?: string }
  | { name: 'join'; params?: string }
  | { name: 'join-reply'; params?: string }
  | { name: 'team'; slug: string; params?: string }
  | { name: 'open'; params: string }
  | { name: 'gallery'; params?: string };

/** The #view container, which a mounted view may stamp a teardown fn onto. */
interface ViewElement extends HTMLElement {
  _cleanup?: () => void;
  _beforeLeave?: () => Promise<boolean>;
  _applyWorkspace?: (params: string) => boolean;
}

/** The File Handling API's launch queue: an installed PWA opened through the OS
 *  "Open with" menu receives its file handles here. Declared locally because
 *  TypeScript's DOM library has no types for it, and only the Chromium family
 *  defines it - the consumer below is installed behind a probe. */
interface LaunchQueue {
  setConsumer(consumer: (params: { files?: Array<{ getFile(): Promise<File> }> }) => void): void;
}

// A friendly hello for anyone who opens the console. Paired with the one-line
// "ready" summary emitted once the catalog lands (see boot()), these are the only
// two logs a normal production load prints: catalog/font diagnostics are dev-only
// (lib/debug.ts) and host.log('info'|'debug') is suppressed in prod
// (bridge/index.ts), so the console stays clean and orderly. Genuine warnings and
// errors are never silenced.
console.log('%c🍭 Welcome to Lolly', "font:600 13px/1.6 'SUSE',system-ui,-apple-system,sans-serif;color:#e0457b");

// Apply localStorage theme immediately - before the profile loads - so there
// is no visible flash between the inline FOUC script and full JS boot.
initTheme();
// The layout class (phone, split or desktop) and any fold, decided before the first
// view mounts so a view is born in the arrangement it will be shown in. The
// pre-paint script already set the size-only answer; this adds the fold geometry
// and follows every later fold, unfold and rotation.
startLayoutPosture();
// On a reported fold, the page that dialogs and the browse search keep to.
startFoldSegments();
// …then let `?theme=light|dark|brand` win for THIS page load only: a shared link or
// a screenshot run pins the look without flipping the reader's stored preference.
// Stamped straight onto [data-theme] rather than through applyTheme, which would
// persist it. Re-stamped in boot() once the profile theme has been applied (the
// profile is the canonical store and would otherwise overwrite it a beat later).
const urlTheme = urlThemeOverride();
if (urlTheme) document.documentElement.dataset.theme = urlTheme;
// Make every <select> a keyboard + wheel live-preview scrubber (macOS otherwise
// opens the native popup on arrow keys instead of cycling the value).
initSelectPreview();

/** Everything the router needs to know about one route, in one place. */
interface RouteSpec {
  /** Spoken name, announced to assistive tech after the view mounts. */
  label: string;
  /** The view-toggle tab this route lights up. Absent ⇒ no tab bar. */
  tab?: ViewToggleKey;
  /** Scoping classes #view carries while this route is mounted. */
  viewClasses?: readonly string[];
  /** Whether the persistent bottom search bar shows on this route (plans/99 M1):
   *  'search' on the browse views, 'none' (the default) on editing views and the
   *  utility views that keep their own chrome for now. */
  footer?: 'search' | 'none';
  /** A route that only hands off to another view (it replaces its own address once
   *  the destination is known). Leaving such a route records no back step, so a back
   *  pill never returns to the hand-off. */
  handoff?: boolean;
  /** Mounts while the WebGPU startup check is still running (plan 295). Only for
   *  views that run no tool and no GPU operation of their own: a tool opened from one
   *  goes through its own route, which waits, and an off-screen preview render waits
   *  in pro/render-export.ts. Every other route waits for the check before it mounts. */
  beforeWebGpu?: true;
}

/**
 * THE route table - the single source of truth for per-route chrome. The tab a
 * route lights up, the scoping classes #view carries, the announced label and
 * footer policy are all derived from here, so adding a view means
 * adding one row (plus its parseRoute branch and its lazy mount case) rather
 * than editing four parallel lists that silently half-work when one is missed.
 */
const ROUTES: Record<RouteName, RouteSpec> = {
  learning: { label: 'Learning module', footer: 'none' },
  gallery: { label: 'Tools gallery', tab: 'tools', viewClasses: ['gallery-view'], footer: 'search', beforeWebGpu: true },
  // Utilities IS the gallery view (mountGallery in only-utility mode), so it must
  // carry the same scoping class - gallery.css's desktop saved-list grid, footer
  // padding and every other .gallery-view rule apply identically. Without it the
  // mounted markup is styled by nothing and the view renders broken/blank.
  utilities: { label: 'Utilities', tab: 'utilities', viewClasses: ['gallery-view', 'utilities-view'], footer: 'search', beforeWebGpu: true },
  tool: { label: 'Tool', viewClasses: ['tool-view'], footer: 'none' },
  profile: { label: 'Settings', viewClasses: ['profile-view'], footer: 'search' },
  // The dashboard keys on its query too, so a deep link that only changes a flag
  // (#/d → #/d?print, or an old #/platform?x redirect) re-mounts and re-applies
  // the open+scroll, instead of being deduped as the same 'dashboard' route.
  dashboard: { label: 'Settings', viewClasses: ['dashboard-view'], footer: 'search' },
  // params-keyed so #/pro?s=slot,slot… ("Edit as sheet") and #/pro?session=… deep
  // links re-seed the grid and survive Back. Safe: /pro never rewrites its own
  // params mid-session (its only location writes navigate AWAY - see index.ts).
  pro: { label: 'Batch mode', viewClasses: ['pro-view'], footer: 'none' },
  projects: { label: 'Projects', tab: 'projects', viewClasses: ['projects-view'], footer: 'search' },
  history: { label: 'History', viewClasses: ['history-view'], footer: 'none' },
  catalog: { label: 'Assets', tab: 'catalog', viewClasses: ['catalog-view'], footer: 'search' },
  // Verify/Convert/PDF/Lab keep their own chrome in v1 - the bar reaches them in
  // plans/99 M3 once proven (decision locked 2026-08-08).
  verify: { label: 'Verify', viewClasses: ['verify-view'], footer: 'none' },
  convert: { label: 'Convert', viewClasses: ['convert-view'], footer: 'none' },
  compare: { label: 'Compare', viewClasses: ['compare-view'], footer: 'none' },
  music: { label: 'Music generator', viewClasses: ['music-view'], footer: 'none' },
  prepare: { label: 'Prepare for sharing', viewClasses: ['prepare-view'], footer: 'none' },
  // Rebrand (plan 274): keyed on params, so a dropped .lolly that names a different
  // project (`?project=<id>`) re-mounts rather than deduping onto the open one.
  rebrand: { label: 'Rebrand', viewClasses: ['rebrand-view'], footer: 'none' },
  data: { label: 'Spreadsheet', viewClasses: ['data-view'], footer: 'none' },
  // The studio keys on ?tab= for the same reason - "Manage fonts" (#/start?tab=type)
  // clicked while already on #/start must switch steps, not dedupe to a no-op.
  start: { label: 'Design System Setup', viewClasses: ['start-view'], footer: 'none' },
  // Multi-edit keys on its selection (?s=slot,slot…) so editing a different
  // selection re-mounts with the new set instead of deduping.
  multi: { label: 'Multi-edit', viewClasses: ['multi-view'], footer: 'none' },
  // Components keeps its footerNav SPECIMEN (in-flow, neutralised in components.css)
  // rather than the live bar.
  components: { label: 'Component library', viewClasses: ['cl-view', 'components-view'], footer: 'none' },
  // The specification browser (#/document-model, plan 276). Hash routes only -
  // no pretty path and no APP_PATH_WORDS entry, because a path word is permanent
  // and this is a draft. Keys on the SLUG, like the docs reader, so moving
  // between chapters re-mounts instead of deduping onto the open one.
  'document-model': { label: 'Document model', viewClasses: ['dm-view'], footer: 'none' },
  // The Lab gets NO tab. It's a utility you open and come back from, like any tool
  // page - so it gets the back pill and no tab bar. Lighting the Utilities tab
  // here would suggest the pill is where you are rather than where you'd go,
  // and the tabs would compete with the report's own numbered sequence.
  lab: { label: 'Colour Lab', footer: 'none' },
  pdf: { label: 'Unpack', viewClasses: ['pdfx-view'], footer: 'none' },
  // Read and extract (plan 203 rank 10): a utility view like Unpack, with the back pill
  // and no tab. Hash-only (#/extract): no pretty path and no APP_PATH_WORDS entry, since
  // a path word is permanent.
  extract: { label: 'Read and extract', viewClasses: ['rx-view'], footer: 'none' },
  // Script audio is a utility view like the Lab: no tab, the back pill instead
  // (see the lab row's rationale above).
  script: { label: 'Script audio', viewClasses: ['scriptst-view'], footer: 'none' },
  // Ask Lolly (#/ask) - the in-app help surface (plans/103). A utility view like
  // the Lab: no tab, the back pill, and its OWN composer (footer: 'none') rather
  // than the shell search bar, since chat-Enter is a submit the bar has no slot
  // for. Keys on `params` so a fresh #/ask?q= from spotlight (or a Back into it)
  // re-mounts and appends the new question to the session transcript instead of
  // deduping onto the first.
  ask: { label: 'Ask Lolly', viewClasses: ['ask-view'], footer: 'none' },
  // In-app documentation reader (#/docs/<slug>) - the /info docs rehosted into #view so
  // they inherit the ACTIVE brand (plan "this-is-a-very-sparkling-eich" M2). A utility
  // view like Ask/Lab (no tab, the back pill, its own scroll) but it KEEPS the search bar:
  // a reader mid-page needs the spotlight (docs group hoisted via ROUTE_DOMAIN) without
  // backing out to a browse route first. Unclaimed - queries go to the overlay only, never
  // reshape the page behind. Moving
  // between doc pages re-mounts the reader.
  docs: { label: 'Documentation', viewClasses: ['docs-view'], footer: 'search', beforeWebGpu: true },
  // The two private-collab ceremony links (plan 100 section 6.1 skin 1, section 11.25). Both are
  // arrival points from someone ELSE's device, so they get no tab and no footer bar - 
  // and both key on `params`, because the whole meaning of the route is the invite (or
  // reply) token in the query: a second link pasted into the same tab must re-mount
  // with the new payload, never dedupe onto the first one.
  join: { label: 'Join a collab', footer: 'none' },
  'join-reply': { label: 'Collab reply', footer: 'none' },
  // A team session link (#/team/<sessionId>, plan 74). Handed straight to org/, which
  // opens the session on the organisation's instance and replaces this address with
  // the tool's. Keys on the SLUG (the session id), so a second link re-mounts.
  team: { label: 'Team session', footer: 'none', handoff: true },
  // Open a .lolly this site serves (#/open?lolly=<same-origin path or blob: URL>, plan
  // 291 W8). Hash-only, like document-model: no pretty path and no APP_PATH_WORDS entry.
  // A hand-off: it replaces its own address before it fetches, then the intake moves on
  // to the tool, so Back never returns to it and a reload never imports twice.
  open: { label: 'Open file', footer: 'none', handoff: true },
};

/** Every scoping class in ROUTES → the routes that own it, in declaration order. */
const VIEW_CLASS_OWNERS: ReadonlyMap<string, ReadonlySet<RouteName>> = (() => {
  const owners = new Map<string, Set<RouteName>>();
  for (const [name, spec] of Object.entries(ROUTES) as Array<[RouteName, RouteSpec]>) {
    for (const cls of spec.viewClasses ?? []) {
      let set = owners.get(cls);
      if (!set) { set = new Set(); owners.set(cls, set); }
      set.add(name);
    }
  }
  return owners;
})();

let _lastRouteName: RouteName | null = null;
// The docs page last shown (language and slug), so moving between two docs pages
// counts as a new page for the scroll reset below even though the route name stays.
let _lastDocsPage: string | null = null;
// Signature of the route currently mounted - used to drop a redundant re-navigate to the
// SAME route (a single tool open fires hashchange AND popstate → two navigates). See navigate().
let mountedRouteSig = '';
let routeLoading: ViewLoading | null = null;

// Announce client-side route changes (the view swaps via innerHTML, which
// assistive tech wouldn't otherwise notice).
function announceRoute(route: Route): void {
  // The team route carries two links: a session (#/team/<id>) and a project
  // (#/team/project/<id>), which the page itself calls "Team project".
  const label = route.name === 'team' && route.slug.startsWith('project/') ? 'Team project'
    : route.name === 'team' && route.slug.startsWith('task/') ? 'Shared task' : ROUTES[route.name]?.label;
  announce(`${label ?? 'Page'} loaded`);
}

/** The view-toggle tab a route lights up - null for routes without the tab bar. */
function navKeyForRoute(name: RouteName): ViewToggleKey | null {
  return ROUTES[name]?.tab ?? null;
}

/**
 * The complete route identity and query; external same-view links restore state too.
 */
function routeSignature(route: Route): string {
  const sub = route as { toolId?: string; folderId?: string | null; params?: string; slug?: string; lang?: string | null };
  return JSON.stringify([route.name, sub.toolId, sub.folderId, sub.lang, sub.slug, sub.params ?? '']);
}

// A view has already applied its own address update. External navigation still
// compares the complete route, including its query, and restores the new state.
window.addEventListener('lolly:url-state', () => { mountedRouteSig = routeSignature(parseRoute()); if (!historyWindow) underViewHref = location.href; });

// History is a window over the mounted view (views/history-window.ts), and #/history
// is still its address. While it is open, mountedRouteSig is History's signature and
// `underSig` is the signature of the view left standing underneath, so that leaving
// the address for that view closes the window and mounts nothing.
let historyWindow: { underSig: string; underHref: string; close(): void } | null = null;
/** The address of the mounted view, kept current while no History window is open. */
let underViewHref = '';

/**
 * Set once the WebGPU startup check fails (plan 295, section 2). The requirement is
 * hard: from then on no route mounts, and every navigation shows the
 * unsupported-environment card instead. A wrapper, so a falsy rejection value still
 * counts as a failure.
 */
let webGpuStop: { error: unknown } | null = null;

/** Counts the navigations that reached the point of mounting, so one that waited for
 *  the WebGPU check can tell whether a newer navigation started in the meantime. */
let navigationSeq = 0;

class NavigationSuperseded extends Error {}

/** A lazy view belongs to the navigation that requested its chunk. */
async function navigationModule<T>(pending: Promise<T>, navigation: number): Promise<T> {
  const module = await pending;
  if (navigation !== navigationSeq) throw new NavigationSuperseded();
  return module;
}

/** Read through a call so a function that checked it before an await sees a later failure. */
function webGpuFailed(): boolean { return webGpuStop !== null; }

function showWebGpuCard(): void {
  if (!webGpuStop) return;
  viewFailed();
  const { error } = webGpuStop;
  void import('./lib/boot-error.ts').then(({ showBootError }) => showBootError(error))
    .catch(() => showReloadCard(error instanceof Error ? error.message : String(error)));
}

/**
 * Stop whatever view is mounted and replace it with the card: its cleanup (the
 * gallery's preview queue, timers and listeners), its leave guard, its scoping classes
 * and the search bar. Safe to run more than once, and it has to be: a view that was
 * still mounting when the check failed (navigate() awaiting its chunk, the gallery
 * awaiting IndexedDB, the docs reader awaiting its page) paints over the card and
 * installs its cleanup afterwards, so navigate() runs this again once that mount settles.
 */
function replaceViewWithWebGpuCard(): void {
  routeLoading?.close();
  routeLoading = null;
  mountedRouteSig = '';
  const view = document.getElementById('view') as ViewElement | null;
  if (view) {
    try { view._cleanup?.(); } catch (e) { console.error('[nav] view cleanup threw:', e); }
    delete view._cleanup;
    delete view._beforeLeave;
    for (const [cls] of VIEW_CLASS_OWNERS) view.classList.remove(cls);
  }
  applySearchBarRoute('none', parseRoute().name);
  showWebGpuCard();
}

/**
 * The check failed: tear down whatever view is mounted (the gallery paints before the
 * check settles) and replace it with the card. No CPU, WebGL or WASM fallback takes
 * its place.
 */
function stopForWebGpu(error: unknown): void {
  if (!webGpuStop) {
    webGpuStop = { error };
    document.documentElement.dataset.webgpu = 'unsupported';
    // One string, so a headless driver (packages/node-shell/src/export-wait.ts) can
    // fail its export wait on this line instead of waiting out its idle limit.
    console.error(`[lolly] WebGPU is required and unavailable: ${error instanceof Error ? error.message : String(error)}`);
    replaceViewWithWebGpuCard();
    return;
  }
  showWebGpuCard();
}

/** The sign-in gate when it arrives after the first paint (lib/late-gate.ts). */
const lateGate = createLateGate({
  view: () => document.getElementById('view') as ViewElement | null,
  reset: () => { routeLoading?.close(); routeLoading = null; mountedRouteSig = ''; viewFailed(); },
  settleChrome: () => applySearchBarRoute('none', parseRoute().name),
  viewClasses: () => VIEW_CLASS_OWNERS.keys(),
  snapshots: () => document.querySelectorAll('body > .view-fade'),
});

/**
 * While boot has painted before the control-plane probe answered (plan 371), the pending
 * answer: only the browse routes in {@link ROUTES_BEFORE_PROBE} mount before it, so no
 * tool, project or settings view opens ahead of a gate or of a control plane's policy.
 */
let probeAnswerPending: Promise<unknown> | null = null;
const ROUTES_BEFORE_PROBE: ReadonlySet<RouteName> = new Set<RouteName>(['gallery', 'utilities', 'docs']);

/**
 * Re-render on any route change. Listening starts with the first navigation, not after
 * that navigation has mounted: Back, or Cancel on a document that is still opening,
 * would otherwise move the address with nobody to act on the change, and the page
 * stayed empty. A newer navigation overtakes a mount that is still running.
 * hashchange covers legacy #/… links and external deep links; popstate covers
 * History-API back/forward across /t/<id> tool entries;
 * 'lolly:navigate' is fired by navigateTo() for in-app links that leave a tool.
 * A microtask debounce collapses a synchronous same-tick burst; the real guard against
 * the hashchange+popstate DOUBLE-mount (whose events land in separate macrotasks, which
 * a microtask can't span) is the same-route dedup inside navigate() itself.
 */
function listenForRoutes(host: WebHost): void {
  let navQueued = false;
  const onRouteChange = () => {
    if (navQueued) return;
    navQueued = true;
    Promise.resolve().then(() => { navQueued = false; navigateBrowseTabs(_lastRouteName, parseRoute().name, () => navigate(host)).catch(console.error); });
  };
  // Capture the URL a hash navigation leaves BEFORE the debounced navigate
  // consumes it - it becomes the back-pill target on the next view
  // (lib/back-nav.ts; navigateTo() captures its own, popstate has none).
  window.addEventListener('hashchange', (e) => noteLeavingHref(e.oldURL));
  window.addEventListener('hashchange', onRouteChange);
  // A popstate the overlay Back stack absorbs (a dialog's own entry, popped) is not a
  // route change: the view stays, and its address comes back from the overlay stack.
  window.addEventListener('popstate', () => { if (!overlayAbsorbsPopstate()) onRouteChange(); });
  window.addEventListener('lolly:navigate', onRouteChange);
}

async function navigate(host: WebHost, opts: { force?: boolean } = {}): Promise<void> {
  if (webGpuStop) { showWebGpuCard(); return; }
  if (lateGate.stopped()) return;
  const route = parseRoute();
  const appearance = urlThemeOverride();
  applyTheme(appearance ?? openingTheme(), false, false);
  // Hash and popstate can both report one navigation; own writes acknowledge
  // their state synchronously through lolly:url-state.
  let routeSig = routeSignature(route);
  // The URL this navigation left (hashchange oldURL / navigateTo's capture) - 
  // consumed on EVERY navigate, even a deduped one, so a stale stash can't
  // leak into a later record. popstate leaves no stash; recordLeave() then
  // falls back to the outgoing view's mount-time URL.
  const leftHref = takeLeavingHref();
  if (!opts.force && routeSig === mountedRouteSig) return;
  if (route.name !== 'history' && historyWindow) {
    // Leaving History's address: close the window. Back to the view underneath is
    // then nothing more; anywhere else is an ordinary navigation away from that view.
    const under = historyWindow.underSig;
    historyWindow.close(); historyWindow = null;
    setTimeout(releaseGone, 1500); // back to the view underneath mounts nothing, so ask here
    mountedRouteSig = under;
    if (!opts.force && routeSig === under) { underViewHref = location.href; return; }
  }
  if (route.name === 'history' && !isIframeMode()) {
    if (!historyWindow && !mountedRouteSig) {
      // Opened straight at the address: put the gallery underneath first, then come back.
      const address = location.hash;
      history.replaceState(history.state, '', '#/');
      await navigate(host);
      if (parseRoute().name !== 'history') location.hash = address;
      return;
    }
    const underSig = historyWindow?.underSig ?? mountedRouteSig;
    const underHref = historyWindow?.underHref ?? (leftHref || underViewHref || '#/');
    // Reached by a link from the view underneath: Back is the way out. Reached any
    // other way (Back or Forward into the address), the entry before is unknown.
    const pushed = !historyWindow && !!leftHref;
    historyWindow?.close(); historyWindow = null;
    mountedRouteSig = routeSig;
    const { openHistoryWindow } = await import('./views/history-window.ts');
    if (routeSignature(parseRoute()) !== routeSig) return;
    const opened = await openHistoryWindow(host, route.params ?? '', () => { if (historyWindow) mountedRouteSig = routeSignature(parseRoute()); }, () => {
      historyWindow = null;
      mountedRouteSig = underSig;
      if (pushed && history.length > 1) history.back(); else history.replaceState(history.state, '', underHref);
      setTimeout(releaseGone, 1500);
    });
    if (parseRoute().name !== 'history') { opened.close(); return; }
    historyWindow = { underSig, underHref, close: opened.close };
    return;
  }
  underViewHref = location.href;
  // A tool open measures its exit beat from here, about the moment of the click.
  const launch = takeCardLaunch(TOOL_OPEN_BEAT_MS);
  const navStart = launch?.at ?? performance.now();
  const outgoing = document.getElementById('view') as ViewElement | null;
  if (!opts.force && mountedRouteSig && route.name === 'tool' && outgoing?._applyWorkspace) {
    const previous = JSON.parse(mountedRouteSig) as Array<string | null>;
    const strip = (params: string): string => {
      const values = new URLSearchParams(params);
      for (const key of ['_ui', '_sel', '_t', '_panel', '_view', '_appearance']) values.delete(key);
      values.sort(); return values.toString();
    };
    if (previous[0] === 'tool' && previous[1] === route.toolId && strip(previous[5] ?? '') === strip(route.params ?? '') && outgoing._applyWorkspace(route.params ?? '')) {
      mountedRouteSig = routeSig; return;
    }
  }
  if (outgoing?._beforeLeave && !await outgoing._beforeLeave()) return;
  cancelUrlFileOpening();
  const urlOpening = consumeUrlFileOpening(route, location.href, crypto.randomUUID());
  if (urlOpening) {
    history.replaceState(history.state, '', urlOpening.address);
    routeSig = routeSignature(route);
  }
  const navigation = ++navigationSeq;
  clearSiteToolSources({ name: route.name,
    ...(route.name === 'projects' ? { folderId: route.folderId, projectId: new URLSearchParams(route.params ?? '').get('team') || undefined } : {}),
  });
  const prevSig = mountedRouteSig;
  mountedRouteSig = routeSig;
  routeLoading?.close();
  if (routeSig !== prevSig && !isIframeMode()) recordFeaturedRoute(route);
  // Opening a tool from another view: the tool view's chunks start downloading now rather
  // than after the teardown, and the pressed card paints first (view-fade.ts): everything
  // below up to the first await can run in the task of the click, and on a slow phone it
  // held the first frame back far enough that the pressed state was never seen. Reduced
  // motion keeps the immediate swap it always had; the wait would cost it a frame.
  if (route.name === 'tool' && _lastRouteName && _lastRouteName !== 'tool') {
    void import('./views/tool.ts').catch(() => { /* the mount's own import reports it */ });
    if (!prefersReducedMotion()) {
      await afterNextPaint();
      if (navigation !== navigationSeq) return;
    }
  }

  // Remember the view being left so the next view's back pill can name it and
  // return there (lib/back-nav.ts). Only on a genuine view change: the routes
  // whose signature keys on params (start/dashboard/profile/multi) re-navigate
  // within themselves (#/start?tab=color → ?tab=type), and a forced same-sig
  // remount (lolly:remount) isn't a leave at all.
  const viewIdent = (sig: string): string => {
    const [name, toolId, folderId, lang, slug] = JSON.parse(sig) as string[];
    if (name === 'profile' || name === 'dashboard') return 'settings';
    return JSON.stringify([name, toolId, folderId, lang, slug]);
  };
  const leftHandoff = !!prevSig && ROUTES[(JSON.parse(prevSig) as string[])[0] as RouteName]?.handoff === true;
  if (prevSig && viewIdent(routeSig) !== viewIdent(prevSig) && !leftHandoff) recordLeave(leftHref);
  // File drops are held until this view has mounted; one made for another view is not
  // opened here (lib/drop-early.ts).
  const dropView = viewIdent(routeSig);
  viewLoading(dropView);

  const view = document.getElementById('view') as ViewElement;
  // Tell the search bar whether this navigation redraws the route already showing: a
  // forced remount, such as the full catalog replacing a slim first paint, a locale
  // arrival or lolly:remount. A redraw keeps what the user typed, with its focus and
  // caret, across the teardown below and the incoming claim (components/search-bar.ts).
  prepareSearchBarNavigation(opts.force === true && routeSig === prevSig && ROUTES[route.name].footer === 'search');
  // NEVER let an outgoing view's teardown block the navigation: if _cleanup throws, the
  // whole render below is skipped and the view "doesn't change" - a user gets trapped.
  // This bit the scanner on iOS, where a live-camera teardown step threw, so tapping
  // Home/back reacted but never swapped the view. Log and carry on; the incoming view
  // still mounts. (Individual teardown steps are also hardened in tool.ts's cleanup.)
  try { view._cleanup?.(); } catch (e) { console.error('[nav] outgoing view cleanup threw:', e); }
  delete view._cleanup;
  delete view._beforeLeave;
  // A promise the outgoing view never handed over (its mount was superseded) must not
  // hold back the announcement of the next view.
  takeViewInput(view);

  // The Projects "+ New tool" / resume flow arms one-shot sessionStorage markers
  // (lolly:fileInto, lolly:returnTo) that the tool view READS on mount (it can't
  // remove them - a single hash navigation may mount the tool twice, and the second
  // mount owns the live Save button). Clear them the moment we land on any NON-tool
  // view so a marker can't leak into the next, unrelated tool a user opens.
  if (route.name !== 'tool') {
    try { sessionStorage.removeItem('lolly:fileInto'); sessionStorage.removeItem('lolly:returnTo'); } catch { /* private mode */ }
  }

  document.querySelectorAll<HTMLElement>('.nav-btn[data-route]').forEach(btn => {
    btn.classList.toggle('nav-btn--active', btn.dataset.route === route.name);
  });

  // Track returns from tool → gallery so card-in animation doesn't replay.
  const prevRouteName = _lastRouteName;
  // Leaving an editing session - a sweet "yum-yum" cheer as you step away from a tool
  // (any tool → non-tool move; not tool → tool, which stays in editing).
  if (prevRouteName === 'tool' && route.name !== 'tool') playSfx('leaveSession');
  const returning = _lastRouteName === 'tool' && route.name === 'gallery';
  _lastRouteName = route.name;
  const docsPage = route.name === 'docs' ? `${route.lang ?? ''}/${route.slug}` : null;
  const newDocsPage = docsPage !== null && _lastDocsPage !== null && docsPage !== _lastDocsPage;
  _lastDocsPage = docsPage;

  // Cross-view fade: snapshot the OUTGOING view now - before its scoping class
  // flips (below) or its markup is torn down (the clear/incoming mount below) - so
  // the blank frame while the next view mounts is hidden behind the old pixels,
  // which fade out once the new view has painted underneath. Only on a genuine
  // view-NAME change (never a same-view refresh, e.g. the gallery's post-sync
  // re-render), and not on the tool→gallery "return" (that path keeps its own
  // instant feel). beginViewFade MOVES #view's nodes into the overlay, so the
  // clear/mount below fill an already-empty container; it returns null under
  // reduced motion or on first boot, collapsing to today's instant swap. commit()
  // (after the mount, or in the catch) starts the fade - or drops the snapshot if
  // superseded by a newer navigation.
  // A loader still in #view (the boot screen, or a view's own "Loading…" line) is not a
  // view to fade or clear. A navigation that starts before the first view has painted
  // leaves it in place until the incoming view replaces it, as a cold deep link does,
  // so the loading card's own check sees it and one loader shows, not two.
  const holdingLoader = view.querySelector(':scope > p.loading') !== null;
  // Opening a tool holds the snapshot (view-fade.ts, plan 371 M2b): a still picture for a
  // short beat, then the plain ground and the loading card until the tool has rendered,
  // then a short fade. A Back to the view a still-mounting tool was opened from takes
  // that snapshot back, so the view shows at once while it mounts again underneath.
  const reclaimed = holdingLoader ? null : reclaimViewFade(routeSig);
  const holdOpen = route.name === 'tool' || !!launch;
  const fade = reclaimed?.fade ?? ((prevRouteName && (route.name !== prevRouteName || launch) && !holdingLoader)
    ? beginViewFade(view, holdOpen ? { hold: true, source: prevSig } : { browse: isBrowseTabChange(prevRouteName, route.name) })
    : null);
  const heldFade = holdOpen && !reclaimed ? fade : null;

  // Scoping classes, from ROUTES: every class any route declares is toggled on
  // EVERY navigation, so the outgoing view's class comes off as the incoming
  // view's goes on. (A route with no viewClasses, e.g. the Lab, scopes itself.)
  for (const [cls, owners] of VIEW_CLASS_OWNERS) view.classList.toggle(cls, owners.has(route.name));
  view.classList.toggle('is-returning', returning);

  // The persistent search bar (plans/99 M1): shown on browse routes, hidden on
  // editing ones. After the outgoing view's _cleanup (its claim is released) and
  // before the incoming mount (which claims it) - and before the try, so a mount
  // failure still leaves the bar consistent with the route.
  applySearchBarRoute(ROUTES[route.name].footer ?? 'none', route.name);

  // When the route NAME changes, the view-scoping class above changes with it
  // (e.g. .profile-view → .gallery-view). But the outgoing view's markup is still
  // in `view` and won't be replaced until the incoming mount writes its innerHTML
  // - which happens AFTER that mount's first await (gallery reads IndexedDB before
  // it paints). In that gap the old markup is styled by a class it no longer has,
  // so it flashes UNSTYLED (e.g. a bare profile form). Drop the stale markup now so
  // that flash can't show; the incoming mount fills the empty container. Same-name
  // updates (the gallery's post-sync refresh) keep their content so they never
  // blank, and first boot keeps the "Loading…" skeleton until the gallery lands.
  if (prevRouteName && route.name !== prevRouteName && !holdingLoader) view.replaceChildren();

  // The dashboard leans on SUSE Mono (device readouts, hex/CMYK rows, code). It
  // isn't preloaded globally - that would tax the mono-light gallery cold-load - 
  // so warm it here, before the view chunk imports and paints, to head off a
  // post-paint reflow when the woff2 lands late. Idempotent.
  if (route.name === 'dashboard') ensureMonoPreload();

  // Any failure mounting the route must NOT leave the (already-cleared) view blank:
  // a stale lazy chunk reloads onto the fresh shell; any other mount error shows a
  // Reload card. See recoverFromStaleShell / showReloadCard below.
  // Start before the lazy import: first-time downloads need feedback too.
  const scriptedExport = new URLSearchParams('params' in route ? route.params ?? '' : '').has('export');
  const browsingBoot = !prevRouteName && (route.name === 'gallery' || route.name === 'utilities');
  // A framed tool (`?iframe`) shows no loading dialog: a modal takes the keyboard from
  // the page around it, which is a presenting deck's arrow keys.
  const loading = scriptedExport || browsingBoot || isIframeMode() ? null
    : beginViewLoading(heldFade ? Infinity : undefined, { plain: !!heldFade, name: launch?.name });
  routeLoading = loading;
  // A held tool open: after the beat the view it left goes from the screen and the card
  // shows in the same moment, so the screen is never empty; a tool ready sooner skips
  // both. Escape until then goes back to that view, as Back does.
  const escapeBack = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    history.back();
  };
  if (heldFade) {
    heldFade.leaveAt(navStart + TOOL_OPEN_BEAT_MS, () => loading?.show());
    document.addEventListener('keydown', escapeBack, true);
  }
  // The same span as the card, on every route: set until this mount settles. Only the
  // current navigation clears it, so a superseded mount finishing late cannot mark the
  // newer one as mounted.
  view.setAttribute(ROUTE_MOUNTING_ATTR, '');
  try {
  // The WebGPU startup check runs alongside boot (see boot()). A route that can run a
  // tool or a GPU operation waits for it here, under the loading card, and never mounts
  // if it fails; the gallery, utilities and docs paint without waiting.
  // Boot painted before the probe answered: a route other than the browse routes waits
  // for the answer here, under the loading card, and never mounts over a gate.
  if (probeAnswerPending && !ROUTES_BEFORE_PROBE.has(route.name)) {
    await probeAnswerPending;
    if (navigation !== navigationSeq) { fade?.commit(); return; }
  }
  // Checked whether or not this navigation waited above: one that started before the
  // answer and was paused elsewhere (the tool-open paint wait) finds the wait already gone.
  if (lateGate.stopped()) { fade?.commit(); lateGate.replace(); return; }
  if (!ROUTES[route.name].beforeWebGpu) {
    try { await webGpuChecked(); } catch (error) { fade?.commit(); stopForWebGpu(error); return; }
    // A newer navigation started while this one waited, and owns the view now. Not
    // mountedRouteSig: a view's own address update (lolly:url-state) moves that too,
    // and the outgoing view's cleanup above may have just written one.
    if (navigation !== navigationSeq) { fade?.commit(); return; }
  }
  if (urlOpening) {
    loading?.close();
    try {
      const supported = route.name === 'tool' || ['verify', 'pdf', 'prepare', 'convert'].includes(route.name);
      if (!supported) throw new Error('This view cannot open a file from a URL. Use Design, Verify or Unpack.');
      const file = await fetchUrlFileOpening(urlOpening.opening, view);
      if (navigation !== navigationSeq) return;
      await stageUrlFileOpening(urlOpening.opening, file, () => navigation === navigationSeq);
      if (navigation !== navigationSeq) return;
    } catch (error) {
      if (navigation !== navigationSeq) return;
      const message = (error as Error)?.name === 'AbortError' ? 'File opening cancelled.' : `${(error as Error).message} Download the file and choose it here instead.`;
      announce(message, { assertive: true });
      const notice = document.createElement('p'); notice.className = 'url-file-error'; notice.setAttribute('role', 'alert'); notice.textContent = message;
      view.before(notice);
      window.setTimeout(() => notice.remove(), 15_000);
    }
  }
  noteToolView(route.name === 'tool' && !isIframeMode() ? route.toolId : null);
  switch (route.name) {
    case 'tool': {
      if (!isIframeMode()) recordTool(route.toolId); // local usage metric (profile page); a framed tool is not a visit
      // Lazy-load the tool view (the largest) so it stays out of the cold-load
      // bundle every gallery/catalog visitor pays for before first paint. Same
      // dynamic-import pattern as the other views; idle-prefetched below so the
      // first tap into a tool still opens instantly.
      const { mountTool } = await navigationModule(import('./views/tool.ts'), navigation);
      await mountTool(view, host as unknown as Parameters<typeof mountTool>[1], route.toolId, route.params);
      break;
    }
    // Profile / Platform / Capabilities pull in their own (sometimes heavy, e.g.
    // fflate) deps; lazy-load them so they stay out of the cold-load bundle that
    // every gallery visitor pays for. Same dynamic-import pattern as /pro below.
    case 'profile': {
      const { mountProfile } = await navigationModule(import('./views/profile.ts'), navigation);
      await mountProfile(view, host as unknown as Parameters<typeof mountProfile>[1], route.params);
      break;
    }
    case 'dashboard': {
      const { mountDashboard } = await navigationModule(import('./views/dashboard.ts'), navigation);
      await mountDashboard(view, host, route.params);
      break;
    }
    // /verify - on-device Content Credentials check (aliases /valid, /v). Same
    // engine verifier the CLI `validate` command uses; the view module is named
    // for what it checks (validity), lazy-loaded like the other dashboards.
    case 'verify': {
      const { mountValid } = await navigationModule(import('./views/valid.ts'), navigation);
      await mountValid(view, host, route.params);
      break;
    }
    // /convert - on-device file converter (fonts, SVG⇄SVGZ, raster⇄raster), a
    // verify-like drop→pick→download surface. Lazy-loaded like the other dashboards.
    case 'convert': {
      const { mountConvert } = await navigationModule(import('./views/convert.ts'), navigation);
      await mountConvert(view, host, route.params);
      break;
    }
    // /data - on-device spreadsheet viewer/editor (xlsx/csv/tsv/json → virtualized
    // grid → edit → download-as). Lazy-loaded like the other dashboards.
    case 'compare': {
      const { mountCompare } = await navigationModule(import('./views/compare.ts'), navigation);
      mountCompare(view, host, route.params);
      break;
    }
    // #/music - the music generator: Lolly Sings as a track editor (views/music-studio.ts).
    case 'music': {
      const { mountMusicStudio } = await navigationModule(import('./views/music-studio.ts'), navigation);
      mountMusicStudio(view, host, route.params);
      break;
    }
    case 'prepare': {
      const { mountPrepare } = await navigationModule(import('./views/prepare.ts'), navigation);
      mountPrepare(view, host);
      break;
    }
    // /rebrand - renovate an old deck for the design system and open it in Design
    // (plan 274). Lazy like the other utility views.
    case 'rebrand': {
      const { mountRebrand } = await navigationModule(import('./views/rebrand.ts'), navigation);
      await mountRebrand(view, host, route.params ?? '', () => { mountedRouteSig = routeSignature(parseRoute()); });
      break;
    }
    case 'data': {
      const { mountDataView } = await navigationModule(import('./views/data.ts'), navigation);
      await mountDataView(view, host, route.params);
      break;
    }
    // --- Multi-edit: 2–8 saved sessions edited side by side (grid of live
    // canvases + one combined sidebar). Reached from the Projects bulk bar. ---
    case 'multi': {
      const { mountMultiEdit } = await navigationModule(import('./views/multi-edit.ts'), navigation);
      await mountMultiEdit(view, host as unknown as Parameters<typeof mountMultiEdit>[1], route.params ?? '');
      break;
    }
    // --- /pro batch mode: isolated, lazy-loaded feature. Safe to remove by
    // deleting src/pro/ and this case + the parseRoute branch below. ---
    case 'pro': {
      const { mountPro } = await navigationModule(import('./pro/index.ts'), navigation);
      // The folder overlay is pro-free; inject it (like onBatchRendered) so /pro
      // keeps its "imports only engine/host/siblings" isolation intact.
      const { openFolderOverlay } = await navigationModule(import('./folder-overlay.ts'), navigation);
      const q = new URLSearchParams(route.params || '');
      const sessionSlot = q.get('session');
      // "Bulk from rows" from a tool view: #/batch?tool=<id> starts the batch on that
      // template instead of the empty template search (views/tool.ts). A plain tool id,
      // so URLSearchParams decoding is all it needs.
      const seedToolId = q.get('tool') || '';
      // Projects "Edit as sheet": #/pro?s=slot,slot… seeds one grid row per
      // selected session (mirrors #/multi?s=…). Read the refs from the RAW query,
      // NOT via URLSearchParams: a ref is `__batch__:<label>` and a label may hold
      // ',' or '%', which encodeURIComponent wrote as %2C/%25. URLSearchParams.get
      // would decode ONCE - turning an encoded %2C back into a delimiter comma, and
      // leaving a bare '%' that a second decode chokes on. So split the encoded
      // value on the literal commas that only ever separate refs, then decode each
      // piece exactly once (guarded, so a hand-typed malformed ?s= can't throw the
      // whole mount).
      const rawS = (route.params || '').split('&').find(p => p.startsWith('s='))?.slice(2) ?? '';
      const safeDecode = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };
      const seedRefs = rawS ? rawS.split(',').map(safeDecode).filter(Boolean) : [];
      // Inject a metrics hook rather than letting /pro import metrics.js - keeps
      // the folder's "imports only engine/host/siblings" isolation intact.
      const onBatchRendered = (files: Array<{ name: unknown }>) => {
        recordBatch(files.length);
        bumpMetric('filesRendered', files.length);
        for (const f of files) recordFormat(String(f.name).split('.').pop());
        noteBatchExport(files.map(f => f.name));
      };
      // Save-a-batch-to-a-project (Andy, 2026-08-26): the Projects Batch button /
      // "Edit as sheet" carry `?from=<folderId>` as the batch's origin. folders.ts is
      // a shell-side sibling /pro must not import, so the shell injects a tiny folder
      // API (mirrors openFolderOverlay); a memoised store keeps it off the mount path.
      const originFolderId = q.get('from') || null;
      let folderStore: ReturnType<Awaited<typeof import('./folders.ts')>['createFolderStore']> | null = null;
      const withStore = async () => {
        if (!folderStore) {
          const { createFolderStore } = await import('./folders.ts');
          folderStore = createFolderStore(host as unknown as Parameters<typeof createFolderStore>[0]);
        }
        return folderStore;
      };
      const folderApi = {
        async list() {
          const s = await withStore();
          const folders = await s.list();
          const byId = new Map(folders.map(f => [f.id, f]));
          const depthOf = (f: { parentId?: string | null }): number => {
            let d = 0; let p = f.parentId ?? null;
            while (p && d < 32) { d++; p = byId.get(p)?.parentId ?? null; }
            return d;
          };
          // Path-ordered so a child follows its parent (a flat alpha sort scatters the tree).
          const pathOf = (f: { id: string; name: string; parentId?: string | null }): string => {
            const parts: string[] = []; let cur: typeof f | undefined = f;
            while (cur) { parts.unshift(cur.name.toLowerCase()); cur = cur.parentId ? byId.get(cur.parentId) : undefined; }
            return parts.join('/');
          };
          return [...folders]
            .sort((a, b) => pathOf(a).localeCompare(pathOf(b)))
            .map(f => ({ id: f.id, name: f.name, depth: depthOf(f) }));
        },
        async create(name: string, parentId: string | null) {
          const f = await (await withStore()).create(name, parentId);
          return { id: f.id, name: f.name };
        },
        async file(slot: string, folderId: string | null) {
          await (await withStore()).moveItem(slot, folderId, 'session');
        },
      };
      await mountPro(view, host as unknown as Parameters<typeof mountPro>[1], { sessionSlot, seedToolId, seedRefs, onBatchRendered, openFolderOverlay, originFolderId, folderApi } as unknown as Parameters<typeof mountPro>[2]);
      break;
    }
    // --- Projects: a gallery-style view of folders of saved sessions. Shares the
    // pro-free folder store + folder-export (gated import); safe to keep even if /pro
    // is removed. ---
    // Reached only in an embed (iframe mode): everywhere else History is a window over
    // the mounted view, opened near the top of navigate().
    case 'history': {
      const { mountHistory } = await navigationModule(import('./views/history.ts'), navigation);
      await mountHistory(view, host, route.params, () => { mountedRouteSig = routeSignature(parseRoute()); });
      break;
    }
    case 'learning': {
      const { mountLearning } = await navigationModule(import('./views/learning.ts'), navigation);
      await mountLearning(view, host as unknown as Parameters<typeof mountLearning>[1], route.params);
      mountedRouteSig = routeSignature(parseRoute());
      break;
    }
    case 'projects': {
      const { mountProjects } = await navigationModule(import('./views/projects.ts'), navigation);
      const onBatchRendered = (files: Array<{ name: unknown }>) => {
        recordBatch(files.length);
        bumpMetric('filesRendered', files.length);
        for (const f of files) recordFormat(String(f.name).split('.').pop());
        noteBatchExport(files.map(f => f.name));
      };
      await mountProjects(view, host, route.folderId, { onBatchRendered, params: route.params });
      break;
    }
    // --- Assets (#/a): a gallery-style view of every asset (catalog + user), plus swatches
    // and downloadable fonts. Lazy-loaded like the other non-gallery views. ---
    case 'catalog': {
      const { mountCatalog } = await navigationModule(import('./views/assets.ts'), navigation);
      await mountCatalog(view, host, route.params);
      break;
    }
    // --- /start: Design System Setup (set, save, import or export your brand
    // primitives - step tabs, ?tab=<key> deep-links one). Lazy-loaded - it
    // statically pulls the engine's derive/token modules, which the gallery
    // cold-load must not pay for. ---
    case 'start': {
      const { mountStart } = await navigationModule(import('./views/start.ts'), navigation);
      await mountStart(view, host as unknown as Parameters<typeof mountStart>[1], route.params ?? '');
      break;
    }
    case 'lab': {
      // Colour Lab (#/lab) - a scrolling single-colour report. Lazy: it pulls the
      // gamut solid and the slice charts, which no other view on a cold path needs.
      const { mountColorLab } = await navigationModule(import('./views/color-lab.ts'), navigation);
      await mountColorLab(view, host as unknown as Parameters<typeof mountColorLab>[1], route.params ?? '');
      break;
    }
    case 'pdf': {
      // Unpack (#/pdf). Lazy: it pulls the PDF interpreter and pdf-lib,
      // which nothing on the landing path needs.
      const { mountPdfExtract } = await navigationModule(import('./views/pdf-extract.ts'), navigation);
      await mountPdfExtract(view, host as unknown as Parameters<typeof mountPdfExtract>[1], route.params);
      break;
    }
    case 'extract': {
      // Read and extract (#/extract). Lazy: it pulls the PDF, PowerPoint and
      // Photoshop readers, which nothing on the landing path needs.
      const { mountReadExtract } = await navigationModule(import('./views/read-extract.ts'), navigation);
      await mountReadExtract(view, host, route.params);
      break;
    }
    case 'script': {
      // Script audio (#/script) - the writing surface over host.speech. Lazy:
      // nothing on the landing path needs the speech plumbing.
      const { mountScriptStudio } = await navigationModule(import('./views/script-studio.ts'), navigation);
      await mountScriptStudio(view, host as unknown as Parameters<typeof mountScriptStudio>[1], route.params);
      break;
    }
    case 'ask': {
      // Ask Lolly (#/ask) - in-app help over the docs + spotlight providers. Lazy:
      // it pulls the ask pipeline (retrieval, md extraction) that no other route needs.
      const { mountAsk } = await navigationModule(import('./views/ask.ts'), navigation);
      await mountAsk(view, host as unknown as Parameters<typeof mountAsk>[1], route.params ?? '');
      break;
    }
    case 'docs': {
      // In-app docs reader (#/docs/<slug>) - fetches the built /info page and rehosts its
      // `.docs-content` fragment into #view. Lazy: it pulls no heavy deps, but stays off
      // the cold-load bundle like every other non-gallery view.
      const { mountDocs } = await navigationModule(import('./views/docs.ts'), navigation);
      await mountDocs(view, host as unknown as Parameters<typeof mountDocs>[1], route.slug, route.lang, route.params ?? '');
      break;
    }
    // --- The private-collab ceremony links (plan 100 section 6.1, section 11.25). One lazy chunk
    // for both, shared with the Share dialog's "Start a collab" opener: WebRTC, the QR
    // encoder and the ceremony dialog have no business on any other route. ---
    case 'join': {
      const { mountJoinRoute } = await navigationModule(import('./collab/join-route.ts'), navigation);
      await mountJoinRoute(view, host as unknown as Parameters<typeof mountJoinRoute>[1], ceremonyParams(window, '#/join', route.params ?? ''));
      break;
    }
    case 'join-reply': {
      // No host: this tab hands a payload to the tab that owns the ceremony and gets
      // out of the way - it opens no connection and reads no profile of its own.
      const { mountJoinReplyRoute } = await navigationModule(import('./collab/join-route.ts'), navigation);
      await mountJoinReplyRoute(view, ceremonyParams(window, '#/join-reply', route.params ?? ''));
      break;
    }
    case 'team': {
      // A team session link. Everything about it is control-plane awareness, so the
      // route only delegates; the module loads when someone follows such a link.
      const { mountTeamLink } = await navigationModule(import('./org/team-link.ts'), navigation);
      await mountTeamLink(view, route.slug);
      break;
    }
    case 'open': {
      // Lazy: the route only fetches and hands over; the intake is the drop router's.
      const { mountOpenRoute } = await navigationModule(import('./lib/open-route.ts'), navigation);
      await mountOpenRoute(view, host, route.params);
      break;
    }
    case 'components': {
      // The browsable component library (#/components). Lazy - it's a dev/design
      // surface, off every hot path. Its back pill is the shared one - it names
      // and returns to the view you came from, or the gallery on a cold deep link.
      const { mountComponents } = await navigationModule(import('./views/components.ts'), navigation);
      await mountComponents(view, host as unknown as Parameters<typeof mountComponents>[1], route.params);
      break;
    }
    case 'document-model': {
      // The document model specification, read in-app (plan 276 section 1D). Lazy for
      // the same reason as the library above: it is a reading surface nobody passes
      // through on the way to a tool.
      const { mountDocumentModel } = await navigationModule(import('./views/document-model.ts'), navigation);
      await mountDocumentModel(view, host, route.slug, route.params ?? '');
      break;
    }
    case 'utilities': {
      // The gallery in only-utilities mode: same view, same wiring, filtered to
      // the on-device utility tools (compress-pdf, strip-data, countdown-timer…).
      // The 'Offline Utilities' flag governs the WHOLE view now - off means no
      // tab and no route (a deep link lands on the main gallery).
      if (!flagEnabledSync(UTILITIES_FLAG_ID)) { window.location.replace('#'); return; }
      const { mountGallery } = await navigationModule(import('./views/gallery.ts'), navigation);
      await mountGallery(view, host as unknown as Parameters<typeof mountGallery>[1], { only: 'utility', params: route.params });
      break;
    }
    case 'gallery': {
      const { mountGallery } = await navigationModule(import('./views/gallery.ts'), navigation);
      await mountGallery(view, host as unknown as Parameters<typeof mountGallery>[1], { params: route.params });
      break;
    }
    default: {
      const { mountGallery } = await navigationModule(import('./views/gallery.ts'), navigation);
      await mountGallery(view, host as unknown as Parameters<typeof mountGallery>[1]);
    }
  }
  } catch (err) {
    if (err instanceof NavigationSuperseded || navigation !== navigationSeq) { fade?.commit(); if (lateGate.stopped()) lateGate.replace(); return; }
    // Fade the outgoing snapshot out either way, so it can't linger over the
    // reload card (or the fresh shell after a stale-chunk reload).
    fade?.commit();
    // The startup check failed while this view mounted: the card, not a Reload card,
    // and whatever the mount had installed before it threw is torn down too. A GPU
    // operation's own failure is not that, and takes the path below.
    if (webGpuFailed()) { replaceViewWithWebGpuCard(); return; }
    if (lateGate.stopped()) { lateGate.replace(); return; }
    console.error('View mount failed:', err);
    if (import.meta.env.PROD && looksLikeChunkError(err)) { recoverFromStaleShell(); return; }
    showReloadCard('This view didn’t finish loading. Reload to try again.');
    return;
  } finally {
    launch?.finish();
    document.removeEventListener('keydown', escapeBack, true);
    loading?.close();
    if (routeLoading === loading) routeLoading = null;
    if (navigation === navigationSeq) view.removeAttribute(ROUTE_MOUNTING_ATTR);
  }

  // A superseded mount that settles after a sign-in gate arrived is torn down as well.
  if (navigation !== navigationSeq) { fade?.commit(); if (lateGate.stopped()) lateGate.replace(); return; }

  // The startup check failed while this view was still mounting. stopForWebGpu ran
  // before the mount had painted or installed its cleanup, so the mount has just
  // painted over the card: stop it and put the card back.
  if (webGpuFailed()) { fade?.commit(); replaceViewWithWebGpuCard(); return; }
  // A sign-in gate arrived while this view was still mounting: the same, for the gate.
  if (lateGate.stopped()) { fade?.commit(); lateGate.replace(); return; }

  // The mount settled: its document.title is set and any URL canonicalisation
  // (the tool view's /t/<id> rewrite) is done - snapshot it as the candidate
  // "previous view" for the next navigation's back pill.
  noteMountedView(route.name);
  viewReady(dropView);
  // The view that was left lets go of its page-wide listeners: now, and once more after
  // its fade has taken it off the page.
  releaseGone();
  setTimeout(releaseGone, 1500);

  // Reconcile the persistent jelly tab pill (view-toggle.ts): listing views
  // show it (the pill slides to the active tab), everything else hides it.
  syncJellyNavToggle(navKeyForRoute(route.name));

  // After the view swaps, tell assistive tech and move focus into the new view
  // so keyboard/SR users aren't stranded on the now-removed element. (Within a
  // view, state changes use replaceState - no navigate - so focus isn't stolen.)
  // BUT if the view's own mount already placed focus on something meaningful
  // (e.g. /pro focuses its template search, which lives in a body-mounted
  // popover), don't yank it back to the container.
  // Land a newly-entered view at the top. A route-NAME change swaps the whole
  // view via innerHTML, so inheriting the previous page's scroll offset would
  // drop you mid-content (e.g. a scrolled gallery → capabilities). Skip the
  // tool→gallery "return" so that path keeps its current feel, and skip same-name
  // updates (those go through replaceState, not navigate, so they never reach here).
  // A view that scrolled to a deep link's section (?h=, from search, Ask or a docs link)
  // says so with data-deep-scrolled, and that scroll stands; resetting here sent every cold
  // section link in the docs reader back to the top. A ?h= naming no section on the page
  // sets nothing, so the new page still opens at its top.
  const deepLinked = view.hasAttribute('data-deep-scrolled');
  view.removeAttribute('data-deep-scrolled');
  if ((route.name !== prevRouteName || newDocsPage) && !returning && !deepLinked) {
    window.scrollTo(0, 0);
    view.scrollTop = 0;
  }

  // The iPhone's web view can be left resting out of place after a navigation,
  // with nothing in the page to show for the fault; the native side checks.
  settlePageScroll(route.name);

  // A view put back by a Back: give it the scroll position the snapshot showed, and let
  // its pictures in view load before the snapshot goes, so nothing is drawn twice.
  if (reclaimed) {
    await viewSettled(view, reclaimed.place);
    if (navigation !== navigationSeq) { fade?.commit(); return; }
  }

  // The incoming view is mounted and scrolled to top - fade the outgoing snapshot
  // out over it. A no-op when there was no fade (same-view refresh, reduced motion).
  fade?.commit();

  // Say "loaded" when the view takes input. A tool view that opens a saved document keeps
  // its modal "Opening…" card up until the runtime settles (lib/view-input.ts), so the
  // announcement and the focus move wait for that card. Announced before the card went,
  // a person or a script typed into a page the card still blocked, and the keystrokes
  // were lost. Not awaited, so a caller that awaits navigate() is not held behind the card.
  const usable = takeViewInput(view);
  if (!usable) arriveAt(route, view);
  else void usable.then((ready) => { if (ready && navigation === navigationSeq) arriveAt(route, view); });
}

/** Tell assistive tech the view has changed and move focus into the view. */
function arriveAt(route: Route, view: HTMLElement): void {
  announceRoute(route);
  const af = document.activeElement;
  // A framed tool (`?iframe`) never takes focus on its own: the page around it owns the
  // keyboard, and a deck presenting it would lose its arrow keys to the demo on load.
  if (!isIframeMode() && (!af || af === document.body || af === view)) {
    view.setAttribute('tabindex', '-1');
    view.focus({ preventScroll: true });
  }
}

// Route-scoped font preload for the mono-heavy dashboards (see navigate). Added
// once; the browser dedupes against the @font-face request that follows.
// index.html preloads this same face for everyone now, so on a SUSE build this is
// a no-op duplicate - it is still needed on any OTHER brand, where
// brandChrome() strips the static /fonts/SUSE preloads from index.html but SUSE
// Mono remains the shell-served platform mono.
function ensureMonoPreload(): void {
  if (document.getElementById('preload-suse-mono')) return;
  const l = document.createElement('link');
  l.id = 'preload-suse-mono';
  l.rel = 'preload';
  l.as = 'font';
  l.type = 'font/woff2';
  l.crossOrigin = 'anonymous';
  // Shell-served (fonts.css) - profile-independent. Spell the URL the way the
  // stylesheet THIS build ships spells it, or the preload matches nothing and
  // just fetches the 34.5 KB face a second time: vite runs public-file css urls
  // through encodeURI, so the built fonts.css asks for `%5Bwght%5D`, while the
  // dev server serves the literal brackets untouched. Same trap as the static
  // preloads in index.html - see fontPreloadUrls() in vite.config.js.
  const href = '/fonts/SUSEMono[wght].woff2';
  l.href = import.meta.env.PROD ? encodeURI(href) : href;
  document.head.appendChild(l);
}

// Update a dashboard's "N tools" stat in place after a cold fast-path paint, once
// the synced catalog carries a (newer) count. Patching beats re-navigating, which
// would replay the whole entrance cascade just to change a number. The view marks
// the stat with [data-tool-count] and hides it while the count is unknown.
function patchDashboardToolCount(): void {
  const n = window.__toolIndex?.tools?.length;
  if (n == null) return;
  document.querySelectorAll<HTMLElement>('[data-tool-count]').forEach((el) => {
    const strong = el.querySelector('strong');
    if (strong) strong.textContent = String(n);
    el.hidden = false;
  });
}

// Publish the visual viewport's offset (how far the zoomed/panned visible area
// sits from the layout viewport) as CSS vars. position:fixed pins to the LAYOUT
// viewport, so without this the mobile controls sheet drifts off-screen while
// the page is pinch-zoomed; the mobile sheet rules add --vv-top/--vv-left back.
// The other case that moves the visible area without moving the layout viewport
// is the soft keyboard, which --vv-bottom lifts bottom-pinned chrome clear of.
// Fixed-cost, polite (rAF-throttled), and a no-op when neither applies (0).
// The branch itself lives in lib/viewport-insets.ts, where it is testable.
function trackVisualViewport(): void {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  let raf = 0;
  // Last values written, to skip redundant setProperty calls. The common case - 
  // ordinary momentum scroll at scale 1, where the mobile URL bar fires
  // visualViewport scroll/resize - recomputes the same `0px` every frame;
  // re-writing inherited root custom props each time invalidates style document-
  // wide and shows up as micro-stutter on long pages. Memoising makes it a no-op.
  let lastTop: number | undefined, lastLeft: number | undefined, lastRight: number | undefined, lastBottom: number | undefined;
  const apply = () => {
    raf = 0;
    const { top, left, right, bottom } = computeViewportInsets({
      scale: vv.scale,
      innerHeight: window.innerHeight,
      clientWidth: root.clientWidth,
      clientHeight: root.clientHeight,
      vvWidth: vv.width,
      vvHeight: vv.height,
      offsetTop: vv.offsetTop,
      offsetLeft: vv.offsetLeft,
    });
    if (top === lastTop && left === lastLeft && right === lastRight && bottom === lastBottom) return;
    lastTop = top; lastLeft = left; lastRight = right; lastBottom = bottom;
    root.style.setProperty('--vv-top', `${top}px`);
    root.style.setProperty('--vv-left', `${left}px`);
    root.style.setProperty('--vv-right', `${right}px`);
    root.style.setProperty('--vv-bottom', `${bottom}px`);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
  vv.addEventListener('resize', schedule);
  vv.addEventListener('scroll', schedule);
  apply();
}

/**
 * Mobile-app platform fit (plans/132, device-verified fixes 2026-08-22).
 * Tauri MOBILE webviews only - the browser PWA and the desktop shells are
 * untouched. Two corrections, each earned on a real phone, both iOS:
 *
 * 1) env(safe-area-inset-*) fallback: the iOS 27 beta's WKWebView resolves the
 *    envs to 0 while drawing full-bleed, which put the back pill on top of the
 *    status clock. Probe env() through a live element; when it reads 0 on a
 *    notched iPhone, feed tokens.css's --safe-*-fb from the screen class
 *    (erring a few px generous - chrome sits a hair lower, never under glass).
 * 2) OS text size: iOS Dynamic Type does not reach web content, so probe the
 *    `-apple-system-body` font continuously and feed its full ratio (smaller
 *    and larger settings) into the existing --a11y-fs type/icon/control tokens.
 *    The in-app Large text preference composes with that live OS value.
 *
 * Whole-UI pinch-zoom is locked across the app chrome by installPreventUiZoom
 * (lib/prevent-ui-zoom.ts) and the iOS WKWebView scrollView scale bounds, while
 * content stages (the tool stage, Design free-canvas, Assets zoom viewer,
 * croppers, 3D Studio and the docs lightbox) own pinch-zoom on their elements.
 * Large text (--a11y-fs and iOS Dynamic Type above) scales the UI type cleanly.
 */
function initMobilePlatformFit(): void {
  if (!('__TAURI_INTERNALS__' in window)) return;
  // iPad can have a fine primary pointer when a trackpad is attached, so this
  // reads the device, not the pointer.
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios) return;
  const root = document.documentElement;

  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;'
    + 'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);'
    + 'font:-apple-system-body';
  probe.textContent = 'x';
  root.appendChild(probe);
  const cs = getComputedStyle(probe);
  const envTop = parseFloat(cs.paddingTop) || 0;
  probe.remove();

  // The fallback classes are IPHONE-ONLY. An iPad has no notch: fullscreen
  // reports its real inset via env(), and a windowed app (Stage Manager)
  // truthfully has NO top inset - but its long edge (1366pt on the 13") falls
  // in the Dynamic-Island bucket below, which shoved the whole top chrome 62px
  // down over view controls like the catalog filters (Andy, 2026-08-23). So
  // when env() says 0 on an iPad, believe it.
  const iphone = /iP(hone|od)/.test(navigator.userAgent);
  if (envTop === 0 && iphone) {
    // Logical long-edge → top inset class: Dynamic Island (~59-62pt), notch
    // (~47-50pt), home-button classics (20pt status bar). Bottom: the home
    // indicator (34pt) on everything without a home button.
    const long = Math.max(screen.height, screen.width);
    const top = long >= 874 ? 62 : long >= 812 ? 50 : 20;
    const bottom = long >= 812 ? 34 : 0;
    root.style.setProperty('--safe-top-fb', `${top}px`);
    root.style.setProperty('--safe-bottom-fb', `${bottom}px`);
  } else if (envTop === 0) {
    // Windowed iPad (Stage Manager / Split View report no inset): the window's
    // traffic-light cluster and grab region overlay the top ~28pt of content,
    // and the scroll-edge blur forms in the same band - tool chrome (the Home
    // pill, sidebar header buttons) sat under them at 0. A modest constant
    // clears that band without the 62px iPhone-class shove that buried view
    // controls like the catalog filters (both found on-device 2026-08-23).
    // Fullscreen iPad never reaches this branch: env() reports its real status bar.
    root.style.setProperty('--safe-top-fb', '28px');
  }

  mountIOSTextScale(root);
}

/** Run `fn` once the critical load has finished. A client-side re-entry (or a
 *  late boot) is already 'complete', so run it straight away. */
function onWindowLoad(fn: () => void): void {
  if (document.readyState === 'complete') fn();
  else window.addEventListener('load', fn, { once: true });
}

/** …and then on the next idle slot: the components/featured-row.ts pattern, for
 *  work that is pure warming (correctness-neutral, no user waiting on it) and so
 *  must never compete with first paint for bandwidth or main thread. */
function afterLoadIdle(fn: () => void): void {
  onWindowLoad(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(fn);
    else setTimeout(fn, 200);
  });
}

/** …for maintenance that downloads or deletes in bulk: first the first-run welcome
 *  closes (lib/welcome-gate.ts), then load + idle, and the gate is checked once more
 *  as the work starts, in case a welcome opened while the idle slot was pending. */
function afterWelcomeIdle(fn: () => void): void {
  void welcomeSettled().then(() => afterLoadIdle(() => { void welcomeSettled().then(fn); }));
}

/** Desktop: creative apps switched on in Settings get the brand's changes (lib/creative-apps.ts). */
function keepAppsCurrent(host: Awaited<ReturnType<typeof createBridge>>): void {
  if (!isTauriShell() || isTauriMobileShell() || !localStorage.getItem('lolly-creative-apps')) return;
  afterWelcomeIdle(() => void Promise.all([import('./lib/creative-apps.ts'), import('./lib/nearby-boot.ts')]).then(([apps, native]) => {
    const invoke = native.tauriInvoke();
    if (invoke) apps.keepCreativeApps(host, invoke);
  }));
}

function catalogHostOf(host: Awaited<ReturnType<typeof createBridge>>) {
  return host as unknown as Parameters<typeof syncCatalog>[0] & Parameters<typeof showGalleryWelcome>[0];
}

/** Start the catalog once the shell's instance choice is settled. `signInRequired`
 *  is the control-plane gate, asked only by an instance that refused its catalog
 *  before (catalog/sync.ts), so a signed-out visitor sends no catalog requests. */
function startBootCatalog(host: Awaited<ReturnType<typeof createBridge>>, coldGallery: boolean, signInRequired: () => Promise<boolean>, preparedAssets?: ReturnType<typeof prepareAssetCatalogFetch>): Promise<void> {
  // A sync can replace the catalog's own design system while the app is open.
  window.addEventListener(CATALOG_DESIGN_SYSTEM_EVENT, () => {
    void import('./lib/design-system/catalog-moved.ts').then(m => m.followCatalogDesignSystem(host, () => parseRoute().name))
      .catch((e: unknown) => host.log('warn', 'The new design system was not applied', { error: String(e) }));
  });
  const welcomeRoute = parseRoute().name;
  const catalogHost = catalogHostOf(host);
  const welcomeFirst = coldGallery && welcomeRoute === 'gallery'
    ? () => showGalleryWelcome(catalogHost, () => parseRoute().name === 'gallery' && !webGpuStop && !lateGate.stopped()).catch(console.error) : undefined;
  return syncCatalog(catalogHost, welcomeFirst, welcomeSettled, signInRequired, preparedAssets)
    .then(async () => { try { await mergeInstalledToolsIntoIndex(); } catch { /* no installed tools / no index yet */ } });
}

/** The route a hover/press is aimed at: the first path segment of the nearest
 *  link's hash (an `<a href>` or a jelly-button's `data-href`), else a
 *  `[data-route]` control's own value. Null when the target is neither. */
function intentRoute(el: Element): string | null {
  const link = el.closest<HTMLElement>('a[href], [data-href]');
  const href = link?.getAttribute('href') ?? link?.getAttribute('data-href') ?? '';
  const hash = href.slice(href.indexOf('#') + 1);
  const seg = href.includes('#') ? hash.split('?')[0]?.split('/').filter(Boolean)[0] : undefined;
  return seg ?? el.closest<HTMLElement>('[data-route]')?.dataset.route ?? null;
}

async function prepareBootArrival(): Promise<(() => Promise<void>) | undefined> {
  const launchLink = new URLSearchParams(location.search).get('deep-link');
  const destination = launchLink ? deepLinkToHash(launchLink)
    : isTauriMobileShell() ? await import('./lib/mobile-arrival.ts').then(m => m.mobileArrival(window)).catch(() => null) : null;
  if (destination && arrivalIntent(destination)) history.replaceState(history.state, '', '/' + destination);
  return protectTeamReturn(window);
}

function startBootRenderTabGuard(): () => boolean {
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  let interrupted = false;
  guardRenderTab(window, navigation?.type === 'reload' || ('wasDiscarded' in document && document.wasDiscarded === true),
    () => { interrupted = true; });
  return () => interrupted;
}

function wireRouteButtons(): void {
  document.querySelectorAll<HTMLElement>('[data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = btn.dataset.route;
      window.location.hash = r === 'gallery' ? '' : `#/${r}`;
    });
  });
}

async function boot(): Promise<void> {
  // Capture export intent before mounting can rewrite the address.
  const bootRoute = parseRoute();
  const scriptedExport = new URLSearchParams('params' in bootRoute ? bootRoute.params ?? '' : '').has('export');
  const renderInterrupted = startBootRenderTabGuard();
  const restoreTeam = await prepareBootArrival();
  // The gallery's code is a graph of about 58 chunks that the first navigate() used to
  // request only after every await below (713 ms of a 2,063 ms cold phone boot, plan
  // 371). Start it now for a route that shows the gallery; navigate()'s own import
  // reuses this one. Not awaited, and still a lazy chunk: nothing joins the boot chunk.
  if (bootRoute.name === 'gallery' || bootRoute.name === 'utilities') void import('./views/gallery.ts').catch(() => {});
  watchCardActivation();
  mountViewAsBanner(document, () => stopViewAs(instanceFetch));
  installToolByteVerification();
  // The tool view reads a tool's files without getTool(), so the element guard is set here too.
  installVerifiedToolElements();
  installVerifiedPreviews();
  // The view this tab leaves the app from, for the static docs' way back (lib/back-nav.ts).
  rememberViewOnLeave();
  // "Skip to content" (index.html) is a #view fragment link, and in this app the hash is
  // the route: followed as a link it opened Home. It moves focus instead, to the content
  // a view marks with data-skip-target (the docs article), else to the view itself.
  document.addEventListener('click', (e) => {
    const link = (e.target as Element | null)?.closest?.('a.skip-link');
    if (!link) return;
    e.preventDefault();
    const view = document.getElementById('view');
    const target = view?.querySelector<HTMLElement>('[data-skip-target]') ?? view;
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus();
  });
  // WebGPU is a hard requirement (plan 295), checked alongside boot rather than before
  // it: a cold software adapter can take seconds, and the gallery must not wait for one
  // to paint. navigate() holds every route that can run a tool until the check passes;
  // a failure replaces the view with the unsupported-environment card wherever the
  // person is (stopForWebGpu).
  // While it runs, the gallery's looping motion holds still (lib/startup-motion.ts): on
  // software graphics its per-frame repaints could delay the device past its budget.
  document.documentElement.setAttribute(STARTUP_PENDING_ATTRIBUTE, '');
  void startWebGpuCheck()
    .then(() => { document.documentElement.dataset.webgpu = 'ready'; }, stopForWebGpu)
    .finally(() => { document.documentElement.removeAttribute(STARTUP_PENDING_ATTRIBUTE); });
  // Prime the in-memory tool index synchronously from the compact slim cache in
  // localStorage (migrating and deleting any legacy full 'sbt-tool-index' entry),
  // then hydrate the full ~692 KB index asynchronously from IndexedDB in parallel
  // with bridge startup so the main thread never blocks on a giant localStorage
  // read. syncCatalog overwrites window.__toolIndex with fresh data when it lands.
  if (!window.__toolIndex) {
    const primed = primeToolIndexSync();
    if (primed.full) {
      localizeToolIndex(primed.full);
      window.__toolIndex = primed.full;
    } else if (primed.slim && !window.__toolIndexSlim) {
      window.__toolIndexSlim = primed.slim;
    }
  }
  const idbToolIndexReady = !window.__toolIndex ? primeFullToolIndexFromCache() : null;

  // No cached index (neither full nor slim) = a genuinely cold visit, and the ONE
  // case where the first gallery paint has nothing to draw until the network answers.
  // The slim index (plans/155 Task 3.8) is ~19 KB gz against the full index's 168,
  // already in flight from index.html's warm fetch, and the race below paints from
  // whichever answers first. Skipped whenever a cached slim/full index is present.
  const coldGallery = !window.__toolIndex && !window.__toolIndexSlim;
  const firstRoute = bootRoute.name;
  if ((firstRoute === 'gallery' || firstRoute === 'utilities') && !isWelcomeDismissed()) expectWelcomeDecision();
  let slimIndexReady = coldGallery && !isTauriShell() ? loadSlimToolIndex() : null;

  const hostReady = createBridge();
  // The optional deployment control plane's probe (src/org/) is a time-boxed fetch
  // (AUTH_PROBE_BUDGET_MS in org/probe.ts, retry included; an unanswered probe is not
  // cached as "no instance", only noted so the next boots use a shorter budget) that
  // no other boot step feeds - not i18n, not the catalog - so it
  // is started as early as it can correctly go and awaited at the gate far below
  // (plans/155 Task 3.4); awaiting it there used to serialise the probe after every
  // other boot step instead of alongside them. The gate semantics are unchanged: the
  // resolved value is what decides whether a `gated` deployment stops boot.
  //
  // "As early as it can CORRECTLY go" is the whole subtlety. The probe has exactly one
  // dependency, and it is not visible in its signature: every request it makes goes
  // through instancePath()/instanceFetch(), and both its negative cache and its cached
  // org-config are keyed by getInstanceBase() (org/index.ts). Fire it before the base
  // has loaded and a shell pointed at a remote deployment probes its OWN origin and
  // files the answer under the wrong key - a shell configured for an instance would
  // silently boot as if that instance had no control plane. So the probe hangs off
  // initInstanceBase(), which is memoised (catalog/sync.ts awaits the same promise, so
  // this costs one shared IndexedDB read, not two) and never throws.
  //
  // A Tauri shell keeps the later position it had while a first-run instance sheet
  // could still write the base during boot (retired by plan 320 D2; see the slim
  // index note above). Web/PWA is where the overlap was worth having.
  let releaseOrgProbe!: () => void;
  const orgPromise = new Promise<void>(resolve => { releaseOrgProbe = resolve; }).then(async () => {
    await hostReady;
    return initOrgProbeFirst();
  });
  if (!isTauriShell()) void initInstanceBase().then(releaseOrgProbe, releaseOrgProbe);
  const signInRequired = (): Promise<boolean> => orgPromise.then(org => !!org?.gate);
  // The cold gallery needs brand metadata first; fetch while the bridge opens.
  // No storage sync starts until its design-system migration has finished.
  const earlyAssets = !isTauriShell() && coldGallery && firstRoute === 'gallery'
    ? prepareAssetCatalogFetch(signInRequired) : undefined;
  const host = await hostReady;
  // The font modules read a few host members. One cast serves both of the boot's calls.
  const fontsHost = host as unknown as RegisterFontsHost;
  // Web can sync while profile and chrome initialize. Tauri starts later (see above).
  const earlyCatalog = !isTauriShell() ? startBootCatalog(host, coldGallery, signInRequired, earlyAssets) : null;
  trackVisualViewport();
  initMobilePlatformFit();
  installPreventUiZoom();
  // A Design 3D scene box keeps its uploads as asset ids inside its scene query, and only
  // the 3D Studio manifest says which values in that query are ids (plan 265 milestone 3).
  // The two asset walkers are synchronous and have no manifest to hand, so the way to one
  // is registered here, once, for the whole session. Registered rather than loaded: this
  // is a function nobody calls until a walker or the editor door asks for it, and the tool
  // loader it reaches for pulls in the engine barrel, which must stay off the boot path
  // (shells/web/src/boot-path-guard.test.ts). Packing a project to a .lolly from Projects
  // is the case that needs it: no Design canvas has painted, so nothing else would have
  // had a reason to load the studio's manifest and the scene's upload would be left out.
  setSceneManifestLoader(() =>
    import('./bridge/tool-loader.ts')
      .then(({ getTool }) => getTool(SCENE_TOOL_ID))
      .then(tool => tool.manifest)
      .catch(error => { console.warn('3D scene manifest unavailable:', error); return null; }));
  // Native app menus (Tauri shells): the iPadOS menu bar / macOS menu drive
  // the tiny window.__lollyMenu surface this registers. The web build never
  // loads the module, and boot never waits on it.
  if ('__TAURI_INTERNALS__' in window) {
    void import('./lib/app-menu.ts').then(m =>
      m.initAppMenu(host as unknown as Parameters<typeof m.initAppMenu>[0]));
    // macOS unified title bar: the top band moves the window (plans/321 M1).
    // A no-op unless the shell stamped html[data-native-titlebar="mac"].
    if (document.documentElement.dataset.nativeTitlebar === 'mac') {
      void import('./lib/native-titlebar.ts').then(m => m.initNativeTitlebar());
    }
    // Native Apple Liquid Glass main view tabs (macOS 26+ and iOS 26+).
    // A no-op unless the shell stamped html[data-native-view-tabs="mac" | "ios"].
    if (document.documentElement.dataset.nativeViewTabs) {
      void import('./lib/native-view-tabs.ts').then(m => m.initNativeViewTabs());
    }
    // The desktop integration poll loop (lolly:// links, double-clicked .lolly
    // files, tray/search activations) is installed further down, after the first
    // navigate has resolved - see the drop-router block there.
    // Tauri shells never send a Referer: the app origin (http://tauri.localhost)
    // is worthless to any external host and trips anti-localhost hotlink rules -
    // SomaFM's icecast 403s media requests carrying it, which silently killed
    // radio on Android (device-verified 2026-08-24). The DOCUMENT policy is the
    // only lever that works there: Android WebView ignores the per-element
    // referrerPolicy attribute for media loads but honours this meta. Web/PWA
    // deploys keep their normal referer behaviour.
    const meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
  }

  if ('__lollyUpdater' in window && !('__LOLLY_CLI__' in window)) {
    void import('./lib/desktop-updates.ts').then(async m => {
      const owner = await m.startDesktopUpdates();
      const probe = (window as { __LOLLY_UPDATER_QUALIFICATION__?: { owner?: unknown; host?: unknown } }).__LOLLY_UPDATER_QUALIFICATION__;
      if (probe) { probe.owner = owner; probe.host = host; }
    }).catch(error => console.warn('Desktop updates unavailable', error));
  }

  // The global async-job progress toast (plans/124 WP-F). Mounted on document.body
  // OUTSIDE main#view, so it survives every router view teardown - a video/retouch
  // job keeps showing progress after the user leaves the catalog. Idempotent; owns
  // nothing until startJob() is first called.
  //
  // After the critical load, not during it (plans/155 WP-3): a job is always
  // downstream of a user gesture that is many seconds away, and mountJobToast's own
  // last line is `render(jobsSnapshot())` - so a job somehow started first is picked
  // up by the mount rather than missed by it.
  onWindowLoad(() => { void welcomeSettled().then(() => import('./views/render-tray.ts')).then(m => { m.mountJobSurfaces(); void import('./lib/session-render.ts').then(s => s.mountSavedRenders(host)); }); });

  // Gliding focus reticle & W3C Gamepad spatial driver (lib/gamepad-focus.ts).
  // Deferred off the boot bundle until the first navigation key or controller connection.
  // Also polls navigator.getGamepads() once every 1.2s while idle so Bluetooth HID
  // controllers (such as Switch Pro / 8BitDo on macOS Chrome) that populate a gamepad
  // slot without firing a fresh window gamepadconnected event are picked up at once.
  if (!isIframeMode()) {
    let focusDriverLoaded = false;
    let bootPollTimer = 0;
    const stopBootWatchers = (): void => {
      window.removeEventListener('gamepadconnected', loadFocusDriver);
      window.removeEventListener('keydown', onFirstNavKey, true);
      if (bootPollTimer) {
        window.clearInterval(bootPollTimer);
        bootPollTimer = 0;
      }
    };
    const loadFocusDriver = (): void => {
      if (focusDriverLoaded) return;
      focusDriverLoaded = true;
      stopBootWatchers();
      void import('./lib/gamepad-focus.ts').then(m => m.initGamepadFocus());
    };
    const checkConnectedGamepad = (): void => {
      if (focusDriverLoaded || document.hidden) return;
      try { if (navigator.getGamepads?.()?.some(p => p?.connected)) loadFocusDriver(); } catch { /* blocked */ }
    };
    const checkWebHid = (): void => {
      if (focusDriverLoaded) return;
      void (navigator as Navigator & { hid?: { getDevices?(): Promise<unknown[]> } }).hid?.getDevices?.()
        .then(d => { if (d?.length) loadFocusDriver(); }).catch(() => {});
    };
    const onFirstNavKey = (e: KeyboardEvent): void => {
      if (e.key === 'Tab' || e.key.startsWith('Arrow')) loadFocusDriver();
    };
    const onExternalHid = (f: unknown): void => {
      loadFocusDriver(); void import('./lib/webhid-gamepad.ts').then(m => m.pushExternalHidGamepadFrame(f));
    };
    (window as Window & { __lollyPushHidGamepad?: (f: unknown) => void }).__lollyPushHidGamepad = onExternalHid;
    import.meta.hot?.on('lolly:hid-gamepad', onExternalHid);
    window.addEventListener('gamepadconnected', loadFocusDriver);
    window.addEventListener('keydown', onFirstNavKey, true);
    checkConnectedGamepad(); checkWebHid();
    bootPollTimer = window.setInterval(checkConnectedGamepad, 1200);
    onWindowLoad(() => { checkConnectedGamepad(); checkWebHid(); });
  }

  // Loopback-only tooling hook: the docs-screenshot pipeline (scripts/
  // build-docs-shots.ts) prints an app page to PDF in its Chromium, then asks the
  // app itself to convert that print into a self-contained true-vector SVG
  // (lib/pdf-vector-shot.ts - the same interpreter the design-import path ships,
  // plus in-page font outlining/inlining only the app can do). Registered HERE,
  // after the host (with its text shaper) exists, and closing over it, so text
  // outlines to <path>. Gated to loopback so it never becomes deployed surface;
  // lazy import, so a normal session pays nothing for it.
  if (/^(?:127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname)) {
    // `opts` (today: cropCssPx - the region the caller will keep, so the interpreter
    // can drop nodes that provably can't paint there before decoding rasters and
    // shaping text) is optional and passed straight through, so an older harness
    // calling with one argument against a newer dist keeps working.
    (window as unknown as { __lollyVectorShot?: (b64: string, opts?: unknown) => Promise<unknown> }).__lollyVectorShot =
      (b64: string, opts?: unknown) => import('./lib/pdf-vector-shot.ts').then((m) => m.pdfToVectorSvg(
        b64,
        host as unknown as Parameters<typeof m.pdfToVectorSvg>[1],
        (opts ?? {}) as Parameters<typeof m.pdfToVectorSvg>[2],
      ));

    // Sibling loopback hook, same gate: run the DIRECT HTML→SVG walker (the export
    // bridge's renderSvgFromHtml - the path every tool export takes) over an
    // arbitrary page subtree, with NO print-to-PDF in between. Built for the
    // vector-render audit (plans/69-svg-snapshot-without-print.md), and since the
    // walker migration it is ALSO how the docs pipeline captures a `walker=1`
    // recipe - `scripts/build-docs-shots.ts` calls this, not __lollyVectorShot.
    (window as unknown as { __lollyWalkerShot?: (sel?: string) => Promise<unknown> }).__lollyWalkerShot =
      async (sel = 'body', o: Record<string, unknown> = {}) => {
        const node = document.querySelector(sel);
        if (!node) throw new Error(`__lollyWalkerShot: no element matches ${sel}`);
        const t0 = performance.now();
        // convertPaths / rasterFallback are web-bridge ExportOpts, wider than the
        // portable HostV1 ExportOpts this call is typed against - hence the cast.
        // elementScopedRaster: a page snapshot must degrade LOCALLY. Without it one
        // conic-gradient or backdrop-filter on a top-level container rasterises the
        // whole page (measured: 100% raster coverage on two audit fixtures).
        // stackingOrder: a page snapshot must paint in CSS stacking-context order
        // (Appendix E section E.2), not DOM order. Lolly's own gallery has 99 non-auto
        // z-indexes, 22 of them negative, so DOM order puts scrims over content
        // and cards in reverse. Off for tool exports - see ExportOpts.
        // layerIds: this is the production caller plans/104 section 7 was written for - 
        // "Lolly screenshots become semantically explodable … url-shot output then
        // lifts along real UI boundaries (nav/hero/cards)". The passthrough is inert
        // unless the walked element already carries `data-box-id`, so it changes
        // nothing on a page without a canvas; where it does, the resulting SVG lifts
        // along the boxes the canvas knows about instead of along whatever the markup
        // happened to group, and `enumerateSvgLayers` hands each id back as
        // `layer.boxId` for the lift dialog to name the row with. A caller that wants
        // the old bytes passes `{ layerIds: false }` - `o` is spread last.
        const blob = await host.export.render(node, 'svg', { convertPaths: true, elementScopedRaster: true, stackingOrder: true, backdropBlur: true, layerIds: true, ...o } as Parameters<typeof host.export.render>[2]);
        return { svg: await blob.text(), ms: Math.round(performance.now() - t0) };
      };

    // Third loopback hook, same gate: install a DTCG tokens document as the
    // user's brand through the #/start wizard's own chokepoint (installUserTokens)
    // and repaint the chrome from it, so a capture harness can pose the app in
    // any design system. scripts/build-covers.ts poses the landing's Cover Flow
    // with it - one derived brand per cover, a hue apart. Lazy imports, so a
    // normal session pays nothing; the brand lock still applies (a locked pack
    // refuses the install exactly as it refuses the wizard).
    (window as unknown as { __lollyInstallBrand?: (doc: unknown, label?: string) => Promise<void> }).__lollyInstallBrand =
      async (doc: unknown, label = 'Posed brand') => {
        const [{ installUserTokens }, { applyChromeBrandVars }] = await Promise.all([
          import('./bridge/tokens.ts'),
          import('./brand-vars.ts'),
        ]);
        await installUserTokens(host as unknown as Parameters<typeof installUserTokens>[0], doc, { label });
        await applyChromeBrandVars(host);
      };
  }

  // Chrome follows the brand: override the theme accent triples from the active
  // brand's semantic primary (a doc with no semantic slots - SUSE's - leaves the
  // hardcoded chrome). Fire-and-forget; the accents refine in place once tokens land.
  // User fonts first: --font-brand may name a locally-stored Google Font, so its
  // FontFaces should be in document.fonts by the time the stack applies (both are
  // async and best-effort - worst case the face pops in a beat later).
  // register-user-fonts + load-user-fonts (and its font-utils/font-asset-handler chain)
  // are dynamic-imported off the boot path - this was already fire-and-forget, so a
  // locally-stored --font-brand face applying a beat later is the same tolerated swap.
  void import('./lib/register-user-fonts.ts')
    .then(async ({ registerUserFonts }) => {
      await registerUserFonts(fontsHost);
      const { loadUserFonts } = await import('./lib/load-user-fonts.ts');
      await loadUserFonts(host);
    })
    .finally(() => {
      // brand-vars.ts is 3.6 KB gz of colour maths (it reaches engine tokens +
      // brand-derive) for an effect that was ALREADY unordered: it refines the
      // chrome accents in place whenever it resolves. Static-importing it only to
      // call it from inside a dynamic import's .finally() put those bytes on the
      // preload set for every visitor and bought nothing (plans/155 WP-3).
      void import('./brand-vars.ts').then(m => m.applyChromeBrandVars(host));
    });

  // Profile is the canonical theme store. Apply it now so the theme is correct
  // before the first view renders. Also keeps localStorage in sync for FOUC.
  const profile = await host.profile.get();
  const profileTheme = (profile as { theme?: string }).theme;
  if (profileTheme) {
    try { localStorage.setItem(USER_THEME_SET_KEY, '1'); } catch { /* best-effort */ }
    if (!isThemeLockedByOrg()) applyTheme(profileTheme, false);
  }
  // …unless the URL asked for a theme: a `?theme=` override outranks the stored
  // preference for this page load, and is still never written back anywhere.
  if (urlTheme) document.documentElement.dataset.theme = urlTheme;

  // Accessibility prefs ride the profile the same way (localStorage is only
  // their FOUC mirror, applied by the index.html inline script) - reconcile.
  hydrateA11yPrefs(profile.a11y);
  // The dominant hand rides the profile the same way (lib/hand-pref.ts).
  hydrateHand((profile as { hand?: unknown }).hand);
  // Trusted sites (plan 288) are read once here; web page boxes and the Sandbox ask
  // lib/trusted-sites.ts synchronously from then on.
  void initTrustedSites(host);
  // Same for "Interface follows the design system" (plans/182 section 5.6). The
  // chrome accent above is applied off the device mirror, unordered with this
  // read; a profile that disagrees repaints once, through the same painter.
  if (hydrateChromeFollow((profile as { appearance?: { followDesignSystem?: boolean } }).appearance?.followDesignSystem)) {
    void import('./brand-vars.ts').then(m => m.applyChromeBrandVars(host));
  }
  // One-time migration: "Hide previews" used to be a device-local gallery toggle
  // (localStorage 'lolly-hide-previews'); it is now the hidePreviews a11y pref.
  // Carry an ON choice into the profile once, then retire the old key.
  try {
    if (localStorage.getItem('lolly-hide-previews') === '1' && !currentA11yPrefs().hidePreviews) {
      await setA11yPref(host, 'hidePreviews', true);
    }
    localStorage.removeItem('lolly-hide-previews');
  } catch { /* storage off - nothing to migrate */ }

  // Language - same precedence chain as the theme, plus a session-only `lang`
  // URL override (never written back to the profile - see i18n.ts). NOT awaited
  // before the first navigate() any more (plans/155 Task 3.7): every language but
  // English loads a 108-205 KB gz locale chunk, and blocking here put that whole
  // download in front of first paint for the majority of the world. English IS the
  // key - an unresolved catalog renders every t() as its English source string - so
  // boot paints English and the continuation below re-renders once the chunk arrives,
  // exactly the way the catalog sync's own late arrival is handled. The pre-paint
  // script in index.html has already stamped <html lang>/dir from the localStorage
  // mirror, so a right-to-left locale still starts out in the right direction.
  const i18nReady = initI18n({ urlLang: peekUrlLang(), profileLang: (profile as { lang?: string }).lang })
    // Boot used to die on the error card if this threw (the bare localStorage read
    // inside initI18n raises in a storage-blocked browser). Now that no paint waits
    // on it, a failed language resolve must not cost the user their app: log, stay
    // in English. Attached HERE, not at the continuation below, so the rejection is
    // never momentarily unhandled.
    .catch((err: unknown) => { console.error('Language init failed - staying in English:', err); });
  if (renderInterrupted()) void i18nReady.then(() => import('./lib/jobs.ts')).then(({ recordInterruption }) => {
    recordInterruption(tRaw('Interrupted render'), tRaw('Work in this tab stopped. Start a new run.'));
  }).catch(() => {});
  // An unsupported-environment card painted before the interface language arrived is
  // in English; paint it again in the person's language once that has loaded.
  void i18nReady.then(() => { if (webGpuStop && loadedLang() !== 'en') showWebGpuCard(); });

  // Interface sounds: the profile is the canonical mute store (like the theme). Reconcile
  // the sfx layer's localStorage-derived flag with the profile's value once it has loaded,
  // then install the one set of app-wide, delegated cue listeners (idempotent).
  hydrateSfxMuted((profile as { sfxMuted?: boolean }).sfxMuted);
  hydrateSfxVolume((profile as { sfxVolume?: number }).sfxVolume);
  hydrateSfxShape((profile as { sfxShape?: number }).sfxShape);
  installGlobalSfx();
  installGlobalReveal();
  installFoldSettle();
  installDetailsFold();
  // Jelly effects are opt-in (JELLY_FLAG.default is false, feature-flags.ts), so
  // the mirror below bakes the OFF default and a user's toggle is the only thing
  // that arms the bundle. There is no brand-lock reconcile any more.
  // Mirror the profile's feature flags to localStorage so surfaces that render before
  // (or without) the profile - the Sound control's Neurospicy player in popovers - can
  // gate synchronously.
  hydrateFeatureFlags(profile as Parameters<typeof hydrateFeatureFlags>[0]);
  // Reflect the Performance UI flag onto <html> from first paint (the index.html
  // pre-paint script already did this from the mirror; this reconciles it against the
  // just-hydrated profile). Opt-in, so default OFF ⇒ attribute absent ⇒ full chrome.
  applyPerfUi(isFlagOnSync(PERFORMANCE_UI_FLAG));
  // Lolly may turn it on by itself, once, for a device that struggles to draw the chrome
  // (lib/perf-ui-auto.ts). Never after a hand choice (asked again before each change, for
  // other tabs) or for a scripted export; it counts only on the browse routes.
  const perfUiHandChoice = (profile as { featureFlags?: Record<string, boolean> }).featureFlags?.[PERFORMANCE_UI_FLAG.id] !== undefined;
  if (!scriptedExport && perfUiAutoPending(perfUiHandChoice)) onWindowLoad(() => { void welcomeSettled().then(() => import('./lib/perf-ui-auto.ts')).then(m => m.startPerfUiAuto({ browseRoute: () => (_lastRouteName && ROUTES[_lastRouteName].footer === 'search' ? _lastRouteName : null), handChoice: async () => (await host.profile.get()).featureFlags?.[PERFORMANCE_UI_FLAG.id] !== undefined })); });
  // The persistent bottom search bar (plans/99 M1) - one instance for the whole
  // session, mounted after #view. Needs the flag mirror (hydrateFeatureFlags above,
  // for the Pro link); hidden until the first navigate() below applies the route's
  // footer mode. Its copy renders in whatever language t() has resolved by now -
  // English while a locale chunk is still in flight (Task 3.7) - and claimSearchBar
  // re-renders the bar when the placeholder changes, so the post-locale re-navigate
  // repaints it without a second init.
  initSearchBar();
  // The spotlight overlay (plans/99 M2): hooks into the bar synchronously (the
  // chord + combobox semantics from first paint) and lazy-loads BOTH the overlay
  // and its provider set off the boot path - see components/spotlight-boot.ts for
  // why that is a shim rather than a deferral. Must follow the bar init above - it
  // registers into it.
  initSpotlightBoot(host);
  // An automated screenshot run pins neutral chrome: effect flags off, a11y prefs
  // clear. It has to land HERE - after the line above rewrites the flag mirror from
  // the profile (which discards anything seeded earlier), and before the two reads
  // just below act on it. Inert for everyone else. See lib/capture-neutral.ts.
  const captureNeutral = applyCaptureNeutral();
  if (captureNeutral) console.info('[lolly] neutral capture state pinned');
  // Neurospicy Mode + Atmosphere beds - reconcile the saved focus-loop / bed state,
  // then (only if enabled and left on) arm a one-shot gesture to resume, since audio
  // can't autoplay before a gesture. Both modules (lib/neurospicy.ts + lib/atmosphere.ts,
  // which statically couple through neuroAudioContext) are DEFERRED off the boot path:
  // they default OFF, and even for a flag-on user nothing here is needed before first
  // paint - arm only installs a gesture listener, hydrate is pure state. The import is
  // kicked here (after hydrateFeatureFlags + applyCaptureNeutral have settled the flag
  // mirror) so the listener installs ahead of the user's first pointerdown; a first
  // gesture landing in the ~ms import window would miss a one-time resume, which affects
  // only the flag-on minority. The ?neuro docs deep-link runs INSIDE the .then, AFTER the
  // hydrates (they'd overwrite its in-memory demo state) and after applyCaptureNeutral.
  //
  // Deferred is not the same as free: two chunks were still fetched at boot for EVERY
  // user, and the flag is opt-OUT (on by default), so gating on it changed nothing.
  // What actually decides whether there is anything to do here is whether the profile
  // carries state for either mode - both are profile-canonical (the localStorage copy
  // is only a mirror, written alongside the profile), so "no state" means the user has
  // never turned one on: nothing to hydrate, no arm that isn't an early return, and no
  // dock. Those users pay nothing at boot now and load the modules on first use, from
  // the Sound control's own imports (plans/155 Task 3.3).
  const neuroDemo = peekNeuroDemo();
  // A shared Lofi tune (#/?lofi=warm.123456) opens the player on that tune, so it counts
  // as Neurospicy state even for someone who has never turned the mode on.
  const lofiLinked = peekLofiLinked();
  // A shared track or moment (#/?listen=radio/…, ns.at=12, ns.viz=…) does the same.
  const neuroShared = peekNeuroShared();
  const neuroState = (profile as { neurospicy?: unknown }).neurospicy !== undefined
    || (profile as { atmosphere?: unknown }).atmosphere !== undefined;
  if ((neuroState || neuroDemo || lofiLinked || neuroShared) && !isIframeMode()) {
    void Promise.all([import('./lib/neurospicy.ts'), import('./lib/atmosphere.ts')]).then(async ([neuro, atmo]) => {
      neuro.hydrateNeurospicy((profile as { neurospicy?: unknown }).neurospicy);
      atmo.hydrateAtmosphere((profile as { atmosphere?: unknown }).atmosphere);
      // The runtime host is the full WebHost, whose profile can also be written.
      const neuroHost = host as unknown as Parameters<typeof neuro.armNeurospicy>[0];
      if (neuroDemo) void import('./lib/neuro-demo.ts').then(d => d.applyNeuroDemo(host as unknown as Parameters<typeof d.applyNeuroDemo>[0], neuroDemo));
      // A shared moment: where the tune had got to, and the sharer's visualiser look.
      const shared = (lofiLinked || neuroShared) && flagEnabledSync('neurospicy')
        ? (await import('./lib/neuro-share.ts')).readNeuroShare(window.location) : null;
      if (lofiLinked && flagEnabledSync('neurospicy')) {
        const lofi = await import('./lib/neurospicy-lofi.ts');
        const link = lofi.readLofiLink(window.location);
        if (link) await neuro.openLofiLink(neuroHost, link, shared?.moment.bar ?? 0);
        // Take the tune out of the address, so a reload does not queue it again.
        history.replaceState(history.state, '', lofi.withoutLofiLink(window.location));
      }
      if (shared?.listen) await neuro.openListenLink(neuroHost, shared.listen, shared.moment.seconds);
      if (neuroShared && flagEnabledSync('neurospicy')) {
        const share = await import('./lib/neuro-share.ts');
        history.replaceState(history.state, '', share.withoutNeuroShare(window.location));
      }
      if (flagEnabledSync('neurospicy')) {
        neuro.armNeurospicy(neuroHost);
        atmo.armAtmosphere(host as unknown as Parameters<typeof atmo.armAtmosphere>[0]);
        // Show the bottom-right dock if the mode was left on. The dock (and the music
        // player inside it) is dynamic-imported and only when the mode is actually enabled.
        if (neuro.getNeurospicy().enabled) {
          void import('./components/neuro-dock.ts')
            .then(m => {
              m.syncNeuroDock(neuroHost);
              // Someone shared a moment: open the player large, looking as the sharer saw the picture.
              if (shared) m.showSharedMoment(neuroHost, shared.moment.viz);
            });
        }
      }
    });
  }
  // Jelly effects - start the lazy bundle load now, racing the rest of boot
  // (catalog sync + first view mount) rather than blocking or idle-deferring:
  // surfaces check the synchronous jellyActive() gate at paint, and a
  // same-origin ~52 KB chunk usually wins that race (always, once the service
  // worker has it). If it loses, that first render shows the plain controls - 
  // and the .then() below retrofits the persistent nav pill for the view that
  // already mounted. Flag-off users never fetch the chunk. Named, because the
  // brand-lock reconcile below can turn the flag on after this line has run and
  // must arm jelly the same way (ensureJelly is idempotent - one shared promise).
  const armJelly = (): void => {
    if (jellyEnabled()) void ensureJelly().then(ok => { if (ok) syncJellyNavToggle(navKeyForRoute(parseRoute().name)); });
  };
  armJelly();
  // Sliders. Deferred off the boot path (no native range paints on the gallery's
  // first frame; the upgrader is a MutationObserver + one initial document sweep, so a
  // late install still catches every range already mounted). Idle-scheduled after the
  // flag hydration above, because the egg-trail is flag-gated and a slider reads that
  // once, when it mounts. Not gated itself: `.custom-slider` is the app's slider in
  // both modes, and the chrome's plain ranges become one wherever they mount.
  const upgradeSliders = (): void => { void import('./components/custom-slider.ts').then(m => m.installRangeUpgrader()); };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(upgradeSliders); else setTimeout(upgradeSliders, 200);
  // EVERY user-asset delete funnels through the bridge, which announces it here - 
  // an audio delete must also leave the music player (stopping it, or advancing,
  // if it was the sounding track), no matter which surface deleted it (catalog,
  // picker, the saved-sessions folder overlay, Projects). Not gated on the feature
  // flag: purging dead cache entries is correct even while the player is hidden.
  document.addEventListener('lolly:user-asset-deleted', (e) => {
    const d = (e as CustomEvent<{ id?: string; type?: string }>).detail;
    const id = d?.id;
    if (d?.type === 'audio' && id) {
      void import('./lib/neurospicy.ts').then(m => m.dropNeurospicyTracks(host as unknown as Parameters<typeof m.dropNeurospicyTracks>[0], [id]));
    }
  });

  // Release the control-plane probe on the shells that were waiting for it (see the
  // orgPromise block at the top of boot). A no-op on web, where the base resolved long
  // ago and the promise is already released; on Tauri this is the first
  // initInstanceBase() call. Tauri used to wait here for a first-run instance sheet.
  // That sheet is retired (plan 320 D2: the app boots local and the sheet opens from
  // Settings only), so nothing writes the base during boot any more and Tauri could
  // start these early like web; the move waits for a measured Tauri boot.
  void initInstanceBase().then(releaseOrgProbe, releaseOrgProbe);
  // ...and this is where a Tauri shell's cold-visit slim index starts. Web already
  // started it above and this is a no-op there.
  if (coldGallery && isTauriShell()) slimIndexReady = loadSlimToolIndex();

  // Sideloaded tools (installed from a .lolly) are spliced into the tool index the moment
  // the catalog lands, so they appear in the galleries/pickers and pass the tool view's
  // existence check. Part of catalogReady so the first gallery paint already includes them.
  //
  const catalogReady = earlyCatalog ?? startBootCatalog(host, coldGallery, signInRequired);
  // A pack's font rows arrive with the catalog. Read them once the sync has finished, beside the
  // paint path: the first gallery paint never waits for a font table.
  void catalogReady.then(async () => {
    const { refreshFontsAfterCatalog } = await import('./lib/register-user-fonts.ts');
    await refreshFontsAfterCatalog(fontsHost);
  }).catch(() => { /* Fonts are best-effort at boot. */ });
  // A first visit can paint a tool before its catalog arrives; the fallback fonts wait for the sync.
  noteCatalogSync(catalogReady);
  // Core-asset warming: 32 fetches / ~787 KB, fire-and-forget, and nothing on screen
  // waits for any of it. Firing at catalog-land put it in direct competition with the
  // first viewport's preview art, so it waits for load + idle now (plans/155 Task 3.6,
  // the components/featured-row.ts pattern) - same work, after the paint that matters.
  // It also refreshes pinned tool files and downloaded offline parts, so it waits for
  // the first-run welcome to close as well.
  // Scripted exports fetch their own resources; offline warming can exhaust a worker's request budget.
  if (!scriptedExport && !isIframeMode()) catalogReady.then(() => afterWelcomeIdle(() => { void syncCorePrefetch(host as unknown as Parameters<typeof syncCorePrefetch>[0]); }));
  // Hosted design systems (plans/186 section 3.6): once a day, and when the tab
  // comes back to the front after a day away, ask each host whether its design
  // system moved. Idle-scheduled and best-effort - a host that is away, or a
  // browser build whose CSP cannot reach it, answers "unreachable" and nothing
  // else changes. A change while a system is ACTIVE repaints through the switch.
  // Neither the check nor that repaint belongs behind the first-run welcome, so both
  // callers below go through its gate.
  const checkHosted = (): void => {
    if (scriptedExport || isIframeMode()) return;
    void welcomeSettled().then(() => import('./lib/design-system/hosted.ts')).then(async m => {
      const outcomes = await m.checkHostedDesignSystems(host as unknown as Parameters<typeof m.checkHostedDesignSystems>[0]);
      const activeId = await (host as unknown as { designSystems?: { activeId(): Promise<string> } }).designSystems?.activeId();
      if (activeId && outcomes[activeId] === 'updated') {
        const { switchDesignSystem } = await import('./lib/design-system/switch.ts');
        await switchDesignSystem(host as unknown as Parameters<typeof switchDesignSystem>[0], activeId, { route: parseRoute().name });
      }
    }).catch(() => { /* no registry on this host */ });
  };
  catalogReady.then(() => { afterWelcomeIdle(checkHosted); keepAppsCurrent(host); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkHosted(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') settlePageScroll('foreground'); });
  // The Neurospicy dock mounts ABOVE, before this sync starts - on a cold install its
  // track list would be built from a not-yet-synced catalog. Rebuild it once assets land.
  // Same `neuroState` gate as that mount (Task 3.3): with the module never loaded there
  // is no stale track list to invalidate and no persisted selection to heal - it loads
  // on first use, against the synced catalog. Without the gate this line pulled the
  // chunk back onto every boot, since the flag is ON by default for everyone.
  catalogReady.then(async () => {
    if (!neuroState || isIframeMode() || !flagEnabledSync('neurospicy')) return;
    const m = await import('./lib/neurospicy.ts');
    m.invalidateNeurospicyTracks();
    // Now that the real track list has landed, heal a persisted selection pointing at an
    // asset we've since retired from the catalog (it would otherwise sit enabled-but-silent).
    await m.reconcileNeurospicySelection(host as unknown as Parameters<typeof m.reconcileNeurospicySelection>[0]);
  }).catch(() => { /* offline boot - cache-skip above already re-queries */ });

  // First-run seed: give a brand-new user the catalog's curated default asset favourites
  // (see catalog/assets/index.json → defaultFavourites) so those headshots are pinned in
  // the "Favourites" section at the top of every picker on their first visit. One-time and
  // best-effort - only when the user has NEVER set asset favourites (an explicit choice,
  // including clearing them all, leaves favouriteAssets defined and always wins). Runs after
  // the asset sync so the id list is populated; the profile write is a single idempotent put.
  catalogReady.then(async () => {
    if (profile.favouriteAssets !== undefined) return;
    const ids = defaultFavouriteAssetIds();
    if (ids.length) await saveFavouriteAssets(host as unknown as Parameters<typeof saveFavouriteAssets>[0], profile, new Set(ids));
  }).catch(() => { /* seeding is best-effort; a failed write just means no pins this run */ });

  // The console's one informative "ready" line, printed once the catalog lands.
  // With the low-level diagnostics gone (dev-only / prod-suppressed), a normal
  // load reads cleanly: the greeting above, then this. Purely cosmetic, wrapped
  // so it can never surface as an error.
  catalogReady.then(() => {
    const tools = window.__toolIndex?.tools?.length;
    console.log(
      `%cLolly ready%c  ${tools ?? '-'} tools · works offline · lolly.tools/docs`,
      "font:600 12px 'SUSE Mono',ui-monospace,monospace;color:#e0457b",
      "font:400 12px 'SUSE Mono',ui-monospace,monospace;color:#8a94a0",
    );
  }).catch(() => { /* the summary is cosmetic; never surface as a failure */ });

  // The gallery can paint instantly from a CACHED index, then silently refresh
  // when the network sync lands. But a brand-new user has no cache, and painting
  // { tools: [] } would flash the gallery's *failure* empty-state ("couldn't
  // load the tools - check your connection") during a sync that's actually
  // succeeding. So only take the fast path when we already have an index;
  // otherwise wait for the sync (it resolves even offline, falling back to cache)
  // so the first paint is real data, not a false error. Deep links to a
  // tool/profile/etc. need the synced catalog (asset metadata) before their first
  // render, so those keep the original "sync, then navigate" ordering.
  // Paint instantly from cache instead of blocking on the full catalog network
  // sync, then reconcile when it lands. The gallery and the dashboard need a
  // CACHED index (gallery would otherwise flash its load-failure empty state
  // mid-sync; the dashboard would briefly show "none loaded" for its catalogue
  // breakdown) - but the dashboard still fast-paths without one, since its one
  // urgent live value is a tool count that's gracefully hidden when absent and
  // patched in place once synced. Deep-linked /tool and /profile keep the
  // sync-then-navigate ordering: they genuinely need synced asset metadata first.
  // Optional deployment control plane (src/org/): dormant + byte-identical to
  // today when a deployment provides no org-config endpoint (the public case) - 
  // one tolerant, time-boxed probe, remembered so later boots skip even that. A
  // `gated` deployment with no signed-in member renders its own sign-in gate in
  // place of the app and returns `gate: true`; stop boot before any view mounts.
  // Built-in cloud send targets used to be registered right here, ahead of initOrg.
  // They aren't registered at boot at all any more (plans/155 Task 3.3): eight OAuth
  // cloud drivers, ~59 KB (nextcloud-send alone is 25 KB), for a capability that first
  // matters when an export panel opens - and on most builds never, since each is
  // dormant without its own config. lib/send-targets-builtin.ts is loaded ON DEMAND by
  // the export panel now (views/tool-actions.ts, ensureBuiltinSendTargets), which is
  // both the first surface to consult the registry and the only one that can tell the
  // user their destinations arrived late. A boot-time idle slot was tried first and is
  // NOT the answer: the panel reads the registry once, at mount, with no change
  // notification, so anyone opening a tool before that callback fired got no Send
  // section at all.
  //
  // A deployment whose last probe answer here was "no control plane" lets the browse
  // routes (gallery, utilities, docs) paint before the next answer (plan 371, decided
  // 2026-11-20; org/probe.ts, "THE LAST ANSWER"). Every other route, a tool and its Send
  // section included, waits for the answer in navigate(). The probe still runs: a gate it
  // now reports is drawn in place of whatever painted, in the same task, and no route
  // mounts again (lib/late-gate.ts). With no record, or any other record, boot waits here
  // exactly as before. The record is keyed by the instance base, so it is read once the
  // base has loaded (memoised; on web that happened long ago). A probe that finished
  // before this line has already written its own answer, so a gate is never missed here.
  await initInstanceBase();
  const paintBeforeProbe = cleanAnswerRemembered();
  if (paintBeforeProbe) {
    onGateShown(gate => lateGate.stop(gate));
    probeAnswerPending = orgPromise.then(late => { if (late?.gate) lateGate.stop(null); probeAnswerPending = null; });
  }
  const org = paintBeforeProbe ? null : await orgPromise;
  if (org?.gate) { settleWelcomeDecision(); return; }
  if (restoreTeam) await restoreTeam();
  // What waits for the gate decision: now on the waiting path, on the answer otherwise.
  const orgDecided = paintBeforeProbe ? orgPromise : Promise.resolve(org);
  // Pictures written before the one preview store (plan 373) move into it a few
  // records per idle slice: after the first mount, the welcome and the page load, and
  // never under a sign-in gate. Nothing waits on the move, and a record reads the old
  // way until it has moved (lib/preview-idle.ts says when the move holds back).
  void orgDecided.then(decided => {
    if (decided?.gate || scriptedExport || isIframeMode()) return;
    afterWelcomeIdle(() => {
      if (!lateGate.stopped()) void import('./lib/preview-idle.ts').then(m => m.startPreviewMigration()).catch(() => {});
    });
  });
  void orgDecided.then(decided => {
    if (decided?.gate) return;
    if (hasSiteModelContext(document)) {
      void import('./lib/site-tools-discovery.ts').then(module => module.installSiteTools(host)).catch(error => console.warn('[lolly:site-tools]', error));
    }
    const revision = decided?.config?.branding?.revision;
    if (revision) {
      void import('./lib/design-system/brand-refresh.ts').then(module => module.mountBrandRefresh(host, catalogHostOf(host), revision, () => parseRoute().name)).catch(console.error);
    }
  });

  // The footer's "Open" button (components/footer-nav.ts) is an action, not a route: it
  // opens the OS file picker that feeds the SAME chooser a dropped file gets, so a
  // .lolly / design / image can be imported without a drag. Delegated at the document so
  // it survives the footer's between-view re-renders. CAPTURE phase, so a jelly-button's
  // own click handling can't preempt it; and the picker is opened SYNCHRONOUSLY (the
  // lightweight picker is already loaded) because it needs live user activation.
  // Wired HERE, before the first navigate, because navigate() shows the footer before it
  // waits for the WebGPU check and the incoming view. On a cold open the button is on
  // screen for as long as that check takes, which is seconds on a software adapter, and
  // when this was wired after the first navigate a press in that time did nothing.
  // The chooser the picked files open navigates through the route listeners at the end
  // of boot, so it waits for `routesListening`: a choice made before those exist would
  // change the address and leave the old view on screen.
  let markRoutesListening = (): void => {};
  const routesListening = new Promise<void>((resolve) => { markRoutesListening = resolve; });
  // The chooser also waits for the gate decision, and never opens over a gate: a file
  // picked while a late gate arrived goes nowhere.
  const chooserReady = routesListening.then(() => orgDecided).then(decided =>
    (decided?.gate || lateGate.stopped() ? new Promise<never>(() => {}) : undefined));
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element) || !e.target.closest('[data-open-file]')) return;
    if (lateGate.stopped()) return;
    openDropFilePicker(host as unknown as Parameters<typeof openDropFilePicker>[0], { ready: chooserReady });
  }, true);

  const routeName = parseRoute().name;
  // A cold gallery visit gets ONE extra chance before it falls back to waiting on the
  // whole catalog sync: whichever of the slim index and the full sync resolves first
  // (plans/155 Task 3.8). Racing them is what makes this safe to add - the slim fetch
  // has no retry and no timeout of its own, so awaiting it alone could hold boot
  // longer than today; against catalogReady (which resolves even offline, falling back
  // to cache) this can only ever be faster. When the full sync wins, slimPainted stays
  // false and the fastPath decision below is byte-identical to what it always was, so
  // we don't register a re-render for data that was already in hand at paint time.
  let haveFullIndex = !!window.__toolIndex;
  let slimPainted = !haveFullIndex && !!window.__toolIndexSlim;
  if (routeName === 'gallery' && !haveFullIndex && !slimPainted && (slimIndexReady || idbToolIndexReady)) {
    const contenders: Array<Promise<unknown>> = [catalogReady.then(() => null)];
    if (slimIndexReady) contenders.push(slimIndexReady);
    if (idbToolIndexReady) contenders.push(idbToolIndexReady);
    await Promise.race(contenders);
    haveFullIndex = !!window.__toolIndex;
    slimPainted = !haveFullIndex && !!window.__toolIndexSlim;
  }
  const fastPath =
    ((routeName === 'gallery') && (haveFullIndex || slimPainted)) ||
    routeName === 'dashboard';

  // The one re-render path for everything that arrives AFTER the first paint - the
  // catalog sync, and (Task 3.7) the locale catalog. Both go through here so two
  // arrivals can't run navigate() concurrently: each would tear down the view the
  // other was mounting. Collapsed within a tick, serialised across ticks.
  let refreshQueued = false;
  let refreshing: Promise<void> = Promise.resolve();
  const refreshMountedView = (): void => {
    if (refreshQueued) return;
    refreshQueued = true;
    refreshing = refreshing.then(() => {
      refreshQueued = false;
      return navigate(host, { force: true });
    }).catch(console.error);
  };

  // Patch the mounted gallery's tool metadata in place when the full index lands
  // after a slim first paint (or a metadata-only catalog sync), falling back to
  // refreshMountedView() only when the visible tool set changed structurally.
  const upgradeOrRefreshGallery = (): void => {
    void import('./views/gallery.ts').then(({ upgradeMountedGallery }) => {
      if (parseRoute().name !== 'gallery') return;
      if (!upgradeMountedGallery(document.getElementById('view'))) refreshMountedView();
    }).catch(() => refreshMountedView());
  };

  // Which language the first paint actually rendered in - loadedLang(), the language
  // whose catalog t() was answering from, NOT currentLang(). initI18n set the REQUESTED
  // language synchronously hundreds of lines above, so currentLang() already reads 'es'
  // for a Spanish visitor whose chunk is still in flight and whose paint is therefore
  // English: sampled here it would equal itself at the comparison below and the
  // re-render would never fire (i18n.ts's loadedLang carries the same warning). Read as
  // late as possible - the else-branch below waits on the whole catalog sync first,
  // which is long enough for the locale chunk to land before the paint, and
  // re-rendering then would be pure churn.
  let paintedLang = loadedLang();
  // By the time the first mount resolves, a gallery view has started its own welcome
  // decision (views/gallery.ts), so the boot hold on the welcome gate can go.
  const firstNavigate = async (): Promise<void> => {
    paintedLang = loadedLang();
    listenForRoutes(host);
    try { await navigate(host, { force: true }); } finally { settleWelcomeDecision(); }
  };

  if (fastPath) {
    await firstNavigate();
    let upgradedFromIdb = false;
    if (slimPainted && idbToolIndexReady) {
      void idbToolIndexReady.then((full) => {
        if (!full || parseRoute().name !== 'gallery') return;
        upgradedFromIdb = true;
        upgradeOrRefreshGallery();
      });
    }
    catalogReady.then(() => {
      const now = parseRoute().name;
      // A slim first paint ALWAYS has an upgrade waiting for it - descriptions,
      // example strips, templates, translations - unless the IDB full index already
      // upgraded it and the network sync confirmed identical bytes.
      const needsUpgrade = (slimPainted && !upgradedFromIdb) || toolIndexChanged();
      if (!needsUpgrade) return; // no-op sync - data is byte-identical to the cached copy
      if (now === 'gallery') {
        upgradeOrRefreshGallery();
      } else if (now === 'dashboard') {
        // Patch the tool count in place. Re-navigating would replay the entrance
        // cascade just to update a number - the exact jitter we're removing. The
        // catalogue tile breakdown refreshes on the next visit.
        patchDashboardToolCount();
      }
    });
  } else {
    await catalogReady;
    await firstNavigate();
  }

  // A late answer that found a control plane with no gate has applied its policies by
  // now (org/index.ts), and the listing views read some of them as they mount, so a
  // listing view mounts again; if the instance's home view moved the address, this is
  // where it opens. A view that can hold work keeps what it has until it is next opened.
  if (paintBeforeProbe) {
    void orgPromise.then(late => {
      if (!late || late.gate) return;
      if (_lastRouteName === 'gallery' || _lastRouteName === 'utilities' || _lastRouteName === 'dashboard') refreshMountedView();
    });
  }

  // The locale catalog is the second thing that can land after the first paint, and
  // it gets the same treatment as the first (Task 3.7): re-overlay the tool index's
  // translated names - localizeToolIndex is idempotent and stashes the pristine
  // English once - then re-render the mounted view through the shared path above.
  // Attached HERE, after the first navigate has resolved, so it can never race it;
  // nothing to do when the language never moved off what that paint rendered.
  void i18nReady.then(() => {
    if (loadedLang() === paintedLang) return;
    if (window.__toolIndex) localizeToolIndex(window.__toolIndex);
    // Only the stateless listing views are re-mounted. A tool / batch / projects view
    // can already hold work the user started (and a tool re-mount re-runs loadTool +
    // createRuntime), so it keeps its English chrome until the next navigation rather
    // than being torn down under them. In practice none of them reach this line
    // anyway: every route but the gallery/dashboard fast path waits for the whole
    // catalog sync first, which a locale chunk comfortably beats.
    const now = parseRoute().name;
    if (now === 'gallery' || now === 'utilities' || now === 'dashboard') refreshMountedView();
  });

  // Device sync (plans/138 B1), both best-effort and after the first paint: arm the
  // debounced auto-push (silent no-op while sync is off), then offer to apply a
  // snapshot a sibling device left newer. Never blocks boot.
  const syncDeps = (): BackupDeps => ({ host: host as unknown as BackupDeps['host'], storage: localStorage });
  // Newer-snapshot prompt waits for the gate decision, never opening over a gate.
  void import('./lib/sync-service.ts').then(({ initSyncAutoPush, maybeApplyNewerAtBoot }) => { initSyncAutoPush(syncDeps); void orgDecided.then(decided => { if (!decided?.gate) void maybeApplyNewerAtBoot(syncDeps()); }); }).catch(() => {});

  // Android share-target (ACTION_SEND → Lolly): poll the native stash and route
  // shared files through the universal drop chooser. Placed after the first
  // navigate so a cold-start share opens its sheet over a painted view, not the
  // boot skeleton; runs regardless of which view mounted (the chooser is
  // body-mounted). A feature-detected no-op everywhere but the Android WebView.
  // drop-router (the sniff + chooser module) is itself dynamic-imported off the boot
  // path now; its heavy import/ingest dependencies are also lazy.
  void orgDecided.then(decided => (decided?.gate ? null : import('./lib/drop-router.ts'))).then((m) => {
    if (!m) return null;
    const pickerHost = host as unknown as Parameters<typeof m.openDropChooser>[1];
    // A file dropped while Lolly loaded that nothing on the page took (see installDropHold).
    openFrontDoor = files => { void m.openDropChooser(files, pickerHost); };
    if (unclaimedDrop) openFrontDoor(unclaimedDrop);
    unclaimedDrop = null;
    m.initShareTargetIngest(pickerHost);
    // App Links (plan 171): a tapped https://lolly.tools/t/… link that opened the
    // Android app resolves to its in-app route. Feature-detected no-op elsewhere.
    m.initDeepLinkIntake(pickerHost);
    // The installed PWA's own two doors (plan 202 WP4.3), both probes:
    //   share target - the service worker parked the shared files and redirected
    //     here; this drains that stash into the drop chooser.
    //   file handlers - the OS "Open with" launch delivers its files on
    //     launchQueue, which only Chromium-family browsers define. Same chooser,
    //     so a .lolly opened from Finder asks the same question a dropped one does.
    void m.initShareTargetFileIntake(pickerHost);
    const launchQueue = (window as Window & { launchQueue?: LaunchQueue }).launchQueue;
    if (typeof launchQueue?.setConsumer === 'function') {
      launchQueue.setConsumer((params) => {
        void m.openLaunchedFiles(params, pickerHost);
      });
    }
    // Desktop integration poll loop (plans/174): drains the native event queue -
    // double-clicked .lolly files, lolly:// links, tray/search activations, hot
    // folder arrivals. Installed HERE, after the first navigate, for the same reason
    // the Android intake above is: its first tick navigates, and a tool route set
    // while boot was still choosing its own first paint was overridden (a cold
    // `lolly://tool/<id>` launch on macOS opened the docs landing, 2026-09-03,
    // while `lolly://lab` and every warm link routed). The Rust queue holds a link
    // that arrived before this point, so deferring the drain loses nothing. Same
    // dynamic-import shape as app-menu: web builds never load it.
    if ('__TAURI_INTERNALS__' in window) {
      void import('./lib/linux-desktop-boot.ts').then(d =>
        d.installLinuxDesktopBoot(host as unknown as Parameters<typeof d.installLinuxDesktopBoot>[0]));
    }
    if (isTauriMobileShell()) {
      void import('./lib/mobile-surfaces-boot.ts').then(s =>
        s.installMobileSurfacesBoot(host));
    }
    return m;
  });

  // Warm the likely-next view chunks so the first tap doesn't pay a cold dynamic-import.
  // import() promises are cached, so the later route reuses these.
  const warmTool = (): void => {
    void import('./lib/mount-runtime.ts').catch(() => {});
    void import('./views/tool.ts').catch(() => {});
  };

  // The engine graph stays off the boot preload. Warm it promptly after the
  // welcome closes, so its downloads do not compete with the first screen.
  // The full tool view brings many more chunks; intent below starts that graph
  // before the click that navigates.
  const warmEngine = (): void => {
    if (!perfUiOn()) void import('./lib/mount-runtime.ts').catch(() => {});
  };
  // Background warming waits for the first-run welcome to close. Intent on a tool
  // below still starts warming immediately. Check performance mode after the wait.
  if (!scriptedExport) void welcomeSettled().then(() => {
    if (!perfUiOn()) {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(warmEngine, { timeout: 600 });
      else setTimeout(warmEngine, 200);
    }
  });

  // Warm a view the instant a link to it is hovered or pressed. Capture-phase, one-shot
  // per target (import() caches), and it fires ahead of the click that navigates. Covers
  // gallery tiles, the featured row, catalog, search results - anything linking to a tool -
  // plus the three secondary routes, which used to be three unconditional deep-idle
  // imports. Those read as free and are, in bytes; in connections they were another ~32 on
  // every cold visit for views most visitors never open.
  //
  // A Map, not an object literal: the key comes off a link in the page, and an object
  // would answer `constructor` and friends from its prototype.
  const warmSecondary = new Map<string, () => void>();
  {
    const dashboard = (): void => { void import('./views/dashboard.ts').catch(() => {}); };
    const projects = (): void => { void import('./views/projects.ts').catch(() => {}); };
    const catalog = (): void => { void import('./views/assets.ts').catch(() => {}); };
    // Every hash spelling parseRoute() below accepts for these three, including the
    // ones that land via a redirect (#/b and #/brand → the dashboard's brand tab).
    warmSecondary.set('settings', () => { void import('./views/profile.ts').catch(() => {}); });
    for (const k of ['d', 'dashboard', 'b', 'brand', 'platform', 'capabilities']) warmSecondary.set(k, dashboard);
    warmSecondary.set('p', projects);
    for (const k of ['a', 'assets', 'c', 'catalog']) warmSecondary.set(k, catalog);
  }
  const views = new Set(warmSecondary.values()).size;
  const warmedViews = new Set<() => void>();
  let toolWarmed = false;
  const warmOnIntent = (el: Element): void => {
    if (!toolWarmed && el.closest?.('a[href*="tool/"]')) { toolWarmed = true; warmTool(); }
    const route = intentRoute(el);
    const warm = route ? warmSecondary.get(route) : undefined;
    if (warm && !warmedViews.has(warm)) { warmedViews.add(warm); warm(); }
  };
  wireViewPrewarmIntent(document, warmOnIntent, () => toolWarmed && warmedViews.size >= views);

  // Forced same-route remount - lib/drop-router.ts routes a shared file INTO the
  // route the user is already on (its one-shot stashes are consumed at mount),
  // which the same-route dedup inside navigate() would otherwise swallow.
  window.addEventListener('lolly:remount', () => { navigate(host, { force: true }).catch(console.error); });
  // The footer's Open button was wired before the first navigate; its chooser can route now.
  markRoutesListening();
  wireRouteButtons();
}

// A `lang` override rides either routing form - #/tool/id?lang=de (hash) or
// /t/id?lang=de (path) - so read both instead of depending on parseRoute()
// (which runs later and, for some routes, redirects before boot resolves i18n).
function peekUrlLang(): string | null {
  const hashQuery = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(hashQuery).get('lang') ?? new URLSearchParams(window.location.search).get('lang');
}

/** Tools renamed inside the id-break window. parseRoute is the single funnel for every
 *  share link, bookmark, docs link, AND saved-session resume URL (`#/tool/<storedId>?slot=`),
 *  so aliasing the old id here - and ONLY here - keeps all of them resolving instead of
 *  404-ing on the retired id. `layout-studio` → `design` (the Design tool), and
 *  `sequence-studio` → `design` too: the sequence editor merged into design's timeline
 *  (2026-08-14) but the standalone tool's links were never redirected, which broke the
 *  permanent-id contract for every old sequence share link and docs recipe.
 *  `carousel-maker` → `design` (plan-107 cull, 2026-08-19): the carousel workload is a
 *  Design template, and a `?slot=` resume reshapes through migrateCarouselToFrames.
 *  `bitmap-studio` → `darkroom` and `layer-stack` → `darkroom` (plan-106 convergence,
 *  2026-08-19): the merged tool keeps BOTH tools' input ids, so saved sessions and
 *  share links resume with no model shim. */
const RENAMED_TOOL_IDS: Record<string, string> = {
  'layout-studio': 'design', 'sequence-studio': 'design', 'carousel-maker': 'design',
  'bitmap-studio': 'darkroom', 'layer-stack': 'darkroom',
  // barcode folded into qr-code (plans/147 T7a, 2026-08-26): its EAN/UPC/Code-128
  // encoders became qr-code `payload` kinds, and qr-code keeps barcode's `value` id
  // so a saved barcode session's value carries. A retired-tool link that named the
  // old `symbology` param drops it (qr-code has no such input) - the value opens and
  // the barcode kind is re-picked. Barcode shipped 2026-08-24, so ~no links exist yet.
  'barcode': 'qr-code',
  // The one-word-promise renames (plans/164, 2026-08-27, inside the id window):
  // pure id renames - inputs untouched, so old links and ?slot= resumes carry
  // whole through canonToolId with no per-tool migration shim needed.
  'mesh-gradient': 'gradient',
  'd3': 'chart',
  'embed-track-image': 'claim',
  'run-web-code': 'sandbox',
  'code-canvas': 'snippet',
  'screenshot-frame': 'frame',
  'web-icon': 'icon',
  'prompt-to-image': 'prompt-card',
  // Deprecated community tools removed from community/ (kept as redirects for old links).
  '3d': '3d-studio',
  'backdrop': 'gradient',
  'compress-pdf': 'pages',
  'link-card': 'card',
  'meeting-planner': 'timezone',
  'org-chart': 'design',
  'scan-code': 'qr-code',
  'sign': 'pages',
  'voice-recorder': 'audiogram',
};
const canonToolId = (id: string): string => RENAMED_TOOL_IDS[id] ?? id;

/** Retired ids whose workload lives on as a Design template: a BARE old link (no query at
 *  all) lands on that template instead of the blank chooser. Any query is passed through
 *  untouched, because a `?slot=` resume must reach the migration shims with the saved model
 *  winning, and a packed-values share link must keep its own params over template values. */
const RETIRED_TOOL_TEMPLATES: Record<string, string> = { 'carousel-maker': 'carousel', 'sequence-studio': 'video' };
const retiredToolParams = (id: string, params: string): string =>
  params === '' && RETIRED_TOOL_TEMPLATES[id] ? `template=${RETIRED_TOOL_TEMPLATES[id]}` : params;

/**
 * The rebrand-deck tool retired into #/rebrand (plan 274 section 4): a BARE open of it
 * (no query) is a person looking for the tool, so it opens Keep the design, which is
 * what the tool did. Anything with a query still opens the tool, because a share link
 * and the CLI transform contract carry their values there and must keep working.
 */
const isBareRebrandDeck = (id: string, query: string | undefined): boolean => id === 'rebrand-deck' && !query;

/** Replace the address, not push it, so Back does not return to the retired address. */
function rebrandDeckRedirect(url: string): Route {
  history.replaceState(history.state, '', url);
  return { name: 'rebrand', params: 'mode=keep' };
}

/** A tool that retired into a view (lib/tool-retired-views.ts): replace the address and read the route again. */
function retiredViewRedirect(url: string): Route {
  history.replaceState(history.state, '', url);
  return parseRoute();
}

function parseRoute(): Route {
  prepareArrival(window);
  const hash = window.location.hash.slice(1);

  if (hash && hash !== '/') {
    const [path, query] = hash.split('?');
    const parts = (path ?? '').split('/').filter(Boolean);
    if (parts[0] === 'tool' && parts[1]) {
      if (isBareRebrandDeck(parts[1], query)) return rebrandDeckRedirect('#/rebrand?mode=keep');
      const intoView = retiredViewRoute(parts[1], query);
      if (intoView) return retiredViewRedirect(intoView);
      return { name: 'tool', toolId: canonToolId(parts[1]), params: retiredToolParams(parts[1], query || '') };
    }
    // #/design mirrors the /design vanity path (plan 171): before this, the hash
    // spelling of the app's most-shared tool silently fell through to the gallery
    // while /design and #/tool/design both worked.
    if (parts[0] === 'design' && !parts[1]) {
      return { name: 'tool', toolId: 'design', params: query || '' };
    }
    if (parts[0] === 'settings') return settingsRoute(query || '');
    if (parts[0] === 'profile') return { name: 'profile', params: query || '' };
    if (parts[0] === 'history') return { name: 'history', params: query || '' };
    if (parts[0] === 'd' || parts[0] === 'dashboard') return { name: 'dashboard', params: query || '' };
    // /b and /brand are shortlinks straight to the Dashboard's Design System tab.
    // Redirect (like /platform → /d) so mountDashboard reads ?tab=brand off the hash.
    if (parts[0] === 'b' || parts[0] === 'brand') {
      const q = query ? `${query}&tab=brand` : 'tab=brand';
      window.location.replace(`/#/d?${q}`);
      return { name: 'dashboard', params: q };
    }
    // /platform and /capabilities merged into the single Dashboard (#/d). Redirect
    // old links (and their deep-link flags) so bookmarks keep working - the flags
    // still resolve, since the dashboard's sections carry the same data-flag keys.
    if (parts[0] === 'platform' || parts[0] === 'capabilities') {
      window.location.replace(`/#/d${query ? `?${query}` : ''}`);
      return { name: 'dashboard', params: query || '' };
    }
    if (parts[0] === 'verify' || parts[0] === 'valid' || parts[0] === 'v') return { name: 'verify', params: query || '' };
    if (parts[0] === 'convert') return { name: 'convert', params: query || '' }; // on-device file converter
    if (parts[0] === 'compare') return { name: 'compare', params: query || '' };
    if (parts[0] === 'music') return { name: 'music', params: query || '' }; // the music generator
    if (parts[0] === 'prepare') return { name: 'prepare' };
    if (parts[0] === 'rebrand') return { name: 'rebrand', params: query || '' }; // renovate a deck (plan 274)
    if (parts[0] === 'data') return { name: 'data', params: query || '' }; // on-device spreadsheet viewer/editor
    if (parts[0] === 'start') return { name: 'start', params: query || '' }; // brand wizard
    if (parts[0] === 'multi') return { name: 'multi', params: query || '' }; // multi-edit (?s=slot,slot…)
    if (parts[0] === 'batch') return { name: 'pro', params: query || '' }; // /batch mode
    // The pre-2026-08-20 name for it. Left with no redirect at the rename, so every
    // old bookmark, docs recipe and `#/pro?s=…` "Edit as sheet" link fell through to
    // the gallery instead. Same redirect style as /platform → /d, query preserved
    // (a `?s=slot,slot` hand-off is the whole point of most of those links).
    if (parts[0] === 'pro') {
      window.location.replace(`/#/batch${query ? `?${query}` : ''}`);
      return { name: 'pro', params: query || '' };
    }
    if (parts[0] === 'learning') return { name: 'learning', params: query || '' };
    if ((parts[0] === 'p' || parts[0] === 'projects')) return { name: 'projects', folderId: parts[1] || null, params: query || '' };
    if (parts[0] === 'a' || parts[0] === 'assets') return { name: 'catalog', params: query || '' };
    // The view's spelling before it was renamed Assets (2026-09-26). Old bookmarks,
    // share links (`#/c?asset=…`) and docs recipes forward to #/a with the query
    // kept, the same way /pro forwards to /batch. The app never builds a #/c link.
    if (parts[0] === 'c' || parts[0] === 'catalog') {
      window.location.replace(`/#/a${query ? `?${query}` : ''}`);
      return { name: 'catalog', params: query || '' };
    }
    if (parts[0] === 'u' || parts[0] === 'utilities') return { name: 'utilities', params: query || '' }; // gallery filtered to the utility category
    if (parts[0] === 'lab') return { name: 'lab', params: query || '' }; // Colour Lab (?c=<any css colour>)
    if (parts[0] === 'pdf' || parts[0] === 'unpack') return { name: 'pdf', params: query || '' }; // Unpack - take a design file apart; #/unpack is canonical, #/pdf a kept alias for old shared links
    if (parts[0] === 'extract') return { name: 'extract', params: query || '' }; // Read and extract - blocks in reading order, bounded by pages and a budget
    if (parts[0] === 'script') return { name: 'script', params: query || '' }; // Script audio - the TTS writing surface
    if (parts[0] === 'ask') return { name: 'ask', params: query || '' }; // Ask Lolly - in-app help (?q=<question>)
    // In-app docs reader. #/docs/<slug> renders in the app's current locale; the explicit
    // #/docs/<lang>/<slug> form pins a language. Since plans/177 a page slug may carry its
    // folder (#/docs/create/using ↔ /info/create/using.html, #/docs/formats/svg ↔
    // /info/formats/svg/); folder names and locale codes never collide, so the first
    // segment after 'docs' classifies the form (lib/docs-paths.ts).
    // #/info is the site's own name for the same pages, with or without a slug.
    if (parts[0] === 'info') parts.splice(0, parts[1] ? 1 : 2, 'docs', ...(parts[1] ? [] : ['index']));
    if (parts[0] === 'docs' && parts[1]) {
      if (isDocsFolder(parts[1]) && parts[2]) {
        return { name: 'docs', lang: null, slug: `${parts[1]}/${parts[2]}`, params: query || '' };
      }
      if (parts[2] && isDocsFolder(parts[2]) && parts[3]) {
        return { name: 'docs', lang: parts[1], slug: `${parts[2]}/${parts[3]}`, params: query || '' };
      }
      return parts[2]
        ? { name: 'docs', lang: parts[1], slug: parts[2], params: query || '' }
        : { name: 'docs', lang: null, slug: parts[1], params: query || '' };
    }
    if (parts[0] === 'components') return { name: 'components', params: query || '' }; // the browsable component library
    // The specification browser. #/document-model is the contents, #/document-model/<slug>
    // one chapter, and the heading a link asked for rides as ?h= (a second '#' cannot ride
    // a hash route). An unknown slug is passed through, and the view names it.
    if (parts[0] === 'document-model') {
      const chapter = parts[1] && /^[a-z0-9-]+$/.test(parts[1]) ? parts[1] : null;
      return { name: 'document-model', slug: chapter, params: query || '' };
    }
    // The two halves of a private collab's ceremony (plan 100 section 6.1, section 11.25). These
    // paths are minted by components/collab-ceremony.ts's JOIN_ROUTE / REPLY_ROUTE - 
    // an invite link carries ?inv=<token>, a reply link ?ans=<token>. A test pins the
    // two spellings against each other so a renamed route cannot quietly orphan every
    // invite already sent.
    if (parts[0] === 'join') return { name: 'join', params: query || '' };
    if (parts[0] === 'join-reply') return { name: 'join-reply', params: query || '' };
    // Open a served .lolly (lib/open-route.ts decides which sources are allowed).
    if (parts[0] === 'open' && !parts[1]) return { name: 'open', params: query || '' };
    // A team session link (plan 74): #/team/<sessionId>, or a team project link,
    // #/team/project/<projectId> (slug 'project/<id>'). org/team-link.ts validates the id.
    if (parts[0] === 'task') return { name: 'team', slug: 'task/' + (parts[1] ?? '') };
    if (parts[0] === 'team') return { name: 'team', slug: parts[1] === 'project' ? `project/${parts[2] ?? ''}` : (parts[1] ?? ''), params: query || '' };
    // The gallery itself (#/?q=… keeps its query - the search field seeds from it),
    // and the fall-through for any unrecognised hash path.
    return { name: 'gallery', params: query || '' };
  }

  // The `/any-site/` shell (lib/any-site.ts) is the app root under a wider frame policy.
  const pathParts = appPathname().split('/').filter(Boolean);
  // /t/<id> is a tool's canonical address-bar URL (path form, so a copied link
  // carries the per-tool OG preview - see scripts/build-tool-og.ts); params ride in
  // the query string. Returned as a first-class tool route - NOT redirected to the
  // hash - so History-API back/forward to a /t/<id> entry re-mounts correctly. In
  // production the server serves the static OG stub at this exact path and the stub
  // bounces a human into #/tool/<id>, which mounts and then syncUrl rewrites the bar
  // back to /t/<id>; this branch is what re-mounts on client-side popstate to it.
  if (pathParts.length === 2 && pathParts[0] === 't') {
    if (isBareRebrandDeck(pathParts[1]!, window.location.search.slice(1))) return rebrandDeckRedirect('/#/rebrand?mode=keep');
    const intoView = retiredViewRoute(pathParts[1]!, window.location.search.slice(1));
    if (intoView) return retiredViewRedirect(`/${intoView}`);
    return { name: 'tool', toolId: canonToolId(pathParts[1]!), params: retiredToolParams(pathParts[1]!, window.location.search.slice(1)) };
  }
  // /p (Projects root) and /p/<folderId> deep links → redirect into the canonical
  // hash form so all in-app projects navigation stays hash-based (folders are private
  // profile data - no OG stub / first-class path needed, unlike /t/). Same redirect
  // style as /pro|/platform|/capabilities. Must precede the length===1 tool-shortcut
  // block so a bare /p isn't treated as a tool id.
  if (pathParts[0] === 'p' || pathParts[0] === 'projects') {
    window.location.replace(`/#/p${pathParts[1] ? '/' + pathParts[1] : ''}${window.location.search}`);
    return { name: 'projects', folderId: pathParts[1] || null, params: window.location.search.slice(1) };
  }
  if (pathParts.length === 1) {
    // /design is the Design tool's canonical vanity path - the one tool with a bare
    // top-level URL. Returned as a first-class tool route (NOT redirected), so the bar
    // stays `/design` the way /t/<id> stays put; syncUrl keeps it there via tool.ts's
    // TOOL_URL_BASE special-case, and vercel.json rewrites it to the tool's OG stub.
    if (pathParts[0] === 'design') {
      return { name: 'tool', toolId: 'design', params: window.location.search.slice(1) };
    }
    // /batch and /d are real routes; everything else is a tool shortcut. /pro is the
    // retired path spelling of /batch (renamed 2026-08-20) - without this it fell
    // through to /#/tool/pro and 404'd on a tool id that doesn't exist. /platform and
    // /capabilities are retired aliases that fold into the Dashboard.
    if (pathParts[0] === 'settings') {
      const params = window.location.search.slice(1);
      window.location.replace(`/#/settings${window.location.search}`);
      return settingsRoute(params);
    }
    if (pathParts[0] === 'batch' || pathParts[0] === 'pro') {
      window.location.replace(`/#/batch${window.location.search}`);
      return { name: 'pro', params: window.location.search.slice(1) };
    }
    if (pathParts[0] === 'd' || pathParts[0] === 'dashboard' || pathParts[0] === 'platform' || pathParts[0] === 'capabilities') {
      // Preserve any deep-link query (e.g. /platform?print) across the redirect,
      // like the hash-form branch and the tool-shortcut fallback below.
      window.location.replace(`/#/d${window.location.search}`);
      return { name: 'dashboard', params: window.location.search.slice(1) };
    }
    // /verify is canonical; /valid and the /v shortlink are aliases. Preserve the
    // query across the redirect (plan 171) - `/verify?src=…&check` links lost their
    // payload before, while the hash-form alias kept it.
    if (pathParts[0] === 'verify' || pathParts[0] === 'valid' || pathParts[0] === 'v') {
      window.location.replace(`/#/verify${window.location.search}`);
      return { name: 'verify', params: window.location.search.slice(1) };
    }
    // /start is the brand wizard, not a tool shortcut. Query preserved (plan 171):
    // `/start?area=color&seed=…` deep links dropped it before.
    if (pathParts[0] === 'start') {
      window.location.replace(`/#/start${window.location.search}`);
      return { name: 'start', params: window.location.search.slice(1) };
    }
    // /components is the browsable component library, not a tool shortcut - a bare
    // /components would otherwise fall through to /#/tool/components and 404.
    if (pathParts[0] === 'components') { window.location.replace(`/#/components${window.location.search}`); return { name: 'components', params: window.location.search.slice(1) }; }
    // The remaining view shortlinks that carry an OG share card (scripts/build-view-og.ts
    // → vercel.json rewrites them to a crawler-visible stub). In production a human never
    // reaches this branch - the stub bounces them into the hash route - but in dev, and on
    // any fall-through, these MUST resolve to their view rather than to /#/tool/<slug>,
    // which would 404 on a tool id that doesn't exist. Same contract as /pro and /start.
    const PATH_VIEWS: Record<string, { hash: string; route: Route }> = {
      history:   { hash: '#/history', route: { name: 'history', params: '' } },
      learning:  { hash: '#/learning', route: { name: 'learning', params: '' } },
      // '#/tools', not the bare '#/': the hash branch answers it with the gallery, and
      // an instance that opens members on Projects (org/index.ts) leaves it alone.
      gallery:   { hash: '#/tools', route: { name: 'gallery' } },
      tools:     { hash: '#/tools', route: { name: 'gallery' } },
      u:         { hash: '#/u',    route: { name: 'utilities' } },
      utilities: { hash: '#/u',    route: { name: 'utilities' } },
      a:         { hash: '#/a',    route: { name: 'catalog' } },
      assets:    { hash: '#/a',    route: { name: 'catalog' } },
      // The Assets view's old path spellings forward to the same place.
      c:         { hash: '#/a',    route: { name: 'catalog' } },
      catalog:   { hash: '#/a',    route: { name: 'catalog' } },
      lab:       { hash: '#/lab',  route: { name: 'lab' } },
      // Unpack: /unpack is canonical, /pdf a kept alias (old shared links).
      compare:   { hash: '#/compare', route: { name: 'compare' } },
      prepare:   { hash: '#/prepare', route: { name: 'prepare' } },
      // Rebrand (plan 274): a hand-typed /rebrand opens the view, never /#/tool/rebrand.
      rebrand:   { hash: '#/rebrand', route: { name: 'rebrand', params: '' } },
      unpack:    { hash: '#/unpack', route: { name: 'pdf' } },
      pdf:       { hash: '#/unpack', route: { name: 'pdf' } },
      profile:   { hash: '#/profile', route: { name: 'profile', params: '' } },
      // The rest of the frozen path vocabulary (plan 171, engine APP_PATH_WORDS):
      // every reserved word must resolve to its view rather than fall through to
      // /#/tool/<word> and 404 - these are plausible hand-typed addresses, and the
      // vocabulary is validator-enforced against tool ids, so nothing can claim them.
      script:      { hash: '#/script',  route: { name: 'script' } },
      ask:         { hash: '#/ask',     route: { name: 'ask' } },
      multi:       { hash: '#/multi',   route: { name: 'multi' } },
      convert:     { hash: '#/convert', route: { name: 'convert' } },
      data:        { hash: '#/data',    route: { name: 'data' } },
      docs:        { hash: '#/docs/index', route: { name: 'docs', lang: null, slug: 'index' } },
      join:        { hash: '#/join',    route: { name: 'join' } },
      'join-reply': { hash: '#/join-reply', route: { name: 'join-reply' } },
    };
    const view = PATH_VIEWS[pathParts[0]!];
    if (view) {
      const q = window.location.search;
      window.location.replace(`/${view.hash}${q}`);
      if (view.route.name === 'profile') return { name: 'profile', params: q.slice(1) };
      if (view.route.name === 'rebrand') return { name: 'rebrand', params: q.slice(1) };
      return { ...view.route, params: q.slice(1) } as Route;
    }
    // /b and /brand → the Dashboard's Design System tab (shortlinks, not tools).
    if (pathParts[0] === 'b' || pathParts[0] === 'brand') {
      const q = window.location.search ? `${window.location.search.slice(1)}&tab=brand` : 'tab=brand';
      window.location.replace(`/#/d?${q}`);
      return { name: 'dashboard', params: q };
    }
    window.location.replace(`/#/tool/${pathParts[0]}${window.location.search}`);
    return { name: 'gallery' };
  }

  return { name: 'gallery' };
}

// Only register the service worker in production builds. In dev it would cache
// /tools/ files, so a slow reload could serve a stale edit instead of the file
// just changed on disk. For the same reason dev also removes a worker left on
// this origin by a production build or a preview served on the same port:
// otherwise that worker keeps answering the dev server's requests with the
// files its own build cached, so the app runs code that is not on disk.
//
// On window.load, not at module top level (plans/155 Task 3.5): registering here
// used to start the SW install - and with it the whole precache - while the boot
// chunks and the first viewport's art were still downloading, so the install ate
// bandwidth from the paint it exists to make faster next time. Nothing about the
// FIRST load depends on the SW being registered early.
if ('serviceWorker' in navigator) {
  if (isTauriShell() || !import.meta.env.PROD) {
    // Native bundles already serve their files offline. A persisted PWA worker
    // can intercept the next WebView2 launch with a stale protocol handler. In
    // dev, see above.
    void navigator.serviceWorker.getRegistrations()
      .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
      .catch(() => {});
  } else {
    // Once the worker controls this page, it is handed the build files the page already
    // loaded, so the next visit finds them in its cache (lib/sw-boot-set.ts, plan 371).
    onWindowLoad(() => {
      navigator.serviceWorker.register('/sw.js')
        .then(() => import('./lib/sw-boot-set.ts'))
        .then(({ handOverBootSet }) => handOverBootSet(navigator.serviceWorker, document, () => performance.getEntriesByType('resource'), location.origin))
        .catch(() => {});
    });
  }
}


// ── Never a blank page: recover from a stale app shell ────────────────────────
// A cached shell one deploy behind points its lazy chunks (the router's
// `await import('./views/…')`) at content-hashes the new deploy removed, so the
// import 404s ("Failed to fetch dynamically imported module"). A reload boots on
// the fresh, network-first shell. Only unhandled app-chunk failures reach global
// recovery; handled preview imports and tool resources belong to their caller.
// When a reload cannot help, show a visible Reload card.
const CHUNK_RELOAD_KEY = 'lolly-chunk-reload-at';

// A visible, always-actionable fallback - the last-resort alternative to a blank
// container. Mirrors boot()'s error card (className 'error', a .btn Reload).
function showReloadCard(message?: string): void {
  viewFailed();
  const view = document.getElementById('view');
  if (!view) return;
  view.textContent = '';
  const wrap = document.createElement('div');
  wrap.className = 'error';
  const p = document.createElement('p');
  p.style.margin = '0 0 10px';
  p.textContent = message || 'This page needs a quick refresh to load the latest version.';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn';
  btn.textContent = 'Reload';
  btn.addEventListener('click', () => window.location.reload());
  wrap.append(p, btn);
  view.append(wrap);
  if (!isTauriShell() && navigator.onLine === false) window.addEventListener('online', () => window.location.reload(), { once: true });
}

let chunkRecovering = false;
function recoverFromStaleShell(): void {
  if (chunkRecovering) return; // A resource error and an unhandled rejection can co-fire.
  chunkRecovering = true;
  const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
  // Online and haven't just reloaded → one silent reload fixes the stale shell.
  if (!isTauriShell() && navigator.onLine !== false && Date.now() - last > 15_000) {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
    window.location.reload();               // page unloads; the flag stays set until it does
    return;
  }
  // Reload already tried (and didn't fix it) or we're offline → don't loop; show
  // the card so the user is never left on a blank page.
  showReloadCard();
  chunkRecovering = false;
}

if (import.meta.env.PROD) {
  installStaleShellRecovery(window, isTauriShell(), recoverFromStaleShell);
}

// The apps' web view opens no new tab and holds no instance session: links go to the
// system browser, and an instance's pictures are read with the person's sign-in.
if (isTauriShell()) {
  void import('./lib/web-links.ts').then(m => m.installWebLinks());
  void import('./lib/instance-image.ts').then(m => m.installInstanceMedia());
}
boot().catch(err => {
  console.error('Boot failed:', err);
  viewFailed();
  // A stale-shell chunk failure during boot recovers the same way navigation does - 
  // reload onto the fresh shell (or a visible Reload card), never a dead screen.
  if (import.meta.env.PROD && looksLikeChunkError(err)) { recoverFromStaleShell(); return; }
  void import('./lib/boot-error.ts').then(({ showBootError }) => showBootError(err))
    .catch(() => showReloadCard(err instanceof Error ? err.message : String(err)));
});
