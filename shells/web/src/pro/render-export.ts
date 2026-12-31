// SPDX-License-Identifier: MPL-2.0
import { shareUrlState } from '../lib/share-privacy.ts';
/**
 * Pro / Batch mode - render one row to an export Blob, fully offscreen.
 *
 * Reuses the SAME engine render path as the single-tool view: loadTool →
 * createRuntime → hydrate → host.export.render. The only difference is that the
 * tool is mounted into a detached, off-viewport node instead of the visible
 * canvas. Because we go through runtime.export(), experimental-tool watermarking
 * is enforced for free (see engine/src/runtime.js).
 *
 * The render-lifecycle helpers (scopeCss / runTemplateScripts /
 * waitForQuiescence) are now shared with views/tool.js via ../lib/
 * (scope-css.ts + render-lifecycle.ts) instead of being hand-copied here, so
 * the batch/compose path can no longer drift from the live view (finding #4).
 */
import { canvasSizeOf, UNATTENDED_INIT_WAIT_MS, COMPOSED_INIT_WAIT_MS, frameFilterApplies, sizeFrame, toCssPx, packQuery, isPackAvailable, PACK_PARAM, withTokenSelection } from '@lolly/engine';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import { createToolRuntime as createRuntime } from '../lib/mount-runtime.ts';
import { csvToMarks } from '../lib/print-marks-csv.ts';
import { type StudioExportHooks, withStudioExport } from '../lib/studio-export-guard.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { modelToValues } from '../../../../engine/src/inputs.ts';
import type { InputValue, InputModelItem } from '../../../../engine/src/inputs.ts';
import type { CanvasCommitEl } from '../lib/canvas-commit.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import type { LoadedTool, ToolManifest } from '../../../../engine/src/loader.ts';
import type { Unit } from '../../../../engine/src/units.ts';

// Absolute short-form tool URL - `https://lolly.tools/t/<id>?<inputs>`, the human
// "open this tool" address (mirrors views/tool.js TOOL_URL_BASE + the domain
// buildEmbedUrl hardcodes). `query` is the already-encoded input/export params.
const LOLLY_ORIGIN = 'https://lolly.tools';
const toolShareUrl = (toolId: string, query: string): string => `${LOLLY_ORIGIN}/t/${toolId}${query ? `?${query}` : ''}`;

// Prefer the compressed `z=<token>` query for long links: a blocks-heavy tool (e.g. a
// wayfinding sign's `directions` JSON) serialises to a huge readable query, so we DEFLATE
// it into the reserved pack param whenever that actually shortens the URL. The reopen
// route (views/tool.js) runs expandQuery on load, so a packed `/t/<id>?z=…` reopens
// identically. Threshold is LOWER than the address bar's ~1800 (see tool.js AUTO_PACK_MIN):
// a lolly.txt link is copied, not hand-edited, so shortness beats readability. Never
// regresses - the packed form is only swapped in when it's strictly shorter.
const PACK_QUERY_MIN = 256;
async function preferCompactQuery(query: string): Promise<string> {
  if (!query || query.length < PACK_QUERY_MIN || !isPackAvailable()) return query;
  const token = await packQuery(query);
  const packed = token && `${PACK_PARAM}=${token}`;
  return packed && packed.length < query.length ? packed : query;
}
import { designSelection } from '@lolly-tools/core/design-tool-v1';
import { getTool, chooseFormat as chooseToolFormat, isExportable } from '../bridge/tool-loader.ts';
import { neutralizeEmbeds, hydrateEmbeds } from '../bridge/embed.ts';
import { createNetAPI } from '../bridge/net.ts';
import { applyBrandVars } from '../brand-vars.ts';
import { withThumbAssets } from '../lib/preview-assets.ts';
import { scopeCss, scopeTemplateStyles } from '../lib/scope-css.ts';
import { runTemplateScripts, waitForQuiescence } from '../lib/render-lifecycle.ts';
import { c2paDefaultOn } from '../lib/c2pa-policy.ts';
import { MOTION_EXPORT_FORMATS } from './folder-rows.ts';
import { rowAudio, rowAudioSeconds, type RowAudio } from './row-audio.ts';
import { batchCanRender } from './batch-render-format.ts';
import { savedTokenSelection, withComposeSelection } from '../lib/theme-choices.ts';
import { addressedFramePage, designFrameExportSize, exportTargetNode } from '../lib/export-target.ts';
import { resolveBatchFiles } from './file-source.ts';
import { reframedPage, rowRenderValues } from './design-fields.ts';

async function applySavedEmoji(runtime: Awaited<ReturnType<typeof createRuntime>>, host: HostV1, values: Record<string, InputValue> | undefined): Promise<void> {
  const saved = values?.__emoji;
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  const { seedEmojiRuntime } = await import('../lib/emoji-runtime-style.ts');
  await seedEmojiRuntime(runtime, host, {
    emoji: 'emoji' in saved && typeof saved.emoji === 'string' ? saved.emoji : '',
    emojifx: 'emojifx' in saved && typeof saved.emojifx === 'string' ? saved.emojifx : '',
    ...('emojistyle' in saved && typeof saved.emojistyle === 'string' ? { emojistyle: saved.emojistyle } : {}),
  });
}

// Re-exported for existing importers (pro/batch, pro/index, pro/sessions) that
// historically pulled these from here. The definitions now live in tool-loader.js
// so bridge/embed.js can share them without a circular import.
export { getTool, isExportable };

/**
 * The tool-loader's format choice, limited to formats a batch run can render. A saved
 * session, batch snapshot or CSV can still name `scorm` (Design's Download saves the
 * picked format with the session). The render and the preflight then both fall back
 * to the tool's first declared format that Batch can render.
 */
export function chooseFormat(manifest: ToolManifest, preferred?: string | null): string {
  const formats = (manifest.render?.formats ?? []).filter(batchCanRender);
  return chooseToolFormat({ ...manifest, render: { ...manifest.render, formats } }, preferred);
}

const CANVAS_CLASS = 'pro-export-canvas';

// Motion export formats - captured as a live clip, not a single frame. When one of
// these is requested, the offscreen render feeds the tool's own clip settings
// (render.video) to the exporter's frame loop. Everything else exports one still.
// Single source of truth lives in folder-rows (also used by the batch exporter).
// Cap an embedded/composed clip's length so a nested render can't queue a huge
// real-time capture (Phase-1 buffers every frame) or a multi-MB data URL.
const EMBED_MAX_DURATION = 6;

// Post-mount settle before capture. Batch path historically settled a touch faster
// than the live view (350 vs the shared 400ms default); preserved explicitly so the
// extraction into mountToolCanvas changed nothing. Overridable per render via
// RenderRowOpts.settleMs - see the constraint documented there.
const SETTLE_MS = 350;

/** One batch row: which tool to render and the input values to seed it with,
 *  plus the per-row PRINT settings (kept structurally compatible with
 *  pro/batch.ts `BatchRow` and pro/folder-rows.ts `ExportRow` - the row shape is
 *  declared in three places today, so a field added for the batch path has to be
 *  added here too or it is silently dropped at the render boundary). */
interface BatchRow {
  savedSession?: boolean;
  toolId: string;
  artifactDigest?: string;
  values?: Record<string, InputValue>;
  /** CMYK press condition (the `profile` URL param), for pdf-cmyk / cmyk-tiff. */
  profile?: string;
  /** Bleed as a dimension string, e.g. "3mm". */
  bleed?: string;
  /** Print marks as the `marks` CSV - decoded by lib/print-marks-csv.ts. */
  marks?: string;
  /**
   * The theme choices a composed child renders in, one theme id per group (plans/319
   * A6): its own `_themes` over the document's (bridge/compose.ts). A batch row keeps
   * its session's choices among its values as `__tokenSelection` instead
   * (pro/folder-rows.ts); {@link rowTokenSelection} reads this first, then that. With
   * neither, the design system's defaults apply.
   */
  tokenSelection?: Record<string, string>;
}

/** Preferred format + optional output dimensions for a batch render. */
interface RenderRowOpts {
  /** Read the mounted runtime's input values for a scoped source check. */
  observeInputs?: (values: Record<string, InputValue>) => void;
  /** Read the laid-out canvas and stop there: nothing is exported (see inspectRow). */
  inspect?: (canvas: HTMLElement) => void;
  signal?: AbortSignal;
  format?: string;
  width?: number;
  height?: number;
  unit?: Unit;
  dpi?: number;
  composeStack?: readonly string[];
  watermark?: boolean;
  embedMeta?: boolean;
  thumbnail?: boolean;
  /** Frame a preview around the first page/artboard when the tool supplies one. */
  previewPage?: boolean;
  /** Exact poster time for a curated motion template, through the shared clock. */
  previewTimeMs?: number;
  /**
   * Resolve raster catalog assets to their small `thumb` derivative instead of the
   * full-res original. ONLY for gallery/preview thumbnails (featured row, personalized
   * tile previews) - NOT compose/batch/real exports, which need full resolution. Safe
   * for any asset: pickFormat falls back to the original when no thumb exists, and
   * vector/lottie/video assets ignore the hint. See scripts/build-thumbnails.ts.
   */
  thumbAssets?: boolean;
  /** AES-256 lock applied to a pdf/pdf-cmyk output (ignored for other formats). */
  strongPassword?: string;
  /**
   * Content Credentials for THIS render. Unset → the shared default policy
   * (lib/c2pa-policy.ts) - the same rule the tool view's Export button applies - 
   * so batch/zip members are signed like single exports. A compose/preview
   * caller that passes embedMeta:false is never stamped regardless.
   */
  c2pa?: boolean;
  /**
   * Lolly pixel watermark (bridge/export.ts opts.imprint) - lets a batch/zip run
   * carry the export panel's toggle per row. Forwarded only when true; the bridge
   * embeds it on raster formats and ignores it elsewhere.
   */
  imprint?: boolean;
  /**
   * The design-system record (plans/319, ExportOpts.madeWith) for THIS render. Off
   * unless the caller passes true. The record is approved on the condition that it
   * is visible at the moment of export, and a batch, folder or collection run shows
   * no Design system card, so those files carry no design system, version or
   * colourway, and their descriptions keep the plain form.
   */
  madeWith?: boolean;
  /**
   * Override the post-mount settle (default SETTLE_MS). Only for a caller that
   * KNOWS the child mounts no image/lottie/video - the default exists to give
   * that media time to decode, and a short settle would capture it blank.
   */
  settleMs?: number;
  /**
   * The page or artboard to draw (the reserved `s` parameter): an artboard id or a
   * page number from 1. A format that holds the whole document draws it all.
   */
  page?: string;
  /**
   * The size of a size set this render draws (plan 377). `width`, `height`, `unit` and
   * `dpi` carry its numbers; this chooses the page. Lolly Design draws the authored
   * artboard of exactly that size, at its own layout (engine `sizeFrame`).
   */
  size?: ResolvedSizeEntryV1;
}

/**
 * Per-mount net enforcement, mirroring the live view (views/tool.ts mountTool): a
 * tool whose manifest declares `network.allowlist` renders with a host clone whose
 * `net` is scoped to exactly that list. The shared boot host keeps its fail-closed
 * empty allowlist - never mutated. Wrapping here covers every offscreen path
 * (batch row, composed child, preview), so a nested render can't fetch beyond its
 * OWN manifest grant. Same spread-copy safety rationale as withThumbAssets.
 */
function withToolNet(host: HostV1, manifest: ToolManifest): HostV1 {
  const allowlist = manifest.network?.allowlist;
  return allowlist?.length ? { ...host, net: createNetAPI({ allowlist }) } : host;
}

/**
 * The theme choices a row renders in (plans/319 A6): a composed child's own, else the
 * `__tokenSelection` a batch row or a saved session carries among its values. A
 * malformed map reads as none, so a hand-edited record renders in the defaults
 * instead of failing.
 */
export function rowTokenSelection(row: { tokenSelection?: unknown; values?: Record<string, unknown> }): Record<string, string> | undefined {
  return savedTokenSelection(row.tokenSelection) ?? savedTokenSelection(row.values?.__tokenSelection);
}

/**
 * The two hosts one offscreen mount needs for a document with theme choices, the
 * same split the tool view makes (views/tool/stage-layout.ts).
 *
 * - `runtime`: the host the engine runtime gets. The runtime scopes its own token
 *   reads from `tokenSelection`; this host adds only that composed children inherit
 *   the choices (lib/theme-choices.ts), so a tool link inside the document draws in
 *   the same light or dark and the same colourway.
 * - `canvas`: the host the stage paints its `--brand-*` variables from and resolves
 *   embeds with, scoped to the choices. Without it the stage painted the device's
 *   default theme under a dark or colourway document. The unscoped bridge follows
 *   the address bar's `_themes`, and an offscreen render has no address of its own.
 *
 * With no choices the token reads of both are the host's own, so a document without
 * any paints exactly as before. Its compose calls still go through the wrapper: a
 * tool link in the template that names some theme groups (`_themes`) takes the
 * design system's own choices for the rest, the ones this document draws in
 * (lib/theme-choices.ts `childSelection`). A compose call that names none reaches the
 * bridge as it was written.
 */
export function documentHosts(host: HostV1, selection: Record<string, string> | undefined): { runtime: HostV1; canvas: HostV1 } {
  const choices = selection && Object.keys(selection).length ? { ...selection } : undefined;
  const runtime = withComposeSelection(host, () => choices);
  return { runtime, canvas: choices ? withTokenSelection(runtime, choices) : runtime };
}

/**
 * Mount a tool's hydrated template into a fresh off-viewport stage and run the
 * shared post-paint settle. Both renderRowToBlob and renderToolPages go through
 * this so the offscreen lifecycle can't drift between them (they were two near-
 * identical copies), and - like the live view (views/tool.ts paint()) - BOTH
 * lottie AND <video> players are mounted: mountVideoPlayers resolves only once a
 * clip has a decoded frame, so a batch/compose/preview export snapshots a real
 * frame instead of a blank one (previously only lottie was mounted here, so a
 * `[data-video-key]` tool could export a not-yet-decoded frame).
 *
 * `fixedHeight` sets a stage/canvas height for the single-frame row path; omit it
 * for the paged path, which must lay out its full auto height so every page box is
 * measured. Returns the mounted { stage, canvas }; the caller exports from it and
 * MUST call stage._lottieCleanup?.() + stage.remove() in a finally. If the settle
 * itself throws, the stage is torn down here before rethrowing (no leak).
 */
async function mountToolCanvas(
  styles: string | null | undefined,
  hydrated: string,
  { layoutW, fixedHeight, composeStack, host, settleMs, getModel, mountEmoji, thumbnail }: { layoutW: number; fixedHeight?: number; composeStack?: readonly string[]; host: HostV1; settleMs?: number; getModel?: () => InputModelItem[]; mountEmoji?: (canvas: HTMLElement) => Promise<unknown>; thumbnail?: boolean },
): Promise<{ stage: ExportStage; canvas: HTMLDivElement; studio: StudioExportHooks<Element> | null }> {
  const stage: ExportStage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  // `contain:paint` makes the stage the containing block for `position:fixed` descendants (and
  // clips its paint to this box). Without it, a tool template's fixed element (e.g. text-helper's
  // Copy pill) positions against the VIEWPORT - not this left:-100000px stage - and flashes
  // on-screen for the ~350ms it's mounted; a viewport-unit-sized one flashes huge. Paint
  // containment doesn't contain size, so an auto-height stage still lays out fully.
  const heightCss = fixedHeight !== undefined ? `height:${fixedHeight}px;` : '';
  stage.style.cssText = `position:fixed;left:-100000px;top:0;width:${layoutW}px;${heightCss}contain:paint;pointer-events:none;z-index:-1;`;
  if (styles) {
    const style = document.createElement('style');
    style.textContent = scopeCss(styles, `.${CANVAS_CLASS}`);
    stage.appendChild(style);
  }
  const canvas = document.createElement('div');
  canvas.className = CANVAS_CLASS;
  canvas.style.cssText = fixedHeight !== undefined ? `width:${layoutW}px;height:${fixedHeight}px;` : `width:${layoutW}px;`;
  // Neutralise any lolly.tools embed URLs BEFORE insertion so this off-screen node
  // (batch row / composed child / single export) never fires a network request for
  // them - the live-preview wiring in views/tool.ts isn't on this path.
  canvas.innerHTML = neutralizeEmbeds(hydrated);
  // Contain the template's OWN <style> blocks, exactly as views/tool.ts and multi-edit.ts
  // do after their innerHTML swap. This stage is mounted in the LIVE document, so an
  // unscoped template <style> is not merely untidy - it is UNLAYERED, and unlayered CSS
  // beats every @layer in styles/app.css regardless of specificity. Several shipped templates
  // open with `*, *::before, *::after { margin:0; padding:0 }` and one (pose-geeko)
  // declares a bare `svg { width:100%; height:100% }`, so for the ~350ms a
  // stage was mounted those rules repainted the WHOLE app: chrome padding stripped (the
  // tab bar's pill flattens to plain text) and every icon in the page ballooned to 100%
  // of its button. Visible as a flash on a cold gallery→tool navigation, because
  // personalize-previews drives this path at boot. Must run BEFORE the stage is inserted
  // and before anything measures layout.
  scopeTemplateStyles(canvas, `.${CANVAS_CLASS}`);
  stage.appendChild(canvas);
  document.body.appendChild(stage);

  try {
    // Brand semantic vars (--brand-primary, …) must reach EVERY path that mounts
    // tool markup (plans/archive/brand-token-contract.md section 3). This offscreen stage serves
    // /pro batch rows, compose children, featured renders and personalize
    // previews - the live view applies the same vars in mountTool (views/tool.ts),
    // so without this call a batch/compose render of a semantic-var template
    // would fall back to the template defaults and mismatch its direct export.
    // Awaited (unlike the live mount): an offscreen render exports immediately,
    // so the vars must be on the node before the settle/capture below.
    await applyBrandVars(canvas, host);
    // A tool that keeps its declared inputs as a pure DATA channel (render.sidebar:false,
    // e.g. Run Web Code) never references them in its markup, so this off-screen render's
    // hydrated string carries none of the row's values - the template's own script would
    // fall back to the shared-origin IndexedDB draft (the user's LAST pen) and render the
    // wrong content. Hand it the model READ channel the live view exposes (canvas-commit.ts)
    // so its boot-seed reads THIS render's values. Write-only here: an off-screen render is
    // one-shot, so no __lollyCommit/__lollySubscribe.
    if (getModel) (canvas as CanvasCommitEl).__lollyModel = getModel;
    // The marker is how a template finds the channel (root.closest('[data-lolly-canvas]'));
    // without it the read channel above was unreachable, and a composed Sandbox rendered
    // this device's last draft. `data-lolly-offscreen` tells a template this render is a
    // one-shot picture: it keeps nothing and reads nothing of the person's own work.
    canvas.dataset.lollyCanvas = '';
    canvas.dataset.lollyOffscreen = '';
    runTemplateScripts(canvas);
    await waitForQuiescence(canvas, { silenceMs: settleMs !== undefined && settleMs > 0 ? settleMs : SETTLE_MS });
    // Emoji, once the template's own scripts have stopped building the DOM, so
    // the pass sees the finished text. The paged path exports one page node at a
    // time, so drawing the whole stage here is what keeps every page equal.
    await mountEmoji?.(canvas);
    // Resolve embeds to local blob/data URLs before export so the embedded render
    // appears in the output. The compose stack is threaded so an embed inside a
    // composed child stays guarded (undefined → [] for the paged path).
    await hydrateEmbeds(canvas, { host, embed: { stack: composeStack ?? [] } });
    // Lottie + video markers: the live view mounts both; the chunks load only when a
    // marker exists. Lottie players are OWNED (must be reaped → _lottieCleanup); video
    // is progressive enhancement that owns nothing, but its promise gates on a decoded
    // frame so the export isn't blank.
    if (canvas.querySelector('[data-lottie-src]')) {
      const { mountLottiePlayers, destroyLottiePlayers } = await import('../views/lottie-mount.ts');
      await mountLottiePlayers(canvas);
      stage._lottieCleanup = () => destroyLottiePlayers(canvas);
    }
    if (canvas.querySelector('video[data-video-key]')) {
      const { mountVideoPlayers } = await import('../views/video-mount.ts');
      await mountVideoPlayers(canvas);
    }
    let mountedStudio: StudioExportHooks<Element> | null = null;
    if (canvas.querySelector('[data-lolly-studio]')) {
      const studio = await import('../lib/studio3d/mount.ts');
      const { acquireStudioRenderer } = await import('../lib/studio3d/pool.ts');
      mountedStudio = studio;
      // One of the pool's two contexts, not a context per row. The lease goes back through
      // the stage cleanup, which every caller runs in a finally block, so a row that fails
      // returns it too. Nothing may throw between taking the lease and registering that
      // cleanup, or the renderer would be held with no way to give it back.
      const lease = await acquireStudioRenderer('batch');
      const cleanup = stage._lottieCleanup;
      stage._lottieCleanup = () => { studio.destroyToolStudio(canvas); lease.release(); cleanup?.(); };
      // A gallery or chooser tile is a small picture: preview quality keeps a scene with
      // many samples from holding the page for seconds per tile. Exports keep full quality.
      const frameQuality = thumbnail ? 'preview' : 'export';
      await studio.mountToolStudio(canvas, { read: async (url, signal) => {
        signal.throwIfAborted();
        if (!host.assets.bytes) throw new Error('This shell cannot read studio source bytes.');
        const bytes = await host.assets.bytes(url);
        signal.throwIfAborted();
        return bytes;
      }, shapeText: studio.studioShaperFor(host), frameQuality, lease });
      studio.prepareToolStudio(canvas, frameQuality);
    }
    // A Design row holding 3D scene boxes (plan 265 milestone 3). The enhancer decodes each
    // box's scene and resolves its assets; the export funnel then draws every one through the
    // studio pool at this row's own pixel size (bridge/export-design-scenes.ts), and a page
    // export does the same per page, because each page is its own render target. Nothing here
    // calls setSelectedScenes, so an offscreen row opens no live renderer and is all posters.
    if (canvas.querySelector('[data-lolly-scene]')) {
      const scenes = await import('../lib/design-scene-mount.ts');
      const sceneCleanup = stage._lottieCleanup;
      stage._lottieCleanup = () => { scenes.destroyDesignScenes(canvas); sceneCleanup?.(); };
      await scenes.mountDesignScenes(canvas, {
        host,
        manifest: async () => (await getTool(scenes.DESIGN_SCENE_TOOL)).manifest,
      });
      await scenes.designScenesSettled();
    }
    // The caller exports through withStudioExport with this module, so a studio frame that
    // fails during the export fails the row (the frame above is already drawn).
    return { stage, canvas, studio: mountedStudio };
  } catch (e) {
    stage._lottieCleanup?.();
    stage.remove();
    throw e;
  }
}

interface RenderRowResult {
  blob: Blob;
  format: string;
  url: string;
}

interface RenderPagesResult {
  pages: Blob[];
  format: string;
}

// The offscreen stage div also carries a per-render lottie-cleanup callback so
// the finally block can unregister any players it mounted.
type ExportStage = HTMLDivElement & { _lottieCleanup?: () => void };

/**
 * Render a single row and return { blob, format }.
 * @param {{toolId:string, values:object}} row
 * @param {HostV1} host
 * @param {{format?:string, width?:number, height?:number, unit?:string, dpi?:number}} opts
 *        preferred format + optional output dimensions. width/height are values
 *        in `unit` (px/mm/cm/in/pt); blank falls back to the tool's native size.
 *        `dpi` sets raster resolution for physical units.
 */
/** Render one row to a file. A render that is not a preview counts as busy
 *  (lib/render-busy.ts), so idle preview work waits until the render ends. */
export async function renderRowToBlob(row: BatchRow, host: HostV1, opts: RenderRowOpts = {}): Promise<RenderRowResult> {
  const end = (opts.thumbnail || opts.composeStack?.length) ? null : (await import('../lib/render-busy.ts')).beginRender();
  const fileUrls: string[] = [];
  try {
    return await renderRowToBlobOnce(row, host, opts, fileUrls);
  } finally {
    for (const url of fileUrls) URL.revokeObjectURL(url);
    end?.();
  }
}

/** Lay a row out as an export does and read the canvas, without making a file. */
export async function inspectRow<T>(row: BatchRow, host: HostV1, opts: Pick<RenderRowOpts, 'width' | 'height' | 'unit' | 'page' | 'signal'>, read: (canvas: HTMLElement) => T): Promise<T> {
  let result: { value: T } | undefined;
  await renderRowToBlob(row, host, { ...opts, thumbnail: true, inspect: canvas => { result = { value: read(canvas) }; } });
  if (!result) throw new Error('The row was not laid out.');
  return result.value;
}

async function renderRowToBlobOnce(row: BatchRow, host: HostV1, { format, width, height, unit = 'px', dpi, composeStack, watermark, embedMeta, thumbnail, previewPage, previewTimeMs, thumbAssets, strongPassword, c2pa, imprint, madeWith, settleMs, signal, observeInputs, inspect, page: statedPage, size }: RenderRowOpts, fileUrls: string[]): Promise<RenderRowResult> {
  const tool = await getTool(row.toolId, row.artifactDigest);
  if (!isExportable(tool.manifest)) {
    throw new Error(`"${tool.manifest.name}" is render-only and cannot be exported.`);
  }

  // A Design row with named fields draws with its field values written into its
  // layers (plan 377); every other row's values are used as they are. A row's page at
  // its own size reframes that artboard of a fixed document, as the terminal does.
  const filled = await resolveBatchFiles(host, tool.manifest, rowRenderValues(row), fileUrls);
  const reframed = size ? null : reframedPage({ toolId: tool.manifest.id, values: filled }, { page: statedPage, width, height, unit });
  const values = reframed ?? filled;
  const policy = tool.manifest.designTool;
  const variant = policy?.variants.find(v => v.id === designSelection(policy, values).variantId);
  const nativeW = variant?.width ?? tool.manifest.render.width;
  const nativeH = variant?.height ?? tool.manifest.render.height;
  // The page a size draws, or the page the row states. A size Lolly Design has no
  // artboard for is refused here too, though the pre-run check refuses it first.
  const page = size ? sizeFrame(tool.manifest, values, size, chooseFormat(tool.manifest, format), statedPage) ?? undefined : statedPage;
  // A Design artboard keeps its authored layout: the stage stays at the native size
  // and the addressed page is exported at the asked size.
  const fixedPage = !!page && tool.manifest.id === 'design';

  // Establish the requested ASPECT at canvas creation - not at export. When both
  // dimensions are given we render the (responsive) tool into a box of that
  // aspect, in CSS px, so its layout adapts correctly. The export then does a
  // uniform unit→medium scale (no squashing). Blank → the tool's native size.
  const bothGiven = width !== undefined && width > 0 && height !== undefined && height > 0;
  const layoutBySize = bothGiven && !fixedPage;
  const layoutW = layoutBySize ? Math.max(1, Math.round(toCssPx({ value: width as number, unit }))) : nativeW;
  const layoutH = layoutBySize ? Math.max(1, Math.round(toCssPx({ value: height as number, unit }))) : nativeH;

  // Feed the layout size to a tool's width/height inputs (if it declares them),
  // so hook-driven responsive tools recompute - mirrors the single-tool preview.
  const seeded: Record<string, InputValue> = { ...values };
  const inputIds = new Set((tool.manifest.inputs ?? []).map(i => i.id));
  if (layoutBySize) {
    if (inputIds.has('width')  && seeded.width  == null) seeded.width  = layoutW;
    if (inputIds.has('height') && seeded.height == null) seeded.height = layoutH;
  }
  // composeStack threads tool-id recursion state down when this render is itself
  // a composed child (set by the compose bridge); undefined for normal batch rows.
  // The row's theme choices go to the runtime, to its composed children and to the
  // stage's brand variables alike (documentHosts).
  const selection = rowTokenSelection(row);
  const hosts = documentHosts(withToolNet(thumbAssets ? withThumbAssets(host) : host, tool.manifest), selection);
  // The requested size is the canvas size the hooks lay out for (engine 1.293), the same
  // CSS pixels the tool view hands a tool for that size; blank keeps the native size.
  const runtime = await createRuntime(tool, hosts.runtime, seeded, {
    savedSession: row.savedSession,
    composeStack, ...(selection ? { tokenSelection: selection } : {}),
    // A row's file is worth waiting for when the tool asks. A thumbnail is not, and a
    // composed child (a preview unless the caller says otherwise) has its own limit.
    ...(composeStack ? { initWaitMs: COMPOSED_INIT_WAIT_MS } : thumbnail ? {} : { initWaitMs: UNATTENDED_INIT_WAIT_MS }),
    canvasSize: layoutBySize ? canvasSizeOf(width, height, unit || 'px') : null,
  });

  // Export dimension qualified with the unit (px / mm / cm / in / pt) so the
  // engine converts per format; blank falls back to the native canvas size.
  const dim = (v: number | undefined): string | number | undefined => (v !== undefined && v > 0 ? (unit && unit !== 'px' ? `${v}${unit}` : v) : undefined);
  const outW = dim(width);
  const outH = dim(height);

  let stage: ExportStage | undefined;
  let posterClock: ReturnType<typeof import('../bridge/sequence-dom.ts').createSequenceTime> | null = null;
  try {
    await applySavedEmoji(runtime, host, values);
    const mounted = await mountToolCanvas(tool.styles, runtime.getHydrated(), { layoutW, fixedHeight: layoutH, composeStack, host: hosts.canvas, settleMs, getModel: () => runtime.getModel(), mountEmoji: (el) => runtime.applyEmojiToDom(el), thumbnail });
    stage = mounted.stage;
    const canvas = mounted.canvas;
    if (inspect) {
      inspect((page ? addressedFramePage(canvas, 'png', page) as HTMLElement | null : null) ?? exportTargetNode(canvas) as HTMLElement | null ?? canvas);
      return { blob: new Blob(), format: '', url: '' };
    }
    posterClock = previewTimeMs !== undefined && Number.isFinite(previewTimeMs)
      ? (await import('../bridge/sequence-dom.ts')).createSequenceTime(canvas) : null;
    posterClock?.apply(Math.max(0, previewTimeMs ?? 0));
    // A gallery cover for a tool with no still export (galleryArt: "render") is a PNG of its
    // first page. Only a preview asks for that, so the tool's export list stays as it is.
    const fmt = previewPage && format === 'png' && tool.manifest.galleryArt === 'render' ? format : chooseFormat(tool.manifest, format);
    // A "reopen in Lolly" link: this tool's short URL carrying the exact inputs +
    // export settings used for THIS render, so a zip recipient can return to
    // lolly.tools and recreate (or tweak) the file. Serialised from the live model so
    // values encode the same compact way the address bar does. Surfaced in the zip's
    // lolly.txt (see creditText in pro/zip.js); ignored on the compose/thumbnail paths.
    // Thumbnail/preview callers discard `url`, so skip serialising (+ its occasional
    // native DEFLATE) entirely on that path - only real exports (batch, compose child) need it.
    const url = thumbnail ? '' : toolShareUrl(tool.manifest.id, await preferCompactQuery(shareUrlState(runtime.getModel(), {
      format: fmt, width, height, unit, dpi: unit !== 'px' ? dpi : undefined,
      // The theme choices too, so the link reopens in the light or dark and the
      // colourway this file was made in.
      tokenSelection: runtime.tokenSelection,
      // Print settings belong in the recreate link too - a zip recipient opening
      // lolly.txt should land on the file they were sent, bleed and marks included.
      profile: row.profile, bleed: row.bleed, marks: row.marks,
    })));
    // watermark/embedMeta/thumbnail are forwarded only when set (compose passes
    // watermark:false + embedMeta:false so an embedded child isn't stamped); batch
    // rows leave them undefined so runtime.export keeps its normal defaults. The
    // design-system record is the exception: off unless asked (RenderRowOpts.madeWith).
    const exportOpts: { signal?: AbortSignal; width?: string | number; height?: string | number; dpi?: number; watermark?: boolean; embedMeta?: boolean; thumbnail?: boolean; suppressForegroundBusy?: boolean; convertPaths?: boolean; strongPassword?: string; wait?: number; duration?: number; durationUserSet?: boolean; fps?: number; audio?: RowAudio; c2pa?: boolean; imprint?: boolean; madeWith?: boolean; colorProfile?: string; bleed?: string; cropMarks?: boolean; registrationMarks?: boolean; bleedMarks?: boolean; colorBars?: boolean; provenance?: boolean } = { width: outW, height: outH, dpi, signal, madeWith: madeWith === true };
    if (watermark !== undefined) exportOpts.watermark = watermark;
    if (embedMeta !== undefined) exportOpts.embedMeta = embedMeta;
    if (thumbnail !== undefined) exportOpts.thumbnail = thumbnail;
    if (thumbnail || composeStack?.length) exportOpts.suppressForegroundBusy = true;
    // An SVG displayed as an image cannot use the page's installed brand fonts. A child
    // composed into another tool is one too, at any quality: its box is an <img>, so live
    // text there draws in whatever the viewer's machine has, and only a machine with the
    // face installed hides the problem.
    if ((thumbnail || composeStack?.length) && fmt === 'svg') exportOpts.convertPaths = true;
    // Content Credentials: a REAL batch/zip render signs by default under the same
    // policy as the tool view's Export button (previously the whole batch pipeline
    // silently skipped signing). Compose children (embedMeta:false) and thumbnails
    // are intermediates - never stamped; an explicit opts.c2pa always wins.
    const wantC2pa = c2pa ?? (embedMeta === false || thumbnail ? false : c2paDefaultOn(tool.manifest));
    if (wantC2pa) exportOpts.c2pa = true;
    // Pixel watermark: opt-in only, never a default - the bridge embeds it on
    // raster formats and ignores it elsewhere.
    if (imprint) exportOpts.imprint = true;
    // Print settings carried on the row (from the saved session / batch CSV). The
    // single-tool export bar assembles the same shape in printOpts(); this is the
    // batch path's equivalent, so a folder render honours the bleed, marks and
    // press condition the user actually chose instead of silently rendering a
    // trim-sized, unmarked, profile-less PDF.
    if (row.profile) exportOpts.colorProfile = row.profile;
    if (row.bleed) exportOpts.bleed = row.bleed;
    const rowMarks = csvToMarks(row.marks);
    if (rowMarks) {
      exportOpts.cropMarks = rowMarks.crop;
      exportOpts.registrationMarks = rowMarks.registration;
      exportOpts.bleedMarks = rowMarks.bleed;
      exportOpts.colorBars = rowMarks.colorBars;
      exportOpts.provenance = rowMarks.provenance;
    }
    // The row's own sound (an Audiogram's clip). A composed child stays silent, and any
    // output without the row's sound keeps the length it always had.
    const audio = composeStack ? null : await rowAudio(runtime.getModel(), fmt, canvas, host.assets);
    if (audio) exportOpts.audio = audio;
    // Motion format → capture a short clip. Its settle time + length come from the
    // authored sequence (or render.video for an untimed tool). Only composed child
    // renders are capped; a batch export must preserve the full document. The
    // exporter (renderVideo / renderGif) reads wait/duration/fps; still formats ignore them.
    if (MOTION_EXPORT_FORMATS.has(fmt)) {
      const vid = (tool.manifest.render as { video?: { wait?: number; duration?: number; fps?: number } }).video ?? {};
      exportOpts.wait = vid.wait ?? 1;
      const { sequenceDurationMs } = await import('../bridge/sequence-dom.ts');
      const clip = audio ? rowAudioSeconds(runtime.getModel(), audio, canvas) : 0;
      const seconds = sequenceDurationMs(canvas) / 1000 || clip || vid.duration || 5;
      // The sound sets the length. An isolated tool's export hook runs in another realm than
      // the hook that measured the sound, so left to itself it falls back to a placeholder.
      if (clip) exportOpts.durationUserSet = true;
      exportOpts.duration = composeStack ? Math.min(seconds, EMBED_MAX_DURATION) : seconds;
      if (vid.fps) exportOpts.fps = vid.fps;
    }
    // Strong-lock PDF outputs only; the export bridge ignores it for non-pdf formats.
    if (strongPassword && (fmt === 'pdf' || fmt === 'pdf-cmyk')) exportOpts.strongPassword = strongPassword;
    // A tool whose output is not its whole canvas (the Sandbox's snapshot mirror) marks
    // that node with data-export-root, as the tool view's own export reads it; without the
    // same retarget a composed Sandbox (a Design web box's poster, plan 288) rendered its
    // off-screen mirror clipped away to nothing.
    // A stated page (`s`) is resolved against the pages the render laid out, as the tool
    // view resolves a link's address. A format that holds the whole document draws all of
    // the pages, and a render with no pages draws its canvas.
    const pageTarget = page && !previewPage ? addressedFramePage(canvas, fmt, page) : null;
    if (page && !previewPage && !pageTarget && frameFilterApplies(fmt) && canvas.querySelector('[data-pdf-page]')) throw new Error(`There is no page ${page} in this document.`);
    const target = pageTarget ?? (previewPage ? canvas.querySelector<HTMLElement>('[data-pdf-page]') ?? canvas : exportTargetNode(canvas) ?? canvas);
    // A reframed artboard is drawn at its own new size, in the document's unit; a page
    // drawn at an asked size keeps that size; any other target exports at its own box.
    if (pageTarget && reframed) {
      delete exportOpts.width; delete exportOpts.height;
      Object.assign(exportOpts, designFrameExportSize(pageTarget, values, fmt, dpi));
    } else if (target !== canvas && !(pageTarget && bothGiven)) {
      const rect = target.getBoundingClientRect();
      exportOpts.width = rect.width;
      exportOpts.height = rect.height;
    }
    signal?.throwIfAborted();
    observeInputs?.(structuredClone(Object.fromEntries(runtime.getModel().map(input => [input.id, input.value]))));
    // The pixel size this row is about to render at. A studio whose curve detail follows
    // the output builds its sources again for it; every other tool ignores it. Physical
    // units become pixels at the export dpi, the way the export bridge converts them.
    const outPixels = (value: number | undefined, css: number): number =>
      value === undefined || !(value > 0) ? css
      : unit === 'px' ? value
      : (toCssPx({ value, unit }) * (dpi ?? 300)) / 96;
    const blob = await withStudioExport(
      mounted.studio,
      canvas,
      () => runtime.export(target, fmt, exportOpts),
      undefined,
      { width: outPixels(width, layoutW), height: outPixels(height, layoutH) }
    );
    signal?.throwIfAborted();
    return { blob, format: fmt, url };
  } finally {
    posterClock?.restore();
    stage?._lottieCleanup?.(); // destroyed players unregister from animationManager
    stage?.remove();
    runtime.destroy();
  }
}

/** A preview uses the same hydration, brand scope and clock as the editor/export.
 * Only Design is admitted: arbitrary tools may own live resources or globals. */
/** Mount every document page through the normal offscreen render lifecycle. */
export async function mountDocumentExport(tool: LoadedTool, host: HostV1, source: Runtime, size?: { width: number; height: number }) {
  // The document's theme choices reach the copy's runtime, its composed children and
  // its stage variables (documentHosts). The tool view paints its own canvas from a
  // scoped host; this copy used the unscoped one, which follows the address bar's
  // `_themes` and so drew the default theme in a framed tool, whose address is never written.
  const selection = source.tokenSelection;
  const hosts = documentHosts(withToolNet(host, tool.manifest), selection);
  const runtime = await createRuntime(tool, hosts.runtime, modelToValues(source.getModel()), {
    savedSession: true,
    tokenSelection: selection, emojiStyle: source.emoji.style,
    viewState: size ? { width: size.width, height: size.height } : undefined,
  });
  runtime.setRightsDecisions(source.rightsDecisions());
  runtime.setOutputLicence(source.outputLicence());
  // The export panel's Design system card (plans/319) is the source runtime's switch:
  // an unticked card must leave the record out of the document export too.
  runtime.setMadeWith(source.madeWith());
  // And the partner it records (Lolly Work plans/82 M3), so the files hold what the
  // card said.
  runtime.setPartner(source.partner());
  let ownedStage: ExportStage | undefined;
  try {
    const { stage, canvas } = await mountToolCanvas(tool.styles, runtime.getHydrated(), {
      layoutW: size?.width ?? tool.manifest.render.width,
      fixedHeight: size?.height ?? tool.manifest.render.height,
      host: hosts.canvas, getModel: () => runtime.getModel(), mountEmoji: el => runtime.applyEmojiToDom(el),
    });
    ownedStage = stage;
    let disposed = false;
    return {
      canvas, runtime,
      destroy() {
        if (disposed) return; disposed = true;
        stage._lottieCleanup?.(); stage.remove(); runtime.destroy();
      },
    };
  } catch (error) { ownedStage?._lottieCleanup?.(); ownedStage?.remove(); runtime.destroy(); throw error; }
}

export async function mountTemplateMotion(host: HostV1, toolId: string, values: Record<string, InputValue>, size?: { width: number; height: number }) {
  if (toolId !== 'design') throw new Error('Live template motion is available for Design.');
  const tool = await getTool(toolId);
  // A template saved in dark or in a colourway previews in it (rowTokenSelection reads
  // the `__tokenSelection` among its values).
  const selection = rowTokenSelection({ values });
  const hosts = documentHosts(withToolNet(host, tool.manifest), selection);
  const runtime = await createRuntime(tool, hosts.runtime, values, selection ? { tokenSelection: selection } : {});
  const width = size && Number.isFinite(size.width) && size.width > 0 ? size.width : tool.manifest.render.width;
  const height = size && Number.isFinite(size.height) && size.height > 0 ? size.height : tool.manifest.render.height;
  let ownedStage: ExportStage | undefined;
  try {
    const { stage, canvas } = await mountToolCanvas(tool.styles, runtime.getHydrated(), {
      layoutW: width, fixedHeight: height,
      host: hosts.canvas, getModel: () => runtime.getModel(), mountEmoji: (el) => runtime.applyEmojiToDom(el),
    });
    ownedStage = stage;
    const clock = (await import('../bridge/sequence-dom.ts')).createSequenceTime(canvas);
    return {
      stage, canvas, width, height,
      seek: (ms: number) => clock.apply(ms),
      destroy() { clock.restore(); stage._lottieCleanup?.(); stage.remove(); runtime.destroy(); },
    };
  } catch (error) { ownedStage?._lottieCleanup?.(); ownedStage?.remove(); runtime.destroy(); throw error; }
}

/**
 * Render a PAGED tool (manifest render.paged - a document that lays out several
 * `[data-pdf-page]` boxes, e.g. multi-page-pdf) and return ONE export blob PER PAGE, so
 * a caller can show each page as its own preview. Mirrors renderRowToBlob's offscreen
 * mount, but the canvas is left auto-height (every page box is laid out and measured,
 * not clipped to one page) and each page element is exported individually. A single
 * page's geometry is simple - it renders cleanly and, unlike the whole stacked-pages
 * SVG, doesn't choke resvg. Falls back to a single whole-canvas export for a tool that
 * declares no page boxes.
 */
/** Render every page of a paged tool. Counts as busy unless it is a preview. */
export async function renderToolPages(row: BatchRow, host: HostV1, opts: RenderRowOpts = {}): Promise<RenderPagesResult> {
  const end = opts.thumbnail ? null : (await import('../lib/render-busy.ts')).beginRender();
  const fileUrls: string[] = [];
  try {
    return await renderToolPagesOnce(row, host, opts, fileUrls);
  } finally {
    for (const url of fileUrls) URL.revokeObjectURL(url);
    end?.();
  }
}

async function renderToolPagesOnce(row: BatchRow, host: HostV1, { format, width, height, unit = 'px', thumbnail, thumbAssets, signal }: RenderRowOpts, fileUrls: string[]): Promise<RenderPagesResult> {
  const tool = await getTool(row.toolId, row.artifactDigest);
  if (!isExportable(tool.manifest)) {
    throw new Error(`"${tool.manifest.name}" is render-only and cannot be exported.`);
  }
  const values = await resolveBatchFiles(host, tool.manifest, rowRenderValues(row), fileUrls);
  const variant = tool.manifest.designTool?.variants.find(v => v.id === designSelection(tool.manifest.designTool!, values).variantId);
  const bothGiven = width !== undefined && width > 0 && height !== undefined && height > 0;
  const layoutW = bothGiven ? Math.max(1, Math.round(toCssPx({ value: width, unit }))) : variant?.width ?? tool.manifest.render.width;
  const layoutH = bothGiven ? Math.max(1, Math.round(toCssPx({ value: height, unit }))) : variant?.height ?? tool.manifest.render.height;

  const selection = rowTokenSelection(row);
  const hosts = documentHosts(withToolNet(thumbAssets ? withThumbAssets(host) : host, tool.manifest), selection);
  const runtime = await createRuntime(tool, hosts.runtime, { ...values }, { tokenSelection: selection, savedSession: row.savedSession, ...(thumbnail ? {} : { initWaitMs: UNATTENDED_INIT_WAIT_MS }) });

  // Paged documents grow to their content. Fixed canvases need a real containing
  // height, including Design's single artboard with absolutely positioned objects.
  let stage: ExportStage | undefined;
  try {
    await applySavedEmoji(runtime, host, values);
    const mounted = await mountToolCanvas(tool.styles, runtime.getHydrated(), { layoutW, fixedHeight: tool.manifest.render.paged ? undefined : layoutH, host: hosts.canvas, getModel: () => runtime.getModel(), mountEmoji: (el) => runtime.applyEmojiToDom(el) });
    stage = mounted.stage;
    const canvas = mounted.canvas;
    const fmt = chooseFormat(tool.manifest, format);
    // Each page box is exported on its own; no page boxes → export the whole canvas once.
    const pageEls = [...canvas.querySelectorAll<HTMLElement>('[data-pdf-page]')];
    const targets: HTMLElement[] = pageEls.length ? pageEls : [canvas];
    const pages: Blob[] = [];
    for (const el of targets) {
      signal?.throwIfAborted();
      // A page carries no dimension opts, so the bridge renders it at its own laid-out
      // box: that box IS this page's output size, and a studio whose curve detail follows
      // the output is built for it. offsetWidth/Height are transform-independent.
      const pageSize = { width: el.offsetWidth, height: el.offsetHeight };
      pages.push(await withStudioExport(mounted.studio, canvas, () => runtime.export(el, fmt, { watermark: false, embedMeta: false, thumbnail, signal, ...(thumbnail && fmt === 'svg' ? { convertPaths: true } : {}), ...(el === canvas ? pageSize : {}) }), undefined, pageSize));
      signal?.throwIfAborted();
    }
    return { pages, format: fmt };
  } finally {
    stage?._lottieCleanup?.();
    stage?.remove();
    runtime.destroy();
  }
}

/**
 * Compile and C2PA-sign a single batch row for social or governed publishing.
 */
export async function renderRowBytesForPublish(
  row: BatchRow & { uid: string; format?: string; outWidth?: number; outHeight?: number; unit?: string; dpi?: number; filename?: string },
  host: HostV1,
  defaults: { format: string; unit: string; dpi: number; profile?: string; bleed?: string; marks?: string },
): Promise<{ bytes: Uint8Array; name: string; format: string; mime: string }> {
  const effUnit = (row.unit || defaults.unit || 'px') as Unit;
  const page = typeof row.values?.s === 'string' && row.values.s ? row.values.s : undefined;
  const { blob, format } = await renderRowToBlob(
    {
      ...row,
      profile: row.profile || defaults.profile || undefined,
      bleed: row.bleed || defaults.bleed || undefined,
      marks: row.marks || defaults.marks || undefined,
    },
    host,
    {
      format: row.format || defaults.format,
      width: row.outWidth,
      height: row.outHeight,
      unit: effUnit,
      dpi: row.dpi ?? defaults.dpi,
      c2pa: true,
      page,
    },
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const rawTitle = row.values?.title ?? row.values?.headline;
  const stem = (row.filename?.trim() || (typeof rawTitle === 'string' && rawTitle.trim() ? rawTitle.trim() : `${row.toolId}-${row.uid}`)).replace(/\.[a-z0-9-]+$/i, '');
  return {
    bytes,
    name: stem || `${row.toolId}-${row.uid}`,
    format,
    mime: blob.type || 'application/octet-stream',
  };
}
