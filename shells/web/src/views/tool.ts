import { navigateTo } from '../nav.ts';
import { protectDocumentUnload } from '../lib/document-unload.ts';
import { registerUpdateDocument, type UpdateDocument } from '../lib/update-work-state.ts';
import { registerAssetPlacer } from '../lib/asset-placer.ts';
import { showUnsavedDialog } from './tool-leave-dialog.ts';
import { discardUnsavedWork } from './tool-leave.ts';
// SPDX-License-Identifier: MPL-2.0
/**
 * Tool view - mounts one tool.
 *
 * Lifecycle:
 *   1. loadTool() fetches manifest + template + hooks from the catalog
 *   2. createRuntime() spins up the engine with the host bridge
 *   3. We render input controls from runtime.getModel() and the template
 *      output from runtime.getHydrated()
 *   4. Input changes → runtime.setInput() → subscribed callback re-renders
 *   5. Action buttons call runtime.export() / host.clipboard / host.state
 */

// View-scoped stylesheets - Vite emits these as async CSS chunks loaded WITH this
// lazy view, instead of render-blocking the gallery/catalog landing (see app.css).
import { parseEditorState } from '../lib/editor-state.ts';
import { publishSiteTool } from '../lib/site-tools-context.ts';
import { publishChatEdits } from '../lib/chat-edits/surface.ts';
import { inputParamIds } from '../lib/tool-url-state.ts';
import '../styles/parts/panel.css';
import '../styles/parts/tool.css';
import '../styles/parts/editor.css';
import '../styles/parts/design-topbar.css';
import '../styles/parts/contextual-actions.css';
import '../styles/parts/design-navigator.css';
import '../styles/parts/design-slides.css';
import '../styles/parts/design-inspector.css';
import '../styles/parts/design-guides.css';
import '../styles/parts/document.css';
import '../styles/parts/deck-editor.css';
import '../styles/parts/tool-chrome.css';
import '../styles/parts/stage-kit.css';
import '../styles/vendor-flatpickr.css';
import { presentApis } from '@lolly-tools/core/host-v1';
import { loadTool } from '@lolly/engine';
import { consumeTeamSessionOrigin, releaseTeamSessionOrigin, teamDesignRules } from '../org/team-session-origin.ts';
import { MountLifecycle } from '../lib/mount-lifecycle.ts';
import { publishToolReady } from '../lib/tool-ready.ts';
import { mountDocumentScope } from '../lib/document-scope.ts';
import { getToolIntegrity } from '../catalog/integrity.ts';
import { getInstanceBase, toolsAreBundled } from '../lib/instance.ts';
import { workspaceAppUrl } from '../lib/instance-probe.ts';
import { leftToBrowserNow, rememberedOfferedTools, workspaceToolUrl } from '../lib/workspace-tools.ts';
import { installedFetchFile, isToolInstalled } from '../lib/installed-tools.ts';
import { makeFetchFile } from '../bridge/tool-loader.ts';
import type { designOutcome } from './design-workspace.ts';
import { escape, safeHref } from '../utils.ts';
import { capabilityLabel, toolSupport } from '../capabilities.ts';
import { currentLang, docsAppHref, t, tRaw } from '../i18n.ts';
import { loadExportPrefs } from '../lib/export-prefs.ts';
import { createShutter } from '../lib/shutter.ts';
import { exportSizeDriver } from './export-size.ts';
import { exportFormatDriver } from './export-format.ts';
import type { historyParticipation } from './tool-revision-history.ts';
import type { ToolManifest } from '../../../../engine/src/loader.js';
import type { BarSeq, ExportExperience, ToolRuntime, ViewEl, WebToolHost } from './tool/shared.ts';
import { readToolDocument } from './tool/shared.ts';
import type { ToolViewCtx } from './tool/context.ts';
import { historyOps } from './tool/history.ts';
import { designSystemOps } from './tool/design-system.ts';
import { stageLayoutOps } from './tool/stage-layout.ts';
import { exportingOps } from './tool/exporting.ts';
import { sessionOps } from './tool/session.ts';
import { presentationOps } from './tool/presentation.ts';
import { canvasObjectsOps } from './tool/canvas-objects.ts';
import { popoversOps } from './tool/popovers.ts';
import { renderOps } from './tool/render.ts';
import { setupOps } from './tool/setup.ts';
import { openDocumentOps } from './tool/open-document.ts';
import { stageKitOps } from './tool/stage-kit.ts';
import { releasePageWatch } from '../lib/page-fallback-watch.ts';
import { restoreRenderFocusOnArrival } from './tool-render-mode.ts';
import { captureNeutralPinned } from '../lib/capture-neutral.ts';
import { isIframeMode } from '../lib/iframe-mode.ts';
export type { IdentityStatus, EmbedDescribe, WebToolHost, ToolRuntime, PanelEl, PrintMarks, ExportDefaults, ActionsApi, ExportExperience, RunExportOpts } from './tool/shared.ts';


// The Design editor's three chrome columns (plan 179 M1-M3). Their modules import no CSS
// of their own - so they stay mountable in a node test - and ride this lazy tool chunk.


// The one declaration of the export bar's audio selection shape (mix-in bed
// incl.) - see bridge/audio-envelope.ts; ExportOpts references it too.


// The acquisition seam only (plan 100 section 5) - a registry with no runtime imports of
// its own. The presence stack it gates (session, pill, rings, cursors) is reached
// through one `import()` inside the guarded block below, so a build that ships no
// transport never fetches that chunk: a collab is lazy chrome that must cost a
// single-player build nothing (collab-pill.ts's own rule; the neuro-dock/
// music-player pattern).

// The three one-shot hand-offs a live collab arms BEFORE this view is entered
// (lib/collab-live-mount.ts, plan 100 section 6.2a/section 11.17). Statically imported, and that
// costs a single-player build NOTHING extra: `main.ts` already imports this module on
// the boot path for `installLiveCollabMount()`, so it is in the entry chunk either way
// - unlike the presence composition, which stays behind the guard's `import()`. All
// three are inert (a comparison and a null) for every mount that is not a collab.

// The fourth such hand-off, and the smallest: which TEAM session this mount was opened
// from, when it was opened from one (org/team-session-origin.ts, plans/100 section 7). A leaf
// with no imports of its own - module state, no network, no DOM - so a build with no
// control plane pays two function calls and nothing else.


// Above AUTO_PACK_MIN the address bar and Share dialog switch to the packed `z=` form
// (when shorter); the cost model owns that threshold so nothing drifts from syncUrl.


 // flatpickr base CSS in the `vendor` cascade layer (see that file)

// Type-only imports (erased at build). The `@lolly/engine` barrel re-exports
// values but not these type-only names, so they come straight from the engine
// internals - resolved by the bundler through the `.js` specifier convention.


// The input + actions subsystems live in sibling modules (verbatim split of this
// file). They only `import type` back from here, so these value imports don't cycle.


export type { ExportUnscaled } from './tool-action-helpers.ts';
/** A flatpickr-enhanced input carries its instance for teardown. */
export interface FlatpickrHost extends HTMLInputElement {
  _flatpickr?: { destroy(): void; altInput?: HTMLInputElement };
}

/** Session-only metadata that belongs beside `__export_*`, never in tool inputs. */
export interface ActionsExperience extends Partial<ReturnType<typeof historyParticipation>> {
  current?: () => ExportExperience;
  /** A full-document render for downloads when the editor shows one page. */
  exportDocument?: () => Promise<{ canvas: HTMLElement; runtime: ToolRuntime; destroy(): void } | undefined>;
  sessionMeta?: () => Record<string, unknown>;
  /** Open the document "Save as" dialog - the same one the render pill opens. */
  openSaveAs?: () => void;
  /** This mount provides the portable .lolly vehicle and inline Share controls. */
  portable?: boolean;
  historyBase?: import('../bridge/revision-records.ts').RevisionCursor;
}

export async function mountTool(
  viewEl: ViewEl,
  host: WebToolHost,
  toolId: string,
  urlParams: string | null | undefined
): Promise<void> {
  const tview = {} as ToolViewCtx;
  try {
    await mountToolInto(tview, viewEl, host, toolId, urlParams);
  } catch (e) {
    // A mount that throws ends on the router's Reload card, and the "Opening…" card of a
    // saved-document open must not stay up over that Reload card.
    tview.openCard?.close();
    throw e;
  }
}

/**
 * Start fetching, all at once, the lazy modules every tool mount goes on to import one
 * after another. Each later `await import(...)` then finds its module already loaded or
 * in flight, so a cold open pays roughly one round trip for the set instead of one per
 * step (a direct link to a tool measured about twenty in a row before this). Every
 * entry here is imported again, unconditionally, by the mount itself; nothing is
 * awaited, and a failure is left for that later import to report.
 */
export async function warmMountModules(): Promise<void> {
  await Promise.all([
    import('../lib/installed-tools.ts'),
    import('../lib/template-source.ts'),
    import('../lib/template-ref.ts'),
    import('../lib/user-templates.ts'),
    import('../lib/emoji-runtime-style.ts'),
    import('../bridge/production-observer.ts'),
    import('../bridge/tool-apis.ts'),
    import('../../../../engine/src/emoji-pack.ts'),
    import('../../../../engine/src/color-face.ts'),
    import('./anim-transport.ts'),
    import('./framing-overlay.ts'),
    import('./export-share.ts'),
    import('../lib/rules-entrypoints.ts'),
    import('./session-rules.ts'),
    import('../lib/rules-launch.ts'),
  ]);
}

async function mountToolInto(
  tview: ToolViewCtx,
  viewEl: ViewEl,
  host: WebToolHost,
  toolId: string,
  urlParams: string | null | undefined
): Promise<void> {
  tview.openCard = null;
  void warmMountModules().catch(() => { /* the mount's own import reports a failure */ });
  tview.history = historyOps(tview);
  tview.designSystem = designSystemOps(tview);
  tview.stageLayout = stageLayoutOps(tview);
  tview.exporting = exportingOps(tview);
  tview.session = sessionOps(tview);
  tview.presentation = presentationOps(tview);
  tview.popovers = popoversOps(tview);
  tview.canvasObjects = canvasObjectsOps(tview);
  tview.render = renderOps(tview);
  tview.setup = setupOps(tview);
  tview.openDocument = openDocumentOps(tview);
  tview.stageKit = stageKitOps(tview);
  tview.stageKitHandle = null;
  tview.controlsSheet = null;
  tview.refreshViewControls = null;
  tview.viewEl = viewEl;
  tview.host = host;
  tview.toolId = toolId;
  tview.urlParams = urlParams;
  tview.launchQuery = urlParams ?? null;

  // FIRST, and before any early return: the Team-projects open stashed the instance's id
  // for the session it is navigating into, and that stash is bounded by "the next mount
  // spends it" - so a mount that 404s or fails to load must spend it too, or an unrelated
  // later mount of the same tool would inherit it. Returns the origin, but the module
  // holds it for this mount (released in _cleanup), so nothing is threaded through the
  // view. Null for every mount that is not a team-session open, which is nearly all.
  //
  // SPENDING IS NOT THE WHOLE JOB, and this is the half that is easy to lose: a matching
  // consume also PROMOTES the origin to the module's live slot, and the only release is
  // in `_cleanup` - which is not assigned until ~1500 lines below, once the mount is
  // fully built. Every abandoned mount between here and there (a 404, an offline load, a
  // validation failure, a capability this shell cannot fulfil) therefore used to leave an
  // origin live with nothing to release it: `navigate()` calls `view._cleanup?.()` and
  // this view had given it none, so the id survived until some later mount of a DIFFERENT
  // tool cleared it - and in the meantime the Share dialog over an unrelated LOCAL session
  // of the SAME tool read it and keyed a work collab on a stranger's session. That is
  // exactly the "present and wrong" id `org/team-session-origin.ts` exists to prevent
  // (its rule 3), so each of those paths releases before it returns, and
  // `views/tool-team-origin.test.ts` fails if a new one forgets to.
  const teamOrigin = consumeTeamSessionOrigin(toolId);
  const mountLifecycle = new MountLifecycle({
    onDisposeError: (name, error) => console.error(`[tool] ${name} teardown:`, error),
  }); tview.mountLifecycle = mountLifecycle;

  // A sideloaded tool (installed from a .lolly) lives in a device-local bucket, not the
  // catalog. When one is installed it loads from that bucket with NO signed-catalog
  // integrity check - the recipient's catalog has no authority over it, and its bytes
  // were verified at import (lib/installed-tools.ts). Resolved before the existence check
  // so a deep link to an installed tool is never 404'd for being absent from the catalog.
  const installed = await isToolInstalled(toolId).catch(() => false); tview.installed = installed;

  // If the catalog is loaded, do a fast existence check before fetching anything.
  const catalog = (window as Window & { __toolIndex?: { tools?: { id: string }[] } }).__toolIndex; tview.catalog = catalog as ToolViewCtx['catalog'];
  if (!installed && (await leftToBrowserNow(toolId) || (catalog?.tools && !catalog.tools.some((t) => t.id === toolId)))) {
    mount404(viewEl, toolId, teamOrigin?.sessionId);
    releaseTeamSessionOrigin();
    return;
  }

  const requestedSlot = new URLSearchParams(urlParams || '').get('slot');
  const savedPin = requestedSlot && installed ? (await host.state.load(requestedSlot) as { __toolArtifact?: string } | null)?.__toolArtifact : undefined;
  const { getInstalledTool } = await import('../lib/installed-tools.ts');
  const selectedRevision = installed ? await getInstalledTool(toolId, typeof savedPin === 'string' ? savedPin : undefined) : null;
  const fetchFile = installed ? installedFetchFile(toolId, typeof savedPin === 'string' ? savedPin : selectedRevision?.artifactDigest) : makeFetchFile(toolId); tview.fetchFile = fetchFile;

  // Defer the loading screen so prefetched tools don't flash the gallery out.
  // The gallery stays visible until the tool is ready (or 400ms passes).
  const loadingTimer = setTimeout(() => {
    viewEl.innerHTML = `<p class="loading">${t('Loading…')}</p>`;
  }, 400); tview.loadingTimer = loadingTimer;

  // tview.tool: assigned later
  try {
    // The loader takes a plain fetchFile with no abort handle, so a hung request
    // would leave an infinite "Loading…". Guard the whole load with a timeout that
    // rejects with a network-shaped error, so it flows through the SAME offline /
    // recoverable branch below (the Retry + "Browse all tools" card) as any other
    // fetch failure - no separate error path.
    const LOAD_TIMEOUT_MS = 15000;
    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      loadTimer = setTimeout(
        () => reject(new Error('Failed to fetch tool - network timeout')),
        LOAD_TIMEOUT_MS
      );
    });
    try {
      tview.tool = await Promise.race([
        loadTool(toolId, fetchFile, {
          lang: currentLang(),
          integrity: installed ? undefined : ((await getToolIntegrity()) ?? undefined),
          trustClass: installed ? 'sideloaded-consented' : undefined,
        }),
        timeout,
      ]);
      if (teamOrigin?.hasDesignRules) tview.teamDesignRules = await Promise.race([teamDesignRules(teamOrigin), timeout]);
      if (selectedRevision?.artifactDigest) tview.tool.artifactDigest = selectedRevision.artifactDigest;
    } finally {
      clearTimeout(loadTimer);
    }
    clearTimeout(loadingTimer);
  } catch (e) {
    clearTimeout(loadingTimer);
    const err = e as { message?: string; validationErrors?: { path: string; message: string }[] };
    if (err.message === 'tool-not-found') {
      mount404(viewEl, toolId);
      releaseTeamSessionOrigin();
      return;
    }
    const errs = err.validationErrors?.length
      ? `<ul class="error-list">${err.validationErrors
          .map((ve) => `<li><code>${escape(ve.path)}</code> - ${escape(ve.message)}</li>`)
          .join('')}</ul>`
      : '';
    if (teamOrigin?.hasDesignRules && !err.validationErrors?.length) {
      const panel = document.createElement('div');
      panel.className = 'error';
      const message = document.createElement('p');
      message.textContent = tRaw('The team document could not be opened.');
      const reopen = document.createElement('a');
      reopen.className = 'btn';
      reopen.href = '#/team/' + encodeURIComponent(teamOrigin.sessionId);
      reopen.textContent = tRaw('Reopen team document');
      panel.append(message, reopen);
      viewEl.replaceChildren(panel);
      releaseTeamSessionOrigin();
      return;
    }
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (
      !err.validationErrors?.length &&
      (offline || /fetch|network|load|failed to fetch/i.test(String(err.message || '')))
    ) {
      // Offline-first PWA: a network load failure should be recoverable, not a raw dead-end.
      viewEl.innerHTML =
        `<div class="error"><strong>${offline ? t('You’re offline') : t('Couldn’t load this tool')}</strong>` +
        `<p>${offline ? t('Reconnect, then try again.') : t('Check your connection, then retry.')}</p>` +
        `<div class="error-actions" style="margin-top:12px;display:flex;gap:8px;justify-content:center">` +
        `<button class="btn" data-retry>${t('Retry')}</button><a class="btn" href="/#/tools">${t('Browse all tools')}</a></div></div>`;
      viewEl.querySelector('[data-retry]')?.addEventListener('click', () => location.reload());
      releaseTeamSessionOrigin();
      return;
    }
    viewEl.innerHTML = `<div class="error"><strong>${escape(err.message)}</strong>${errs}</div>`;
    releaseTeamSessionOrigin();
    return;
  }

  // Guard direct links: if the tool needs a capability this shell can't fulfil,
  // show the right panel instead of mounting it into a broken state - on a
  // Chromium browser a capture tool offers the extension ('install'); otherwise
  // "desktop only" ('unavailable').
  const sup = toolSupport(tview.tool.manifest, tview.host.capabilities, presentApis(tview.host)); tview.sup = sup;
  // A capture tool on a Chromium browser without the extension: MOUNT it anyway.
  // url-shot's visual composer + recipe output need no capture - only EXPORT does -
  // so a full-screen gate would hide a core authoring surface. Mount the tool and
  // steer to the extension/desktop for the actual capture with a dismissible banner
  // (below). A genuinely unavailable capability (non-Chromium, or a non-capture
  // need) still can't run here at all.
  const captureHint = sup.status === 'install'; tview.captureHint = captureHint;
  // `mountUnavailable` renders a card and installs no `_cleanup`, so the origin is let go
  // here rather than at a teardown that will never run (see the consume above). This is
  // the reachable case, not a theoretical one: a team session of a `capture` tool opened
  // on Safari or Firefox lands exactly here, and `openTeamSession` arms the stash without
  // consulting capabilities.
  if (sup.status === 'unavailable') {
    mountUnavailable(viewEl, tview.tool.manifest, sup.unmet);
    releaseTeamSessionOrigin();
    return;
  }

  // A saved document (Projects, Home, an opened .lolly) gets the "Opening…" card from
  // here to its laid-out first paint, with Cancel (views/tool/open-document.ts). Each
  // awaited step below is followed by a check, so a stopped open unwinds at the next one.
  tview.openDocument.begin(requestedSlot);

  await tview.setup.guardNetworkAndSeed();
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
  tview.refreshDesignExperience = (_pickDefault = false): void => {
    /* armed after the export panel mounts */
  };
  tview.syncDesignIntentChrome = (): void => {
    /* armed with the Design top bar */
  };
  tview.applyDesignIntentLayout = (_outcome: ReturnType<typeof designOutcome>): void => {
    /* armed with editor chrome */
  };

  await tview.setup.seedDirect();
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
  tview.poseTemplate = (): void => {};

  // The runtime is created here and the tool's onInit runs inside it, up to its budget:
  // the longest step of a large open, so a Cancel does not wait for it to end.
  tview.openDocument.phase('pages');
  if (!(await tview.openDocument.race(tview.setup.templatePick()))) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
  tview.openDocument.phase('editor');

  tview.setup.documentSurface();
  tview.revisionChanged = (): void => {};
  tview.applyingHistory = false;
  tview.historyControls = null; // ↶/↷ buttons - header pair, or the editor's toolbar pair (set on mount)
  tview.historyToastEl = null;
  // tview.historyToastTimer: assigned later
  const baseSetInput = tview.runtime.setInput.bind(tview.runtime); tview.baseSetInput = baseSetInput;
  // Expose the UNWRAPPED setter on the runtime so other scopes (notably renderActions'
  // programmatic width/height px-sync) can set inputs without the change landing in the
  // undo history. baseSetInput itself is local to mountTool; this is the shared handle.
  tview.runtime.setInputNoHistory = baseSetInput;

  tview.setup.wrapSetInput();

  tview.setup.stableRowIds();

  tview.history.wireHistory();

  await tview.stageLayout.wireSidebar();
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }

  tview.stageLayout.wireFilmstrip();
  window.addEventListener('lolly:design-system-changed', tview.designSystem.onDesignSystemChanged);

  // Export shutter: a canvas camera-iris that closes over the whole stage so the
  // brief full-res resize during export (the "shake") is never seen, then opens.
  // The mechanism, tuning and frame budget live in lib/shutter.ts.
  const shutter = createShutter(tview.stageEl); tview.shutter = shutter;

  tview.setup.wireActionsPanel();

  // Canonical address-bar URL for this open tool: the path form /t/<id> (so a copied
  // link carries the per-tool OG preview - see scripts/build-tool-og.ts). All in-tool
  // URL writers (syncUrl, updateFullParam) build on this; the bar is rewritten from
  // the boot-time #/tool/<id> hash to this on the first syncUrl.
  // The Design tool owns the bare vanity path `/design` (main.ts parseRoute returns it as
  // a first-class route); keep the bar there instead of rewriting it to /t/design.
  const TOOL_URL_BASE = toolId === 'design' ? '/design' : `/t/${toolId}`; tview.TOOL_URL_BASE = TOOL_URL_BASE;

  tview.stageLayout.wireStageZoom();
  // (Re)size #tool-canvas to the current page strip and re-fit. Only fires when the
  // strip dimensions actually change (page count / size), so an ordinary box edit
  // never resets the view.
  tview.prevStripKey = '';
  if (tview.pagesMode) tview.stageLayout.syncStrip();

  await tview.stageLayout.wireCanvas();
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }

  // ── Wire up ───────────────────────────────────────────────────────────────

  // A size-style select (its options carry width/height) sets the export size, so
  // the chosen badge/page size actually prints at that size. Seed the export-bar
  // defaults from the initially-selected option (URL / saved state still win).
  const sizeDriver = exportSizeDriver(tview.tool.manifest); tview.sizeDriver = sizeDriver;
  const sizeDims = sizeDriver
    ? sizeDriver.dims[String(tview.runtime.getModel().find((i) => i.id === sizeDriver.id)?.value)]
    : null; tview.sizeDims = sizeDims;
  // A mode-style select (its options carry `formats`) narrows the export format bar
  // to the selected option's formats - a vector effect offers svg/pdf/emf, a raster
  // one only png/jpg - while render.formats stays the union. Applied on mount and on
  // every change of the driving input, below (mirrors sizeDriver).
  const formatDriver = exportFormatDriver(tview.tool.manifest); tview.formatDriver = formatDriver;
  // tview.lastFmtDriveVal: assigned later

  // L3 (plans/163) - the format and size of the last successful download of THIS tool,
  // if there was one. Read here, at the same point in the mount as the saved session, so
  // the panel is built once with the final values. It fills only what nothing else
  // supplied: everything explicit is already in the literal below, and mergeExportPrefs
  // never overwrites it (see lib/export-prefs.ts for the precedence rule).
  const rememberedExport = await loadExportPrefs(tview.host, toolId).catch(() => null); tview.rememberedExport = rememberedExport;

  tview.exporting.resolveExportFormat();
  // Seed from the params this mount was routed with (form-agnostic - works whether the
  // bar arrived as /t/<id>?… or #/tool/<id>?…) so shared/bookmarked links survive the
  // first subscribe callback.
  const dirtyParams = inputParamIds(tview.urlParams || '', tview.runtime.getModel()); tview.dirtyParams = dirtyParams;
  // Monotonic guard shared by every address-bar writer (syncUrl AND shrinkUrl). It's
  // bumped on EVERY bar write, so any later write invalidates an in-flight async pack
  // - a stale pack from an earlier (larger) state can never clobber a newer bar. A
  // holder object (not a bare `let`) so the module-level shrinkUrl can share it.
  const barSeq: BarSeq = { v: 0 }; tview.barSeq = barSeq;
  tview.mountLifecycle.add('URL packing', () => { barSeq.v++; });
  // The canvas's fallback font families (tool/render.ts notePagePainted) go when it does.
  { const pageRoot = tview.contentEl; tview.mountLifecycle.add('page fallback fonts', () => releasePageWatch(pageRoot)); }

  tview.setup.mountActions();

  tview.setup.wireBulkRows();

  await tview.session.wireLiveEditing();
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
  const { mountRulesEntrypoints } = await import('../lib/rules-entrypoints.ts');
  tview.mountLifecycle.add('site tool context', publishSiteTool({ tool: tview.tool, host: tview.host,
    model: () => tview.runtime.getModel(),
    setInput: async (id, value) => { await tview.runtime.setInput(id, value); tview.session.markUserDirty(id); },
    notices: () => tview.runtime.getNotices(),
    communication: () => tview.runtime.communication, slot: () => tview.slot, folder: () => tview.fileIntoFolder,
    readOnly: () => tview.collabHandle?.role === 'observer', current: () => !tview.mountLifecycle.disposed && !tview.openDocument.stopped(),
  }));
  if (toolId !== 'design' && !tview.isPresent && !isIframeMode()) tview.mountLifecycle.add('chat edits', publishChatEdits({ load: () => import('./tool/chat-edits.ts').then(m => m.toolChatEdits(tview)) }));
  tview.mountLifecycle.add('rules entry points', mountRulesEntrypoints(tview.runtime, tview.viewEl.querySelector('#tool-inputs'), () => tview.actionsApi?.sessionState?.() || {}, tview.host, tview.session.markUserDirty));
  const { mountToolInputComments } = await import('./tool-input-comments.ts');
  tview.mountLifecycle.add('input comments', mountToolInputComments({
    toolId,
    toolName: tview.tool.manifest.name || toolId,
    inputsEl: tview.viewEl.querySelector<HTMLElement>('#tool-inputs'),
    stageEl: tview.stageEl,
    collaborating: !!tview.collabHandle,
    host: tview.host,
    sessionId: () => tview.slot ?? null,
  }));
  if(tview.canvasEl) {
    const {openPendingRules}=await import('./session-rules.ts');
    const closeRules=await openPendingRules({tool:tview.tool,runtime:tview.runtime,host:tview.host,canvas:tview.canvasEl,size:{width:tview.nativeW,height:tview.nativeH},saveMaster:()=>{void tview.openSaveAs?.();}});
    if(closeRules)tview.mountLifecycle.add('session rules',closeRules);
    if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
  }

  tview.setup.wireBackPill();

  tview.stageLayout.wireCanvasEditor();
  const workspaceView = tview.viewEl as ViewEl & { _applyWorkspace?: (params: string) => boolean };
  workspaceView._applyWorkspace = params => {
    const flags = new URLSearchParams(params);
    const ui = (window as Window & { lolly?: { ui?: { apply(state: unknown): void } } }).lolly?.ui;
    if (!ui && !tview.stageZoom) return false;
    const state = parseEditorState(flags);
    ui?.apply({ v: 1, sel: state.select ?? [], t: state.playhead, panel: state.panel, page: state.page, timeline: state.timeline });
    try { if (flags.has('_view')) tview.stageZoom?.applyView(JSON.parse(flags.get('_view')!)); } catch { /* unreadable viewport */ }
    return true;
  };
  tview.mountLifecycle.add('workspace route', () => { delete workspaceView._applyWorkspace; });


  tview.render.wirePreview();

  tview.render.wireRenderLoop();

  await tview.setup.mountLiveControls();
  // This mount replaced one because the input its render settings follow changed
  // (views/tool-render-mode.ts). That change is an edit, the address is written from
  // the inputs the person changed in either mount, and focus goes back to the control
  // they were on, now that the inputs are drawn.
  if (tview.renderMount) {
    for (const id of tview.renderMount.edited) tview.dirtyParams.add(id);
    tview.session.markUserDirty(tview.tool.manifest.render.when?.input);
    tview.revisionChanged();
    tview.session.syncUrl();
    restoreRenderFocusOnArrival(viewEl, () => tview.inputsEl, tview.renderMount.focusInput);
  }
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }

  // Emoji (plans/252): last, because it seeds from the link, the saved session
  // and the profile in that order, and both of the first two are only settled
  // once everything above has run.
  await tview.setup.wireEmojiSection();
  if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
  if (toolId === 'darkroom') {
    const { wirePhotoPresetImport } = await import('./adobe-preset-import.ts');
    if (tview.openDocument.stopped()) { releaseTeamSessionOrigin(); return tview.openDocument.abandon(); }
    wirePhotoPresetImport(tview);
  }
  void tview.openDocument.finish();
  const stopReady = publishToolReady({ toolId, view: viewEl, collaborating: !!tview.collabHandle,
    unsaved: () => tview.userHasMadeChanges });
  // Where the document belongs (lib/document-scope.ts): the scope chip, and what Save and
  // a Leave mean for a document from a team project. Dormant without a workspace.
  const stopScope = mountDocumentScope({ toolId, view: viewEl,
    document: () => readToolDocument(tview.runtime, tview.actionsEl, tview.tool.manifest),
    unsaved: () => tview.userHasMadeChanges && !tview.exportedSinceEdit,
    saveOnDevice: async () => (await tview.actionsApi?.save?.(null, { device: true })) === true });
  let durable = { pending: 0, message: '' };
  const stopDurable = tview.collabHandle?.saveIn?.subscribe(state => { durable = state; });
  let updateSaveFailed = false;
  let updateDiscarded = false;
  const updateDocument: UpdateDocument = {
    saveFailed: () => updateSaveFailed,
    recover: async () => {
      const { makeLollyVehicle } = await import('./tool-lolly-vehicle.ts');
      const vehicle = makeLollyVehicle(tview.host, toolId, tview.tool.manifest, tview.actionsApi?.sessionState, tview.canvasEl);
      if (vehicle) { const copy = await vehicle.build({}); await vehicle.save(copy.blob, copy.filename); }
    },
    unsaved: () => !updateDiscarded && tview.userHasMadeChanges && !tview.exportedSinceEdit,
    busy: () => !!tview.actionsEl?.querySelector('[aria-busy="true"]'),
    // An update reloads the app next, which takes the canvas away as leaving does.
    save: async () => (await tview.actionsApi?.save?.(null, { leaving: true })) === true,
    discard: async () => {
      await discardUnsavedWork({ host: tview.host, controller: tview.actionsApi?.history, slot: () => tview.actionsApi?.getSlot?.() ?? null });
      updateDiscarded = true;
      navigateTo('#/p');
    },
    flush: async () => { await tview.actionsApi?.history?.flush(); return updateDiscarded || (!durable.pending && (tview.collabHandle?.saveIn?.settled?.() ?? true)); },
  };
  updateDocument.choose = () => new Promise(resolve => showUnsavedDialog(
    async () => { document.body.inert = true; try { const saved = await updateDocument.save(); updateSaveFailed = !saved; resolve(saved); } catch { updateSaveFailed = true; resolve(false); } },
    () => { document.body.inert = true; void updateDocument.discard().then(() => resolve(true), () => { updateSaveFailed = true; resolve(false); }); },
    undefined, () => resolve(false)));
  const stopUpdate = registerUpdateDocument(updateDocument);
  const stopUnload = protectDocumentUnload(window, viewEl,
    () => tview.hasInputs && !tview.leavingWithoutSaving && updateDocument.unsaved());
  // An asset chosen on the shelf fills a picture slot here: the one the person last
  // used, else the first that takes this kind of asset. Lolly Design registers its own
  // placer after this one, and places on the canvas.
  let lastAssetInput: string | null = null;
  const noteAssetInput = (event: Event): void => {
    const id = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-input-id]')?.dataset.inputId;
    if (id && tview.runtime.getModel().some(input => input.id === id && input.control === 'asset-picker')) lastAssetInput = id;
  };
  viewEl.addEventListener('focusin', noteAssetInput);
  const unregisterPlacer = tview.designChrome ? () => {} : registerAssetPlacer(
    (ref) => {
      const takes = (input: { assetType?: string }): boolean => {
        const kind = input.assetType ?? 'any';
        return kind === 'any' || kind === ref.type || kind === 'image' && (ref.type === 'raster' || ref.type === 'vector');
      };
      const slots = tview.runtime.getModel().filter(input => input.control === 'asset-picker' && takes(input));
      const slot = slots.find(input => input.id === lastAssetInput) ?? slots[0];
      if (!slot) return { ok: false };
      tview.runtime.setInput(slot.id, ref);
      tview.session.markUserDirty(slot.id);
      return { ok: true, label: slot.label ?? slot.id };
    },
    {
      editTool: async (toolUrl, mode = 'insert') => {
        const { openEmbedEditor } = await import('./tool-inputs.ts');
        return openEmbedEditor(tview.host, { editUrl: toolUrl, slotLabel: t('image'), mode });
      },
    },
  );
  const utilityHost = tview.sidebarEl?.querySelector<HTMLElement>('.sidebar-body') ?? null;
  if (!tview.designChrome && !tview.documentLayout && !tview.deckLayout && !tview.tool.manifest.designTool && utilityHost && !tview.isPresent && !isIframeMode() && !captureNeutralPinned()) {
    mountUtilityContextualBar(tview, utilityHost);
  }
  const cleanup = viewEl._cleanup;
  viewEl._cleanup = () => {
    // A connected-session remount leaves the old DOM in place while hydrating.
    // Remove its content from paint before chrome teardown resets the camera.
    if (tview.designChrome && tview.canvasEl) tview.canvasEl.style.visibility = 'hidden';
    stopReady();
    stopScope();
    stopUnload();
    stopUpdate();
    unregisterPlacer();
    viewEl.removeEventListener('focusin', noteAssetInput);
    stopDurable?.();
    cleanup?.();
  };
}

/**
 * Mount the same progressive contextual controls, safe play, and local How do I
 * on non-Design tools/utilities (Plan 424 second-tool parity). Reads real
 * declared inputs from the runtime model and previews via non-persisting
 * `setInputNoHistory` without pushing undo history or dirtying saved work.
 */
function mountUtilityContextualBar(tview: ToolViewCtx, stageEl: HTMLElement): void {
  const { viewEl, runtime, mountLifecycle } = tview;
  void import('./tool/contextual-actions-mount.ts').then(({ createUtilityRuntimeBridge, mountUtilityContextualActions }) => {
    if (!viewEl.isConnected || mountLifecycle.disposed) return;
    const bridge = createUtilityRuntimeBridge(
      {
        getModel: () => runtime.getModel(),
        setInput: (id, val) => runtime.setInput(id, val as Parameters<typeof runtime.setInput>[1]),
        setInputNoHistory: runtime.setInputNoHistory
          ? (id, val) => runtime.setInputNoHistory?.(id, val as Parameters<typeof runtime.setInput>[1])
          : undefined,
        subscribe: (cb) => runtime.subscribe(() => cb()),
      },
      { markUserDirty: (id) => tview.session.markUserDirty(id) },
    );

    const handle = mountUtilityContextualActions({
      stageEl,
      toolId: tview.toolId,
      toolName: tview.tool.manifest.name,
      getRevision: bridge.getRevision,
      getInputs: bridge.getInputs,
      subscribe: bridge.subscribe,
      canUndo: () => tview.inputHistory.canUndo(),
      undo: () => { tview.history.undoHistory(); },
      exportPiece: () => {
        if (tview.renderFab) tview.renderFab.click();
        else tview.actionsEl?.querySelector<HTMLButtonElement>('[data-action="download"], .btn--primary')?.click();
      },
      preview: bridge.preview,
      onCommitVariation: bridge.onCommitVariation,
    });
    handle.el.dataset.ctxDock = 'inline';
    handle.restoreEl.dataset.ctxDock = 'inline';
    handle.tryVariations.el.dataset.ctxDock = 'inline';
    handle.howDoI.el.dataset.ctxDock = 'inline';
    mountLifecycle.add('utility contextual actions', () => handle.destroy());
  }).catch(() => { /* progressive enhancement; direct sidebar controls remain usable */ });
}

// makeFetchFile is imported from bridge/tool-loader.ts - the one shared implementation
// (embed, off-screen render and this view). A local copy used to live here and drifted:
// it kept the Content-Type-header SPA-shell check after the shared one moved to content
// classification, so chart/timezone still would not open in the iOS app (2026-09-09).

function mount404(viewEl: HTMLElement, toolId: string, teamSession?: string): void {
  // A workspace can hold work made with a tool this app does not include (iOS). The tool
  // exists, so say where it opens rather than that there is none.
  const base = toolsAreBundled() ? getInstanceBase() : '';
  if (base) {
    const name = rememberedOfferedTools(base)?.find((tool) => tool.id === toolId)?.name ?? toolId;
    const href = teamSession ? workspaceAppUrl(base, `#/team/${encodeURIComponent(teamSession)}`) : workspaceToolUrl(base, toolId);
    document.title = tRaw('{name} - Lolly', { name });
    viewEl.innerHTML = `
    <div class="not-found">
      <div class="not-found-inner">
        <h1 class="not-found-title">${t('{name} opens in a browser', { name })}</h1>
        <p class="not-found-desc">${t('This tool does not run in the app while a workspace is connected. Your workspace has it.')}</p>
        <a target="_blank" rel="noopener" class="not-found-home">${t('Open in browser')}</a>
      </div>
    </div>`;
    if (safeHref(href)) viewEl.querySelector<HTMLAnchorElement>('.not-found-home')!.href = href;
    return;
  }
  document.title = t('Not Found - Lolly');
  viewEl.innerHTML = `
    <div class="not-found">
      <div class="not-found-inner">
        <p class="not-found-code">404</p>
        <h1 class="not-found-title">${t('Tool not found')}</h1>
        <p class="not-found-desc">${t("There's no tool at <code>{id}</code>.", { id: toolId })}</p>
        <a href="/#/tools" class="not-found-home">${t('Browse all tools')}</a>
      </div>
    </div>
  `;
}

// Shown when a tool is opened in a shell that can't fulfil its capabilities
// (e.g. a 'capture' tool in the web PWA). Mirrors the 404 layout.
function mountUnavailable(
  viewEl: HTMLElement,
  manifest: ToolManifest,
  unmet: readonly string[]
): void {
  document.title = tRaw('{name} - Desktop only', { name: manifest.name });
  const why = unmet.map(capabilityLabel).join(', ');
  viewEl.innerHTML = `
    <div class="not-found">
      <div class="not-found-inner">
        <p class="not-found-code">${t('Desktop')}</p>
        <h1 class="not-found-title">${t('{name} needs the desktop app', { name: manifest.name })}</h1>
        <p class="not-found-desc">${t('This tool uses <strong>{why}</strong>, which the web app can’t provide - a browser can’t screenshot cross-origin pages. Open it in the Lolly desktop app.', { why })}</p>
        <a href="/#/tools" class="not-found-home">${t('Browse all tools')}</a>
      </div>
    </div>
  `;
}

// Shown on a Chromium browser for a capture tool when the extension isn't
// installed - the tool CAN run here once the free extension is added.
function _mountInstallPrompt(viewEl: HTMLElement, manifest: ToolManifest): void {
  document.title = tRaw('{name} - Add the extension', { name: manifest.name });
  viewEl.innerHTML = `
    <div class="not-found">
      <div class="not-found-inner">
        <p class="not-found-code">${t('Add&#8209;on')}</p>
        <h1 class="not-found-title">${t('Enable {name} in your browser', { name: manifest.name })}</h1>
        <p class="not-found-desc">${t('Add the free Lolly screenshot extension and this tool captures pages right here - no desktop app needed. Install it, then reload this page.')}</p>
        ${/* nosemgrep: lolly-href-escape-is-not-scheme-validation - docsAppHref() over a build-time slug constant, always '#/docs/…' */ ''}
        <a href="${escape(docsAppHref('create/extension'))}" class="not-found-home" target="_blank" rel="noopener">${t('Get the extension')}</a>
        <a href="/#/tools" class="not-found-back">${t('Back to all tools')}</a>
      </div>
    </div>
  `;
}
