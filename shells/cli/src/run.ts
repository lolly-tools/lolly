// SPDX-License-Identifier: MPL-2.0
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import { createTextReport, textModeFor, textReportLines, textReportMissingFiles } from '@lolly/engine';
/**
 * CLI runner - the working implementation.
 *
 * Loads a tool from disk, runs the engine against a jsdom DOM, and writes the
 * exported file. This is the SAME engine path the web shell uses; only the
 * host bridge implementation differs. That's the URL-mode-as-CLI principle - 
 * CLI is just a different transport, not a different render engine.
 */

import { resizeDesignArtboards, designHasTimeline, designPageExportSize, designPaperSizeFindings, designExportSizeNote } from '@lolly/engine';
import { shareUrlState, personalShareFields } from '../../../engine/src/share-privacy.ts';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, basename, dirname, extname } from 'node:path';

import { createNodeHookExecutor } from '@lolly-tools/node-shell/hook-worker';
import { fontLocations, missingFontFailure, missingFonts, missingFontWarning, parseMissingFontPolicy, PICTURE_LIVE_WORDS } from '@lolly-tools/node-shell/missing-fonts';
import { xlsxFormatter } from '@lolly-tools/node-shell/xlsx-numfmt-node';
import { xlsxRecalc } from '@lolly-tools/node-shell/gridcraft-calc-node';
import { checkPdfAccessibility } from '@lolly-tools/node-shell/pdf-a11y-node';
import { isFileTransform } from '@lolly-tools/node-shell/transform-tool';
import { withoutRecordedBrandPage } from '../../../engine/src/brand-page-address.ts';
import { emfLiveTextRecords } from '../../../engine/src/emf.ts';
import { colourRoleThemeAccents, assertMotionRequest, assertSampleRequest, sampleOutputFormat, buildExportMeta, designRecordWords, readFileDesignRecord, loadTool, createRuntime, canvasSizeOf, annotateTemplate, parseUrlState, parseSpots, parseArtworkFinish, serializeArtworkFinish, serializeUrlState, serializeHdr, expandQuery, frameFilterApplies, embedC2pa, extractC2paStore, pdfWithoutCredential, C2PA_FORMATS, c2paDefaultOn, imprintDefaultOn, isImprintFormat, IMPRINT_FORMATS, normalizeLang, parseDataRows, parseTableText, hasEncryptedState, unpackEncrypted, ENC_PARAM, RESERVED, parseRateCard, isRateCardError, validateRateCard, sfntKind, storeZip, readXlsx, listXlsxSheets, rowsToCsv } from '@lolly/engine';
import { createHash } from 'node:crypto';
import type { Lang, PlacedPictures } from '@lolly/engine';
import { RONDO_ASSET_FORMAT, RondoSourceError, isRondoFileName, rondoFromFile, rondoSourceBytes } from '@lolly/engine';
import { prerenderSongInputs } from '@lolly-tools/node-shell/audio';
import type { InputValue } from '../../../engine/src/inputs.ts';
import { matchesShowIf, syntheticInputs } from '../../../engine/src/inputs.ts';
import type { Runtime } from '../../../engine/src/runtime.ts';
// NODE_FORMATS: the DOM-free/raster format split, shared with the TUI. Everything not
// in it - raster, pdf, video - is produced by raster.ts (resvg fast path, else the
// scoped Chromium).
import { NODE_FORMATS, DEEP_FORMATS, needsFloatScene, nodePathFormat, pxDims, matchedExportFormat, canCarryPrintPrep, printPrepRefusal } from '@lolly-tools/node-shell/raster';
import { wantsNativeHdrStill } from './raster.ts';
import { buildExportC2paOpts, placedPicturesIn, recordedDesignInFile } from '@lolly-tools/node-shell/c2pa-opts';
// The enrolled signing identity (key + x5chain) - type only here; the module itself is
// imported lazily in the render path so a run without --sign-key never loads it.
import type { SigningIdentity } from '@lolly-tools/node-shell/signing-identity';
import { catalogFile, readAssetIndex, readToolManifest, readToolText } from '@lolly-tools/node-shell/content-roots';
// Fail loud: never write a degenerate file + exit 0 when the render silently failed.
import { assertRenderOk } from '@lolly-tools/node-shell/render-integrity';
import { withoutSvgCredentials } from '@lolly-tools/node-shell/lolly-file';
import { assertExportLocked, exportPasswordRefusal } from '@lolly-tools/node-shell/export-lock';
// Fail loud, part two: refuse bytes that are demonstrably not the requested container
// (headless Chromium has no AV1 encoder, so an --export=avif used to write PNG).
import { assertFormatBytes, sniffFormat, formatAllows } from '@lolly-tools/node-shell/format-sniff';
import { needsBrowserTier } from '@lolly-tools/node-shell/browser-tier';
import { pixelWorkCount } from '@lolly-tools/node-shell/canvas';
import { acceptedWarning, isResvgRefusal, noBrowserAdvice, toolAdmission, toolResvgRoute, type ResvgRefusal, type ToolRouteFact } from '@lolly-tools/node-shell/resvg-admission';
import { acceptedRoute } from '@lolly-tools/node-shell/export-route';
import { cleanControlChars } from '@lolly-tools/node-shell/verdict-report';
// url-shot: capture a live page via the scoped Chromium (shared with the TUI).
import { captureUrl, captureParamsFrom } from '@lolly-tools/node-shell/url-capture';
import { createCliBridge, applyBrandVars, CLI_CAPABILITIES } from './bridge.ts';
// The `s=` still-export frame filter (plan 112 section 10) - the engine resolves the
// address, this reads the rendered pages. Same meaning as the web shell's fan-out.
import { pickFramePage, wholeCanvasNote } from './frame-page.ts';
import { isRenderTierStartup } from '@lolly-tools/node-shell/render-startup';
import { isOn, rightsMode, textMode } from './args.ts';
import type { HostV1, Profile, ExportOpts, IngredientCredential } from '@lolly-tools/core/host-v1';
import { DESIGN_STILL_RASTER_FORMATS, type DesignExportRouteRecord } from '../../../engine/src/design-export-route.ts';
import { note, warn, writeOut, isStrict, recordedWarnings } from './output.ts';
import { checkRunInputs, reportMissingAssets } from './input-findings.ts';
import { settleThemeChoices } from './token-axes-report.ts';
import { EXIT, exitCodeFor, usageError, unavailableHere, refused, authError } from './exit-codes.ts';
import { themeRuns, themedOutputPath, themeFlags, runAllThemes } from './themes.ts';

/**
 * LOLLY_HOOK_WORKER=1 runs every tool's hooks.js in a `worker_threads` Worker
 * (the same protocol as the web shell's hook Worker) instead of this process's
 * realm. Off by default while the catalog is being field-verified; the
 * `isolate` manifest flag is the per-tool switch, written into the manifest
 * (scripts/tool-isolation.ts) once a tool renders identically both ways.
 */
let nodeHookExecutor: ReturnType<typeof createNodeHookExecutor> | null = null;
/** Set for a run of a tool from outside the catalog: its hooks get the strict, fail-closed thread. */
let sideloadedRun = false;
let strictHookExecutor: ReturnType<typeof createNodeHookExecutor> | null = null;
function hookExecutorOpts(): { hookExecutor?: ReturnType<typeof createNodeHookExecutor> } | undefined {
  if (sideloadedRun) {
    strictHookExecutor ??= createNodeHookExecutor({ strict: true });
    return { hookExecutor: strictHookExecutor };
  }
  if (process.env.LOLLY_HOOK_WORKER !== '1') return undefined;
  nodeHookExecutor ??= createNodeHookExecutor();
  return { hookExecutor: nodeHookExecutor };
}

interface RunToolCliArgs {
  onTextReport?: (report: ExportTextReport) => void;
  requestedSize?: import('@lolly-tools/core/size-sets-v1').ResolvedSizeEntryV1;
  inputValues?: Record<string, unknown>;
  /** Original argv flags, including flags consumed by the entry point. */
  cliFlags?: Record<string, string>;
  toolId: string;
  params: Record<string, string>;
  /** Flags that appeared MORE THAN ONCE on the command line, with every value - how a
   *  `multiple` file input collects `--files=a --files=b`. Merged into the query below
   *  (each value appended) so parseUrlState builds the input's array. `params` still
   *  carries the last value for every single-valued reader. */
  repeated?: Record<string, string[]>;
  outputPath?: string;
  format?: string;
  /** --share/--link: print a shareable lolly.tools URL for the inputs instead of rendering. */
  share?: boolean;
  /** --verify: for a transform tool, print a per-file line saying the tool's own
   *  export checks ran and none failed. A failed check throws (exit 1) either way. */
  verify?: boolean;
  /** --html-fallback: OPT IN to receiving an HTML artifact when the requested format
   *  cannot be produced here. Off by default - silently substituting the format was
   *  the single worst defect in this shell (see the export section below). */
  htmlFallback?: boolean;
  /** --text=outline|live (contract section 1.3/section 6a). svg outlines text by
   *  default; 'live' keeps editable `<text>` and accepts that the recipient needs
   *  the font. emf INVERTS the default: live GDI text records (editable in
   *  Office / Google Drawings, per-run outline fallback), with `--text=outline`
   *  forcing the old text-as-paths output. wmf/eps/dxf are always outlined. */
  text?: 'outline' | 'live';
  /** Arguments after the tool id: local pictures for the tool's one `dropToAdd`
   *  blocks input, one row each (block-files.ts). A tool with none refuses them. */
  files?: readonly string[];
  /** The installed binary rejects unknown argv flags. Programmatic callers keep
   * the historical warning default; pasted links may name tolerated URL keys. */
  rejectUnknown?: boolean;
  toleratedUnknown?: ReadonlySet<string>;
  /** What this file was asked to do, for a render that started from an intent (plan 350
   *  W4b). This shell stamps the credential when it is set, because the record cannot
   *  reach a browser tier over a URL. Set only by `renderResolvedSurface`. */
  intentRecord?: import('@lolly/engine').C2paIntentRecord | null;
  /** Params that arrived inside a link (`lolly <url>`) or a file someone else made
   *  (`validate --rebuild`), not typed here. Whoever wrote them never chooses a file
   *  on this computer: a path flag among them, or a local path in an input they
   *  set, is refused (`refuseLinkPaths`, `linkBorneKeys`). */
  linkParams?: ReadonlySet<string>;
  /** Where the tool's files come from. Defaults to the active profile's `tools/` view;
   *  `validate --rebuild` overrides it so a `.lolly` that carries its own tool renders
   *  against THAT copy rather than whatever this checkout happens to hold. */
  fetchFile?: (path: string) => Promise<string>;
  /** The tool's files came from outside the catalog (a folder someone wrote, a `.lolly`
   *  that carries a tool). It loads as `sideloaded-consented` and its hooks run in the
   *  strict thread, never in this process's realm. Needs `fetchFile`. */
  sideloaded?: boolean;
  /** false: a transform whose hook asks for the browser tier fails with that error
   *  instead of launching one. `lolly smoke` passes it, since smoke never starts a
   *  browser and reports such a tool as skipped. Defaults to true. */
  browserTier?: boolean;
}

/**
 * The capabilities THIS shell fulfils, as a set (contract B11). A tool manifest that
 * requires anything outside it is refused rather than rendered as a placeholder.
 */
const PROVIDED = new Set<string>(CLI_CAPABILITIES);

/**
 * Refuse a tool whose manifest requires a capability this shell cannot provide.
 *
 * Before this, `lolly screencap --export=png` produced a 639 KB PNG of the tool's
 * empty-state placeholder and exited 0 - a plausible file that is not the thing anyone
 * asked for. Exit 3 (UNAVAILABLE_HERE), not 1: a screen recorder is not broken, it is
 * in the wrong room.
 */
export function unmetCapabilities(manifest: { capabilities?: readonly string[] }): string[] {
  return (manifest.capabilities ?? []).filter(c => !PROVIDED.has(c));
}

export function assertCapabilities(manifest: { id: string; capabilities?: readonly string[] }): void {
  const missing = unmetCapabilities(manifest);
  if (!missing.length) return;
  throw unavailableHere(
    `"${manifest.id}" needs ${missing.map(c => `"${c}"`).join(' + ')}, which the CLI cannot provide. ` +
    `This shell offers ${[...PROVIDED].join(', ')}. Run the tool in the web shell or the desktop app; ` +
    'nothing was rendered, because a render here would be the tool\'s empty placeholder under the name you asked for.',
    'CAPABILITY_UNAVAILABLE',
  );
}

/**
 * The docProps a native deck carries: title, author, contact and the tool's own page.
 *
 * `runtime.export()` assembles exactly this for every other format (engine
 * buildExportMeta), and the Tier-A pptx branch does not call it, so the same assembly
 * is done here and handed over. Personal details still ride only on the profile's
 * "Use my details" opt-in, because that decision lives inside buildExportMeta.
 */
async function deckDocProps(
  host: HostV1,
  manifest: Parameters<typeof buildExportMeta>[1],
  model: Parameters<typeof buildExportMeta>[3],
  madeWith = true,
): Promise<{ title?: string; description?: string; source?: string; contact?: string; author?: string } | null> {
  try {
    // The description gives the colourway beside the tool, as every other format's
    // does, unless --no-madewith left the design-system record out (plans/319).
    const snapshot = madeWith && host.tokens?.snapshot ? await host.tokens.snapshot().catch(() => null) : null;
    const meta = await buildExportMeta(host, manifest, null, model, snapshot ? { snapshot } : undefined);
    return {
      ...(meta.tool ? { title: meta.tool } : {}),
      ...(meta.description ? { description: meta.description } : {}),
      ...(meta.source ? { source: meta.source } : {}),
      ...(meta.contact ? { contact: meta.contact } : {}),
      ...(meta.author ? { author: meta.author } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Does this failure mean "the Node host can't do this, a real browser can"?
 *
 * Re-exported, not implemented here: the canonical version lives in
 * `@lolly-tools/node-shell/browser-tier` so this shell, the TUI and the MCP server's
 * transform path answer the question identically. The MCP copy had drifted to the old
 * prose-only regex, which meant `convert-image` escalated on the CLI and failed hard
 * over MCP. Kept as a named export from this module because the existing tests and
 * call sites import it from here.
 */
export { needsBrowserTier };

/** Shared print/security options plus the CLI-local text, HDR and imprint controls. */
type CliExportOpts = ExportOpts & import('@lolly-tools/node-shell/pdf-finishing').PdfFinishingOpts & {
  fps?: number;
  /** The tool's stylesheet and route admission, for the browser-free raster formats (resvg-admission.ts). */
  toolStyles?: string | null;
  resvgTool?: ToolRouteFact;
  password?: string;
  /** The resolved Imprint decision, forwarded to the DOM-free bridge for the one
   *  raster it produces there (BMP). Vector/data DOM-free formats ignore it. */
  imprint?: boolean;
  /** `--text=outline|live` - vector text-as-paths, and its opt-out (contract section 6a). */
  text?: 'outline' | 'live';
  /** Reported per run the svg branch could not outline (see the bridge). */
  onTextFallback?: (run: { text: string; reason: string; family?: string }) => void;
  onFillNotice?: (notice: string) => void;
  hdr?: { targets?: readonly string[]; peakNits?: number; reach?: number; lift?: number; richness?: number };
  /** A Design page drawn here from the drawing operations reports its route (plan 326). */
  onExportRoute?: (record: import('../../../engine/src/design-export-route.ts').DesignExportRouteRecord) => void;
  /** Credentialed pictures that page drew, for the post-stamp's ingredients (plan 326). */
  ingredientSink?: import('@lolly-tools/core/host-v1').IngredientCredential[];
};

/** Brand semantic slots offered to the HDR view transform as boost targets. The
 *  bright, saturated end of the brand - a brand's `surface`/`text`/`muted` are the
 *  page, not the thing that should glow. Mirrors what the web export panel sends as
 *  `palette` (its brand primaries), not the full var set applyBrandVars writes. */
const BRAND_HDR_SLOTS = ['primary', 'secondary'] as const;

/**
 * A jsdom virtual console that does not shout about jsdom being jsdom.
 *
 * Every `filter-*` run printed a ten-frame stack trace ending in a stray `undefined`
 * for a render that SUCCEEDED: the tools feature-detect canvas by calling getContext,
 * jsdom answers with a "Not implemented" jsdomError, and jsdom's default console sink
 * dumps it. The detection then works exactly as designed and the export escalates to
 * the tier that can raster. Printing a stack trace for a designed code path trains
 * people to ignore this shell's stderr, which is the last thing it can afford.
 *
 * So: "Not implemented: X" is collapsed to one line naming X (printed once per feature),
 * every OTHER jsdomError still prints in full, and the tool's own console output is
 * forwarded untouched. Set DEBUG to get the raw traces back.
 */
export function quietVirtualConsole(jsdom: typeof import('jsdom')): InstanceType<typeof jsdom.VirtualConsole> {
  const vc = new jsdom.VirtualConsole();
  const seen = new Set<string>();
  vc.on('jsdomError', (err: Error) => {
    const notImplemented = /^Not implemented:\s*(.+)$/.exec(firstLine(err.message));
    if (notImplemented && !process.env.DEBUG) {
      const what = notImplemented[1]!;
      if (seen.has(what)) return;
      seen.add(what);
      process.stderr.write(`Note: jsdom has no ${what} - the tool's own feature detection handles this.\n`);
      return;
    }
    process.stderr.write(`[jsdom] ${process.env.DEBUG ? (err.stack ?? err.message) : firstLine(err.message)}\n`);
  });
  // The tool's own console.* still reaches the operator (a hook's warning is real
  // information); only jsdom's internal complaints are filtered above.
  for (const level of ['error', 'warn', 'info', 'log', 'debug'] as const) {
    vc.on(level, (...args: unknown[]) => {
      if (level === 'debug' && !process.env.DEBUG) return;
      process.stderr.write(`[${level}] ${args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`);
    });
  }
  return vc;
}

/** CLI flags whose value points at a file on this computer, to read or to write. */
const LOCAL_PATH_FLAGS = new Set([
  'output', 'user-profile', 'rate-card', 'file', 'document', 'production', 'production-reference',
  'production-report', 'production-repairs', 'export-report', 'sign-key', 'sign-cert',
]);

/** Whether a flag's value points at a file on this computer: one of the path flags,
 *  or an input's `-data`, `-file` or `-files` import. */
export function isLocalPathFlag(key: string): boolean {
  return LOCAL_PATH_FLAGS.has(key) || /-(data|file|files)$/.test(key);
}

/**
 * Refuse a link that sets a path flag. A pasted link is the state someone else
 * chose, so it may say what to draw but never which files on this computer the CLI
 * reads or writes; the same flag typed after the link is the person's own choice
 * and wins over the link's.
 */
export function refuseLinkPaths(linkParams: ReadonlySet<string> | undefined): void {
  const keys = [...(linkParams ?? [])].filter(isLocalPathFlag);
  if (!keys.length) return;
  throw refused(
    `The link sets ${keys.map((k) => `${k}=`).join(', ')}, which point${keys.length === 1 ? 's' : ''} at files on this computer. ` +
    'A link cannot choose files for the CLI to read or write, so nothing was rendered. Type the flag after the link instead, for example --output=out.svg.',
    'LINK_LOCAL_PATH',
  );
}

/**
 * The query keys a link carried rather than this command line: every key of a
 * pasted link (`linkParams`), and every key a packed or locked link state
 * (`z=`, `zx=`) expanded into beyond the flags typed with the link. `typed` is
 * the query as given, `expanded` the one parseUrlState read.
 */
export function linkBorneKeys(typed: URLSearchParams, expanded: string, linkParams?: ReadonlySet<string>): Set<string> {
  const count = (sp: URLSearchParams): Map<string, number> => {
    const n = new Map<string, number>();
    sp.forEach((_v, k) => { n.set(k, (n.get(k) ?? 0) + 1); });
    return n;
  };
  const given = count(typed);
  const out = new Set<string>(linkParams ?? []);
  for (const [key, n] of count(new URLSearchParams(expanded))) {
    if (n > (linkParams?.has(key) ? 0 : (given.get(key) ?? 0))) out.add(key);
  }
  return out;
}

export async function runToolCli(args: RunToolCliArgs): Promise<void> {
  if (args.params.inputs !== undefined) {
    const path = args.params.inputs;
    let value: unknown;
    try { value = JSON.parse(path === '-' ? (await readStdin()).toString('utf8') : await readFile(path, 'utf8')); }
    catch (error) { throw usageError('Could not read --inputs JSON: ' + (error as Error).message, 'BAD_INPUT'); }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw usageError('--inputs must contain an object of input values.', 'BAD_INPUT');
    const params = { ...args.params }; delete params.inputs;
    args = { ...args, params, inputValues: value as Record<string, unknown> };
  }
  refuseLinkPaths(args.linkParams);
  if (args.toolId === 'design' && args.params.size !== undefined) {
    if (args.params.sizes !== undefined || ['width', 'height', 'w', 'h', 'unit', 'dpi'].some(key => args.params[key] !== undefined)) throw usageError('--size cannot combine with --sizes or explicit dimensions.', 'CONFLICTING_FLAGS');
    const { requestedSingleSize, sizeParams } = await import('./size-sets.ts');
    const size = requestedSingleSize(args.params.size);
    const { size: _size, ...params } = args.params;
    const { size: _flag, ...cliFlags } = args.cliFlags ?? {};
    args = { ...args, params: { ...params, ...sizeParams(size) }, cliFlags, requestedSize: size };
  }
  if (args.params.sizes !== undefined) return runToolCliSizes(args);
  // `--themes=light,dark` (plan 291 M4, E24): one export per theme, each the run below
  // with that theme's `_themes` choice, written to <stem>-<theme>.<ext>.
  const { themes, held, one } = themeFlags(args.params, args.outputPath);
  if (themes !== null) return runToolCliThemes(args, themes, held);
  if (one.theme !== undefined) {
    const { briefSource } = await import('./system.ts');
    const system = await briefSource(args.params.file ? { file: args.params.file } : {});
    const selection = themeRuns(system.doc ?? null, one.theme)[0]!.selection;
    args = { ...args, params: { ...args.params, _themes: JSON.stringify(selection) } };
    delete args.params.theme;
  }
  const path = args.params['production-repairs'];
  if (!path) return runToolCliCandidate(args);
  if (!args.params.production || args.share) throw new Error('Production repairs require --production and rendered output.');
  const { productionFile, productionContractFile } = await import('@lolly-tools/node-shell/production');
  const { parseProductionRepair, buildInputModel, runProductionRepairs, proposeProductionPatch, requireProduction } = await import('@lolly/engine');
  const contract = await productionContractFile(args.params.production), plan = parseProductionRepair(JSON.parse(new TextDecoder().decode(await productionFile(path, 128 * 1024))));
  const tool = await loadToolOrThrow(args.toolId, readToolFile), declared = new Set(tool.manifest.inputs.map(input => input.id));
  if (Object.keys(plan.permitted).some(key => !declared.has(key))) throw new Error('Repair inputs must be declared tool inputs.');
  const state = parseUrlState(new URLSearchParams(args.params).toString(), tool.manifest);
  const { emoji: _emoji, userTemplates: _templates, ...repairProfile } = await readProfile(args.params['user-profile']);
  const inputs = Object.fromEntries(buildInputModel(tool.manifest, { initial: state.values, profile: repairProfile }).filter(i => declared.has(i.id)).map(i => [i.id, i.value]));
  const run = await runProductionRepairs(inputs, plan, {
    render: async values => {
      const params = { ...args.params }; delete params['production-repairs'];
      for (const key of Object.keys(plan.permitted)) params[key] = typeof values[key] === 'string' ? values[key] as string : JSON.stringify(values[key]);
      let candidate: { bytes: Uint8Array; contract: import('@lolly/engine').ProductionSpec; report: import('@lolly/engine').ProductionReport } | undefined;
      await runToolCliCandidate({ ...args, params }, value => { candidate = value; });
      if (!candidate) throw new Error('This export path does not support verified production repairs.');
      return candidate;
    },
    propose: (values, report) => proposeProductionPatch(values, report, plan),
  });
  const last = run.attempts.at(-1)!, reportPath = args.params['production-report'] ?? (args.outputPath ? `${args.outputPath}.production.json` : undefined);
  if (reportPath) {
    await writeFile(reportPath, JSON.stringify(last.report, null, 2) + '\n');
    await writeFile(`${reportPath}.history.json`, JSON.stringify(run.attempts.map(a => a.report), null, 2) + '\n');
  } else process.stderr.write(JSON.stringify({ report: last.report, attempts: run.attempts.map(a => a.report) }) + '\n');
  try { await requireProduction(last.report, last.bytes, contract); } catch (error) { throw refused((error as Error).message, 'PRODUCTION_VERIFICATION_FAILED'); }
  if (args.outputPath) await writeFile(args.outputPath, last.bytes); else await writeOut(Buffer.from(last.bytes));
}

/** Each requested size uses the same single-render path. */
async function runToolCliSizes(args: RunToolCliArgs): Promise<void> {
  if (args.outputPath === '-') throw usageError('--sizes writes one file per size and cannot write to stdout.', 'CONFLICTING_FLAGS');
  if (args.share || args.params.themes || args.params['production-repairs'] || ['width', 'height', 'unit', 'dpi'].some(key => args.params[key] !== undefined))
    throw usageError('--sizes cannot combine with --share, --themes, --production-repairs or explicit dimensions.', 'CONFLICTING_FLAGS');
  const { requestedSizes, sizeParams, sizeOutputPath } = await import('./size-sets.ts');
  const sizes = await requestedSizes(args.params.sizes!, args.params.file);
  const tool = await loadToolOrThrow(args.toolId, args.fetchFile ?? readToolFile);
  const output = args.outputPath ?? args.params.filename ?? '1';
  const format = args.format ?? args.params.format ?? formatFromOutput(output, tool.manifest.render.formats) ?? tool.manifest.render.formats[0]!;
  const replay = takesStdin(args) ? await readStdin() : null;
  const { sizes: _set, ...rest } = args.params;
  let failure: unknown;
  try {
    for (const size of sizes) {
      if (replay) stdinReplay = { bytes: replay, used: false };
      try {
        await runToolCli({ ...args, params: { ...rest, ...sizeParams(size) }, requestedSize: size, format, outputPath: sizeOutputPath(output, size, format) });
      } catch (error) {
        process.stderr.write(`Size ${size.id}: ${(error as Error).message}\n`);
        if (!failure || exitCodeFor(error) > exitCodeFor(failure)) failure = error;
      }
    }
  } finally { stdinReplay = null; }
  if (failure) throw failure;
}

/** `runToolCli` once per theme of a `--themes` value, against the active design system's themes. */
async function runToolCliThemes(args: RunToolCliArgs, spec: string, held?: string): Promise<void> {
  if (args.share) throw usageError('--themes writes files; --share prints one link. Use --_themes=<json> with --share for a link in one theme.', 'CONFLICTING_FLAGS');
  if (args.params['production-repairs']) throw usageError('--themes cannot be combined with --production-repairs. Run the repair once per theme with --_themes=<json>.', 'CONFLICTING_FLAGS');
  // The themes of the system the run resolves in: --file, the terminal system, the profile's.
  const { briefSource } = await import('./system.ts');
  const runs = themeRuns((await briefSource(args.params.file ? { file: args.params.file } : {})).doc ?? null, spec, undefined, held);
  // Stdin drains once, and each theme is a whole run: an input given as `-` (--document=-,
  // --<file input>=-) would find stdin empty from the second theme on. Read it once here
  // and hand every run the same bytes, still one read per run.
  const replay = takesStdin(args) ? await readStdin() : null;
  try {
    await runAllThemes(runs, async run => {
      const { themes: _spec, theme: _held, ...rest } = args.params;
      const params: Record<string, string> = { ...rest, _themes: JSON.stringify(run.selection) };
      if (rest['export-report'] && rest['export-report'] !== '-') params['export-report'] = themedOutputPath(rest['export-report'], run.theme);
      if (replay) stdinReplay = { bytes: replay, used: false };
      await runToolCli({ ...args, params, outputPath: themedOutputPath(args.outputPath!, run.theme) });
    });
  } finally {
    stdinReplay = null;
  }
}

/** Whether a run reads stdin: any flag given as `-` (the output is never stdin here). */
function takesStdin(args: RunToolCliArgs): boolean {
  return Object.values(args.params).includes('-') || Object.values(args.repeated ?? {}).some((values) => values.includes('-'));
}

/**
 * Stdin read once for a `--themes` run, replayed to each theme's run. `used` keeps the
 * one-read-per-run rule: a second `-` in the same run sees an empty stdin, as it would
 * without the replay.
 */
let stdinReplay: { bytes: Buffer; used: boolean } | null = null;

/**
 * The design system a run resolves in (plan 291 M4). `--file=<tokens.json>` is the whole
 * system of a Design run: the runtime resolves token links in that system, and the
 * browser tier's page is given the same one. With no `--file`, an active terminal system is what this runtime
 * resolves in, so the page is given that one; with neither, the page keeps its content
 * profile's system, which is this runtime's too. `--file` belongs to Design alone, and a
 * share link cannot carry a design system. `lolly preflight` reads `--file` through this
 * too, so the palette it counts is the one the export separates with.
 */
export async function designSystemForRun(
  toolId: string, file: string | undefined, share: boolean | undefined,
): Promise<{ runDesignSystem: Record<string, unknown> | null; pageDesignSystem: Record<string, unknown> | null }> {
  if (file !== undefined) {
    if (toolId !== 'design') throw usageError(`--file names the design system a Design document renders in; "${toolId}" takes no --file.`, 'UNSUPPORTED_FLAG');
    if (!file || file === '1' || file === 'true') throw usageError('--file needs a path: write --file=<tokens.json>.', 'MISSING_FLAG_VALUE');
    if (share) throw usageError('--share prints a link, and a link cannot carry the --file design system. Drop --file, or render a file.', 'CONFLICTING_FLAGS');
    const { importSystemTokens } = await import('./system.ts');
    // A document given for one run is not the person's opt-in to any address it holds (plan 351 B5).
    const doc = withoutRecordedBrandPage((await importSystemTokens(file)).doc);
    return { runDesignSystem: doc, pageDesignSystem: doc };
  }
  const { activeNodeDesignSystem, readActiveDesignSystemTokens } = await import('@lolly-tools/node-shell/design-systems');
  const active = await activeNodeDesignSystem().catch(() => null);
  const local = active ? await readActiveDesignSystemTokens().catch(() => null) : null;
  const doc = local && typeof local === 'object' && !Array.isArray(local) ? local as Record<string, unknown> : null;
  return { runDesignSystem: null, pageDesignSystem: doc };
}

/** Parse `--draft-mark=on|off` (plan 378 D10a). Absent returns undefined (keeps runtime default). */
export function parseDraftMarkFlag(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const norm = value.trim().toLowerCase();
  if (norm === 'off' || norm === 'false' || norm === '0') return false;
  if (norm === 'on' || norm === 'true' || norm === '1' || norm === '') return true;
  throw usageError(`--draft-mark takes on or off (got ${JSON.stringify(value)}).`, 'BAD_INPUT');
}

async function runToolCliCandidate({ onTextReport, requestedSize, toolId, inputValues, cliFlags = {}, params, repeated = {}, outputPath, format, share, verify, htmlFallback, text, rejectUnknown = false, toleratedUnknown, linkParams, fetchFile: fetchFileOverride, sideloaded = false, browserTier = true, files = [], intentRecord = null }: RunToolCliArgs, capture?: (value: { bytes: Uint8Array; contract: import('@lolly/engine').ProductionSpec; report: import('@lolly/engine').ProductionReport }) => void): Promise<void> {
  if ((params.fields !== undefined || Object.keys(params).some(key => key.startsWith('field.'))) && (toolId !== 'design' || params.document === undefined))
    throw usageError('--fields and --field.<id> require run design --document=<design.json|->.', 'UNSUPPORTED_FLAG');
  const productionPath = params.production, productionReference = params['production-reference'], productionReport = params['production-report'];
  if (productionPath && share) throw new Error('Production verification requires rendered bytes.');
  if (!productionPath && (productionReference || productionReport)) throw new Error('Production options require --production.');
  const exportReportPath = params['export-report'];
  if (exportReportPath && share) throw usageError('--export-report reads the rendered file; --share prints a link and renders nothing. Drop one of them.', 'CONFLICTING_FLAGS');
  const draftMark = parseDraftMarkFlag(params['draft-mark']);
  params = { ...params };
  delete params.production; delete params['production-reference']; delete params['production-report']; delete params['export-report']; delete params['draft-mark'];
  // Lazy import - jsdom is heavy and we only need it when actually rendering.
  const jsdom = await import('jsdom');
  const dom = new jsdom.JSDOM('<!DOCTYPE html><html><body><div id="canvas"></div></body></html>', {
    virtualConsole: quietVirtualConsole(jsdom),
  });
  // Expose enough globals for the engine + Handlebars to work happily.
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Element = dom.window.Element;
  // …and a REAL 2D canvas behind them when @napi-rs/canvas is installed (plan 183
  // WS4). jsdom answers getContext('2d') with "Not implemented", so every tool that
  // rebuilds pixels rather than describing them - the redact utility's raster
  // repaint and its own re-decode verification gate - failed here and escalated to
  // the browser tier. Those hooks predate host.raster and reach for document /
  // Image / createImageBitmap directly, and a tool ships as DATA from another
  // repository, so the fix is to make this realm's answer TRUE rather than to
  // rewrite them. It installs nothing that already works, and returns false
  // (changing nothing) on a lean install, which keeps the honest refusal.
  const { installNodeCanvas } = await import('@lolly-tools/node-shell/canvas');
  await installNodeCanvas(dom.window as unknown as { HTMLCanvasElement?: { prototype: Record<string, unknown> } });

  const fetchFile = fetchFileOverride ?? readToolFile;

  // --lang=xx selects the tool's manifest translation sidecar, if it ships one
  // (engine/src/loader.ts's applyManifestI18n) - the CLI is URL mode under a
  // different transport, so this is the same `lang` reserved param, read
  // directly rather than through parseUrlState (which treats it as reserved
  // and never surfaces it in `values`).
  if (sideloaded && !fetchFileOverride) throw new Error('A sideloaded run needs its own tool files.');
  sideloadedRun = sideloaded;
  const tool = await loadToolOrThrow(toolId, fetchFile, { lang: normalizeLang(params.lang) ?? undefined, ...(sideloaded ? { trustClass: 'sideloaded-consented' as const } : {}) });
  if (requestedSize && tool.manifest.id !== 'design') {
    const { sizeFrame } = await import('./size-sets.ts');
    sizeFrame(tool.manifest, {}, requestedSize, format ?? tool.manifest.render.formats[0]!);
  }
  // Whether the browser-free route may draw this tool, judged on the files as loaded,
  // before the annotation below changes the template.
  const resvgTool = toolAdmission(tool);
  // Annotate the template as the web shell does (plans/222): the paint markers it
  // adds let a colour input bound to a brand token bind the exported shape to that
  // token even on this DOM-free path. Harmless otherwise - the data attributes have
  // no visual effect and every other shell already annotates. The content markers
  // (`<!-- ci:id -->…<!-- /ci:id -->`) are only for the web shell's DOM-to-control
  // mapping; its export walker drops comment nodes, so on this string-serialised path
  // we strip them here rather than let them reach the exported file.
  tool.template = annotateTemplate(tool.template, tool.manifest.inputs.map((i) => i.id))
    .replace(/<!-- \/?ci:[^ ]+ -->/g, '');

  // Refuse before rendering anything: a tool that needs a camera/mic/screen/clipboard
  // has no honest headless render, and the placeholder it used to emit looked like a
  // real answer (contract B11).
  assertCapabilities(tool.manifest);

  // Reserved params this shell cannot honour: refuse the ones whose absence would
  // change the physical artefact, warn about the rest (contract B6).
  // `--rows=<file>` fills a Design document's `$flow` grid (plan 377); other tools keep their
  // own `rows` input, and a link never chooses a file for the terminal to read.
  const flowRows = tool.manifest.id === 'design' && params.rows !== undefined && !linkParams?.has('rows');
  if (tool.manifest.id === 'design' && params.rows !== undefined && params.document !== undefined && linkParams?.has('rows'))
    throw refused('--rows: the link sets this file, and a link cannot choose files for the CLI to read, so nothing was rendered. Type --rows=<path> after the link instead.', 'LINK_LOCAL_PATH');
  if (flowRows && params.document === undefined) throw usageError('--rows fills the $flow grid of a Design document; add --document=<file>.', 'MISSING_FLAG');
  // A finish plate from the artwork (engine 1.407). `--finish=<value>` is the CLI spelling
  // of a link's `_finish=`, and it is rewritten to that param here so one reader serves
  // both. A tool with an input of its own called `finish` (Finish Preview) keeps the
  // flag for that input and takes the plate as `--_finish=`. A value that does not read
  // is a usage error, because a typo must never come back as a file with no plate.
  const finishHelp = '--finish takes <kind>[:<from>[:<threshold>[:<hex>]]], for example --finish=foil or --finish=spot-uv:dark:50. Kinds: foil, spot-uv, emboss, deboss, soft-touch. From: whole, light, dark, colour.';
  if (params.finish !== undefined && !linkParams?.has('finish') && !tool.manifest.inputs.some((i) => i.id === 'finish' || i.urlKey === 'finish')) {
    const asked = parseArtworkFinish(params.finish);
    if (!asked) throw usageError(`${finishHelp} "${params.finish}" does not read as a finish.`, 'BAD_FLAG_VALUE');
    params._finish = serializeArtworkFinish(asked);
    delete params.finish;
    // The flag as typed is still in `cliFlags`, so the unknown-flag check below is told it was read.
    toleratedUnknown = new Set([...(toleratedUnknown ?? []), 'finish']);
  }
  if (params._finish !== undefined && !linkParams?.has('_finish') && !parseArtworkFinish(params._finish)) {
    throw usageError(`${finishHelp} "${params._finish}" does not read as a finish.`, 'BAD_FLAG_VALUE');
  }
  text = checkRunFlags({ ...cliFlags, ...params }, tool.manifest, { reject: rejectUnknown, tolerated: flowRows ? new Set([...(toleratedUnknown ?? []), 'rows']) : toleratedUnknown }) ?? text;

  // --user-profile=path.json pre-fills bindToProfile inputs from the user's profile
  // (the bridge serves it via host.profile.get). Note the NAME: `--profile` is the
  // press condition, matching URL mode's reserved `profile` param exactly (contract
  // B1) - one word cannot mean two things.
  const profile = await readProfile(params['user-profile']);

  // `--rate-card=path.json`: load + validate the printer's own card and confirm it in
  // one line. Warn-and-continue on any problem - the card is not required to render, and
  // this phase computes no prices with it (that is a later phase).
  await loadRateCardCli(params['rate-card']);

  // A password-protected share link (`zx=…`) carries the WHOLE state encrypted. The web
  // shell prompts for the password; the CLI takes it as a flag. Decrypt BEFORE expandQuery,
  // exactly as the web shell does, so everything downstream sees a plain query.
  //
  // NO SILENT DEFAULTS. `zx` is a reserved param, so parseUrlState ignores it - which meant
  // a missing or wrong password rendered the tool's DEFAULTS and exited 0. A wrong document
  // that looks right is the worst thing this shell can emit, so both cases now throw.
  // A repeated flag (--files=a --files=b) contributes ALL its values; `params` holds
  // only the last, so append the full list from `repeated` for those keys instead.
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (repeated[k] || (CLI_FLAGS.has(k) && !linkParams?.has(k))) continue;
    usp.append(k, v);
  }
  for (const [k, vs] of Object.entries(repeated)) {
    if (CLI_FLAGS.has(k) && !linkParams?.has(k)) continue;
    for (const v of vs) usp.append(k, v);
  }
  let rawQuery = usp.toString();
  if (hasEncryptedState(rawQuery)) {
    // `--password` is url-mode's PDF open-password. When it is the only password on the
    // command line and the link is encrypted, it is obviously meant for the link, so it is
    // consumed here and removed from the query rather than also locking an exported PDF.
    // `--link-password` is the unambiguous form and always wins.
    const explicit = params['link-password'];
    rawQuery = await decryptLinkQuery(rawQuery, explicit ?? params.password, explicit === undefined);
    if (explicit === undefined && params.password) {
      note('Note: --password opened the encrypted link, so it does not lock the exported file. To lock the file too, pass --link-password for the link and --password for the file.');
    }
  }
  // Expand a packed `z=…` param back into a plain query - the CLI is URL mode under a
  // different transport, so a packed share link must run identically here
  // (`lolly design --z=1eJ…`). A no-op for ordinary readable params.
  const query = await expandQuery(rawQuery);
  // Which inputs a link set (a pasted URL's keys, or what a z=/zx= state expanded
  // into): a local path in one of them is refused below, never read.
  const linkKeys = linkBorneKeys(usp, query, linkParams);
  const fromLink = (inputId: string): boolean => {
    const input = tool.manifest.inputs.find((i) => i.id === inputId);
    return [inputId, `input.${inputId}`, input?.urlKey].some((k) => !!k && linkKeys.has(k));
  };
  const parsedUrl = (() => {
    try { return parseUrlState(query, tool.manifest); }
    catch (error) { throw usageError((error as Error).message, 'SAMPLES_INVALID'); }
  })();
  if (inputValues) parsedUrl.values = { ...inputValues, ...parsedUrl.values } as typeof parsedUrl.values;
  const { values, format: paramFormat, width, height, unit, dpi, password, c2pa, bleed, imprint, durable, depth, hdr, filename, cuts, sampleTimes, motionBlur, sequenceRange, profile: pressProfileParam, designVersion: designvParam, slide: requestedSlide, video, emoji: emojiParam, emojiFx: emojiFxParam, emojiStyle: emojiStyleParam, licence: licenceParam } = parsedUrl;
  let slide = requestedSlide;

  // `lolly run design --file=<tokens.json>` (plan 291 M4): the design system the document
  // is lowered, resolved and exported in, the way `lolly package --file` and
  // `lolly check --file` read the flag. With no --file, an active terminal system travels to
  // the browser tier below, so the web shell resolves links where this runtime does.
  const { runDesignSystem, pageDesignSystem } = await designSystemForRun(requestedSize ? 'design' : tool.manifest.id, params.file, share);

  // The host is built HERE, after the query is decrypted, expanded and parsed,
  // because `--designv=` is a render param like any other: the design-system
  // version this run resolves against is read off the same parsed state a packed
  // or password-protected link carries, not off raw argv. Nothing above needs a
  // host, and building it later means a wrong link password fails before the
  // catalog index is read rather than after.
  //
  // Thread the manifest's network.allowlist into host.net (same per-tool gate the
  // web view applies post-load) - without it every host.net fetch on the CLI
  // rejects, breaking the one-render-path parity for network-capable tools.
  const host = await createCliBridge({
    dom,
    profile,
    networkAllowlist: tool.manifest.network?.allowlist,
    // The ladder's two upper rungs (plans/97 section 6a); the bridge reads the active
    // version and the head off the catalog's own ledger. `--designv=latest` is
    // the documented "test against the edit head" lever and beats the pin.
    designVersion: { override: designvParam, pin: tool.manifest.designVersion ?? null },
    tokenSelection: parsedUrl.tokenSelection,
    ...(runDesignSystem ? { tokensDocument: runDesignSystem } : {}),
  });

  // `--input.<id>=<value>` - the explicit input namespace (contract B7). Never
  // intercepted by reserved handling, so the eight shipped tools that declare a
  // `width`/`height`/`format` input stay reachable without renaming inputs whose URLs
  // are a harder contract than this CLI. Applied AFTER parseUrlState so it wins.
  Object.assign(values, explicitInputValues(params, tool.manifest, { rejectUnknown, tolerated: toleratedUnknown }));
  // Print prep + press intent for the browser (Tier-B) export tier. `marks` is passed as
  // the raw CSV (?marks) rather than round-tripped through parseUrlState's flag map, and
  // read off the EXPANDED query so a packed link works too. The CMYK press condition uses
  // a distinct --press-profile flag: url-mode's `profile` means the press condition, but
  // the CLI's --profile is the user-profile JSON file (readProfile above) - never conflate.
  const marksRaw = new URLSearchParams(query).get('marks') || null;
  // The CMYK press condition. `--press-profile` is the explicit spelling; `--profile`
  // is its frozen alias and reads straight off url-mode's reserved `profile` param, so
  // a shared print link and a hand-typed flag mean the same thing (contract B1).
  const pressProfile = params['press-profile'] || pressProfileParam || null;
  // Spot inks as process (engine 1.324). `--spots=process` is the CLI spelling of a link's
  // `_spots=process`, and either one asks. Any other value of the flag is a usage error,
  // because a typo must never come back looking like a four-colour file.
  if (params.spots !== undefined && parseSpots(String(params.spots)) === null) {
    throw usageError(`--spots takes one value: --spots=process prints every spot ink in process. "${params.spots}" is not that value.`, 'BAD_FLAG_VALUE');
  }
  const spotsAsProcess = parseSpots(params.spots === undefined ? null : String(params.spots)) === 'process' || parsedUrl.spots === 'process';
  // `--missing-font=fail|fallback` (plan 399): what this render does when a document, a
  // tool or the design system asks for a font family with no font file here. `fail`, the
  // default, writes nothing and gives the family; `fallback` draws another face and warns.
  // Only a typed flag counts: a link says what to draw, and must not turn the check off.
  const missingFontRaw = linkKeys.has('missing-font') ? undefined : params['missing-font'];
  const missingFontPolicy = parseMissingFontPolicy(missingFontRaw);
  if (missingFontPolicy === null) {
    throw usageError(`--missing-font takes fail or fallback. "${missingFontRaw}" is neither.`, 'BAD_FLAG_VALUE');
  }
  // The finish plate asked for, already checked above. The browser tier writes the plate.
  const artworkFinish = parsedUrl.finish ?? null;

  // --output=- means stdout, explicitly (contract B10). Normalised here so every
  // downstream branch sees "no path" and streams, exactly as an omitted --output does.
  const reports: { current?: ExportTextReport } = {};
  const receiveTextReport = (report: ExportTextReport): void => { reports.current = report; onTextReport?.(report); };
  if (outputPath === '-') outputPath = undefined;
  // `--filename=<name>` names the output file, written into the working directory, when
  // --output is absent (contract B6: it used to be accepted, ignored, and produce
  // byte-identical output with nothing to report it). A BARE `--filename` is a usage error,
  // rejected by the entry point with every other value-taking flag (contract B5).
  const filenameFlag = filename ?? null;
  // A link's `filename` is the download's name, as it is on the web: a bare file name
  // in this folder, never a path elsewhere on this computer.
  if (filenameFlag && linkKeys.has('filename') && (/[\\/]/.test(filenameFlag) || filenameFlag === '..' || filenameFlag === '.')) {
    throw refused(`The link sets filename=${filenameFlag}, a path rather than a file name. A link cannot choose where the CLI writes, so nothing was rendered. Type --output=<path> after the link instead.`, 'LINK_LOCAL_PATH');
  }
  if (filenameFlag && outputPath) {
    warn('FILENAME_IGNORED', `--output=${outputPath} wins over --filename=${filenameFlag}; the file is written to --output.`);
  }

  // `--tier-b-debug` (or LOLLY_TIER_B_DEBUG=1): keep the headless browser's console,
  // page errors and network log, and on a Tier-B failure write them to
  // `<output>.tier-b-debug.log` with the step that ran out of time. Off by default -
  // a passing render costs nothing and writes nothing. Set here rather than inside
  // raster.ts so the log is written beside the file the caller asked for.
  if (isOn(params['tier-b-debug'])) {
    const { configureTierBDebug } = await import('@lolly-tools/node-shell/webshell-render');
    configureTierBDebug({
      enabled: true,
      outPath: outputPath ?? (filenameFlag ? resolve(process.cwd(), filenameFlag) : null),
    });
  }

  // File-typed inputs arrive as a filesystem path (--photo=./pic.jpg → an
  // {__file, path} ref from parseUrlState). The engine can't read files (it's
  // platform-agnostic), so the CLI loads the bytes here, into the same FileRef
  // shape the web picker produces - before createRuntime sees them.
  // Load one path ref (or stdin `-`) into the in-memory FileRef shape the web picker
  // produces. Shared by single and `multiple` file inputs.
  const loadFileRef = async (inputId: string, p: string): Promise<Record<string, unknown>> => {
    if (p === '-') {
      // `-` reads the file from stdin (contract B10), so a utility composes with the
      // shell: `cat in.pdf | lolly strip-data --source=- > out.pdf`. Frozen before GA
      // precisely because once `-` can be a literal path, redefining it is breaking.
      const buf = await readStdin();
      if (!buf.length) throw usageError(`--${inputId}=- reads the file from stdin, but stdin was empty.`, 'EMPTY_STDIN');
      return { __file: true, name: 'stdin', mime: 'application/octet-stream', size: buf.length, bytes: new Uint8Array(buf), url: null };
    }
    const abs = resolve(process.cwd(), p);
    let buf: Buffer;
    try { buf = await readFile(abs); }
    catch (e) { throw usageError(`--${inputId}: cannot read "${p}" (${(e as Error).message}).`, 'INPUT_UNREADABLE'); }
    return { __file: true, name: basename(abs), mime: mimeForFile(abs), size: buf.length, bytes: new Uint8Array(buf), url: null };
  };
  for (const input of tool.manifest.inputs ?? []) {
    if (input.type !== 'file') continue;
    const ref = values[input.id];
    if (ref && fromLink(input.id)) {
      throw refused(`--${input.id}: the link sets this file input, and a link cannot choose files for the CLI to read, so nothing was rendered. Type --${input.id}=<path> after the link instead.`, 'LINK_LOCAL_PATH');
    }
    // A `multiple` file input collects an array of {path} refs (repeated --id=path).
    if (input.multiple) {
      const refs = Array.isArray(ref) ? ref : (ref ? [ref] : []);
      const loaded: Record<string, unknown>[] = [];
      for (const r of refs) {
        const p = r && typeof r === 'object' ? (r as { path?: string }).path : null;
        if (p) loaded.push(await loadFileRef(input.id, p));
      }
      if (loaded.length) values[input.id] = loaded as unknown as InputValue;
      else delete values[input.id];
      continue;
    }
    const p = ref && typeof ref === 'object' ? (ref as { path?: string }).path : null;
    if (!p) { delete values[input.id]; continue; }
    values[input.id] = await loadFileRef(input.id, p) as unknown as InputValue;
  }

  // `--document=<design.json|->` (plan 291 W5): a whole Design document, in any shape
  // `lolly check` reads (a rows array, {boxes}, {values: {boxes}}, a saved session), its
  // authoring keys lowered to stored rows here, before the values reach a runtime or a
  // URL. Inputs given as their own flags keep their values.
  const documentSize = requestedSize ?? (width !== null && height !== null ? {
    id: `${width}x${height}${unit ?? 'px'}`, width: unit === 'pc' ? width * 12 : width,
    height: unit === 'pc' ? height * 12 : height, unit: unit === 'pc' ? 'pt' as const : unit ?? 'px' as const,
    ...(dpi !== null ? { dpi } : {}),
  } : undefined);
  const stagedDocument = params.document !== undefined ? await applyDesignDocument(params.document, tool.manifest, values as Record<string, unknown>, params, params.file, documentSize, host) : undefined;
  const fixedDesign = tool.manifest.id === 'design' && !stagedDocument?.responsive;
  // A document with a timeline is left as it was: there a size is the output's size and the
  // composition is scaled to fit, which is what a draft movie at a smaller size asks for.
  const fixedArtboards = fixedDesign && !requestedSize && Array.isArray(values.boxes) && !designHasTimeline(values.boxes) && values.boxes.some(row => row && typeof row === 'object' && 'kind' in row && row.kind === 'frame');
  if (fixedArtboards) {
    try { values.boxes = resizeDesignArtboards(values.boxes, { width, height, unit, slide }) as InputValue; }
    catch (error) { throw usageError((error as Error).message, 'BAD_FLAG_VALUE'); }
    if (unit && unit !== 'pc') values.documentUnit = unit;
  }
  if (tool.manifest.id === 'design') {
    const sizeNote = designExportSizeNote({ ...(stagedDocument?.storedValues ?? values), documentUnit: values.documentUnit }, values.boxes, slide);
    if (sizeNote) note(sizeNote);
    for (const finding of designPaperSizeFindings(values.boxes, values.documentUnit)) note(finding.message);
  }

  // An `asset` input can also take the user's OWN local image (--logo=./brand.png), not
  // just a catalog id or a lolly.tools URL. When the ref's id resolves to a real file on
  // disk, load its bytes into a self-contained (baked) AssetRef here - the same in-memory
  // shape a web upload produces - so the runtime uses it directly instead of asking the
  // catalog for it. A catalog id (suse/logo/…) isn't a real file, so it falls through to
  // normal resolution; a tool URL stays 'remote' for compose.
  const { fileUrlIn } = await import('./block-files.ts');
  for (const input of tool.manifest.inputs ?? []) {
    if (input.type !== 'asset') continue;
    const rawRef = values[input.id];
    const ref = typeof rawRef === 'string' ? { id: rawRef } : rawRef;
    const fileUrl = fileUrlIn(ref);
    if (fileUrl && fromLink(input.id)) {
      throw refused(`--${input.id}: the link sets "${fileUrl}", a file on this computer. A link cannot choose files for the CLI to read, so nothing was rendered. Type --${input.id}=<path> after the link instead.`, 'LINK_LOCAL_PATH');
    }
    if (!ref || typeof ref !== 'object') continue;
    const r = ref as { id?: string; source?: string };
    if (!r.id || r.source === 'remote') continue;   // tool URLs render via compose, not disk
    let st: Awaited<ReturnType<typeof stat>> | undefined;
    try { st = await stat(resolve(process.cwd(), r.id)); } catch { continue; }  // not a local file → catalog
    if (!st.isFile()) continue;
    if (fromLink(input.id)) {
      throw refused(`--${input.id}: the link sets "${r.id}", a file on this computer. A link cannot choose files for the CLI to read, so nothing was rendered. Type --${input.id}=<path> after the link instead.`, 'LINK_LOCAL_PATH');
    }
    const abs = resolve(process.cwd(), r.id);
    // A rondocode song file (plan 301) becomes an audio asset holding its canonical
    // bytes. Only read here: host.audio renders it, its code in the vm class.
    if (isRondoFileName(abs)) {
      let song: ReturnType<typeof rondoFromFile>;
      try { song = rondoFromFile(new Uint8Array(await readFile(abs)), abs); }
      catch (e) {
        if (e instanceof RondoSourceError) throw usageError(`--${input.id}: ${basename(abs)} is not a song this version can read (${e.message})`, 'INPUT_UNREADABLE');
        throw e;
      }
      values[input.id] = {
        source: 'user', id: basename(abs), type: 'audio', format: RONDO_ASSET_FORMAT,
        url: `data:application/json;base64,${Buffer.from(rondoSourceBytes(song)).toString('base64')}`,
        meta: { baked: true, name: song.name, lang: song.lang },
      } as unknown as InputValue;
      continue;
    }
    let mime = mimeForFile(abs);
    let bytes: Uint8Array = await readFile(abs);
    let assetName = basename(abs);
    // A camera raw photo (DNG, CR2, CR3, NEF, ARW, RAF, ORF, RW2...) is developed on this computer
    // and handed to the tool as a PNG, with a note on whether the colour is exact or approximate.
    const developed = await (await import('./camera-raw.ts')).developRawPhoto(assetName, bytes);
    if (developed) ({ name: assetName, bytes, mime } = developed);
    const isVec = mime === 'image/svg+xml';
    values[input.id] = await (await import('@lolly-tools/node-shell/jxl-asset')).prepareJxlAsset({
      source: 'user',
      id: assetName,
      type: isVec ? 'vector' : 'raster',
      format: isVec ? 'svg' : (mime.split('/')[1] || 'png'),
      url: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
      meta: { baked: true, name: basename(abs) },
    }, bytes);
  }

  // Read a data-import file to text: an `.xlsx` is unzipped through the SAME engine
  // reader the web uses (honouring `--<input>-sheet=<name|index>`, defaulting to the
  // first sheet) and serialised to CSV; every other file is read as UTF-8. This is the
  // CLI half of the web data-source, so both convert a spreadsheet identically. Lists
  // the sheet names in the note when a multi-sheet book resolves to a non-default sheet.
  const readImportText = async (dataPath: string, inputId: string): Promise<string> => {
    const abs = resolve(process.cwd(), dataPath);
    if (!/\.xlsx$/i.test(dataPath)) return readFile(abs, 'utf8');
    const bytes = new Uint8Array(await readFile(abs));
    const sheetFlag = params[`${inputId}-sheet`];
    const sheet = sheetFlag == null ? undefined : (/^\d+$/.test(sheetFlag) ? Number(sheetFlag) : sheetFlag);
    const sheets = listXlsxSheets(bytes);
    if (sheets.length > 1 && sheet === undefined) {
      note(`ℹ ${dataPath} has ${sheets.length} sheets (${sheets.map(s => s.name).join(', ')}); reading the first. Pass --${inputId}-sheet=<name|index> to choose.`);
    }
    const formatCell = await xlsxFormatter();
    // Formulas the file saved no result for are worked out; the others keep what the author saw.
    const recalc = await xlsxRecalc();
    const { rows, sheetName } = readXlsx(bytes, { ...(sheet !== undefined ? { sheet } : {}), ...(formatCell ? { formatCell } : {}), ...(recalc ? { recalc, recalcWhen: 'missing' as const } : {}) });
    if (sheetName) note(`ℹ read sheet “${sheetName}” from ${dataPath}`);
    return rowsToCsv(rows);
  };

  // `--<blocksInput>-data=rows.csv|.xlsx` populates a `blocks` input from a spreadsheet
  // via the SAME engine importer the web offers - so a chart/table can be filled from a
  // file headlessly instead of hand-encoding tilde/JSON rows. Read from `params` (the
  // flag isn't a declared input, so parseUrlState ignores it).
  for (const input of tool.manifest.inputs ?? []) {
    if (input.type !== 'blocks') continue;
    const dataPath = params[`${input.id}-data`];
    if (!dataPath) continue;
    const text = await readImportText(dataPath, input.id);
    const fields = (input.fields ?? []) as Array<{ id: string; label?: string; type?: string }>;
    const { rows, truncated } = parseDataRows(text, { fields });
    values[input.id] = rows as (typeof values)[string];
    note(`✓ Imported ${rows.length} row${rows.length === 1 ? '' : 's'} into --${input.id} from ${dataPath}${truncated ? ' (row cap reached)' : ''}`);
  }

  // `--<tableInput>-data=table.csv|.xlsx` fills a `table` input from a CSV/TSV/Markdown
  // or .xlsx file (first row = headings) - the headless twin of the sidebar's spreadsheet
  // paste. The inline form (--data=<compact-or-JSON string>) already works via
  // parseUrlState; this flag is for real files. Read from `params` (not a
  // declared input, so parseUrlState ignores it).
  for (const input of tool.manifest.inputs ?? []) {
    if (input.type !== 'table') continue;
    const dataPath = params[`${input.id}-data`];
    if (!dataPath) continue;
    const text = await readImportText(dataPath, input.id);
    const parsed = parseTableText(text);
    if (!parsed) throw new Error(`--${input.id}-data: ${dataPath} does not parse as a CSV/TSV/Markdown table`);
    values[input.id] = parsed as (typeof values)[string];
    note(`✓ Imported ${parsed.rows.length} row${parsed.rows.length === 1 ? '' : 's'} × ${parsed.columns.length} columns into --${input.id} from ${dataPath}`);
  }

  // `--<textInput>-data=data.csv|.xlsx` fills a `text`/`longtext` input with a file's
  // content - the headless twin of the web's "Add data" affordance (an .xlsx becomes
  // CSV in the field, first sheet or --<input>-sheet). Reach for it when a chart/table
  // tool takes its data as pasted text rather than as structured blocks/table.
  for (const input of tool.manifest.inputs ?? []) {
    if (input.type !== 'text' && input.type !== 'longtext') continue;
    const dataPath = params[`${input.id}-data`];
    if (!dataPath) continue;
    const text = await readImportText(dataPath, input.id);
    values[input.id] = text as (typeof values)[string];
    note(`✓ Filled --${input.id} from ${dataPath} (${text.length} chars)`);
  }

  const validationValues: Record<string, unknown> = { ...values };
  const queryParams = new URLSearchParams(query);
  const carried = new Map<string, boolean>();
  const rawValues = new Map<string, string>();
  for (const [key, raw] of queryParams) {
    const input = tool.manifest.inputs.find(item => item.id === key || item.urlKey === key);
    if (!input || RESERVED.has(key)) continue;
    carried.set(input.id, !(usp.has(key) && !linkParams?.has(key)));
    rawValues.set(input.id, raw);
  }
  for (const input of tool.manifest.inputs) {
    const explicit = `input.${input.id}`;
    if (params[explicit] !== undefined) {
      carried.set(input.id, !!linkParams?.has(explicit));
      rawValues.set(input.id, params[explicit]);
    }
    if (params[`${input.id}-data`] || (input.id === 'boxes' && params.document !== undefined)) {
      carried.set(input.id, false);
      rawValues.delete(input.id);
    }
  }
  const findingFromLink = (id: string): boolean => carried.get(id) ?? (fromLink(id) || !Object.hasOwn(values, id));
  for (const input of tool.manifest.inputs) {
    if (findingFromLink(input.id)) continue;
    const raw = rawValues.get(input.id) ?? null;
    if (raw !== null && input.type === 'boolean' && !['true', 'false', '1', '0'].includes(raw)) validationValues[input.id] = raw;
    if (raw !== null && ['blocks', 'table'].includes(input.type) && (raw.startsWith('[') || raw.startsWith('{'))) {
      try { validationValues[input.id] = JSON.parse(raw); } catch { validationValues[input.id] = raw; }
    }
  }
  checkRunInputs({ ...tool.manifest, inputs: [...tool.manifest.inputs, ...syntheticInputs(tool.manifest)] }, validationValues, findingFromLink);
  const onDroppedAssets = (assets: readonly import('@lolly-tools/node-shell/render-integrity').DroppedAssetLike[]): void => reportMissingAssets(assets, findingFromLink);

  // Local pictures into blocks rows (block-files.ts): a path written into a row's
  // asset field is read from disk, then files given as arguments, `--<id>-file` or
  // a `--<id>-files` list each become one row of a dropToAdd input, as a drop does.
  {
    const { appendBrandPageLogos, appendDroppedFiles, appendMemberLogos, bakeLocalBlockAssets } = await import('./block-files.ts');
    const dataDirs: Record<string, string> = {};
    for (const input of tool.manifest.inputs ?? []) {
      const dataPath = params[`${input.id}-data`];
      if (input.type === 'blocks' && dataPath) dataDirs[input.id] = dirname(resolve(process.cwd(), dataPath));
      else if (input.id === 'boxes' && params.document && params.document !== '-') dataDirs[input.id] = dirname(resolve(process.cwd(), params.document));
    }
    await bakeLocalBlockAssets(tool.manifest, values as Record<string, unknown>, { dataDirs, fromLink });
    const missingFiles: import('@lolly-tools/node-shell/render-integrity').DroppedAssetLike[] = [];
    const addedFiles = await appendDroppedFiles({ manifest: tool.manifest, params, repeated, positionals: files, values: values as Record<string, unknown>, readStdin, onMissing: asset => { missingFiles.push(asset); } });
    reportMissingAssets(missingFiles, () => false);
    for (const { inputId, added } of addedFiles) {
      note(`✓ Added ${added} picture${added === 1 ? '' : 's'} to --${inputId}`);
    }
    const wantsMemberLogos = Object.keys(params).some(k => k.endsWith('-from') && params[k] === 'members')
      || Object.entries(repeated).some(([k, list]) => k.endsWith('-from') && list.includes('members'));
    if (wantsMemberLogos) {
      const { briefSource } = await import('./system.ts');
      const system = await briefSource({});
      for (const report of await appendMemberLogos({
        manifest: tool.manifest,
        params,
        repeated,
        values: values as Record<string, unknown>,
        tokenDoc: system.doc,
      })) {
        note(`✓ Added ${report.added} member logo${report.added === 1 ? '' : 's'} (${report.members.map(m => m.id).join(', ')}) for a ${report.surface} surface to --${report.inputId}`);
      }
    }
    for (const row of await appendBrandPageLogos({ manifest: tool.manifest, params, repeated, values: values as Record<string, unknown>, linkParams: linkKeys })) {
      note(`✓ Added ${row.logo} from ${row.name}'s brand page (${row.source}), revision ${row.revision.slice(0, 12)}, for a ${row.surface} surface, to --${row.inputId}`);
      // The publisher's own words, reported as they wrote them. Lolly does not read them as permission.
      const { statement, contact, url } = row.usage ?? {};
      note(statement ? `  ${row.name} says about use: ${statement}` : `  ${row.name}'s page states no usage terms.`);
      if (contact) note(`  Contact: ${contact}`);
      if (url) note(`  More: ${url}`);
    }
  }

  // --share/--link: print a shareable lolly.tools link for the current inputs instead of
  // rendering (the CLI half of the web Share dialog + the TUI's `u`). Handled BEFORE the
  // transform/format paths so it works for any tool; a teammate reopens the exact config
  // without hand-reconstructing a URL. (A `file`-typed input has no shareable form, so it
  // is simply absent from the link - same as the web.)
  // `--no-madewith` and `--_madewith=0` leave the design-system record out of the
  // export's metadata and credential (plans/319), as unticking the web export
  // panel's "Design system" card does.
  const madeWithOff = isOn(params['no-madewith']) || parsedUrl.madeWith === false;
  if (share) {
    const runtime = await createRuntime(tool, host, values, { ...hookExecutorOpts(), tokenSelection: parsedUrl.tokenSelection, communication: parsedUrl.communication, member: parsedUrl.member });
    settleThemeChoices(host, runtime, parsedUrl.tokenSelection, tool.manifest.name);
    const includePersonal = isOn(params['include-personal']);
    const omitted = includePersonal ? [] : personalShareFields(runtime.getModel());
    if (omitted.length) note(`Share link omits personal fields: ${omitted.map(field => field.id).join(', ')}. Review them before using --include-personal.`);
    const serialize = includePersonal ? serializeUrlState : shareUrlState;
    const q = serialize(runtime.getModel(), { format: format ?? paramFormat, width, height, unit, dpi, bleed, marks: new URLSearchParams(rawQuery).get('marks'), profile: pressProfileParam, c2pa: c2pa?.on, c2paDays: c2pa?.days, imprint: imprint ?? undefined, durable: durable ?? undefined, cuts, sampleTimes, motionBlur, sequenceRange, ...video, vq: video.quality, tokenSelection: runtime.tokenSelection, communication: runtime.communication, member: runtime.member, ...(madeWithOff ? { madeWith: false } : {}), ...(spotsAsProcess ? { spots: 'process' as const } : {}), ...(artworkFinish ? { finish: artworkFinish } : {}) });
    const sharedParams = new URLSearchParams(q);
    if (filename) sharedParams.set('filename', filename);
    const sharedQuery = sharedParams.toString();
    await writeOut(`https://lolly.tools/#/tool/${tool.manifest.id}${sharedQuery ? '?' + sharedQuery : ''}\n`);
    return;
  }

  // A rondocode song in an audio or file input renders before the tool mounts
  // (plan 301), so a hook that analyses it reads the finished render instead of
  // racing its own time budget. Its code runs in the vm class either way.
  await prerenderSongInputs(tool.manifest.inputs ?? [], values as Record<string, unknown>, host);

  // Transform-path tools (on-device utilities) produce their output via the
  // exportFile hook (bytes in → bytes out), not by rendering a DOM node. They
  // don't use a render format at all - short-circuit before the format checks.
  if (isFileTransform(tool.manifest)) {
    if (productionPath) throw new Error('Production verification is unavailable for file-transform exports.');
    // `--export-report` is refused here for the same reason as `--export` below: the report
    // compares a render with the format, size and settings it was asked for, and nothing
    // here was asked for. This branch returns before the report block, so accepting the
    // flag would write no report and say nothing.
    if (exportReportPath) {
      throw usageError(
        `"${toolId}" is an on-device transform (file in → file out), so --export-report has nothing to compare: ` +
        'the report sets a render beside the format, size and settings it was asked for, and a transform\'s output ' +
        'follows the file you gave it. Drop the flag. No file was written.',
        'UNSUPPORTED_FLAG',
      );
    }
    // `--export=` on a transform is REFUSED, not ignored. A transform's output container
    // follows its INPUT file (and whatever the tool's own inputs say); the reserved
    // `format` param never reaches the hook. Accepting it printed
    // `✓ … → clean.png` for a file that held JPEG bytes and exited 0 - a mislabelled
    // file is worse than an error, and this is the last release in which the flag can
    // change meaning.
    const askedTransformFormat = (
      format ??
      paramFormat ??
      (outputPath && /\.docx$/i.test(outputPath) ? 'docx' : undefined)
    )?.toLowerCase();
    const canWriteDocx =
      askedTransformFormat === 'docx' &&
      (tool.manifest.id === 'write' || tool.manifest.id === 'text-helper');
    if ((format ?? paramFormat) && !canWriteDocx) {
      const asked = format ?? paramFormat;
      const spelled = format ? `--export=${asked}` : `--format=${asked}`;
      // If the tool declares its OWN `format` input (convert-image does), the reserved
      // param shadowed it and the fix is the explicit namespace, not "drop the flag".
      const ownFormat = (tool.manifest.inputs ?? []).some(i => i.id === 'format');
      throw usageError(
        `"${toolId}" is an on-device transform (file in → file out), so ${spelled} has nothing to act on: ` +
        'the output container follows the file you gave it, and the reserved export format never reaches the tool. ' +
        (ownFormat
          ? `"${toolId}" has its own \`format\` input - write it as --input.format=${asked}.`
          : 'Drop the flag, or use one of the tool\'s own inputs if it offers a conversion.'),
        'UNSUPPORTED_FLAG',
      );
    }
    const runtime = await createRuntime(tool, host, values, { ...hookExecutorOpts(), tokenSelection: parsedUrl.tokenSelection, communication: parsedUrl.communication, member: parsedUrl.member });
    settleThemeChoices(host, runtime, parsedUrl.tokenSelection, tool.manifest.name);
    const fileIn = (tool.manifest.inputs ?? []).find(i => i.type === 'file');
    const reportedNotices = new Set<string>();
    reportInputNotices(runtime, reportedNotices);
    let tier = 'node';
    let bytes: Uint8Array;
    let suggestedName: string | undefined;
    let usedTransformBrowser = false;
    if (canWriteDocx) {
      const { markdownToRichDocx } = await import('@lolly-tools/node-shell/doc-blocks');
      const model = runtime.getModel();
      const bodyText = String(model.find((m) => m.id === 'body')?.value ?? '');
      let sourceTitle: string | undefined;
      try {
        const rawSrc = JSON.parse(String(model.find((m) => m.id === 'source')?.value ?? '{}')) as { name?: unknown };
        if (typeof rawSrc?.name === 'string' && rawSrc.name.trim()) {
          sourceTitle = rawSrc.name.replace(/\.[^.]+$/, '').trim() || undefined;
        }
      } catch { /* ignore invalid JSON */ }
      bytes = markdownToRichDocx(bodyText, { ...(sourceTitle ? { title: sourceTitle } : {}) });
      suggestedName = `${sourceTitle || tool.manifest.id}.docx`;
    } else try {
      const res = await runtime.exportFile(password ? { password } : {});
      if (Array.isArray(res)) {
        // Batch (a `multiple` file input): the shell streams ONE artifact, so fold
        // every transformed file into a zip (STORED for already-compressed media).
        // A one-item batch still delivers that single file directly.
        if (res.length === 1) {
          bytes = res[0]!.bytes as Uint8Array;
          suggestedName = res[0]!.filename;
        } else {
          const used = new Map<string, number>();
          const entries = res.map((r, i) => {
            let name = r.filename || `file-${i + 1}`;
            const n = used.get(name) ?? 0; used.set(name, n + 1);
            if (n) { const dot = name.lastIndexOf('.'); name = dot > 0 ? `${name.slice(0, dot)}-${n + 1}${name.slice(dot)}` : `${name}-${n + 1}`; }
            return { name, bytes: r.bytes instanceof Uint8Array ? r.bytes : new Uint8Array(r.bytes as ArrayBuffer) };
          });
          bytes = storeZip(entries);
          suggestedName = `${tool.manifest.id}-files.zip`;
        }
      } else {
        bytes = res.bytes as Uint8Array;
        suggestedName = res.filename;
      }
    } catch (e) {
      const msg = (e as Error).message;
      const ref = fileIn ? (values[fileIn.id] as { name?: string; mime?: string; bytes?: Uint8Array } | undefined) : undefined;
      if (!browserTier || !needsBrowserTier(e) || !fileIn || !ref?.bytes) throw e;
      // The utility rebuilds real pixels (canvas / PDF page render), which the Node
      // host cannot do. Re-run the SAME hook in the scoped browser driving the built
      // web shell - the tool's export gate runs there, on these bytes. When no browser
      // or no built shell is present, transformViaWebShell names exactly what's missing.
      note(`Note: ${msg} Running it in the browser tier instead.`);
      const { transformViaWebShell } = await import('@lolly-tools/node-shell/webshell-render');
      const out = await transformViaWebShell({
        toolId: tool.manifest.id,
        fileInputId: fileIn.id,
        file: { name: ref.name || 'input', mime: ref.mime || 'application/octet-stream', bytes: ref.bytes },
        query: serializeUrlState(runtime.getModel(), { tokenSelection: runtime.tokenSelection, communication: runtime.communication, member: runtime.member }),
      });
      bytes = out.bytes;
      suggestedName = out.filename;
      tier = 'browser';
      usedTransformBrowser = true;
    }
    reportInputNotices(runtime, reportedNotices);
    // Copy the VIEW (not `.buffer`): the browser tier hands back a Uint8Array whose
    // backing buffer may be larger than the file, and `.buffer` would write the slack.
    let buf = Buffer.from(bytes);
    // A utility decides for itself what it does with a password, and most do nothing, so
    // the bytes answer. `compress-pdf --password=x` used to exit 0 with an unlocked PDF.
    if (password) {
      await assertExportLocked(bytes, tool.manifest.id, password).catch(() => {
        throw refused(`"${tool.manifest.id}" did not lock this file, so nothing was written. Leave --password out, or use the utility's own lock option if it has one.`, 'PASSWORD_NOT_APPLIED');
      });
    }
    // WITHOUT --output, a transform streams to stdout like every other path in this
    // shell (contract section 11: the CLI guide, now docs/cli-files.md, always said
    // so; the code instead wrote `<name>-clean.svg` into the working directory and
    // printed nothing, so a pipeline that piped it got an empty stream and a surprise
    // file). `--filename=<name>` is how you ask for a named file without naming a
    // path; the hook's own suggestion is used for it only when you do.
    const dest = outputPath || (filenameFlag ? resolve(process.cwd(), filenameFlag) : null);
    // export.file's ONE legal container change: fonts. When a transform's output is an
    // sfnt/WOFF and the requested name asks for a DIFFERENT font container, convert it
    // (TTF/OTF <-> WOFF via the engine's lossless codecs) so the bytes match the name.
    // This is the font-convert tool's headless path; the glyph outlines are untouched.
    if (dest) {
      const de = extname(dest).slice(1).toLowerCase();
      if (de === 'ttf' || de === 'otf' || de === 'woff') {
        if (sfntKind(bytes)) {
          const { convertFontContainer } = await import('@lolly/engine');
          bytes = convertFontContainer(bytes, de); buf = Buffer.from(bytes);
        }
      }
    }
    if (dest) {
      // The name you chose vs the bytes you got. A transform cannot change the container
      // to match the name, so this is a WARNING, not a refusal - but it must be said:
      // `strip-data --source=photo.jpg --output=clean.png` writes JPEG bytes, and
      // silence there is how a mislabelled file gets emailed on.
      const destExt = extname(dest).slice(1).toLowerCase();
      const actual = destExt ? sniffFormat(buf) : null;
      if (actual && !formatAllows(destExt, actual)) {
        warn('OUTPUT_EXTENSION_MISMATCH',
          `--output=${dest} is named ".${destExt}" but a transform cannot change the container: these bytes are ${actual}. The file is written as ${actual} under the name you gave.`);
      }
      await writeFile(dest, buf);
      // One-line result summary (input→output delta + the tool's a11y summary) so the
      // headless path reports what a transform did, not just a byte count. Matches the
      // TUI's utility result panel.
      // A file input that takes a list has a before size when the list holds one file.
      const given = fileIn ? values[fileIn.id] : undefined;
      const inBytes = ((Array.isArray(given) ? (given.length === 1 ? given[0] : undefined) : given) as { size?: number } | undefined)?.size;
      const label = runtime.getHydratedString(tool.manifest.a11yLabel).trim();
      const delta = typeof inBytes === 'number' ? `${inBytes.toLocaleString()} → ${buf.length.toLocaleString()} bytes` : `${buf.length.toLocaleString()} bytes`;
      note(`✓ ${label ? label + ' - ' : ''}${delta} → ${dest}`);
    } else {
      if (suggestedName) note(`Note: streaming to stdout. The tool suggested the name "${suggestedName}" - pass --output=<path> or --filename=<name> to write a file.`);
      await writeOut(buf);
    }
    // --verify: one line per file. The tool's exportFile is what runs the checks and
    // it throws on a failed one (nothing is written, exit 1), so reaching here means
    // no check failed. Stated exactly that way - this does not re-run anything.
    if (verify) {
      const srcName = fileIn ? (values[fileIn.id] as { name?: string } | undefined)?.name ?? '(input)' : '(no file input)';
      note(`✓ verified: ${tool.manifest.id} exported ${srcName} with no failed check (tier: ${tier})`);
    }
    if (usedTransformBrowser) {
      const [{ closeBrowser }, { closeWebShell }] = await Promise.all([
        import('@lolly-tools/node-shell/browsers'), import('@lolly-tools/node-shell/webshell-render'),
      ]);
      await Promise.all([closeBrowser(), closeWebShell()]);
    }
    return;
  }

  // The runtime resolves asset refs (catalog ids → AssetRefs with a `format`), which
  // the matchExportFormat default below reads - so it's created before format resolution.
  if (requestedSize && !stagedDocument?.responsive) {
    const { sizeFrame } = await import('./size-sets.ts');
    slide = sizeFrame(tool.manifest, values as Record<string, unknown>, requestedSize, format ?? paramFormat ?? formatFromOutput(outputPath ?? '', tool.manifest.render.formats) ?? tool.manifest.render.formats[0]!, slide);
  }
  // Fixed artboards own their size. Other tools receive the requested canvas in CSS pixels.
  const runtime = await createRuntime(tool, host, values, {
    ...hookExecutorOpts(), tokenSelection: parsedUrl.tokenSelection, communication: parsedUrl.communication, member: parsedUrl.member, canvasSize: fixedArtboards ? null : canvasSizeOf(width, height, unit ?? 'px'),
  });
  const reportedNotices = new Set<string>();
  reportInputNotices(runtime, reportedNotices);
  // A `--_themes` choice the tool's `tokenAxes` ignores is said, never dropped silently,
  // and from here on the bridge reads in the option the tool renders in.
  settleThemeChoices(host, runtime, parsedUrl.tokenSelection, tool.manifest.name);
  let productionInputs: Record<string, string> | undefined;
  let browserProductionInputs: Record<string, string> | undefined;
  const productionContract = productionPath ? await (await import('@lolly-tools/node-shell/production')).productionContractFile(productionPath) : undefined;
  if (productionContract?.requirements.some(requirement => requirement.kind === 'input')) {
    const { productionInputFacts } = await import('@lolly/engine');
    const render = host.export.render.bind(host.export);
    host.export.render = async (...args) => {
      const inputs = productionInputFacts(runtime.getModel(), productionContract);
      const result = await render(...args); productionInputs = await inputs; return result;
    };
  }
  // `--emoji` / `--emojifx`: the set this render draws its emoji from and the brand
  // treatment applied to that artwork. Set before anything hydrates, so the first
  // pass over the canvas already has the packs it needs.
  await applyEmojiParams(runtime, host, { emoji: emojiParam, emojiFx: emojiFxParam, emojiStyle: emojiStyleParam });
  // `--licence=` declares the export's own licence; an unknown id is dropped by the runtime.
  if (licenceParam) runtime.setOutputLicence(licenceParam);
  if (madeWithOff) runtime.setMadeWith(false);
  // `--rights=private`: this render is not being delivered to anyone, so the
  // conditions that apply on sharing do not apply to it. Parsed here, beside the
  // other render params, and never anything but an explicit statement of the use.
  const rights = rightsMode(params.rights);

  // Format resolution mirrors URL mode: an explicit flag wins (--export= arrives
  // as `format`, --format= as `paramFormat`); otherwise infer it from the
  // --output extension; otherwise a manifest-flagged matchExportFormat input
  // defaults to its uploaded file's own format (a dropped JPEG → jpg - same
  // rule as the web shell); otherwise the tool's first declared format.
  const explicitFormat = format ?? paramFormat ?? null;
  const fromOutputExt = outputPath ? formatFromOutput(outputPath, tool.manifest.render.formats) : null;
  // An --output EXTENSION that names no format this tool declares is a REFUSAL, not a
  // shrug. It used to fall through to the tool's first declared format, so
  // `lolly meeting-planner --output=times.csv` wrote 113 KB of PNG into a file called
  // .csv and exited 0 - the exact silent-substitution class `--export=csv` already
  // refuses with exit 2. Two spellings of one request must not disagree.
  //
  // Only when NO explicit format was given: `--export=svg --output=notes.txt` is a
  // deliberate "this format, that filename" and stays legal, because the caller said
  // which format they meant.
  if (!explicitFormat && outputPath && !fromOutputExt) {
    const ext = extname(outputPath).slice(1).toLowerCase();
    if (ext) {
      throw usageError(
        `--output=${outputPath} asks for ".${ext}", which "${toolId}" does not produce. ` +
        `Supported: ${tool.manifest.render.formats.join(', ')}. ` +
        `Name one with --export=<format> if you meant to write it under that filename anyway.`,
        'UNDECLARED_FORMAT',
      );
    }
  }
  const targetFormat = resolveJpegSynonym(
    explicitFormat ??
    fromOutputExt ??
    matchedExportFormat(tool.manifest, runtime.getModel() as Array<{ id: string; value: unknown }>) ??
    tool.manifest.render.formats[0]!,
    tool.manifest.render.formats,
  );
  // Only the Print PDF can carry a named plate, so a finish asked of another format is said, not dropped in silence.
  if (artworkFinish && targetFormat !== 'pdf-cmyk') warn('FINISH_NOT_WRITTEN', `--finish adds a plate to a Print PDF (--export=pdf-cmyk). ${targetFormat} has no plates, so no finish was written.`);

  // The PRO float formats (exr / .hdr) are admitted for ANY tool, declared or not.
  // plans/61-deeprichpixels.md section 10 rules out per-tool depth declarations - depth is an
  // export concern, tools stay declarative - so a tool.json listing "exr" would be
  // exactly the mistake the plan names (and would drag the schema enum plus every
  // per-brand generated catalog index along with it). The honest gate is at render
  // time instead: a tool with no vector root, or a request with no float source,
  // refuses with a message that says which. See DEEP_FORMATS in node-shell/raster.ts.
  if (!tool.manifest.render.formats.includes(targetFormat) && !DEEP_FORMATS.includes(targetFormat as never)) {
    throw usageError(
      `Tool "${toolId}" does not support format "${targetFormat}". ` +
      `Supported: ${tool.manifest.render.formats.join(', ')}` +
      ` (plus the pro float formats ${DEEP_FORMATS.join(', ')}, which need hdr=1)`,
      'UNDECLARED_FORMAT',
    );
  }

  let sampled: boolean;
  try { assertMotionRequest(targetFormat, { motionBlur, sequenceRange, sampleTimes }); sampled = assertSampleRequest(targetFormat, cuts, sampleTimes); }
  catch (error) { throw usageError((error as Error).message, 'SAMPLES_INVALID'); }
  if ((sampled || motionBlur || sequenceRange) && !browserTier) {
    throw unavailableHere('Timeline samples need a timed composition and the browser render tier.', 'SAMPLES_UNAVAILABLE');
  }

  // ── provenance: DEFAULT ON, exactly as the web shell does (contract section 12 O2) ──
  //
  // Decided by Andy on 2026-08-01, overruling this record's own recommendation: a file
  // made from the terminal carries the same marks as the same file made in the app.
  // Both defaults are read off the tool's MANIFEST through the engine's one policy
  // module (c2paDefaultOn / imprintDefaultOn), which is also what the web shell's
  // export sheet reads - so `render.c2pa:false` and `privacy:'on-device'` opt a tool
  // out on every surface at once, and the two surfaces cannot drift.
  //
  // THE COST, STATED RATHER THAN DISCOVERED: both marks embed a fresh timestamp, so
  // two identical invocations no longer produce identical bytes. `--no-provenance` is
  // the one word that buys determinism back (and `--c2pa=off` / `--imprint=0` are the
  // per-mark spellings); `smoke` and `batch` apply it themselves, being machine paths
  // where reproducibility is the point. docs/cli-automation.md says all of this beside the
  // byte-reproducibility table.
  const bareRender = isOn(params['no-provenance']);
  if (bareRender && (c2pa?.on || imprint === true || durable)) {
    throw usageError(
      '--no-provenance turns every provenance mark off, but this run also asks for one explicitly. ' +
      'Drop --no-provenance, or drop the --c2pa/--imprint/--durable that contradicts it.',
      'CONFLICTING_FLAGS',
    );
  }
  // An explicit setting always wins over the manifest default; `null` from parseUrlState
  // is what "nobody said" means.
  const wantC2pa = bareRender ? false : c2pa ? c2pa.on : c2paDefaultOn(tool.manifest);
  // The caller's own opt-out, as opposed to a tool that does not stamp by default. Only this
  // takes an inlined picture's credential out of the file: a render with no setting keeps its bytes.
  const optedOutC2pa = bareRender || c2pa?.on === false;
  // Whether the CALLER asked for Content Credentials, as opposed to inheriting them.
  // Every "could not stamp" message below is gated on this: a warning is a promise the
  // run did not keep, and under --strict it is an exit code, so a default nobody chose
  // must never produce one (`--export=dxf` would otherwise fail every strict pipeline
  // with "format has no C2PA container").
  const askedC2pa = c2pa?.on === true;
  // The Imprint only exists for formats whose bytes can carry it; on the rest the
  // setting is simply not applicable, which is not the same as being refused.
  const wantImprint = (bareRender ? false : imprint ?? imprintDefaultOn(tool.manifest))
    && isImprintFormat(targetFormat);
  if (imprint === true && !isImprintFormat(targetFormat)) {
    warn('IMPRINT_UNAVAILABLE',
      `--imprint has no effect on "${targetFormat}": the Lolly Imprint lives in pixels, and this format carries none. ` +
      `It applies to ${IMPRINT_FORMATS.join(', ')}.`);
  }
  const wantDurable = bareRender ? false : durable;

  // ── the enrolled signing identity ────────────────────────────────────────────
  //
  // Without one, every CLI export is signed by a fresh anonymous self-signed
  // certificate and reads `signingCredential.untrusted` however the verifier is
  // pinned - which made contract section 12 O1 (the terminal pins the Lolly CA root) a
  // decision with nothing to apply it to. `--sign-key`/`--sign-cert` (or the
  // $LOLLY_SIGN_* environment) supply a real key + x5chain instead.
  //
  // ADDITIVE BY CONSTRUCTION: with nothing configured resolveSigningIdentity
  // returns null and the ephemeral path below is byte-for-byte what it was.
  //
  // Everything that can be misconfigured is caught HERE, before a pixel is
  // rendered: a key that does not match its certificate would otherwise produce a
  // perfectly well-formed file that no verifier can validate, discovered by the
  // recipient rather than by the person who signed it.
  const askedIdentity = Boolean(params['sign-key'] || params['sign-cert']);
  if (bareRender && askedIdentity) {
    throw usageError(
      '--no-provenance turns every provenance mark off, but --sign-key/--sign-cert asks for a signed credential. ' +
      'Drop one of them.',
      'CONFLICTING_FLAGS',
    );
  }
  let identity: SigningIdentity | null = null;
  if (!bareRender) {
    const { resolveSigningIdentity, SigningIdentityError, describeIdentity } = await import('@lolly-tools/node-shell/signing-identity');
    try {
      identity = await resolveSigningIdentity({
        keyPath: params['sign-key'],
        certPath: params['sign-cert'],
        promptPassword: async () => {
          const { promptPassphrase } = await import('./prompt.ts');
          return promptPassphrase('Passphrase for the signing key');
        },
      });
    } catch (e) {
      if (!(e instanceof SigningIdentityError)) throw e;
      // A wrong/missing passphrase is exit 6 (AUTH) so a pipeline can tell "give me
      // the secret" from "you configured this wrong" (exit 2). Everything else is a
      // setup error, which is what USAGE means.
      throw e.code.startsWith('SIGN_KEY_PASSWORD')
        ? authError(e.message, e.code)
        : usageError(e.message, e.code);
    }
    if (identity) {
      note(describeIdentity(identity));
      for (const w of identity.warnings) warn('SIGN_CHAIN_INCOMPLETE', `Signing identity: ${w}`, 'gate');
      if (!wantC2pa) {
        warn('SIGN_IDENTITY_UNUSED',
          'A signing identity is configured, but Content Credentials are off for this run ' +
          `(${c2pa && !c2pa.on ? '--c2pa=off' : `"${tool.manifest.id}" declares render.c2pa:false or privacy:'on-device'`}), so nothing was signed with it.`);
      }
    }
  }

  let finalFormat = sampled ? sampleOutputFormat(targetFormat, cuts, sampleTimes) : targetFormat;         // the format actually written (may fall back to html)
  // What was asked for, kept before any fallback reassigns finalFormat, so the export report compares the file with the request.
  const requestedFormat = finalFormat;
  let buf: Buffer;
  let usedBrowser = false;                // a pooled browser was launched → tear it down before exit
  let webShellExport = false;             // the Tier-B web shell produced the bytes → it owns c2pa
  let replacesBrowserCredential = false;  // the web shell stamped, and this shell's identity or intent credential takes its place
  // The Node tier asked for an Imprint and the frame was below the watermark's
  // detection floor. Reported, never silently dropped - but as a note, not a warning,
  // unless the caller explicitly asked for the mark (see the provenance block above).
  let imprintFloorSkip = false;
  // A Design page drawn here from the drawing operations: its route and every credentialed picture the document places, on any page, as the web shell lists them (plan 326).
  const opsIngredients: IngredientCredential[] = [];
  const routed: { record?: DesignExportRouteRecord | import('@lolly-tools/node-shell/export-route').NodeRouteRecord } = {};

  if (isCaptureTool(tool.manifest)) {
    // Capture tools (url-shot): drive the scoped Chromium straight at the target URL - 
    // jsdom can't rasterise a live page. The SAME capture path the TUI uses; a clear,
    // actionable BrowserError surfaces if no browser is installed (`lolly install-browser`).
    const params = captureParamsFrom(runtime.getModel() as Array<{ id: string; value: unknown }>);
    const cdims = pxDims(
      { width: width ?? undefined, height: height ?? undefined, unit: unit ?? undefined, dpi: dpi ?? undefined },
      tool.manifest as { render?: { width?: number; height?: number } },
    );
    const cap = await captureUrl(params, targetFormat, cdims);
    // NOTE, and a knowing gap: a capture is a screenshot of somebody else's page, so
    // this branch does not embed the Lolly Imprint even when it is on by default. The
    // credential still rides (it records that Lolly captured these pixels, which is
    // true); the pixel watermark would assert Lolly rendered the artwork, which is not.
    buf = Buffer.from(cap.bytes);
    usedBrowser = true;                   // captureUrl launched the pooled Chromium
  } else {
    // Set up the rendering DOM. Brand vars go on first: the catalog's semantic
    // colour slots (--brand-primary, --brand-surface, …) land on the canvas root
    // BEFORE hydration, so a template's var(--brand-primary, fallback) reads the
    // same brand via web, URL mode, and CLI (plans/archive/brand-token-contract.md section 7).
    const canvas = dom.window.document.getElementById('canvas')!;
    await applyBrandVars(canvas, host);
    canvas.innerHTML = runtime.getHydrated();
    if (sampled && !canvas.querySelector('[data-sequence]')) {
      throw unavailableHere('Timeline samples need a timed composition.', 'SAMPLES_UNAVAILABLE');
    }
    if (!sampled && ['png', 'jpg', 'jpeg', 'webp', 'svg', 'pdf'].includes(targetFormat) && canvas.querySelector('[data-sequence]')) {
      warn('STILL_AT_START', 'This document moves. This still is its first frame. Use --sampletimes=0,1,2 to write stills at chosen times in seconds.');
    }
    // Draw every emoji from the chosen set BEFORE the slide filter picks a page:
    // the filter exports one node out of the canvas, and runtime.export would then
    // only walk that page, leaving the rest of the document undrawn for anything
    // else that reads the canvas (the SVG serialiser's font scan, a later tier).
    await runtime.applyEmojiToDom(canvas);

    // Pass through requested output dimensions. A physical unit (mm/cm/in/pt)
    // qualifies the value so the engine converts it for the format; px is the
    // default. (e.g. --width=210 --height=297 --unit=mm --export=svg → A4.)
    const u = unit || 'px';
    const qual = (v: number | null | undefined): string | number | undefined => (typeof v === 'number' && v > 0 ? (u !== 'px' ? `${v}${u}` : v) : undefined);
    const exportOpts: CliExportOpts = {
      width: qual(width),
      height: qual(height),
      onTextReport: receiveTextReport,
      ...(draftMark === false ? { watermark: false } : {}),
    };
    // The browser-free raster formats (BMP, JPEG XL, EXR, HDR) read the drawing's layout with the tool's stylesheet.
    if (['bmp', 'jxl', 'jxl-lossless', 'exr', 'hdr'].includes(targetFormat.toLowerCase())) {
      Object.assign(exportOpts, {
        toolStyles: tool.styles ?? null, resvgTool, resvgPaged: !!tool.manifest.render?.paged,
        allowBrowserFree: isOn(params['allow-browser-free']),
        // A picture drawn here only because the user accepted that it may differ: said, and recorded.
        onBrowserFreeAccepted: (accepted: ResvgRefusal[]) => {
          warn('BROWSER_FREE_ACCEPTED', acceptedWarning(targetFormat.toUpperCase(), accepted), 'gate');
          routed.record = acceptedRoute(toolResvgRoute());
        },
      });
    }
    if (targetFormat === 'pdf' && tool.manifest.id === 'design') {
      // The finishing pass needs the same resolved controls the browser receives.
      exportOpts.c2pa = wantC2pa;
      exportOpts.bleed = bleed ?? undefined;
      const marks = parsedUrl.marks;
      if (marks) Object.assign(exportOpts, {
        cropMarks: marks.crop, registrationMarks: marks.registration, bleedMarks: marks.bleed,
        colorBars: marks.colorBars, provenance: marks.provenance,
      });

    }
    if (targetFormat === 'lottie' && video.fps != null) exportOpts.fps = video.fps;
    // EPS (CMYK) separates through the press condition's profile (the bundled FOGRA39
    // one by default), so the condition a print link names reaches the Node tier too.
    if (targetFormat === 'eps-cmyk' && pressProfile) exportOpts.colorProfile = pressProfile;
    // EPS has no named plates, so its bytes do not move; passed so the choice means one thing everywhere.
    if (targetFormat === 'eps-cmyk' && spotsAsProcess) exportOpts.spotsAsProcess = true;

    // ── the `s=` still-export filter (plan 112 section 10) ────────────────────────────
    // `--s=2 --export=png` renders ONE slide of a framed document, exactly as
    // `?s=2&format=png` does in the web shell - same address grammar, same page, because
    // both ask engine/src/frame-address.ts. The DOM-free and Tier-A paths export the
    // picked page node at its own authored size (the web fan-out's rule: each page at its
    // own layout size, document dims stripped); Tier B forwards `s` in the web-shell URL
    // below (dims.slide) and the browser applies the identical filter there.
    //
    // A format the filter cannot apply to is REPORTED, not obeyed and not refused: pdf /
    // zip / pptx / html carry every slide by construction and the motion formats select a
    // frame by TIME, so the honest outcome is the whole document - which is also what the
    // web shell produces for the same link. An address that names nothing throws
    // (pickFramePage) rather than writing the wrong artefact under the right name.
    let exportNode: Element = canvas;
    // A single fixed artboard is addressed as its page, so a still is the page at its own
    // size. A document with a timeline stays the whole composition: its still is the frame
    // at the playhead, and timeline samples need the timeline.
    const exportSlide = slide || (tool.manifest.id === 'design' && !designHasTimeline(values.boxes) && frameFilterApplies(targetFormat) && canvas.querySelectorAll('[data-pdf-page]').length === 1 ? '1' : null);
    if (exportSlide) {
      if (!frameFilterApplies(targetFormat)) {
        warn('SLIDE_FILTER_IGNORED',
          `--s=${exportSlide} names one slide, but "${targetFormat}" carries every slide in one file ` +
          '(or is a motion format, where time selects the frame). The whole document was rendered.');
      } else {
        const picked = pickFramePage(canvas, exportSlide);
        if (picked) {
          exportNode = picked.node;
          // The page's own authored size wins unless the caller asked for a size - the
          // document dims describe the whole board, not this slide. PIXELS only: the frame's
          // authored w/h is a px number, so a run in a physical unit (`--unit=mm`, no
          // width/height) must NOT have it re-labelled as 1080mm. There the manifest dims
          // stand, as they did before this filter existed.
          if (u === 'px') {
            if (exportOpts.width === undefined && picked.width) exportOpts.width = picked.width;
            if (exportOpts.height === undefined && picked.height) exportOpts.height = picked.height;
          }
          note(`Rendering slide ${picked.index + 1} of ${picked.total} (--s=${exportSlide}).`);
        }
      }
    } else {
      // Several pages and no --s: the image is the whole canvas, so say how to get a page.
      const pagesNote = wholeCanvasNote(canvas, targetFormat, tool.manifest.render.formats ?? []);
      if (pagesNote) note(pagesNote);
    }
    if (u !== 'px') exportOpts.dpi = dpi || 300;
    if (tool.manifest.id === 'design' && ['png', 'jpg', 'jpeg', 'webp'].includes(targetFormat) && ['mm', 'cm', 'in', 'pt'].includes(String(values.documentUnit)) && exportNode.matches('[data-pdf-page]')) {
      const frameId = exportNode.getAttribute('data-frame-id');
      const rows = runtime.getModel().find(input => input.id === 'boxes')?.value;
      const frame = Array.isArray(rows) ? rows.find(row => row && typeof row === 'object' && 'id' in row && String(row.id) === frameId) as Record<string, unknown> | undefined : undefined;
      if (frame) Object.assign(exportOpts, designPageExportSize(Number(frame.w), Number(frame.h), Object.fromEntries(runtime.getModel().map(input => [input.id, input.value])), targetFormat, dpi));
    }
    // --depth=8|16|float requests the export's bits per channel (--depth=auto, the
    // default, carries nothing). A request, not a promise: depth follows provenance,
    // so the writer emits deep bits only where the pipeline produced them.
    //
    // CONSUMED on the CLI as of Phase B3: --export=exr --depth=float writes 32-bit
    // FLOAT samples instead of the default 16-bit HALF. Every other combination is
    // logged and ignored rather than obeyed - EXR has no integer sample type, Radiance
    // is RGBE by definition, and no CLI raster path has a >8-bit SOURCE yet, so
    // --depth=16 on png/tiff here would be padding. See plans/61-deeprichpixels.md section 10
    // and the note in docs/url-mode.md.
    if (depth !== 'auto') exportOpts.depth = depth;
    // BMP is the only DOM-free raster the bridge produces (exr/hdr are float and carry
    // no pixel mark; svg/emf/… are vector). Forward the resolved Imprint decision so
    // `encodeBmp` embeds the Lolly pixel watermark by default - the only provenance a
    // container-less format like BMP can hold - honouring --imprint=0 / --no-provenance.
    if (isImprintFormat(targetFormat)) exportOpts.imprint = wantImprint;
    // --hdr=… routes the render through the engine's float HDR view transform. Today
    // that is the CLI's ONLY float pixel source, so it is what exr/.hdr require; the
    // brand's semantic colours (already resolved onto the canvas by applyBrandVars
    // above) are the boost targets, so a CLI EXR glows on the same colours a web HDR
    // export does. Values that are not hex (an oklch() slot) are skipped by hdr.ts's
    // parser rather than failing the export.
    if (hdr) {
      exportOpts.hdr = {
        targets: BRAND_HDR_SLOTS
          .map(s => canvas.style.getPropertyValue(`--brand-${s}`).trim())
          .filter(v => /^#[0-9a-fA-F]{3,8}$/.test(v)),
        peakNits: hdr.peakNits, reach: hdr.reach, lift: hdr.lift, richness: hdr.richness,
      };
    }
    // --password= sets the standard PDF's open-password (basic lock).
    if (targetFormat === 'pdf' && password) exportOpts.password = password;
    // Text as paths on vector export (contract section 6a). For svg, `--text=live`
    // opts out; a run whose font this host cannot resolve keeps its live <text> and
    // is reported here, once per run, so the person exporting knows which words a
    // recipient may see in a different face. Under --strict the fallback is a
    // refusal (exit 4), because a strict pipeline asked for "outlined or nothing".
    // emf INVERTS the default (live GDI text records since engine 1.128), so BOTH
    // values must be forwarded - `--text=outline` is emf's opt-out, not a no-op.
    // A link's `_text=outline` or `_text=live` applies across SVG, PDF, PDF (CMYK) and EMF (plan 383).
    if (text === undefined && parsedUrl.text) text = parsedUrl.text;
    if (text) {
      const resolvedText = textModeFor(targetFormat, text);
      exportOpts.text = text;
      exportOpts.convertPaths = resolvedText.outline;
      // WMF/EPS/DXF have no live-text representation at all - those emitters write
      // outlines or nothing. Report when `--text=live` cannot apply.
      if (resolvedText.refused) {
        warn('TEXT_LIVE_IGNORED', resolvedText.refused);
      }
    }
    const textFallbacks: Array<{ text: string; reason: string; family?: string }> = [];
    exportOpts.onTextFallback = (run) => textFallbacks.push(run);
    const fillNotices: string[] = [];
    exportOpts.onFillNotice = (notice) => { if (!fillNotices.includes(notice)) fillNotices.push(notice); };
    // A Design page this shell draws from the operations hands back its route and the
    // manifest of every credentialed picture the document places, on any page, which the
    // stamp below records, as the web shell does (plan 326).
    exportOpts.ingredientSink = opsIngredients;
    exportOpts.onExportRoute = (record) => { routed.record = record; };

    // Where this shell's identity or intent credential takes the place of one the web shell writes first.
    const stampsOverBrowser = C2PA_FORMATS.includes(targetFormat) && !sampled && !/tiff$/i.test(targetFormat);
    const dims = {
      onTextReport: receiveTextReport,
      onDroppedAssets,
      productionInputIds: productionContract?.requirements.filter(r => r.kind === 'input').map(r => r.location),
      onProductionInputs: (inputs: Record<string, string> | undefined) => { browserProductionInputs = inputs; },
      cuts, sampleTimes, motionBlur, sequenceRange,
      lang: normalizeLang(params.lang) ?? profile.lang,
      width: fixedArtboards ? undefined : width ?? undefined, height: fixedArtboards ? undefined : height ?? undefined, unit: fixedArtboards ? undefined : unit ?? undefined, dpi: dpi ?? undefined,
      ...(password ? { password } : {}),
      ...(bleed ? { bleed } : {}),
      ...(marksRaw ? { marks: marksRaw } : {}),
      // ALWAYS forwarded, true or false: the web shell's own Imprint default is on, so
      // omitting the param would let the browser tier re-apply it after this shell
      // resolved it off (--imprint=0 / --no-provenance).
      imprint: wantImprint,
      ...(wantDurable ? { durable: true } : {}),
      ...(pressProfile ? { pressProfile } : {}),
      // Opt-in, so only the request travels to the browser tier (`_spots=process`).
      ...(spotsAsProcess ? { spotsAsProcess: true } : {}),
      // A finish plate from the artwork travels the same way (`_finish=`), for the Print PDF alone.
      ...(artworkFinish && targetFormat === 'pdf-cmyk' ? { finish: serializeArtworkFinish(artworkFinish) } : {}),
      // Vector text mode (`--text=outline` / `--text=live`) travels to the browser tier
      // as `_text=` so both tiers follow the same table (plan 383).
      ...(text ? { text } : {}),
      // Forward the RESOLVED c2pa setting so the browser tier stamps it (single
      // authority); the Node post-stamp below is skipped when the browser ran, avoiding
      // a double-stamp. Always forwarded now that the default is on: leaving the param
      // off would let the web shell apply its OWN default and make the CLI's
      // --c2pa=off a suggestion rather than an instruction.
      // WITH AN ENROLLED IDENTITY the browser tier cannot sign: the key is a CryptoKey in
      // this process, there is no way to hand it to a browser over a URL, and there
      // should not be. So the credential is applied in Node below, over the finished
      // bytes, with the identity - the same last-byte-operation rule, one tier later.
      // The visible trade: the manifest's environment assertion is then the CLI's
      // (surface: 'cli'), not the web shell's. docs/cli-signing.md says so.
      // An intent record is the same case: it has no way to reach the browser over a URL,
      // so the credential that carries it is applied in Node below.
      // The browser stamps first all the same, with its own ephemeral key: its credential
      // is the record of the pictures placed in the file, AI-made ones included, and the
      // stamp below reads that record into its own credential, which then takes that
      // one's place. Only where that stamp happens: a format this shell can stamp, and
      // not a sample set. A TIFF keeps a replaced credential as a second one, so there
      // the browser writes none.
      c2pa: wantC2pa && (!(identity || intentRecord) || stampsOverBrowser), c2paDays: c2pa?.days ?? undefined,
      keepInlinedC2pa: !optedOutC2pa,
      // The deck state address, forwarded so the BROWSER tier applies the same one-slide
      // filter the web shell applies to `?s=`. Carried whenever it was given: a format the
      // filter skips is skipped there too (frameFilterApplies is the shared rule), so this
      // can never mean something different from the run that produced it.
      ...(exportSlide ? { slide: exportSlide } : {}),
      // The HDR request and the depth request, for the two HDR STILL writers in
      // raster.ts (16-bit PQ PNG, ISO 21496-1 gain-map JPEG). Deliberately not
      // forwarded to the browser tier: the encode happens in Node over whichever
      // tier supplied the pixels, so an HDR file is the same bytes either way.
      ...(exportOpts.hdr ? { hdr: exportOpts.hdr } : {}),
      ...(depth !== 'auto' ? { depth } : {}),
      // ...and, for the formats whose HDR encode lives in the BROWSER (avif, tiff, the
      // 10-bit mp4/webm containers, and a jpg that declined the Node path), the same
      // request as the `hdr=` URL param the web auto-export reads. Before this an
      // `--hdr=1 --export=avif` came back SDR and said nothing.
      ...(hdr && !wantsNativeHdrStill(targetFormat, { hdr: exportOpts.hdr, depth: depth === 'auto' ? undefined : depth, durable: wantDurable }) ? { hdrParam: serializeHdr(hdr) } : {}),
      // Video controls (--fps/--seconds/--wait/--codec/--vq), forwarded to the browser
      // tier as the same URL params the web shell's export panel reads. The CLI is URL
      // mode under another transport, so a link and a command ask for the same clip.
      ...(video.fps != null || video.seconds != null || video.wait != null || video.codec || video.quality ? { video } : {}),
    };
    const viaRaster = async (): Promise<Buffer> => {
      const { renderRaster } = await import('./raster.ts');
      // A Design PNG says which renderer drew it, and why, from its own route (plan 371,
      // M3a); every other Design still is routed by the browser tier's own page (plan 326).
      if (tool.manifest.id === 'design' && DESIGN_STILL_RASTER_FORMATS.includes(targetFormat.toLowerCase()) && targetFormat.toLowerCase() !== 'png') host.log('info', (await import('@lolly-tools/node-shell/export-route')).nodeRasterRoute(targetFormat));
      const res = await renderRaster({
        runtime, dom, manifest: tool.manifest, format: targetFormat, dims,
        emoji: { emoji: emojiParam, emojiFx: emojiFxParam, emojiStyle: emojiStyleParam },
        initial: values as Record<string, unknown>,
        ...(pageDesignSystem ? { designSystem: pageDesignSystem } : {}),
        // Pixel work the tool's hooks did through the Node canvas keeps the PNG off resvg.
        pixelWork: () => pixelWorkCount(dom.window.document, host.raster),
        styles: tool.styles ?? null,
        tool: resvgTool,
        allowBrowserFree: isOn(params['allow-browser-free']),
        missingFont: missingFontPolicy,
        // The faces the tool's SVG text would draw in, for a picture the browser tier draws
        // with no text report of its own (plan 399).
        fontProbe: async () => {
          const root = dom.window.document.getElementById('canvas');
          const report = createTextReport('outline');
          if (root) {
            const { probeSvgFonts } = await import('./svg-outline.ts');
            await probeSvgFonts(root, host, { textReport: report, getComputedStyle: (el) => { try { return dom.window.getComputedStyle(el); } catch { return null; } } });
          }
          // A Design page's words are layers, not SVG text: each layer's family is looked up.
          const fontUrl = host.text?.fontUrl;
          if (tool.manifest.id === 'design' && fontUrl) {
            const { probeDesignLayerFonts } = await import('@lolly-tools/node-shell/missing-fonts');
            const { resolveDesignLayoutFonts } = await import('@lolly/engine');
            const rows = runtime.getModel().find(input => input.id === 'boxes')?.value;
            await probeDesignLayerFonts(rows, await resolveDesignLayoutFonts(host.tokens), (family, o) => fontUrl(family, o), report);
          }
          return report.report();
        },
        log: (line) => host.log('info', line),
      });
      const bytes = Buffer.from(res.bytes);
      usedBrowser = res.usedBrowser;
      // A Design page drawn here records its route and the credentialed pictures it drew,
      // as a page written from the operations as SVG does (plan 326).
      if (res.route) routed.record = res.route;
      for (const ingredient of res.ingredients ?? []) {
        if (!opsIngredients.some((p) => p.activeLabel === ingredient.activeLabel)) opsIngredients.push(ingredient);
      }
      // Tier B == the web shell; it owns c2pa for that path - UNLESS an identity is
      // configured, in which case it was told `c2pa=off` above and this shell stamps.
      // `nodeEncoded` is the third case: the browser supplied only SOURCE PIXELS for an
      // HDR still and was told `c2pa=off`, so the credential goes on the file THIS
      // process wrote. Without it an `--hdr=1` export off the browser tier would carry
      // no Content Credential at all, silently.
      webShellExport = res.usedBrowser && !identity && !intentRecord && !res.nodeEncoded;
      // The browser stamped a credential this shell is about to replace (see `c2pa` above).
      replacesBrowserCredential = res.usedBrowser && !!(identity || intentRecord) && !res.nodeEncoded && wantC2pa && stampsOverBrowser;
      // Same third case: an HDR still marks its own pixels here, on either tier, so its
      // floor skip must be reported even when the browser supplied the source frame.
      if ((!res.usedBrowser || res.nodeEncoded) && wantImprint && res.imprinted === false) imprintFloorSkip = true;
      // Tier A (resvg) rasterises THIS runtime's own SVG, so a swallowed hook failure
      // yields a blank raster - gate it. Tier B re-renders in a real browser whose host
      // has the capability, so hookErrors don't describe those bytes; renderViaWebShell
      // already throws if the browser produced nothing.
      if (!usedBrowser) assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, onDroppedAssets, format: targetFormat, bytes });
      return bytes;
    };

    // PRINT PREP THAT CANNOT BE APPLIED IS A REFUSAL, NOT A SHRUG.
    //
    // `--bleed=3mm --marks=crop,reg` used to produce output byte-identical to a run
    // without them, silently, exit 0 - the Tier-A resvg PNG path never saw the values at
    // all. For a print job that is the worst possible failure mode: it is discovered at
    // the press, on someone else's money.
    //
    // The honest boundary is narrow. computePrintGeometry is wired into exactly three
    // renderers in the web shell (renderPdf, renderCmykPdf, renderCmykTiff - see
    // shells/web/src/bridge/export.ts); nothing applies a bleed box or crop marks to a
    // PNG, an SVG or an EPS on any tier. So the allowlist is those three, and every other
    // format refuses by name rather than accepting flags it will ignore.
    if ((bleed || marksRaw) && !canCarryPrintPrep(targetFormat)) {
      throw unavailableHere(printPrepRefusal(targetFormat), 'PRINT_PREP_UNAVAILABLE');
    }
    // A password this file cannot carry is the same class of failure with a worse ending:
    // an unlocked file somebody then sends on, believing the lock is there.
    const passwordRefusal = password ? exportPasswordRefusal(targetFormat, { password, bleed, marks: marksRaw }) : null;
    if (passwordRefusal) throw refused(passwordRefusal, 'PASSWORD_UNAVAILABLE');

    // AN HDR STILL AND A DURABLE CREDENTIAL CANNOT BOTH BE PRODUCED HERE, and the
    // silent answer would be worse than either. `--hdr=1` now routes png/jpg through
    // this shell's own HDR writers (raster.ts), which have no neural TrustMark encoder
    // to call - that model is a browser feature. Letting it through would either drop
    // the credential the caller asked for or drop the HDR the caller asked for, with
    // nothing said. Exit 3, not 4: another installation (the web shell, the desktop
    // app) can do both, so a retry elsewhere is the right advice.
    if (hdr && wantDurable && ['png', 'jpg', 'jpeg'].includes(targetFormat.toLowerCase())) {
      throw unavailableHere(
        `--hdr and --durable cannot be combined for "${targetFormat}" in this shell. The HDR writers here `
        + '(16-bit Rec.2100-PQ PNG, ISO 21496-1 gain-map JPEG) run browser-free, and the durable Content '
        + 'Credential needs the neural TrustMark encoder, which is a browser feature. Drop one of the two '
        + 'flags, or export from the web shell or the desktop app, which can apply both. No file was written.',
        'HDR_DURABLE_UNAVAILABLE',
      );
    }

    // What the DOM-free attempt said, kept so a failed escalation can report BOTH halves
    // (why there is no browser-free path, and why the browser tier could not step in).
    let domFreeError: Error | null = null;
    let attemptedDesignPdf = false;
    try {
      try {
        // Engine-native / data formats (svg/emf/eps/dxf + html/json/csv/ics/vcf) render DOM-free
        // through the bridge. Raster/PDF/video route to raster.ts: Tier A (resvg, no browser)
        // for PNG from an SVG-native tool, else Tier B (the scoped Chromium driving the built
        // web shell). `usedBrowser` tells us to tear the browser + server down before exit.
        const portableVisual = targetFormat.toLowerCase() !== 'ics' && tool.manifest.render.portable
          || targetFormat.toLowerCase() === 'html' && tool.manifest.id === 'design';
        const composesStories = String(values.textDocument ?? '').trim() !== '';
        const nativeDesignPdf = targetFormat.toLowerCase() === 'pdf' && tool.manifest.id === 'design' && !composesStories && !password;
        const domFree = (targetFormat.toLowerCase() !== 'pdf' || nativeDesignPdf) && !sampled && !motionBlur && !sequenceRange && nodePathFormat(tool.manifest, targetFormat) && !portableVisual && !needsFloatScene(tool.manifest.id, values.editingRange, targetFormat, exportOpts.hdr);
        // TIER A FOR `pptx`, on a Design document (plan 274 work package 6). Design
        // carries its authored rows in the render, so the deck is lowered straight from
        // them - real slides, placeholder-bound text where a frame names a slide master -
        // with no browser at all. Null means this document is not one this tier can
        // write, and the existing Tier-B path below takes it unchanged.
        //
        // THE ROWS IN THE RENDER ARE PRE-beforeExport. Design's beforeExport reflows a
        // `textDocument` into the frames (composeDesignStories), and this branch never
        // calls runtime.export, so those rows would be the uncomposed ones. A document
        // that composes stories therefore keeps to the tier that runs the hook.
        const nativeDeck = targetFormat.toLowerCase() === 'pptx' && !composesStories
          ? await (await import('./raster.ts')).renderDesignPptx({
            canvas, toolId: tool.manifest.id,
            brandVar: (name: string) => canvas.style.getPropertyValue(name).trim(),
            // The theme fonts and the mono face come from the brand's own font.brand,
            // font.display and font.mono tokens, as authored: never a release's render alias.
            ...(host.tokens ? { brandFont: await (await import('./raster.ts')).authoredBrandFont(host.tokens) } : {}),
            // A design system with colour roles gives the theme's accents in its own order.
            ...(host.tokens?.snapshot ? { themeAccents: colourRoleThemeAccents((await host.tokens.snapshot()).document) } : {}),
            // docProps come from the same assembly runtime.export would have used, so a
            // native deck is attributed the way the browser tier's deck was.
            meta: bareRender ? null : await deckDocProps(host, tool.manifest, runtime.getModel(), runtime.madeWith()),
            // Pictures the catalog cannot answer alone (a session's uploads, a themed
            // icon) resolve through the bridge, the way the render resolved them.
            assets: host.assets,
          })
          : null;
        if (nativeDeck) {
          buf = Buffer.from(nativeDeck);
          assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, onDroppedAssets, format: targetFormat, bytes: buf });
        } else if (domFree) {
          attemptedDesignPdf = nativeDesignPdf;
          const blob = await runtime.export(exportNode, targetFormat, exportOpts);
          buf = Buffer.from(await blob.arrayBuffer());
          // The DOM-free render is this runtime's own output - a swallowed onInit failure
          // (e.g. an unavailable capability) yields an empty file. Refuse to write it.
          assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, onDroppedAssets, format: targetFormat, bytes: buf });
        } else {
          buf = await viaRaster();
        }
      } catch (e) {
        // ESCALATION, not substitution. svg/emf/eps/dxf sit in NODE_FORMATS, so an
        // HTML-layout tool's "no root <svg>" used to end the story - even though the web
        // shell's HTML→SVG walker produces real vector for exactly that case. Retry at the
        // browser tier, the same way a raster format already does.
        //
        // The gate is a TYPE, not a phrase. The old fallback keyed on error prose and got
        // it wrong in both directions; "needs a browser engine" (plural verb) does not even
        // match needsBrowserTier's "needs a browser". So: escalate on any DOM-free failure
        // EXCEPT a RenderIntegrityError, which means this runtime's own render is broken
        // (a hook threw) and re-rendering it elsewhere would only launder the bug. If the
        // browser tier can't run either, both halves are reported and nothing is written.
        const designPdfFallback = attemptedDesignPdf && e instanceof Error && 'code' in e && e.code === 'DESIGN_PDF_BROWSER_REQUIRED';
        // A recorded hook failure stays fatal even if PDF/SVG admission refused before producing bytes.
        if ((designPdfFallback || ['svg', 'svgz'].includes(targetFormat.toLowerCase())) && runtime.hookErrors.length) {
          assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, onDroppedAssets, format: targetFormat, bytes: new Uint8Array() });
        }
        // A raster format the browser-free renderer refused (resvg-admission.ts) is handed on the same way.
        if ((!designPdfFallback && !VECTOR_ESCALATABLE.has(targetFormat.toLowerCase()) && !isResvgRefusal(e)) || ['CliError', 'RenderIntegrityError', 'ExportHookError'].includes((e as Error)?.name)) throw e;
        domFreeError = e as Error;
        note(
          `Note: "${targetFormat}" has no browser-free path for this tool (${firstLine(domFreeError.message)}). ` +
          'Escalating to the browser render tier.',
        );
        buf = await viaRaster();
        domFreeError = null;
      }
    } catch (e) {
      // THE FORMAT IS NOT PRODUCIBLE HERE.
      //
      // What this used to do: notice a browser-ish error message, export HTML instead,
      // rename --output=aa.svg to aa.html, print a note, and EXIT 0. A pipeline that asked
      // for PDF received HTML and had no way to know. That is the single worst outcome
      // this shell can produce, so it is gone: the requested format either comes out or
      // the run fails, with nothing written at the requested path.
      //
      // The HTML artifact is still available, but only when asked for by name
      // (--html-fallback), because then the caller knows to expect it.
      //
      // FIRST, though: a render that is genuinely BROKEN is not a tier limitation and must
      // pass through untouched. A RenderIntegrityError (a hook threw) or a DeepSourceError
      // (float asked for over an 8-bit source) says something true about this render, and
      // neither an HTML file nor a "Cannot export" wrapper would be an honest answer - the
      // wrapper would even hand `lolly smoke` the FORMAT_UNAVAILABLE marker and get a
      // broken tool quietly re-rendered as html.
      // TEAR THE BROWSER TIER DOWN BEFORE LEAVING BY THE ERROR DOOR. The teardown at
      // the end of this function is on the success path only, so a Tier-B failure left
      // the pooled Chromium and the localhost dist server open with nothing to close
      // them: the CLI printed its error and then sat there, because the event loop
      // still had a listening socket and a browser process on it. `lolly` looked hung
      // rather than failed, which is a large part of why a Tier-B failure reads as
      // "the browser tier is broken". Both closes no-op when nothing was started.
      if (REAL_RENDER_FAILURES.has((e as Error)?.name)) { await teardownTierB(); throw e; }
      if (sampled || motionBlur || sequenceRange || password || !htmlFallback || finalFormat === 'html') { await teardownTierB(); throw exportFailure(targetFormat, e as Error, domFreeError); }
      const blob = await runtime.export(canvas, 'html', {});
      buf = Buffer.from(await blob.arrayBuffer());
      assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, onDroppedAssets, format: 'html', bytes: buf });
      finalFormat = 'html';
      webShellExport = false;
      replacesBrowserCredential = false;
      usedBrowser = false;
      // Retarget --output to a .html name so the file's extension matches its content.
      if (outputPath) outputPath = outputPath.replace(/\.[^./\\]+$/, '') + '.html';
      warn('HTML_FALLBACK',
        `"${targetFormat}" could not be produced here (${firstLine((e as Error).message)}). ` +
        `--html-fallback was given, so HTML was written instead${outputPath ? ` - to ${outputPath}, NOT the name you asked for` : ''}.`);
    }

    // EMF `--text=outline` travels as `_text=outline`. Warn only if an older web shell
    // ignored the param and still wrote live text records.
    const emfOutlineIgnored = text === 'outline' && targetFormat.toLowerCase() === 'emf' && emfLiveTextRecords(buf) > 0;
    if (webShellExport && emfOutlineIgnored) {
      warn('TEXT_LIVE_IGNORED',
        `--text=${text} did not apply: "${targetFormat}" for this tool was produced by the browser render tier, ` +
        'which wrote live text records, so it does not read the outline request (_text=outline). Update the web shell or desktop app it uses. ' +
        'The file is the same as one exported without the flag.');
    }

    const textReport = reports.current;
    // A named family with no font file (plan 399). `--missing-font=fail`, the default,
    // refuses the render with nothing written; `fallback` keeps the face that drew the
    // lines and warns once with every family, below. Generic families, stand-ins and a
    // line handed to the next face for a character the first lacks are not missing.
    const missingFamilies = missingFonts(textReport);
    const familyKeys = new Set(missingFamilies.map(m => m.family.toLowerCase()));
    if (textReport) {
      // A stand-in from a shared root is one Lolly supplies, and the notice says so (plan 376).
      const fromLolly = textReport.faces.some(f => f.how !== 'stand-in' && f.asked.toLowerCase() !== f.drawn.toLowerCase())
        ? await (await import('@lolly-tools/node-shell/pack-fonts')).nodeStandInFromLolly() : undefined;
      // A family the check below speaks for is said there, once.
      const said = { ...textReport, faces: textReport.faces.filter(f => !(f.why === 'no-file' && familyKeys.has(f.asked.trim().toLowerCase()))) };
      for (const line of textReportLines(said, fromLolly)) note(line);
    }
    const fontWhere = (family: string): string[] => {
      const lines = textFallbacks.filter(f => f.family?.toLowerCase() === family.toLowerCase()).map(f => `"${f.text.slice(0, 40)}"`);
      const shown = lines.slice(0, 3).join(', ') + (lines.length > 3 ? ` and ${lines.length - 3} more` : '');
      return [...fontLocations(runtime.getModel(), family), ...(lines.length ? [`${lines.length === 1 ? 'the line' : 'lines'} ${shown}`] : [])];
    };
    // A line kept as text in a picture was drawn by the renderer, not by each reader.
    const textFile = ['svg', 'pdf', 'pdf-cmyk', 'emf', 'eps', 'eps-cmyk', 'dxf', 'wmf', 'html'].includes(finalFormat.toLowerCase());
    const fontMessage = { fallbackHint: 'pass --missing-font=fallback', where: fontWhere, ...(textFile ? {} : { liveWords: PICTURE_LIVE_WORDS }) };
    if (missingFamilies.length && missingFontPolicy === 'fail') {
      if (usedBrowser) { await teardownTierB(); usedBrowser = false; }
      throw refused(missingFontFailure(missingFamilies, fontMessage), 'MISSING_FONT');
    }

    // Runs the svg branch could not outline: refused outright when --strict says the
    // pipeline wants outlines or nothing. Checked before the face check below, so a run
    // kept live because its family has no file still refuses as it did before plan 399.
    if (textFallbacks.length && isStrict()) {
      const detail = textFallbacks.map(f => `"${f.text.slice(0, 40)}" (${f.reason})`).join('; ');
      throw refused(
        `--strict: ${textFallbacks.length} text run${textFallbacks.length === 1 ? '' : 's'} could not be outlined and would ship as live <text> - ${detail}. ` +
        'No file was written. Install the font, or pass --text=live to accept live text.',
        'TEXT_NOT_OUTLINED',
      );
    }
    if (textReport) {
      // A strict run refuses a face with no font file. A line handed to the next face for
      // a character the first lacks is reported above and is not refused.
      const missing = textReportMissingFiles(textReport);
      if (isStrict() && missing.length) {
        if (usedBrowser) { await teardownTierB(); usedBrowser = false; }
        throw refused(textReportLines({ ...textReport, faces: missing }).join(' '), 'TEXT_STAND_IN');
      }
    }
    if (missingFamilies.length && !recordedWarnings().some(w => w.code === 'MISSING_FONT')) {
      warn('MISSING_FONT', missingFontWarning(missingFamilies, fontMessage), 'gate', { families: missingFamilies.map(m => m.family) });
    }

    // Fallback fonts that drew what the design system's fonts do not cover: the same
    // sentence the web export card shows (fallback-fonts.ts fillNotice).
    for (const notice of fillNotices) note(`Note: ${notice}`);

    // Other runs the svg branch could not outline, reported once per run in the
    // exporter's own terms ("this word, in this font, stays live text"). A run whose
    // family has no file is in the warning above already.
    const unexplained = textFallbacks.filter(f => !f.family || !familyKeys.has(f.family.toLowerCase()));
    if (unexplained.length) {
      const detail = unexplained.map(f => `"${f.text.slice(0, 40)}" (${f.reason})`).join('; ');
      warn('TEXT_NOT_OUTLINED',
        `${unexplained.length} text run${unexplained.length === 1 ? '' : 's'} kept live <text> instead of outlines - ${detail}. ` +
        'Recipients without that font will see a different face.', 'gate');
    }
  }

  // Refuse bytes that are demonstrably a different container from the one requested - 
  // the --export=avif that quietly wrote PNG. Runs before the C2PA stamp (which picks its
  // embedder by format) and before anything is written.
  assertFormatBytes(finalFormat, buf);

  // Content Credentials are stamped into the finished bytes - URL mode's `c2pa` param
  // under the CLI transport (same last-byte-operation rule as the web shell's
  // stampC2pa). Applies to any C2PA-capable format the CLI produces (svg via the
  // engine; png/jpg/pdf via the raster tiers). ON BY DEFAULT since contract section 12 O2;
  // `--c2pa=off` / `--no-provenance` opt out. Ephemeral on-device signing only - 
  // verifiers report it unverified; the enrolled-identity path is a browser feature
  // (see docs/content-credentials-identity.md).
  //
  // EVERY "not stamped" message here is a `note` unless the caller ASKED for the
  // credential (askedC2pa). That distinction is the whole of "defaulting on must not
  // turn an existing refusal into an error": a password-locked PDF and a format with no
  // C2PA container were already documented skips, and under --strict a `warn` is an
  // exit code - so inheriting the default must never be the thing that fails a run.
  // Configuring an identity IS asking for the credential - louder, if anything, since
  // an unsigned file from a run that supplied a key is a promise this shell did not keep.
  const sayNotStamped = (code: string, message: string): void => {
    if (askedC2pa || askedIdentity) warn(code, message);
    else note(`Note: ${message}`);
  };
  // A tool that signed its own file (the Rondocode utility signs each song render
  // with what the song is and how it ran) keeps that credential: stamping over it
  // would replace a specific record with a generic one.
  // A credential the web shell wrote for this shell to replace is not a tool's own.
  const toolSigned = !replacesBrowserCredential && C2PA_FORMATS.includes(finalFormat) && extractC2paStore(new Uint8Array(buf)) !== null;
  if (wantC2pa && !webShellExport && !toolSigned && C2PA_FORMATS.includes(finalFormat)) {
    // Only the paths that produced their OWN bytes here (DOM-free svg, Tier-A resvg PNG,
    // url-shot capture) stamp in Node. The Tier-B browser tier already stamped via the
    // forwarded ?c2pa param (exportUrl) - re-stamping would double the credential.
    if (finalFormat === 'pdf' && password) {
      sayNotStamped('C2PA_SKIPPED', 'password-locked export - skipping Content Credentials (an encrypted document cannot take the C2PA update).');
    } else {
      try {
        // The "what was this made from / where / when / how big" record, matching
        // the web shell's tools.lolly.export enrichment (shared with the TUI - 
        // buildExportC2paOpts also attaches the profile author under `useDetails`).
        // Told not to stamp, the browser tier saves a PDF with a cross-reference stream,
        // which the embedder cannot extend, so an intent record needs the classic table.
        // The web shell's credential, which this one replaces, is the record of the pictures
        // placed in the file: read it first. A PDF holds one credential, so the web shell's
        // update comes off before this one goes on.
        let source: Uint8Array = new Uint8Array(buf);
        let carried: PlacedPictures | null = null;
        if (replacesBrowserCredential) {
          carried = await placedPicturesIn(source);
          if (/^pdf/.test(finalFormat)) source = pdfWithoutCredential(source) ?? source;
        }
        const finished = intentRecord ? await (await import('@lolly-tools/node-shell/pdf-classic')).classicPdfForStamp(source, finalFormat) : source;
        const stamped = await embedC2pa(finished, finalFormat, buildExportC2paOpts({
          surface: 'cli', manifest: tool.manifest, model: runtime.getModel(),
          format: finalFormat, dims: { width, height, unit, dpi }, days: c2pa?.days, profile,
          // The design system and colourway the export's own metadata records
          // (plans/319), so the credential gives the same ones. Bytes the browser
          // tier wrote carry the record in their own metadata, which is read back
          // here. None when the record is off (--no-madewith) or no system is known.
          meta: runtime.lastExportMeta ?? readFileDesignRecord(new Uint8Array(buf)),
          // The emoji artwork this render placed, one source ingredient per glyph,
          // carrying the set's own licence and creator. host.export.render ignores
          // opts.ingredients on this shell (the CLI stamps here, as the last byte
          // operation), so the runtime's record has to be handed over explicitly.
          ingredients: [...runtime.emojiIngredients(), ...opsIngredients, ...(carried?.ingredients ?? [])],
          // The AI facts the web shell's credential stated about those pictures.
          carried,
          // Which renderer drew a Design page here (plan 326); none for the other paths.
          route: routed.record ?? null,
          // What this file was asked to do, for a render that started from an intent.
          intent: intentRecord,
          // Absent = the ephemeral self-signed signer, unchanged. Present, the
          // credential carries the identity's x5chain and its certificate window.
          ...(identity ? { signer: identity.signer, signerValidity: { notBefore: identity.notBefore, notAfter: identity.notAfter } } : {}),
        }));
        buf = Buffer.from(stamped.buffer as ArrayBuffer, stamped.byteOffset, stamped.byteLength);
      } catch (e) {
        sayNotStamped('C2PA_SKIPPED', `Content Credentials not attached - ${(e as Error).message}`);
      }
    }
    // `askedIdentity` is qualified by `wantC2pa` here and NOT above: this branch says
    // "the format cannot carry a credential", which is only true when one was actually
    // wanted. Without the qualifier, `--sign-key` with `--c2pa=off` claimed SVG has no
    // C2PA container, which is false and points at the wrong thing - the identity is
    // unused because credentials are off, which the warning above already says.
  } else if ((askedC2pa || (askedIdentity && wantC2pa)) && !webShellExport) {
    // Only when ASKED. A format with no C2PA container (dxf, csv, md, …) cannot carry a
    // credential at all, so with the default on this branch would have printed a line on
    // every single data-format render - noise about a promise nobody made.
    warn('C2PA_SKIPPED', `format "${finalFormat}" has no C2PA container - Content Credentials skipped.`);
  }
  // Off means none. An SVG that inlines credentialed artwork, such as a catalog logo, still
  // holds that piece's manifest, and a verifier reads it as this file's own.
  if (optedOutC2pa) {
    const clean = withoutSvgCredentials(new Uint8Array(buf), finalFormat);
    if (clean.byteLength !== buf.byteLength) buf = Buffer.from(clean);
  }
  // The Imprint's own skip, same rule: a note by default, a warning when asked for.
  if (imprintFloorSkip) {
    const msg = 'the render is below the Lolly Imprint\'s detection floor (too few 8×8 luma blocks), '
      + 'so no pixel watermark was embedded. The file is otherwise unchanged, and a browser tier could not have marked it either.';
    if (imprint === true) warn('IMPRINT_SKIPPED', msg); else note(`Note: ${msg}`);
  }

  // What the sources this render placed ask of whoever delivers it (plan 253).
  // Reported from the FINISHED bytes, after the stamp above, so "credits
  // included" is a reading of the file and not a claim about the intention.
  await reportRights(runtime, buf, finalFormat, rights, wantC2pa && C2PA_FORMATS.includes(finalFormat));

  // Last, before any of it reaches a report or a file: the bytes hold the lock, or the
  // run fails with nothing written. A capture tool and a browser-tier render both end here.
  if (password) {
    await assertExportLocked(new Uint8Array(buf), finalFormat, password).catch((error: Error) => {
      throw refused(error.message, 'PASSWORD_NOT_APPLIED');
    });
  }

  // The export report (plan 203 rank 12): each property this run asked for beside the
  // value read back from these finished bytes, after the last byte operation above.
  if (exportReportPath) {
    const { verifyExport, parseDimension } = await import('@lolly/engine');
    const bleedDim = bleed ? parseDimension(bleed) : null;
    const report = await verifyExport({
      format: requestedFormat,
      ...(width && height ? { size: { width: { value: width, unit: unit ?? 'px' }, height: { value: height, unit: unit ?? 'px' }, dpi: dpi ?? 300 } } : {}),
      ...(bleed ? { bleed: bleedDim } : {}),
      ...(parsedUrl.marks ? { marks: parsedUrl.marks } : {}),
      ...(video.seconds ? { durationMs: video.seconds * 1000 } : {}),
      ...(C2PA_FORMATS.includes(finalFormat) ? { credential: wantC2pa } : {}),
      ...(password ? { password: true } : {}),
      ...(hdr ? { hdr: true } : {}),
    }, new Uint8Array(buf), { pdfAccessibility: checkPdfAccessibility });
    const json = JSON.stringify(report, null, 2) + '\n';
    if (exportReportPath === '-') process.stderr.write(json); else await writeFile(exportReportPath, json);
    // A difference is a promise this run did not keep, so --strict turns it into an exit code.
    for (const f of report.findings) if (f.severity !== 'info') warn('EXPORT_REPORT_DIFFERS', f.message, 'gate');
  }

  reportInputNotices(runtime, reportedNotices);
  if (productionPath) {
    try {
      const { inspectProductionBytes, productionFile } = await import('@lolly-tools/node-shell/production');
      const { requireProduction } = await import('@lolly/engine');
      const contract = productionContract!;
      const reference = productionReference ? await productionFile(productionReference, 32 * 1024 * 1024) : undefined;
      const report = await inspectProductionBytes(new Uint8Array(buf), contract, reference, undefined, { inputs: usedBrowser ? browserProductionInputs : productionInputs });
      if (capture) { capture({ bytes: new Uint8Array(buf), contract, report }); return; }
      const reportPath = productionReport ?? (outputPath ? `${outputPath}.production.json` : undefined);
      if (reportPath) await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
      else process.stderr.write(JSON.stringify(report) + '\n');
      try { await requireProduction(report, new Uint8Array(buf), contract); } catch (error) { throw refused((error as Error).message, 'PRODUCTION_VERIFICATION_FAILED'); }
    } finally {
      runtime.destroy(); dom.window.close();
      if (usedBrowser) { await teardownTierB(); usedBrowser = false; }
    }
  }

  // The design-system record (plans/319) is approved on the condition that it is
  // visible at the moment of export, so the CLI says what the file records, in the
  // words it wrote. Read back from the finished bytes, so a file that kept no record
  // (a browser-free PNG with its credential off) is never said to carry one.
  const recordLine = designRecordWords(await recordedDesignInFile(new Uint8Array(buf), finalFormat, runtime.lastExportMeta));
  if (recordLine) note(`Recorded the design system: ${recordLine}. Pass --no-madewith to leave the record out.`);

  // `--filename=<name>` names the file when no --output was given (contract B6). It is
  // resolved against the working directory, never against the tool or the catalog.
  const destPath = outputPath ?? (filenameFlag ? resolve(process.cwd(), filenameFlag) : null);
  if (destPath) {
    await writeFile(destPath, buf);
    note(`✓ Wrote ${buf.length} bytes to ${destPath}`);
  } else {
    // AWAITED (contract B3): process.exit() right after a pipe write discards whatever
    // has not been flushed, which is how a 638 KB PNG arrived as 65536 bytes.
    await writeOut(buf);
  }

  // Tier B launches a pooled Chromium + a localhost dist server. This CLI run is
  // single-shot, so tear them down (the bin's explicit exit() would kill them anyway;
  // this keeps a programmatic caller from leaking a browser + open port).
  if (usedBrowser) await teardownTierB();
}

/** Input errors are gate warnings; strict runs stop before delivering bytes. */
function reportInputNotices(runtime: Awaited<ReturnType<typeof createRuntime>>, reported: Set<string>): void {
  let hasError = false;
  for (const [inputId, notice] of Object.entries(runtime.getNotices())) {
    if (notice.tone === 'error') hasError = true;
    const key = JSON.stringify([inputId, notice.tone, notice.text]);
    if (reported.has(key)) continue;
    reported.add(key);
    const message = `Notice for --${inputId} (${notice.tone}): ${notice.text}`;
    if (notice.tone === 'error') warn('INPUT_NOTICE_ERROR', message, 'gate');
    else note(message);
  }
  if (hasError && isStrict()) throw refused('A tool input has an error notice. No file was written.', 'INPUT_NOTICE_ERROR');
}

/**
 * The `Rights:` block a render prints, and the exit code a remaining action earns.
 *
 * Three separate facts, in the order plan 253 asks for them. What the sources
 * ask (the evaluation's status and each issue code with its summary). What the
 * delivered FILE carries, read back out of the finished bytes rather than
 * assumed from the stamp having been attempted. And the readable credit, so a
 * person piping this into a post has the text to paste.
 *
 * `--rights=private` states that the render is not being delivered to anyone, so
 * a condition that applies on sharing raises nothing and the run records no
 * delivery claim. It is not an ignore flag: the block still prints, the credit
 * is still there to copy, and a licence whose conditions were never interpreted
 * still says so.
 *
 * The exit code is REFUSED, the same code `--strict` gives a protective check
 * that softened its answer. It is deliberately not UNAVAILABLE_HERE: that code
 * means "retry on another runner", and a licence decision will be waiting on
 * every runner there is.
 */
async function reportRights(
  runtime: Runtime,
  bytes: Uint8Array,
  format: string,
  mode: 'private' | undefined,
  stamped: boolean,
): Promise<void> {
  const evaluation = runtime.rights({
    audience: mode === 'private' ? 'private' : 'unknown',
    delivery: { format, canCarryCredential: stamped },
  });
  if (!evaluation.plan.required.length && !evaluation.issues.length) return;

  note(`Rights: ${evaluation.status}${mode === 'private' ? ' (private use; no delivery claim recorded)' : ''}`);
  for (const issue of evaluation.issues) note(`  ${issue.code} - ${cleanControlChars(issue.summary)}`);

  // What the bytes actually carry. A stamp that failed ships the file anyway, so
  // only reading the finished file back can answer this honestly.
  if (evaluation.plan.required.length) {
    const { checkAttributionReadback, rightsReportFromC2pa, verifyC2pa } = await import('@lolly/engine');
    try {
      const report = await verifyC2pa(bytes);
      const receipt = checkAttributionReadback(evaluation.plan, report);
      note(`  ${rightsReportFromC2pa(report).summary}`);
      note(receipt.state === 'readback-confirmed'
        ? "  Credits included in this file's metadata."
        : '  Credits are NOT in this file. Add the credit below where the work is shared.');
    } catch (e) {
      note(`  The delivered file could not be read back (${(e as Error).message}); treat the credit below as not delivered.`);
    }
    for (const notice of evaluation.plan.required) note(`  ${cleanControlChars(notice.credit)}`);
  }

  // `use-not-covered` is the strongest answer the evaluator has: a reviewed rule
  // says the licence does not cover this use. It stops a pipeline for the same
  // reason a remaining decision does, and louder, so it is never the quiet one.
  if (evaluation.status === 'use-not-covered' && mode !== 'private') {
    warn('RIGHTS_USE_NOT_COVERED',
      'a reviewed licence rule does not cover this use - see the Rights block above. '
      + 'Record separate permission, use a different work, or change the use.', 'gate');
    if (!process.exitCode) process.exitCode = EXIT.REFUSED;
  } else if (evaluation.status === 'actions-required' && mode !== 'private') {
    warn('RIGHTS_ACTIONS_REQUIRED',
      'a source in this render needs a decision before the file is shared - see the Rights block above. '
      + 'Run with --rights=private if this render is not being delivered to anyone.', 'gate');
    if (!process.exitCode) process.exitCode = EXIT.REFUSED;
  }
}

/**
 * Close the pooled Chromium and the localhost dist server, if either was started.
 *
 * Both closes are no-ops when Tier B never ran (each module holds its handle in a
 * module-level promise and clears it), so this is safe to call on any path - which is
 * the point: it is called from the render failure branch as well as the success tail.
 */
async function teardownTierB(): Promise<void> {
  const [{ closeBrowser }, { closeWebShell }] = await Promise.all([
    import('@lolly-tools/node-shell/browsers'), import('@lolly-tools/node-shell/webshell-render'),
  ]);
  await Promise.all([closeBrowser(), closeWebShell()]);
}

/**
 * Vector formats that live in NODE_FORMATS (the DOM-free engine tries them first) but
 * that the BROWSER tier can also produce - the web shell's HTML→SVG walker turns an
 * HTML-layout tool into real vector, and its EMF/EPS/DXF emitters ride the same IR.
 * `penpot` rides it too: the walker lowers an HTML-layout tool into the .penpot
 * writer's SVG input exactly the way it feeds those emitters, so a tool with no root
 * `<svg>` escalates to the browser tier instead of dying on the DOM-free refusal.
 * So a DOM-free failure on one of these is a reason to escalate, not to refuse.
 */
const VECTOR_ESCALATABLE = new Set(['svg', 'svgz', 'emf', 'eps', 'eps-cmyk', 'dxf', 'penpot']);

/**
 * Failures that describe THIS RENDER rather than this shell's tiers. They are never
 * escalated, never wrapped, and never answered with an HTML file - each already says
 * something true and actionable, and each is worded to survive being handled by name
 * rather than by phrase (see render-integrity.ts and raster.ts's deepSourceRefusal).
 */
const REAL_RENDER_FAILURES = new Set(['CliError', 'RenderIntegrityError', 'ExportHookError', 'PdfFinishingError', 'DeepSourceError', 'FormatMismatchError', 'RenderTierStartupError']);

const firstLine = (s: string): string => String(s ?? '').split('\n')[0]!.trim();

/** Read all of stdin as bytes - the `-` path for `file`-typed inputs and `validate -`. */
export async function readStdin(): Promise<Buffer> {
  if (stdinReplay) {
    if (stdinReplay.used) return Buffer.alloc(0);
    stdinReplay.used = true;
    return stdinReplay.bytes;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

/**
 * The refusal for "this format cannot be produced here".
 *
 * Names both halves when there are two (no browser-free path AND the browser tier could
 * not step in), so the reader is not left guessing which piece is missing, and always
 * ends with the concrete way out. The underlying errors already carry the actionable
 * hints - `lolly install-browser` from browsers.ts, `pnpm run build:web` from
 * webshell-render.ts - so they are quoted rather than paraphrased.
 */
export function exportFailure(format: string, failure: Error, domFreeError: Error | null): Error {
  if (isRenderTierStartup(failure)) return failure;
  const parts = [`Cannot export "${format}".`];
  if (domFreeError) parts.push(`No browser-free path: ${firstLine(domFreeError.message)}`);
  parts.push(`${domFreeError ? 'And the full render tier is unavailable' : 'Reason'}: ${firstLine(failure.message)}`);
  // A job the browser-free route refused: the way forward (resvg-admission.ts noBrowserAdvice).
  if (domFreeError && isResvgRefusal(domFreeError)) parts.push(noBrowserAdvice(domFreeError.refusals, failure));
  parts.push('No file was written. Pass --html-fallback if an HTML artifact under a .html name is genuinely useful to you.');
  // A TYPED marker, not prose: `lolly smoke` (browser-free by budget rule) uses it to tell
  // "this tool needs the render tier I am not allowed to launch" from a real render bug,
  // without pattern-matching sentences. Same lesson as needsBrowserTier's sentinel.
  const err = new Error(parts.join(' ')) as Error & { cause?: unknown; code?: string; format?: string };
  err.cause = failure;
  err.code = 'FORMAT_UNAVAILABLE';
  err.format = format;
  return err;
}

/** Flags this shell reads itself, on top of url-mode's RESERVED set. */
export const CLI_FLAGS = new Set([
  'inputs', 'press-profile', 'user-profile', 'link-password', 'html-fallback', 'help', 'version',
  'text', 'password-stdin', 'share', 'link', 'include-personal', 'verify', 'rate-card', 'production', 'production-reference', 'production-report', 'production-repairs',
  // `--export-report=<path|->` writes the requested-versus-actual report for the finished file.
  'export-report',
  // The one-word provenance opt-out (contract section 12 O2). Consumed in the render path
  // above; listed here so it is never reported as "not an input of <tool>".
  'no-provenance',
  // `--no-madewith`: leave the design-system record out (plans/319), the CLI spelling
  // of `_madewith=0`. Read where the runtime is created.
  'no-madewith',
  // `--spots=process`: print every spot ink in process (engine 1.324), the CLI spelling of
  // `_spots=process`. Read beside the press profile above.
  'spots',
  // Plan 391 M6 & M8: relation id / guests root for kit-backed collaboration pieces,
  // plus member filter flags for `--logos-from=members`.
  'relation', 'guests-dir', 'kind', 'state',
  // The enrolled signing identity (contract section 1.3). Both take a PATH - never key
  // material, which would be visible in `ps` to every user on the machine.
  'sign-key', 'sign-cert',
  // `--allow-browser-free`: draw a picture the browser-free route refused only because it
  // may differ (resvg-admission.ts REFUSAL_EFFECT), with a warning and a credential record.
  'allow-browser-free',
  // `--missing-font=fail|fallback`: whether a named family with no font file stops the
  // render (the default) or is drawn in another face with a warning.
  'missing-font',
  // The browser tier's diagnostic switch: keeps the headless page's console and network
  // log and writes them beside the output when a Tier-B render fails. Listed here so it
  // is never reported as "not an input of <tool>".
  'tier-b-debug',
  // `--rights=private` states that this render is not being delivered to anyone
  // (plan 253). Listed here so it is never reported as "not an input of <tool>".
  'rights',
  // `lolly run design --document=<design.json|->` (plan 291 W5): a whole Design
  // document, authoring keys lowered, read by applyDesignDocument above.
  'document', 'fields', 'sizes',
  // `--themes=<a,b|all>` (plan 291 M4): one export per theme, read by runToolCli.
  'themes', 'theme',
  // `lolly run design --file=<tokens.json>` (plan 291 M4): the design system the
  // document renders in, read by designSystemForRun.
  'file',
  // Global flags (contract section 1.2), consumed by the entry point but still present in the
  // params object a programmatic caller passes through.
  'quiet', 'verbose', 'strict', 'json',
]);

/**
 * Reserved params URL mode defines but this shell does not implement.
 *
 * They were accepted, ignored, and produced byte-identical output with no message
 * (contract B6). Each one prints a warning; `--strict` turns the whole run into an exit 2,
 * which is the pipeline author's opt-in rather than everyone's problem.
 *
 * Not in this list because they ARE handled: format/export/output/filename/width/height/
 * w/h/unit/dpi/profile/password/bleed/marks/c2pa/imprint/durable/hdr/depth/lang/z/zx,
 * and timeline sampling, which requires the browser renderer.
 */
const UNSUPPORTED_RESERVED: Record<string, string> = {
  copy: 'the CLI cannot reach a clipboard',
  // The CLI can read this device's saved projects (`lolly projects`), but a render
  // takes its state from flags and links, never from a saved slot.
  slot: 'a render does not open a saved session; `lolly projects show <slot>` prints one',
  full: 'there is no viewport to go full-bleed in',
  iframe: 'a CLI render is already the output alone, with no shell chrome to remove',
  options: 'the options panel is a GUI affordance',
  nostage: 'there is no stage chrome to suppress',
  _v: 'the CLI always runs the tool version on disk',
  // Presentation mode (plan 112) is a view state of a fullscreen shell. `s`, its
  // companion, IS honoured here - as the still-export slide filter - so it is not listed.
  present: 'there is no fullscreen to present into; `--s=<slide>` still selects one slide of a render',
  // These three arrived after the list did and were read by nothing here, so a link
  // carrying one rendered exactly as if it were absent, with no message.
  kiosk: 'it loops a presentation, and there is no presentation to loop',
  template: 'the CLI does not apply a template entry; give its values as flags',
  preset: 'it applies only with template, which the CLI does not apply',
};

/**
 * `--emoji=<id>@<version>` and `--emojifx=<treatment>` onto a mounted runtime.
 *
 * Both are reserved params, so this IS url mode under the argv transport: the
 * same two strings a share link carries, read by the same engine parser, giving
 * the same artwork. The URL never carries a set's checksum or a brand's colours
 * - the pin comes from this device's own catalog listing and the palette from
 * the brand in force - so a link can name what to draw and can never describe
 * the bytes it is drawn from.
 *
 * A no-op when neither flag was given, so an ordinary render pays nothing.
 */
export async function applyEmojiParams(
  runtime: Awaited<ReturnType<typeof createRuntime>>,
  host: HostV1,
  params: { emoji?: string | null; emojiFx?: string | null; emojiStyle?: string | null },
): Promise<void> {
  const named = params.emoji?.trim();
  const fx = params.emojiFx?.trim();
  if (!named && !fx && !params.emojiStyle) {
    const style = await (await import('../../../engine/src/emoji-default.ts')).brandEmojiStyle(host);
    if (style) await runtime.setEmojiStyle(style);
    return;
  }
  if (named === 'none') { await runtime.setEmojiStyle(null); return; }
  if (!host.emoji) {
    warn('EMOJI_UNAVAILABLE', 'this shell cannot load emoji sets, so --emoji had no effect.');
    return;
  }
  const { parseEmojiParams } = await import('../../../engine/src/emoji-style.ts');
  const sets = await host.emoji.sets();
  // The brand in force supplies the treatment's colours, and the style pins them,
  // so the export carries the palette it was actually drawn with.
  const swatches = host.tokens ? await host.tokens.colors() : [];
  const palette = swatches.map(swatch => ({ id: swatch.ref, hex: swatch.value }));
  const parsed = parseEmojiParams({ emoji: named, emojifx: fx, emojistyle: params.emojiStyle }, sets, palette);
  for (const issue of parsed.issues) warn('EMOJI_PARAM', issue.message);
  if (!parsed.pin) {
    if (named || params.emojiStyle) await runtime.setEmojiStyle(null);
    if (fx && !named) {
      warn('EMOJI_PARAM', `--emojifx=${fx} names a treatment but no set, so there is no artwork to treat. Add --emoji=<id>@<version>.`);
    }
    return;
  }
  await runtime.setEmojiStyle(parsed.style ?? {
    schemaVersion: 1,
    primary: parsed.pin,
    fallbacks: [],
    metricsPolicy: 'inline-em-v1',
    treatment: parsed.treatment ?? { mode: 'original', strengthBps: 0 },
  });
}

export function unsupportedReservedParams(params: Record<string, string>): string[] {
  return Object.keys(params).filter(k => k in UNSUPPORTED_RESERVED);
}

function checkReservedParams(params: Record<string, string>): void {
  for (const k of unsupportedReservedParams(params)) {
    warn('RESERVED_UNSUPPORTED', `--${k} is not supported by the CLI (${UNSUPPORTED_RESERVED[k]}) and had no effect.`);
  }
}

/**
 * Warn when a reserved flag SHADOWS one of this tool's declared inputs.
 *
 * `lolly chart-creator --width=999 --share` printed a link containing `width=1080`: the
 * flag went to export sizing, the input kept its default, and nothing said so. Eight
 * shipped tools declare a `width`/`height` input and one declares `format`; renaming
 * them would break their URLs, which are a harder contract than this CLI, so the escape
 * hatch is a namespace (`--input.<id>=`) and the collision is announced (contract B7).
 */
export function shadowedInputs(
  params: Record<string, string>,
  manifest: { inputs?: Array<{ id: string; urlKey?: string }> },
): string[] {
  const declared = new Set<string>();
  for (const i of manifest.inputs ?? []) { declared.add(i.id); if (i.urlKey) declared.add(i.urlKey); }
  return Object.keys(params).filter(k => isRunFlag(k) && declared.has(k));
}

/** Whether a spelling is consumed by the shell before tool inputs. */
export function isRunFlag(id: string): boolean {
  return RESERVED.has(id) || CLI_FLAGS.has(id);
}

function inputFlagId(input: { id: string; urlKey?: string }): string {
  return isRunFlag(input.id) || (input.urlKey && isRunFlag(input.urlKey)) ? `input.${input.id}` : input.id;
}

function shellValue(value: string): string {
  return /^[a-zA-Z0-9_./:#=-]+$/.test(value) ? value : "'" + value.replaceAll("'", "'\\''") + "'";
}

/** The flag checks shared by rendering and describe sample verification. */
export function checkRunFlags(
  params: Record<string, string>, manifest: Parameters<typeof warnUnknownFlags>[1],
  opts: Parameters<typeof warnUnknownFlags>[2] = {},
): 'outline' | 'live' | undefined {
  checkReservedParams(params);
  let mode: 'outline' | 'live' | undefined;
  try { mode = textMode(opts.tolerated?.has('text') ? undefined : params.text); }
  catch (error) {
    if (!manifest.inputs?.some(input => input.id === 'text' || input.urlKey === 'text')) throw error;
    const input = manifest.inputs.find(input => input.id === 'text' || input.urlKey === 'text')!;
    throw usageError(`${(error as Error).message} Use lolly ${manifest.id} --input.${input.id}=${shellValue(params.text!)} to set the input.`, 'BAD_FLAG_VALUE');
  }
  warnShadowedInputs(Object.fromEntries(Object.entries(params).filter(([key]) => !opts.tolerated?.has(key))), manifest);
  warnUnknownFlags(params, manifest, opts);
  return mode;
}

/**
 * `lolly run design --document=<design.json|->`: the document's values fill the inputs
 * no flag set, with its authoring keys lowered first (shells/cli/src/authoring.ts). A
 * key that cannot be lowered refuses the run (exit 4) with its JSON pointer.
 */
async function applyDesignDocument(
  path: string,
  manifest: { id: string; inputs?: Array<{ id: string }> },
  values: Record<string, unknown>,
  params: Record<string, string>,
  designSystemFile?: string,
  requestedSize?: import('@lolly-tools/core/size-sets-v1').ResolvedSizeEntryV1,
  host?: HostV1,
): Promise<{ responsive: boolean; storedValues: Record<string, unknown> }> {
  if (manifest.id !== 'design') throw usageError(`--document takes a Design document; "${manifest.id}" takes its inputs as flags.`, 'UNSUPPORTED_FLAG');
  if (!path) throw usageError('--document needs a value: write --document=<design.json|->.', 'MISSING_FLAG_VALUE');
  if (values.boxes !== undefined || params['boxes-data'] !== undefined) throw usageError('--document carries the layers; leave out --boxes and --boxes-data.', 'CONFLICTING_FLAGS');
  if (/\.lolly$/i.test(path)) throw usageError(`--document reads a Design document as JSON; render a .lolly with \`lolly run ${path}\`.`, 'BAD_FLAG_VALUE');
  let text: string;
  if (path === '-') {
    const buf = await readStdin();
    if (!buf.length) throw usageError('--document=- reads the document from stdin, but stdin was empty.', 'EMPTY_STDIN');
    text = buf.toString('utf8');
  } else {
    try { text = await readFile(resolve(process.cwd(), path), 'utf8'); }
    catch (e) { throw usageError(`--document: cannot read "${path}" (${(e as Error).message}).`, 'INPUT_UNREADABLE'); }
  }
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { throw usageError(`--document: ${path === '-' ? 'stdin' : path} is not JSON.`, 'BAD_FLAG_VALUE'); }
  const { lowerDesignDocument, authoringNoteLines, designFieldValues } = await import('./authoring.ts');
  const flowItems = params.rows !== undefined ? await (await import('./flow-rows.ts')).readFlowRows(params.rows, doc) : undefined;
  const relationId = typeof params.relation === 'string' && params.relation.trim() ? params.relation.trim() : undefined;
  const memberId = typeof params.member === 'string' && params.member.trim() ? params.member.trim() : undefined;
  let relationKit: unknown;
  if (relationId) {
    const { loadGuestKitById } = await import('./kit.ts');
    relationKit = (await loadGuestKitById(relationId, params['guests-dir'] || 'guests')) ?? undefined;
  }
  const commonLower = {
    what: '--document',
    file: designSystemFile,
    size: requestedSize,
    ...(flowItems ? { flowItems } : {}),
    ...(memberId ? { member: memberId } : {}),
    ...(relationId ? { relation: relationId } : {}),
    ...(relationKit !== undefined ? { relationKit } : {}),
  };
  const samples = await lowerDesignDocument(doc, { ...commonLower, samplesOnly: true });
  const fields = await designFieldValues(params, samples.inputs);
  const { hasDesignFlow, hasDesignResponsive } = await import('@lolly/engine');
  const responsive = hasDesignResponsive(doc);
  if (responsive && !requestedSize && ['width', 'height', 'w', 'h'].some(key => params[key] !== undefined))
    throw usageError('A responsive document needs both width and height.', 'BAD_FLAG_VALUE');
  // A staged document is lowered again without samplesOnly, so its findings refuse the run.
  const lowered = fields === undefined && !responsive && !hasDesignFlow(doc) ? samples : await lowerDesignDocument(doc, { ...commonLower, fields });
  if (responsive) {
    const { isToolUrl } = await import('@lolly/engine');
    for (const row of lowered.rows) {
      const image = typeof row.image === 'string' ? row.image : row.image && typeof row.image === 'object' ? (row.image as { id?: unknown }).id : undefined;
      if (typeof image !== 'string' || !isToolUrl(image)) continue;
      const rendered = await host?.compose?.renderUrl?.(image, { _stack: ['design'] });
      if (!rendered?.url?.startsWith('data:')) throw refused(`Layer ${row.id}: the tool image could not be rendered.`, 'SIZE_REFUSED');
      row.image = rendered.url;
    }
  }
  const declared = new Set((manifest.inputs ?? []).map(i => i.id));
  for (const [id, value] of Object.entries(lowered.values)) {
    if (declared.has(id) && values[id] === undefined) values[id] = value;
  }
  for (const line of authoringNoteLines(lowered.notes)) note(line);
  note(`✓ Read ${lowered.rows.length} layer${lowered.rows.length === 1 ? '' : 's'} from ${path === '-' ? 'stdin' : path}${lowered.expanded ? ', authoring keys lowered' : ''}`);
  return { responsive, storedValues: lowered.values };
}

function warnShadowedInputs(params: Record<string, string>, manifest: { id: string; inputs?: Array<{ id: string; urlKey?: string }> }): void {
  for (const k of shadowedInputs(params, manifest)) {
    warn('INPUT_SHADOWED',
      `--${k} is a reserved ${CLI_FLAGS.has(k) ? 'CLI' : 'export'} flag AND an input of "${manifest.id}". The value went to the ${CLI_FLAGS.has(k) ? 'CLI' : 'export'}, not to the input. ` +
      `Use --input.${k}=<value> to set the input.`);
  }
}

/**
 * Values from the explicit `--input.<id>=<value>` namespace (contract B7).
 *
 * Coercion goes through the ENGINE's own parser rather than a second implementation
 * here: each value is handed to `parseUrlState` under a synthetic, never-reserved
 * urlKey, so `--input.width=12` coerces exactly as `?width=12` would if `width` were
 * not reserved. One coercion rule, no drift.
 *
 * `--input.<vectorId>.<field>=` needs nothing: a dotted key is never reserved, so the
 * bare `--<vectorId>.<field>=` form already reaches the input.
 */
export function explicitInputValues(
  params: Record<string, string>,
  manifest: { inputs?: Array<{ id: string; urlKey?: string; type?: string }> },
  opts: { rejectUnknown?: boolean; tolerated?: ReadonlySet<string> } = {},
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const byId = new Map((manifest.inputs ?? []).map(i => [i.id, i] as const));
  for (const [key, raw] of Object.entries(params)) {
    if (!key.startsWith('input.')) continue;
    const id = key.slice('input.'.length);
    const spec = byId.get(id);
    // `--input.<vectorId>.<field>=n`: hand the dotted key to the engine verbatim. It is
    // never reserved, so parseUrlState's own vector-field branch resolves it.
    if (!spec && id.includes('.') && byId.has(id.slice(0, id.lastIndexOf('.')))) {
      const { values } = parseUrlState(new URLSearchParams([[id, raw]]).toString(), manifest as Parameters<typeof parseUrlState>[1]);
      Object.assign(out, values);
      continue;
    }
    if (!spec) {
      if (opts.rejectUnknown && !opts.tolerated?.has(key)) {
        throw usageError(`--input.${id} names no input of this tool. Nothing was rendered.`, 'UNKNOWN_INPUT');
      }
      warn('UNKNOWN_INPUT', `--input.${id} names no input of this tool and had no effect.`);
      continue;
    }
    // NOT underscore-prefixed: the `_` prefix is the reserved URL-param namespace
    // (plan 171) and parseUrlState skips such keys before input matching, which
    // silently broke the old `__lollyinput` sentinel. Collision-free by
    // construction either way: the synthetic manifest below holds only this one
    // spec.
    const alias = 'lollyinput';
    const { values } = parseUrlState(new URLSearchParams([[alias, raw]]).toString(), {
      inputs: [{ ...spec, urlKey: alias }],
    } as Parameters<typeof parseUrlState>[1]);
    if (id in values) out[id] = values[id];
  }
  return out;
}

/**
 * Warn about `--flags` that match nothing - no declared input, no `urlKey` alias, no
 * reserved param, no CLI flag. They were silently swallowed, so `--urll=https://…`
 * rendered the tool's defaults and said nothing. A warning, not an error: url-mode is
 * deliberately tolerant of extra params (a share link can carry view state a tool no
 * longer declares), and turning that into an exit-1 would break working links.
 */
export function unknownFlags(
  params: Record<string, string>,
  manifest: { inputs?: Array<{ id: string; urlKey?: string; type?: string; dropToAdd?: unknown }>; render?: { transparentBg?: boolean; convertPaths?: boolean; formats?: string[] } },
): string[] {
  const inputs = manifest.inputs ?? [];
  // The render options the engine adds as inputs (`transparentBg`, `convertPaths`):
  // parseUrlState reads them like declared ones, so they are flags here too.
  const known = new Set<string>(syntheticInputs({ render: manifest.render }).map(i => i.id));
  for (const i of inputs) {
    known.add(i.id);
    if (i.urlKey) known.add(i.urlKey);
    known.add(`${i.id}-data`);          // --<blocks|table|text|longtext>-data=rows.csv|.xlsx
    known.add(`${i.id}-sheet`);         // --<input>-sheet=<name|index> (which .xlsx sheet)
    if (i.type === 'blocks' && i.dropToAdd) {
      known.add(`${i.id}-file`);        // --<blocks>-file=<picture>, repeatable (block-files.ts)
      known.add(`${i.id}-files`);       // --<blocks>-files=<path list|->
      known.add(`${i.id}-from`);        // --<blocks>-from=<brand page>, repeatable (block-files.ts)
      known.add(`${i.id}-surface`);     // --<blocks>-surface=light|dark
    }
  }
  const prefixes = inputs.map(i => `${i.id}.`);   // --<vector>.<field>=<number>
  return Object.keys(params).filter(
    k => !known.has(k) && !RESERVED.has(k) && !CLI_FLAGS.has(k) && !prefixes.some(p => k.startsWith(p))
      // --input.<id>= is the explicit input namespace; explicitInputValues reports the
      // ones that name nothing, with a message that fits what was actually asked for.
      && !k.startsWith('input.') && !k.startsWith('field.'),
  );
}

function warnUnknownFlags(
  params: Record<string, string>,
  manifest: { id: string; inputs?: Array<{ id: string; urlKey?: string }>; render?: { transparentBg?: boolean; convertPaths?: boolean; formats?: string[] } },
  opts: { reject?: boolean; tolerated?: ReadonlySet<string> } = {},
): void {
  const unknown = unknownFlags(params, manifest).filter(k => !opts.tolerated?.has(k));
  if (!unknown.length) return;
  if (opts.reject) {
    throw usageError(
      `${unknown.map(k => `--${k}`).join(', ')} ${unknown.length === 1 ? 'is not an input' : 'are not inputs'} of "${manifest.id}". Nothing was rendered. Run \`lolly describe ${manifest.id}\` to list its inputs.`,
      'UNKNOWN_FLAG',
    );
  }
  warn('UNKNOWN_FLAG',
    `${unknown.map(k => `--${k}`).join(', ')} ${unknown.length === 1 ? 'is not an input' : 'are not inputs'} of "${manifest.id}" ` +
    `and had no effect. Run \`lolly describe ${manifest.id}\` to list its inputs.`);
}

/**
 * Decrypt a `zx=…` share link into the plain query it protects.
 *
 * Throws - never returns the encrypted query - because the alternative is what this
 * shell used to do: `zx` is reserved, parseUrlState ignores it, and the run quietly
 * produced the tool at its DEFAULTS with exit 0. A pipeline cannot tell that apart from
 * the real document. The two failure modes (no password, wrong password) are named
 * separately so the caller knows which it is.
 *
 * Readable params riding alongside `zx` are re-appended after the decoded state, so
 * on-visit flags still apply - the same rule expandQuery and the web shell follow.
 */
export async function decryptLinkQuery(query: string, password: string | undefined, consumesPlainPassword: boolean): Promise<string> {
  const sp = new URLSearchParams(query);
  const token = sp.get(ENC_PARAM) ?? '';
  if (!password) {
    // Exit 6 (AUTH), not a generic failure: a pipeline that can supply a password
    // should be able to tell "I need the password" from "the render broke".
    throw authError(
      'This is a password-protected link (zx=…) and no password was given. ' +
      'Pass --link-password=<password>. Nothing was rendered: without the password the state cannot be read, ' +
      'and rendering the tool at its defaults instead would hand you a different document under the right filename.',
    );
  }
  const decoded = await unpackEncrypted(token, password);
  if (decoded == null) {
    throw authError(
      'Could not open the password-protected link (zx=…): the password is wrong, or the token is truncated or tampered with. ' +
      'Nothing was rendered: falling back to the tool\'s defaults would hand you a different document under the right filename.',
    );
  }
  const extras: string[] = [];
  sp.forEach((v, k) => {
    if (k === ENC_PARAM) return;
    if (consumesPlainPassword && k === 'password') return;   // it was the LINK password, not a PDF lock
    extras.push(v === '' ? encodeURIComponent(k) : `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  });
  return extras.length ? `${decoded}&${extras.join('&')}` : decoded;
}

/**
 * Read one file out of the ACTIVE PROFILE's tools - the single reader every entry
 * point in this shell hands to `loadTool`. It was duplicated inline in two places;
 * `preflight.ts` needed a third, and three copies of a path join is how one of them
 * ends up reading a different tree. The join itself is gone: a tool lives in its pack
 * (community/, brands/*), so the resolver answers where, and the ENOENT a missing
 * tool used to raise is raised by the reader (loadToolOrThrow below reads its code).
 */
export async function readToolFile(path: string): Promise<string> {
  return readToolText(path);
}

// Load a tool, turning a missing tool dir (ENOENT on tool.json) into a clean, THROWN
// error (not a process.exit) - so a batch loop can catch a bad-toolId row, honour
// --keep-going, and still print its summary, while the single-run path's top-level
// catch prints the same message and exits 1 as before. The substituted message hides
// the internal absolute path + errno the raw readFile ENOENT would leak.
export async function loadToolOrThrow(toolId: string, fetchFile: (path: string) => Promise<string>, opts: { lang?: Lang; trustClass?: import('../../../engine/src/loader.ts').ToolTrustClass } = {}) {
  try {
    return await loadTool(toolId, fetchFile, opts);
  } catch (e) {
    if ((e as { code?: string })?.code === 'ENOENT') {
      // Exit 2 (USAGE): a tool id that does not exist is a wrong invocation, not a
      // failed render - a CI loop must be able to tell them apart (contract section 5.1).
      throw usageError(`Tool not found: ${toolId}. Run \`lolly list\` to list tools.`, 'UNKNOWN_TOOL');
    }
    throw e;
  }
}

/**
 * Read + parse a `--user-profile=path.json` file.
 *
 * A missing or unparseable file is a USAGE ERROR (exit 2), not a warning (contract B2).
 * It used to warn and render anyway, which shipped assets with every `bindToProfile`
 * field unfilled - the name, the email, the role all quietly blank, in a file that
 * looks finished. If you named a profile, you meant it.
 */
export async function readProfile(profilePath: string | undefined): Promise<Profile> {
  if (!profilePath) return {};
  let raw: string;
  try {
    raw = await readFile(resolve(process.cwd(), profilePath), 'utf8');
  } catch (e) {
    throw usageError(
      `Could not read the profile file "${profilePath}" (${(e as Error).message}). Nothing was rendered: ` +
      'continuing without it would silently leave every bindToProfile field empty.',
      'PROFILE_UNREADABLE',
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw usageError(`The profile file "${profilePath}" is not valid JSON (${(e as Error).message}).`, 'PROFILE_INVALID');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw usageError(`The profile file "${profilePath}" must contain a JSON object.`, 'PROFILE_INVALID');
  }
  return parsed as Profile;
}

// Every issuer/label string on a dropped card is attacker-controlled bytes. Strip
// control characters (incl. ESC) before printing - the same threat class, and the
// same scrub, as the credential strings in validate.ts (a crafted card must not
// inject ANSI that forges a confirmation line).
const scrubCtl = cleanControlChars;

/**
 * Read + validate a `--rate-card=path.json` file, and print ONE confirmation line.
 *
 * Named `--rate-card`, never `--rate`/`--rates` - url-mode's reserved `profile` already
 * collides between `--profile` (the user-profile JSON) and `--press-profile` (the CMYK
 * condition); a third overloaded word is exactly the trip hazard docs/cli-rendering.md describes.
 *
 * Unlike `--user-profile`, a missing/invalid/refused card WARNS and CONTINUES: the card
 * is not required to render, and this phase only LOADS and validates it - the cost output
 * is a later phase. On success it prints the issuer's own claim as REPORTED SPEECH, the
 * digest, and a priced-line COUNT. Nothing money-shaped: no rate, no currency figure,
 * no total. A number Lolly made up and presented as money is worse than showing nothing.
 */
async function loadRateCardCli(cardPath: string | undefined): Promise<void> {
  if (!cardPath) return;
  let bytes: Buffer;
  try {
    bytes = await readFile(resolve(process.cwd(), cardPath));
  } catch (e) {
    warn('RATE_CARD_UNREADABLE',
      `Could not read the rate card "${cardPath}" (${(e as Error).message}). Continuing without it.`);
    return;
  }
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const card = parseRateCard(bytes, digest, validateRateCard);
  if (isRateCardError(card)) {
    const why = card.error === 'no-priced-lines'
      ? 'it validates but has no priced lines, so nothing can be costed with it'
      : card.error === 'example-card'
        ? 'it is the shipped example - copy it and type your printer’s own rates'
        : 'it is not a rate card this can read';
    warn('RATE_CARD_REFUSED',
      `The rate card "${cardPath}" was refused (${card.error}): ${why}. Continuing without it.`);
    return;
  }
  // One confirmation line. Priced = lines with a usable numeric rate (the rest are
  // "counted only"); a COUNT, never a currency figure.
  const priced = card.lines.filter((l) => !l.disabled).length;
  const claimed = [card.issuer?.name, card.issuer?.issued].filter(Boolean).map(scrubCtl).join(', ');
  const said = claimed ? `The file says: ${claimed} (Lolly has not verified this). ` : '';
  note(`✓ Rate card loaded - ${said}${digest} · prices ${priced} of ${card.lines.length} lines. ` +
    'No prices are computed in this run.');
}

// True when the tool captures a live URL (url-shot) - its export drives Chromium
// straight at the page, bypassing the DOM export path. Mirrors the TUI's isCaptureTool.
function isCaptureTool(manifest: { capabilities?: string[] }): boolean {
  return (manifest.capabilities ?? []).includes('capture');
}

// Infer an export format from an --output filename's extension, but only when it
// names a format the tool actually declares - otherwise return null so the
// caller falls back to formats[0]. (.jpeg normalises to the canonical 'jpg'.)
/**
 * `jpg` and `jpeg` are ONE format with two spellings, and the catalog is split down the
 * middle (28 manifests declare `jpg`, 6 declare `jpeg`). Without this, `--export=jpg`
 * exited 2 on `qr-code` and `--export=jpeg` exited 2 on `d3` - the same flag succeeding
 * or failing depending on which tool you named, with `--help` advertising only `jpg` and
 * the docs advertising both. `--output=x.jpeg` already resolved the synonym, so the two
 * halves of one shell disagreed too.
 *
 * The alias resolves to the tool's OWN declared spelling, so nothing downstream (the
 * format gate, the raster tier, the format-byte sniff) has to learn about it. An
 * asymmetric alias is a name, and names freeze at GA - this is the window.
 */
export function resolveJpegSynonym(format: string, formats: readonly string[]): string {
  const f = format.toLowerCase();
  if (formats.includes(format)) return format;
  const alias = f === 'jpeg' ? 'jpg' : f === 'jpg' ? 'jpeg' : null;
  return alias && formats.includes(alias) ? alias : format;
}

export function formatFromOutput(path: string, formats: string[]): string | null {
  const ext = extname(path).slice(1).toLowerCase();
  if (!ext) return null;
  // Match against the tool's declared formats, tolerating the jpg/jpeg synonym split
  // (some tools declare 'jpeg', others 'jpg'). Prefer the exact declared spelling, so
  // e.g. `--output=x.jpeg` on a tool that declares 'jpeg' picks jpeg (not a silent SVG
  // fallback), and on a tool that declares 'jpg' picks jpg.
  if (formats.includes(ext)) return ext;
  const alias = ext === 'jpeg' ? 'jpg' : ext === 'jpg' ? 'jpeg' : null;
  if (alias && formats.includes(alias)) return alias;
  // The pro float formats are never declared per tool (see the format gate above), so
  // `--output=poster.exr` has to be honoured off the extension alone or it would
  // silently fall back to formats[0] and write an SVG into a .exr file.
  if (DEEP_FORMATS.includes(ext as never)) return ext;
  return null;
}

// Extension → MIME for a file-typed input loaded from disk. The hook can read
// the real bytes; this is the declared type the FileRef carries (best-effort).
function mimeForFile(path: string): string {
  switch (extname(path).toLowerCase()) {
    case '.jpg': case '.jpeg': return 'image/jpeg';
    case '.jxl': return 'image/jxl';
    case '.png':  return 'image/png';
    case '.webp': return 'image/webp';
    case '.gif':  return 'image/gif';
    case '.svg':  return 'image/svg+xml';
    case '.heic': return 'image/heic';
    case '.tif': case '.tiff': return 'image/tiff';
    case '.pdf':  return 'application/pdf';
    case '.json': return 'application/json';
    default: return 'application/octet-stream';
  }
}

/** One tool as `list --json` reports it: what it is, and whether it runs HERE. */
export interface ToolListing {
  id: string;
  name: string;
  description?: string;
  status: string;
  category?: string;
  formats: string[];
  capabilities: string[];
  /** Capabilities this shell cannot provide. Non-empty means `run` exits 3. */
  unmetCapabilities: string[];
  /** Declared formats this shell can produce with no browser. */
  nativeFormats: string[];
  /**
   * Can this installation run the tool at all? False when a capability is unmet - the
   * honest pre-flight answer for an agent, so it never has to learn it from an exit 3.
   * A tool with no native format is still `true`: the browser tier may be present, and
   * `environment.tiers.browser` says whether it is.
   */
  runnableHere: boolean;
}

export async function listToolsCli(opts: { json?: boolean; query?: string; limit?: number } = {}): Promise<void> {
  const indexPath = catalogFile('tools/index.json');
  const index = JSON.parse(await readFile(indexPath, 'utf8')) as {
    tools: Array<{ id: string; status: string; name: string; description?: string; category?: string; formats?: string[] }>;
  };
  const query = opts.query?.trim().toLowerCase();
  const matches = index.tools.filter((t) => {
    if (!query) return true;
    const hay = `${t.id} ${t.name} ${t.description ?? ''} ${t.category ?? ''} ${(t.formats ?? []).join(' ')}`.toLowerCase();
    return query.split(/\s+/).every(token => hay.includes(token));
  });
  let selected = matches;
  if (opts.limit !== undefined) {
    if (!Number.isInteger(opts.limit) || opts.limit < 1 || opts.limit > 100) {
      throw usageError('--limit must be an integer from 1 to 100.', 'INVALID_LIMIT');
    }
    selected = matches.slice(0, opts.limit);
  }
  if (!opts.json) {
    process.stdout.write(`Available tools${query ? ` matching "${opts.query}"` : ''} - ${selected.length}${opts.limit !== undefined ? ` of ${matches.length}` : ''}:\n`);
    for (const t of selected) {
      process.stdout.write(`  ${t.id.padEnd(20)} [${t.status}] ${t.description ?? t.name}\n`);
    }
    return;
  }

  // The machine listing carries the manifest's `capabilities`, which the generated
  // index does not, so each manifest is read. A missing/unreadable one degrades to
  // "no declared capabilities" rather than failing the whole listing: `list` is how an
  // agent discovers the catalog, and one broken tool must not blind it to the rest.
  const { NODE_FORMATS } = await import('@lolly-tools/node-shell/raster');
  const { describeEnvironment, formatReadiness } = await import('./environment.ts');
  const environment = await describeEnvironment();
  const tools: ToolListing[] = await Promise.all(selected.map(async (t) => {
    let capabilities: string[] = [];
    let formats = t.formats ?? [];
    try {
      const m = readToolManifest(t.id) as {
        capabilities?: string[]; render?: { formats?: string[] };
      };
      capabilities = m.capabilities ?? [];
      formats = m.render?.formats ?? formats;
    } catch { /* index-derived facts only */ }
    const unmet = unmetCapabilities({ capabilities });
    return {
      id: t.id,
      name: t.name,
      ...(t.description ? { description: t.description } : {}),
      status: t.status,
      ...(t.category ? { category: t.category } : {}),
      formats,
      capabilities,
      unmetCapabilities: unmet,
      nativeFormats: formats.filter(f => NODE_FORMATS.includes(f.toLowerCase()) || t.id === 'design' && f.toLowerCase() === 'pdf'),
      runnableHere: unmet.length === 0,
      readiness: formatReadiness(formats, environment, formats.filter(f => NODE_FORMATS.includes(f.toLowerCase()) || t.id === 'design' && f.toLowerCase() === 'pdf')),
    };
  }));

  const { emitResult } = await import('./envelope.ts');
  await emitResult({
    tools,
    ...(query ? { query: opts.query } : {}),
    ...(opts.limit !== undefined ? { limit: opts.limit, total: matches.length } : {}),
    environment,
  });
}

/**
 * List catalog assets - the discovery half of "use the catalog as an input". An
 * `asset`-type input already accepts any of these ids (the engine resolves them), but
 * nothing surfaced the ids; this does. Optional substring query (id/name/tags) and a
 * `--type=` filter (raster/vector/lottie/palette/tokens/font/audio/video).
 */
export async function listAssetsCli(query?: string, opts: { type?: string; json?: boolean } = {}): Promise<void> {
  // The MERGED listing: the brand catalog's assets plus every shared asset root's, so
  // a pack mounted once outside the brands (an emoji pack, plan 252) is discoverable
  // whichever profile is active.
  const index = readAssetIndex() as {
    assets: Array<{ id: string; name?: string; type: string; tags?: string[] }>;
  };
  const q = (query ?? '').trim().toLowerCase();
  const type = opts.type?.trim().toLowerCase();
  // A `--type=` no asset in this catalog has is a USAGE error, not "0 of 428". A typo'd
  // filter returning an empty list and exit 0 is the silent-wrong-answer class: a script
  // doing `lolly assets --type=rastor --json | jq '.result.assets[].id'` would emit
  // nothing and carry on. The known set is derived from the catalog, not hard-coded,
  // because a brand pack may ship types this shell has never heard of.
  if (type) {
    const known = [...new Set(index.assets.map(a => a.type.toLowerCase()))].sort();
    if (!known.includes(type)) {
      throw usageError(`No catalog asset has type "${opts.type}". This catalog has: ${known.join(', ')}.`, 'UNKNOWN_ASSET_TYPE');
    }
  }
  const matches = index.assets.filter(a => {
    if (type && a.type.toLowerCase() !== type) return false;
    if (!q) return true;
    const hay = `${a.id} ${a.name ?? ''} ${(a.tags ?? []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });
  if (opts.json) {
    const { emitResult } = await import('./envelope.ts');
    // `total` and the echoed query are part of the answer: a filtered listing that
    // returns nothing is different from a catalog that has nothing.
    await emitResult({
      assets: matches,
      total: index.assets.length,
      ...(q ? { query } : {}),
      ...(type ? { type } : {}),
    });
    return;
  }
  const width = Math.min(48, matches.reduce((w, a) => Math.max(w, a.id.length), 0));
  process.stdout.write(
    `Catalog assets${type ? ` [${type}]` : ''}${q ? ` matching "${query}"` : ''} - ${matches.length} of ${index.assets.length}:\n`,
  );
  for (const a of matches) {
    process.stdout.write(`  ${a.id.padEnd(width)}  ${`(${a.type})`.padEnd(10)} ${a.name ?? ''}\n`);
  }
  process.stdout.write(
    `\nUse any id as an asset input, e.g.  lolly asset-export --src=${matches[0]?.id ?? '<id>'} --export=png\n`,
  );
}

export async function showToolInputsCli(toolId: string, opts: { lang?: Lang; json?: boolean; full?: boolean } = {}): Promise<void> {
  const tool = await loadToolOrThrow(toolId, readToolFile, opts);
  if (opts.json) {
    await describeToolJson(tool.manifest as DescribableManifest);
    return;
  }
  process.stdout.write(`${tool.manifest.name} (${tool.manifest.id} v${tool.manifest.version})\n`);
  process.stdout.write(`Status: ${tool.manifest.status}\n`);
  process.stdout.write(`Formats: ${tool.manifest.render.formats.join(', ')}\n`);
  const allInputs = tool.manifest.inputs ?? [];
  const exampleInput = allInputs.find(i => i.required)
    ?? allInputs.find(i => !i.showIf && ['url', 'text', 'longtext', 'color', 'number'].includes(i.type));
  const exampleValue = exampleInput
    ? exampleInput.type === 'url' ? 'https://example.com'
      : exampleInput.type === 'color' ? '#7c3aed'
        : exampleInput.type === 'number' ? String(exampleInput.default ?? 1)
          : exampleInput.type === 'file' || exampleInput.type === 'asset' ? './input-file'
            : String(exampleInput.default || 'Hello')
    : '';
  const exampleFlag = exampleInput
    ? ` --${inputFlagId(exampleInput)}=${shellValue(exampleValue)}`
    : '';
  const format = tool.manifest.render.formats.includes('svg') ? 'svg' : tool.manifest.render.formats[0];
  // A tool that takes dropped pictures is tried with pictures (block-files.ts).
  const dropInputs = allInputs.filter(i => i.type === 'blocks' && (i as { dropToAdd?: unknown }).dropToAdd);
  const tryArgs = dropInputs.length === 1 ? ' pictures/*.png' : exampleFlag;
  process.stdout.write(`\nTry it:\n  lolly ${tool.manifest.id}${tryArgs} --output=${tool.manifest.id}.${format}\n\n`);

  // A tool whose render settings follow one input (`render.when`) gates the inputs of
  // each mode on that input. One gated on that alone, at the value the tool opens
  // with, is listed as it was before the tool had modes.
  const modeId = tool.manifest.render.when?.input;
  const modeOpensAt = modeId ? allInputs.find(i => i.id === modeId)?.default : undefined;
  const openGate = (i: typeof allInputs[number]): boolean => !!modeId && !!i.showIf && Object.keys(i.showIf).length === 1
    && Object.hasOwn(i.showIf, modeId) && matchesShowIf(i.showIf, { [modeId]: modeOpensAt });
  const essentials = allInputs.filter(i => i.required || !i.showIf || openGate(i)).slice(0, 8);
  const shown = opts.full ? allInputs : essentials;
  // Keep the long-standing `Inputs:` anchor for docs and shell parsers; the
  // human count/detail follows it instead of replacing it.
  process.stdout.write(opts.full || shown.length === allInputs.length
    ? `Inputs: ${allInputs.length}\n`
    : `Inputs: ${shown.length} essentials of ${allInputs.length}\n`);
  for (const i of shown) {
    const req = i.required ? ' [required]' : '';
    const def = i.default !== undefined ? ` (default: ${JSON.stringify(i.default)})` : '';
    process.stdout.write(`  --${inputFlagId(i)}=<${i.type}>${req}${def}\n`);
    if (i.help) process.stdout.write(`      ${i.help}\n`);
    const hint = syntaxHint(i.id, i.type, (i as { dropToAdd?: unknown }).dropToAdd);
    if (hint) process.stdout.write(`      ↳ ${hint}\n`);
  }
  if (!opts.full && shown.length < allInputs.length) {
    process.stdout.write(`\n${allInputs.length - shown.length} more inputs: lolly describe ${tool.manifest.id} --all\n`);
  }
}

/** The manifest slice `describe --json` reports (kept structural, like the rest of run.ts). */
interface DescribableManifest {
  id: string;
  name: string;
  version: string;
  status: string;
  description?: string;
  capabilities?: string[];
  hooks?: Record<string, unknown> | null;
  inputs: Array<{ id: string; type: string; urlKey?: string }>;
  render: { formats: string[]; width?: number; height?: number };
}

/**
 * `describe <tool> --json` - the machine half of the tool schema, and the thing an
 * agent needs to build an invocation without guessing.
 *
 * Each input is its DECLARED spec (the manifest is the source of truth for input
 * semantics - inventing a second shape here is how the web shell and the CLI would
 * drift) plus three computed facts the manifest cannot know:
 *
 *   • `flag` - the actual CLI spelling. For the nine shipped inputs whose id collides
 *     with a reserved export param (`width`, `height`, `format`), that is
 *     `--input.<id>=`, not `--<id>=`, and an agent reading `--width` off the manifest
 *     would silently set the export size instead of the input (contract B7).
 *   • `urlParam` - the compact `urlKey` alias when the tool declares one.
 *   • `syntax` - how the non-scalar types are expressed on a command line.
 */
async function describeToolJson(manifest: DescribableManifest): Promise<void> {
  const unmet = unmetCapabilities(manifest);
  const inputs = (manifest.inputs ?? []).map(i => {
    const shadowed = isRunFlag(i.id) || (i.urlKey ? isRunFlag(i.urlKey) : false);
    const syntax = syntaxHint(i.id, i.type, (i as { dropToAdd?: unknown }).dropToAdd);
    return {
      ...i,
      flag: shadowed ? `--input.${i.id}=` : `--${i.id}=`,
      ...(shadowed ? { shadowedByReservedParam: true } : {}),
      ...(i.urlKey ? { urlParam: i.urlKey } : {}),
      ...(syntax ? { syntax } : {}),
    };
  });
  const { emitResult } = await import('./envelope.ts');
  await emitResult({
    tool: {
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      status: manifest.status,
      ...(manifest.description ? { description: manifest.description } : {}),
      formats: manifest.render.formats,
      ...(manifest.render.width ? { width: manifest.render.width } : {}),
      ...(manifest.render.height ? { height: manifest.render.height } : {}),
      capabilities: manifest.capabilities ?? [],
      nativeFormats: manifest.render.formats.filter(f => NODE_FORMATS.includes(f.toLowerCase()) || manifest.id === 'design' && f.toLowerCase() === 'pdf'),
      unmetCapabilities: unmet,
      runnableHere: unmet.length === 0,
      // An experimental tool watermarks every export (the engine forces it). A script
      // that would ship the output needs to know that BEFORE it renders.
      watermarked: manifest.status === 'experimental',
    },
    inputs,
  });
}

/** URL-mode syntax hint for the non-scalar input types, so the CLI's `<tool>` help
 *  explains how to actually express them (the forms are otherwise undocumented). */
function syntaxHint(id: string, type: string, dropToAdd?: unknown): string {
  switch (type) {
    case 'asset':   return 'a catalog id (see `lolly assets`), a local image file, or a lolly.tools tool URL';
    case 'blocks':  return `a JSON array --${id}='[{…}]', tilde rows --${id}='label,val,#hex~…', or a data file --${id}-data=rows.csv`
      // A list that takes dropped pictures takes local files too (block-files.ts).
      + (dropToAdd ? `; or pictures, one row each: files after the tool id, --${id}-file=<picture> (repeat it) or --${id}-files=<paths.txt|->; or a logo from a published brand page: --${id}-from=<address|folder>` : '');
    case 'vector':  return `one flag per field, e.g. --${id}.<field>=<number>`;
    case 'file':    return 'a path to your file (read locally, never uploaded)';
    case 'color':   return '#RRGGBB (the # is optional) or a token path';
    case 'boolean': return `bare --${id} = true; --${id}=false to unset`;
    default:        return '';
  }
}
