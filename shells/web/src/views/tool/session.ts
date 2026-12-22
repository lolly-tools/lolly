import { mountToolTextWorkspace } from '../tool-text-workspace.ts';
import { readColumnPref, writeColumnPref } from './shared.ts';
// SPDX-License-Identifier: MPL-2.0
/**
 * tool view: session dirty state, URL sync, revisions, bulk, framing.
 *
 * Every function takes the shared `tview: ToolViewCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `tview.<module>.<fn>`. Extracted verbatim
 * from mountTool() by scripts/split-closure.ts.
 */
import { replaceRouteUrl, routeParams, settledWrite, updateRouteParams, type SettledWrite } from '../../lib/url-state.ts';
import { endCanvasCost, startCanvasCost } from '../../lib/canvas-feedback.ts';
import { addressPointer, copyBesidePackParams, copyWorkspaceParams, packableContent, RESULT_CONTEXT_PARAMS, WORKSPACE_PARAMS } from '../../lib/tool-url-state.ts';
import { encodeAddressModelParam } from '../../lib/url-budget.ts';
import type { FontStyleSlice } from '../../bridge/text-svg.ts';
import type { MountedFontPlace } from '../design-mounted-audit.ts';
import { fontCoversText } from '../../bridge/font-coverage-load.ts';
import { designTokenInspectorOptions } from '../design-token-bindings.ts';
import type { AssetRef, Profile } from '@lolly-tools/core/host-v1';
import { PACK_PARAM, isPackAvailable, packQuery, toCssPx } from '@lolly/engine';
import type { InputValue } from '../../../../../engine/src/inputs.js';
import { tokenRestoreRefsOf } from '../../../../../engine/src/inputs.ts';
import { migrateBlockRowIds } from '../../lib/row-id.ts';
import type { UserTemplate, UserTemplateHost } from '../../lib/user-templates.ts';
import type { TemplateActionHost } from '../../lib/template-actions.ts';
import { parseEditorState } from '../../lib/editor-state.ts';
import { attachCanvasEditorApi } from '../../lib/canvas-editor-api.ts';
import { DESIGN_INTENT_OPTIONS, designNarrationEnabled, designOutcome, designTimelineEnabled, inferDesignIntent } from '../design-workspace.ts';
import { backHomeHtml, mountBackPill } from '../../components/back-pill.ts';
import { mountHomeFab } from '../../components/home-fab.ts';
import { t, tRaw } from '../../i18n.ts';
import { hasGuide, showToolGuide } from '../../components/tool-guide.ts';
import { toolGuideRows, type ToolGuideRow } from '../../lib/tool-guides.ts';
import { isTauriMobileShell, isTauriShell } from '../../lib/instance-choice.ts';
import { tauriInvoke } from '../../lib/nearby-boot.ts';
import { aiAllowed, aiPolicy, AiPolicyError } from '../../lib/ai-policy.ts';
import { announce } from '../../a11y.ts';
import { edgeDockCollapsed, isDocked, onDockChange } from '../../lib/edge-dock.ts';
import { AUTO_PACK_MIN, BROWSER_TARGET, costUrlState, LINK_CONTENT_MAX } from '../../lib/url-budget.ts';
import { makeLollyVehicle } from '../tool-lolly-vehicle.ts';
import type { Unit } from '../../../../../engine/src/units.js';
import { navigateTo } from '../../nav.ts';
import { sessionName } from '../tool-session-name.ts';
import { fmtBytes, openEmbedEditor } from '../tool-inputs.ts';
import { collectExportParams, isTextEditing, shareDialogOptions, showShareDialog, shrinkUrl, wireUpCopyUrl } from './shared.ts';
import { emojiDocumentCredits, emojiDocumentStyle, onEmojiDocumentChange, setEmojiDocumentStyle } from './emoji-doc.ts';
import type { EmojiControlMount, InspectorEmojiPort } from '../design-inspector.ts';
import { madeWithLine } from '../../lib/made-with.ts';
import { holdUntilGone } from '../../lib/markup-leave.ts';
import { mountToolSiteEditor } from '../tool-site-tools.ts';
import { captureNeutralPinned } from '../../lib/capture-neutral.ts';
import { STARTER_POSTER_TEMPLATE_ID, starterHeadlineIdOf, withStarterAccentColour } from '../../lib/starter-poster-fixture.ts';
import type { DesignCanvasPorts } from '../design-ports.ts';
import { publishChatEdits } from '../../lib/chat-edits/surface.ts';

function isStarterPosterMount(tview: ToolViewCtx): boolean {
  return tview.toolId === 'design'
    && tview.templateParam === STARTER_POSTER_TEMPLATE_ID
    && !tview.slot
    && !tview.isPresent
    && !isIframeMode()
    && !captureNeutralPinned();
}

function resolveStarterDeepLink(tview: ToolViewCtx) {
  const parsed = { ...tview.templatePose, ...parseEditorState(tview.urlFlags) };
  if (isStarterPosterMount(tview) && !parsed.select?.length) {
    const boxes = tview.runtime.getModel().find((i) => i.id === 'boxes')?.value;
    const headlineId = starterHeadlineIdOf(boxes);
    if (headlineId) parsed.select = [headlineId];
  }
  return parsed;
}

function maybeMountStarterPosterCue(tview: ToolViewCtx): void {
  if (!isStarterPosterMount(tview)) return;
  const { viewEl, actionsEl, runtime, renderFab, mountLifecycle } = tview;
  void import('../../components/first-piece-cue.ts').then(({ mountFirstPieceCue }) => {
    if (!viewEl.isConnected) return;
    const cue = mountFirstPieceCue({
      root: viewEl,
      eventsEl: actionsEl,
      onAdjustColour: (hex) => {
        const current = runtime.getModel().find((i) => i.id === 'boxes')?.value;
        if (!Array.isArray(current)) return;
        const updated = withStarterAccentColour({ boxes: current }, hex).boxes;
        if (!updated) return;
        tview.session.markUserDirty('boxes');
        void runtime.setInput('boxes', updated);
      },
      onUndo: () => { tview.history.undoHistory(); },
      onDownload: () => { renderFab?.click(); },
      onMakeAnother: () => navigateTo('#/'),
    });
    mountLifecycle.add('starter poster cue', () => cue.destroy());
  }).catch(() => { /* cue is progressive enhancement; canvas remains usable */ });
}

function maybeMountDesignContextualBar(
  tview: ToolViewCtx,
  stageEl: HTMLElement,
  canvasEl: HTMLElement,
  design: DesignCanvasPorts,
  setInspectorOpen: (open: boolean) => void,
  getInspector: () => { reveal(section: 'document' | 'artboard' | 'object' | 'text' | 'image'): void } | null,
  exportSheet: () => void,
): void {
  if (tview.isPresent || isIframeMode() || captureNeutralPinned()) return;
  const { viewEl, mountLifecycle } = tview;
  mountLifecycle.add('chat edits', publishChatEdits({ load: () => import('./chat-edits-design.ts').then(m => m.designChatEdits(tview, design)) }));
  void Promise.all([
    import('./contextual-actions-mount.ts'),
    import('../../lib/what-stays-gate.ts'),
  ]).then(([{ mountDesignContextualActions }, { captureRuntimeConstraintBaseline, managedRulesFromRuntime }]) => {
    if (!viewEl.isConnected || mountLifecycle.disposed) return;
    captureRuntimeConstraintBaseline(tview.runtime);
    const handle = mountDesignContextualActions({
      stageEl,
      canvasEl,
      toolId: tview.toolId,
      toolName: tview.tool.manifest.name,
      design,
      guidedShare: async ctx => {
        const { openGuidedSharing } = await import('../guided-sharing.ts');
        if (viewEl.isConnected && !mountLifecycle.disposed && tview.actionsEl) openGuidedSharing(ctx, tview.runtime, tview.host, tview.actionsEl);
      },
      getManagedRules: () => managedRulesFromRuntime(tview.runtime),
      canUndo: () => tview.inputHistory.canUndo(),
      canRedo: () => tview.inputHistory.canRedo(),
      undo: () => { tview.history.undoHistory(); },
      redo: () => { tview.history.redoHistory(); },
      canEdit: () => !tview.collabHandle || tview.collabHandle.role === 'writer',
      fitAll: () => { tview.stageZoom?.fit(); },
      fitSelection: () => { tview.stageZoom?.fitSelection(); },
      exportSheet,
      openInspector: (section) => {
        setInspectorOpen(true);
        if (section) getInspector()?.reveal(section);
      },
      getCanvasPosition: () => {
        const view = tview.stageZoom?.viewState?.();
        const zoom = view?.scale ?? tview.stageZoom?.actual();
        return typeof zoom === 'number' && zoom > 0
          ? {
            zoom,
            panX: view?.x ?? 0,
            panY: view?.y ?? 0,
            scrollLeft: stageEl.scrollLeft,
            scrollTop: stageEl.scrollTop,
          }
          : null;
      },
      restoreCanvasPosition: (pos) => {
        if (
          typeof pos.zoom === 'number' && pos.zoom > 0
          && typeof pos.panX === 'number' && typeof pos.panY === 'number'
          && tview.stageZoom?.applyView
        ) {
          tview.stageZoom.applyView({ scale: pos.zoom, x: pos.panX, y: pos.panY });
        } else if (typeof pos.zoom === 'number' && pos.zoom > 0) {
          tview.stageZoom?.zoomTo(pos.zoom);
        }
        if (typeof pos.scrollLeft === 'number') stageEl.scrollLeft = pos.scrollLeft;
        if (typeof pos.scrollTop === 'number') stageEl.scrollTop = pos.scrollTop;
      },
      resolveFont: (style, text) => resolveDesignFont(tview, {
        fontFamily: drawnFamily(canvasEl, style.font),
        fontWeight: style.weight == null ? undefined : String(style.weight),
        fontStyle: style.italic ? 'italic' : 'normal',
      }, text),
    });
    mountLifecycle.add('design contextual actions', () => handle.destroy());
  }).catch(() => { /* progressive enhancement; direct menus remain usable */ });
}

async function createPageController(tview: ToolViewCtx) {
  if (tview.runtime.manifest.id !== 'design') return undefined;
  const { createDesignPagePort } = await import('../design-page-port.ts');
  return createDesignPagePort(tview.runtime, {
    canEdit: () => !tview.collabHandle || tview.collabHandle.role === 'writer',
    stage: () => tview.stageZoom,
    flush: () => tview.render.flushRender(),
    onError: error => tview.host.log('warn', `Page change failed: ${String(error)}`),
  });
}

/** The family a box draws in. 'display', 'sans' and 'mono' name a role of the design
 *  system, not a typeface, so the role's own family is the one to look for. */
function drawnFamily(canvasEl: HTMLElement, font: string | undefined): string | undefined {
  const roles: Record<string, string[]> = { sans: ['--font-brand'], display: ['--font-display', '--font-brand'], mono: ['--font-mono'] };
  if (!font || !Object.hasOwn(roles, font)) return font;
  const style = getComputedStyle(canvasEl);
  return roles[font]!.map((name) => style.getPropertyValue(name).trim()).find(Boolean) || font;
}

async function resolveDesignFont(tview: ToolViewCtx, style: FontStyleSlice, text: string, place?: MountedFontPlace): Promise<boolean> {
  return fontCoversText(style, text, tview.host.text, undefined, place);
}

/**
 * The shared emoji control, mounted for the design dock without pulling it (and
 * its stylesheet) into this chunk. The dock's port is synchronous, so this hands
 * back a handle immediately and fills it in when the chunk arrives; a row taken
 * down before then never mounts anything.
 */
const lazyEmojiControl: EmojiControlMount = (container, opts) => {
  let inner: { update(value: typeof opts.value): void; destroy(): void } | null = null;
  let dropped = false;
  void import('../../components/emoji-style-control.ts')
    .then(({ mountEmojiStyleControl }) => {
      if (dropped) return;
      inner = mountEmojiStyleControl(container, { ...opts, credits: emojiDocumentCredits });
    })
    .catch((e: unknown) => console.error('[design] emoji control failed to load:', e));
  return {
    update(value) { inner?.update(value); },
    destroy() { dropped = true; inner?.destroy(); inner = null; },
  };
};
import type { MotionCaptureOpts } from './shared.ts';
import { bindOp, type ToolViewCtx } from './context.ts';
import { discardUnsavedWork, leftEntryHref, localDocument, recordedClipBytes, rewriteLeftEntry, syncEntryMark } from '../tool-leave.ts';
import { showUnsavedDialog } from '../tool-leave-dialog.ts';
import { localHistorySlot, unfileSession } from '../tool-revision-history.ts';
import { historySettled } from '../../lib/overlay-back.ts';
import { isIframeMode } from '../../lib/iframe-mode.ts';

export const currentDesignOutcome = (tview: ToolViewCtx) =>
  { const { runtime } = tview; return designOutcome(tview.designIntent, runtime.getModel().find((i) => i.id === 'boxes')?.value); };
// The render pill's Save half goes amber (with a one-shot flash) the moment the
// first un-saved edit arrives, and reverts to its resting state on save. We flash
// only on the clean→dirty edge so it's an attention cue, not a strobe; the
// animation is restarted by removing+re-adding the class (a no-op re-add wouldn't
// replay it), so it fires again after each subsequent save→edit cycle.
export function markSessionDirty(tview: ToolViewCtx): void {
  tview.exportedSinceEdit = false; // a fresh edit re-arms the leave guard
  // The entry remembers the edit, so a reload, Back or Forward that brings the edit
  // back still counts as unsaved (plan 277 P1). Set on every edit; a save clears the mark.
  rememberEntryEdits(tview, true);
  if (tview.userHasMadeChanges) return; // already dirty - keep the resting amber
  tview.userHasMadeChanges = true;
  tview.canvasEl?.dispatchEvent(new Event('lolly-session-status'));
  if (tview.renderSaveBtn) {
    tview.renderSaveBtn.classList.remove('is-unsaved');
    void tview.renderSaveBtn.offsetWidth; // force reflow so the flash animation restarts
    tview.renderSaveBtn.classList.add('is-unsaved');
  }
}
export function markSessionSaved(tview: ToolViewCtx): void {
  tview.userHasMadeChanges = false;
  rememberEntryEdits(tview, false);
  tview.canvasEl?.dispatchEvent(new Event('lolly-session-status'));
  tview.renderSaveBtn?.classList.remove('is-unsaved');
}
/** Paints must stay quiet this long before the address is written (ms). */
const ADDRESS_SETTLE_MS = 400;
/** One settled address write per mounted tool, dropped with the mount. */
const settledAddress = new WeakMap<ToolViewCtx, SettledWrite>();

/**
 * The paint's address write. A paint used to rewrite the address on every frame, and
 * each write encodes the whole document for the Share meter and again for the address,
 * then replaces an address that grows with the document. Now it is written once the
 * paints settle, and an open Share panel still hears of every change. The mount's first
 * write goes out at once: it puts back the opened link's workspace keys and moves a
 * boot `#/tool/<id>` address to its path form. Share, export and leaving the page flush
 * a waiting write (lib/url-state.ts).
 */
export function scheduleSyncUrl(tview: ToolViewCtx): void {
  if (isIframeMode() || tview.mountLifecycle.disposed) return;
  tview.actionsEl?.dispatchEvent(new Event('lolly:share-change'));
  if (tview.barSeq.v === 0) {
    writeAddress(tview);
    return;
  }
  let write = settledAddress.get(tview);
  if (!write) {
    write = settledWrite(() => writeAddress(tview), ADDRESS_SETTLE_MS);
    settledAddress.set(tview, write);
    tview.mountLifecycle.add('settled address write', write.cancel);
  }
  write.schedule();
}

/** Write the address now. Returns false when the browser refused the write. */
export function syncUrl(tview: ToolViewCtx, dirtyId?: string): boolean {
  // A framed tool (`?iframe`) never rewrites its address: the page around it owns the link.
  if (isIframeMode()) return true;
  tview.actionsEl?.dispatchEvent(new Event('lolly:share-change'));
  if (dirtyId) tview.dirtyParams.add(dirtyId);
  return writeAddress(tview);
}

/**
 * The Share buttons' meter: the SHARE-link cost of the current edit (it reads the cost
 * model, NOT this address bar, a different serialization), so it updates even before
 * the first edit of an encrypted link. Costing encodes the whole document, so a meter
 * that is not on screen is costed when it next shows.
 */
function costShareMeter(tview: ToolViewCtx): void {
  const { TOOL_URL_BASE, actionsEl, runtime, urlGauge } = tview;
  if (!urlGauge) return;
  const gaugeBase = `${location.origin}${TOOL_URL_BASE}?`;
  urlGauge.update(
    costUrlState(
      { model: runtime.getModel(), exportParts: collectExportParams(actionsEl), tokenSelection: runtime.tokenSelection },
      { base: gaugeBase, target: BROWSER_TARGET }
    ),
    gaugeBase
  );
}

/** A write that went through carried the live model, so a waiting settled write has
 *  nothing newer to add and is dropped. */
function dropSettling(tview: ToolViewCtx, written: boolean): boolean {
  if (written) settledAddress.get(tview)?.cancel();
  return written;
}

/** Closes one address write's span in the `url-sync` lab lane (lib/canvas-feedback.ts). */
function closeUrlSync(started: number, written: boolean): boolean {
  endCanvasCost('url-sync', started);
  return written;
}

/** The content length at which a pack of this document was refused, per mount. */
const packRefusedAt = new WeakMap<ToolViewCtx, number>();
/** A large document waiting for its first saved copy, per mount: stops the wait. */
const slotWatch = new WeakMap<ToolViewCtx, () => void>();

/**
 * The saved copy a reload of this browser entry restores (views/tool-session-open.ts
 * resumes a remembered slot over the address): the slot automatic history has written
 * and remembered here, while it keeps writing edits. Null before the first draft or
 * save, and for a live collab, which keeps its own route.
 */
function durableSlot(tview: ToolViewCtx): string | null {
  if (tview.collabHandle || tview.ephemeralState) return null;
  const api = tview.actionsApi;
  if (!api?.history?.keepsEdits()) return null;
  const slot = api.getSlot?.() ?? tview.slot ?? null;
  return slot && localHistorySlot(tview.host.state, tview.tool.manifest) === slot ? slot : null;
}

/** A document too large to carry that has no saved copy yet: write the pointer as soon
 *  as automatic history remembers one (it writes `slot` into the address when it does). */
function watchForSlot(tview: ToolViewCtx): void {
  if (slotWatch.has(tview) || tview.mountLifecycle.disposed) return;
  const check = (): void => {
    if (!durableSlot(tview)) return;
    stop();
    scheduleSyncUrl(tview);
  };
  const stop = (): void => { window.removeEventListener('lolly:url-state', check); slotWatch.delete(tview); };
  window.addEventListener('lolly:url-state', check);
  slotWatch.set(tview, stop);
  tview.mountLifecycle.add('address pointer slot watch', stop);
}

/** Build the address from the live model and replace the current one. */
function writeAddress(tview: ToolViewCtx): boolean {
  // -1, and inert, outside a lab run.
  const started = startCanvasCost();
  const { TOOL_URL_BASE, actionsEl, barSeq, dirtyParams, runtime, templateSeededIds } = tview;
  tview.urlGauge?.costWhenShown(() => costShareMeter(tview));

  if (runtime.manifest.render.urlSync === false && tview.userHasMadeChanges) {
    const params = new URLSearchParams();
    copyWorkspaceParams(params, routeParams());
    const slot = tview.actionsApi?.getSlot?.() ?? tview.slot;
    if (slot) params.set('slot', slot);
    ++barSeq.v;
    return closeUrlSync(started, dropSettling(tview, replaceRouteUrl(TOOL_URL_BASE + (params.size ? `?${params}` : ''))));
  }

  // A password-protected (`zx`) link stays ENCRYPTED in the address bar until the
  // user actually changes something - otherwise this first auto-sync would rewrite
  // the bar to the cleartext state, so copying it would re-share an UNPROTECTED link
  // and a refresh would skip the password prompt. After the first edit the new state
  // can't be the original token, so we fall through to the normal (cleartext) write.
  if (tview.encLinkQuery && !tview.userHasMadeChanges) {
    const params = new URLSearchParams(tview.encLinkQuery);
    copyWorkspaceParams(params, routeParams());
    ++barSeq.v;
    return closeUrlSync(started, dropSettling(tview, replaceRouteUrl(`${TOOL_URL_BASE}?${params}`)));
  }

  const params = new URLSearchParams();
  if (runtime.tokenSelection) params.set('_themes', JSON.stringify(runtime.tokenSelection));

  for (const entry of runtime.getModel()) {
    const { id } = entry;
    if (!dirtyParams.has(id) && !templateSeededIds.has(id)) continue;
    for (const part of encodeAddressModelParam(entry)) {
      if (part.status !== 'kept') continue;
      for (const [key, value] of new URLSearchParams(part.emit)) params.set(key, value);
    }
  }

  // Workspace context stays in the address, outside the content-share encoder.
  const live = routeParams();
  if (barSeq.v === 0) {
    for (const key of WORKSPACE_PARAMS) {
      if (!live.has(key) && tview.urlFlags.has(key)) live.set(key, tview.urlFlags.get(key)!);
    }
  }
  copyWorkspaceParams(params, live);
  const slot = tview.actionsApi?.getSlot?.() ?? tview.slot;
  if (slot) params.set('slot', slot);
  for (const key of RESULT_CONTEXT_PARAMS) {
    const value = tview.urlFlags.get(key);
    if (value !== null) params.set(key, value);
  }
  const output = new URLSearchParams(collectExportParams(actionsEl).join('&'));
  for (const key of output.keys()) {
    if (output.has(key)) params.set(key, output.get(key)!);
  }

  // A document too large to carry leaves the address (perf review C1 step 3, S7): the
  // address keeps its workspace, `_view` and the saved copy's `slot`, so pinch, pan and
  // edit writes stay small. A reload resumes that copy; Share offers its link for this
  // device and the .lolly file. Without a saved copy yet the document stays put.
  const content = packableContent(params).toString();
  const pointer = addressPointer(params, { contentLength: content.length, maxContent: LINK_CONTENT_MAX, refusedAt: packRefusedAt.get(tview), slot: durableSlot(tview) });
  if (pointer !== null) {
    ++barSeq.v;
    return closeUrlSync(started, dropSettling(tview, replaceRouteUrl(`${TOOL_URL_BASE}?${pointer}`)));
  }
  const tooLarge = content.length > LINK_CONTENT_MAX;
  if (tooLarge) watchForSlot(tview);

  const qs = params.toString();
  // Bump the shared guard on EVERY write (not just when we pack) so a later,
  // possibly sub-threshold, syncUrl invalidates any pack still in flight from an
  // earlier large state - otherwise that stale pack could resolve afterward and
  // overwrite this bar with the old state.
  const seq = ++barSeq.v;
  const written = replaceRouteUrl(qs ? `${TOOL_URL_BASE}?${qs}` : TOOL_URL_BASE);

  // Auto-switch to the packed form once the readable query gets long enough to
  // risk the ~2000-char URL ceiling. The readable write above already arrived, so
  // simple links stay readable/editable and only large states get compressed -
  // and only if packing is available AND genuinely shorter. Async + seq-guarded so
  // a slow pack from an older keystroke can never clobber a newer bar.
  if (qs.length >= AUTO_PACK_MIN && !tooLarge && isPackAvailable()) {
    // `_themes` stays readable beside the token: the web token bridge reads it plain.
    packQuery(content)
      .then((token) => {
      const { TOOL_URL_BASE, barSeq } = tview;
        if (token == null) {
          // The pack refused a document this large: from here the address is the pointer.
          packRefusedAt.set(tview, content.length);
          const now = new URLSearchParams(params);
          copyWorkspaceParams(now, routeParams()); // the view may have moved while it packed
          const late = addressPointer(now, { contentLength: content.length, maxContent: LINK_CONTENT_MAX, refusedAt: content.length, slot: durableSlot(tview) });
          if (late === null) watchForSlot(tview);
          else if (seq === barSeq.v) { ++barSeq.v; replaceRouteUrl(`${TOOL_URL_BASE}?${late}`); }
          return;
        }
        packRefusedAt.delete(tview);
        if (seq !== barSeq.v) return; // superseded
        const latest = new URLSearchParams({ [PACK_PARAM]: token });
        copyWorkspaceParams(latest, routeParams());
        copyBesidePackParams(latest, params);
        const packed = latest.toString();
        if (packed.length >= qs.length) return; // packing didn't help - keep readable
        replaceRouteUrl(`${TOOL_URL_BASE}?${packed}`);
      })
      .catch(() => {
        /* keep the readable URL already written */
      });
  }
  return closeUrlSync(started, dropSettling(tview, written));
}
export function markUserDirty(tview: ToolViewCtx, id?: string): void {
  const { dirtyParams } = tview;
  markSessionDirty(tview); // sets userHasMadeChanges + flashes the Save pill on the first edit
  // Just record the param as dirty - the coalesced render's syncUrl() (folded
  // into the rAF below) writes the URL for every dirty param, so calling it here
  // too would replaceState twice per keystroke for no benefit.
  if (id) dirtyParams.add(id);
}
export const openRevisions = (tview: ToolViewCtx) => { const { revisionPanel } = tview; return revisionPanel.open(); };
// "Bulk from rows" - hand this template to /batch, where a sheet of rows renders the
// whole set in one run. Deliberately NOT an export option (like Make variants, it is a
// step BEFORE export). The batch starts from rows, so the current design does not
// travel with it, which is why an edited-but-unsaved session gets the same offer to
// save that the back pill makes before it leaves. Two homes, one action: this header
// button for the sidebar layouts, the Lolly menu item for the chromeless editors.
export const openBulk = (tview: ToolViewCtx): void => {
  const { actionsApi, actionsEl, hasInputs, toolId } = tview;
  const go = (): void => navigateTo(`#/batch?tool=${encodeURIComponent(toolId)}`);
  if (!hasInputs || !tview.userHasMadeChanges || tview.exportedSinceEdit) {
    go();
    return;
  }
  const canSave = !!actionsEl?.querySelector('[data-action="save"]') && !!actionsApi?.save;
  showUnsavedDialog(
    canSave
      ? async () => {
      const actionsApi = tview.actionsApi as NonNullable<ToolViewCtx['actionsApi']>;
          if (await actionsApi!.save!(null, { leaving: true })) go();
        }
      : null,
    () => { void leaveWithoutSaving(tview, go); },
    historyKeepsEdits(tview)
  );
};
// Wire the back pill(s) - the full-screen one and/or the sidebar one. When the
// tool has inputs and they've been touched, take the click over and offer the save
// dialog first. Saving returns to the launch folder or defaults to Projects, where
// the saved session lives; leaving without saving follows the pill's destination.
/**
 * The unsaved-work gate every Home/Back pill in this view shares. A `function`
 * declaration, so it hoists over the whole mount: the Design top bar's pill is wired
 * from inside a dynamic import's callback, which may run either side of the call below.
 * Returns true when it has taken the click (a dialog is up), false to let the pill go.
 */
export function backPillIntercept(tview: ToolViewCtx, go: () => void): boolean {
  const { actionsApi, actionsEl, hasInputs, runtime } = tview;
  if (tview.leavingWithoutSaving) return true; // already on the way out
  if (!hasInputs || !tview.userHasMadeChanges || tview.exportedSinceEdit) return false;
  // Offer "Save & leave" only when the tool actually has a save action.
  const canSave = !!actionsEl?.querySelector('[data-action="save"]') && !!actionsApi?.save;
  // If the session holds a recorded video take, tell the user how big the save is -
  // the recording is what makes a Record session large, and it's stored on-device.
  // Keyed on the take itself: an upload carries meta.bytes too.
  const heavy = recordedClipBytes(runtime.getModel().map((i) => i.value));
  const detail = heavy
    ? (isTauriShell() ? t('Includes a {size} video clip, stored on this device.', { size: fmtBytes(heavy) }) : t('Includes a {size} video clip, stored in this browser.', { size: fmtBytes(heavy) }))
    : historyKeepsEdits(tview);
  showUnsavedDialog(
    canSave
      ? async () => {
      const actionsApi = tview.actionsApi as NonNullable<ToolViewCtx['actionsApi']>;
          if (await actionsApi!.save!(null, { leaving: true })) navigateTo(tview.fromFolder ? tview.returnTo : '/#/p');
        }
      : null,
    () => { void leaveWithoutSaving(tview, go); },
    detail
  );
  return true;
}
/** Whether the browser entry holds edits nobody saved (plan 277 P1). Local
 *  documents only; the mark is left alone once Leave without saving starts. */
export function rememberEntryEdits(tview: ToolViewCtx, unsaved: boolean): void {
  if (!isLocalDocument(tview)) return;
  tview.entryUnsaved = unsaved;
  syncEntryMark(tview.toolId, () => tview.entryUnsaved === true, () => !tview.leavingWithoutSaving && !tview.mountLifecycle.disposed);
}
/** Live collaboration and shared mounts keep no local history, so nothing here
 *  changes for them. */
function isLocalDocument(tview: ToolViewCtx): boolean {
  return localDocument({ collab: tview.collabHandle, ephemeral: tview.ephemeralState });
}
/** The dialog's detail line (plan 277 P1): that leaving takes a never-saved creation
 *  out of Projects, and that History keeps the edits, each only when true. */
function historyKeepsEdits(tview: ToolViewCtx): string | undefined {
  const history = tview.actionsApi?.history;
  if (!history || !isLocalDocument(tview)) return undefined;
  const lines = [
    ...(history.neverSaved() ? [t('This creation was never saved, so leaving without saving removes it from Projects.')] : []),
    ...(history.keepsEdits() ? [t('History keeps a copy of these edits.')] : []),
  ];
  return lines.length ? lines.join(' ') : undefined;
}
/** Why a discard could not run, in one clause, for the toast (plan 277 P1, recheck R2). */
function discardFailure(error: unknown): string {
  const reason = (error as { reason?: string } | null)?.reason;
  return reason === 'changed' ? t('Edits kept because this creation changed in another tab.')
    : reason === 'missing' ? t('Edits kept because the last saved version is missing.')
      : t('Edits kept because storage refused the change.');
}
/**
 * "Leave anyway" discards the work (plan 277 P1): the saved item goes back
 * to its last explicit save, or a never-saved creation leaves Projects, and the
 * entry being left stops holding the discarded edits for Back to bring back. The
 * dialog's own Back entry is popped first, so the tool's entry is current when it
 * is rewritten and no stale copy is stranded behind the next view.
 */
export async function leaveWithoutSaving(tview: ToolViewCtx, go: () => void): Promise<void> {
  if (tview.leavingWithoutSaving) return;
  tview.leavingWithoutSaving = true;
  if (!isLocalDocument(tview)) { go(); return; }
  const slot = (): string | null => tview.actionsApi?.getSlot?.() ?? null;
  let kept = slot();
  try {
    ({ kept } = await discardUnsavedWork({ host: tview.host, controller: tview.actionsApi?.history, slot,
      unfile: (from) => unfileSession(tview.host, from) }));
  } catch (error) {
    tview.host.log?.('warn', 'Leave without saving could not discard the edits', { error: String(error) });
    const message = discardFailure(error);
    void import('../../lib/undo-toast.ts').then(({ showUndoToast }) => showUndoToast({
      message, actionLabel: t('Open Projects'), undo: () => navigateTo('#/p'), duration: 10_000,
    }));
  }
  await historySettled();
  if (tview.mountLifecycle.disposed) return; // the person has already gone somewhere else
  rewriteLeftEntry(leftEntryHref(tview.TOOL_URL_BASE, tview.launchQuery, kept), tview.toolId, kept);
  go();
}
/**
 * "Use as a new image" (plans/148 WP-E): bake a framing into new bytes, save
 * them to the user's library as a child of the source, then point the input at
 * the child and reset the framing.
 *
 * Every piece here already existed and is reused rather than reproduced: the
 * placement maths is the engine's (so the baked pixels match the preview), the
 * signing is lib/derived-asset.ts's - the catalog crop's own path, source as a
 * C2PA ingredient with the genAI backfill intact - and the two setInput calls
 * ride the tool view's undo coalescing, so the whole thing is ONE undo step.
 *
 * `key` is the overlay's marker: a top-level framing input id, or
 * "<blocksId>:<index>:<base>" for a row.
 */
export async function bakeFraming(tview: ToolViewCtx, key: string): Promise<void> {
  const { canvasEl, runtime } = tview;
  const blockRef = /^(.+):(\d+):(.+)$/.exec(key);
  const el = canvasEl?.querySelector<HTMLElement>(`[data-framing="${CSS.escape(key)}"]`);
  if (!el) return;
  const frameW = el.offsetWidth,
    frameH = el.offsetHeight;
  // Read the framing values, the fit, and the asset slot to replace - the same
  // two shapes the overlay resolves, kept here rather than exported from it
  // because this side also needs to WRITE the asset back.
  const model = runtime.getModel();
  const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
  let framing: Record<string, number> = {};
  let fit: 'cover' | 'contain' = 'cover';
  let ref: AssetRef | null = null;
  let apply: (next: AssetRef) => Promise<void>;

  if (!blockRef) {
    const input = model.find((i) => i.id === key);
    const assetId = (input as { framingFor?: string } | undefined)?.framingFor;
    const assetInput = assetId ? model.find((i) => i.id === assetId) : undefined;
    ref = (assetInput?.value ?? null) as AssetRef | null;
    if (!input || !ref?.url) return;
    framing = { ...(input.value as Record<string, number>) };
    fit =
      String(model.find((i) => i.id === key.replace(/Framing$/, '') + 'Fit')?.value) === 'contain'
        ? 'contain'
        : 'cover';
    const defaults: Record<string, number> = {};
    for (const f of input.fields ?? []) defaults[f.id] = f.default ?? 0;
    apply = async (next) => {
    const { runtime } = tview;
      await runtime.setInput(assetId!, next as unknown as InputValue);
      await runtime.setInput(key, defaults as unknown as InputValue);
    };
  } else {
    const [, blocksId, idxStr, base] = blockRef as unknown as [string, string, string, string];
    const input = model.find((i) => i.id === blocksId);
    const index = Number(idxStr);
    const rows = Array.isArray(input?.value)
      ? (input!.value as Array<Record<string, unknown>>)
      : [];
    const row = rows[index];
    if (!input || !row) return;
    const assetField = (
      (input.fields ?? []) as Array<{ id: string; type?: string; framingFor?: string }>
    ).find((f) => f.framingFor === base || (f.type === 'asset' && f.id === base));
    ref = (assetField ? row[assetField.id] : null) as AssetRef | null;
    if (!ref?.url) return;
    for (const f of ['zoom', 'x', 'y', 'rotate', 'pitch', 'yaw']) {
      const v = Number(row[`${base}${cap(f)}`]);
      if (Number.isFinite(v)) framing[f] = v;
    }
    fit = String(row[`${base}Fit`]) === 'contain' ? 'contain' : 'cover';
    apply = async (next) => {
    const { runtime } = tview;
      const live = runtime.getModel().find((i) => i.id === blocksId);
      const out = Array.isArray(live?.value) ? [...(live!.value as unknown[])] : [];
      const cur = out[index];
      if (!cur || typeof cur !== 'object') return;
      const merged: Record<string, unknown> = { ...(cur as Record<string, unknown>) };
      if (assetField) merged[assetField.id] = next;
      for (const f of ['zoom', 'x', 'y', 'rotate', 'pitch', 'yaw']) {
        const spec = ((input.fields ?? []) as Array<{ id: string; default?: number }>).find(
          (s) => s.id === `${base}${cap(f)}`
        );
        if (spec)
          merged[spec.id] =
            spec.default ?? (f === 'zoom' ? 100 : f === 'x' || f === 'y' ? 50 : 0);
      }
      out[index] = merged;
      await runtime.setInput(blocksId, out as unknown as InputValue);
    };
  }

  try {
    const { bakeFraming: bake } = await import('../../lib/framing-bake.ts');
    const baked = await bake(tview.host as never, ref.url, framing, fit, frameW, frameH, ref.format);
    if (!baked) {
      announce(t('This image can’t be baked here.'), { assertive: true });
      return;
    }
    const { saveDerivedAsset, derivedName } = await import('../../lib/derived-asset.ts');
    // The honest edit history for THIS derivation: a crop (the framing's own
    // window) plus an orientation change whenever it rolled or tilted.
    const tilted = Number(framing.rotate) || Number(framing.pitch) || Number(framing.yaw);
    const saved = await saveDerivedAsset(
      tview.host as never,
      ref,
      baked.blob,
      baked.format,
      'frame',
      {
        edits: [
          { action: 'c2pa.cropped' },
          ...(tilted ? [{ action: 'c2pa.orientation' }] : []),
          { action: 'c2pa.resized' },
        ],
        detail: Object.fromEntries(
          Object.entries(framing).map(([k, v]) => [`framing.${k}`, String(v)])
        ),
        dims: `${baked.width}x${baked.height}`,
      },
      derivedName(ref, t('framed'))
    );
    if (!saved) {
      announce(t('This image can’t be saved to your library here.'), { assertive: true });
      return;
    }
    await apply(saved);
    markUserDirty(tview, key);
    markSessionDirty(tview);
    announce(
      tRaw('Saved as "{name}" in your uploads.', { name: String(saved.meta?.name ?? saved.id) })
    );
  } catch (e) {
    tview.host.log?.('warn', 'framing bake failed', { key, error: String(e) });
    announce(t('That image couldn’t be saved. The framing is unchanged.'), { assertive: true });
  }
}

/** The ports wireDocumentAgents needs from wireLiveEditing's mount: the values it destructured
 *  from the view at entry, the document id, Design's canvas ports and the invitations mount. */
interface DocumentAgentsPorts extends Pick<ToolViewCtx, 'actionsEl' | 'isPresent' | 'mountLifecycle' | 'nativeH' | 'nativeW' | 'runtime' | 'stageEl' | 'toolId' | 'viewEl'> {
  canvasEl: HTMLElement;
  documentId: string;
  design: NonNullable<Parameters<typeof import('../tool-agent-editor.ts').toolAgentEditor>[1]['design']>;
  mountToolAgentInvitations: typeof import('../tool-agent-guidance.ts').mountToolAgentInvitations;
}
/** AI agents in a Design document: the browser pairing, the desktop listener, Ask an agent and
 *  the invitations. Returns the handlers and the state the toolbox menu reads. */
function wireDocumentAgents(tview: ToolViewCtx, ports: DocumentAgentsPorts): {
  desktopAgents: boolean;
  openAgentLink: () => Promise<void>;
  openAskAgent: () => Promise<void>;
  askAgentNothingFound: () => boolean;
  invitationsReady: Promise<void>;
} {
  const { actionsEl, canvasEl, documentId, isPresent, mountLifecycle, mountToolAgentInvitations, nativeH, nativeW, runtime, stageEl, toolId, viewEl } = ports;
  // AI agents in this document (plans/289 D1). In a browser the tab pairs with a
  // code (agentLink); in the desktop app the app listens while Allow AI control
  // is on and this view answers (desktopServing). Both end with the view.
  const desktopAgents = isTauriShell() && !isTauriMobileShell();
  let agentLink: import('../../lib/live-agent-connect.ts').AgentLink | null = null;
  let desktopServing: import('../../lib/live-agent-desktop.ts').DesktopServing | null = null;
  let desktopPill: import('../agent-connect.ts').AgentPill | null = null;
  mountLifecycle.add('agent-link', () => { agentLink?.disconnect(); desktopServing?.stop(); desktopPill?.remove(); });
  const liveEditorFactory = mountToolSiteEditor(tview, stageEl, () => import('../tool-agent-editor.ts').then(({ toolAgentEditor }) => toolAgentEditor(tview, {
    documentId, desktop: desktopAgents, canvas: canvasEl,
    design: ports.design, size: () => ({ width: nativeW, height: nativeH }),
  })));
  const startDesktopServing = async (): Promise<void> => {
    const invoke = tauriInvoke();
    if (!invoke || desktopServing || !viewEl.isConnected || !aiAllowed('agents')) return;
    const [{ serveDesktop, setListener }, { mountAgentPill }, editor] = await Promise.all([
      import('../../lib/live-agent-desktop.ts'), import('../agent-connect.ts'), liveEditorFactory(),
    ]);
    if (!viewEl.isConnected || desktopServing) return;
    await setListener(invoke, true);
    const serving = serveDesktop(invoke, editor, {
      onActivity: (event) => {
        if (event.method === 'hello' && !desktopPill) {
          desktopPill = mountAgentPill(viewEl, {
            client: () => serving.session().client(),
            pause: value => serving.session().pause(value),
            disconnect: () => { serving.disconnect(); desktopPill?.remove(); desktopPill = null; announce(t('The AI agent was disconnected.')); },
          });
        }
        desktopPill?.activity(event.method, event.note, event.change);
      },
    });
    desktopServing = serving;
  };
  if (desktopAgents && toolId === 'design' && !isPresent) {
    void import('../../lib/live-agent-desktop.ts').then(({ allowAiControl }) => { if (allowAiControl()) void startDesktopServing().catch(() => {}); });
    // Allow AI control sits under the `agents` policy: a withdrawal stops the
    // listener at once, and a later grant restarts it if the person had it on.
    const offPolicy = aiPolicy.subscribe(() => {
      void import('../../lib/live-agent-desktop.ts').then(async ({ aiControlPermitted, allowAiControl, setListener }) => {
        if (!viewEl.isConnected) return;
        if (!aiControlPermitted() && desktopServing) {
          desktopServing.stop();
          desktopServing = null;
          desktopPill?.remove();
          desktopPill = null;
          const invoke = tauriInvoke();
          if (invoke) await setListener(invoke, false).catch(() => {});
        } else if (allowAiControl() && !desktopServing) {
          void startDesktopServing().catch(() => {});
        }
      });
    });
    mountLifecycle.add('agent-policy', offPolicy);
  }
  // Ask an agent (device agents without local MCP): the desktop app's own agent
  // CLIs, one request at a time. Detection runs when the panel opens; one that
  // finds nothing hides the row until this document is opened again.
  let askAgentNothingFound = false;
  const openAskAgent = async (): Promise<void> => {
    const invoke = tauriInvoke();
    if (!invoke || !aiAllowed('agents')) return;
    const { openAgentAsk } = await import('../agent-ask.ts');
    if (!viewEl.isConnected) return;
    openAgentAsk({ viewEl, invoke, editor: liveEditorFactory, onNothingFound: () => { askAgentNothingFound = true; } });
  };
  const invitationsReady = mountToolAgentInvitations(tview, liveEditorFactory);
  const openAgentLink = async (): Promise<void> => {
    const { agentRelayBase } = await import('../../lib/agent-invitation-host.ts');
    if (agentRelayBase()) {
      await invitationsReady;
      if (viewEl.isConnected) showShareDialog(runtime, actionsEl, tview.tool.manifest);
      return;
    }
    if (desktopAgents) {
      const [{ openAgentControl }, { allowAiControl, setAllowAiControlPref, setListener }] = await Promise.all([
        import('../agent-connect.ts'), import('../../lib/live-agent-desktop.ts'),
      ]);
      if (!viewEl.isConnected) return;
      openAgentControl({
        allowed: allowAiControl,
        permitted: () => aiAllowed('agents'),
        async setAllowed(on) {
          const invoke = tauriInvoke();
          if (!invoke) throw new Error(t('This build cannot listen for agents.'));
          if (on && !aiAllowed('agents')) throw new AiPolicyError();
          if (on) { setAllowAiControlPref(true); await startDesktopServing(); return; }
          setAllowAiControlPref(false);
          desktopServing?.stop();
          desktopServing = null;
          desktopPill?.remove();
          desktopPill = null;
          await setListener(invoke, false);
        },
        connectedClient: () => (desktopServing?.session().connected() ? desktopServing.session().client() : ''),
        disconnect: () => { desktopServing?.disconnect(); desktopPill?.remove(); desktopPill = null; },
        renew: () => desktopServing?.renew(),
      });
      return;
    }
    const [{ openAgentConnect }, editor] = await Promise.all([import('../agent-connect.ts'), liveEditorFactory()]);
    if (!viewEl.isConnected) return;
    openAgentConnect({ viewEl, link: () => agentLink, setLink: (link) => { agentLink = link; }, editor });
  };
  return { desktopAgents, openAgentLink, openAskAgent, askAgentNothingFound: () => askAgentNothingFound, invitationsReady };
}

/** Live editing: the runtime subscriptions, the canvas edit tools and the collab wiring. */export async function wireLiveEditing(tview: ToolViewCtx): Promise<void> {
  await mountToolTextWorkspace(tview);
  const { TOOL_URL_BASE, actionsApi, actionsEl, backPillOpts, barSeq, brandVarsReady, canBulk, canSaveSession, canvasEditInput, canvasEl, collabHandle, contentEl, deckEditInput, deckLayout, docEditInput, documentLayout, editorLayout, fixedCanvasMode, frameCfg, hasTemplates, isPresent, mountLifecycle, nativeH, nativeW, outerEl, pagesCfg, pagesMode, presentAddress, profileToggle, renderFab, runtime, slot, stageEl, templateMeta, templateParam, templateSeededIds, toolId, transcribeSpec, urlFlags, urlHeight, urlWidth, viewEl } = tview;
  const documentId = `doc:${globalThis.crypto.randomUUID()}`;
  const { mountToolAgentGuidance, mountToolAgentInvitations, finishToolAgentShare } = await import('../tool-agent-guidance.ts');
  await mountToolAgentGuidance(tview, documentId);
  let agentInvitationsReady: Promise<void> | undefined;
  (
    globalThis as {
      __lollyCaptureMotion?: (fmt?: string, opts?: MotionCaptureOpts) => Promise<string | null>;
    }
  ).__lollyCaptureMotion = async (fmt = 'apng', opts = {}) => {
    try {
      const nw = opts.width ?? tview.tool.manifest.render.width ?? 600;
      const nh = opts.height ?? tview.tool.manifest.render.height ?? 600;
      // wait/duration/fps/repeat are the de-facto motion-timing opts the engine passes
      // through untouched (not in RuntimeExportOpts, like render-export.ts's exportOpts) -
      // build a typed local so the excess-property check doesn't trip at the call site.
      const exportOpts: {
        width: number;
        height: number;
        embedMeta: boolean;
        watermark: boolean;
        thumbnail: boolean;
        duration?: number;
        wait?: number;
        repeat?: number;
        fps?: number;
      } = { width: nw, height: nh, embedMeta: false, watermark: false, thumbnail: true };
      if (opts.duration !== undefined) exportOpts.duration = opts.duration;
      if (opts.wait !== undefined) exportOpts.wait = opts.wait;
      if (opts.repeat !== undefined) exportOpts.repeat = opts.repeat;
      if (opts.fps !== undefined) exportOpts.fps = opts.fps;
      const blob = await tview.exporting.exportUnscaled(() => runtime.export(contentEl, fmt, exportOpts), {
        shutter: false,
      });
      return await new Promise<string | null>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };
  // Copy-URL now lives in the actions bar (renderActions), alongside the export
  // buttons - its format/filename/dimension inputs are in the same element. The Share
  // dialog also offers a `.lolly` download (plans/114) when the tool has a session.
  let sharePanel: import('../export-share.ts').SharePanelHandle | undefined;
  if (actionsEl) {
    const lolly = makeLollyVehicle(
      tview.host,
      toolId,
      tview.tool.manifest,
      actionsApi?.sessionState,
      contentEl
    );
    wireUpCopyUrl(actionsEl, runtime, actionsEl, tview.tool.manifest, lolly);
    const { mountExportShare } = await import('../export-share.ts');
    sharePanel = mountExportShare(actionsEl, () => shareDialogOptions(runtime, actionsEl, tview.tool.manifest, lolly));
    mountLifecycle.add('export share controls', sharePanel.destroy);
  }
  // ── Templates, the person's own (plans/226 WP-1) ────────────────────────────────────
  // Three surfaces read the same per-tool list - the Save as… dialog's "Update ‹name›"
  // targets, the sidebar header's Templates button, and the mid-session chooser - so it
  // is resolved ONCE here (the profile record is already cached by the mount) and
  // refreshed after each change rather than re-read three times.
  //
  // One cast serves every profile-WRITING store below: HostV1's ProfileAPI is read-only
  // by contract, and the web host is the one that also has `set`.
  const profileHost = tview.host as unknown as UserTemplateHost & TemplateActionHost;
  const templatesBtn = viewEl.querySelector<HTMLButtonElement>('#templates-btn');
  let myTemplates: UserTemplate[] = [];
  const refreshMyTemplates = async (): Promise<UserTemplate[]> => {
    try {
      const { createUserTemplateStore } = await import('../../lib/user-templates.ts');
      myTemplates = await createUserTemplateStore(profileHost).list(toolId);
    } catch {
      /* user templates are best-effort - the tool still opens, just without them */
    }
    // The header button is rendered hidden for a tool with no built-in templates; a
    // template of the person's own is the other reason for it to exist.
    if (templatesBtn) templatesBtn.hidden = !(hasTemplates || myTemplates.length > 0);
    return myTemplates;
  };
  await refreshMyTemplates();
  /** Open the "Save as…" dialog, optionally on its template card. Assigned below when
   *  this tool can save at all; the Design Lolly menu's rows spend it through the ports. */
  let openSaveAs: ((focus?: 'project' | 'template') => Promise<void>) | null = null;
  // The render pill's Save half: an in-place quick-save. It reuses the exact same
  // export-aware save routine as the popup's Save button (performSave), but unlike
  // that button it does NOT navigate away - it's a checkpoint affordance. performSave
  // leaves the button disabled with a "Saved" label for its own navigate-away caller,
  // so we restore it here and clear the unsaved cue, briefly holding "Saved" as
  // confirmation before reverting to "Save".
  if (canSaveSession && actionsApi?.save) {
    const saveButton = tview.renderSaveBtn ?? document.createElement('button');
    const saveLabel = saveButton.querySelector<HTMLElement>('[data-save-label]');
    // The button's "Saved" confirmation + amber-cue clear, shared by the quick save below
    // and the Save dialog's save-to-library path.
    const flashSaved = (): void => {
      delete saveButton.dataset.saving;
      saveButton.disabled = false;
      tview.session.markSessionSaved(); // drop the amber unsaved cue
      saveButton.classList.add('is-just-saved');
      setTimeout(() => {
        if (saveLabel) saveLabel.textContent = t('Save');
        saveButton.classList.remove('is-just-saved');
      }, 1500);
    };
    // The "Save as…" dialog (plan 114): file into a PROJECT, or save the doc as a reusable
    // TEMPLATE for this tool. The pill's Save no longer opens it; the export panel's Save
    // as and the Design menu's Save as rows do. Everything the dialog does is injected
    // here, where host / runtime / stores / the Share vehicle are all in scope.
    openSaveAs = async (focus?: 'project' | 'template'): Promise<void> => {
      if (saveButton.dataset.saving) return; // mid-save
      if (document.querySelector('dialog.save-dialog')) return; // already open
      const [
        { openSaveDialog },
        { createFolderStore },
        { canSaveTemplate, createUserTemplateStore },
        { createUserToolStore },
        { setStartWith, startWith: readStartWith, templateDesignSystemStamp },
        { parseTemplateRef, userTemplateRef },
        { templateValuesFromSnapshot },
      ] = await Promise.all([
        import('../../lib/save-dialog.ts'),
        import('../../folders.ts'),
        import('../../lib/user-templates.ts'),
        import('../../lib/user-tools.ts'),
        import('../../lib/template-actions.ts'),
        import('../../lib/template-ref.ts'),
        import('../tool-session-snapshot.ts'),
      ]);
      const folderStore = createFolderStore(
        tview.host as unknown as Parameters<typeof createFolderStore>[0]
      );
      const tplStore = createUserTemplateStore(profileHost);
      const userToolStore = createUserToolStore(
        tview.host as unknown as Parameters<typeof createUserToolStore>[0]
      );
      // "Create a tool" turns a saved Design doc into the user's own listed tool - shown only
      // for a tool that can BE a user tool's base (Design today). See lib/user-tools.ts.
      const canCreateTool = toolId === 'design';
      const plainValues = (): Record<string, unknown> =>
        ({ ...Object.fromEntries(runtime.getModel().map((i) => [i.id, i.value])), __tokenLinks: tokenRestoreRefsOf(runtime.getModel()), ...(runtime.tokenSelection ? { __tokenSelection: runtime.tokenSelection } : {}) });
      // What a TEMPLATE keeps: the same session snapshot the save-to-library path writes,
      // minus the per-document identity and every `file` input (tool-session-snapshot.ts).
      // The export markers ride along, so a template opens at the size/format it was saved
      // at. The runtime model is the fallback for a tool with no export panel.
      const snapshot = (): Record<string, unknown> => actionsApi?.sessionState?.() ?? plainValues();
      const templateValues = (): Record<string, unknown> =>
        templateValuesFromSnapshot(snapshot(), tview.tool.manifest);
      const templateToast = (message: string): void => {
        void import('../../lib/sfx.ts').then(({ playSfx }) => playSfx('save'));
        void import('../../lib/undo-toast.ts').then(({ showUndoToast }) =>
          showUndoToast({
            message,
            actionLabel: t('Manage'),
            undo: () => navigateTo(`#/p/__templates__?tool=${encodeURIComponent(toolId)}`),
            duration: 6000,
          })
        );
      };
      const mine = await refreshMyTemplates();
      // The user template this tool currently starts new documents with, so the card's
      // checkbox tells the truth for the template being updated (plans/226 4.4).
      let startWithId: string | null = null;
      try {
        const parsed = parseTemplateRef(await readStartWith(profileHost, toolId));
        if (parsed?.kind === 'user') startWithId = parsed.id;
      } catch {
        /* "Start with" is best-effort - the checkbox just opens unticked */
      }
      // The project this session is already filed in, so the dialog's picker can
      // tell the truth on a re-save (plans/142 W1). Best-effort: an unfiled or
      // never-saved session resolves null and the picker falls back to the
      // last-picked project. (No async-IIFE shape here - the template-chooser
      // guard bans `await (async` across this file.)
      let currentFolderId: string | null = null;
      try { const slot = actionsApi?.getSlot?.(); if (slot) currentFolderId = folderStore.folderOfRef(await folderStore.list(), slot); } catch { currentFolderId = null; }
      const label = String(snapshot().__label ?? '').trim();
      const docName = actionsEl ? sessionName(actionsEl) : null;
      openSaveDialog({
        toolName: tview.tool.manifest.name,
        ...(docName ? { documentName: { get: docName.get, set: docName.set, placeholder: docName.placeholder() || t('Untitled') } } : {}),
        canSaveTemplate: canSaveTemplate(tview.tool.manifest.inputs),
        templateName: label || tRaw('{tool} template', { tool: tview.tool.manifest.name }),
        existingTemplates: mine.map((x) => ({ id: x.id, name: x.name })),
        startWithId, ...(focus ? { focus } : {}), currentFolderId,
        listFolders: () => folderStore.list().then((fs) => fs.map((f) => ({ id: f.id, name: f.name }))),
        createFolder: (name) => folderStore.create(name).then((f) => ({ id: f.id, name: f.name })),
        saveToLibrary: async (folderId) => {
          const ok = await actionsApi!.save!(saveButton, { folderId });
          if (ok) flashSaved();
          return ok;
        },
        saveTemplate: async ({ name, description, startWith }) => {
          const saved = await tplStore.save({
            toolId,
            name,
            description,
            values: templateValues(),
            designSystem: await templateDesignSystemStamp(tview.host),
          });
          if (startWith) await setStartWith(profileHost, toolId, userTemplateRef(saved.id));
          await refreshMyTemplates();
          templateToast(t('Saved as a template'));
        },
        updateTemplate: async (id, { description, startWith }) => {
          await tplStore.replace(id, templateValues());
          if (description) await tplStore.describe(id, description);
          if (startWith) await setStartWith(profileHost, toolId, userTemplateRef(id));
          // Un-ticking the box on the template this tool DOES start with is a real
          // "stop starting with this"; on another template it is simply left alone.
          else if (startWithId === id) await setStartWith(profileHost, toolId, null);
          await refreshMyTemplates();
          templateToast(t('Template updated'));
        },
        canCreateTool,
        toolFormats: tview.tool.manifest.render?.formats,
        createTool: async ({ title, description, icon, formats }) => {
          await userToolStore.save({
            title,
            description,
            icon,
            formats,
            baseToolId: toolId,
            values: plainValues(),
          });
        },
        shareWithRules: tview.tool.manifest.designTool ? undefined : () => {
          void import('../../lib/rules-launch.ts').then(({ shareCurrentWithRules }) =>
            shareCurrentWithRules(runtime, toolId, snapshot(), String(snapshot().__label || tview.tool.manifest.name))
          ).catch(error => announce((error as Error).message));
        },
        shareLolly: () => {
          const lolly = makeLollyVehicle(
            tview.host,
            toolId,
            tview.tool.manifest,
            actionsApi?.sessionState,
            contentEl
          );
          showShareDialog(runtime, actionsEl, tview.tool.manifest, lolly);
        },
        announce: (m) => announce(m),
        // tRaw, not t: every string the dialog renders is escape()d at its own sink, so a
        // param escaped here would reach the user as `O&#39;Brien`.
        t: tRaw,
      });
    };
    // Exposed for the export panel's Save as, which opens this same dialog - one label,
    // one meaning - rather than arming a file dialog for the next download.
    tview.openSaveAs = openSaveAs;
    // The pill's Save (and Cmd+S, and the Design rail's Save icon, which click it) is a
    // quick save: the same folder rule as the export sheet's Save, no dialog.
    const quickSave = async (): Promise<void> => {
      if (saveButton.dataset.saving) return; // mid-save
      const folderId = await actionsApi!.quickSaveFolder?.();
      const ok = await actionsApi!.save!(saveButton, folderId ? { folderId } : undefined);
      if (ok) flashSaved();
    };
    saveButton.addEventListener('click', () => {
      void quickSave();
    });
  }
  // New from template (plans/142 WP-1, universal since plans/226 WP-1): re-open the Start
  // chooser mid-session. Unlike the fresh-open seed (applyPatch, deliberately outside the
  // history), a mid-session pick REPLACES live content, so it applies through the
  // history-wrapped setInput - one ⌘Z restores the doc, exactly like the import panel's
  // commit. Blank/Escape/close resolve `{}` and apply nothing. Two doors reach it: the
  // Design Lolly menu's row (through the ports below) and the sidebar header's Templates
  // button - one implementation, so a template opens the same way in every layout. The
  // Design-only steps at the end are no-ops elsewhere (setDesignIntent returns early off
  // Design, refreshDesignExperience/poseTemplate are armed only with that chrome).
  let templateChooserBusy = false;
  const openTemplatesMidSession = async (): Promise<void> => {
    if (templateChooserBusy) return;
    templateChooserBusy = true;
    try {
      const [
        { openTemplateChooser, templateEditorPose },
        { shippedVariants, userVariants },
        { defaultHiddenTemplateRefs },
        { templateValuesFromSnapshot },
      ] = await Promise.all([
        import('../template-chooser.ts'),
        import('../../lib/template-ref.ts'),
        import('../../catalog/sync.ts'),
        import('../tool-session-snapshot.ts'),
      ]);
      // Both halves carry their ref + own flag, which is what turns each tile into a
      // managed one (hide / start with / rename / delete - plans/226 WP-3).
      const templates = [
        ...shippedVariants(toolId, templateMeta),
        ...userVariants(await refreshMyTemplates(), t('Yours')),
      ];
      if (!templates.length) return;
      // Held in a local first: the mount-gate contract test (tool-template-mount.
      // test.ts) forbids the literal `await openTemplateChooser(` file-wide, so the
      // fresh-open path can never regress into gating createRuntime on a click.
      // This callback runs long after mount, where waiting on the pick is the point.
      const pick = openTemplateChooser({
        toolName: tview.tool.manifest.name,
        title: t('New from template'),
        toolId,
        templates,
        host: tview.host,
        formats: tview.tool.manifest.render?.formats,
        galleryArt: tview.tool.manifest.galleryArt,
        hiddenDefaults: defaultHiddenTemplateRefs(),
        // Mid-session, so "Update from this document" on one of the person's own
        // templates has a document to take - the same snapshot a template save keeps.
        currentValues: () =>
          templateValuesFromSnapshot(
            actionsApi?.sessionState?.() ?? Object.fromEntries(runtime.getModel().map((i) => [i.id, i.value])),
            tview.tool.manifest
          ),
        onChanged: () => { void refreshMyTemplates(); },
        onPick: ({ templateId, category }) =>
          tview.history.setDesignIntent(inferDesignIntent({ templateId, templateCategory: category }), true),
        // Same navigate-away teardown as the fresh-open chooser: _cleanup calls
        // templatePickClose so the modal never outlives the view.
        onOpen: (close) => { if (tview.templatePickTornDown) close(); else tview.templatePickClose = close; },
      });
      const chosen = await pick;
      tview.templatePose = templateEditorPose(chosen);
      if (tview.templatePickTornDown || !viewEl.isConnected) return;
      // A template the person saved carries the `__export_*` markers of the document it
      // was made from (plans/226 C5); those are the export sheet's, not the model's, and
      // mid-session the sheet already holds this document's own. Seed the declared inputs
      // and leave the rest - setInput would be a no-op per key anyway, at one re-render
      // each, and a `__` key in templateSeededIds would reach the URL sync.
      const seeds = Object.entries(chosen ?? {}).filter(([k]) => !k.startsWith('__'));
      for (const [id] of seeds) templateSeededIds.add(id);
      for (const [k, v] of seeds) await runtime.setInput(k, v);
      if (seeds.length) {
        await migrateBlockRowIds(runtime);
        // setInput resolves no refs, so the template's {color.*} tokens + tool-URL
        // image stubs would render black/placeholder; run the mount's resolve pass
        // once, mirroring the fresh-open seed path above.
        if (!tview.templatePickTornDown && viewEl.isConnected) await runtime.resolveRefs();
        tview.refreshDesignExperience(true);
        tview.poseTemplate();
      }
    } catch (e) {
      tview.host.log?.('warn', 'template chooser failed: ' + String(e));
    } finally {
      templateChooserBusy = false;
    }
  };
  // The sidebar-layout door (plans/226 D11): the editor layout has no sidebar header, so
  // Design reaches the same function through its Lolly menu instead.
  templatesBtn?.addEventListener('click', () => {
    void openTemplatesMidSession();
  });
  // Darkroom's "Grade a video…" (plans/130): the tool authors the look and publishes
  // it as the `videoLook` hook extra (a baked .cube, key-guarded); the shell owns the
  // video pipeline. This button joins them - pick a video, hand the baked look plus
  // the tool's own texture params to the background grade job. The toast owns
  // progress; darkroom itself never decodes video.
  const gradeVideoBtn = viewEl.querySelector<HTMLButtonElement>('#grade-video-btn'); tview.gradeVideoBtn = gradeVideoBtn as ToolViewCtx['gradeVideoBtn'];
  if (gradeVideoBtn) {
    gradeVideoBtn.addEventListener('click', async () => {
      if (gradeVideoBtn.dataset.busy) return;
      gradeVideoBtn.dataset.busy = '1';
      try {
        const picked = await tview.host.assets.pick({ type: 'video', title: t('Grade a video') });
        if (!picked) return;
        let cube = '';
        try {
          const look = JSON.parse(runtime.getHydratedText('{{videoLook}}')) as {
            v?: number;
            on?: number;
            cube?: string;
          };
          // The envelope's `on` flag is the tool's own colour-identity test: an
          // untouched darkroom publishes an identity cube, and grading a clip
          // through it would re-encode for nothing AND stamp a colour-grade
          // credential the pixels don't earn. Only an active look counts.
          if (look?.v === 1 && look.on === 1 && typeof look.cube === 'string') cube = look.cube;
        } catch {
          /* no look authored yet - texture params may still make a grade */
        }
        const num = (id: string, dflt: number): number => {
          const v = Number(runtime.getModel().find((i) => i.id === id)?.value);
          return Number.isFinite(v) ? v : dflt;
        };
        const grain = Math.min(1, Math.max(0, num('grain', 0) / 100));
        const vignette = Math.min(1, Math.max(0, num('vignette', 0) / 100));
        if (!cube && grain === 0 && vignette === 0) {
          announce(t('Adjust the look first - this would output the video unchanged.'));
          return;
        }
        const { runVideoJobAsJob, videoJobRefusal } = await import('../../lib/video-jobs.ts');
        // A metadata-only probe so the caps refuse BEFORE a doomed decode starts -
        // the same check the catalog's inline mode shows next to Apply.
        const meta = await new Promise<{ w: number; h: number; durationSec: number } | null>(
          (resolve) => {
            const v = document.createElement('video');
            v.preload = 'metadata';
            v.muted = true;
            v.onloadedmetadata = () =>
              resolve({
                w: v.videoWidth,
                h: v.videoHeight,
                durationSec: Number.isFinite(v.duration) ? v.duration : 0,
              });
            v.onerror = () => resolve(null);
            v.src = picked.url;
          }
        );
        if (!meta) {
          announce(t("Couldn't read this video."));
          return;
        }
        const refusal = videoJobRefusal('grade', {
          longEdge: Math.max(meta.w, meta.h),
          durationSec: meta.durationSec,
          bytes: Number(picked.meta?.bytes ?? 0),
        });
        if (refusal) {
          announce(refusal);
          return;
        }
        const sourceName = String(picked.meta?.name ?? picked.id);
        runVideoJobAsJob(
          tview.host as unknown as import('../../lib/video-jobs.ts').VideoJobHost,
          {
            op: 'grade',
            source: picked,
            sourceName,
            grade: {
              cubeText: cube,
              lutLabel: t('Darkroom look'),
              lutIntensity: 1, // the baked cube already carries the LUT at its authored strength
              grain,
              grainSize: Math.min(4, Math.max(1, num('grainSize', 1.6))),
              vignette,
              seed: Math.round(num('seed', 7)),
              fps: 0, // source fps - a colour edit must not re-time the clip
              bitrate: 8_000_000,
            },
            ...(picked.meta?.aiGenerated === 'full' || picked.meta?.aiGenerated === 'partial'
              ? { aiGeneratedSource: picked.meta.aiGenerated as 'full' | 'partial' }
              : {}),
          },
          {
            onComplete: () => announce(t('Graded video saved to your uploads.')),
            onError: (err) =>
              tview.host.log('error', 'Video grade failed', { id: picked.id, error: String(err) }),
          }
        );
        announce(t('Grading in the background - watch the progress toast.'));
      } finally {
        delete gradeVideoBtn.dataset.busy;
      }
    });
  }
  // Transcribe (engine 1.150, render.transcribe). The whole affordance from one
  // declaration: listen to the named audio/video input, write cues into the named
  // text input. The heavy part is a background job (lib/stt-job.ts) whose toast
  // owns progress and cancel, exactly like the timeline panel's Generate
  // subtitles - the same consent sheet, the same stash/persist rungs, so a clip
  // transcribed once is never paid for twice.
  const transcribeBtn = viewEl.querySelector<HTMLButtonElement>('#transcribe-btn'); tview.transcribeBtn = transcribeBtn as ToolViewCtx['transcribeBtn'];
  if (transcribeSpec && transcribeBtn) {
    const { setupTranscribeControl } = await import('../transcribe-control.ts');
    setupTranscribeControl({
      btn: transcribeBtn,
      runtime: runtime as unknown as Parameters<typeof setupTranscribeControl>[0]['runtime'],
      host: tview.host as unknown as Parameters<typeof setupTranscribeControl>[0]['host'],
      spec: transcribeSpec,
      markSessionDirty: tview.session.markSessionDirty,
    });
  }

  // Wire up the remaining sidebar utility buttons (Shrink URL, Clear changes).
  const sidebarUtilsEl = viewEl.querySelector<HTMLElement>('#sidebar-utils'); tview.sidebarUtilsEl = sidebarUtilsEl as ToolViewCtx['sidebarUtilsEl'];
  if (sidebarUtilsEl) {
    sidebarUtilsEl
      .querySelector<HTMLButtonElement>('#shrink-url-btn')
      ?.addEventListener('click', function (this: HTMLButtonElement) {
        shrinkUrl(runtime, tview.tool.manifest, barSeq);
        const prev = this.textContent;
        this.textContent = t('Shrunk!');
        setTimeout(() => {
          this.textContent = prev;
        }, 1500);
      });
  }

  tview.presentation.mountCountdown();

  // WYSIWYG editor overlay (render.layout:'editor'): mount the direct-manipulation
  // layer over the live canvas. Dynamically imported (gated, never static) so it's
  // only pulled in for editor-layout tools - the engine and every other tool are
  // untouched. It reads/writes the flat `boxes` array through runtime.setInput.
  if (editorLayout && canvasEditInput && canvasEl && stageEl) {
    // The artboard is a resizable document. Restore its size from the URL's
    // reserved width/height (px) if present, then re-fit. Skipped in carousel mode -
    // the strip size is owned by syncStrip (from the page count/size inputs), and a
    // reserved ?width/?height must not overwrite it.
    if (!pagesMode && !fixedCanvasMode) {
      if ((urlWidth ?? 0) > 0) canvasEl.style.width = urlWidth + 'px';
      if ((urlHeight ?? 0) > 0) canvasEl.style.height = urlHeight + 'px';
      if ((urlWidth ?? 0) > 0 || (urlHeight ?? 0) > 0) tview.stageLayout.resetView();
    }
    // Resize the document: keep box coordinates fixed (they don't scatter), resize
    // the canvas, mirror it to the export dimensions so output matches, and re-fit.
    const setCanvasSize = (w: number, h: number, unit = 'px'): void => {
      // w/h are in `unit`; the artboard DOM is always px (a physical unit maps at the
      // 96-DPI CSS convention), while the export bar carries the physical size so the
      // output renders at the chosen DPI.
      const pxW = Math.round(unit === 'px' ? w : toCssPx({ value: w, unit: unit as Unit }));
      const pxH = Math.round(unit === 'px' ? h : toCssPx({ value: h, unit: unit as Unit }));
      canvasEl.style.width = pxW + 'px';
      canvasEl.style.height = pxH + 'px';
      actionsApi?.setDims?.({ width: w, height: h, unit });
      tview.session.markUserDirty('w');
      tview.session.markUserDirty('h');
      tview.stageLayout.resetView();
    };

    // --- Presentation mode (plan 112) ------------------------------------------------
    // A lazily-imported view state over the live canvas: it clones the rendered
    // `.lolly-frame-page` nodes out of contentEl into a body-level fullscreen deck stage
    // and never mutates the editor DOM, so exit restores the editor for free. Present is
    // reachable from the ⋯ menu (actions.present) and by opening a `?present` link.
    let presenter: import('../present-mode.ts').PresentController | null = null;
    // Debounced `s=` writer - mirrors updateFullParam, but no more than once per second
    // (reveal's MAX_REPLACE_STATE_FREQUENCY; Safari throttles replaceState). Writes the
    // reorder-proof frame id, so a deep link survives a later frame reorder.
    let sTimer: ReturnType<typeof setTimeout> | null = null;
    let sPending: string | null = null;
    const writePresentUrl = (mutate: (sp: URLSearchParams) => void): void => {
      const sp = new URLSearchParams(tview.stageLayout.currentQuery());
      mutate(sp);
      barSeq.v++;
      const q = sp.toString();
      replaceRouteUrl(q ? `${TOOL_URL_BASE}?${q}` : TOOL_URL_BASE);
    };
    const flushPresentAddress = (): void => {
      if (sPending == null) return;
      const s = sPending;
      sPending = null;
      writePresentUrl((sp) => {
        sp.set('present', '');
        if (tview.presentLoop) sp.set('kiosk', '');
        sp.set('s', s);
      });
    };
    const writePresentAddress = (frameId: string): void => {
      sPending = frameId;
      if (sTimer) return; // a write is already scheduled this window
      sTimer = setTimeout(() => {
        sTimer = null;
        flushPresentAddress();
      }, 1100);
    };
    /**
     * Open the deck. `at` starts on one frame (the top bar's "Present from this slide" and
     * the navigator's row menu both pass a frame id, which present-mode parses as an `s=`
     * address exactly like the deep link); `speaker` opens straight into the speaker view.
     * Both optional, so every existing caller - the rail's Present action, the `?present`
     * auto-entry - keeps its no-argument call and its behaviour.
     */
    const openPresenter = async (o?: { at?: string; speaker?: boolean; production?: boolean }): Promise<void> => {
      if (presenter) return;
      // Reserve the private window in the menu gesture, before imports or hydration await.
      let controlsWindow: Window | null = null;
      if (o?.production) {
        try { controlsWindow = window.open('about:blank', 'lolly-speaker', 'popup=yes,width=1280,height=900'); } catch { /* unavailable in this host */ }
      }
      if (o?.production && !controlsWindow) {
        const { showUndoToast } = await import('../../lib/undo-toast.ts');
        showUndoToast({ message: t('Allow popups to open private presentation controls.'), actionLabel: t('Dismiss'), undo: () => {} });
        return;
      }
      try {
      const { openPresentMode } = await import('../present-mode.ts');
      // `varsFrom` is read ONCE, at open, off `contentEl`'s inline `--brand-*` slots -
      // and `applyBrandVars` writes those asynchronously (seven awaited token resolves).
      // The `?present` deep link opens on the first rAF that sees a frame page, which on
      // a cold token cache is BEFORE the slots exist: `readScopeVars` returned [] and
      // every `var(--brand-on-primary, #ffffff)` box painted its white fallback, with no
      // second read to recover when the tokens arrived a moment later. So wait for the
      // same promise every other deep-link path waits on (plan 179 T7). On the menu path
      // this is one microtask - the promise settled during mount, long before the click -
      // and it carries brandVarsReady's own 3s cap, so a stalled fetch cannot wedge it.
      const { preparePresentSource } = await import('../present-web-check.ts');
      const presentSource = await preparePresentSource(runtime, { loop: tview.presentLoop, ready: brandVarsReady, isActive: () => !presenter && viewEl.isConnected });
      if (!presentSource) return;
      const transitionVal = String(
        runtime.getModel().find((i) => i.id === 'transition')?.value ?? 'slide'
      );
      // Derived from the manifest so an option added to the select can never be
      // silently downgraded to a push here (that is how `flight` was lost once).
      const deckTransitionOptions = (): Set<string> =>
        new Set(
          (
            (
              tview.tool.manifest.inputs.find((i) => i.id === 'transition') as
                | { options?: Array<string | { value?: unknown }> }
                | undefined
            )?.options ?? []
          )
            .map((o) => String(typeof o === 'string' ? o : (o?.value ?? '')))
            .filter(Boolean)
        );
      presenter = openPresentMode({
        ...(controlsWindow ? { production: tview.presentation.productionOptions(controlsWindow) } : {}),
        source: presentSource,
        // A frame id IS an `s=` address (present-mode resolves position / id / `h.f`), so
        // "from this slide" needs no second entry point - it just addresses the open.
        initial: o?.at || presentAddress,
        loop: tview.presentLoop,
        // The presenter stage is a body-level overlay, so it inherits none of the
        // `--brand-*` slots applyBrandVars wrote onto this canvas - hand it the canvas to
        // copy them from, or a box coloured `var(--brand-on-primary, #ffffff)` paints its
        // fallback while presenting and the brand colour while editing (plan 179 T7).
        varsFrom: contentEl,
        // Every value the manifest's `transition` select offers, and no more: the
        // presenter reads this one string as the deck's own transition, so a spelling
        // dropped here is a chosen option that silently becomes a push. `flight` (the
        // camera move over the canvas, plans/179 section 7) was exactly that - offered in
        // the sidebar, written to the model, honoured by the .pptx and mp4 exports, and
        // downgraded on the way into the one player that can actually fly it. Anything
        // unrecognised still falls back to the manifest's own default.
        transition: deckTransitionOptions().has(transitionVal)
          ? (transitionVal as 'slide' | 'fade' | 'morph' | 'flight')
          : 'slide',
        onAddress: tview.presentation.presenceAddress(contentEl, writePresentAddress),
        onClose: tview.presentation.presenceClose(contentEl, () => {
          presenter = null;
          if (sTimer) {
            clearTimeout(sTimer);
            sTimer = null;
          }
          sPending = null;
          // Leave the editor's own URL clean: drop the present params on exit.
          writePresentUrl((sp) => {
            sp.delete('present');
            sp.delete('kiosk');
            sp.delete('s');
          });
        }),
      });
      // "Speaker view" opens the deck AND its notes panel in one gesture. Done here rather
      // than as an option on openPresentMode because the controller's own `s` key toggles
      // the very same function - one implementation, two doors.
      if (o?.speaker) presenter?.speaker();
      } finally { if (!presenter) controlsWindow?.close(); }
    };

    // Document info and the saved title use the export filename.
    const { get: getFilename, set: setFilename } = sessionName(actionsEl);

    // History is a SINGLE-SLOT contract (`historyControls`), and this layout now has two
    // registrants: the overlay's rail pair and the top bar's. Fanning out here keeps the
    // slot single while letting both stay live - without it whichever registered last
    // would leave the other's buttons frozen at their mount-time enabled state.
    const historySyncs: Array<(canUndo: boolean, canRedo: boolean) => void> = [];
    const registerHistory = (sync: (canUndo: boolean, canRedo: boolean) => void): void => {
      historySyncs.push(sync);
      tview.historyControls = {
        sync: (canUndo, canRedo) => {
          for (const s of historySyncs) s(canUndo, canRedo);
        },
      };
      tview.history.refreshHistoryUI();
    };

    // The three Design chrome modules (plan 179 M1-M3). Declared here so the top bar's
    // Navigator toggle can reach a column that is mounted after it, and so teardown has
    // one list to fold into `_cleanup`.
    let designTopbar: import('../design-topbar.ts').DesignTopbar | null = null;
    let designNav: import('../design-navigator.ts').DesignNavigatorHandle | null = null;
    let designInspector: import('../design-inspector.ts').DesignInspectorHandle | null = null;
    let designInspectorFloat: import('../design-inspector-float.ts').DesignInspectorFloatHandle | null = null;
    let offEmojiDoc: (() => void) | null = null;


    await import('../free-canvas.ts')
      .then(async ({ initFreeCanvas }) => {
        if (!viewEl.isConnected) return; // navigated away before the chunk loaded
        // The host-UI profile setter is a web-shell extension (WebProfileAPI), not on
        // the engine's read-only ProfileAPI - surface it via a narrow cast so the
        // Document-info panel can toggle the provenance opt-in.
        const profileApi = tview.host.profile as typeof tview.host.profile & {
          set?: (p: Profile) => Promise<void>;
        };
        const { desktopAgents, openAgentLink, openAskAgent, askAgentNothingFound, invitationsReady } = wireDocumentAgents(tview, {
          actionsEl, canvasEl, isPresent, mountLifecycle, nativeH, nativeW, runtime, stageEl, toolId, viewEl,
          documentId, design: () => fc.design, mountToolAgentInvitations,
        });
        agentInvitationsReady = invitationsReady;
        const pageController = await createPageController(tview);
        // The docs pages mapped to this tool (lib/tool-guides.ts), read when the Lolly
        // menu opens, so the row appears once the list has arrived.
        let designGuideRows: ToolGuideRow[] = [];
        void toolGuideRows(toolId).then((rows) => { designGuideRows = rows; });
        const fc = initFreeCanvas({
          getActivePage: pageController ? pageController.port.active : undefined,
          getDesignPages: pageController ? pageController.port.get : undefined,
          viewEl,
          stageEl,
          canvasEl,
          outerEl,
          runtime,
          host: tview.host,
          input: canvasEditInput,
          nativeW,
          nativeH,
          rulesWorkspace: { fit: () => tview.stageZoom?.fit(), preserve: () => tview.stageZoom?.preserveView?.() },
          onDirty: tview.session.markUserDirty,
          canEdit: () => !tview.collabHandle || tview.collabHandle.role === 'writer',
          // In carousel mode the strip size is owned by syncStrip (page count/size inputs);
          // withholding setCanvasSize stops the artboard-resize + design-import paths from
          // clobbering the strip. (The rail's size control is the page-size picker instead.)
          setCanvasSize: pagesMode || fixedCanvasMode ? undefined : setCanvasSize,
          setDocumentSettings: ({ unit, dpi, width, height }) => {
            // Design owns a document-level unit/DPI.  The export panel remains the
            // physical-output surface, but it mirrors that document state rather than
            // maintaining a competing temporary unit preference.
            actionsApi?.setDims?.({ unit, dpi, width, height });
          },
          // Multi-page (carousel) mode: gives the overlay the page-count + page-size input
          // ids so its rail exposes a page stepper / size picker, and so it translates box
          // gestures by each frame's offset. Absent for single-page editors.
          pages: pagesCfg
            ? {
                countField: pagesCfg.count,
                widthField: pagesCfg.width,
                heightField: pagesCfg.height,
                min: pagesCfg.min ?? 1,
                max: pagesCfg.max ?? 6,
              }
            : undefined,
          // Frame-primitive mode (plan 93 F1b): frame field names so the overlay renders
          // frame-local + re-buckets on drop. Absent unless the canvas declares frameField.
          frame: frameCfg,
          // Restore workspace selection and timeline state through the editor's
          // public UI channel. Live changes stay in the address and outside Share.
          deepLink: resolveStarterDeepLink(tview),
          // Document-info panel: read/write the export/save name, plus at-a-glance
          // details. Name binds to the export bar's filename field (the canonical
          // save name); last-edited reads the resumed session's timestamp if any.
          info: {
            id: tview.tool.manifest.id,
            name: tview.tool.manifest.name,
            version: tview.tool.manifest.version,
            status: tview.tool.manifest.status,
            formats: tview.tool.manifest.render.formats,
            getFilename,
            setFilename,
            lastEdited: (async () => {
              if (!slot) return null;
              try {
                return (await tview.host.state.list()).find((s) => s.slot === slot)?.updatedAt || null;
              } catch {
                return null;
              }
            }) as () => string | Promise<string> | null | undefined,
            // Export provenance - a read-only view of the name/contact baked into the
            // file's metadata (see engine metadata.ts buildExportMeta) + the opt in/out
            // toggle. Only offered where the shell can persist the profile (host.profile.set).
            provenance:
              typeof profileApi.set === 'function'
                ? {
                    editHref: '#/profile?focus=use-details',
                    get: async () => {
                      const pr = await tview.host.profile.get();
                      const join = (a?: string, b?: string, sep = ' '): string => [a, b].map((s) => (s ?? '').trim()).filter(Boolean).join(sep);
                      return {
                        optedIn: pr.useDetails === true,
                        author: join(pr.firstname, pr.lastname),
                        contact: join(pr.email, pr.phone, ' · '),
                      };
                    },
                    setOptIn: async (on: boolean) => {
                      const cur = await tview.host.profile.get();
                      await profileApi.set!({ ...cur, useDetails: on });
                    },
                  }
                : undefined,
            // The design-system record (plans/319), in the export panel card's words.
            madeWith: () => madeWithLine(tview.runtime),
          },
          // Picking a Lolly link / saved session for a box image opens its inputs
          // first (configure → insert), same as the sidebar asset slots. The picker
          // passes mode 'edit' when re-opening the box's current Lolly render.
          editTool: (toolUrl: string, mode = 'insert') =>
            openEmbedEditor(tview.host, { editUrl: toolUrl, slotLabel: t('image'), mode }),
          // The editor is chromeless (no sidebar header), so the free-canvas rail
          // hosts a pair of visible undo/redo buttons. Since plan 179 M1 the design
          // top bar hosts a second pair, so `registerHistory` fans the single-slot
          // contract out to both rather than letting the later mount silence the
          // earlier one (the header pair can't exist in this layout, so no conflict).
          history: {
            undo: tview.history.undoHistory,
            redo: tview.history.redoHistory,
            ...tview.history.transactionActions(registerHistory),
          },
          // Design's menu actions use the same preference controls as the shell.
          chrome: {
            ...tview.designPreferences,
            // The menu row is labelled Save as, so it opens the dialog; the pill's Save
            // is the quick save.
            saveToLibrary:
              canSaveSession && openSaveAs
                ? () => {
                    void openSaveAs!();
                  }
                : undefined,
            // The same dialog, opened on its template card (plans/226 4.1) - so the menu
            // offers both destinations by name instead of one row that hides the other.
            saveAsTemplate:
              canSaveSession && openSaveAs
                ? () => {
                    void openSaveAs!('template');
                  }
                : undefined,
          },
          // Primary actions as prominent rail icons (the chromeless editor has no
          // bottom pill). Each delegates to the tool's existing handler/button so
          // the export/save/copy/share logic isn't duplicated: Export opens the
          // export popup, Save is the in-place checkpoint save, Copy writes the
          // rendered output, Share copies a shareable link. dirtyRef lets the rail
          // Save icon mirror the render pill's amber "unsaved" cue.
          actions: {
            export: () => renderFab?.click(),
            save: () => tview.renderSaveBtn?.click(),
            copy: () => viewEl.querySelector<HTMLButtonElement>('[data-action="copy"]')?.click(),
            share: () =>
              actionsEl?.querySelector<HTMLButtonElement>('[data-action="copy-url"]')?.click(),
            // Present the frames as a fullscreen deck (plan 112). Fire-and-forget: the
            // presenter module is lazily imported on first use. An optional frame id starts
            // the deck there - what the navigator's "Present from here" row spends.
            present: (atFrameId?: string) => {
              void openPresenter(atFrameId ? { at: atFrameId } : undefined);
            },
            // Offered when the tool has templates of EITHER kind (plans/226 WP-1): a
            // person's own template is as good a reason to re-open the chooser as a
            // shipped one, and the list is already resolved for the Save as… dialog.
            newFromTemplate: hasTemplates || myTemplates.length > 0
              ? () => {
                  void openTemplatesMidSession();
                }
              : undefined,
            // The chromeless editor's home for "Bulk from rows" - the sidebar header
            // button that carries it everywhere else does not exist in this layout.
            bulk: canBulk
              ? () => {
                  tview.session.openBulk();
                }
              : undefined,
            // Connect an AI agent (plans/289 D1): Design only, because the agent's
            // vocabulary is Design's layer operations. The module loads on first use.
            // Offered in the desktop app (its own listener), and in a browser only where
            // the tab may reach loopback: a development build, or a build made with
            // VITE_LIVE_AGENT=1 whose CSP allows ws://127.0.0.1 (the served CSPs do not
            // yet; widening them is a reviewed security change).
            agent: toolId === 'design' && !isPresent && (desktopAgents || !import.meta.env?.PROD || import.meta.env?.VITE_LIVE_AGENT === '1' || import.meta.env?.VITE_LIVE_RELAY)
              ? () => {
                  void openAgentLink();
                }
              : undefined,
            askAgent: toolId === 'design' && !isPresent && desktopAgents
              ? () => {
                  void openAskAgent();
                }
              : undefined,
            askAgentShown: () => aiAllowed('agents') && !askAgentNothingFound(),
            // "Read the guide" (plan 354 D6): Design's door to the help dialog, which the
            // sidebar layouts open from the button beside the tool name.
            guide: () => {
              tview.openGuide = showToolGuide(tview.tool.manifest, designGuideRows);
            },
            guideShown: () => designGuideRows.length > 0 || hasGuide(tview.tool.manifest),
            canSave: canSaveSession,
            dirtyRef: tview.renderSaveBtn,
          },
        } as Parameters<typeof initFreeCanvas>[0]);
        if (pageController) {
          pageController.bind(fc);
          fc.design.pages = pageController.port;
          mountLifecycle.add('design pages', () => pageController.destroy());
        } maybeMountStarterPosterCue(tview);
        // The Design chrome: top bar, navigator, inspector and slide workspace (plan 179).
        const chromeReady = Promise.all([
          import('../design-topbar.ts'),
          import('../design-navigator.ts'),
          import('../design-inspector.ts'),
          import('../design-inspector-float.ts'),
          import('../design-panels.ts'),
          import('../design-slide-view.ts'),
        ])
          .then(([{ mountDesignTopbar }, { initDesignNavigator }, { initDesignInspector }, { wireDesignInspectorFloat }, { mountDesignPanels }, { mountDesignSlideWorkspace }]) => {
            if (!viewEl.isConnected) return;
            const design = fc.design;
            let workspace: ReturnType<typeof mountDesignPanels> | null = null;
            let designSlides: ReturnType<typeof mountDesignSlideWorkspace> | null = null;

            // The navigator is the only writer of a stage side reserve via the overlay's arbiter.
            // The RIGHT number is always 0 because the edge dock nudges `#view` with `--dock-w`,
            // so passing the inspector width here as well would reserve the same space twice.
            //
            // `pushWidths` keeps workspace panels and column widths aligned.
            let navW = 0;
            const pushWidths = (): void => {
              if (workspace) workspace.sync(); else design.setColumnWidths(navW, 0);
            };

            // One right-hand panel: the inspector docks in lib/edge-dock.ts so nothing overlaps it.
            const INSP_KEY = 'lolly-design-inspector';
            let inspectorOpen = false;
            const setInspectorOpen = (open: boolean): void => {
              designInspectorFloat?.setOpen(open);
            };

            // (a) The top bar. Every port is a live read off the overlay or this view; the
            // bar holds no state of its own beyond its own open menu.
            designTopbar = mountDesignTopbar({
              toolName: tview.tool.manifest.name,
              variants: canSaveSession ? actionsApi?.openVariants : undefined,
              bulk: canBulk ? tview.session.openBulk : undefined,
              templates: () => hasTemplates || myTemplates.length ? openTemplatesMidSession : undefined,
              stageEl,
              canvasEl,
              // The Home pill moved out of the view's corner and into the bar's left slot
              // (see the render gate above), so the bar emits it and we wire it here.
              backPillHtml: backHomeHtml(backPillOpts),
              history: { undo: tview.history.undoHistory, redo: tview.history.redoHistory, register: registerHistory },
              revisions: actionsApi?.history || collabHandle?.history ? { open: () => { void tview.session.openRevisions(); } } : undefined,
              intent: {
                get: () => tview.designIntent,
                set: (value) => {
                  const next = DESIGN_INTENT_OPTIONS.find(
                    (option) => option.value === value
                  )?.value;
                  if (next) tview.history.setDesignIntent(next, true);
                },
                options: DESIGN_INTENT_OPTIONS,
              },
              ...(frameCfg ? {
                viewMode: {
                  get: () => designSlides?.slideView.getMode() ?? 'canvas',
                  set: (mode) => designSlides?.slideView.setMode(mode),
                  visible: () => designSlides?.slideView.visible() ?? false,
                },
              } : {}),
              zoom: {
                fitAll: () => tview.stageZoom?.fit(),
                // Deliberately the overlay's own focus path (`fc-focus-rect`), not a rect this
                // view converts: the overlay owns the canvas→client mapping, and the navigator
                // and the timeline already frame artboards through exactly this door.
                fitArtboard: () => {
                  const id = design.activeFrameId();
                  if (id) design.artboard.focus(id);
                },
                fitSelection: () => tview.stageZoom?.fitSelection(),
                hasSelection: () => design.selection.get().length > 0,
                zoomBy: (f) => {
                  tview.stageZoom?.zoomBy(f);
                },
                zoomTo: (abs) => {
                  tview.stageZoom?.zoomTo(abs);
                },
                actual: () => tview.stageZoom?.actual() ?? 0,
                subscribe: (cb) =>
                  tview.stageZoom?.subscribe(cb) ??
                  (() => {
                    /* no stage nav: nothing to follow */
                  }),
              },
              timeline: {
                toggle: () => design.toggleTimeline(),
                isOpen: () => design.isTimelineOpen(),
              },
              timelineEnabled: () => designTimelineEnabled(tview.designIntent),
              navigator: {
                toggle: () => {
                  const n = designNav;
                  if (n) n.setOpen(!n.isOpen());
                },
                isOpen: () => !!designNav?.isOpen(),
              },
              // The inspector's only show/hide control from outside the panel. Its detachable
              // controller decides whether "open" restores the edge column or the floating
              // box; the top bar only asks for the shared live surface.
              inspector: {
                toggle: () => setInspectorOpen(!inspectorOpen),
                isOpen: () => inspectorOpen,
              },
              // …and the same column's other occupant the bar has to know about: while the
              // compact zoom bar is docked it carries Fit / NN% / ±, so the bar drops its own
              // copy of them rather than showing the five verbs twice.
              dock: {
                // Docked AND on screen: a collapsed column hides its body, so a bar that read
                // occupancy alone dropped Fit / NN% / ± (and the mark, and the avatar) for a
                // compact zoom bar nobody could see.
                zoomDocked: () => isDocked('zoom') && !edgeDockCollapsed(),
                subscribe: (cb) => onDockChange(cb),
              },
              share: sharePanel, recipientPreview: design.recipientPreview,
              present: (o) => {
                void openPresenter(o);
              },
              exportSheet: (o) => {
                if (o?.format) actionsApi?.setFormat?.(o.format);
                renderFab?.click();
              },
              // The deck-wide Narrate row (plans/180 section 8). Undefined where the overlay
              // offers no narration - no speech bridge, no frames - and then there is no row.
              narrate: design.narrationActions,
              narrationEnabled: () => designNarrationEnabled(tview.designIntent),
              model: {
                getInput: (id) => runtime.getModel().find((i) => i.id === id)?.value,
                // Caught, not floated: the bar writes doc-level inputs the MANIFEST declares
                // (`autoAdvance`), and a tool that has not declared one yet must leave a log
                // line rather than an unhandled rejection on the page.
                setInput: (id, v) => {
                  tview.session.markUserDirty(id);
                  void Promise.resolve(runtime.setInput(id, v as InputValue)).catch((e: unknown) =>
                    tview.host.log?.('warn', `top bar could not set "${id}": ${String(e)}`)
                  );
                },
              },
              // Loop is the reserved `?kiosk` flag, not a model field: it describes how the
              // deck is PLAYED, and a shared link is how that travels.
              loop: {
                get: () => tview.presentLoop,
                set: (v) => {
                  tview.presentLoop = v;
                  writePresentUrl((sp) => {
                    if (v) sp.set('kiosk', '');
                    else sp.delete('kiosk');
                  });
                },
              },
              onFileMenu: (anchor) => design.openLollyMenu(anchor),
              // The avatar is ADOPTED (moved), so exactly one surface holds it at a time. The
              // bar is its home while the right column is closed; when the compact zoom bar
              // takes the column the bar hands the avatar to that bar instead (profileDock
              // below), so the profile menu is always reachable and never doubled.
              profileEl: profileToggle ?? undefined,
              // The docked compact zoom bar is the stage nav's own pill, so its element is
              // where the avatar goes while the column holds it. Null before the pill exists
              // (or on a layout that builds none), which the bar reads as "keep it".
              profileDock: () => tview.stageZoom?.profileHome() ?? null,
              // A document can only be presented (or have an artboard framed) if the tool
              // declares a frame primitive AND the document actually holds one.
              hasFrames: () => {
                if (!frameCfg) return false;
                if (design.activeFrameId()) return true;
                const kindField = (design.model.cfg as { kindField?: string }).kindField || 'kind';
                const frameKind = design.model.frame?.frameKind || frameCfg.frameKind || 'frame';
                return design.model
                  .getBoxes()
                  .some((b) => String(b[kindField] ?? '') === frameKind);
              },
              activeFrameId: () => design.activeFrameId(),
              ...(openSaveAs ? { onSave: () => { void openSaveAs('project'); } } : {}),
            });
            tview.syncDesignIntentChrome = () => {
              designSlides?.sync();
              designTopbar?.sync();
              designInspector?.sync();
            };
            tview.applyDesignIntentLayout = (outcome) => {
              if (outcome.openNavigator && !designNav?.isOpen()) designNav?.setOpen(true);
              if (!outcome.openNavigator && designNav?.isOpen()) designNav.setOpen(false);
              if (outcome.openTimeline !== design.isTimelineOpen()) design.toggleTimeline();
            };
            tview.refreshDesignExperience(Boolean(templateParam));
            // No frame primitive at all: there is no deck here and never will be, so the
            // Present split is not disabled - it is not offered.
            if (!frameCfg) {
              const split = designTopbar.el.querySelector<HTMLElement>('.dtb-split');
              if (split) split.hidden = true;
            }
            // The bar's Home pill is not in the DOM when the view-wide mountBackPill() runs
            // (this callback is a dynamic import behind it), so wire the bar's own subtree.
            mountBackPill(designTopbar.el, { intercept: tview.session.backPillIntercept });
            mountHomeFab(designTopbar.el, { intercept: tview.session.backPillIntercept });
            // Renaming in Export participates in document recovery.
            const onFilenameInput = (e: Event): void => {
              if ((e.target as HTMLElement | null)?.closest?.('[data-action="filename"]')) {
                tview.session.markUserDirty('filename');
              }
            };
            actionsEl?.addEventListener('input', onFilenameInput);

            // (b) The navigator column (slides / artboards + the active frame's layers).
            const NAV_KEY = 'lolly-design-nav';
            designNav = initDesignNavigator({
              stageEl,
              canvasEl,
              skin: 'column',
              model: design.model,
              pages: design.pages,
              selection: design.selection,
              artboard: design.artboard,
              thumb: design.thumb,
              actions: design.navigatorActions,
              // Notes to voice (plans/180): undefined on a host with no speech bridge, and
              // then the row's dot is the speaker-notes mark it has always been.
              narration: design.narrationActions,
              initiallyOpen: urlFlags.has('_nav') ? urlFlags.get('_nav') === '1' : readColumnPref(NAV_KEY),
              onOpenChange: (open) => {
                if (!workspace?.adjusting) { writeColumnPref(NAV_KEY, open); updateRouteParams({ _nav: open ? '1' : '0' }); }
                if (open) workspace?.activate('navigator');
                workspace?.sync();
                designTopbar?.sync();
              },
              onWidthChange: (px) => {
                navW = px;
                pushWidths();
              },
            });
            if (frameCfg && designNav) {
              designSlides = mountDesignSlideWorkspace({
                stageEl, canvasEl, navEl: designNav.el, design, fullDesign: design, stageZoom: tview.stageZoom,
                getIntent: () => tview.designIntent, savedViewMode: tview.initialValues.__workspace_view_mode,
                urlViewParam: urlFlags.get('_viewMode'),
                quietWrite: (boxes) => { void runtime.setInputNoHistory?.(design.model.blockId, boxes as InputValue); },
                canEdit: () => !tview.collabHandle || tview.collabHandle.role === 'writer',
                narrationEnabled: () => designNarrationEnabled(tview.designIntent),
                onUrlChange: (mode) => { tview.designViewMode = mode; updateRouteParams({ _viewMode: mode }); },
                onChange: () => { tview.designViewMode = designSlides?.slideView.explicitMode() ?? null; },
                onSyncTopbar: () => designTopbar?.sync(),
              });
              tview.designViewMode = designSlides.slideView.explicitMode();
            }
            if (!slot && templateParam) tview.applyDesignIntentLayout(tview.session.currentDesignOutcome());

            // (c) The inspector column, then hand it to the overlay so the object bar's
            // Text / More / Dims / Stroke buttons reveal its sections instead of opening
            // the one-slot popovers.
            //
            // It is built DETACHED and never appended to the stage: `setInspectorOpen` puts
            // it in the one right-hand column, which is also what takes it back out. Its own
            // header close button comes back here through `onClose` for the same reason - so
            // the panel and the bar's toggle can never disagree about where it is.
            // The emoji row in the Document section. It has to be here: the editor
            // layouts render no sidebar (history.ts marks them chromeless), so the
            // dock is the ONLY place a person can choose a set in Design or Doc
            // Studio, and without this option the row drew as an empty string.
            // The control is imported lazily, exactly as the sidebar does it, so
            // opening Design never pulls its stylesheet chunk in by itself.
            const emojiPort: InspectorEmojiPort | undefined = tview.host.emoji ? {
              host: tview.host,
              mount: lazyEmojiControl,
              specimen: async () => {
                const scratch = document.createElement('div');
                scratch.textContent = '\u{1f600}\u{1f60d}\u{1f914}\u{1f60e}\u2764\ufe0f';
                await runtime.applyEmojiToDom(scratch, { track: false, idScope: 'inspector-specimen' });
                return scratch.innerHTML;
              },
              // Live reads, both of them: the sidebar section registers the holder
              // AFTER this dock is built (it seeds last, once the link and the
              // session are settled), and a choice made in either surface has to be
              // the one the other shows.
              value: emojiDocumentStyle,
              onChange: setEmojiDocumentStyle,
            } : undefined;
            // The theme the document is shown in (plan 291 W4): runtime, address, canvas
            // variables and saved session move together (lib/document-theme.ts). The
            // controller is the view's one (stage-layout.ts, plans/319 A4), shared with
            // the sidebar's Design system section, so a choice made in either surface is
            // the one both show; the inspector only subscribes to that controller.
            const documentTheme = tview.documentTheme;
            tview.mountLifecycle.add('document theme in the inspector', documentTheme.subscribe(() => designInspector?.sync()));
            designInspector = initDesignInspector({
              stageEl,
              ...(emojiPort ? { emoji: emojiPort } : {}),
              theme: documentTheme,
              canvasEl,
              model: design.model,
              selection: design.selection,
              artboard: design.artboard,
              actions: design.inspectorActions,
              guides: design.guides,
              // The Narrate button under the Speaker notes, and the document's own narration
              // settings. Absent means neither is drawn (plans/180 section 8).
              narration: design.narrationActions,
              narrationEnabled: () => designNarrationEnabled(tview.designIntent),
              videoWorkspace: () => tview.designIntent === 'video' || tview.designIntent === 'screencast',
              fonts: design.fonts,
              // Document health asks the SAME registry vector export uses whether a
              // rendered run has real font bytes. Kept lazy: opening Design without
              // its inspector never pulls the font registry into this chunk.
              resolveFont: (style, text, place) => resolveDesignFont(tview, style, text, place),
              voices: tview.host.speech?.voices ? () => tview.host.speech!.voices() : undefined,
              ...designTokenInspectorOptions(runtime, tview.host, design.model, tview.inputHistory, design.fields),
              // The panel skips its whole render while closed, and it is built DETACHED - so
              // without this it was constructed "open" and rebuilt its full property column on
              // every selection change and every commit, for a node that was never in the
              // document. The dock's own setOpen(true) forces a fresh sync on the way in.
              initiallyOpen: false,
              // The close button removes the column from the page, which drops focus to
              // <body>; the bar's toggle is the only way back in, so it takes the keyboard.
              onClose: () => {
                setInspectorOpen(false);
                designTopbar?.focusInspectorToggle();
              },
            });
            // A value settled elsewhere (the seed, or the sidebar on a layout that
            // has one) rebuilds the dock's row, so the two surfaces cannot disagree.
            offEmojiDoc = onEmojiDocumentChange(() => designInspector?.sync());
            designInspectorFloat = wireDesignInspectorFloat({
              stage: stageEl,
              inspector: designInspector,
              onOpenChange: (open, reason) => {
                inspectorOpen = open;
                if (reason === 'user' && !workspace?.adjusting) { writeColumnPref(INSP_KEY, open); updateRouteParams({ _inspector: open ? '1' : '0' }); }
                if (open) workspace?.activate('inspector');
                workspace?.sync();
                designTopbar?.sync();
              },
              onSheetHeight: height => workspace?.sheetHeight(height),
            });
            workspace = mountDesignPanels({
              stage: stageEl, canvas: canvasEl, design, navigator: designNav,
              inspector: designInspectorFloat,
              more: anchor => design.openLollyMenu(anchor),
            });
            // The object bar's Text / More / Dims / Stroke buttons reveal a section, and that
            // can arrive while the column is out of the dock - so the handle the overlay gets
            // asks for a slot FIRST and then scrolls. Wrapped here rather than inside the
            // column, because taking a dock slot is this view's job, not the panel's.
            design.setInspector({
              reveal: (section) => {
                setInspectorOpen(true);
                designInspector?.reveal(section);
              },
            });
            // Restored from the device-local open preference. The detachable controller
            // independently remembers whether that means the edge column or a float box.
            if (urlFlags.has('_inspector') ? urlFlags.get('_inspector') === '1' : readColumnPref(INSP_KEY)) setInspectorOpen(true);
            // BOTH columns are mounted after the bar, and neither announces its state at
            // mount: the navigator fires `onOpenChange` only from its own setOpen, and the
            // inspector's is now a dock request this view makes. So the bar's own `sync()`
            // (which ran inside mountDesignTopbar, when both handles were still null) had
            // every toggle reading `aria-pressed="false"` over an open column: a screen
            // reader told the panel was off while it was on, and the pressed styling never
            // painted. One sync here, once all three exist, with the real state.
            tview.syncDesignIntentChrome(); maybeMountDesignContextualBar(tview, stageEl, canvasEl, design, setInspectorOpen, () => designInspector, () => { renderFab?.click(); });

            const prevChromeCleanup = viewEl._cleanup;
            viewEl._cleanup = () => {
              workspace?.destroy();
              actionsEl?.removeEventListener('input', onFilenameInput);
              // Unregister the inspector BEFORE destroying it, so a late object-bar rebuild
              // cannot reveal a section on a column that is already gone - and take it out of
              // the shared right-hand column, which outlives this view and would otherwise
              // keep a slot for an element nobody owns any more.
              try {
                design.setInspector(null);
              } catch (e) {
                console.error(e);
              }
              try {
                designInspectorFloat?.destroy();
              } catch (e) {
                console.error(e);
              }
              designInspectorFloat = null;
              offEmojiDoc?.();
              offEmojiDoc = null;
              for (const part of [designSlides, designInspector, designNav, designTopbar]) {
                try {
                  part?.destroy();
                } catch (e) {
                  console.error(e);
                }
              }
              designSlides = null;
              designInspector = designNav = designTopbar = null;
              tview.syncDesignIntentChrome = () => {};
              tview.applyDesignIntentLayout = () => {};
              prevChromeCleanup?.();
            };
          });

        tview.poseTemplate = () => fc.applyUi(tview.templatePose);
        const detachEditorApi = attachCanvasEditorApi(fc);
        const prevCleanup = viewEl._cleanup;
        viewEl._cleanup = () => {
          detachEditorApi();
          tview.poseTemplate = () => {};
          try {
            fc.destroy();
          } catch (e) {
            console.error(e);
          }
          prevCleanup?.();
        };
        await chromeReady;
      })
      .catch((err: unknown) => {
        console.error('[design] editor overlay failed to load:', err);
        throw err;
      });

    // `?present` auto-entry: open the deck once the canvas has rendered its frame pages
    // (the runtime paints on mount asynchronously, so poll a few frames for them).
    if (isPresent) {
      let tries = 0;
      const tryOpen = (): void => {
        if (!viewEl.isConnected || presenter) return;
        if (contentEl.querySelector('.lolly-frame-page')) {
          void openPresenter();
          return;
        }
        if (tries++ < 120) requestAnimationFrame(tryOpen); // ~2s at 60fps, then give up
      };
      requestAnimationFrame(tryOpen);
    }

    // ── Editor keyboard verbs (plan 179 M1 section 4) ────────────────────────────
    //
    // Three document-level chords, and only in this layout - a chromeless editor has no
    // visible pill to reach for, so Save and Export need a key. Each delegates to the
    // button that already owns the behaviour, so there is exactly one implementation.
    //
    // NOT Cmd/Ctrl+Shift+P: Firefox opens a private window on it and will not let a page
    // intercept, so a shortcut printed in a menu would silently do the wrong thing on one
    // browser. Cmd/Ctrl+Return is free everywhere and reads as "go".
    //
    // `z`/`y` stay with onHistoryKey and the canvas keeps its own bare-key chords; nothing
    // here collides. A text field always wins - typing beats every shortcut.
    const onDocKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (isTextEditing()) return;
      const k = e.key.toLowerCase();
      if (k === 's') {
        e.preventDefault();
        tview.renderSaveBtn?.click();
        return;
      }
      if (k === 'e') {
        e.preventDefault();
        renderFab?.click();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        void openPresenter();
      }
    };
    window.addEventListener('keydown', onDocKey);

    // Fold the presenter into teardown so navigating away closes the deck cleanly.
    const prevCleanupPresent = viewEl._cleanup;
    viewEl._cleanup = () => {
      window.removeEventListener('keydown', onDocKey);
      try {
        presenter?.close();
      } catch (e) {
        console.error(e);
      }
      prevCleanupPresent?.();
    };
  }

  // Multi-page rich-text document editor (render.layout:'document'). Mounts the
  // document overlay over the live canvas, reading/writing the flat `content` blocks
  // array through runtime.setInput - the same chromeless-canvas + export scaffolding as
  // the editor layout, but a word-processor UI instead of the free-canvas overlay.
  if (documentLayout && docEditInput && canvasEl && stageEl) {
    if ((urlWidth ?? 0) > 0) canvasEl.style.width = urlWidth + 'px';
    if ((urlHeight ?? 0) > 0) canvasEl.style.height = urlHeight + 'px';
    if ((urlWidth ?? 0) > 0 || (urlHeight ?? 0) > 0) tview.stageLayout.resetView();
    const docReadOnly = isIframeMode() || tview.urlNostage || urlFlags.has('readonly') || (!!collabHandle && collabHandle.role !== 'writer');
    if (docReadOnly) viewEl.querySelector('.tool-layout')?.classList.add('is-doc-readonly');
    else {
    const setCanvasSize = (w: number, h: number, unit = 'px'): void => {
      const pxW = Math.round(unit === 'px' ? w : toCssPx({ value: w, unit: unit as Unit }));
      const pxH = Math.round(unit === 'px' ? h : toCssPx({ value: h, unit: unit as Unit }));
      canvasEl.style.width = pxW + 'px';
      canvasEl.style.height = pxH + 'px';
      actionsApi?.setDims?.({ width: w, height: h, unit });
      tview.session.markUserDirty('w');
      tview.session.markUserDirty('h');
      tview.stageLayout.resetView();
    };
    import('../doc-editor.ts')
      .then(({ initDocEditor }) => {
        if (!viewEl.isConnected) return; // navigated away before the chunk loaded
        const dc = initDocEditor({
          viewEl,
          stageEl,
          canvasEl,
          runtime,
          host: tview.host,
          input: docEditInput,
          inputs: tview.tool.manifest.inputs ?? [],
          nativeW,
          nativeH,
          onDirty: tview.session.markUserDirty,
          setCanvasSize,
          editTool: (toolUrl: string, mode = 'insert') =>
            openEmbedEditor(tview.host, { editUrl: toolUrl, slotLabel: t('image'), mode }),
          history: {
            undo: tview.history.undoHistory,
            redo: tview.history.redoHistory,
            register: (sync: (canUndo: boolean, canRedo: boolean) => void) => {
              tview.historyControls = { sync }; tview.history.refreshHistoryUI();
            },
          },
          revisions: actionsApi?.history || collabHandle?.history ? { open: () => { void tview.session.openRevisions(); } } : undefined,
          actions: {
            export: () => renderFab?.click(),
            save: () => tview.renderSaveBtn?.click(),
            canSave: canSaveSession,
            dirtyRef: tview.renderSaveBtn,
          },
        } as Parameters<typeof initDocEditor>[0]);
        const prevCleanup = viewEl._cleanup;
        viewEl._cleanup = () => {
          try { dc.destroy(holdUntilGone(stageEl)); } catch (e) { console.error(e); }
          prevCleanup?.();
        };
      })
      .catch((err: unknown) => console.error('[doc-studio] document editor failed to load:', err));
    }
  }

  // Slide-deck editor (render.layout:'deck', e.g. Deck Builder). Mounts an on-canvas overlay
  // into the stage subtree (a sibling region of #tool-canvas - survives the canvas repaint)
  // that decorates the live deck for in-place editing + thumbnail-rail navigation. Dynamically
  // imported so it's only pulled in for deck-layout tools. The sidebar stays (deck is NOT
  // chromeless), so this ADDS to the sidebar rather than replacing it.
  if (deckLayout && deckEditInput && canvasEl && stageEl) {
    import('../deck-editor.ts')
      .then(({ initDeckEditor }) => {
        if (!viewEl.isConnected) return; // navigated away before the chunk loaded
        const de = initDeckEditor({
          viewEl,
          stageEl,
          canvasEl,
          runtime,
          host: tview.host,
          input: deckEditInput,
          inputs: tview.tool.manifest.inputs ?? [],
          nativeW,
          nativeH,
          onDirty: tview.session.markUserDirty,
          editTool: (toolUrl: string, mode = 'insert') =>
            openEmbedEditor(tview.host, { editUrl: toolUrl, slotLabel: t('image'), mode }),
          history: {
            undo: tview.history.undoHistory,
            redo: tview.history.redoHistory,
            register: (sync: (canUndo: boolean, canRedo: boolean) => void) => {
              tview.historyControls = { sync };
              tview.history.refreshHistoryUI();
            },
          },
          actions: {
            export: () => renderFab?.click(),
            save: () => tview.renderSaveBtn?.click(),
            canSave: canSaveSession,
            dirtyRef: tview.renderSaveBtn,
          },
        } as Parameters<typeof initDeckEditor>[0]);
        const prevCleanup = viewEl._cleanup;
        viewEl._cleanup = () => {
          try {
            de.destroy();
          } catch (e) {
            console.error(e);
          }
          prevCleanup?.();
        };
      })
      .catch((err: unknown) => console.error('[deck-builder] deck editor failed to load:', err));
  }
  await finishToolAgentShare(tview, documentId, agentInvitationsReady, () => showShareDialog(runtime, actionsEl, tview.tool.manifest));
}

export function sessionOps(tview: ToolViewCtx) {
  return {
    currentDesignOutcome: bindOp(tview, currentDesignOutcome),
    markSessionDirty: bindOp(tview, markSessionDirty),
    markSessionSaved: bindOp(tview, markSessionSaved),
    syncUrl: bindOp(tview, syncUrl),
    scheduleSyncUrl: bindOp(tview, scheduleSyncUrl),
    markUserDirty: bindOp(tview, markUserDirty),
    openRevisions: bindOp(tview, openRevisions),
    openBulk: bindOp(tview, openBulk),
    backPillIntercept: bindOp(tview, backPillIntercept),
    leaveWithoutSaving: bindOp(tview, leaveWithoutSaving),
    rememberEntryEdits: bindOp(tview, rememberEntryEdits),
    bakeFraming: bindOp(tview, bakeFraming),
    wireLiveEditing: bindOp(tview, wireLiveEditing),
  };
}
