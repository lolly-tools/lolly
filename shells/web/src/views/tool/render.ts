import { hasDesignLayout } from '@lolly/engine';
import { getInputPolicy, refuseDocumentEdit } from '../../lib/input-policy.ts';
import { designSelection } from '@lolly-tools/core/design-tool-v1';
import { wireSyntaxRequests } from '../../lib/syntax-preview.ts';
// SPDX-License-Identifier: MPL-2.0
/**
 * tool view: preview runs, canvas errors, paint and flush.
 *
 * Every function takes the shared `tview: ToolViewCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `tview.<module>.<fn>`. Extracted verbatim
 * from mountTool() by scripts/split-closure.ts.
 */
import { normalizeTableValue } from '@lolly/engine';
import { t } from '../../i18n.ts';
import { noticeDialog } from '../../components/confirm-dialog.ts';
import { LinkPasswordRefused } from '../../lib/export-password.ts';
import { cacheCanvasTranslations, patchCanvasTranslations } from '../canvas-translation.ts';
import { projectCanvasLayoutBoxes } from '../canvas-layout-projection.ts';
import { contentPatchPlan } from '../canvas-content-plan.ts';
import { patchCanvasContent } from '../canvas-content.ts';
import { patchTextEditingCanvas } from '../../lib/text-edit-paint.ts';
import { patchLivePreview, pictureReady } from '../../lib/live-preview.ts';
import { addressSetsInputs } from '../../lib/tool-url-state.ts';
import { finishCanvasFeedback } from '../../lib/canvas-feedback.ts';
import { scopeTemplateStyles } from '../../lib/scope-css.ts';
import { addFallbackSlots } from '../../lib/fallback-slots.ts';
import { runTemplateScripts, waitForQuiescence } from '../../lib/render-lifecycle.ts';
import { watchCanvasRole } from '../tool-canvas-role.ts';
import { hydrateEmbeds, neutralizeEmbeds } from '../../bridge/embed.ts';
import { markdownSafeUrl, mountTableCellEditing } from '../../lib/table-canvas-edit.ts';
import type { TableEditOpts } from '../../lib/table-canvas-edit.ts';
import { mountFilmstrip } from '../../lib/page-filmstrip.ts';
import { mountEmoji } from '../emoji-mount.ts';
import { revealInitialViewport } from '../tool-initial-viewport.ts';
import { boundEndpointIds, geometryFastPathPlan } from '../canvas-scene.ts';
import type { Box } from '../free-canvas-math.ts';
import { armAutoCopy, resolveCanvasAnnotations } from './shared.ts';
import { bindOp, type ToolViewCtx } from './context.ts';
import { notePagePainted } from '../../lib/page-fallback-watch.ts';
import { ensureMotionTokens } from '../../lib/motion-tokens.ts';

/**
 * The Design scene enhancer, once it has been loaded. Module scope rather than a context
 * field because the module is the registry: it holds the posters and the one live
 * renderer for whatever canvas is on screen, and a paint with no scene markers still has
 * to reach it so an emptied document hands its renderer back.
 */
let sceneModule: typeof import('../../lib/design-scene-mount.ts') | null = null;
/** The Design web page box module (plan 288), once loaded: the owner of every live web
 *  frame on the canvas. Module scope for the scene module's reason. */
let webModule: typeof import('../../lib/design-web-mount.ts') | null = null;

// Drive a [data-preview] control through a capture. `btn` is the control the user
// actually clicked (auto-preview passes none → the first control, the placeholder
// button). Busy/error land on THAT control, and a PERSISTENT control (e.g. a
// hover-revealed refresh button that outlives the placeholder) is reset to idle on
// success - a placeholder button, which is hidden with the placeholder, doesn't
// care. An icon-only control (data-icon-only) keeps its glyph; its state shows via
// the is-busy / is-error classes (a CSS spinner / colour), never a text swap.
export async function runPreview(tview: ToolViewCtx, btn?: HTMLElement | null): Promise<void> {
  const { actionsApi, contentEl } = tview;
  const target = btn ?? contentEl.querySelector<HTMLElement>('[data-preview]');
  if (!target) return;
  const iconOnly = Boolean(target?.dataset.iconOnly);
  if (target) {
    if (target.dataset.busy) return; // re-entrancy guard
    target.dataset.busy = '1';
    target.dataset.idleLabel ??= (target.textContent ?? '').trim();
    target.classList.remove('is-error');
    target.classList.add('is-busy');
    if (!iconOnly) target.textContent = target.dataset.busyLabel || t('Rendering…');
  }
  try {
    await actionsApi!.preview!();
    // Success: a placeholder button is gone with the placeholder; a persistent
    // control survives and must be returned to its idle state so a later hover
    // shows the affordance, not a stuck spinner.
    if (target?.isConnected) {
      target.classList.remove('is-busy');
      if (!iconOnly && target.dataset.idleLabel) target.textContent = target.dataset.idleLabel;
      delete target.dataset.busy;
    }
  } catch (err) {
    // Surface the failure in place; the control stays so the user can retry.
    const b = target ?? contentEl.querySelector<HTMLElement>('[data-preview]');
    if (b) {
      b.classList.remove('is-busy');
      b.classList.add('is-error');
      if (!b.dataset.iconOnly)
        b.textContent =
          (err as { message?: string })?.message || t('Preview failed - tap to retry');
      delete b.dataset.busy;
    }
    throw err;
  }
}
// Inline canvas error, shown when a template script throws mid-render. Lives on
// the stage as a sibling of the canvas, so the per-render innerHTML rebuild
// doesn't wipe it; cleared on the next successful render.
export function showCanvasError(tview: ToolViewCtx): void {
  if (tview.initialCanvasPending) {
    tview.initialCanvasPending = false;
    if (tview.canvasEl) tview.canvasEl.style.visibility = '';
  }
  const { contentEl, stageEl } = tview;
  const stage = stageEl || contentEl?.parentElement;
  if (!stage || stage.querySelector(':scope > .canvas-error')) return;
  const box = document.createElement('div');
  box.className = 'canvas-error';
  box.setAttribute('role', 'alert');
  box.textContent = t("Couldn't render this preview - check your inputs.");
  stage.appendChild(box);
}
export function clearCanvasError(tview: ToolViewCtx): void {
  const { contentEl, stageEl } = tview;
  (stageEl || contentEl?.parentElement)?.querySelector(':scope > .canvas-error')?.remove();
} // baseline for the geometry fast-skip diff (plans/98 section 9)

/** The scheduled paint: a frame whose picture is still decoding keeps its place for the next one. */
export function paintWhenReady(tview: ToolViewCtx): void {
  const next = tview.pendingFrame?.hydrated;
  if (next && next !== tview.lastPainted && !pictureReady(tview.contentEl, next)) {
    tview.rafId = requestAnimationFrame(tview.render.paintWhenReady);
    return;
  }
  paint(tview);
}

export function paint(tview: ToolViewCtx): void {
  const { actionsApi, brandVarsReady, canvasEditInput, canvasEl, canvasScope, contentEl, fastCfgPaint, fastPathOn, filmstripSide, formatDriver, hideSidebar, inputsEl, outerEl, pagedDoc, sizeDriver, tableEditOpts } = tview;
  tview.rafId = 0;
  if (!tview.pendingFrame) return;
  const { model, hydrated } = tview.pendingFrame;
  if (tview.tool.manifest.designTool && !tview.tool.manifest.designTool.responsive) {
    const policy = tview.tool.manifest.designTool;
    const values = Object.fromEntries(model.map(i => [i.id, i.value]));
    const variantId = designSelection(policy, values).variantId;
    const variant = policy.variants.find(v => v.id === variantId);
    if (variant && canvasEl) { canvasEl.style.width = `${variant.width}px`; canvasEl.style.height = `${variant.height}px`; tview.nativeW = variant.width; tview.nativeH = variant.height; }
  }
  tview.pendingFrame = null;
  // Skip the expensive canvas rebuild when the hydrated output is byte-identical to
  // the last clean paint. refresh() and the coalesced double-emit re-emit unchanged
  // HTML, and a live camera/audio frame often traces to the same output - a full
  // innerHTML swap + <script> re-exec (chart/QR/map libs re-instantiate, resolved
  // embeds get wiped and re-fetched) per frame is pure waste. The MODEL can still
  // have moved on an input that doesn't touch the template (e.g. an export-dimension
  // select), so URL sync / size-driver / auto-export below always run. lastPainted
  // is recorded only after a CLEAN paint, so a throwing render retries next emit.
  // A translation preserves mounted media and text only when the complete
  // template differs by the planned left/top changes. Other changes repaint.
  // Advance the model baseline only after the patch or full paint succeeds.
  const prevBoxes = tview.lastPaintedBoxes;
  const sourceBoxes: Box[] | null =
    fastCfgPaint && canvasEditInput
      ? ((model.find((i) => i.id === canvasEditInput.id)?.value as Box[] | undefined) ?? null)
      : null;
  const curBoxes = sourceBoxes && hasDesignLayout(sourceBoxes)
    ? projectCanvasLayoutBoxes(sourceBoxes, tview.runtime.getHydratedText('{{{layoutBoxesJson}}}'), tview.runtime.getHydratedText('{{{layoutSourceJson}}}'))
    : sourceBoxes;
  let geomSkipped = false;
  if (fastCfgPaint && prevBoxes && curBoxes && !hasDesignLayout(prevBoxes) && !hasDesignLayout(curBoxes)) {
    const plan = geometryFastPathPlan(prevBoxes, curBoxes, {
      ...fastCfgPaint,
      connectorEndpointIds: boundEndpointIds(curBoxes, {
        idField: fastCfgPaint.field.idField,
        bindStartField: fastCfgPaint.bindStartField,
        bindEndField: fastCfgPaint.bindEndField,
        kindField: fastCfgPaint.kindField,
      }),
    });
    if (plan && patchCanvasTranslations(contentEl, tview.lastPainted, hydrated, plan)) {
      tview.lastPainted = hydrated;
      tview.lastPaintedBoxes = curBoxes;
      geomSkipped = true;
      if (typeof window !== 'undefined') {
        const w = window as unknown as { __lollyGeomFastPath?: { skips: number; fulls: number } };
        (w.__lollyGeomFastPath ??= { skips: 0, fulls: 0 }).skips++;
      }
    }
  }

  let contentPatched = false;
  if (!geomSkipped && fastCfgPaint && prevBoxes && curBoxes && tview.toolId === 'design') {
    const ids = contentPatchPlan(prevBoxes, curBoxes, { ...fastCfgPaint, connectorEndpointIds: boundEndpointIds(curBoxes, {
      idField: fastCfgPaint.field.idField, bindStartField: fastCfgPaint.bindStartField, bindEndField: fastCfgPaint.bindEndField, kindField: fastCfgPaint.kindField,
    }) });
    if (ids && patchCanvasContent(contentEl, tview.lastPainted, hydrated, ids)) {
      tview.lastPainted = hydrated; tview.lastPaintedBoxes = curBoxes; contentPatched = true;
      window.__lollyCanvasContentPath ??= { patches: 0 };
      window.__lollyCanvasContentPath.patches++;
    }
  }
  const livePatched = !geomSkipped && !contentPatched && hydrated !== tview.lastPainted &&
    patchLivePreview(contentEl, tview.lastPainted, hydrated);
  if (livePatched) tview.lastPainted = hydrated;
  let contentPainted = geomSkipped || contentPatched || livePatched;
  if (!geomSkipped && !contentPatched && !livePatched && hydrated !== tview.lastPainted) {
    const gen = ++tview.renderGen;
    // Paged docs scroll the whole document in the canvas surface; a full innerHTML
    // rebuild would otherwise snap the view back to the cover on every keystroke.
    // Capture the surface's scroll offset and restore it after the swap.
    const prevScrollTop = pagedDoc && outerEl ? outerEl.scrollTop : 0;
    try {
      // Neutralise any lolly.tools embed URLs BEFORE insertion so the editor never
      // fires a network request for them; they're resolved to local composed
      // renders (blob URLs) just after the template's own scripts run. The
      // generation guard stops a slow embed render from overwriting a newer one.
      const safeHtml = neutralizeEmbeds(hydrated);
      // Live web page frames (plan 288) step aside for the swap and come back after the
      // swap: a demo on the canvas keeps running through an edit instead of reloading on
      // every keystroke.
      const parkedWeb = webModule ? webModule.parkWebFrames(contentEl) : null;
      if (!patchTextEditingCanvas(contentEl, safeHtml)) contentEl.innerHTML = safeHtml;
      if (fastCfgPaint) cacheCanvasTranslations(contentEl, hydrated);
      webModule?.restoreWebFrames(contentEl, parkedWeb);
      // A <style> inside template.html would otherwise apply unscoped and unlayered,
      // beating every app layer - one tool's `*` reset strips the chrome's padding.
      scopeTemplateStyles(contentEl, canvasScope);
      // The same fallback font slots the tool's stylesheet has (lib/fallback-slots.ts).
      for (const style of contentEl.querySelectorAll('style')) addFallbackSlots((style as HTMLStyleElement | SVGStyleElement).sheet as CSSStyleSheet | null);
      // An input the person may not change (a template or an organisation fixed it)
      // keeps its mark but loses the hover outline that says "edit me".
      if (!hideSidebar) resolveCanvasAnnotations(contentEl, (id) => {
        const mode = getInputPolicy(tview.toolId, id.split(':')[0] ?? '')?.mode;
        return mode === 'hidden' || mode === 'locked';
      });
      // Keep the canvas's accessible summary current when it's a live a11yLabel.
      if (tview.tool.manifest.a11yLabel) contentEl.setAttribute('aria-label', tview.history.canvasLabel());
      runTemplateScripts(contentEl);
      // A canvas that holds a control must not keep the image role, and a control can
      // arrive after any paint. The watch starts with the first paint and ends with
      // the first control, or with the view.
      if (tview.canvasRole === 'img' && !tview.canvasRoleStop) {
        const roleHolder = contentEl.closest('[role="img"]');
        if (roleHolder) tview.canvasRoleStop = watchCanvasRole(roleHolder, contentEl);
      }
      // Populate any [data-shell-slot] hooks the freshly-painted template exposes
      // (the app theme toggle, the relocated export pill) - see mountToolbarSlots.
      tview.history.mountToolbarSlots();
      if (tableEditOpts) mountTableCellEditing(contentEl, tableEditOpts);
      tview.embedsPending = hydrateEmbeds(contentEl, { host: tview.host, isCurrent: () => gen === tview.renderGen });
      // Lottie markers are mounted by the shell, not the template (tools stay
      // data-only). Once the module has loaded, run the pass even on marker-less
      // paints so players orphaned by the innerHTML swap get reaped.
      if (tview.lottieModule || contentEl.querySelector('[data-lottie-src]')) {
        tview.lottiePending = (
          tview.lottieModule
            ? Promise.resolve(tview.lottieModule)
            : import('../lottie-mount.ts').then((m) => (tview.lottieModule = m))
        )
          .then((m) => { const { contentEl } = tview; return m.mountLottiePlayers(contentEl, { isCurrent: () => gen === tview.renderGen }); })
          .catch((err) => console.warn('lottie mount failed:', err));
      }
      // Split text's glyph tier (plans/175 WP-D): shape each letter-tier word through
      // host.text and replace its letter spans with per-cluster glyph groups, so the
      // animation keeps kerning, ligatures and Arabic joining. Progressive - a box
      // whose font resolves to no file keeps the span tier.
      if (
        contentEl.querySelector(
          '.lolly-box[data-t-split="letter"] .lly-w, .lolly-box[data-t-split-want="letter"] .lly-u'
        )
      ) {
        tview.glyphPending = (
          tview.glyphModule
            ? Promise.resolve(tview.glyphModule)
            : import('../glyph-split-mount.ts').then((m) => (tview.glyphModule = m))
        )
          .then((m) =>
            { const { contentEl } = tview; return m.mountGlyphSplits(contentEl, {
              isCurrent: () => gen === tview.renderGen,
              textApi: tview.host.text,
            }); }
          )
          .catch((err) => console.warn('glyph split mount failed:', err));
      }
      // Animated-SVG markers, mounted by the shell like Lottie: inline a live,
      // seekable <svg> so a catalog or uploaded animation actually plays in the
      // preview (and can be sampled/exported frame-accurately).
      if (contentEl.querySelector('[data-anim-src]')) {
        tview.animSvgPending = (
          tview.animSvgModule
            ? Promise.resolve(tview.animSvgModule)
            : import('../anim-svg-mount.ts').then((m) => (tview.animSvgModule = m))
        )
          .then((m) => { const { contentEl } = tview; return m.mountAnimSvgPlayers(contentEl, { isCurrent: () => gen === tview.renderGen }); })
          .catch((err) => console.warn('anim-svg mount failed:', err));
      }
      // Video position-keeper: restore each placed clip to where it was before this
      // rebuild (so it doesn't restart at 0), and settle once frames have decoded so
      // an export reads a real frame. Only paints with a keyed <video> load it.
      if (tview.videoModule || contentEl.querySelector('video[data-video-key]')) {
        tview.videoPending = (
          tview.videoModule
            ? Promise.resolve(tview.videoModule)
            : import('../video-mount.ts').then((m) => (tview.videoModule = m))
        )
          .then((m) => { const { contentEl } = tview; return m.mountVideoPlayers(contentEl, { isCurrent: () => gen === tview.renderGen }); })
          .catch((err) => console.warn('video mount failed:', err));
      }
      // MilkDrop placeholders. Run the pass on marker-less paints too once the module
      // is loaded, so switching the style away gives the WebGL context back instead of
      // leaving it parked on a canvas nothing is drawing into.
      if (tview.vizModule || contentEl.querySelector('[data-lolly-viz]')) {
        tview.vizPending = (
          tview.vizModule
            ? Promise.resolve(tview.vizModule)
            : import('../../lib/viz-tool-mount.ts').then((m) => (tview.vizModule = m))
        )
          .then((m) => { const { contentEl } = tview; return m.mountToolViz(contentEl, { isCurrent: () => gen === tview.renderGen }); })
          .catch((err) => console.warn('viz mount failed:', err));
      }
      if (tview.studioModule || contentEl.querySelector('[data-lolly-studio]')) {
        tview.studioError = null;
        tview.studioPending = (tview.studioModule
          ? Promise.resolve(tview.studioModule)
          : import('../../lib/studio3d/mount.ts').then(m => (tview.studioModule = m)))
          // A camera easing may follow the design system's curves, so they are read first.
          .then(m => ensureMotionTokens(tview.host).then(() => m))
          .then(m => m.mountToolStudio(tview.contentEl, {
            isCurrent: () => gen === tview.renderGen,
            read: async (url, signal) => {
              signal.throwIfAborted();
              if (!tview.host.assets.bytes) throw new Error('Asset bytes are unavailable in this app.');
              const bytes = await tview.host.assets.bytes(url); signal.throwIfAborted(); return bytes;
            },
            endGesture: () => tview.inputHistory.endGesture(),
            shapeText: m.studioShaperFor(tview.host),
            // A canvas edit is the person's edit: it dirties the document and reaches the
            // address, as the per-canvas commit channel's writes do.
            setInput: (id, value) => {
              tview.session.markUserDirty(id);
              return tview.runtime.setInput(id, value as Parameters<typeof tview.runtime.setInput>[1]);
            },
            // An edit that changes several inputs (Go to key, Convert to keys, a move that
            // also selects) is one undo step.
            commitMany: (values, label) => {
              if (refuseDocumentEdit(tview.toolId)) { tview.runtime.refresh(); return; }
              for (const id of Object.keys(values)) tview.session.markUserDirty(id);
              void tview.history.commitInputs(values, label).catch(error => console.warn('studio edit failed:', error));
            },
            // The controls are drawn by the stage kit, beside the picture (lib/stage-kit.ts).
            chrome: tview.stageKit.get(),
            fitBox: tview.outerEl,
            reviewCollection: () => {
              void import('../studio3d-collection.ts').then(m => {
                if (tview.contentEl.isConnected) m.openStudioCollection(tview.runtime, tview.host, () => tview.revisionChanged());
              });
            },
            addObjects: () => {
              void import('../studio3d-collection.ts').then(async m => {
                if (!tview.contentEl.isConnected) return;
                const added = await m.addStudioSources(tview.runtime, tview.host, () => tview.inputHistory.endGesture());
                // Objects that joined from the library are framed once they have loaded, so
                // the group is in view; the fit is an ordinary camera step in the history.
                if (added > 0 && tview.contentEl.isConnected) void tview.studioModule?.frameToolStudio(tview.contentEl);
              });
            },
          }))
          .catch(error => { if (gen === tview.renderGen) tview.studioError = error instanceof Error ? error : new Error(String(error)); });
        // Saved studios (plan 265 step 2): Save studio, Apply a studio, Update from
        // studio and Detach, in the sidebar's Studio section. renderInputs rebuilds the
        // panel on every model change and runs before this paint, so the row is put
        // back with each paint rather than wired once.
        if (inputsEl) {
          const panel = inputsEl;
          void import('../../lib/studio-library.ts')
            .then(m => m.mountStudioActions(panel, {
              runtime: tview.runtime,
              host: tview.host,
              toolId: tview.toolId,
              changed: () => tview.revisionChanged(),
            }))
            .catch(error => console.warn('studio library mount failed:', error));
        }
      }
      // 3D scene boxes in a Design document (plan 265 milestone 3). The Design tool paints
      // a marker per scene box and nothing else; the shell gives each box a poster drawn
      // through the renderer pool, and the selected box a live renderer. Loaded only where
      // a marker exists, so a document without a scene never loads three.js; once loaded,
      // the pass runs on marker-less paints too, so a deleted box hands its renderer back.
      // Web page boxes in a Design document (plan 288): the tool paints an inert marker per
      // box, and the shell decides what each may show and mounts the frame. Loaded only
      // where a marker exists; once loaded, the pass runs on every paint so a deleted box
      // drops its frame.
      if (webModule || contentEl.querySelector('[data-lolly-web]')) {
        void (webModule
          ? Promise.resolve(webModule)
          : import('../../lib/design-web-mount.ts').then(m => (webModule = m)))
          .then(m => { if (gen === tview.renderGen) m.mountWebFrames(tview.contentEl, { mode: 'editor' }); })
          .catch(error => console.warn('design web mount failed:', error));
      }
      if (sceneModule || contentEl.querySelector('[data-lolly-scene]')) {
        void (sceneModule
          ? Promise.resolve(sceneModule)
          : import('../../lib/design-scene-mount.ts').then(m => (sceneModule = m)))
          .then(m => { const { contentEl } = tview; return m.mountDesignScenes(contentEl, {
            host: tview.host,
            isCurrent: () => gen === tview.renderGen,
            manifest: () => import('../../bridge/tool-loader.ts')
              .then(loader => loader.getTool(m.DESIGN_SCENE_TOOL))
              .then(tool => tool.manifest),
          }); })
          .catch(error => console.warn('design scene mount failed:', error));
      }
      clearCanvasError(tview);
      tview.lastPainted = hydrated;
      contentPainted = true;
      if (curBoxes) tview.lastPaintedBoxes = curBoxes; // clean full paint refreshes the baseline (throw-safe: after the render body)
      if (fastPathOn && typeof window !== 'undefined') {
        const w = window as unknown as { __lollyGeomFastPath?: { skips: number; fulls: number } };
        (w.__lollyGeomFastPath ??= { skips: 0, fulls: 0 }).fulls++;
      }
      // Keep the reader where they were scrolled to (paged docs only).
      if (pagedDoc && outerEl && prevScrollTop) outerEl.scrollTop = prevScrollTop;
      // Slide-sorter filmstrip: mount on the first paged paint, refresh thereafter.
      if (pagedDoc && outerEl && canvasEl) {
        if (!tview.filmstrip) tview.filmstrip = mountFilmstrip(outerEl, canvasEl, inputsEl, filmstripSide);
        else tview.filmstrip.refresh();
      }
    } catch (err) {
      // A throwing template script (charts, QR, fetch-backed tools run in page
      // context - unlike the sandboxed hooks) would otherwise leave a stale or
      // half-built canvas with no signal. Surface it; the sidebar stays editable.
      console.error('Render failed:', err);
      showCanvasError(tview);
    }
  }

  // Emoji: draw every one from the chosen pinned set (plan 252). Runs on EVERY
  // painted frame, not only the full rebuild - the live-preview patch path
  // rewrites text in place, which is where a keystroke that adds an emoji goes. The
  // runtime owns the work and the idempotence, so a frame whose text did not
  // change costs a walk. Fire and forget: the runtime serialises its passes, so
  // an export that starts mid-walk queues its own pass behind this one rather
  // than capturing a half-drawn canvas.
  if (contentPainted) {
    const paintGen = tview.renderGen;
    void mountEmoji(contentEl, { isCurrent: () => paintGen === tview.renderGen, runtime: tview.runtime })
      .catch((err) => console.warn('emoji mount failed:', err));
  }

  // Mounted Design health must never inspect the previous DOM against a newer
  // boxes model. The inspector invalidates on the synchronous model echo and only
  // resumes its layout/contrast/font checks after this clean-paint signal.
  if (contentPainted && tview.initialCanvasPending) {
    revealInitialViewport(canvasEl!, {
      signal: tview.mountLifecycle.signal,
      pending: () => tview.initialCanvasPending,
      initialize: () => {
        const userView = tview.stageZoom?.isUserZoomed();
        tview.stageLayout.refitStage();
        // Restore after fitting. A gesture during document open takes precedence.
        const linkedView = tview.urlFlags.get('_view');
        if (linkedView && !userView) {
          try { tview.stageZoom?.applyView(JSON.parse(linkedView)); } catch { /* unreadable viewport */ }
        }
      },
      reveal: () => {
        tview.initialCanvasPending = false;
        canvasEl!.style.visibility = '';
      },
    });
  }
  if (contentPainted) canvasEl?.dispatchEvent(new CustomEvent('lolly-canvas-painted'));
  // Characters the design system's fonts lack take a fallback font on the page too, so the
  // page and its export agree (docs/fallback-fonts.md). All-ASCII text costs one test.
  if (contentPainted) notePagePainted(contentEl, canvasScope);

  // The canvas just moved (or was rebuilt outright, taking every annotated node
  // with it) and the sidebar was re-synced a moment ago - so any remote focus ring
  // and cursor is anchored to geometry that no longer exists. Null unless a collab
  // is live, which makes this one nullable read per painted frame (section 11.14).
  tview.collabReanchor?.();

  // The address follows once the paints settle, not on every frame (session.ts).
  tview.session.scheduleSyncUrl();

  // When a size-driving select changes, set the export dimensions to the chosen
  // option - so picking "A6 landscape" actually exports an A6-landscape page.
  if (sizeDriver) {
    const v = model.find((i) => i.id === sizeDriver.id)?.value;
    if (v !== tview.lastDimsSizeVal) {
      tview.lastDimsSizeVal = v;
      const d = sizeDriver.dims[String(v)];
      // An option with no dims returns the export size to the tool's own
      // render box - otherwise "month then back to the card" kept exporting
      // the card at A4 landscape (calendar-ics, the one partially
      // dimensioned size select; E13 review).
      if (d) actionsApi?.setDims?.(d);
      else
        actionsApi?.setDims?.({
          width: tview.tool.manifest.render.width,
          height: tview.tool.manifest.render.height,
          unit: 'px',
        });
    }
  }

  // When a format-driving select changes (e.g. the filter effect), narrow the
  // export format bar to that option's formats. Runs on the initial emit too, so
  // the bar opens already scoped to the starting effect.
  if (formatDriver) {
    const v = model.find((i) => i.id === formatDriver.id)?.value;
    if (v !== tview.lastFmtDriveVal) {
      tview.lastFmtDriveVal = v;
      const f = formatDriver.formats[String(v)];
      if (f) actionsApi?.setFormats?.(f);
    }
  }

  if (tview.pendingAutoExport) {
    tview.pendingAutoExport = false;
    tview.exporting.linkExport().catch((err) => {
      tview.host.log?.('warn', `Auto-export did not start: ${String(err)}`);
      if (err instanceof LinkPasswordRefused) void noticeDialog({ title: t('This file was not written'), message: err.message });
    });
  }

  if (tview.pendingAutoCopy) {
    tview.pendingAutoCopy = false;
    Promise.all([waitForQuiescence(contentEl), brandVarsReady]).then(() =>
      { const { actionsApi, actionsEl, urlFormat } = tview; return armAutoCopy(actionsEl, actionsApi, urlFormat || undefined); }
    ).catch((err) => tview.host.log?.('warn', `Auto-copy did not start: ${String(err)}`));
  }

  if (tview.pendingAutoPreview) {
    tview.pendingAutoPreview = false;
    Promise.all([waitForQuiescence(contentEl), brandVarsReady]).then(() =>
      runPreview(tview).catch((err) => console.error('Auto-preview failed:', err))
    ).catch((err) => tview.host.log?.('warn', `Auto-preview did not start: ${String(err)}`));
  }
  if (contentPainted) finishCanvasFeedback(tview.runtime, 'pointer-commit');
}
// Paint any queued frame right now (cancelling the scheduled rAF). Used by
// exportUnscaled so a capture reads the latest keystroke, and harmless if no
// frame is pending.
export function flushRender(tview: ToolViewCtx): void {
  if (tview.rafId) {
    cancelAnimationFrame(tview.rafId);
    tview.rafId = 0;
    paint(tview);
  }
}
export function wirePreview(tview: ToolViewCtx): void {
  if (tview.contentEl) tview.mountLifecycle.add('syntax-highlighting', wireSyntaxRequests(tview.contentEl));
  const { autoCopy, autoExport, canvasEl, contentEl, previewCfg, runtime, sizeDriver } = tview;
  if (tview.host.prepare) contentEl?.classList.add('prepare-capable');
  contentEl?.addEventListener('click', async event => {
    if (!(event.target as HTMLElement).closest('[data-prepare-sharing]')) return;
    const input = contentEl.querySelector<HTMLTextAreaElement>('[data-tt-in]');
    if (!input) return;
    const text = input.selectionStart !== input.selectionEnd ? input.value.slice(input.selectionStart, input.selectionEnd) : input.value;
    const { openPreparation } = await import('../../lib/prepare-entry.ts');
    if (contentEl.isConnected) openPreparation(tview.host, [new File([text], 'text.txt', { type: 'text/plain' })]);
  });
  if (previewCfg && canvasEl) {
    canvasEl.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-preview]');
      if (!b) return;
      tview.render.runPreview(b).catch((err) => console.error('Preview failed:', err));
    });
  }

  // File-utility download: a template [data-export-file] button asks the tool's
  // exportFile hook to produce the transformed bytes (the file in → file out
  // shape - EXIF strip, redact, compress, …), then delivers them via
  // host.export.file (no watermark, no provenance - it's the user's own file).
  // Delegated on the persistent content container so it survives the innerHTML
  // rebuild the runtime subscriber does on every input change.
  if (runtime.hasExportFile && contentEl) {
    contentEl.addEventListener('click', async (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-export-file]');
      if (!btn || btn.dataset.busy) return;
      btn.dataset.busy = '1';
      btn.dataset.idleLabel ??= (btn.textContent ?? '').trim();
      btn.classList.remove('is-error');
      btn.classList.add('is-busy');
      btn.textContent = btn.dataset.busyLabel || t('Working…');
      try {
        let transformOpts: Record<string, unknown> = {};
        if (btn.hasAttribute('data-export-password')) {
          const { askExportLock } = await import('../../lib/export-lock.ts');
          const lock = await askExportLock(t('this PDF'), true);
          if (!lock.ok) {
            btn.classList.remove('is-busy');
            btn.textContent = btn.dataset.idleLabel!;
            delete btn.dataset.busy;
            return;
          }
          if (!lock.strongPassword) throw new Error(t('Enter a password to lock this PDF.'));
          transformOpts = { password: lock.strongPassword };
        }
        const res = await runtime.exportFile(transformOpts);
        const items = Array.isArray(res) ? res : [res];
        if (items.length === 1) {
          const { bytes, mime, filename } = items[0]!;
          const blob = new Blob([bytes as BlobPart], { type: mime || 'application/octet-stream' });
          await tview.host.export.file(blob, { filename: filename || 'file' });
          const { offerPreparationResult } = await import('../../lib/prepare-entry.ts');
          offerPreparationResult(tview.host, blob, filename || 'file');
        } else {
          // Batch (a `multiple` file input): fold every transformed file into ONE
          // zip so the browser delivers a single download (STORED for the already-
          // compressed media these tools emit). Names are disambiguated because
          // storeZip rejects collisions.
          const { storeZip } = await import('@lolly/engine');
          const used = new Map<string, number>();
          const entries = items.map((r, i) => {
            let name = r.filename || `file-${i + 1}`;
            const n = used.get(name) ?? 0;
            used.set(name, n + 1);
            if (n) {
              const dot = name.lastIndexOf('.');
              name =
                dot > 0 ? `${name.slice(0, dot)}-${n + 1}${name.slice(dot)}` : `${name}-${n + 1}`;
            }
            return {
              name,
              bytes: r.bytes instanceof Uint8Array ? r.bytes : new Uint8Array(r.bytes),
            };
          });
          const zip = storeZip(entries);
          await tview.host.export.file(new Blob([zip as BlobPart], { type: 'application/zip' }), {
            filename: btn.dataset.exportArchive || 'transformed-files.zip',
          });
          const { offerPreparationFiles } = await import('../../lib/prepare-entry.ts');
          offerPreparationFiles(tview.host, items.map((item, i) => new File([item.bytes as BlobPart], item.filename || `file-${i + 1}`, { type: item.mime || 'application/octet-stream' })));
        }
        btn.classList.remove('is-busy');
        btn.textContent = btn.dataset.idleLabel!;
        delete btn.dataset.busy;
      } catch (err) {
        console.error('exportFile failed:', err);
        btn.classList.remove('is-busy');
        btn.classList.add('is-error');
        btn.textContent = (err as { message?: string })?.message || t('Export failed - try again');
        delete btn.dataset.busy;
      }
    });
  }

  // Scripts in template HTML don't execute when set via innerHTML (browser security).
  // Run them once on first render; subsequent renders update data but keep the
  // same script context alive.
  tview.pendingAutoExport = autoExport;
  tview.pendingAutoCopy = autoCopy;
  // Auto-generate a preview once the tool settles, so the user ends up on a rendered
  // frame rather than the placeholder. Once only (never on every input change - a
  // deferred render must stay deliberate), and skipped when a ?export is already
  // queued so we don't capture the same page twice on load. Values that arrived in the
  // address wait for a click: a link never starts a capture of a page its author chose.
  tview.pendingAutoPreview = Boolean(previewCfg?.auto) && !autoExport
    && !addressSetsInputs(tview.urlParams || '', runtime.getModel());
  // The model the sidebar DOM was last built/synced against. syncInputs uses it to
  // skip the full panel rebuild on a keystroke when the edited field already shows
  // the new value (see syncInputs). Null until the first render.
  tview.prevInputsModel = null;
  // Track the size-driving select's value so a change pushes the option's physical
  // dimensions to the export bar (see exportSizeDriver / actionsApi.setDims).
  tview.lastDimsSizeVal = sizeDriver
    ? runtime.getModel().find((i) => i.id === sizeDriver.id)?.value
    : null;
}

export function wireRenderLoop(tview: ToolViewCtx): void {
  const { runtime } = tview;
  tview.renderGen = 0;
  // Latest embed-hydration promise; exportUnscaled awaits it so an export reads
  // resolved blob URLs rather than the neutralised 1×1 placeholder.
  tview.embedsPending = Promise.resolve();
  // Latest lottie-mount pass (same contract); the module is loaded lazily the
  // first time a paint emits a [data-lottie-src] marker and kept for reaping.
  tview.lottiePending = Promise.resolve();
  tview.lottieModule = null;
  // Same contract for the video position-keeper (see video-mount.js): loaded the
  // first paint that emits a keyed <video>, awaited before export so a snapshot
  // reads a decoded frame rather than a blank one.
  tview.videoPending = Promise.resolve();
  tview.videoModule = null;
  // Same contract for the animated-SVG enhancer (anim-svg-mount.js): loaded the first
  // paint that emits a [data-anim-src] marker, inlining a live, seekable <svg> so it
  // animates in the preview and exports frame-accurately (parallel to Lottie).
  tview.animSvgPending = Promise.resolve();
  tview.animSvgModule = null;
  // Same contract for the shaped-glyph enhancer (glyph-split-mount.ts, plans/175
  // WP-D): loaded the first paint that emits a letter-tier split box, awaited before
  // export so a still or the compositor's live shots read shaped glyphs, not the
  // half-replaced span tier.
  tview.glyphPending = Promise.resolve();
  tview.glyphModule = null;
  // Same contract again for the MilkDrop enhancer (lib/viz-tool-mount.js): the tool
  // renders a placeholder and the shell owns the WebGL canvas inside it, across paints.
  tview.vizPending = Promise.resolve();
  tview.vizModule = null;
  tview.studioPending = Promise.resolve();
  tview.studioModule = null;
  tview.studioError = null;

  // On-canvas table-cell editing for paginated tools (render.paginate): cells the
  // template stamped data-cell / data-cell-pick become editable / pickable, and
  // every edit bakes straight back to the source table input - the same setInput
  // path a sidebar keystroke rides. Re-wired each paint (the innerHTML swap
  // discards listeners, like every other canvas enhancer).
  const paginateSource = tview.tool.manifest.render.paginate?.source; tview.paginateSource = paginateSource;
  const tableEditOpts: TableEditOpts | null = paginateSource
    ? {
        getTable: () =>
          normalizeTableValue(runtime.getModel().find((i) => i.id === paginateSource)?.value) ?? {
            columns: [],
            rows: [],
          },
        commit: (next) => {
          void runtime.setInput(paginateSource, next);
        },
        pickImage: async (tag) => {
          const ref = await tview.host.assets.pick({
            tags: tag ? [tag] : undefined,
            title: t('Pick an image'),
          });
          if (!ref?.url) return null;
          // A user-upload's blob: URL dies with the session - inline small ones as
          // data: so the markdown ref remains across reloads and the table's Copy button.
          const url = await markdownSafeUrl(ref.url);
          const meta = ref.meta as { name?: unknown } | undefined;
          return { url, alt: typeof meta?.name === 'string' ? meta.name : ref.id };
        },
        pickLabel: t('Pick an image'),
      }
    : null; tview.tableEditOpts = tableEditOpts;

  // The RENDER half of the subscriber is coalesced behind requestAnimationFrame:
  // a full canvas rebuild swaps innerHTML, re-walks annotations, and re-executes
  // every template <script> (chart/QR/map libs re-instantiate), so doing it per
  // keystroke is wasteful. We stash the latest emit and paint at most once per
  // frame - the sidebar sync (below) stays synchronous so typed values echo with
  // no lag. The trailing emit is always the one we paint, so the final keystroke
  // never gets dropped; flushRender() forces it out synchronously before exports.
  tview.rafId = 0;
  tview.pendingFrame = null; // latest { model, hydrated } awaiting paint
  tview.lastPainted = null; // hydrated source of the last CLEAN paint - skip an identical canvas rebuild
  tview.lastPaintedBoxes = null;
}

export function renderOps(tview: ToolViewCtx) {
  return {
    runPreview: bindOp(tview, runPreview),
    showCanvasError: bindOp(tview, showCanvasError),
    clearCanvasError: bindOp(tview, clearCanvasError),
    paint: bindOp(tview, paint),
    paintWhenReady: bindOp(tview, paintWhenReady),
    flushRender: bindOp(tview, flushRender),
    wirePreview: bindOp(tview, wirePreview),
    wireRenderLoop: bindOp(tview, wireRenderLoop),
  };
}
