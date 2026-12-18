// SPDX-License-Identifier: MPL-2.0
import { createTextReport } from '@lolly/engine';
/**
 * CLI implementation of the v1 capability bridge.
 *
 * The CLI runs in Node with a jsdom DOM. Storage is in-memory only (each
 * CLI invocation is ephemeral). Assets are read from the catalog on disk.
 *
 * The point of this file is to demonstrate that the SAME engine, hooks, and
 * tools work against a completely different bridge implementation. No tool
 * changes were needed.
 */

import { scopedTokenOptions, tokenAxesOf, tokenFamily, brandLeadVars } from '../../../engine/src/token-context.ts';
import { tokenRulesOf } from '../../../engine/src/brand-rules.ts';
import { isJxl } from '../../../engine/src/jxl.ts';
import { prepareJxlAsset } from '@lolly-tools/node-shell/jxl-asset';
import { readFile } from 'node:fs/promises';
import { assetBytes, decodeDataUrl } from '@lolly-tools/node-shell/asset-bytes';
import { fetchPublicBytes, MAX_PUBLIC_ASSET_BYTES, PUBLIC_IMAGE_TYPES } from '@lolly-tools/node-shell/public-http';
// The .penpot archive's zip step (plans/178). fflate is already this shell's zip codec
// (the pptx read path uses it); the engine hands back entries and the caller zips them,
// exactly the split the web shell's lib/zip.ts sits on.
import { zipSync } from 'fflate';
import { buildCmykPaletteMap, parseDimension, toCssLength, toCssPx, toPixels, canvasSizeOf, loadTool, createRuntime, emitEmf, emitEps, emitDxf, emitWmf, gzip, svgToPenpotDoc, imageToPenpotDoc, buildPenpotEntries, markToolComponents, imageDimensions, penpotUuid, PENPOT_MIME, parseToolUrl, buildEmbedUrl, parseUrlState, expandQuery, RESERVED, assertComposeStack, parseThemedAssetId, applyIconTheme, parseIconThemesDoc, parseTreatedAssetId, parsePhotoTreatmentsDoc, wrapRasterWithTreatment, inspectTokenDocument, tokenSelectionKey, createTokenSet, colorToHex, isAlias, makeColorApi, makeGeomApi, makeConnectorsApi, isZzfxmRef, parseZzfxmRef, formatZzfxmRef, embedC2pa, C2PA_FORMATS, exportActionSteps, ENGINE_VERSION, collectIngredients, applyPinnedAssets, DESIGN_VERSION_LATEST, pickHeadAssetId, readVersionIndex, resolveDesignVersion, versionAssetId, readDesignSystemIdentity, readRecordedBrandPage, withoutRecordedBrandPage, SHIPPED_DESIGN_SYSTEM_ID, injectSvgMeta } from '@lolly/engine';
import type { CmykPaletteOptions, SeparateRgb } from '@lolly/engine';
import { pressSeparationFor } from '@lolly-tools/node-shell/press-separation-node';
import { isRasterPhotoLook, parseLutText, photoLookCacheKey, photoLookThemeKey, resolvePhotoLook, type GradeLut, type PhotoTreatment } from '@lolly/engine';
import { colourwaySurfaceIconThemes, colourwayPhotoTreatments } from '@lolly/engine';
import type {
  HostV1, Profile, AssetsAPI, AssetRef, AssetQuery, ExportOpts,
  StateEntry, ComposeSpec, ExportFormat, TokenSet, TokenResolveOptions, C2paSignOpts, DesignSystemSummary,
} from '@lolly-tools/core/host-v1';
// Deep image encoders (v1.100 host.codec) - off the @lolly/engine barrel by
// design, imported deep-relative like node-shell/raster.ts does for packExr.
// PDF metadata inspect/strip is pure pdf-lib (no DOM), so the lean node CLI
// shares ONE implementation with the web shell rather than duplicating it. It
// used to live in shells/web and be imported across the submodule boundary;
// plans/202 WP1.1 moved it here and left the web file as a re-export. RELATIVE
// import for the same MCP-bundle reason as repo-root below.
import { createPdfAPI } from '@lolly-tools/node-shell/pdf';
// PPTX inspect/rebrand is engine primitives + fflate (plain JS) with the XML
// parser injected, so the CLI shares one impl with the web shell and supplies
// jsdom's DOMParser. RELATIVE import on purpose, same reason as repo-root below:
// this file is inlined into the Vercel MCP function by scripts/build-mcp-fn.ts,
// whose esbuild config leaves bare package specifiers external, so a
// `@lolly-tools/node-shell/pptx` import would dangle in the bundle.
import { createPptxAPI } from '@lolly-tools/node-shell/pptx';
// host.net allowlisted fetch is DOM-free too (global fetch + TransformStream, both
// Node ≥18 globals), so every shell builds it from one module - the prefix-match
// rules and the 64 MB counting-stream cap can never drift. RELATIVE for the same
// MCP-bundle reason as above.
import { createNetAPI, matchesNetworkUrl } from '@lolly-tools/node-shell/net';
// SVG→EMF IR walk is DOM-light (attribute reads), so it runs under jsdom for
// native-SVG tools - the same "no layout engine" constraint as the svg branch.
// Moved out of shells/web by plans/202 WP1.1; RELATIVE for the MCP-bundle reason.
// The walk shapes <text> itself and takes the font resolver as an argument: the
// web shell injects its IndexedDB/document.fonts registry, and `cliResolveFont`
// below is this shell's equivalent over host.text's headless registry. It is NOT
// optional here - EPS, DXF, WMF and `--text=outline` EMF have no <text> fallback,
// so with no resolver every run reads as an unresolvable family and the export
// throws (which is what the byte-pinned goldens in tests/cli-export-golden.test.ts
// caught).
import { svgDomToIr } from '@lolly-tools/node-shell/svg-ir';
import { drawnRootSvg } from '@lolly-tools/node-shell/raster';
import { materializeSvgVariables } from '../../../packages/node-shell/src/svg-css.ts';
import type { SvgIrFont } from '@lolly-tools/node-shell/svg-ir';
import type { FontStyleSlice } from '@lolly-tools/node-shell/text-svg';

// Repo root holding catalog/ - the shared resolver (LOLLY_ROOT → marker walk → cwd;
// see packages/node-shell/src/repo-root.ts for why a fixed `../../..` can't work in
// the bundled Vercel function). RELATIVE import on purpose: this file is inlined into
// that function by scripts/build-mcp-fn.ts, whose esbuild config leaves bare package
// specifiers external - a `@lolly-tools/node-shell` import would dangle in the bundle.
import { repoRoot } from '@lolly-tools/node-shell/repo-root';
// Where the active profile's tools and catalog are - the resolver that replaced the
// repo-root tools/ and catalog/ views.
import {
  contentUrlFile, readAssetIndex, readToolText,
} from '@lolly-tools/node-shell/content-roots';
import { parseToolAssetId } from '@lolly-tools/node-shell/tool-asset-id';
// host.text (HarfBuzz text-to-path). RELATIVE for the same reason as repo-root above - 
// this file is inlined into the Vercel MCP function, where a bare @lolly-tools/node-shell
// specifier would dangle. Lazily loads its WASM on first shape, so attaching it is free.
import { createNodeTextAPI } from '@lolly-tools/node-shell/text';
// host.audio (WAV/ZzFXM decode + the engine's frame analysis). RELATIVE for the same
// MCP-bundle reason; it pulls no codec and no WASM, so attaching it is free.
import { createNodeAudioAPI, type ComputedAudioFailure, type ComputedAudioRun, type RondoBudget, type RondoCaps } from '@lolly-tools/node-shell/audio';
import { RONDO_ASSET_FORMAT, isRondoShareLink, rondoFromBytes, rondoFromShareLink, rondoSourceBytes, type RondoSourceV1 } from '@lolly/engine';
// url-shot page capture (scoped Chromium). RELATIVE for the MCP bundle; its browser is
// lazy-loaded, so importing it costs nothing until a capture actually runs.
import { captureUrl } from '@lolly-tools/node-shell/url-capture';
// host.images (decode/resize/encode via sharp). RELATIVE for the same MCP-bundle reason;
// it resolves sharp lazily and returns null when it isn't installed, so importing it is
// free and a lean install simply leaves host.images undefined.
import { createNodeImagesAPI } from '@lolly-tools/node-shell/images';
// The on-device ML utilities (upscale / matte / OCR over onnxruntime-node + sharp).
// RELATIVE for the same MCP-bundle reason; each factory is a require.resolve probe and
// the runtimes load on first use, so importing them costs nothing.
import {
  createNodeMatteAPI, createNodeOcrAPI, createNodeUpscaleAPI,
} from '@lolly-tools/node-shell/ml';
// pdf.redact/pdf.pages + host.raster, over @napi-rs/canvas. Same conditional-attach
// stance as images.ts: the import is free, the native module loads lazily, and both
// factories return null on a lean install so the capability stays honestly absent.
import { createNodePdfRedact } from '@lolly-tools/node-shell/pdf-redact';
import { createNodeRasterAPI, pixelWorkCount } from '@lolly-tools/node-shell/canvas';
import { acceptRefusals, admitForResvg, dedupeRefusals, earlyStop, readLayout, ResvgRefusedError, routeRefusals, type ResvgRefusal, type SvgPlacement, type ToolRouteFact } from '@lolly-tools/node-shell/resvg-admission';
import type { DecodeLimits } from '@lolly-tools/node-shell/canvas';
// host.speech (Kokoro TTS + Whisper transcription). RELATIVE for the same MCP-bundle
// reason; it resolves transformers.js lazily and returns null when the runtime is
// absent, so importing it costs nothing and a lean install leaves host.speech undefined.
import { createNodeSpeechAPI } from '@lolly-tools/node-shell/speech';
import { createNodeScanAPI } from '@lolly-tools/node-shell/scan';
// LOLLY_STATE_DIR resolution (shared with the TUI). RELATIVE for the MCP-bundle reason.
import { resolveStateDir } from '@lolly-tools/node-shell/state-dir';
// The saved-session files on this machine, in the layout the desktop app writes
// (plans/202 WP3.1). Same relative-import reason.
import {
  deleteSessionRecord, listSessionSlots, loadSessionData, writeSessionRecord,
  type SessionData,
} from '@lolly-tools/node-shell/session-store';
import { activeNodeDesignSystem, readActiveDesignSystemTokens } from '@lolly-tools/node-shell/design-systems';
// Text-as-paths on the svg branch (contract section 6a). Local to this shell: it resolves
// fonts through host.text's headless registry, not the web shell's fetching one.
import { familyStack, numericWeight, outlineSvgText } from './svg-outline.ts';
import { nodeFillChain } from '@lolly-tools/node-shell/fallback-fonts-node';
import { fillNotice, type FillUse } from '@lolly-tools/node-shell/fallback-fonts';
import { fontStandInOf } from '@lolly-tools/node-shell/text-report-emission';
import { unavailableHere } from './exit-codes.ts';
import { cliAudioFailureReporter, cliAudioRunReporter } from './song-report.ts';
const REPO_ROOT = repoRoot();

/**
 * The font resolver `svgDomToIr` outlines a run with, over host.text's headless
 * registry. Cascade order is a browser's: the first named family that resolves to
 * a real sfnt wins, and a generic keyword is skipped rather than looked up as a
 * family name - the same rule svg-outline.ts applies on the svg branch, so the two
 * text paths in this shell pick the same face for the same run.
 *
 * Returns null when nothing resolves. The vector formats treat that as fatal and
 * say which family failed; no substitute face is ever chosen, because outlining a
 * run in whatever font is on disk would bake a design nobody picked into a file
 * that then looks authoritative.
 */
function cliResolveFont(host: HostV1, onFill?: (uses: FillUse[]) => void): (style: FontStyleSlice, text: string, at?: Element) => Promise<SvgIrFont | null> {
  return async (style, runText, at) => {
    const text = host.text;
    if (!text?.fontUrl) return null;
    const weight = numericWeight(style.fontWeight ?? null);
    const italic = /italic|oblique/i.test(style.fontStyle ?? '');
    const families = familyStack(style.fontFamily ?? null).filter((family) => !/^(sans-serif|serif|monospace|cursive|fantasy|system-ui)$/i.test(family));
    for (let i = 0; i < families.length; i++) {
      const font = await text.fontUrl(families[i]!, { weight, italic });
      if (!font) continue;
      // Characters the family cannot draw take the later families of the stack, then a
      // fallback font for the script, so these formats can outline them too. A family with
      // no file that a font row gives a stand-in for says which face drew (plan 376).
      const standIn = fontStandInOf(font);
      const face = { family: families[i]! };
      if (!text.characters) return { ...font, face, ...(standIn ? { standIn } : {}) };
      const later = async function* () { for (const fam of families.slice(i + 1)) { const f = await text.fontUrl!(fam, { weight, italic }); if (f) yield { face: { family: fam }, fontUrl: f.url, ...(f.variations ? { variations: f.variations } : {}) }; } };
      const laterFaces: Array<{ fontUrl: string; variations?: string[]; face?: { family: string } }> = [];
      if (!/^\p{ASCII}*$/u.test(runText)) for await (const f of later()) laterFaces.push(f);
      // The run's element and its document choose between the Chinese, Japanese and Korean fonts.
      const place = { at: at ?? null, document: at?.ownerDocument?.body ?? at?.ownerDocument?.documentElement ?? null };
      const fill = await nodeFillChain((url) => text.characters!(url), [{ fontUrl: font.url, ...(font.variations ? { variations: font.variations } : {}) }], laterFaces, runText, { weight, italic, place });
      if (!fill) return { ...font, face, ...(standIn ? { standIn } : {}) };
      onFill?.(fill.uses);
      return { ...font, face, ...(standIn ? { standIn } : {}), fallbacks: fill.fallbacks.map(f => ({ ...f, face: f.face ?? laterFaces.find(l => l.fontUrl === f.fontUrl)?.face })) };
    }
    return null;
  };
}

/**
 * Capabilities THIS shell can actually fulfil - the CLI's answer to the web shell's
 * PROVIDED_CAPABILITIES (shells/web/src/bridge/capabilities-provided.ts), which the
 * gallery uses to disable tools it cannot run. The CLI never declared its set at all,
 * so a `screen`/`microphone` tool rendered a misleading placeholder and exited 0
 * instead of refusing (contract B11).
 *
 * What is in and why:
 *   • network - host.net, allowlisted per manifest.
 *   • wasm - host.text's HarfBuzz WASM loads in Node.
 *   • compose - host.compose renders child tools in-process.
 *   • capture - host.capture.page drives the scoped Chromium. Present even when no
 *                browser is installed: that is a "not installed HERE yet" (exit 3 with
 *                `lolly install-browser`), not "this shell cannot do it".
 * What is out: clipboard (throws by design, section 4.4), camera/microphone/screen (no
 * device access in a headless process, and shelling out to one is a non-goal),
 * ffmpeg (never shipped), filesystem (the RUNNER reads and writes files; the host
 * bridge exposes no filesystem API a tool could call).
 */
export const CLI_CAPABILITIES = ['network', 'wasm', 'compose', 'capture'] as const;

/** One format entry inside a catalog asset record (catalog/assets/index.json). */
interface CatalogAssetFormat {
  format: string;
  url: string;
  checksum?: string;
  width?: number;
  height?: number;
}

/** A catalog asset record - the shape validate-catalog.js guarantees on disk. */
interface CatalogAsset {
  id: string;
  name?: string;
  type: AssetRef['type'];
  version?: string;
  tags?: string[];
  deprecated?: boolean;
  formats: CatalogAssetFormat[];
}

/** The CLI's private extensions to AssetsAPI - stubs mirroring the web shell's
 *  user-image surface (see below); never part of the public HostV1 contract. */
interface CliAssetsAPI extends AssetsAPI {
  _listUserAssets(): Promise<unknown[]>;
  _userAssetsCount(): Promise<number>;
  _userAssetsSize(): Promise<number>;
  _deleteUserAsset(id?: string): Promise<void>;
}

/** The concrete host the CLI builds: HostV1 plus the private assets stubs. */
type CliHost = HostV1 & { assets: CliAssetsAPI };

/** MIME (or, failing that, URL extension) → the AssetRef type vocabulary for
 *  direct-URL assets. Mirrors the web bridge's urlAssetType - keep in step. */
function urlAssetKind(mime: string, id: string): { type: 'vector' | 'raster' | 'video' | 'audio'; format: string } | null {
  const m = (mime || '').toLowerCase().split(';')[0]!.trim();
  if (m === 'image/svg+xml') return { type: 'vector', format: 'svg' };
  if (m.startsWith('image/')) return { type: 'raster', format: m.slice(6).replace('jpeg', 'jpg') };
  if (m.startsWith('video/')) return { type: 'video', format: m.slice(6) };
  if (m.startsWith('audio/')) return { type: 'audio', format: m.slice(6).replace('mpeg', 'mp3') };
  const ext = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(id)?.[1]?.toLowerCase();
  if (!ext) return null;
  if (ext === 'svg') return { type: 'vector', format: 'svg' };
  if (['jxl', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].includes(ext)) return { type: 'raster', format: ext.replace('jpeg', 'jpg') };
  if (['mp4', 'webm', 'mov'].includes(ext)) return { type: 'video', format: ext };
  if (['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) return { type: 'audio', format: ext };
  // A rondocode song file (plan 301): audio computed from its code, rendered by host.audio.
  if (/\.rondo(?:\.json)?(?:[?#]|$)/i.test(id)) return { type: 'audio', format: 'rondo' };
  return null;
}

/** Options `host.export.render` reads beyond ExportOpts: the engine-hydrated
 *  data/text payload and the physical-unit qualifier threaded to the emitters. */
interface CliExportRenderOpts extends ExportOpts {
  /** Told the resolved DRAFT mark decision (the runtime's `watermark`) at the start of
   *  every export, so the browser-free PNG route can refuse a page the browser marks. */
  onDraftMark?: (on: boolean) => void;
  /** The tool's stylesheet, which the browser-free raster formats read for the drawing's layout. */
  toolStyles?: string | null;
  /** Whether the tool may take the browser-free raster route (resvg-admission.ts `toolAdmission`).
   *  A caller that says nothing gets no route. */
  resvgTool?: ToolRouteFact;
  /** `--allow-browser-free`: draw a picture whose every refusal only may differ (resvg-admission.ts `acceptRefusals`). */
  allowBrowserFree?: boolean;
  /** The tool is a paged document (`render.paged`), whose pages the browser-free route does not draw. */
  resvgPaged?: boolean;
  /** Told what was accepted when such a picture is drawn, so the caller can warn and keep a record. */
  onBrowserFreeAccepted?: (accepted: ResvgRefusal[]) => void;
  c2pa?: boolean;
  durable?: boolean;
  dataText?: string;
  dataMime?: string;
  unit?: string;
  /** Resolved Imprint decision forwarded by run.ts - consumed only by the BMP branch
   *  (the pixel watermark; container-less BMP carries no C2PA). Default-on when absent. */
  imprint?: boolean;
  /** The `hdr=` request, forwarded by run.ts. The canonical HostV1 ExportOpts has no
   *  HDR dials (the web shell carries its own extension too - shells/web/src/bridge/
   *  export.ts's ExportOpts), so this is the CLI's local extension of the same shape,
   *  in url-mode's 0–100 author dial units. Absent ⇒ SDR ⇒ exr/hdr refuse. */
  hdr?: { targets?: readonly string[]; peakNits?: number; reach?: number; lift?: number; richness?: number } | null;
  /** `--text=outline|live` (contract section 1.3). svg defaults to outline and
   *  'live' keeps `<text>`; emf defaults to LIVE (editable GDI text records,
   *  per-run outline fallback) and 'outline' forces paths. wmf/eps/dxf are
   *  always outlined regardless. */
  text?: 'outline' | 'live';
  /** Reported once per run that could not be outlined, so the runner can warn (and
   *  refuse under --strict) instead of the bridge writing to stderr itself. `family` is
   *  the run's first family when that named family has no font file here. */
  onTextFallback?: (run: { text: string; reason: string; family?: string }) => void;
  /** Said once per export when fallback fonts drew text the design system's fonts do not
   *  cover (fallback-fonts.ts `fillNotice`), so the runner can print it as a note. */
  onFillNotice?: (notice: string) => void;
}

/** Element type of parseIconThemesDoc's result - derived so no engine-internal
 *  type name has to be imported. */
type IconThemeDef = ReturnType<typeof parseIconThemesDoc>[number];

interface CliBridgeOpts {
  /** Explicit catalog snapshot; an empty list supports content-free setup screens. */
  catalogAssets?: CatalogAsset[];
  profile?: Profile;
  dom: { window: Window & typeof globalThis };
  /** The loaded manifest's `network.allowlist` - what host.net may fetch this
   *  run. Absent/empty ⇒ every host.net fetch rejects (same as the web shell). */
  networkAllowlist?: readonly string[];
  /**
   * The two upper rungs of the design-system resolution ladder (plans/97 section 6a)
   * for THIS run: `override` is `--designv=`/`?designv=`, `pin` is the tool
   * manifest's `designVersion`. The lower rungs (the catalog's active version,
   * then the edit head) are read off the head document's own ledger, so a caller
   * that passes nothing still resolves the same version the web shell would.
   */
  tokenSelection?: Record<string, string>;
  designVersion?: { override?: string | null; pin?: string | null };
  /**
   * Refuse `host.capture.page` targets a hosted process must never reach: only
   * http(s), no credentials, no loopback/link-local/private/multicast literals
   * (`assertPublicHttpUrl`). The MCP host sets it; a person's own CLI/TUI leaves
   * it off, since capturing your own localhost is a normal thing to do there.
   */
  capturePublicOnly?: boolean;
  /** Hosted asset readers use bounded public HTTP connections and MIME checks. */
  publicOnlyAssets?: boolean;
  /**
   * What decoding a picture may allocate (`DecodeLimits`): `host.raster`, the HDR
   * source decode and a photo look's bake all check the picture's stated size
   * against it before allocating. The hosted MCP server passes one per render; a
   * person's own CLI/TUI leaves it off.
   */
  decodeLimits?: DecodeLimits;
  /** Hosted renderers without a member AI lease omit model-backed APIs.
   * Standalone CLI/TUI behaviour remains enabled by default. */
  aiEnabled?: boolean;
  /**
   * A DTCG token document this run resolves in, ahead of the terminal system and the
   * catalog: `lolly run design --file=<tokens.json>` (plan 291 M4), so the runtime
   * resolves links in the system the document was lowered against.
   */
  tokensDocument?: Record<string, unknown> | null;
  /**
   * The limits a rondocode song renders under (plan 301). Default: the local caps.
   * The MCP server passes tighter ones on a public deployment.
   */
  rondo?: RondoCaps;
  /**
   * Told about every song render: what ran it (the `vm` execution class) and which
   * parts were silent. Default: a stderr note plus one recorded warning per silent
   * part, so `--strict` and the `--json` envelope see them. The MCP server and the
   * TUI pass their own, because their stderr is not the person's channel.
   */
  onAudioRun?: (run: ComputedAudioRun) => void;
  /** Told about a song that did not render. Default: a recorded warning. */
  onAudioRunFailed?: (failure: ComputedAudioFailure) => void;
  /**
   * Song-render time already spent, shared with other hosts built for the same
   * request (the MCP server builds one per render pass). Default: this host's own.
   */
  rondoBudget?: RondoBudget;
  /** Omit for the default (portable WASM kernels, or the identical TypeScript reference if they cannot load); set to select one explicitly and strictly. */
  geometryBackend?: import('@lolly-tools/node-shell/geometry-host').GeometryBackend;
}

/** A song as an audio asset: its canonical bytes inline, nothing of it run. */
function rondoAssetRef(source: AssetRef['source'], id: string, song: RondoSourceV1): AssetRef {
  const bytes = rondoSourceBytes(song);
  return {
    source, id, type: 'audio', format: RONDO_ASSET_FORMAT,
    url: `data:application/json;base64,${Buffer.from(bytes).toString('base64')}`,
    meta: { name: song.name, lang: song.lang },
  };
}

/** The canonical song record, recognised by content (`format: "rondocode"`). */
function rondoRecordOf(bytes: Uint8Array): RondoSourceV1 | null {
  const lead = Buffer.from(bytes.subarray(0, 64)).toString('utf8').trimStart();
  if (!lead.startsWith('{')) return null;
  try {
    const o = JSON.parse(Buffer.from(bytes).toString('utf8')) as { format?: unknown };
    return o && o.format === 'rondocode' ? rondoFromBytes(bytes) : null;
  } catch {
    return null;
  }
}

/** Each CLI bridge's way to move its own reads to another theme selection, keyed by the bridge. */
const selectionFollowers = new WeakMap<HostV1, (selection: Record<string, string>) => void>();

/** Move shell-owned token reads, including native export CSS, to an interactive document. */
export function selectCliBridgeTokens(host: HostV1, selection: Record<string, string> = {}): void {
  selectionFollowers.get(host)?.(selection);
}

/** Two selections name the same choices, whatever their key order. */
function sameSelection(a: Record<string, string> | undefined, b: Record<string, string> | undefined): boolean {
  const ka = Object.keys(a ?? {}), kb = Object.keys(b ?? {});
  return ka.length === kb.length && ka.every((key) => Object.hasOwn(b ?? {}, key) && b![key] === a![key]);
}

/**
 * Move a CLI bridge to the theme selection its runtime applied (plans/319 A4).
 *
 * A bridge is built before any runtime exists, scoped to the link's `_themes`. The
 * runtime may apply another selection: a tool's manifest `tokenAxes` pins every
 * group of an ignored kind to its canonical option. What the bridge reads for
 * itself after the mount (the eps-cmyk palette, an export's asset reads) and what
 * a shell reads from it (the canvas variables, the emoji palette, the brand font)
 * must then follow the runtime, the way the web shell's token bridge follows the
 * address it rewrites. Nothing moves when the runtime kept the link's choices, so
 * every tool without a pin reads exactly as before. A host that is not a CLI
 * bridge is left alone. Returns whether the bridge moved.
 */
export function followRuntimeSelection(
  host: HostV1,
  runtimeSelection: Record<string, string> | undefined,
  linkSelection: Record<string, string> | undefined,
): boolean {
  if (!runtimeSelection || sameSelection(runtimeSelection, linkSelection)) return false;
  const follow = selectionFollowers.get(host);
  if (!follow) return false;
  follow(runtimeSelection);
  return true;
}

export async function createCliBridge(
  { profile = {}, dom, catalogAssets, networkAllowlist, designVersion, tokenSelection, capturePublicOnly = false, publicOnlyAssets = false, decodeLimits, aiEnabled = true, tokensDocument = null, rondo, onAudioRun, onAudioRunFailed, rondoBudget, geometryBackend }: CliBridgeOpts = {} as CliBridgeOpts,
): Promise<HostV1> {
  const w = dom.window;
  // Pre-load the asset catalog so query/get can be synchronous-ish. Merged, not the
  // brand file alone: a shared asset root (an emoji pack, plan 252) is mounted outside
  // every brand catalog and belongs in the listing of every profile.
  const assetIndex = { assets: catalogAssets ?? (readAssetIndex() as { assets: CatalogAsset[] }).assets };
  const assetById = new Map<string, CatalogAsset>(assetIndex.assets.map((a): [string, CatalogAsset] => [a.id, a]));

  /** An asset format's site-absolute url (`/catalog/assets/...`) onto disk. Assets
   *  live in the brand pack, so the url is resolved, never joined onto a root. */
  const assetFilePath = (url: string): string => {
    const path = contentUrlFile(url);
    if (!path) throw new Error(`Asset file not in this catalog: ${url}`);
    return path;
  };

  const state = new Map<string, { data: object; updatedAt: string }>();

  const bounded = (bytes: Uint8Array): Uint8Array => {
    if (bytes.byteLength > MAX_PUBLIC_ASSET_BYTES) throw new Error('The asset exceeds this host\'s byte limit.');
    return bytes;
  };
  async function readHostedSource(source: string, allowedTypes: ReadonlySet<string> = PUBLIC_IMAGE_TYPES): Promise<Uint8Array> {
    if (source.startsWith('/catalog/')) return bounded(new Uint8Array(await readFile(assetFilePath(source))));
    if (/^data:/i.test(source)) return bounded(decodeDataUrl(source));
    return (await fetchPublicBytes(source, { allowedTypes })).bytes;
  }

  const host = {
    version: '1',
    shell: 'cli',
    capabilities: CLI_CAPABILITIES,
    // EVERY level goes to stderr (contract B4). `info`/`debug` used to go to stdout,
    // where a tool's one chatty log line interleaved itself into a piped PNG - and
    // tools ship as data from another repository, so this shell cannot assume they are
    // quiet. stdout carries the payload and nothing else.
    log: (level: 'debug' | 'info' | 'warn' | 'error', msg: string, ctx?: object): void => {
      if (level === 'debug' && !process.env.DEBUG) return;
      process.stderr.write(`[${level}] ${msg}${ctx ? ' ' + JSON.stringify(ctx) : ''}\n`);
    },
    // The literal is built in stages below (profile, assets, state, export, …), so the
    // assertion is what tells TypeScript the finished object is a CliHost.
  } as unknown as CliHost;

  host.profile = {
    async get() { return profile; },
    subscribe() { return () => {}; },
  };

  // Deep image codecs (v1.100) - the same pure engine writers the web shell
  // wraps, so a tool that hands over a float frame encodes identically headless.
  // (No native deps; the writers are pure TypeScript.)
  host.codec = (await import('../../../engine/src/deep-codec-api.ts')).createDeepCodec({
    jxl: async request => (await import('@lolly-tools/node-shell/jxl')).runJxl(request),
    async bytes(source) {
      if (source instanceof Uint8Array) return source;
      if (typeof source === 'object' && 'arrayBuffer' in source) return new Uint8Array(await source.arrayBuffer());
      if (typeof source !== 'string') return host.assets.bytes!(source);
      if (source.startsWith('/catalog/')) return new Uint8Array(await readFile(assetFilePath(source)));
      if (publicOnlyAssets) return readHostedSource(source);
      const response = await fetch(source);
      if (!response.ok) throw new Error(`Could not read HDR source (${response.status}).`);
      return new Uint8Array(await response.arrayBuffer());
    },
    async sdr(bytes) {
      const canvas = await (await import('@lolly-tools/node-shell/canvas')).decodeToCanvas(bytes, undefined, decodeLimits);
      if (!canvas) throw new Error('SDR decoding needs the optional Node canvas adapter.');
      return { width: canvas.width, height: canvas.height, data: canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data };
    },
  });

  // Layered-bitmap write-back (v1.102) - the same engine PSD writer the web
  // shell wraps, so `--export`ing a layered PSD is byte-identical headless.
  host.layers = {
    writePsd: async (doc) => {
      const { writePsd } = await import('../../../engine/src/psd-write.ts');
      const { CSS_TO_PSD_BLEND } = await import('../../../engine/src/raster-layers.ts');
      return writePsd({
        width: doc.width,
        height: doc.height,
        layers: doc.layers.map((l) => ({
          ...l,
          blend: (l.blend && Object.hasOwn(CSS_TO_PSD_BLEND, l.blend) ? l.blend : 'normal') as
            import('../../../engine/src/raster-layers.ts').CssBlendMode,
        })),
      });
    },
  };

  // Every colour pairing a themable icon's id can name: the run's design system's
  // colourway pairings, each with its dark-ground pairing (engine brand-treatments.ts
  // colourwaySurfaceIconThemes), then any palette asset tagged "icon-themes" a catalog
  // still ships. The in-flight promise is
  // cached so N themed refs resolving in parallel share one read per CLI invocation.
  let iconThemesCache: Promise<IconThemeDef[]> | null = null;
  function iconThemes(): Promise<IconThemeDef[]> {
    iconThemesCache ??= (async () => {
      let ours: IconThemeDef[] = [];
      try { ours = colourwaySurfaceIconThemes(await tokensDoc()) as IconThemeDef[]; } catch { ours = []; }
      const pal = [...assetById.values()].find(a => a.type === 'palette' && a.tags?.includes('icon-themes'));
      const theirs = (pal ? parseIconThemesDoc(JSON.parse(await readFile(assetFilePath(pal.formats[0]!.url), 'utf8'))) : []) as IconThemeDef[];
      return [...ours, ...theirs.filter(t => !ours.some(o => o.id === t.id))];
    })().catch(() => []); // unavailable ≠ broken: icons just stay default
    return iconThemesCache;
  }

  // Every photo treatment an id can name: the colourway washes, then the catalog's
  // palette asset tagged "photo-treatments" - the raster analogue of iconThemes() above.
  let photoTreatmentsCache: Promise<ReturnType<typeof parsePhotoTreatmentsDoc>> | null = null;
  function photoTreatments(): Promise<ReturnType<typeof parsePhotoTreatmentsDoc>> {
    photoTreatmentsCache ??= (async () => {
      let ours: ReturnType<typeof parsePhotoTreatmentsDoc> = [];
      try { ours = colourwayPhotoTreatments(await tokensDoc()); } catch { ours = []; }
      const pal = [...assetById.values()].find(a => a.type === 'palette' && a.tags?.includes('photo-treatments'));
      const theirs = pal ? parsePhotoTreatmentsDoc(JSON.parse(await readFile(assetFilePath(pal.formats[0]!.url), 'utf8'))) : [];
      return [...ours, ...theirs.filter(t => !ours.some(o => o.id === t.id))];
    })().catch(() => []); // unavailable ≠ broken: photos just stay untreated
    return photoTreatmentsCache;
  }

  // Photo looks (plan 291 W7): a look only pixels reproduce (gradient-map, lut), or any
  // look on an inline picture, is baked into raster bytes over @napi-rs/canvas with the
  // engine's own look, the same pixels the web bridge bakes. One bake per (picture,
  // look, theme) per process. With no canvas in this install the plain picture is
  // served under the treated id and a warning says the look was left out.
  const lookBakes = new Map<string, Promise<{ url: string; format: string } | null>>();
  const lutReads = new Map<string, Promise<GradeLut | null>>();
  let lookCanvasWarned = false;
  function lutFor(lutId: string | undefined): Promise<GradeLut | null> {
    if (!lutId) return Promise.resolve(null);
    let pending = lutReads.get(lutId);
    if (!pending) {
      pending = (async () => {
        const meta = assetById.get(lutId);
        const fmt = meta?.formats.find(f => f.format === 'cube') ?? meta?.formats[0];
        if (!fmt) return null;
        return parseLutText(await readFile(assetFilePath(fmt.url), 'utf8'), lutId);
      })().catch(() => null);
      lutReads.set(lutId, pending);
    }
    return pending;
  }
  function bakeCliLook(cacheKey: string, bytes: Uint8Array, mime: string, look: PhotoTreatment, themeKey: string): Promise<{ url: string; format: string } | null> {
    let pending = lookBakes.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const lut = look.kind === 'lut' ? await lutFor(resolvePhotoLook(look, themeKey).lut) : null;
        if (look.kind === 'lut' && !lut) throw new Error(`the LUT of photo look ${look.id} is unavailable`);
        const { bakePhotoLookBytes } = await import('../../../packages/node-shell/src/photo-look.ts');
        const baked = await bakePhotoLookBytes(bytes, look, { mime, ...(themeKey !== 'base' ? { theme: themeKey } : {}), ...(lut ? { lut } : {}), ...(decodeLimits ? { limits: decodeLimits } : {}) });
        if (!baked) {
          if (!lookCanvasWarned) host.log('warn', `photo look ${look.id} was left out: this install has no canvas (@napi-rs/canvas) to bake it, so the plain picture is used.`);
          lookCanvasWarned = true;
          return null;
        }
        return { url: `data:${baked.mime};base64,${Buffer.from(baked.bytes).toString('base64')}`, format: baked.format };
      })().catch((e) => {
        host.log('warn', `photo look ${look.id} was not applied: ${e instanceof Error ? e.message : e}`);
        return null;
      });
      lookBakes.set(cacheKey, pending);
    }
    return pending;
  }
  /** A short stable key for an inline picture, so a data: URL is never a map key. */
  function inlineKey(dataUrl: string): string {
    let h = 0x811c9dc5;
    for (let i = 0; i < dataUrl.length; i += 1) h = Math.imul(h ^ dataUrl.charCodeAt(i), 0x01000193) >>> 0;
    return `inline/${h.toString(16).padStart(8, '0')}-${dataUrl.length}`;
  }

  // Design tokens - the catalog's HEAD `type:'tokens'` asset, read from disk and
  // resolved by the engine per theme. Missing or unreadable → an empty set:
  // token-bound colour inputs fall back to their cached hex and the semantic
  // brand vars (applyBrandVars below) stay unset.
  //
  // "Head" is the descendant-exclusion rule of plans/97 section 6a, applied through the
  // ONE engine predicate the web bridge and the MCP tokens resource also call: a
  // published version ships as `<head>/<slug>`, and a version must never be
  // picked as "the design system". With zero or one tokens asset - every catalog
  // that never published, which is all of them today - `pickHeadAssetId` returns
  // exactly what the `.find(…)` here returned before the rule existed.
  const tokensAssets = assetIndex.assets.filter(a => a.type === 'tokens');
  const headTokensId = pickHeadAssetId(tokensAssets.map(a => a.id));
  const headTokensAsset = tokensAssets.find(a => a.id === headTokensId) ?? null;

  const readAssetDoc = async (asset: CatalogAsset): Promise<unknown> =>
    JSON.parse(await readFile(assetFilePath(asset.formats[0]!.url), 'utf8'));

  let tokensDocCache: Promise<unknown> | null = null;
  let tokensDocRevision = '';
  /** Which design system the head document came from, set when tokensDoc resolves. */
  let tokensDocSystem: DesignSystemSummary | null = null;
  /** The HEAD document - the edit head, `-latest`. Never a published version. */
  async function tokensDoc(): Promise<unknown> {
    const localRecord = await activeNodeDesignSystem().catch(() => null);
    const revision = localRecord ? `${localRecord.id}:${localRecord.updatedAt}` : 'catalog';
    if (revision !== tokensDocRevision) {
      tokensDocRevision = revision;
      tokensDocCache = null;
    }
    tokensDocCache ??= (async () => {
      tokensDocSystem = null;
      // A document given for this run (`--file`) is the whole design system. It
      // names itself only through the identity it carries.
      if (tokensDocument) {
        const identity = readDesignSystemIdentity(tokensDocument);
        if (identity) tokensDocSystem = { id: identity.id, label: identity.label, source: 'file', active: true, locked: false, headId: null };
        return tokensDocument;
      }
      // CLI and TUI share one editable Node-side head. A terminal system is an
      // override only when one is active; otherwise the mounted catalog remains
      // the exact source it was before the start experience existed.
      const local = localRecord ? await readActiveDesignSystemTokens() : null;
      if (local) {
        tokensDocSystem = { id: localRecord!.id, label: localRecord!.label, source: localRecord!.source.kind === 'file' ? 'file' : 'local', active: true, locked: false, headId: null };
        return local;
      }
      if (!headTokensAsset) return null;
      const doc = await readAssetDoc(headTokensAsset);
      tokensDocSystem = {
        id: SHIPPED_DESIGN_SYSTEM_ID,
        label: shippedSystemLabel(headTokensAsset.name),
        source: 'shipped',
        active: true,
        locked: (headTokensAsset as { brandLock?: boolean }).brandLock === true,
        headId: headTokensAsset.id,
      };
      return doc;
    })().catch(() => { tokensDocSystem = null; return null; }); // unavailable ≠ broken: everything token-y just degrades
    return tokensDocCache;
  }
  /**
   * The design system this run draws with, identified the way the web shell identifies a system
   * (plans/319), so a CLI, TUI or MCP export records the same system a browser one
   * would: the identity a `--file` document carries, the active terminal design
   * system, or the catalog's shipped tokens asset. Null when the run has no tokens.
   */
  async function activeSystem(): Promise<DesignSystemSummary | null> {
    await tokensDoc();
    return tokensDocSystem ? { ...tokensDocSystem } : null;
  }

  /**
   * The document THIS run renders against: the section 6a ladder applied once, over the
   * head's own ledger - `--designv=` → the manifest pin → the catalog's active
   * version → the head.
   *
   * A catalog that never published carries no ledger, so this costs one empty
   * read and returns the head object itself: an unversioned install renders
   * byte-identically to before versions existed. A version that resolves has its
   * asset tokens rewritten through the entry's pins (`applyPinnedAssets`), which
   * is the same rewrite the web bridge does at load - so a `{asset.logo.*}` under
   * a pinned version reaches the preserved bytes here too.
   *
   * An unresolvable version degrades to the head rather than to a blank render,
   * and reports that: an author who typed a slug and silently got a different design
   * system has the one failure this shell refuses to be quiet about.
   */
  let releasePins: import('../../../engine/src/design-version.ts').PinnedAsset[] = [];
  async function resolvedDoc(): Promise<unknown> {
    return (async () => {
      const head = await tokensDoc();
      const index = readVersionIndex(head);
      const override = designVersion?.override ?? null;
      const slug = resolveDesignVersion({ override, pin: designVersion?.pin ?? null, index });
      // An override this catalog does not ship is ALWAYS said out loud, whatever
      // the ladder lands on next. Warning only when it fell all the way to the
      // head would swallow the typo whenever the tool carries a manifest pin: the
      // author asked for one version, silently got another, and the flag they
      // typed left no trace at all.
      if (override && override !== DESIGN_VERSION_LATEST && !index.versions.some(v => v.slug === override)) {
        host.log('warn', `--designv=${override} names no design-system version in this catalog - rendering against ${slug === DESIGN_VERSION_LATEST ? 'the edit head' : `"${slug}"`} instead.`);
      }
      if (slug === DESIGN_VERSION_LATEST) { releasePins = []; return head; }
      const entry = index.versions.find(v => v.slug === slug);
      const asset = headTokensAsset ? assetById.get(versionAssetId(headTokensAsset.id, slug)) : undefined;
      if (!entry || !asset) {
        releasePins = [];
        host.log('warn', `design-system version "${slug}" is listed but ships no tokens asset - rendering against the edit head instead.`);
        return head;
      }
      try {
        releasePins = entry.assets ?? [];
        const { applyPinnedFontFamilies } = await import('../../../engine/src/token-font-pins.ts');
        return await applyPinnedFontFamilies(applyPinnedAssets(await readAssetDoc(asset), releasePins), releasePins);
      } catch (e) {
        releasePins = [];
        host.log('warn', `design-system version "${slug}" could not be read (${e instanceof Error ? e.message : e}) - rendering against the edit head instead.`);
        return head;
      }
    })().catch(() => tokensDoc());
  }

  const tokenSets = new Map<string, TokenSet>(); // revision + theme → resolved set
  async function tokenSet(opts: TokenResolveOptions = {}): Promise<TokenSet> {
    const localRecord = await activeNodeDesignSystem().catch(() => null);
    const revision = localRecord ? `${localRecord.id}:${localRecord.updatedAt}` : 'catalog';
    const key = `${revision}\0${tokenSelectionKey(scopedTokenOptions(tokenSelection, opts))}`;
    let set = tokenSets.get(key);
    if (!set) { set = createTokenSet(await resolvedDoc(), scopedTokenOptions(tokenSelection, opts)); if (tokenSets.size >= 64) tokenSets.delete(tokenSets.keys().next().value!); tokenSets.set(key, set); }
    return set;
  }
  host.tokens = {
    get: (opts = {}) => tokenSet(opts),
    inspect: async (opts = {}) => inspectTokenDocument(await resolvedDoc(), scopedTokenOptions(tokenSelection, opts)),
    snapshot: async () => {
      const renderDocument = await resolvedDoc();
      const { restorePinnedFontFamilies } = await import('../../../engine/src/token-font-pins.ts');
      // A file that carries the document never carries the setting: only the record does, under its switch.
      const document = withoutRecordedBrandPage(await restorePinnedFontFamilies(withoutRecordedBrandPage(renderDocument), releasePins));
      const { resolveTokenSelection } = await import('../../../engine/src/token-selection.ts');
      const choices = resolveTokenSelection(document, { selection: tokenSelection }).choices;
      const projected = document && typeof document === 'object' ? { ...document, $metadata: { ...((document as Record<string, unknown>).$metadata as object ?? {}), activeThemeSelection: choices } } : document;
      // The publisher's opt-in belongs to the brand, so it is read from the head (plan 351 B5).
      const brandPage = readRecordedBrandPage(await tokensDoc());
      return { document: projected, ...(releasePins.some(p => p.font) ? { renderDocument: renderDocument && typeof renderDocument === 'object' ? { ...withoutRecordedBrandPage(renderDocument), $metadata: (projected as Record<string, unknown>).$metadata } : renderDocument } : {}), system: await activeSystem(), version: resolveDesignVersion({ override: designVersion?.override, pin: designVersion?.pin, index: readVersionIndex(await tokensDoc()) }), selection: { choices }, ...(brandPage ? { brandPage } : {}) };
    },
    colors: async (opts = {}) => (await tokenSet(opts)).colors(),
    resolve: async (ref, opts = {}) => (await tokenSet(opts)).resolve(ref),
    themes: async () => (await tokenSet()).themes(),
    // The plans/319 reads, over the same document and per-selection memo as the
    // reads above. The family follows this run's choices (`--_themes`), exactly as
    // the web bridge's follows the route's.
    axes: async () => tokenAxesOf(await resolvedDoc()),
    family: async (role, opts = {}) => tokenFamily(await resolvedDoc(), role, scopedTokenOptions(tokenSelection, opts), o => tokenSet(o)),
    rules: async (filter = {}) => tokenRulesOf(await resolvedDoc(), filter),
    // Owner-side seam for the worker_threads hook executor: the raw DTCG doc it
    // snapshots into the worker so hooks resolve tokens without an RPC. Never a
    // hook-facing call (the worker core omits it from the proxy).
    raw: async () => {
      const d = await resolvedDoc();
      if (!tokenSelection || !d || typeof d !== 'object') return d;
      return { ...d, $metadata: { ...((d as Record<string, unknown>).$metadata as object ?? {}), activeThemeSelection: tokenSelection } };
    },
  } as typeof host.tokens;

  // Perceptual colour tools (v1.40) - pure engine math, attached verbatim
  // (same object the web bridge attaches, so shells can never drift).
  host.color = makeColorApi();

  // Vector geometry (v1.64) - the geometry kernel behind SVG path-data strings.
  // Pure engine math, attached verbatim (the SAME object the web bridge attaches),
  // so a pen-tool hook computes identical geometry headlessly.
  if (geometryBackend === 'typescript') host.geom = makeGeomApi();
  else {
    const geometry = await import('@lolly-tools/node-shell/geometry-host-node');
    if (geometryBackend) host.geom = (await geometry.loadNodeGeometryHost(geometryBackend)).api;
    else {
      const owner = await geometry.loadDefaultNodeGeometryHost();
      if (owner.loadError) host.log('warn', 'Geometry kernels did not load; the TypeScript reference returns the same results.', { message: owner.loadError });
      host.geom = owner.api;
    }
  }

  // host.connectors (v1.106; path heads + dash fitting v1.110) - the engine's committed,
  // export-safe connector geometry, attached verbatim (the SAME factory the web bridge
  // calls via installToolApis), so a canvas tool's hooks.js renders identical connector
  // geometry, arrowheads and corner-fitted dashes in a headless `--export`.
  host.connectors = makeConnectorsApi();

  // host.audio (v1.71) - the SAME per-frame analysis the web shell runs (the engine's
  // analysePcm), so an audio-reactive tool draws identical frames headlessly. The
  // decoder is what differs and it is narrow on purpose: WAV plus our own ZzFXM
  // songs, with no shelling out to ffmpeg, so a headless render never silently
  // depends on whatever binary is on PATH. Anything needing a platform codec (mp3,
  // aac, opus) rejects by name - see packages/node-shell/src/audio.ts.
  // v1.246 adds `decode` and rondocode songs: a song's code runs in the `vm` class
  // inside a Worker with a wall clock (packages/node-shell/src/rondo.ts), and each
  // render is reported to `onAudioRun`.
  host.audio = createNodeAudioAPI({
    repoRoot: REPO_ROOT,
    ...(publicOnlyAssets ? { readSource: (source: string) => readHostedSource(source, new Set(['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'application/json', 'text/plain'])) } : {}),
    ...(rondo ? { rondo } : {}),
    ...(rondoBudget ? { budget: rondoBudget } : {}),
    onRun: onAudioRun ?? cliAudioRunReporter(),
    onRunFailed: onAudioRunFailed ?? cliAudioFailureReporter(),
  });

  // host.speech (v1.96 synthesis, v1.99 transcription) - the SAME Kokoro and Whisper
  // models the web shell runs, over transformers.js on the onnxruntime-node backend
  // instead of two Workers, so a narration hook renders headlessly and says the same
  // words at the same times. ATTACHED ONLY IF the runtime resolves, like host.images.
  // Models are READ, never fetched: one that is not staged refuses by name with the
  // `lolly models fetch <family>` command (packages/node-shell/src/speech.ts).
  const speech = aiEnabled ? createNodeSpeechAPI({}) : undefined;
  if (speech) host.speech = speech;

  // host.images - decode/resize/encode, backed by sharp (native codecs; reads HEIC/AVIF/
  // TIFF, writes the web-safe three). Without it a converter tool like convert-image can
  // only throw, which is what the CLI used to do. ATTACHED ONLY IF sharp resolves: the
  // contract is optional and tools feature-detect it, so absent is a defined state and
  // strictly better than a present-but-throwing stub.
  const images = createNodeImagesAPI();
  if (images) host.images = images;

  // The on-device ML utilities (plans/183 WS2) - host.upscale (v1.101),
  // host.matte (v1.103) and host.ocr (plans/125), over onnxruntime-node with
  // sharp for pixels. The MATHS is the web shell's own: the tiling, the letterbox
  // geometry, the CTC decode and the model rosters live in
  // packages/node-shell/src/ml/, which shells/web/src/lib/ imports too, so
  // `models()`/`modelBytes()` answer identically on both and a tool sees one
  // catalogue. ATTACHED ONLY IF the runtimes resolve, like host.images; models
  // are READ off disk and never fetched, so a model that is not there refuses by
  // name with the `lolly models fetch <family>` command.
  //
  // The other three families in that directory (ai-detect, reword, depth) have no
  // HostV1 member today - the web shell reaches them as libs, not bridge methods
  // - so they are CLI subcommands only and nothing is invented on the bridge.
  const upscale = aiEnabled ? createNodeUpscaleAPI() : undefined;
  if (upscale) host.upscale = upscale;
  const matte = aiEnabled ? createNodeMatteAPI() : undefined;
  if (matte) host.matte = matte;
  const ocr = aiEnabled ? createNodeOcrAPI() : undefined;
  if (ocr) host.ocr = ocr;

  // host.scan (v1.153, plans/162 Part 2) - on-device code reader via zxing-wasm.
  // Gives the CLI `lolly scan photo.png` and gives CI a real decoder for the
  // round-trip suite. Optional/additive, like host.images: a reader tool feature-
  // detects it. Zero network - the wasm is loaded from disk (see node-shell/scan).
  host.scan = createNodeScanAPI();
  // host.fonts (v1.262) - font inspection and verified Skera subsetting, WASM read off disk.
  host.fonts = (await import('@lolly-tools/node-shell/fonts')).createNodeFontsAPI();
  // host.calc - spreadsheet formulas over the committed WASM, read off disk on first use.
  host.calc = (await import('@lolly-tools/node-shell/gridcraft-calc-node')).createNodeCalcAPI();
  host.prepare = (await import('@lolly/engine')).createPrepareAPI();
  host.compare = (await import('@lolly/engine')).createCompareAPI();
  let layout: Promise<import('@lolly-tools/core/host-v1').LayoutAPI> | undefined;
  host.layout = { evaluate: async request => {
    layout ??= import('@lolly-tools/node-shell/layout-host-node').then(m => m.createNodeLayout(host.tokens));
    return (await layout).evaluate(request);
  } };
  host.textTools = (await import('@lolly-tools/node-shell/text-tools')).createNodeTextTools();

  // host.emoji (v1.196) - the pinned emoji packs this profile's catalog mounts,
  // read straight off disk. The runtime draws every emoji in a render from the
  // chosen set, so a CLI export and a browser export place the same bytes. The
  // jsdom window this bridge already owns supplies the XML parser, so nothing
  // here builds a second DOM implementation. Cheap to attach: the catalog index
  // is not read until a render actually asks for a set.
  host.emoji = await (await import('@lolly-tools/node-shell/emoji')).createNodeEmojiAPI({
    parseXml: (source: string) => new w.DOMParser().parseFromString(source, 'image/svg+xml'),
  });

  // host.net - allowlisted fetch for tools that declared the 'network' capability,
  // built per-invocation from the loaded manifest's network.allowlist (callers thread
  // it in via CliBridgeOpts). Deny happens before any I/O, so an empty/absent allowlist
  // means the API exists but every fetch rejects - identical fail-closed stance to web.
  host.net = createNetAPI({
    allowlist: networkAllowlist,
    ...(publicOnlyAssets ? {
      fetchImpl: async (url: string, init?: RequestInit): Promise<Response> => {
        if (init?.method && init.method.toUpperCase() !== 'GET') throw new Error('This host supports GET network reads only.');
        if (init?.body) throw new Error('This host does not send network request bodies.');
        const result = await fetchPublicBytes(url, {
          ...(init?.headers ? { headers: init.headers } : {}),
          ...(init?.signal ? { signal: init.signal } : {}),
          allowUrl: next => (networkAllowlist ?? []).some(pattern => matchesNetworkUrl(pattern, next.toString())),
        });
        return new Response(result.bytes as BodyInit, { status: result.response.status, headers: result.response.headers });
      },
    } : {}),
  });

  host.assets = {
    // v1.183: bytes behind a ref. This bridge inlines catalog files as data:
    // urls, so most reads never touch the disk; http(s) rides the tool's own
    // allowlist through host.net, never an open fetch.
    bytes: (target) => assetBytes(target, { allowFiles: !publicOnlyAssets, netFetch: (url) => (host.net ? host.net.fetch(url) : Promise.reject(new Error('no host.net'))) }),
    async resolveProvider(ref) {
      if (ref.provider === 'catalog' || ref.provider === 'library') {
        try { return await host.assets.get([ref.scope, ref.path].filter(Boolean).join('/')); } catch { return null; }
      }
      if (ref.provider === 'image' && ref.scope === 'brand') {
        const slot = ref.path || 'logo';
        const matches = await host.assets.query({ tags: [slot] });
        const picked = matches[0] ?? (slot === 'logo' ? (await host.assets.query({ tags: ['logo'] }))[0] : undefined);
        if (!picked) return null;
        try { return await host.assets.get(picked.id); } catch { return null; }
      }
      return null;
    },
    async get(id, opts = {}) {
      // A PROCEDURAL asset: `zzfxm:<seed>[:<style>]` names a song that is
      // synthesised on demand, not a file the catalog stores. It resolves to
      // ITSELF - url === id - exactly as the web bridge does, so a headless render
      // of a project carries the same bed marker a browser render does. Without
      // it the engine's resolveOne throws "Asset not in catalog", nulls the field
      // before hooks run, and the bed silently disappears from the output.
      // The CLI cannot synthesise the audio (no Web Audio), but dropping the ref
      // would be a different document, not a smaller one.
      if (isZzfxmRef(id)) {
        const ref = parseZzfxmRef(id);
        if (!ref) throw new Error(`Malformed procedural audio ref: ${id}`);
        const canonical = formatZzfxmRef(ref);
        return {
          source: 'library', id: canonical, type: 'audio', format: 'zzfxm', url: canonical,
          meta: { name: 'Generated music', generated: true, seed: ref.seed, ...(ref.style ? { style: ref.style } : {}) },
        };
      }
      // A rondocode share link (plan 301): the song travels inside the link, so it
      // resolves to its own canonical bytes and nothing is fetched. Nothing of the
      // song runs here; host.audio renders it in the vm class when a hook asks.
      if (isRondoShareLink(id)) {
        try {
          return rondoAssetRef('remote', id, rondoFromShareLink(id));
        } catch (e) {
          throw new Error(`Rondocode link could not be read: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      // A DIRECT URL as the asset id (same contract as the web bridge, Andy
      // 2026-08-28): `data:` inline bytes pass through as-is (jsdom reads a
      // data: img src natively); an http(s) file is fetched and inlined to a
      // data: URL so the render needs no second network trip. This is the
      // agent path - `lolly frame --image=https://…/logo.png`. No CSP applies
      // here; a failed fetch throws and resolveOne drops the asset with its
      // logged warning, exactly as on the web.
      // An inline picture with a photo look (plan 291 W7): resolve the picture, then bake.
      const lookedInline = parseTreatedAssetId(id);
      if (lookedInline.treatment && /^data:/i.test(lookedInline.baseId)) {
        const plain = await host.assets.get(lookedInline.baseId);
        const def = (await photoTreatments()).find(t => t.id === lookedInline.treatment);
        if (!def || plain.type !== 'raster') return { ...plain, id };
        const themeKey = photoLookThemeKey(def, opts.tokenSelection ?? tokenSelection);
        const mime = /^data:([^;,]+)/i.exec(lookedInline.baseId)?.[1] ?? '';
        const bytes = new Uint8Array(await (await fetch(lookedInline.baseId)).arrayBuffer());
        const baked = await bakeCliLook(photoLookCacheKey(inlineKey(lookedInline.baseId), 'x', def, themeKey), bytes, mime, def, themeKey);
        return baked
          ? { ...plain, id, url: baked.url, format: baked.format, original: undefined, meta: { ...plain.meta, treatment: lookedInline.treatment, ...(themeKey !== 'base' ? { lookTheme: themeKey } : {}) } }
          : { ...plain, id };
      }
      // A picture a tool ships beside its manifest, `/tools/<tool-id>/assets/<file>`
      // (node-shell/tool-asset-id), as a tool's example looks name their pictures:
      // read from that tool's folder in the active profile, nowhere else.
      const shipped = parseToolAssetId(id);
      if (shipped) {
        const file = contentUrlFile(id);
        if (!file) throw new Error(`Tool asset not found: ${id}`);
        const bytes = await readFile(file);
        return { source: 'remote', id, type: shipped.type, format: shipped.format, url: `data:${shipped.mime};base64,${bytes.toString('base64')}`, meta: { name: shipped.file } };
      }
      if (/^data:/i.test(id)) {
        const mime = /^data:([^;,]+)/i.exec(id)?.[1] ?? '';
        const bytes = new Uint8Array(await (await fetch(id)).arrayBuffer());
        const song = urlAssetKind(mime, id) ? null : rondoRecordOf(bytes);
        if (song) return rondoAssetRef('remote', id, song);
        const kind = isJxl(bytes) ? { type: 'raster' as const, format: 'jxl' } : urlAssetKind(mime, id);
        if (!kind) throw new Error(`Unsupported data: asset type: ${mime || 'unknown'}`);
        return prepareJxlAsset({ source: 'remote', id, type: kind.type, format: kind.format, url: id }, bytes);
      }
      if (/^https?:\/\//i.test(id)) {
        if (publicOnlyAssets) {
          const { bytes, mime } = await fetchPublicBytes(id, { allowedTypes: PUBLIC_IMAGE_TYPES, headers: { accept: 'image/*' } });
          const kind = urlAssetKind(mime, '');
          if (!kind) throw new Error('Unsupported URL asset content type.');
          return prepareJxlAsset({ source: 'remote', id, ...kind, url: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}` }, bytes);
        }
        const res = await fetch(id, { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) throw new Error(`URL asset fetch failed (${res.status}): ${id}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const mime = res.headers.get('content-type') ?? '';
        const kind = isJxl(buf) ? { type: 'raster' as const, format: 'jxl' } : urlAssetKind(mime, id);
        if (!kind) throw new Error(`Unsupported URL asset type (${mime || 'unknown'}): ${id}`);
        return prepareJxlAsset({ source: 'remote', id, type: kind.type, format: kind.format, url: `data:${mime.split(';')[0] || 'application/octet-stream'};base64,${buf.toString('base64')}` }, buf);
      }
      // A presentation modifier can ride in the id, baked in at resolve time
      // (same contract as the web bridge). An id carries at most one:
      //   `<baseId>?theme=<themeId>` - themable two-colour icon pairing
      //   `<baseId>?treatment=<id>` - raster photo colour treatment
      const { baseId: themedBase, theme } = parseThemedAssetId(id);
      const { baseId: treatedBase, treatment } = parseTreatedAssetId(id);
      const baseId = theme ? themedBase : treatedBase;
      const meta = assetById.get(baseId);
      if (!meta) throw new Error(`Asset not in catalog: ${baseId}`);
      if (opts.version && opts.version !== meta.version) throw new Error(`Asset version unavailable: ${baseId} (${opts.version})`);
      // Lottie entries list the animation (json) plus a static poster variant;
      // tools always want the animation regardless of listing order (mirrors the
      // web bridge's pickFormat).
      const fmt = opts.format ? meta.formats.find(f => f.format === opts.format) : meta.type === 'lottie'
        ? (meta.formats.find(f => f.format === 'json') ?? meta.formats[0]!)
        : meta.formats[0]!;
      if (!fmt) throw new Error(`Asset format unavailable: ${baseId} (${opts.format})`);
      const localPath = assetFilePath(fmt.url);
      let buf = await readFile(localPath);
      // For palette JSON, embed swatches in meta for templates to use.
      let extraMeta: Record<string, unknown> = { name: meta.name, tags: meta.tags };
      if (meta.type === 'palette' && fmt.format === 'json') {
        try {
          const parsed = JSON.parse(buf.toString('utf8'));
          extraMeta = { ...extraMeta, ...parsed };
        } catch {}
      }
      if (theme) {
        const def = (await iconThemes()).find(t => t.id === theme);
        const baked = def ? applyIconTheme(buf.toString('utf8'), def) : null;
        if (baked) {
          buf = Buffer.from(baked, 'utf8');
          extraMeta = { ...extraMeta, theme, baseId };
        }
        // Unknown theme / non-themable file → plain bytes under the requested
        // id (kept so a temporarily unresolvable theme isn't stripped from
        // persisted state - same contract as the web bridge).
      }
      if (treatment && meta.type === 'raster') {
        let def = (await photoTreatments()).find(t => t.id === treatment);
        if (def && (isRasterPhotoLook(def) || def.themes)) {
          // A theme variant picks the definition (plan 291 W7); a look only pixels reproduce bakes here.
          const themeKey = photoLookThemeKey(def, opts.tokenSelection ?? tokenSelection);
          if (isRasterPhotoLook(def)) {
            const baked = await bakeCliLook(photoLookCacheKey(`${baseId}:${fmt.format}`, meta.version ?? 'x', def, themeKey), new Uint8Array(buf), mimeFor(fmt.format), def, themeKey);
            if (baked) {
              return {
                source: 'library', id, type: meta.type, format: baked.format, url: baked.url,
                version: meta.version, checksum: fmt.checksum,
                meta: { ...extraMeta, treatment, baseId, ...(themeKey !== 'base' ? { lookTheme: themeKey } : {}) },
              };
            }
            def = undefined;
          } else def = resolvePhotoLook(def, themeKey);
        }
        // Fall back to a sibling format's dims when the primary format omits them
        // (jpg entries usually do) - otherwise the bake no-ops and the untreated
        // photo is served. Same reasoning as the web bridge.
        const dimSrc = (fmt.width && fmt.height) ? fmt : meta.formats.find(f => f.width && f.height);
        const w = dimSrc?.width, h = dimSrc?.height;
        if (def && w && h) {
          const originalUrl = `data:${mimeFor(fmt.format)};base64,${buf.toString('base64')}`;
          const prepared = await prepareJxlAsset({ id, source: 'library', type: 'raster', format: fmt.format, url: originalUrl }, buf);
          const href = prepared.url;
          const svg = wrapRasterWithTreatment({ href, width: w, height: h, treatment: def });
          return {
            source: 'library',
            id,
            type: meta.type,
            format: fmt.format,
            url: `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`,
            version: meta.version,
            checksum: fmt.checksum,
            original: prepared.original,
            meta: { ...extraMeta, treatment, baseId },
          };
        }
        // Unknown/invalid treatment or missing dimensions → plain bytes.
      }
      // jsdom doesn't have URL.createObjectURL by default; encode as data URL.
      const mime = mimeFor(fmt.format);
      const url = `data:${mime};base64,${buf.toString('base64')}`;
      return prepareJxlAsset({
        source: 'library',
        id,
        type: meta.type,
        format: fmt.format,
        url,
        version: meta.version,
        checksum: fmt.checksum,
        meta: extraMeta,
      }, buf);
    },
    async query(filter = {}) {
      return Array.from(assetById.values())
        .filter(m => matchesFilter(m, filter))
        .map((m): AssetRef => ({
          source: 'library',
          id: m.id,
          type: m.type,
          format: m.formats[0]?.format ?? 'svg',
          url: '',
          version: m.version,
          meta: { name: m.name, tags: m.tags, _placeholder: true },
        }));
    },
    async pick() {
      throw new Error('Asset picker not available in CLI mode - list ids with `lolly assets [query]` and pass one to the asset input (e.g. --logo=suse/logo/hor-pos-green)');
    },
    async isAvailable(id) {
      return assetById.has(parseThemedAssetId(id).baseId);
    },

    // The user-image library (device upload → downscale → IndexedDB) is a GUI
    // concern. The CLI is ephemeral and headless, so it has no user images - 
    // these stubs keep the internal surface consistent with the web bridge.
    async _listUserAssets() { return []; },
    async _userAssetsCount() { return 0; },
    async _userAssetsSize() { return 0; },
    async _deleteUserAsset() { /* no-op: no user images in CLI */ },
  };

  // host.text - text-to-path (HarfBuzz WASM), the SAME shaping the web shell uses, so a
  // tool that outlines text via host.text renders identically in the terminal. Without
  // it, brand-lockup (and any host.text-in-hooks tool) throws in onInit and emits an
  // empty SVG. Fonts resolve off disk under the repo root (see text.ts). Node-only fonts
  // are all sfnt; the WASM loads lazily on first shape.
  // It sits below host.assets on purpose: a release's pinned faces are read through
  // host.assets, and reading them before it exists failed every pinned version.
  host.text = createNodeTextAPI({ repoRoot: REPO_ROOT, assets: host.assets, parseXml: source => new w.DOMParser().parseFromString(source, 'image/svg+xml') });
  await resolvedDoc();
  if (releasePins.some(pin => pin.font)) {
    const { releaseTextAPI } = await import('../../../packages/node-shell/src/release-fonts.ts');
    host.text = await releaseTextAPI(host.text, releasePins, async id => {
      try { return host.assets.bytes ? await host.assets.bytes(await host.assets.get(id)) : null; } catch { return null; }
    });
  }

  // host.state - the saved-session files this machine already has, in the layout the
  // desktop app writes: <state dir>/saved-state/<token>.json (plans/202 WP3.1). So a
  // session saved in the desktop app or the TUI loads here by slot.
  //
  // READS see that directory always. WRITES still need the environment to name one
  // (contract section 1.5/B14): a headless render must not drop files into the desktop
  // app's store, or anywhere else in $HOME, that nobody asked for (non-goal section 8.7).
  // With no directory named, a save stays in the per-run memory map, exactly as before.
  const stateHome = resolveStateDir();
  const stateReadDir = stateHome.dir;
  const stateWriteDir = stateHome.explicit ? stateHome.dir : null;
  host.state = {
    async save(slot, data) {
      state.set(slot, { data, updatedAt: new Date().toISOString() });
      if (stateWriteDir) await writeSessionRecord(stateWriteDir, { slot, data: data as SessionData });
    },
    async load(slot) {
      const hit = state.get(slot);
      if (hit) return hit.data;
      return await loadSessionData(stateReadDir, slot);
    },
    async list() {
      const slots = new Set(state.keys());
      for (const slot of await listSessionSlots(stateReadDir)) slots.add(slot);
      return Array.from(slots).map(slot => ({ slot })) as StateEntry[];
    },
    async delete(slot) {
      state.delete(slot);
      if (stateWriteDir) await deleteSessionRecord(stateWriteDir, slot);
    },
  };

  // The clipboard keeps throwing (shelling out to pbcopy/xclip is a non-goal), but the
  // throw is now CLASSIFIED: exit 3, "impossible in this installation", naming the way
  // out. It is not a bug and it is not a usage error (contract section 4.4).
  const noClipboard = (): never => {
    throw unavailableHere(
      'The clipboard is not available in the CLI - write the result with --output=<path> (or --output=- for stdout) instead.',
      'CAPABILITY_UNAVAILABLE',
    );
  };
  host.clipboard = {
    async writeText() { return noClipboard(); },
    async writeImage() { return noClipboard(); },
  };

  // CLI export covers everything producible without a layout/paint engine:
  //   • text / data - html, svg, json, csv, ics, vcf (the engine hydrates these)
  // Raster (png/jpg/webp/avif/ico), pdf/pdf-cmyk, zip and video need a real
  // browser engine (jsdom has no layout), so they're produced by the web shell
  // or the Tauri-bundled CLI (which ships a WebView) - a deliberate decision, not
  // a TODO: the node CLI stays dependency-light rather than bundling Chromium.
/**
 * The tool's OWN root `<svg>`, or null when the tool draws in HTML.
 *
 * The vector formats below (svg / emf / eps / dxf) are CLI-native only for tools whose
 * template IS an `<svg>` - a browser-free vector path with no layout engine. The old
 * test for that was `node.querySelector('svg')`, which finds ANY descendant, and that
 * is wrong now that an HTML-layout tool can contain one: Design's vector path
 * boxes emit an inline `<svg><path>` per shape, so a poster with one pen shape used to
 * export as that ONE shape, with the artboard, the background and every other box
 * silently dropped - a plausible-looking wrong file, which is worse than a refusal.
 *
 * So: descend only through wrappers that have exactly one drawable child (scripts and
 * styles don't count - several native-svg tools ship a template script beside their
 * `<svg>`). A container with two drawable children is a LAYOUT, not a wrapper, and the
 * answer is null → the caller raises "needs a browser engine", which is the truth.
 *
 * `[data-export-hide]` elements are also not counted: they are explicitly detached
 * from every export (the web raster path drops them the same way), so a native-<svg>
 * tool may sit an editor-only sibling next to its `<svg>` - e.g. qr-code's
 * scannability warnings (plans/162) - without forfeiting its browser-free vector
 * path. The hidden sibling is never in the exported bytes: only the `<svg>` is.
 *
 * One rule with node-shell's `drawnRootSvg`, which the browser-free PNG reads to
 * decide whether this export takes the requested size.
 */
const rootSvgOf = drawnRootSvg;
/**
 * What a Design page drawn from the operations hands back to run.ts, which stamps the
 * credential (plan 326): the route that drew it, through `onExportRoute`, and the manifest
 * of each credentialed picture the document places, on any page, into `ingredientSink`.
 * Both survive the runtime's copies of the options because they are references.
 */
async function noteDesignOps(opts: object, ingredients: readonly import('@lolly-tools/core/host-v1').IngredientCredential[]): Promise<void> {
  const o = opts as { ingredientSink?: import('@lolly-tools/core/host-v1').IngredientCredential[]; onExportRoute?: (record: import('../../../engine/src/design-export-route.ts').DesignExportRouteRecord) => void };
  const { nodeOperationsRoute } = await import('@lolly-tools/node-shell/export-route');
  o.onExportRoute?.(nodeOperationsRoute());
  for (const ingredient of ingredients) {
    if (o.ingredientSink && !o.ingredientSink.some((p) => p.activeLabel === ingredient.activeLabel)) o.ingredientSink.push(ingredient);
  }
}

  host.export = {
    async render(node: Element, format: string, opts: CliExportRenderOpts = {}): Promise<Blob> {
      // EPS, DXF and WMF carry text only as outlines. Their report says which face drew
      // each run, so a family with no file that a later family stood in for is seen by
      // the missing-font rule (node-shell missing-fonts.ts) as it is in SVG and EMF.
      const geometryText = ['eps', 'eps-cmyk', 'dxf', 'wmf'].includes(format);
      const textReport = ['svg', 'pdf', 'pdf-cmyk', 'emf'].includes(format) || geometryText
        ? createTextReport(geometryText ? 'outline' : format === 'emf' ? opts.text === 'outline' ? 'outline' : 'live' : opts.text === 'live' ? 'live' : 'outline') : undefined;
      const reportText = () => { if (textReport) opts.onTextReport?.(textReport.report()); };
      // What fallback fonts drew in this export's outlined text, said once as a note.
      const fillUses: FillUse[] = [];
      const collectFill = (uses: FillUse[]): void => { fillUses.push(...uses); };
      const reportFill = (): void => { const filled = fillNotice(fillUses); if (filled) opts.onFillNotice?.(filled); };
      // The browser-free raster formats (BMP, JPEG XL, EXR, HDR) draw what the PNG route
      // draws: the text outlined as the SVG export outlines it, the drawing placed as the
      // page places it, and only an SVG that resvg-admission.ts admits. A refusal is
      // thrown by type, and run.ts hands the job to the browser tier.
      const resvgSource = async (svg: Element, format: string, width: number, height: number): Promise<{ svg: string; placement: SvgPlacement }> => {
        const { placement, refusals: layout } = readLayout(node, svg, width, height, opts.toolStyles);
        const early = [
          ...routeRefusals({ tool: opts.resvgTool ?? { id: 'unnamed', browserFree: false, untrusted: false }, paged: !!opts.resvgPaged, draftMark: !!opts.watermark, canvasPixels: pixelWorkCount(node.ownerDocument, host.raster) > 0 }),
          ...layout,
        ];
        // With no browser tier to take the job, every reason is read, so the failure offers
        // --allow-browser-free only where the flag would draw the picture.
        const thorough = !opts.allowBrowserFree && early.length > 0 && !(await import('@lolly-tools/node-shell/design-still')).browserTierState().available;
        if (earlyStop(early, { accept: opts.allowBrowserFree, thorough })) throw new ResvgRefusedError(early, format);
        let fallbackFaces = false;
        {
          // These formats keep no report of their own, so the outline pass fills one here:
          // the missing-font rule (plan 399) reads it as it reads an SVG export's. Given
          // before admission, so a job handed on to the browser tier still carries the report.
          const rasterReport = textReport ?? createTextReport('outline');
          const res = await outlineSvgText(svg, host, {
            textReport: rasterReport, liveOnly: opts.text === 'live',
            getComputedStyle: w.getComputedStyle ? (el: Element) => { try { return w.getComputedStyle(el); } catch { return null; } } : null,
          });
          if (!textReport) opts.onTextReport?.(rasterReport.report());
          for (const f of res.fallbacks) opts.onTextFallback?.(f);
          const filled = fillNotice(res.filled);
          if (filled) { fallbackFaces = true; opts.onFillNotice?.(filled); }
        }
        const raw = w.XMLSerializer ? new w.XMLSerializer().serializeToString(svg) : svg.outerHTML;
        const admitted = await admitForResvg(raw, width, height, { fallbackFaces }, placement);
        const all = acceptRefusals(dedupeRefusals([...early, ...admitted.refusals]), opts.allowBrowserFree);
        if ('refused' in all) throw new ResvgRefusedError(all.refused, format);
        if (all.accepted.length) opts.onBrowserFreeAccepted?.(all.accepted);
        return { svg: admitted.svg, placement };
      };
      opts.onDraftMark?.(!!opts.watermark);
      const unavailable = node.matches('[data-export-error]') ? node : node.querySelector('[data-export-error]');
      // HTML is the runnable template, not a captured result.
      if (format !== 'html' && unavailable) throw new Error(unavailable.getAttribute('data-export-error') || 'The tool is not ready to export.');
      // Data/text formats: the engine already hydrated the payload (JSON from the
      // model, ICS/VCF/CSV from a sibling text template). The host just wraps it.
      if (opts.dataText !== undefined) {
        return new Blob([opts.dataText], { type: opts.dataMime ?? 'text/plain' });
      }
      if (opts.deepFrame) {
        if (opts.watermark || opts.durable) throw new Error('Float exports with a draft or durable mark require the web shell.');
        return (await import('../../../engine/src/deep-export.ts')).exportDeepFrame(opts.deepFrame, format, { ...opts, hdr: !!opts.hdr }, {
          jxl: async request => (await import('@lolly-tools/node-shell/jxl')).runJxl(request),
        });
      }
      if (format !== 'html') {
        const svg = rootSvgOf(node);
        if (svg) materializeSvgVariables(svg);
      }
      if (format === 'lottie') return (await import('../../../engine/src/design-lottie.ts')).exportDesignLottie(opts, host);
      if (format === 'idml') return (await import('../../../engine/src/design-idml.ts')).exportDesignIdml(opts, host);
      if (format === 'premiere-xml') return (await import('../../../engine/src/design-premiere.ts')).exportDesignPremiere(opts, host);
      // Strip the markers annotateTemplate leaves (plans/222) so every deliverable is
      // clean: data-canvas-input is web-edit-only, data-lolly-paint an intermediate,
      // and a data-lolly-bind is meaningful ONLY to the penpot export - kept there so
      // an inherited colour binds, removed everywhere else. One-shot node, safe to mutate.
      if (typeof node?.querySelectorAll === 'function') {
        const strip = (attr: string): void => {
          if (node.hasAttribute?.(attr)) node.removeAttribute(attr);
          node.querySelectorAll(`[${attr}]`).forEach((el) => { el.removeAttribute(attr); });
        };
        for (const el of [node, ...node.querySelectorAll('[data-canvas-settings]')]) {
          if (!el.hasAttribute?.('data-canvas-settings')) continue;
          el.removeAttribute('tabindex');
          if (el.getAttribute('role') === 'button') el.removeAttribute('role');
        }
        node.querySelectorAll('[data-export-hide]:not([data-cam])').forEach(el => { el.remove(); });
        strip('data-canvas-input');
        strip('data-canvas-settings');
        strip('data-canvas-name');
        strip('data-lolly-paint');
        if (format !== 'penpot') strip('data-lolly-bind');
      }
      if (format === 'docx') {
        const [{ domToRichDoc }, { writeDocx }] = await Promise.all([
          import('@lolly-tools/node-shell/doc-blocks'),
          import('@lolly/engine'),
        ]);
        const { title, blocks, media } = await domToRichDoc(node);
        const m = opts.meta;
        const srcAuthor =
          node.getAttribute?.('data-source-author') ||
          node.querySelector?.('[data-source-author]')?.getAttribute('data-source-author') ||
          undefined;
        const bytes = writeDocx({
          ...(title ? { title } : {}),
          blocks,
          media,
          meta:
            m || srcAuthor
              ? {
                  description: m?.description,
                  source: m?.source,
                  contact: m?.contact,
                  author: m?.author,
                  sourceAuthor: srcAuthor,
                }
              : null,
        });
        return new Blob([bytes as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
      }
      if (format === 'html') {
        if (opts.portableDocument || opts.sourceDocument?.toolId === 'design') throw Object.assign(new Error('Portable HTML with embedded fonts needs a browser.'), { code: 'NEEDS_BROWSER' });
        // Strip any template <script> (editor-runtime helpers - e.g. a canvas
        // auto-resize hook) before serialising: the exported markup is static, and
        // the web shell's HTML export (renderStaticHtml) does the same. Clone so the
        // live node is left untouched.
        const clone = node.cloneNode(true) as Element;
        clone.querySelectorAll('script').forEach((el) => el.remove());
        return new Blob([clone.outerHTML], { type: 'text/html' });
      }
      // A Design frame is drawn from the engine's drawing operations when they carry the
      // whole page (plan 295, P3d), with no browser; otherwise the browser tier draws the page.
      if (format === 'pdf' && opts.sourceDocument?.toolId === 'design') {
        const { designOpsPdfNode, DESIGN_PDF_BROWSER_REQUIRED } = await import('@lolly-tools/node-shell/design-ops-pdf');
        const page = await designOpsPdfNode(node, opts as import('@lolly-tools/node-shell/pdf-finishing').PdfFinishingOpts, host, { repoRoot: REPO_ROOT });
        if (page && 'pdf' in page) { await noteDesignOps(opts, page.ingredients); return page.pdf; }
        throw Object.assign(new Error(`This Design document needs a browser engine for PDF because ${page && 'reason' in page ? page.reason : 'it is not a Design document'}`), { code: DESIGN_PDF_BROWSER_REQUIRED });
      }
      let designOpsReason: string | undefined;
      if ((format === 'svg' || format === 'svgz') && opts.sourceDocument?.toolId === 'design') {
        // The snapshot precedes the story-composition hook; the browser owns that page.
        if (String(opts.sourceDocument.values.textDocument ?? '').trim()) throw new Error(`This Design page needs a browser engine for ${format.toUpperCase()} because the document composes text stories`);
        // A caller that draws the operations itself (the lolly-render route in
        // design-still.ts) takes the compiled page through the sink; the SVG is not written.
        const drawingSink = (opts as { drawingSink?: unknown }).drawingSink;
        if (typeof drawingSink === 'function') {
          const { designOpsDrawingNode } = await import('@lolly-tools/node-shell/design-ops-svg');
          const compiled = await designOpsDrawingNode(node, opts, host, { repoRoot: REPO_ROOT });
          if (compiled && 'drawing' in compiled) {
            await noteDesignOps(opts, compiled.ingredients);
            drawingSink(compiled.drawing);
            return new Blob([], { type: 'image/svg+xml' });
          }
          if (compiled) designOpsReason = compiled.reason;
        } else {
          const { designOpsSvgNode } = await import('@lolly-tools/node-shell/design-ops-svg');
          const page = await designOpsSvgNode(node, opts, host, { repoRoot: REPO_ROOT });
          if (page && 'svg' in page) {
            await noteDesignOps(opts, page.ingredients);
            const bytes = new TextEncoder().encode(page.svg);
            return new Blob([format === 'svgz' ? gzip(bytes) as BlobPart : bytes], { type: 'image/svg+xml' });
          }
          if (page) designOpsReason = page.reason;
        }
      }
      if (format === 'svg' || format === 'svgz') {
        const svg = rootSvgOf(node);
        if (!svg) {
          if (designOpsReason) throw Object.assign(new Error(`This Design page needs a browser engine for ${format.toUpperCase()} because ${designOpsReason}`), { code: 'NEEDS_BROWSER' });
          throw new Error('SVG export requires the template\'s root drawable to be an <svg> (HTML-layout tools need a browser engine - use the desktop app or the web shell)');
        }
        // Honour requested dimensions (incl. physical units like "210mm"): set
        // width/height in the unit and ensure a px viewBox so it scales.
        const dw = parseDimension(opts.width);
        const dh = parseDimension(opts.height);
        if (dw || dh) {
          if (!svg.getAttribute('viewBox')) {
            const vw = dw ? toCssPx(dw) : (parseFloat(svg.getAttribute('width') as string) || 0);
            const vh = dh ? toCssPx(dh) : (parseFloat(svg.getAttribute('height') as string) || 0);
            if (vw && vh) svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
          }
          if (dw) svg.setAttribute('width', toCssLength(dw));
          if (dh) svg.setAttribute('height', toCssLength(dh));
        }
        // TEXT AS PATHS (contract section 6a). Every other vector format this shell writes
        // (emf/eps/dxf) already outlines through the same host.text; svg kept live
        // <text>, so a recipient without the font silently got a different design.
        // `--text=live` (opts.text) is the documented opt-out for anyone who wants an
        // editable SVG; a run whose font cannot be resolved keeps its <text> and warns,
        // because unlike EMF, SVG can represent live text and a hard failure on the
        // everyday format would be worse than a warned fallback.
        {
          const res = await outlineSvgText(svg, host, {
            textReport, liveOnly: opts.text === 'live',
            getComputedStyle: w.getComputedStyle ? (el: Element) => { try { return w.getComputedStyle(el); } catch { return null; } } : null,
          });
          for (const f of res.fallbacks) opts.onTextFallback?.(f);
          const filled = fillNotice(res.filled);
          if (filled) opts.onFillNotice?.(filled);
        }
        const raw = w.XMLSerializer
          ? new w.XMLSerializer().serializeToString(svg)
          : svg.outerHTML;
        const xml = injectSvgMeta(raw, opts.meta); // embed authorship provenance
        const full = '<?xml version="1.0" standalone="no"?>\n' + xml;
        if (format === 'svgz') {
          // SVGZ is literally gzip(SVG) - same provenance-bearing markup, ~60-70%
          // smaller. gunzip on read recovers the identical bytes.
          const gz = gzip(new TextEncoder().encode(full));
          return new Blob([gz as BlobPart], { type: 'image/svg+xml' });
        }
        reportText();
        return new Blob([full], { type: 'image/svg+xml' });
      }
      if (format === 'emf') {
        // EMF is pure bytes built from SVG primitives - no rasteriser needed, so
        // it joins svg as a CLI-native format for native-<svg> tools. Text default
        // INVERTS the other vector formats' (contract section 6a note): a plain
        // <text> run stays LIVE - a real GDI font + string record, editable in
        // Office / Google Drawings, no host.text needed - and only runs GDI text
        // can't express (tracking, features, stroke, skew) are outlined via
        // host.text (createNodeTextAPI above), where an unresolvable family still
        // throws. `--text=outline` forces the old always-text-as-paths output.
        // An outlined run no font can draw goes in as a picture, which needs a text
        // renderer: the walk stops with NEEDS_BROWSER and the browser tier draws the file.
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('EMF export requires an <svg> in the template (HTML-layout tools need a browser engine - use the desktop app)');
        const ir = await svgDomToIr(svg, { host, resolveFont: cliResolveFont(host, collectFill), background: opts.background, textMode: opts.text === 'outline' ? 'outline' : 'live', uncoveredText: 'picture', textReport });
        reportFill();
        const bytes = emitEmf(ir, { width: opts.width, height: opts.height, unit: opts.unit, dpi: opts.dpi });
        // application/x-msmetafile, not RFC 7903 image/emf - Google Drive only
        // opens metafiles in Google Drawings/Slides under the legacy type.
        reportText();
        return new Blob([bytes as BlobPart], { type: 'application/x-msmetafile' });
      }
      if (format === 'penpot') {
        // A Penpot design file (plans/178). Like emf/eps this is pure bytes over the
        // tool's own <svg> - no rasteriser, no browser - so `--export=penpot` works
        // headless for every SVG-native tool. The ENGINE owns all of it (the lowering,
        // the schema, the token filter); this branch only serialises the DOM, reads the
        // brand off host.tokens and zips what comes back.
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('Penpot export requires an <svg> in the template (HTML-layout tools need a browser engine - use the desktop app)');
        const svgText = w.XMLSerializer ? new w.XMLSerializer().serializeToString(svg) : svg.outerHTML;
        const name = opts.meta?.tool?.trim() || 'From Lolly';
        // The brand: the SAME two reads the web shell's penpot-brand.ts makes - the raw
        // multi-set token document (which is already Penpot's own tokens.json shape) and
        // the resolved swatches for the file's Assets tab. Typographies are a web-shell
        // font-role read and are simply absent here; the archive is valid without them.
        const palette = (await tokenSet()).colors()
          .filter(c => typeof c.value === 'string' && /^#[0-9a-f]{6,8}$/i.test(c.value))
          .map(c => ({ name: c.name || c.path, path: c.group ?? undefined, color: c.value }));
        const shared = { name, tokens: await resolvedDoc(), palette, generatedBy: `lolly/${ENGINE_VERSION}` };
        // The engine's notes sink: the reasons a lowering declined survive its null return.
        const why: string[] = [];
        const lowered = svgToPenpotDoc(svgText, { ...shared, background: opts.background, notes: why });
        // A `data:` <image> is decoded by the engine itself; anything else would need a
        // fetch, and an unresolved placeholder is simply not added - the writer drops an
        // image shape whose media is missing and lists that in its warnings.
        let doc = lowered?.doc;
        if (!doc) {
          // Nothing Penpot has a construct for: keep the SVG whole as one picture on
          // one board, so a lowering that declines never costs fidelity.
          //
          // AND REPORT IT. The lowering's own `notes` ride the result it declined to
          // return, so this branch is the only place the flatten can be reported at
          // all - without this line, `--export=penpot` on a render carrying one
          // `<filter>` exits 0, prints nothing, and hands back an uneditable picture
          // to someone who asked for an editable document. The archive is valid and
          // loses no fidelity, so this is a warning and not a failure.
          host.log('warn', 'penpot: the render was kept whole as one picture, not lowered to editable shapes - '
            + (why.length ? why.join('; ') : 'something in it (a filter, mask, clip path, pattern, <use> or inline <style>) has no Penpot construct')
            + '. The board carries the whole SVG as one image, so nothing is lost, but the shapes are not separable in Penpot.');
          const bytes = new TextEncoder().encode(svgText);
          const size = imageDimensions(bytes, 'image/svg+xml') ?? { w: 1000, h: 1000 };
          doc = imageToPenpotDoc(
            { id: penpotUuid(), name, mtype: 'image/svg+xml', width: size.w, height: size.h, bytes },
            { ...shared, background: opts.background },
          );
        }
        // Each top-level board becomes a reusable component (plans/222), so the
        // browser-free native-SVG export matches the Tier-B web-shell one.
        markToolComponents(doc, name);
        const build = buildPenpotEntries(doc);
        for (const note of lowered?.notes ?? []) host.log('warn', `penpot: ${note}`);
        for (const wmsg of build.warnings) host.log('warn', `penpot: ${wmsg}`);
        const files: Record<string, Uint8Array> = {};
        const enc = new TextEncoder();
        for (const [path, content] of Object.entries(build.entries)) {
          files[path] = typeof content === 'string' ? enc.encode(content) : content;
        }
        return new Blob([zipSync(files) as BlobPart], { type: PENPOT_MIME });
      }
      if (format === 'eps' || format === 'eps-cmyk') {
        // EPS is vector PostScript built from the same SVG IR as EMF - text is
        // outlined upstream (svgDomToIr shapes live <text> via host.text; an
        // unresolvable family throws), so the emitter writes no fonts. eps-cmyk
        // is DeviceCMYK separated through the press condition's profile (the
        // bundled FOGRA39 one by default, the device formula for a condition with
        // none; packages/node-shell/src/press-separation-node.ts). It carries no
        // embedded output intent, same as the web shell.
        //
        // The brand cmykPalette IS threaded now, through the SAME shared builder
        // the web shell's three CMYK sinks use (engine/src/cmyk-palette.ts). It
        // used to be omitted here, which made the finish fix web-only: a brand
        // declaring a Gold spot with finish 'foil' got a naive
        // rgb→cmyk gold build out of `lolly … --export=eps-cmyk`, silently, with
        // nothing in the file saying so. A finish now resolves to
        // FINISH_MASK_CMYK here exactly as it does in the browser.
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('EPS export requires an <svg> in the template (HTML-layout tools need a browser engine - use the desktop app)');
        // A run no font can draw goes in as a picture, which needs a text renderer: the
        // walk stops with NEEDS_BROWSER and the browser tier draws the file.
        const ir = await svgDomToIr(svg, { host, resolveFont: cliResolveFont(host, collectFill), background: opts.background, label: 'EPS', uncoveredText: 'picture', textReport });
        reportFill();
        reportText();
        const separate = format === 'eps-cmyk' ? (await pressSeparationFor(opts.colorProfile)).separate : undefined;
        const text = emitEps(ir, {
          width: opts.width, height: opts.height, unit: opts.unit, dpi: opts.dpi,
          cmyk: format === 'eps-cmyk',
          ...(separate ? { cmykPalette: await brandCmykPalette(host, separate, { spotsAsProcess: opts.spotsAsProcess === true }), separate } : {}),
          meta: opts.meta as { title?: string } | undefined,
        });
        return new Blob([text], { type: 'application/postscript' });
      }
      if (format === 'dxf') {
        // DXF is the same SVG-IR path as EMF/EPS - a fourth sink on svgDomToIr, so a
        // native-<svg> tool exports vector CAD DXF browser-free (no 150MB Chromium for
        // what is fundamentally text). Text is outlined upstream (host.text present).
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('DXF export requires an <svg> in the template (HTML-layout tools need a browser engine - use the desktop app)');
        const ir = await svgDomToIr(svg, { host, resolveFont: cliResolveFont(host, collectFill), background: opts.background, label: 'DXF', uncoveredText: 'refuse', textReport });
        reportFill();
        reportText();
        const { text } = emitDxf(ir, { width: opts.width, height: opts.height, unit: opts.unit, dpi: opts.dpi });
        return new Blob([text], { type: 'image/vnd.dxf' });
      }
      if (format === 'wmf') {
        // WMF is the 16-bit ancestor of EMF - a fifth sink on the SAME svgDomToIr
        // vector path, wired identically. Text is outlined upstream (host.text
        // present; an unresolvable family throws - the text-as-paths guard). The
        // metadata flag is accepted for call-site symmetry but is a no-op: WMF has
        // no comment record to carry a source URL.
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('WMF export requires an <svg> in the template (HTML-layout tools need a browser engine - use the desktop app)');
        const ir = await svgDomToIr(svg, { host, resolveFont: cliResolveFont(host, collectFill), background: opts.background, label: 'WMF', uncoveredText: 'picture', textReport });
        reportFill();
        reportText();
        const bytes = emitWmf(ir, { width: opts.width, height: opts.height, unit: opts.unit, dpi: opts.dpi });
        // Same legacy metafile type as EMF above - Drive's Drawings import
        // matches application/x-msmetafile for WMF too.
        return new Blob([bytes as BlobPart], { type: 'application/x-msmetafile' });
      }
      if (format === 'exr' || format === 'hdr') {
        // The pro float formats (plans/61-deeprichpixels.md section 6 B3, surfaced CLI-first per
        // section 10 item 4): the engine's own OpenEXR / Radiance writers over a resvg raster
        // of THIS tool's SVG. Browser-free, so they belong on this side of the tier
        // split rather than in raster.ts's Tier B.
        //
        // Two refusals, in order, both loud (their wording deliberately avoids run.ts's
        // "fall back to HTML" signature - a pro-format request must never quietly
        // become a .html file):
        //   1. no root <svg> → this tool needs layout, which jsdom cannot do;
        //   2. no `hdr=` → the raster is 8-bit sRGB and float would be padding.
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('EXR/HDR export needs the template\'s root drawable to be a vector image (HTML-layout tools have no browser-free raster here - use the desktop app or the web shell)');
        // Lazy: pulls in resvg (a native module) and the engine's EXR/Radiance writers
        // only when a pro format is actually asked for.
        const { renderDeepRaster, deepFormatMime } = await import('@lolly-tools/node-shell/raster');
        // Physical units convert through the engine's own unit maths at the export
        // DPI, exactly like every other CLI format (--width=210 --unit=mm --dpi=300).
        const dpi = opts.dpi ?? 300;
        const px = (v: string | number | undefined, fallback: number): number => {
          const d = parseDimension(v);
          return d ? Math.max(1, Math.round(toPixels(d, dpi))) : fallback;
        };
        const width = px(opts.width, parseFloat(svg.getAttribute('width') as string) || 1280);
        const height = px(opts.height, parseFloat(svg.getAttribute('height') as string) || 720);
        // A float format with no `hdr=` refuses before anything is drawn (renderDeepRaster).
        const source = opts.hdr ? await resvgSource(svg, format, width, height) : { svg: '', placement: undefined };
        const { bytes, mime } = await renderDeepRaster({
          svg: source.svg,
          width,
          height,
          ...(source.placement ? { placement: source.placement } : {}),
          format,
          hdr: opts.hdr ?? null,
          depth: opts.depth,
          log: (level, message) => host.log(level, message),
        });
        return new Blob([bytes as BlobPart], { type: mime || deepFormatMime(format) });
      }
      if (format === 'jxl' || format === 'jxl-lossless') {
        if (opts.hdr || opts.depth && opts.depth !== 8) throw new Error('JPEG XL render export currently supplies 8-bit sRGB pixels.');
        if (opts.c2pa) throw new Error('JPEG XL Content Credentials are unavailable. Choose PNG for a signed export.');
        if (opts.durable) throw new Error('JPEG XL neural watermarking needs the browser engine.');
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('JPEG XL HTML rendering needs a browser engine.');
        const { rasterizeSvgToRgba } = await import('@lolly-tools/node-shell/raster');
        const { runJxl } = await import('@lolly-tools/node-shell/jxl');
        const { jxlWithXmp } = await import('../../../engine/src/jxl-container.ts');
        const { embedWatermark, canCarryWatermark, LOSSLESS_STRENGTH } = await import('@lolly/engine');
        const dpi = opts.dpi ?? 300;
        const px = (v: string | number | undefined, fallback: number): number => {
          const d = parseDimension(v); return d ? Math.max(1, Math.round(toPixels(d, dpi))) : fallback;
        };
        const width = px(opts.width, parseFloat(svg.getAttribute('width') as string) || 1280);
        const height = px(opts.height, parseFloat(svg.getAttribute('height') as string) || 720);
        if (width * height > 8_000_000 || width > 16384 || height > 16384) throw new Error('JPEG XL encoding is limited to 8 megapixels.');
        const source = await resvgSource(svg, format, width, height);
        const frame = await rasterizeSvgToRgba(source.svg, width, height, { placement: source.placement });
        const pixels = opts.imprint !== false && canCarryWatermark(width, height)
          ? embedWatermark(frame.data, { width, height, ...(format === 'jxl-lossless' ? { strength: LOSSLESS_STRENGTH } : {}) }) : frame.data;
        const result = await runJxl({ operation: 'encode', bytes: pixels, width, height, options: { quality: opts.quality, lossless: format === 'jxl-lossless' } });
        return new Blob([jxlWithXmp(result.bytes, (await import('../../../engine/src/image-meta.ts')).buildExportXmp(opts.meta)) as BlobPart], { type: 'image/jxl' });
      }
      if (format === 'bmp') {
        // BMP joins exr/hdr as a browser-free raster: the engine's own encoder over a
        // resvg raster of THIS tool's SVG (no Chromium). Uncompressed Windows Bitmap - 
        // the escape hatch for a legacy/embedded consumer that can't read a PNG. The
        // Lolly pixel Imprint is embedded by default (BMP has no metadata box for a
        // C2PA manifest, so the in-pixel mark is its only provenance); --imprint=0
        // resolves opts.imprint to false and it is skipped.
        const svg = rootSvgOf(node);
        if (!svg) throw new Error('BMP export requires an <svg> in the template (HTML-layout tools need a browser engine - use the desktop app)');
        const { rasterizeSvgToBmp } = await import('@lolly-tools/node-shell/raster');
        const dpi = opts.dpi ?? 300;
        const px = (v: string | number | undefined, fallback: number): number => {
          const d = parseDimension(v);
          return d ? Math.max(1, Math.round(toPixels(d, dpi))) : fallback;
        };
        const width = px(opts.width, parseFloat(svg.getAttribute('width') as string) || 1280);
        const height = px(opts.height, parseFloat(svg.getAttribute('height') as string) || 720);
        const source = await resvgSource(svg, format, width, height);
        const bytes = await rasterizeSvgToBmp(source.svg, width, height, { imprint: opts.imprint !== false, placement: source.placement });
        return new Blob([bytes as BlobPart], { type: 'image/bmp' });
      }
      // The remedy list is NODE_FORMATS itself, not a hand-kept copy of it: the two
      // drifted, so the message offered formats the engine no longer claims and omitted
      // `md`, which works. A remedy a reader cannot act on is worse than no remedy.
      const { NODE_FORMATS } = await import('@lolly-tools/node-shell/raster');
      throw new Error(`CLI shell does not support format "${format}" (needs a browser engine). Use one of the browser-free formats (${NODE_FORMATS.join(', ')}), a pro float format (exr, hdr - with hdr=1), install the render tier with \`lolly install-browser\`, or run the Tauri-bundled CLI for raster/pdf/zip.`);
    },
    async download() {
      throw new Error('CLI cannot trigger a browser download - pipe the blob to a file via --output');
    },
    // Transform-path delivery has no browser download in the CLI; the runner
    // (run.js) writes the exportFile bytes to --output / stdout directly. This
    // stub keeps the bridge surface complete and fails clearly if a hook calls it.
    async file() {
      throw new Error('CLI delivers transformed files via --output (run.js writes the bytes), not host.export.file');
    },
    // Seal files a tool holds into a Linux package (plan 197 M5). Real in the CLI:
    // it returns the package bytes, which the tool's exportFile hook returns and
    // run.js writes to --output. The engine owns the format.
    async pack(spec: import('@lolly-tools/core').ExportPackSpec): Promise<Uint8Array> {
      const { buildLinuxPack, buildHomeTarball } = await import('@lolly/engine');
      if (spec.target === 'tar.gz') return buildHomeTarball(spec.files ?? []);
      return buildLinuxPack({
        type: spec.type,
        meta: { ...spec.meta },
        ...(spec.fonts ? { fonts: spec.fonts } : {}),
        ...(spec.foundry ? { foundry: spec.foundry } : {}),
        ...(spec.appstream ? { appstream: spec.appstream } : {}),
        ...(spec.icons ? { icons: spec.icons } : {}),
        ...(spec.files ? { files: spec.files } : {}),
      });
    },
    // The pixel Imprint / durable mark are a raster+canvas enhancement; the lean
    // headless CLI has no rasteriser, so it returns the bytes unchanged (progressive
    // enhancement, per the host.export.imprint contract). The C2PA credential - the
    // portable mark - is still applied by host.c2pa.sign either way.
    async imprint(bytes: Uint8Array): Promise<Uint8Array> { return bytes; },
  };

  // Page capture - navigate a URL in the scoped Chromium and read back its pixels. The
  // CLI ships the same browsers.ts as the TUI, so this is now real (not a stub): a tool
  // that calls host.capture.page in a hook works when a browser is installed, and gets a
  // clear, actionable BrowserError (`lolly install-browser`) when it isn't. Mirrors the
  // TUI bridge. (url-shot's EXPORT is routed straight to captureUrl in run.ts, bypassing
  // this - but this fulfils the 'capture' capability for the hook + non-CLI callers.)
  host.capture = {
    async page(spec) {
      if (spec.isolation) throw new Error('This host does not provide isolated public page capture.');
      const { bytes, mime } = await captureUrl(
        {
          url: spec.url, scrollDepth: spec.scrollDepth ?? 0, waitMs: spec.waitMs ?? 500,
          css: spec.css ?? '',
          cropLeft: spec.crop?.left ?? 0, cropRight: spec.crop?.right ?? 0,
          cropTop: spec.crop?.top ?? 0, cropBottom: spec.crop?.bottom ?? 0,
          recolor: 'none', tintColor: '#111111', hue: 0,   // recolor 'none' ⇒ tint unused
          zoom: 1,                                          // zoom rides in spec.css (html{zoom:…})
        },
        'png',
        { width: spec.width, height: spec.height ?? spec.width, dpi: (spec.dpr ?? 1) * 96 },
        { publicOnly: capturePublicOnly },
      );
      const url = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
      return { source: 'remote', id: `capture:${spec.url}`, type: 'raster', format: 'png', url, width: spec.width, height: spec.height };
    },
  };

  // PDF metadata inspect + strip is pure pdf-lib and needs no browser.
  host.pdf = createPdfAPI();
  host.pdf.accessibility = async (bytes) => {
    const [{ checkPdfAccessibility }, { summarisePdfAccessibility }] = await Promise.all([import('@lolly-tools/node-shell/pdf-a11y-node'), import('../../../engine/src/pdf-accessibility.ts')]);
    return summarisePdfAccessibility(await checkPdfAccessibility(bytes));
  };

  // pdf.redact + pdf.pages (plan 183 WS4) - the two PdfAPI members that REBUILD
  // PIXELS. They used to be web-only, so `lolly redact` on a PDF escalated a black
  // rectangle into a 200 MB Chromium. The page render is the app's own interpreter
  // (the engine's interpretPdfPage → pdfNodesToSvg) rasterised by resvg, and the
  // bars are burned by @napi-rs/canvas over the SAME shared maths the web half uses
  // (packages/node-shell/src/pdf-redact-core.ts), so a bar covers identical pixels
  // on both. ATTACHED ONLY IF the canvas package resolves - the contract makes both
  // members optional per method precisely so a shell can lack them, and a tool
  // feature-detects `host.pdf?.redact` rather than assuming.
  const pdfCanvas = createNodePdfRedact();
  if (pdfCanvas) {
    host.pdf.redact = pdfCanvas.redact;
    host.pdf.pages = pdfCanvas.pages;
  }

  // host.raster (v1.105) - the realm-portable raster primitives, over the same
  // canvas. `canRaster()` is the sync probe a tool branches on before deciding what
  // to render, and it now answers honestly here instead of being absent (which every
  // hook reads as "headless, refuse"). Conditional for the same reason as above.
  const raster = createNodeRasterAPI({ ...(publicOnlyAssets ? { readUrl: readHostedSource } : {}), ...(decodeLimits ? { limits: decodeLimits } : {}) });
  if (raster) host.raster = raster;

  // host.c2pa.sign (v1.85; widened v1.104) - freshly sign a manifest into finished
  // bytes. The engine's embedC2pa is DOM-free, so the lean CLI signs exactly like the
  // web shell: the any-media authorship path (author/©/licence over an existing file,
  // nested manifests preserved as ingredients) and the redact derivative path. Ephemeral
  // on-device signer by default; an enrolled identity (env/config) fixes the window.
  host.c2pa = {
    async sign(bytes: Uint8Array, format: string, opts: C2paSignOpts = {}): Promise<Uint8Array> {
      if (!C2PA_FORMATS.includes(format)) throw new Error(`no C2PA container for '${format}'`);
      // A render of a rondocode song (plan 301): the engine words and writes its
      // credential (engine/src/rondo-sign.ts), so a song exported here says what
      // the same export says in the web shell. Same signer rule as below.
      if (opts.rondo) {
        const { signRondoFile } = await import('../../../engine/src/rondo-sign.ts');
        const { song, name, ...facts } = opts.rondo;
        let id: { signer: unknown; notBefore: Date; notAfter: Date } | null = null;
        try {
          const { resolveSigningIdentity } = await import('@lolly-tools/node-shell/signing-identity');
          id = await resolveSigningIdentity({});
        } catch { /* no identity configured - ephemeral */ }
        return signRondoFile(bytes, format, {
          song, name, facts, generator: 'Lolly',
          ...(id ? { signer: id.signer as never, dates: { notBefore: id.notBefore, notAfter: id.notAfter } } : {}),
        });
      }
      const imported = opts.action === 'imported'
        || (opts.action == null && (opts.author != null || opts.rights != null || (opts.ingredients?.length ?? 0) > 0));
      // Explicit artist-asserted author/rights win; else the profile identity, gated by
      // the same "Use my details" opt-in the render path (buildExportC2paOpts) uses.
      const author = opts.author != null
        ? (typeof opts.author === 'string' ? (opts.author.trim() ? { name: opts.author.trim() } : undefined) : opts.author)
        : (profile.useDetails === true && profile.firstname
          ? { name: [profile.firstname, profile.lastname].filter(Boolean).join(' '), ...(profile.email ? { email: profile.email } : {}) }
          : undefined);
      const rights = opts.rights != null ? (opts.rights.trim() || undefined) : undefined;
      const actions = imported
        ? [{ action: 'c2pa.metadata', description: opts.description || 'Author, copyright and licence embedded' },
           ...(opts.imprinted ? [{ action: 'c2pa.edited', description: 'Embedded a durable Lolly pixel watermark' }] : [])]
        : (() => { const a = exportActionSteps(format, {}); a.splice(1, 0, { action: 'c2pa.redacted', description: opts.description || 'Covered content removed and the file rebuilt' }); return a; })();
      // Additive by construction: with nothing configured resolveSigningIdentity
      // returns null and the ephemeral self-signed signer applies, unchanged.
      let identity: { signer: unknown; notBefore: Date; notAfter: Date } | null = null;
      try {
        const { resolveSigningIdentity } = await import('@lolly-tools/node-shell/signing-identity');
        identity = await resolveSigningIdentity({});
      } catch { /* no identity configured - ephemeral */ }
      return await embedC2pa(bytes, format, {
        title: opts.title || 'Embed, Imprint & Track',
        claimGenerator: 'Lolly lolly.tools',
        generatorInfo: { name: 'Lolly', version: ENGINE_VERSION },
        ...(author ? { author } : {}),
        ...(rights ? { rights } : {}),
        actions,
        ...(opts.ingredients?.length ? { ingredients: opts.ingredients } : {}),
        ...(identity
          ? { signer: identity.signer as never, dates: { notBefore: identity.notBefore, notAfter: identity.notAfter } }
          : { dates: { notBefore: new Date(Date.now() - 60_000), notAfter: new Date(Date.now() + 30 * 86_400_000) } }),
      });
    },
    async readIngredients(bytes: Uint8Array) {
      try { return collectIngredients(bytes); } catch { return []; }
    },
  };

  // PPTX deck inspect + rebrand. The web impl already isolates its two host
  // dependencies (fflate zip codec, injectable XML parser), so the CLI reuses
  // it wholesale - jsdom's DOMParser stands in for the browser's.
  host.pptx = createPptxAPI({ parseXml: (xml) => new w.DOMParser().parseFromString(xml, 'application/xml') });

  // Compose - render another tool to an embeddable asset (tool composition).
  // The lean node CLI has no rasteriser, so it composes only children that export
  // to svg/data (same stance as host.export above) - a raster child throws and the
  // runtime omits that slot gracefully. Result is a data: URL (jsdom has no
  // URL.createObjectURL). Mirrors run.js's render path (hydrate into a node →
  // host.export.render), with watermark/provenance suppressed (intermediate asset).
  const composeFetchFile = readToolText;
  host.compose = {
    async render(spec) {
      const { toolId, inputs = {}, format, width, height, unit, dpi, _stack = [] } = (spec ?? {}) as ComposeSpec;
      if (typeof toolId !== 'string' || !toolId) throw new Error('compose: missing toolId');
      assertComposeStack(_stack, toolId); // engine-owned cycle/depth policy, shared with every shell
      const childTool = await loadTool(toolId, composeFetchFile);
      // Pass the ANCESTOR stack (_stack), not `path`: createRuntime re-appends the
      // child's id, so `path` would double-count and hit the depth guard early.
      // The child is drawn at the size asked for, so it is told that canvas size (engine 1.293).
      const childRuntime = await createRuntime(childTool, host, inputs as Parameters<typeof createRuntime>[2], {
        composeStack: _stack, canvasSize: canvasSizeOf(width, height, unit || 'px'),
      });
      const el = w.document.createElement('div');
      el.innerHTML = childRuntime.getHydrated();
      // A composed child is exported through host.export.render directly, never
      // through childRuntime.export, so the emoji pass has to be called here or
      // the child would be the one surface that still drew a system glyph. The
      // child carries no emoji style of its own yet (ComposeSpec has no field for
      // one), so its emoji come out as the neutral placeholder rather than as the
      // parent's chosen set.
      await childRuntime.applyEmojiToDom(el);
      // Compose children get the same brand vars as the top-level canvas
      // (plans/archive/brand-token-contract.md section 3 injection rules). For html-format
      // children the wrapper div (with its inline vars) is what's serialised;
      // the svg serialiser excludes the wrapper root, so standalone svg
      // children still rely on their var() fallbacks (accepted class).
      await applyBrandVars(el, host);
      const fmt = format ?? childTool.manifest.render.formats[0]!;
      // Honour requested dimensions - host.export (CLI svg) parses a unit-qualified
      // width/height via parseDimension; px passes through as a number.
      const u = unit || 'px';
      const qual = (v: number | null | undefined): string | number | undefined => (typeof v === 'number' && v > 0 ? (u !== 'px' ? `${v}${u}` : v) : undefined);
      const blob = await host.export.render(el, fmt as ExportFormat, { width: qual(width), height: qual(height), dpi, embedMeta: false, watermark: false });
      const buf = Buffer.from(await blob.arrayBuffer());
      return prepareJxlAsset({
        source: 'remote',
        id: `compose:${toolId}`,
        type: fmt === 'svg' ? 'vector' : 'raster',
        format: fmt,
        url: `data:${mimeFor(fmt)};base64,${buf.toString('base64')}`,
      }, buf);
    },

    // Render a pasted/stored Lolly tool URL to an AssetRef whose id is the
    // canonical embed URL - the same contract as the web bridge, so a tool-sourced
    // asset re-resolves in CLI/headless runs too (svg works; a raster child throws
    // and the caller leaves the slot empty, matching host.compose.render's stance).
    async renderUrl(url, opts = {}) {
      const parsed = parseToolUrl(url);
      if (!parsed) return null;
      let childTool!: Awaited<ReturnType<typeof loadTool>>;
      try { childTool = await loadTool(parsed.toolId, composeFetchFile); } catch { return null; }
      // A pasted link may carry packed state (`?z=…`); expand before parsing. The
      // embed id below is minted from the EXPANDED query too - the packed query's
      // only param is the reserved `z`, which gets stripped, so a packed link would
      // otherwise render (and persist) as all defaults. Same as the web bridge.
      const query = await expandQuery(parsed.query);
      const st = parseUrlState(query, childTool.manifest);
      const supported = (childTool.manifest.render?.formats ?? []).map(f => String(f).toLowerCase());
      const norm = (f: string | null | undefined) => { const x = String(f || '').toLowerCase(); return x === 'jpeg' ? 'jpg' : x; };
      const format = norm(opts.format) || norm(parsed.format)
        || (supported.includes('svg') ? 'svg' : supported[0]);
      const width = opts.width ?? st.width ?? undefined;
      const height = opts.height ?? st.height ?? undefined;
      const unit = opts.unit ?? st.unit ?? undefined;
      const dpi = opts.dpi ?? st.dpi ?? undefined;
      let ref!: AssetRef;
      try {
        ref = await host.compose!.render({
          toolId: parsed.toolId, inputs: st.values,
          format: format as ExportFormat, width, height, unit, dpi, _stack: opts._stack ?? [],
        });
      } catch { return null; }
      if (!ref) return null;
      const q = new URLSearchParams(query);
      for (const k of RESERVED) q.delete(k);
      // A link's own theme choices stay in its id, as in the web bridge's composeEmbedId
      // (plans/319 A6), so a session the CLI re-renders keeps them in the links it
      // writes. The CLI does not yet draw the child in them.
      if (st.tokenSelection && Object.keys(st.tokenSelection).length) q.set('_themes', JSON.stringify(st.tokenSelection));
      if (width) q.set('w', String(width));
      if (height) q.set('h', String(height));
      if (unit && unit !== 'px') { q.set('unit', String(unit)); if (dpi) q.set('dpi', String(dpi)); }
      const id = buildEmbedUrl({ toolId: parsed.toolId, format, query: q.toString() });
      // No re-parseable identity (too long) → don't persist a dead slot: a
      // `compose:<toolId>` id can't re-resolve on load (same stance as the web
      // bridge). meta.toolUrl carries the canonical id - it is what drives the
      // live-edit UI and what baking records as provenance (meta.bakedFrom).
      if (!id) return null;
      return {
        ...ref,
        id,
        meta: { ...(ref.meta || {}), tool: parsed.toolId, name: childTool.manifest.name ?? parsed.toolId, toolUrl: id },
      };
    },
  };

  // followRuntimeSelection moves this bridge. Every token and asset read above reads
  // `tokenSelection` when it is called, and the token-set cache is keyed by it, so
  // nothing resolved under the link's choice is served after the move.
  selectionFollowers.set(host, (next) => { tokenSelection = structuredClone(next); });
  return host;
}

// The seven semantic colour slots → namespaced CSS custom properties on the
// canvas root (plans/archive/brand-token-contract.md section 3): `--brand-primary` …
// `--brand-edge`. Reserved --brand-font/--brand-font-text are NOT set yet
// (font rung is a later pass).
const BRAND_VAR_SLOTS = ['primary', 'on-primary', 'secondary', 'surface', 'text', 'muted', 'edge'] as const;

/**
 * Resolve the active brand's semantic colour slots (`color.semantic.*`) via
 * host.tokens and set them as CSS custom properties (`--brand-primary`,
 * `--brand-surface`, …) on the element the tool template hydrates into - the
 * CLI half of the web shell's applyBrandVars, so a semantic-var template
 * renders identically via web, URL mode, and CLI. TokenSet.resolve takes the
 * alias form ({path}) and bare dotted paths under the same rule, so one call
 * covers both. A missing tokens asset or an unresolvable slot sets nothing
 * (never ''), leaving the template's own fallbacks
 * (`var(--brand-primary, #4f83cc)`) in charge.
 */
export async function applyBrandVars(el: HTMLElement, host: HostV1): Promise<void> {
  if (!host.tokens) return;
  for (const slot of BRAND_VAR_SLOTS) {
    let value: unknown;
    try { value = await host.tokens.resolve(`{color.semantic.${slot}}`); } catch { continue; }
    // A string passes through as resolved (oklch()/hex are both valid CSS) - 
    // unless it is alias residue: a `{path}` that never resolved is a missing
    // slot, not a colour (contract section 3), so it sets nothing. Any structured
    // DTCG colour form is normalised to hex by the engine.
    const css = typeof value === 'string' && value
      ? (isAlias(value) ? null : value)
      : colorToHex(value);
    if (css) el.style.setProperty(`--brand-${slot}`, css);
  }
  const { swatchFace, tokenColorVar } = await import('../../../engine/src/color-face.ts');
  const target = el.matches('[data-editing-range="hdr"]') || el.querySelector('[data-editing-range="hdr"]') ? 'rec2020' : 'srgb';
  for (const swatch of await host.tokens.colors()) {
    const value = swatchFace(swatch,target); el.style.setProperty(tokenColorVar(swatch.ref),value);
    const semantic = /^color\.semantic\.([a-z-]+)$/.exec(swatch.path);
    if (semantic) el.style.setProperty('--brand-'+semantic[1],value);
  }
  // The family of leads (plans/319): `--brand-lead-1..n` and `--brand-lead-count`,
  // the same pairs the web shell's applyBrandVars paints. Nothing for a design
  // system with fewer than two colourways, so its canvas is exactly as before.
  let family: readonly { value?: unknown }[] = [];
  try { family = (await host.tokens.family?.('primary')) ?? []; } catch { family = []; }
  for (const [name, value] of brandLeadVars(family)) el.style.setProperty(name, value);
  // A colourway's faces (plan 381): the font slots a colourway sets, in the run's selection,
  // as the web shell's painter gives them. Nothing for a design system whose colourways set none.
  try {
    const doc = host.tokens.snapshot ? (await host.tokens.snapshot()).document : undefined;
    const tokens = host.tokens;
    const { canvasFontVars } = await import('../../../engine/src/canvas-fonts.ts');
    for (const [name, value] of doc ? await canvasFontVars(doc, ref => tokens.resolve(ref)) : []) el.style.setProperty(name, value);
  } catch { /* cosmetic only: the canvas keeps the faces it inherits */ }
}

/**
 * The shipped catalog system's label, trimmed the way the web shell trims it
 * (`stripTokensSuffix` in shells/web/src/lib/design-system/registry.ts): "Lolly
 * Starter Tokens" reads as "Lolly Starter". Kept in step with that function so the
 * two shells record the same label for the same catalog.
 */
export function shippedSystemLabel(name: string | undefined): string {
  if (!name) return 'Lolly';
  return name.replace(/\s+(brand\s+)?(design\s+)?tokens$/i, '').trim() || name;
}

function matchesFilter(meta: CatalogAsset, filter: AssetQuery): boolean {
  if (filter.type && meta.type !== filter.type) return false;
  if (filter.namespace && !meta.id.startsWith(filter.namespace + '/') && meta.id !== filter.namespace) return false;
  if (filter.tags?.length) {
    const tags = new Set(meta.tags ?? []);
    if (!filter.tags.every(t => tags.has(t))) return false;
  }
  if (!filter.includeDeprecated && meta.deprecated) return false;
  return true;
}

function mimeFor(format: string): string {
  switch (format) {
    case 'svg': case 'svgz': return 'image/svg+xml';
    case 'png': return 'image/png';
    case 'jpg': case 'jpeg': return 'image/jpeg';
    case 'webp': return 'image/webp';
    case 'jxl': case 'jxl-lossless': return 'image/jxl';
    case 'bmp': return 'image/bmp';
    // Legacy Windows-metafile type rather than RFC 7903 image/emf|image/wmf:
    // it's the only MIME Google Drive opens in Google Drawings/Slides.
    case 'emf': case 'wmf': return 'application/x-msmetafile';
    case 'eps': case 'eps-cmyk': return 'application/postscript';
    // A .penpot archive IS a zip, but never says so: application/zip is what makes a
    // shell rename the download to .zip, and Penpot's Import wants the .penpot name.
    case 'penpot': return PENPOT_MIME;
    // Pro float formats (plans/61-deeprichpixels.md section 6 B3). `image/x-exr` is the de-facto
    // OpenEXR type (never IANA-registered); `image/vnd.radiance` IS registered for RGBE.
    case 'exr': return 'image/x-exr';
    case 'hdr': return 'image/vnd.radiance';
    case 'json': return 'application/json';
    case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    // A rondocode song's canonical record is JSON (engine/src/rondo-source.ts).
    case 'rondo': return 'application/json';
    default: return 'application/octet-stream';
  }
}

/**
 * The brand palette as a CMYK substitution map, for the CLI's eps-cmyk sink.
 *
 * Built through the ENGINE's `buildCmykPaletteMap` - the same one the web
 * shell's PDF/TIFF/EPS sinks use - so a declared finish resolves to
 * `FINISH_MASK_CMYK` in the terminal exactly as it does in the browser. Before
 * this existed the CLI passed no palette at all, so the finish fix stopped at
 * the shell boundary and `lolly wordmark --export=eps-cmyk` still converted a
 * declared foil into its plausible swatch gold, silently.
 *
 * Total: a brand with no tokens, an unreadable tokens doc or a throwing
 * `host.tokens.colors()` yields an empty map, which is byte-identical to the
 * previous behaviour (every colour falls through to the generic conversion).
 */
async function brandCmykPalette(host: HostV1, separate?: SeparateRgb, options: CmykPaletteOptions = {}): Promise<Map<string, { cmyk: [number, number, number, number] }>> {
  try {
    const colors = await host.tokens?.colors?.();
    if (!Array.isArray(colors) || colors.length === 0) return new Map();
    // `options.spotsAsProcess` (engine 1.324) leaves EPS bytes as they were: EPS has no
    // named plates, so an ink was already its process build here. Passed through so
    // the choice means one thing in every CMYK sink.
    return buildCmykPaletteMap(colors.map(c => ({
      hex: c.value,
      ...(Array.isArray(c.cmyk) ? { cmyk: c.cmyk } : {}),
      label: c.name,
      spot: c.spot ?? null,
    })), separate, options);
  } catch {
    return new Map();
  }
}
