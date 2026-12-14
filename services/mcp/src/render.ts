// SPDX-License-Identifier: MPL-2.0
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import { readTextReportMessage } from '@lolly-tools/node-shell/text-report-transport';
/**
 * The render core - the boundary that makes deployment topology a deploy-time
 * choice (plans/77-mcp-server.md section 5). Two tiers, mirroring the engine/shell split:
 *
 *   Tier A (in-process): svg / emf / eps / data+text formats. jsdom + the engine,
 *     via the headless host. No browser.
 *   Tier A+resvg: svg-native tool → PNG, rasterised by @resvg/resvg-js. No browser.
 *   Tier B (headless Chromium): everything else (HTML-layout raster, pdf, video).
 *     Lazy playwright-core; env-gated so the service runs fully without a browser.
 *
 * `transform()` is the file-in → file-out path for on-device utilities
 * (strip-data, compress-pdf): the tool's exportFile hook produces the bytes.
 */

import {
  createRuntime, parseUrlState, expandQuery, serializeHdr, assertSampleRequest, assertMotionRequest, sampleOutputFormat,
  C2PA_FORMATS, embedC2pa, buildInputModel, serializeUrlState, parseProductionSpec,
  parseDimension, toPixels, canvasSizeOf, PENPOT_MIME,
  attributionCredits, checkAttributionReadback, verifyC2pa, describeIgnoredTokenChoice,
  ignoresTokenAxes, pinIgnoredTokenAxes, resolveTokenSelection, designRecordWords, guidedByWords, readDesignRecord, confirmIntentRecord,
  pdfWithoutCredential, communicationIssues, memberIssues, createTextReport, resolveDesignLayoutFonts,
} from '@lolly/engine';
import type { C2paIntentRecord, IntentRecordOutcome, C2paSourceIngredient, IgnoredTokenChoice, ToolTokenAxes, DesignRecord, CanvasSize, PlacedPictures } from '@lolly/engine';
import type { RightsEvaluationV1 } from '@lolly-tools/core/rights-v1';
import type { EmojiSetInfoV1 } from '@lolly-tools/core/emoji-v1';
import type { ExportBrandSkill, ExportFormat, ExportMeta, ExportOpts, Profile, InputFile, HostV1, IngredientCredential } from '@lolly-tools/core/host-v1';
import type { DesignExportRouteRecord } from '../../../engine/src/design-export-route.ts';
// Deep relative import, as resources.ts does for the design brief: the engine keeps its
// table of text formats out of the barrel, and this server reads it rather than a copy.
import { DATA_FORMATS } from '../../../engine/src/runtime.ts';

import type { ToolManifest } from '../../../engine/src/loader.ts';
// Relative imports (not `@lolly-tools/node-shell/...`): this file is inlined into the
// Vercel MCP bundle, where a bare workspace specifier would dangle (see bridge.ts).
import { inputFindingMessage, missingAssetMessage, assertRenderOk, RenderIntegrityError } from '@lolly-tools/node-shell/render-integrity';
import { isDeepFormat, DeepSourceError, needsFloatScene, drawnRootSvg, finishTierAPng } from '@lolly-tools/node-shell/raster';
import { admitForResvg, isResvgRefusal, placeSvg, readLayout, ResvgRefusedError, routeRefusals, toolAdmission, type ResvgRouteFacts, type SvgPlacement } from '@lolly-tools/node-shell/resvg-admission';
import { pixelWorkCount } from '@lolly-tools/node-shell/canvas';
import { fontLocations, missingFontFailure, missingFonts, missingFontWarning, PICTURE_LIVE_WORDS, probeDesignLayerFonts, type MissingFontPolicy } from '@lolly-tools/node-shell/missing-fonts';
import { probeSvgFonts } from '../../../shells/cli/src/svg-outline.ts';
import { buildExportC2paOpts, placedPicturesIn, recordedDesignInFile } from '@lolly-tools/node-shell/c2pa-opts';
import { withoutSvgCredentials } from '@lolly-tools/node-shell/lolly-file';
import { needsBrowserTier } from '@lolly-tools/node-shell/browser-tier';
import { webGpuLaunchArgs } from '@lolly-tools/node-shell/webgpu-launch';
import { CPU_CANVAS_ARGS } from '@lolly-tools/node-shell/canvas-launch';
import { observeProductionInputs } from '@lolly-tools/node-shell/production-browser';
import { waitForExport, type ExportWait } from '@lolly-tools/node-shell/export-wait';
import { assertExportLocked, exportPasswordRefusal, exposeExportPassword, type ExportLockReading } from '@lolly-tools/node-shell/export-lock';
import { checksInOpenedPage, openSessionInPage, OpenSessionError, packageDesignSession, sessionQuery, shortenUrls } from '@lolly-tools/node-shell/open-session';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadToolCached } from './catalog.ts';
import { followRuntimeSelection, withHost } from './host.ts';
import { withAudioScope } from './audio-runs.ts';
import { prerenderSongInputs, recordedSongs, songIngredientsIn, type ComputedAudioFailure, type ComputedAudioRun, type RondoCaps } from '@lolly-tools/node-shell/audio';
import type { Jsdom } from './host.ts';
import { fontsDir, BROWSERS_DIR } from './paths.ts';
import { webShellBase, webShellReady, closeWebShell } from './webshell.ts';
import { isHostedServer } from './hosted.ts';
import {
  BrowserJobQueue, BrowserQueueFullError, BrowserQueueTimeoutError, browserQueueOptions,
} from './browser-jobs.ts';
import { installBrowserEgressPolicy } from './egress.ts';

/** A Design page the Node bridge drew from the operations: its route and every credentialed picture the document places, on any page (plan 326). */
export interface DrawnHere { pictures: IngredientCredential[]; route: DesignExportRouteRecord | null }

export { closeWebShell };

/** The text formats the engine fills from a tool's sibling template (`DATA_FORMATS` in
 *  engine/src/runtime.ts): json, csv, ics and vcf, then the caption files srt, vtt, ttml
 *  and scc and the palette files css, scss and gpl. The engine hands the host finished
 *  text and nothing is drawn, so each one renders here with no browser. This list used
 *  to be typed out by hand and fell behind the engine: an MCP render of `captions` to
 *  srt went looking for a browser. Reading the engine's table keeps the two together,
 *  and test/text-formats.test.ts pins what the public GET route serves for each one,
 *  so a new engine format fails that test until its headers have been looked at. */
export const ENGINE_TEXT_FORMATS: readonly string[] = Object.keys(DATA_FORMATS);

/** Formats the pure engine can produce without a browser engine (NODE_FORMATS).
 *  Includes the PRO FLOAT formats exr / .hdr (plans/61-deeprichpixels.md section 6 B3): those
 *  are the engine's own OpenEXR / Radiance writers over a resvg raster of the tool's
 *  SVG, so they are browser-free in exactly the sense this set means. They refuse
 *  loudly (400) without an `hdr=` request - see DEEP_FORMATS in node-shell/raster.ts
 *  and section 10's depth-follows-provenance rule.
 *  `penpot` belongs here for the same reason emf/eps do (plans/178): the .penpot
 *  writer is pure engine over the tool's own `<svg>` - no rasteriser and no browser
 *  anywhere in the path - so an SVG-native tool's archive builds in-process. An
 *  HTML-layout tool has no root `<svg>` and escalates to Tier B, exactly as emf does.
 *  The text formats at the end are the engine's own list, above. */
export const TIER_A = new Set(['svg', 'emf', 'eps', 'eps-cmyk', 'dxf', 'exr', 'hdr', 'penpot', 'html', 'md', 'txt', ...ENGINE_TEXT_FORMATS]);

/** Longest raster edge the resvg fast path will produce. A content-sized SVG
 *  (unbounded text → a viewBox that scales with input length) must never dictate
 *  the raster allocation: `fitTo: original` would honour a multi-billion-pixel
 *  intrinsic size verbatim and OOM the process. Mirrors render-get.ts
 *  MAX_EDGE_PX, which only validates the width/height QUERY params - this cap
 *  is what actually bounds the pixels. */
const MAX_RASTER_EDGE_PX = 10_000;

export interface RenderOpts {
  production?: unknown;
  productionRepair?: unknown;
  productionReference?: Uint8Array;
  format?: string;
  width?: number;
  height?: number;
  unit?: string;
  dpi?: number;
  background?: string;
  colorProfile?: string;
  transparentBg?: boolean;
  convertPaths?: boolean;
  password?: string;
  c2pa?: { on: boolean; days: number | null } | null;
  /**
   * The caller named `c2pa` and is owed an answer (`lolly_render`): the file is held to the
   * setting and the result says what it holds, read back. Unset on the public GET route,
   * which forces `c2pa` off for its own reasons and whose bytes do not change.
   */
  c2paAsked?: boolean;
  /** The `hdr=` request (url-mode's HdrSettings dials). Parsed from the query when
   *  not given explicitly; required by the pro float formats. */
  hdr?: { peakNits: number; reach: number; lift: number; richness: number } | null;
  profile?: Profile;
  /** Requested export bit depth (the `depth` reserved param). Threaded so an MCP
   *  render of the same URL produces the same file the CLI does. */
  depth?: 8 | 16 | 'float' | 'auto';
  /** Refuse the Tier-B (Chromium) fallback: browser-free-path failures surface
   *  as a RenderError (400) instead of silently escalating to a full browser
   *  render. Always set by the public unauthenticated GET endpoint, whose
   *  stated policy is browser-free formats only (render-get.ts). */
  noBrowser?: boolean;
  /** Pixel-AREA budget for the resvg PNG fast path, on top of the fixed edge cap.
   *  Set by the public GET endpoint (render-get.ts MAX_RASTER_PIXELS): the edge
   *  cap alone still admits a 10000 x 10000 raster, a 400 MB allocation an
   *  unauthenticated request must not be able to ask for. Unset = edge cap only. */
  maxRasterPixels?: number;
  /** The limits a rondocode song in this render runs under (audio-runs.ts
   *  `rondoCapsFor`). Unset: the hosted caps, the safe default for a public route. */
  rondo?: RondoCaps;
  /** The design-system record (the `_madewith` param, plans/319): false leaves it out. */
  madeWith?: boolean | null;
  /** Spot inks as process for the CMYK formats (the `_spots` param, engine 1.324). The
   *  browser tier reads it from the query; the browser-free eps-cmyk gets it as an export
   *  option. Absent keeps the spot plates. */
  spots?: 'process' | null;
  /**
   * The brand skills the agent declared it read and followed for this piece (plan
   * 323), already resolved against the profile. Recorded beside the design-system
   * record and left out with it (`madeWith: false`). Never travels in a link.
   */
  brandSkills?: ExportBrandSkill[] | null;
  /**
   * What this file was asked to do (plan 350 W4b), resolved here from the agent's intent
   * by `lolly_render`. Goes in the credential this render stamps. Never travels in a link.
   */
  intent?: C2paIntentRecord | null;
  /**
   * What a named font family with no font file does to this render (plan 399): `fail`
   * gives the family and returns no file, `fallback` draws another face and warns.
   * `lolly_render` sets it, `fail` unless the agent asks otherwise. Unset, nothing is
   * checked: the public GET route keeps the bytes its links already return.
   */
  missingFont?: MissingFontPolicy;
}

/**
 * What the creative sources in a render ask of whoever delivers it (plan 253),
 * as a machine result: stable issue codes, the readable credit and the
 * evaluation's fingerprint. Present for a browser-free render, which this
 * process composed, and for a browser-tier render that asked for emoji, whose
 * census is re-established here (see `emojiCensus`). Absent otherwise: a Tier B
 * render was produced by a web shell that recorded its own, and inventing an
 * answer for bytes this process never composed would be a claim, not a reading.
 */
export interface RenderRightsResult {
  status: string;
  issues: { code: string; work?: string; summary: string }[];
  /** One line per required credit, ready to paste beside the file. */
  credits: string;
  fingerprint: string;
  /** True only when the delivered bytes were read back and every required source
   *  was found in them. False also means "not checked". */
  creditsInFile: boolean;
}

export interface RenderResult {
  production?: import('@lolly/engine').ProductionReport;
  productionAttempts?: import('@lolly/engine').ProductionReport[];
  bytes: Uint8Array;
  mime: string;
  format: string;
  /** Which render tier produced the bytes: 'A', 'A(resvg)', or 'B'. */
  tier: string;
  warnings: string[];
  textReport?: ExportTextReport;
  rights?: RenderRightsResult;
  /** Every rondocode song this render ran: its execution class and its silent parts. */
  audio?: ComputedAudioRun[];
  /** Every song this render asked for that did not render, by stable code. */
  audioFailures?: ComputedAudioFailure[];
  /**
   * The rondocode songs the delivered file holds as sound (plan 301): `expected` is
   * what the render put in the file, `recorded` what its Content Credentials name,
   * read back from the final bytes. Absent when the file holds no song.
   */
  songs?: { expected: string[]; recorded: string[] };
  /**
   * The design-system record the delivered file carries (plans/319): the design
   * system, published version and colourway, read back from the final bytes, and
   * the brand skills that guided the piece (plan 323) when the agent declared any.
   * Absent when the file carries none (`madeWith: false`, or no design system).
   */
  designRecord?: DesignRecord;
  /** What the delivered file holds about its intent, read back from the bytes. Absent when no intent was passed. */
  intentRecord?: IntentRecordOutcome;
  /** This render has a credential only because an intent asked for one: no `c2pa` setting was given. */
  credentialFromIntent?: boolean;
  /** What an explicit `c2pa` asked for and what the delivered bytes hold. Absent when the caller did not name `c2pa`. */
  credential?: CredentialReadback;
  /** The password lock read back from the delivered bytes. Absent when no password was asked for. */
  lock?: ExportLockReading;
}

/** What an explicit `c2pa` asked for, against what the delivered file holds. */
export interface CredentialReadback {
  /** `off`, or the certificate lifetime asked for, in days. */
  asked: 'off' | number;
  /** The verifier's answer for the final bytes. `unread`: an archive's members, or bytes the verifier could not read. */
  holds: 'none' | 'valid' | 'invalid' | 'unread';
  /** The certificate's lifetime in whole days, when one was read. */
  days: number | null;
  selfSigned: boolean;
}

const DAY_MS = 86_400_000;

/** Read a delivered file's credential back, for the sentence the result prints. */
async function readBackCredential(bytes: Uint8Array, setting: { on: boolean; days: number | null }, deliveredFormat: string): Promise<CredentialReadback> {
  const asked = setting.on ? setting.days ?? 30 : 'off';
  if (deliveredFormat === 'zip') return { asked, holds: 'unread', days: null, selfSigned: false };
  try {
    const report = await verifyC2pa(bytes);
    const signer = report.signer;
    return {
      asked,
      holds: report.state,
      days: signer ? Math.round((Date.parse(signer.notAfter) - Date.parse(signer.notBefore)) / DAY_MS) : null,
      selfSigned: signer?.selfSigned === true,
    };
  } catch {
    return { asked, holds: 'unread', days: null, selfSigned: false };
  }
}

/** The line a `lolly_render` result prints when a password was asked for. Empty when none was. */
export function lockText(lock: ExportLockReading | null | undefined): string {
  if (!lock) return '';
  const how = lock.opens ? 'opens with the password you gave, read back from the file' : 'is encrypted, read back from the file';
  const weak = lock.scheme === '40-bit RC4' ? ' That is a deterrent, not protection for confidential files.' : '';
  return `Password: this file ${how} (${lock.scheme}).${weak}`;
}

/** The line a `lolly_render` result prints when the caller named `c2pa`. Empty when it did not. */
export function credentialText(readback: CredentialReadback | null | undefined): string {
  if (!readback) return '';
  const { asked, holds, days, selfSigned } = readback;
  if (holds === 'unread') {
    return asked === 'off'
      ? 'Content Credentials: the export was told to write none, and this file was not read back.'
      : `Content Credentials: the export was told to write them for ${asked} days, and this file was not read back.`;
  }
  if (asked === 'off') {
    return holds === 'none'
      ? 'Content Credentials: none in this file, as asked.'
      : 'Content Credentials: c2pa: "off" could not be honoured. This file still holds a credential.';
  }
  if (holds === 'none') return `Content Credentials: none in this file, though c2pa asked for ${asked} days. The warnings above say why.`;
  if (holds === 'invalid') return 'Content Credentials: this file holds a credential that does not verify.';
  if (days === null) return 'Content Credentials: in this file.';
  if (days !== asked) return `Content Credentials: in this file, but the certificate runs ${days} days, not the ${asked} asked for.`;
  return `Content Credentials: in this file, ${selfSigned ? 'self-signed, ' : ''}valid for ${days} days.`;
}

/**
 * The design-system record a delivered file carries, as the line a tool result
 * prints (plans/319). The record is approved on the condition that it is visible
 * at the moment of export, so an agent sees the same words the CLI prints. The
 * brand skills (plan 323) get a sentence of their own, in the "guided by" words:
 * a skill is guidance, and the record is not a check. Empty when the file
 * carries none.
 */
export function designRecordText(record: DesignRecord | null | undefined): string {
  const words = designRecordWords(record, { skills: false, page: false });
  const guided = guidedByWords(record?.brandSkills);
  const said = [
    words && `Recorded the design system: ${words}.`,
    guided && `Recorded as guided by: ${guided}.`,
    record?.brandPage && `Recorded the brand page address: ${record.brandPage}.`,
  ].filter(Boolean);
  return said.length ? `${said.join(' ')} Pass madeWith: false to leave the record out.` : '';
}

/** Formats whose bytes carry sound, and so can hold a song. */
const AUDIO_BEARING = new Set(['mp4', 'webm', 'mov', 'wav', 'mp3', 'm4a', 'opus', 'aac', 'ogg', 'flac']);

/** Raised for a caller-facing render problem (bad format, browser not configured). */
export class RenderError extends Error {}

/** A render stopped by `missingFont: "fail"` (plan 399): a RenderError no tier escalates past. */
export class MissingFontCheck extends RenderError {
  readonly code = 'MISSING_FONT';
}

export function normFormat(f: string | null | undefined): string {
  const x = String(f ?? '').toLowerCase();
  return x === 'jpeg' ? 'jpg' : x;
}

export function mimeForFormat(fmt: string): string {
  switch (normFormat(fmt)) {
    case 'svg': return 'image/svg+xml';
    case 'png': return 'image/png';
    case 'apng': return 'image/apng';
    case 'jpg': return 'image/jpeg';
    case 'webp': return 'image/webp';
    case 'avif': return 'image/avif';
    case 'gif': return 'image/gif';
    case 'pdf': case 'pdf-cmyk': return 'application/pdf';
    // Legacy Windows-metafile type rather than RFC 7903 image/emf: it's the
    // only MIME Google Drive routes into Google Drawings/Slides, and this
    // Content-Type is what Drive stores when a render URL is pulled in.
    case 'emf': return 'application/x-msmetafile';
    case 'eps': case 'eps-cmyk': return 'application/postscript';
    case 'dxf': return 'image/vnd.dxf';
    // Pro float formats. `image/x-exr` is the de-facto OpenEXR type (never IANA-
    // registered); `image/vnd.radiance` IS registered for RGBE.
    case 'exr': return 'image/x-exr';
    case 'hdr': return 'image/vnd.radiance';
    case 'tiff': case 'cmyk-tiff': return 'image/tiff';
    case 'ico': return 'image/x-icon';
    // A Penpot binfile archive. It IS a zip, but the type must not report it: a
    // `zip` MIME is what renames the download to `.zip` downstream, and Penpot's
    // Import wants the `.penpot` name. PENPOT_MIME is the engine's own constant.
    case 'penpot': return PENPOT_MIME;
    case 'zip': return 'application/zip';
    case 'webm': return 'video/webm';
    case 'mp4': return 'video/mp4';
    case 'html': return 'text/html';
    case 'md': return 'text/markdown';
    case 'txt': return 'text/plain';
    case 'json': return 'application/json';
    case 'csv': return 'text/csv';
    case 'ics': return 'text/calendar';
    case 'vcf': return 'text/vcard';
    // The caption and palette files, with the types the engine's DATA_FORMATS gives
    // them (test-pinned). SubRip, Scenarist and GIMP palettes have no registered type
    // of their own, so they go as plain text.
    case 'srt': case 'scc': case 'gpl': return 'text/plain';
    case 'vtt': return 'text/vtt';
    case 'ttml': return 'application/ttml+xml';
    case 'css': return 'text/css';
    case 'scss': return 'text/x-scss';
    default: return 'application/octet-stream';
  }
}

/** Formats whose bytes are UTF-8 text: the render route adds `charset=utf-8`, and
 *  `lolly_render` returns them as text rather than base64. */
const TEXT_FORMATS = new Set(['svg', 'html', 'md', 'txt', 'eps', 'eps-cmyk', 'dxf', ...ENGINE_TEXT_FORMATS]);

export function isTextFormat(fmt: string): boolean {
  return TEXT_FORMATS.has(normFormat(fmt));
}

/** Target pixel width for the resvg raster path, honouring physical units. */
function targetPx(width: number | undefined, unit: string | undefined, dpi: number | undefined): number | undefined {
  if (!width || width <= 0) return undefined;
  if (!unit || unit === 'px') return Math.round(width);
  const dim = parseDimension(`${width}${unit}`);
  return dim ? Math.round(toPixels(dim, dpi ?? 300)) : Math.round(width);
}

/** ExportOpts plus the CLI-local extensions the shared bridge reads (see
 *  shells/cli/src/bridge.ts's CliExportRenderOpts - MCP drives the same host). */
type McpExportOpts = ExportOpts & {
  password?: string;
  hdr?: { targets?: readonly string[]; peakNits?: number; reach?: number; lift?: number; richness?: number };
};

/** ExportOpts for runtime.export, mirroring the CLI's unit-qualifier handling. */
function exportOpts(o: RenderOpts): ExportOpts & { password?: string } {
  const unit = o.unit || 'px';
  const qual = (v: number | undefined): string | number | undefined =>
    (typeof v === 'number' && v > 0 ? (unit !== 'px' ? `${v}${unit}` : v) : undefined);
  const opts: McpExportOpts = { width: qual(o.width), height: qual(o.height) };
  if (unit !== 'px') opts.dpi = o.dpi || 300;
  if (o.background) opts.background = o.background;
  if (o.colorProfile) opts.colorProfile = o.colorProfile;
  if (o.password) opts.password = o.password;
  // depth is a REQUEST, honoured only where provenance supports it (the writers
  // enforce that). Dropping it here made the same URL render differently on MCP
  // than on the CLI - depth=float silently came back as 16-bit HALF.
  if (o.depth && o.depth !== 'auto') opts.depth = o.depth;
  // `_spots=process` prints each spot ink in process; off writes nothing (engine 1.324).
  if (o.spots === 'process') opts.spotsAsProcess = true;
  // `_madewith=0` leaves the design-system record out of the file (plans/319).
  if (o.madeWith === false) opts.madeWith = false;
  // The brand skills the agent declared (plan 323) ride the same switch.
  else if (o.brandSkills?.length) opts.brandSkills = o.brandSkills;
  // MCP has no brand-palette surface of its own, so the HDR view transform runs with
  // hdr.ts's includeWhite default only: near-whites get real above-1.0 headroom, brand
  // colours do not glow the way a CLI/web export with a resolved palette does.
  if (o.hdr) opts.hdr = { targets: [], peakNits: o.hdr.peakNits, reach: o.hdr.reach, lift: o.hdr.lift, richness: o.hdr.richness };
  return opts;
}

/** The two reserved emoji params, verbatim, as a query delivers them. What they
 *  mean is the engine's decision on every shell, so nothing here reads them. */
export interface EmojiRequest {
  emoji?: string | null;
  emojifx?: string | null;
  emojistyle?: string | null;
}

/**
 * Choose the set this render draws its emoji from, exactly as the CLI does
 * (`applyEmojiParams` in shells/cli/src/run.ts): one parser, one grammar, so a
 * link that draws Twemoji in the app draws Twemoji here. The URL names a set and
 * a treatment; the pin comes from this deployment's own catalog listing and the
 * palette from the brand in force, so a link can say what to draw and can never
 * describe the bytes it is drawn from.
 *
 * Parse issues come back as warnings rather than a throw: a link always draws
 * something, and the caller is told what could not be honoured.
 */
async function applyEmojiRequest(
  runtime: Awaited<ReturnType<typeof createRuntime>>,
  host: HostV1,
  request: EmojiRequest,
): Promise<string[]> {
  const named = request.emoji?.trim();
  const fx = request.emojifx?.trim();
  if (!named && !fx && !request.emojistyle) {
    const style = await (await import('../../../engine/src/emoji-default.ts')).brandEmojiStyle(host);
    if (style) await runtime.setEmojiStyle(style);
    return [];
  }
  if (named === 'none') { await runtime.setEmojiStyle(null); return []; }
  if (!host.emoji) return ['This server cannot load emoji sets, so the emoji argument had no effect.'];
  const { parseEmojiParams } = await import('../../../engine/src/emoji-style.ts');
  const swatches = host.tokens ? await host.tokens.colors() : [];
  const parsed = parseEmojiParams(
    { emoji: named, emojifx: fx, emojistyle: request.emojistyle },
    await host.emoji.sets(),
    swatches.map((swatch) => ({ id: swatch.ref, hex: swatch.value })),
  );
  const warnings = parsed.issues.map((issue) => issue.message);
  if (!parsed.pin) {
    if (named || request.emojistyle) await runtime.setEmojiStyle(null);
    if (fx && !named) {
      warnings.push(`emojifx=${fx} names a treatment but no set, so there is no artwork to treat. Add emoji=<id>@<version>.`);
    }
    return warnings;
  }
  await runtime.setEmojiStyle(parsed.style ?? {
    schemaVersion: 1,
    primary: parsed.pin,
    fallbacks: [],
    metricsPolicy: 'inline-em-v1',
    treatment: parsed.treatment ?? { mode: 'original', strengthBps: 0 },
  });
  return warnings;
}

/**
 * Hydrate a tool into the render canvas, choose its emoji set and draw every
 * glyph from it.
 *
 * Shared by the browser-free render and by the browser tier's census below, so
 * the two place the same artwork from the same decisions rather than from two
 * copies of the same four lines.
 */
async function mountAndDraw(
  dom: Jsdom,
  host: HostV1,
  toolId: string,
  values: Record<string, unknown>,
  emoji: EmojiRequest,
  tokenSelection?: Record<string, string>,
  canvasSize?: CanvasSize | null,
  communication?: string | null,
  member?: string | null,
): Promise<{
  runtime: Awaited<ReturnType<typeof createRuntime>>;
  canvas: Element;
  warnings: string[];
}> {
  const tool = await loadToolCached(toolId);
  // A rondocode song in an audio input renders first, under this request's caps,
  // so a hook that analyses it is not racing its own time budget (plan 301).
  await prerenderSongInputs(tool.manifest.inputs ?? [], values, host);
  // The `_themes` choice (plan 291 M4): the runtime resolves token references in that theme.
  // The request's width and height are the canvas size the hooks lay out for (engine
  // 1.293), the same CSS pixels the CLI and the web app hand a tool for that size.
  const runtime = await createRuntime(tool, host, values as never, {
    ...(tokenSelection ? { tokenSelection } : {}), ...(canvasSize ? { canvasSize } : {}), communication, member,
  });
  const canvas = dom.window.document.getElementById('canvas');
  if (!canvas) throw new RenderError('render canvas missing');
  // A `_themes` choice the tool's manifest `tokenAxes` ignores (plans/319 A4) renders
  // in the canonical option; the caller is told so rather than left to wonder. The
  // bridge follows the runtime from here, so the emoji palette below and the export's
  // own reads (the eps-cmyk palette) draw that option too, not the one the request named.
  followRuntimeSelection(host, runtime.tokenSelection, tokenSelection);
  const ignoredThemes = ignoredThemeNotes(runtime.ignoredTokenChoices, tool.manifest.name);
  // The set is chosen BEFORE the first pass: setEmojiStyle redraws a tree it has
  // already drawn, and there is nothing drawn yet, so this costs one pass.
  const warnings = [...runtime.communicationIssues.map(issue => issue.message), ...runtime.memberIssues.map(issue => issue.message), ...ignoredThemes, ...await applyEmojiRequest(runtime, host, emoji)];
  canvas.innerHTML = runtime.getHydrated();
  // Draw every emoji from the chosen set. An export walks this same node and
  // would run the pass anyway; saying it here keeps the hydrate-then-draw order
  // the same on every shell.
  await runtime.applyEmojiToDom(canvas);
  return { runtime, canvas: canvas as unknown as Element, warnings };
}

/**
 * One render note per theme choice a tool ignored (plans/319 A4): the same
 * sentence the CLI warns with, from the engine, so both surfaces say one thing.
 */
export function ignoredThemeNotes(choices: readonly IgnoredTokenChoice[] | undefined, toolName: string): string[] {
  return (choices ?? []).map((choice) => describeIgnoredTokenChoice(choice, toolName));
}

/**
 * The same decision the runtime makes at mount, from the facts alone: the tool's
 * manifest `tokenAxes`, the request's `_themes` and the design system's token
 * document. For a render whose runtime this process never holds. Empty when the
 * tool ignores no kind or the request asks for no theme choice.
 */
export function themeChoiceNotes(
  tool: { name: string; tokenAxes?: ToolTokenAxes },
  document: unknown,
  tokenSelection: Record<string, string> | undefined,
): string[] {
  if (!tokenSelection || !Object.keys(tokenSelection).length || !ignoresTokenAxes(tool.tokenAxes) || !document) return [];
  const resolved = resolveTokenSelection(document, { selection: tokenSelection });
  return ignoredThemeNotes(pinIgnoredTokenAxes(tokenSelection, resolved, tool.tokenAxes).ignored, tool.name);
}

/**
 * The ignored-theme notes for a browser-tier render (plans/319 A4). The web shell
 * mounts that runtime and hands back only bytes, so the decision is read again
 * here from the same design system. Only a tool that declares `tokenAxes`, asked
 * for theme choices, pays for the read.
 *
 * Exported for the test that pins this seam (tests/token-axes-run.test.ts);
 * `render` is its only caller.
 */
export async function browserTierThemeNotes(
  toolId: string,
  profile: Profile,
  tokenSelection: Record<string, string> | undefined,
): Promise<string[]> {
  if (!tokenSelection || !Object.keys(tokenSelection).length) return [];
  const tool = await loadToolCached(toolId);
  if (!ignoresTokenAxes(tool.manifest.tokenAxes)) return [];
  return withHost(profile, async (_dom, host) => {
    const document = (await host.tokens?.snapshot?.())?.document;
    return themeChoiceNotes(tool.manifest, document, tokenSelection);
  }, { tokenSelection });
}

/**
 * The source census for bytes this process did not compose.
 *
 * The browser tier draws its emoji inside the web shell and hands back only the
 * file, so the same tool is hydrated here, with the same values and the same
 * set, and what THAT pass placed is what the credential records. No export: the
 * picture is already made, and this is only being asked what went into it. The
 * census describes the text, not the layout, so a browser render and this one
 * place the same distinct glyphs even where they lay the line out differently.
 *
 * Exported for the test that pins this seam; `render` is its only caller.
 */
export async function emojiCensus(
  toolId: string,
  values: Record<string, unknown>,
  fmt: string,
  profile: Profile,
  emoji: EmojiRequest,
  tokenSelection?: Record<string, string>,
  canvasSize?: CanvasSize | null,
): Promise<{ ingredients: C2paSourceIngredient[]; rights: RightsEvaluationV1 }> {
  return withHost(profile, async (dom, host) => {
    const { runtime } = await mountAndDraw(dom, host, toolId, values, emoji, tokenSelection, canvasSize);
    return {
      ingredients: runtime.emojiIngredients(),
      rights: runtime.rights({ delivery: { format: fmt, canCarryCredential: C2PA_FORMATS.includes(fmt) } }),
    };
  }, tokenSelection ? { tokenSelection } : {});
}

/**
 * The faces a render's text would draw in, found here without drawing (plan 399): the
 * document's SVG text, and a Design document's text layers. For a picture the browser
 * tier draws, which sends no text report back. Null when the tool cannot be drawn here,
 * which is no reason to fail a render the browser tier can make.
 */
async function probeFonts(
  toolId: string,
  values: Record<string, unknown>,
  profile: Profile,
  emoji: EmojiRequest,
  tokenSelection?: Record<string, string>,
  canvasSize?: CanvasSize | null,
): Promise<ExportTextReport | null> {
  try {
    return await withHost(profile, async (dom, host) => {
      const report = createTextReport('outline');
      const { runtime, canvas } = await mountAndDraw(dom, host, toolId, values, emoji, tokenSelection, canvasSize);
      const w = dom.window as unknown as { getComputedStyle?: (el: Element) => CSSStyleDeclaration };
      await probeSvgFonts(canvas, host, { textReport: report, getComputedStyle: w.getComputedStyle ? (el) => { try { return w.getComputedStyle!(el); } catch { return null; } } : null });
      const fontUrl = host.text?.fontUrl;
      if (toolId === 'design' && fontUrl) {
        const rows = runtime.getModel().find(input => input.id === 'boxes')?.value;
        await probeDesignLayerFonts(rows, await resolveDesignLayoutFonts(host.tokens), (family, o) => fontUrl(family, o), report);
      }
      return report.report();
    }, tokenSelection ? { tokenSelection } : {});
  } catch {
    return null;
  }
}

/**
 * The emoji sets this deployment's catalog registers, as the host lists them.
 *
 * Held for the life of the process: the packs are pinned files on disk that a
 * running server cannot change, and the alternative is a jsdom boot every time
 * an agent asks what it may choose from. A failed read is not held, so a catalog
 * that arrives late is picked up on the next call.
 */
let emojiSetsHeld: Promise<EmojiSetInfoV1[]> | null = null;
export function emojiSets(): Promise<EmojiSetInfoV1[]> {
  emojiSetsHeld ??= withHost({}, async (_dom, host) => (host.emoji ? host.emoji.sets() : []))
    .catch((e: unknown) => { emojiSetsHeld = null; throw e; });
  return emojiSetsHeld;
}

/** `id@version`, the one spelling a set is named by on the wire. */
export const emojiSetName = (set: EmojiSetInfoV1): string => `${set.pin.id}@${set.pin.pin.version}`;

/**
 * Resolve the `emoji` argument to the exact `id@version` the set is registered
 * under. A person names a set the way they read it, so the short form and a bare
 * id both resolve while exactly one registered set answers to them. Anything
 * else is a usage error naming what IS registered: a render that quietly came
 * back without the artwork it was asked for would be the worse answer.
 */
export function resolveEmojiSetName(
  named: string,
  sets: readonly EmojiSetInfoV1[],
): { set: string } | { error: string } {
  const raw = named.trim();
  const at = raw.lastIndexOf('@');
  const id = at > 0 ? raw.slice(0, at) : raw;
  const version = at > 0 ? raw.slice(at + 1) : '';
  const short = (full: string): string => full.split('/').slice(-2).join('/');
  const matches = sets.filter((set) => (set.pin.id === id || short(set.pin.id) === id)
    && (!version || set.pin.pin.version === version));
  if (matches.length === 1) return { set: emojiSetName(matches[0]!) };
  const registered = sets.length
    ? sets.map((set) => `${emojiSetName(set)} (${set.label})`).join(', ')
    : 'none - this deployment registers no emoji set';
  if (matches.length > 1) {
    return { error: `More than one emoji set answers to "${raw}". Name one exactly: ${registered}.` };
  }
  return { error: `Unknown emoji set "${raw}". Registered sets: ${registered}.` };
}

/**
 * Tier A: hydrate the tool and export via the engine's own path (no browser).
 *
 * The emoji artwork the render placed comes back with the bytes. It has to: this
 * host is the CLI's Node bridge, whose `host.export.render` ignores
 * `opts.ingredients`, so the stamp at the end of `render` is the only place the
 * pack's licence and creator can be written into the credential.
 */
async function renderTierA(
  toolId: string,
  values: Record<string, unknown>,
  fmt: string,
  opts: ExportOpts,
  profile: Profile,
  emoji: EmojiRequest,
  productionContract?: import('@lolly/engine').ProductionSpec,
  tokenSelection?: Record<string, string>,
  size: TierASize = {},
  communication?: string | null,
  member?: string | null,
): Promise<{ textReport?: ExportTextReport; bytes: Uint8Array; mime: string; ingredients: C2paSourceIngredient[]; drawn: DrawnHere; rights: RightsEvaluationV1; warnings: string[]; productionInputs?: Record<string, string>; meta: ExportMeta | null; svgSized: boolean; resvg?: { facts: ResvgRouteFacts; placement: SvgPlacement } }> {
  return withHost(profile, async (dom, host, run) => {
    const { runtime, canvas, warnings } = await mountAndDraw(dom, host, toolId, values, emoji, tokenSelection, size.canvas, communication, member);
    // The PNG route's admission (resvg-admission.ts), read off this DOM before the export
    // rewrites the root's size. A refusal known here spares the SVG export.
    let resvg: { facts: ResvgRouteFacts; placement: SvgPlacement } | undefined;
    if (size.admit) {
      const root = drawnRootSvg(canvas);
      const { width: aw, height: ah } = size.admit;
      const tool = await loadToolCached(toolId);
      const layout = root && aw && ah
        ? readLayout(canvas, root, aw, ah, tool.styles, tool.manifest.render)
        : { placement: { kind: 'fill' } as SvgPlacement, refusals: [] };
      const placement = layout.placement;
      const early = [...routeRefusals({ tool: toolAdmission(tool), paged: !!tool.manifest.render.paged, canvasPixels: pixelWorkCount(dom.window.document, host.raster) > 0 }), ...layout.refusals];
      if (early.length) throw new RenderError(new ResvgRefusedError(early).message);
      resvg = { facts: {}, placement };
    }
    // The PNG fast path's SVG takes the requested size only when the drawn root <svg>
    // has a viewBox, as the CLI's and the TUI's do: without one the export would make
    // a viewBox of that size, where the PNG has always scaled the tool's own size.
    // The root only: a Design shape's inline <svg viewBox> is not the drawing's root.
    const svgSized = !!size.svg && !!drawnRootSvg(canvas)?.hasAttribute('viewBox');
    const sized: ExportOpts = svgSized ? { ...opts, width: size.svg!.width, height: size.svg!.height } : opts;
    // The float formats rasterise in the bridge, which reads the drawing's layout with the tool's stylesheet.
    if (isDeepFormat(fmt)) { const loaded = await loadToolCached(toolId); Object.assign(sized, { toolStyles: loaded.styles ?? null, resvgTool: toolAdmission(loaded), resvgPaged: !!loaded.manifest.render?.paged }); }
    let productionInputs: Record<string, string> | undefined;
    if (productionContract?.requirements.some(requirement => requirement.kind === 'input')) {
      const { productionInputFacts } = await import('@lolly/engine');
      const render = host.export.render.bind(host.export);
      host.export.render = async (...args) => {
        const inputs = productionInputFacts(runtime.getModel(), productionContract);
        const result = await render(...args); productionInputs = await inputs; return result;
      };
    }
    const textReports: ExportTextReport[] = [];
    let blob: Blob;
    // The bridge hands back what it drew from the operations, for the stamp at the end of `render`.
    const drawn: DrawnHere = { pictures: [], route: null };
    try {
      blob = await runtime.export(canvas as unknown as Element, fmt as ExportFormat, {
        onTextReport: (report: ExportTextReport) => textReports.push(report),
        ...sized, ingredientSink: drawn.pictures, onExportRoute: (record: DesignExportRouteRecord) => { drawn.route = record; },
        ...(resvg ? { onDraftMark: (on: boolean) => { resvg!.facts.draftMark = on; }, onFillNotice: () => { resvg!.facts.fallbackFaces = true; } } : {}),
      } as ExportOpts);
      if (resvg) resvg.facts.canvasPixels = pixelWorkCount(dom.window.document, host.raster) > 0;
    } catch (e) {
      // A deep-format refusal ("this render has no float pixels behind it") is a
      // CLIENT-side answer about the request, not a server fault. Without this it
      // reached the GET route as a 500 "Render failed" and the caller could not
      // tell a policy refusal from a crash.
      if (e instanceof DeepSourceError) throw new RenderError(e.message);
      // The browser-free renderer refused this raster (resvg-admission.ts): an answer about
      // the request too, which the caller reads as words, or the browser tier takes over.
      if (isResvgRefusal(e)) throw new RenderError(e.message);
      throw e;
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    // Honest failure: a lifecycle hook that threw means the canvas (and these bytes)
    // are blank. Surface the hook's message instead of handing the agent a
    // valid-but-empty file. Tier A only: Tier B re-renders in a real web shell whose
    // host has the full capability set, so these hookErrors don't describe its bytes.
    try {
      assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, onDroppedAssets: assets => warnings.push(...assets.map(asset => inputFindingMessage(missingAssetMessage(asset)))), format: fmt, bytes });
    } catch (e) {
      if (e instanceof RenderIntegrityError) throw new RenderError(e.message);
      throw e;
    }
    // A picture this server would not decode leaves its step out (a Logo Wall logo
    // keeps its own margins and size); the caller is told how many, which and why.
    warnings.push(...run.decodeRefusals());
    return {
      ...(productionInputs ? { productionInputs } : {}),
      bytes,
      mime: blob.type || mimeForFormat(fmt),
      ...(textReports.length ? { textReport: textReports.at(-1)! } : {}),
      ingredients: runtime.emojiIngredients(),
      drawn,
      // The same evaluation the CLI and the app make, from the same rules, over
      // the sources this render placed. The audience stays unknown: an agent
      // asking for a file has said nothing about where it goes.
      rights: runtime.rights({ delivery: { format: fmt, canCarryCredential: C2PA_FORMATS.includes(fmt) } }),
      warnings,
      // The metadata the export embedded, so the credential stamped below names
      // the same design system and colourway (plans/319).
      meta: runtime.lastExportMeta,
      svgSized,
      ...(resvg ? { resvg } : {}),
    };
  }, tokenSelection ? { tokenSelection } : {});
}

/** The size a browser-free render is made at: the canvas size its hooks lay out for,
 *  and for the PNG fast path the width and height its SVG is exported at. */
interface TierASize {
  canvas?: CanvasSize | null;
  svg?: { width: string | number; height: string | number };
  /** This SVG feeds the resvg PNG: read what the admission needs (resvg-admission.ts),
   *  with the output size in pixels when the request gives both sides. */
  admit?: { width?: number; height?: number };
}

/** Pixel area of the PNG preview `lolly_render` attaches to an SVG answer. The
 *  preview is for looking at, so it never follows the requested export size: an
 *  SVG asked for at 10000 px must not cost a 100-megapixel raster. */
export const PREVIEW_MAX_PIXELS = 1024 * 1024;

/** Default pixel-area cap for the resvg PNG path on a hosted server (1600 x 1600,
 *  which still holds 1920 x 1080). Raster cost grows with area and with the
 *  SVG's filters (a blurred mesh gradient at 10000 px took a minute of CPU and
 *  7 GB). The MCP answer carries the PNG as base64, a third larger, and a
 *  photographic PNG at 2048 x 2048 already came to 4.3 MB: over the 4.5 MB a
 *  serverless response may be once encoded. */
export const HOSTED_MAX_RASTER_PIXELS = 1600 * 1600;

/** The pixel-area cap for a server-side PNG raster: LOLLY_MCP_MAX_RASTER_PIXELS
 *  when set (0 turns the area cap off), HOSTED_MAX_RASTER_PIXELS on a hosted
 *  server, and none locally, where the only bound is MAX_RASTER_EDGE_PX. */
export function maxRasterPixelsFor(env: NodeJS.ProcessEnv, hosted: boolean): number | undefined {
  const raw = env.LOLLY_MCP_MAX_RASTER_PIXELS?.trim();
  if (raw) {
    const n = Number(raw);
    if (Number.isSafeInteger(n) && n >= 0) return n || undefined;
  }
  return hosted ? HOSTED_MAX_RASTER_PIXELS : undefined;
}

/** Rasterise an SVG string to PNG via resvg. Text renders from catalog fonts.
 *  Output is ALWAYS bounded by MAX_RASTER_EDGE_PX, independent of the caller's
 *  `width` and of the SVG's intrinsic size (see the constant's comment), and by
 *  `maxPixels` (total area) when the caller sets one. `reduced` reports that the
 *  area cap, not the caller, chose the size. With a `height` as well, the root
 *  <svg> is drawn at exactly `width` x `height` px, its own viewBox and
 *  preserveAspectRatio placing the content, the way the CLI's PNG is. */
async function svgToPng(svg: string, width: number | undefined, background: string | undefined, maxPixels?: number, height?: number, admit?: { facts: ResvgRouteFacts; placement: SvgPlacement }): Promise<{ png: Uint8Array; width: number; height: number; reduced: boolean }> {
  const { Resvg } = await import('@resvg/resvg-js');
  const both = !!(width && width > 0 && height && height > 0);
  const size = (markup: string): string => both ? (admit ? placeSvg(markup, width!, height!, admit.placement) : sizeRootSvg(markup, width!, height!)) : markup;
  const source = svg;
  svg = size(svg);
  // Cheap parse-only probe for the intrinsic size (viewBox/width/height) - no raster.
  const probe = new Resvg(svg, { font: { loadSystemFonts: false } });
  const iw = probe.width, ih = probe.height;
  if (!(iw > 0) || !(ih > 0)) throw new RenderError('SVG has no rasterisable size');
  const edgeScale = Math.min(MAX_RASTER_EDGE_PX / iw, MAX_RASTER_EDGE_PX / ih);
  const areaScale = maxPixels && maxPixels > 0 ? Math.sqrt(maxPixels / (iw * ih)) : Infinity;
  const capScale = Math.min(edgeScale, areaScale);
  const wantScale = width && width > 0 ? width / iw : 1;
  const scale = Math.min(wantScale, capScale);
  // The browser-free route draws only an SVG it may (resvg-admission.ts), measured at the
  // size it is drawn: after the server's caps, which can shrink a picture further.
  if (admit) {
    const admitted = await admitForResvg(source, Math.max(1, Math.round(iw * scale)), Math.max(1, Math.round(ih * scale)), admit.facts, admit.placement);
    if (admitted.refusals.length) throw new RenderError(new ResvgRefusedError(admitted.refusals).message);
    svg = size(admitted.svg);
  }
  // Beyond MAX_RASTER_EDGE_PX:1 aspect the capped raster's short edge drops
  // below one pixel. resvg refuses a zero-size target, so refuse honestly here.
  if (iw * scale < 1 || ih * scale < 1) {
    throw new RenderError('SVG aspect ratio is too extreme to rasterise within the size cap - export svg instead.');
  }
  // Exact requested width when it fits the cap; otherwise a zoom that clamps the
  // LONGEST edge (a width-mode fit alone couldn't bound a very tall SVG's height).
  const fitTo = width && width > 0 && scale === wantScale
    ? { mode: 'width' as const, value: Math.round(width) }
    : { mode: 'zoom' as const, value: scale };
  const r = new Resvg(svg, {
    ...(background ? { background } : {}),
    fitTo,
    font: { fontDirs: [fontsDir()], loadSystemFonts: true },
  });
  const img = r.render();
  return { png: img.asPng(), width: img.width, height: img.height, reduced: areaScale < wantScale && areaScale <= edgeScale };
}

/** Give the root <svg> of `svg` exactly `width` x `height` px, keeping its viewBox
 *  and preserveAspectRatio. Only called for an SVG whose root has a viewBox. */
export function sizeRootSvg(svg: string, width: number, height: number): string {
  const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
  return svg.replace(/<svg\b[^>]*>/, (tag) =>
    tag.replace(/\s(width|height)="[^"]*"/g, '').replace(/^<svg\b/, `<svg width="${w}" height="${h}"`));
}

/** A small PNG of an SVG answer, for clients that show images but not SVG.
 *  Rasterised from the bytes already rendered, so it costs no second render
 *  (and no second browser run when the SVG came from the browser tier). It runs
 *  in a child process (raster-child.ts): the SVG carries caller-shaped content,
 *  and a resvg panic would otherwise end the whole server (plans/289 D6). The
 *  cost is a process start, about 100 ms, on a preview the caller did not ask
 *  to wait for. */
export async function previewPng(svg: string): Promise<Uint8Array> {
  const { rasterInChild } = await import('@lolly-tools/node-shell/raster-child');
  const out = await rasterInChild({ svg, want: 'png', fontDirs: [fontsDir()], fitArea: { maxPixels: PREVIEW_MAX_PIXELS, maxEdge: MAX_RASTER_EDGE_PX } });
  return out.bytes;
}

// ── Tier B: headless Chromium (lazy, env-gated, pooled) ──────────────────────

let browserPromise: Promise<import('playwright-core').Browser> | null = null;
const browserJobs = new BrowserJobQueue(browserQueueOptions());
/** Operator diagnostics only; no file, document, caller or queue contents. */
export function browserJobStatus(): { active: number; queued: number } {
  return { active: browserJobs.active, queued: browserJobs.queued };
}
const MAX_BROWSER_OUTPUT_BYTES = 256 * 1024 * 1024;
export const MAX_TRANSFORM_INPUT_BYTES = 24 * 1024 * 1024;

async function withBrowserJob<T>(job: () => Promise<T>): Promise<T> {
  try {
    return await browserJobs.run(job);
  } catch (error) {
    if (error instanceof BrowserQueueFullError || error instanceof BrowserQueueTimeoutError) {
      throw new RenderError(`${error.message}; retry later.`);
    }
    throw error;
  }
}

async function readBoundedDownload(filename: string): Promise<Uint8Array> {
  const info = await stat(filename);
  if (info.size > MAX_BROWSER_OUTPUT_BYTES) {
    throw new RenderError(`Browser export exceeds the ${MAX_BROWSER_OUTPUT_BYTES}-byte output limit.`);
  }
  return new Uint8Array(await readFile(filename));
}

/** Browser sandboxing is the default. Containers that genuinely cannot provide
 * a Chromium sandbox must opt out explicitly and supply the surrounding
 * container controls documented by the deployment guide. */
export function browserLaunchArgs(env: NodeJS.ProcessEnv = process.env): string[] {
  return [
    ...(env.LOLLY_BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
    // The web shell requires a WebGPU adapter (plan 295). A hosted renderer has no
    // GPU to offer one, so the shared flags name SwiftShader (webgpu-launch.ts).
    ...webGpuLaunchArgs('software'),
    // Every 2D canvas on the CPU, so the same render gives the same pixels and so the
    // same bytes (packages/node-shell/src/canvas-launch.ts says why).
    ...CPU_CANVAS_ARGS,
    '--force-color-profile=srgb',
    '--font-render-hinting=none',
  ];
}

/** Playwright defaults its Chromium sandbox off, so set the launch option too. */
export function browserLaunchOptions(env: NodeJS.ProcessEnv = process.env): {
  chromiumSandbox: boolean;
  args: string[];
} {
  return {
    chromiumSandbox: env.LOLLY_BROWSER_NO_SANDBOX !== '1',
    args: browserLaunchArgs(env),
  };
}

/**
 * Resolve Chromium from this package's scoped install (services/mcp/.browsers, via
 * `pnpm run install:browser`) unless the deployment pins its own browser: an
 * installed OS channel, an explicit binary, or a preset browsers path. Runs before
 * playwright-core first loads, because that module reads the browsers path once.
 */
function pinBrowsersPath(): void {
  if (!process.env.LOLLY_BROWSER_CHANNEL && !process.env.LOLLY_BROWSER_PATH) {
    process.env.PLAYWRIGHT_BROWSERS_PATH ??= BROWSERS_DIR;
  }
}

/**
 * Whether this server has a browser to open, found without launching one: the
 * binary `LOLLY_BROWSER_PATH` names, an installed OS channel
 * (`LOLLY_BROWSER_CHANNEL`), or Playwright's Chromium on disk, the same file the
 * browser image's build checks for.
 */
export async function browserInstalled(env: Record<string, string | undefined> = process.env): Promise<boolean> {
  if (env.LOLLY_BROWSER_PATH) return existsSync(env.LOLLY_BROWSER_PATH);
  if (env.LOLLY_BROWSER_CHANNEL) return true;
  pinBrowsersPath();
  try {
    const { chromium } = await import('playwright-core');
    const path = chromium.executablePath();
    return !!path && existsSync(path);
  } catch {
    return false;
  }
}

/**
 * Whether the browser tier can run here: a browser to open and a web shell to
 * drive (webshell.ts `webShellReady`). The MCP image has neither; the browser
 * image has Chromium, and its deployment sets `LOLLY_WEB_BASE` to the shell.
 */
export async function browserTierAvailable(env: Record<string, string | undefined> = process.env): Promise<boolean> {
  return webShellReady(env) && (await browserInstalled(env));
}

async function getBrowser(): Promise<import('playwright-core').Browser> {
  if (!browserPromise) {
    browserPromise = (async () => {
      const channel = process.env.LOLLY_BROWSER_CHANNEL; // e.g. 'chrome'
      const executablePath = process.env.LOLLY_BROWSER_PATH;
      pinBrowsersPath();
      const { chromium } = await import('playwright-core');
      try {
        return await chromium.launch({
          ...(channel ? { channel } : {}),
          ...(executablePath ? { executablePath } : {}),
          // Rendering-intent pins, mirrored from packages/node-shell/src/browsers.ts
          // (see the full comment there): host-profile-independent sRGB colour and
          // unhinted glyph metrics, so hosted layouts don't reflow vs desktop.
          // Known divergence from node-shell: no SwiftShader WebGL pair here (the
          // WebGPU adapter flags above are separate), so a WebGL-dependent tool (3d,
          // viz) renders its fallback rather than GL content on this tier. Add
          // '--use-angle=swiftshader', '--enable-unsafe-swiftshader' if a hosted
          // deployment needs those tools.
          ...browserLaunchOptions(),
        });
      } catch (err) {
        const msg = (err as Error).message || '';
        if (/executable doesn't exist|Executable doesn't exist|please run/i.test(msg)) {
          // On a hosted server with no browser the dev "install a browser" advice is
          // noise for the caller. Steer them to the browser-free formats that DO render
          // here. Keep the actionable install hint for a local server.
          const hosted = isHostedServer(process.env);
          throw new RenderError(
            hosted
              ? `This format needs the browser render tier, which isn't enabled on this hosted ` +
                `endpoint. What renders here: vector formats (svg, eps, emf), the data and text formats ` +
                `(${['html', 'md', ...ENGINE_TEXT_FORMATS].join(', ')}), and png for SVG-native tools. Try svg - it works ` +
                `for every tool - or png for a simple vector tool (e.g. qr-code).`
              : `Chromium is not installed for the Tier-B render path. Run ` +
                `\`pnpm run install:browser\` (downloads Chromium into services/mcp/.browsers), ` +
                `or point LOLLY_BROWSER_CHANNEL / LOLLY_BROWSER_PATH at an existing browser.`,
          );
        }
        throw err;
      }
    })().catch(err => { browserPromise = null; throw err; });
  }
  return browserPromise;
}

export async function closeBrowser(): Promise<void> {
  const b = browserPromise;
  browserPromise = null;
  if (b) { try { await (await b).close(); } catch { /* ignore */ } }
}

/** Reserved params we set ourselves on the export URL - cleared from the inbound
 *  query first so the caller's opts win. `c2pa` is dropped because render() stamps
 *  Content Credentials AFTER the browser returns (one path for both tiers). */
const EXPORT_URL_RESERVED = ['format', 'export', 'copy', 'width', 'w', 'height', 'h', 'unit', 'dpi', 'password', 'profile', 'c2pa', 'preview', 'options'];

/**
 * Whether a request asked for emoji artwork. The two params travel to the web
 * shell untouched, so a browser-tier render really does place a set's artwork
 * while the census that would record it stays here in Node.
 */
export function carriesEmojiParams(query: string): boolean {
  const p = new URLSearchParams(query);
  return Boolean(p.get('emoji') || p.get('emojifx') || p.get('emojistyle'));
}

/** Build the `#/tool/<id>?…` URL that makes the web shell auto-export on load. */
export function exportUrl(base: string, toolId: string, query: string, fmt: string, o: RenderOpts): string {
  const p = new URLSearchParams(query);
  for (const k of EXPORT_URL_RESERVED) p.delete(k);
  p.set('format', fmt);
  const unit = o.unit || 'px';
  if (o.width && o.width > 0) p.set('width', String(o.width));
  if (o.height && o.height > 0) p.set('height', String(o.height));
  if (unit !== 'px') { p.set('unit', unit); p.set('dpi', String(o.dpi || 300)); }
  // CMYK press condition for pdf-cmyk / cmyk-tiff (the app's `profile` reserved param).
  if (o.colorProfile) p.set('profile', o.colorProfile);
  if (o.hdr) p.set('hdr', serializeHdr(o.hdr));
  if (o.depth && o.depth !== 'auto') p.set('depth', String(o.depth));
  // A sample set is stamped by the browser alone, so it takes the setting as given.
  if (Number(p.get('cuts')) > 1 || p.has('sampletimes')) p.set('c2pa', o.c2pa?.on ? String(o.c2pa.days ?? 1) : 'off');
  // With no setting and no intent the web shell keeps its own default and nothing here is written.
  // `off` has to reach the browser, which otherwise stamps.
  else if (o.c2pa?.on === false) p.set('c2pa', 'off');
  // This server stamps the file, for a lifetime or for an intent record. The browser stamps
  // first all the same: its credential is where the pictures placed in the file are recorded,
  // AI-made ones included, and credentialAndRecord carries them into this server's credential,
  // which then takes its place. Only on a format this server stamps: a TIFF keeps a replaced
  // credential as a second one, so there, as for an intent on a format with no credential,
  // the browser writes none, and the inlined artwork it holds is not its to strip.
  else if ((o.c2pa?.on || o.intent) && C2PA_FORMATS.includes(fmt as ExportFormat) && !/tiff$/.test(fmt)) p.set('c2pa', '1');
  else if (o.intent || (o.c2pa?.on && /tiff$/.test(fmt))) { p.set('c2pa', 'off'); p.set('_keepinlinedc2pa', '1'); }
  p.set('export', '1'); // presence flag → immediate download on load
  const q = p.toString();
  const tmpl = process.env.LOLLY_TOOL_URL_TEMPLATE || `${base}/#/tool/{id}?{query}`;
  return tmpl.replace('{id}', encodeURIComponent(toolId)).replace('{query}', q);
}

export { exposeExportPassword };

/**
 * Tier B render - the full browser export pipeline (M1). Serves/points at a real
 * Lolly web shell (webShellBase: local built dist, or LOLLY_WEB_BASE), drives the
 * scoped Chromium to the tool with `?…&format=<fmt>&export`, and captures the bytes
 * the app's own export path downloads. So HTML-layout raster, pdf (incl. CMYK +
 * marks), and video all render exactly as a user's Download would. No canvas
 * screenshot: this is the real export, honouring the full param contract.
 */
async function renderTierB(
  toolId: string,
  query: string,
  fmt: string,
  o: RenderOpts,
  warnings: string[],
): Promise<{ textReport?: ExportTextReport; bytes: Uint8Array; mime: string; productionInputs?: Record<string, string> }> {
  return withBrowserJob(async () => {
  const base = await webShellBase();
  const url = exportUrl(base, toolId, query, fmt, o);
  const designSession = toolId === 'design' && !process.env.LOLLY_TOOL_URL_TEMPLATE ? await designSessionOf(query) : null;
  let browser: import('playwright-core').Browser;
  try {
    browser = await getBrowser();
  } catch (e) {
    if (e instanceof RenderError) throw e;
    throw new RenderError(`Tier-B browser unavailable: ${(e as Error).message}`);
  }
  const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true });
  let clearPassword = (): void => {};
  let waiting: ExportWait | undefined;
  try {
    await ctx.addInitScript(() => {
      Object.defineProperty(globalThis, '__LOLLY_AI_DISABLED__', { value: true, writable: false, configurable: false });
    });
    clearPassword = await exposeExportPassword(ctx, o.password);
    const page = await ctx.newPage();
    const textReports: ExportTextReport[] = [];
    page.on('console', message => { const report = readTextReportMessage(message.text()); if (report) textReports.push(report); });
    const inputIds = o.production === undefined ? [] : parseProductionSpec(o.production).requirements.filter(r => r.kind === 'input').map(r => r.location);
    const observeInputs = await observeProductionInputs(page, toolId, inputIds);
    await installBrowserEgressPolicy(page, base);
    // Design goes to the web shell as a session (plan 291 W9), its route registered
    // after the egress policy so it answers first; the address then carries only the
    // slot and the export settings. A custom LOLLY_TOOL_URL_TEMPLATE keeps the address.
    let target = url;
    if (designSession) {
      const opened = await openSessionInPage(page, base, designSession.bytes, 'Design.lolly', { timeoutMs: 120_000 })
        .catch((error: unknown) => { throw new RenderError(`The web shell could not open the document: ${shortenUrls(error instanceof Error ? error.message : String(error))}`); });
      target = exportUrl(base, 'design', sessionQuery(opened.slot, query), fmt, o);
    }
    waiting = await waitForExport(page, fmt);
    const downloadP = waiting.result;
    // 'commit' returns as soon as navigation starts; the export fires later, after
    // the tool mounts + settles (onInit, fonts). waitForEvent above is the real gate.
    await page.goto(target, { waitUntil: 'commit', timeout: 30_000 });
    let download: Awaited<typeof downloadP>;
    try {
      download = await downloadP;
    } catch (error) {
      throw new RenderError(`Tool "${toolId}" did not export: ${error instanceof Error ? error.message : String(error)}`);
    }
    const path = await download.path();
    if (!path) throw new RenderError(`Tier-B download for "${toolId}" yielded no file.`);
    const bytes = await readBoundedDownload(path);
    assertRenderOk({ format: fmt, bytes, droppedAssets: waiting.droppedAssets, onDroppedAssets: assets => warnings.push(...assets.map(asset => inputFindingMessage(missingAssetMessage(asset)))) });
    await download.delete().catch(() => {});
    return { bytes, mime: mimeForFormat(fmt), productionInputs: observeInputs(bytes), ...(textReports.length ? { textReport: textReports.at(-1)! } : {}) };
  } finally {
    waiting?.dispose();
    clearPassword();
    await ctx.close();
  }
  });
}

/**
 * A Design query's document as the session the web shell opens (plan 291 W9): the
 * query's values packaged as a `.lolly`, every `data:` picture in it carried as an
 * upload. Exported for tests.
 */
export async function designSessionOf(query: string): Promise<{ bytes: Uint8Array; notes: string[] }> {
  const tool = await loadToolCached('design');
  const state = parseUrlState(await expandQuery(query), tool.manifest);
  const values = { ...state.values, ...(state.communication ? { __communication: state.communication } : {}), ...(state.member ? { __member: state.member } : {}) };
  return packageDesignSession(values, { label: 'Design' });
}

/** Exported for the test that pins the source-ingredient wiring; `render` is its only caller. */
export async function stampC2pa(
  bytes: Uint8Array, fmt: string, manifest: ToolManifest, values: Record<string, unknown>, o: RenderOpts,
  ingredients: C2paSourceIngredient[] = [],
  /** The design-system record the file's own metadata carries (plans/319), for the credential. */
  meta: Pick<ExportMeta, 'designSystem' | 'designVersion' | 'themes' | 'brandSkills' | 'brandPage'> | null = null,
  /** What a browser-free render drew from the operations: the document's credentialed pictures and its route (plan 326). */
  drawn: DrawnHere | null = null,
  /** What the browser's credential, which this one replaces, recorded about the pictures placed in the file. */
  carried: PlacedPictures | null = null,
): Promise<Uint8Array> {
  // The shared node-shell payload (dimensions, inputs digest, date, author gate),
  // so an MCP-made asset inspects as richly as a CLI/TUI/browser-made one.
  const opts = buildExportC2paOpts({
    surface: 'mcp',
    manifest,
    model: buildInputModel(manifest, { initial: values as never }),
    format: fmt,
    dims: { width: o.width ?? null, height: o.height ?? null, unit: o.unit ?? null, dpi: o.dpi ?? null },
    days: o.c2pa?.days,
    profile: o.profile,
    meta,
    // One componentOf source ingredient per distinct glyph this render placed,
    // carrying the pack's own licence, creator and the exact bytes it came from.
    // Without it an MCP export that drew CC BY artwork records no licence for it.
    // The browser's own record of the pictures placed in the file, credentialed ones with
    // their manifests, goes in too: this credential takes the place of that one.
    ...(ingredients.length || drawn?.pictures.length || carried?.ingredients.length
      ? { ingredients: [...ingredients, ...(drawn?.pictures ?? []), ...(carried?.ingredients ?? [])] } : {}),
    route: drawn?.route ?? null,
    intent: o.intent ?? null,
    carried,
  });
  return embedC2pa(bytes, fmt as ExportFormat, opts);
}

/**
 * Stamp this server's credential over a finished render (when asked for and the
 * format can carry one), then read back the design-system record (plans/319) the
 * delivered file carries, for the line the result prints.
 *
 * The record the stamp writes: for a browser-free render, the metadata the export
 * embedded. The browser tier writes the file itself, so its record is read off the
 * bytes it handed back: their own XMP or SVG metadata, else the credential the web
 * shell stamped, which this stamp replaces. A GIF, an AVIF or a video keeps no
 * `lolly:` metadata of its own, so reading the metadata alone lost the record from
 * the new credential and from the printed line.
 */
export async function credentialAndRecord(
  out: { bytes: Uint8Array; tier: string },
  o: {
    fmt: string; exportFmt: string; deliveredFormat: string; manifest: ToolManifest; values: Record<string, unknown>;
    merged: RenderOpts; placed: C2paSourceIngredient[]; recorded: ExportMeta | null; sampled: boolean; warnings: string[]; drawn?: DrawnHere | null;
  },
): Promise<{ bytes: Uint8Array; designRecord: DesignRecord | null; intentRecord?: IntentRecordOutcome; credential?: CredentialReadback }> {
  let bytes = out.bytes;
  type Recorded = Pick<ExportMeta, 'designSystem' | 'designVersion' | 'themes' | 'brandSkills' | 'brandPage'>;
  // What the file's own metadata holds: the browser tier wrote it, so it is read off
  // the bytes; a browser-free render embedded `recorded`.
  const inFile: Recorded | null = out.tier.startsWith('B')
    ? await recordedDesignInFile(out.bytes, o.exportFmt)
    : o.recorded;
  // The browser tier's web shell has no agent, so the brand skills the agent
  // declared (plan 323) are not in the file it wrote. The credential stamped here
  // is the one place left that can carry them.
  const skills = out.tier.startsWith('B') && o.merged.madeWith !== false ? o.merged.brandSkills ?? [] : [];
  const record: Recorded | null = skills.length ? { ...(inFile ?? {}), brandSkills: skills } : inFile;
  let stamped = false;
  if (!o.sampled && o.merged.c2pa?.on && C2PA_FORMATS.includes(o.exportFmt as ExportFormat) && !(o.exportFmt === 'pdf' && o.merged.password)) {
    // The browser stamped first (exportUrl), and its credential is the record of the pictures
    // placed in the file, so that record is read before this stamp replaces the credential.
    // A PDF holds one credential, so the browser's update comes off first.
    let carried: PlacedPictures | null = null;
    if (out.tier.startsWith('B')) {
      carried = await placedPicturesIn(bytes);
      if (/^pdf/.test(o.exportFmt)) bytes = pdfWithoutCredential(bytes) ?? bytes;
    }
    // Told not to stamp, the browser saves a PDF the embedder cannot extend until it has a classic table.
    try { bytes = await (await import('@lolly-tools/node-shell/pdf-classic')).classicPdfForStamp(bytes, o.exportFmt); } catch { /* the stamp below reports it */ }
    // On an SVG the embedder puts this credential in the root's metadata, in place of the
    // browser's, and an inlined picture keeps its own credential in its own markup.
    try { bytes = await stampC2pa(bytes, o.exportFmt, o.manifest, o.values, o.merged, o.placed, record, out.tier.startsWith('B') ? null : o.drawn ?? null, carried); stamped = true; }
    catch (e) { o.warnings.push(`Content Credentials not attached - ${(e as Error).message}`); }
  } else if (!o.sampled && o.merged.c2pa?.on) {
    o.warnings.push(o.exportFmt === 'pdf' && o.merged.password
      ? 'On a PDF, c2pa cannot be combined with password, so no Content Credential was written.'
      : `Format "${o.fmt}" cannot carry Content Credentials - skipped.`);
  } else if (o.merged.c2paAsked && o.merged.c2pa?.on === false) {
    // The browser wrote none of its own, but an inlined picture carries its own credential in.
    // By what was delivered: a sample set's archive holds its members' offsets, and is left whole.
    bytes = withoutSvgCredentials(bytes, o.deliveredFormat);
  }
  if (skills.length && !stamped) {
    o.warnings.push('The brand skills were not recorded: this format renders in the browser tier, which writes the file without them, '
      + 'and only a Content Credential can carry them here. Pass c2pa (e.g. "30") to record them.');
  }
  // Read back from the final bytes. A PDF's keywords were written from the file's
  // own record, so it stands in for them when the file holds no credential to read.
  let designRecord = await recordedDesignInFile(bytes, o.deliveredFormat, inFile);
  // The file's own metadata is read first, and on the browser tier it holds no
  // brand skills, so the credential stamped above is read for them.
  if (skills.length && stamped && !designRecord?.brandSkills?.length) {
    try {
      const fromCredential = readDesignRecord((await verifyC2pa(bytes)).environment ?? null);
      if (fromCredential?.brandSkills?.length) designRecord = { ...(designRecord ?? {}), brandSkills: fromCredential.brandSkills };
    } catch { /* an unreadable credential gives no skills */ }
  }
  // Only the finished bytes can say the intent is recorded.
  let intentRecord: IntentRecordOutcome | undefined;
  if (o.merged.intent) {
    if (stamped) {
      try { intentRecord = confirmIntentRecord(await verifyC2pa(bytes), o.merged.intent); }
      catch { intentRecord = { state: 'not-recorded', reason: 'not-confirmed' }; }
    } else {
      const canCarry = C2PA_FORMATS.includes(o.exportFmt as ExportFormat);
      intentRecord = { state: 'not-recorded', reason: !canCarry ? 'no-route' : o.merged.c2pa?.on ? 'not-confirmed' : 'no-credential' };
    }
  }
  const readback = o.merged.c2paAsked && o.merged.c2pa ? await readBackCredential(bytes, o.merged.c2pa, o.deliveredFormat) : undefined;
  return { bytes, designRecord, ...(intentRecord ? { intentRecord } : {}), ...(readback ? { credential: readback } : {}) };
}

/**
 * Render a tool to bytes. `query` is a plain (or packed `z=`) URL query - the
 * shared param contract. Explicit opts override anything parsed from the query.
 */
export async function render(toolId: string, query: string, o: RenderOpts = {}): Promise<RenderResult> {
  if (o.productionReference !== undefined && o.production === undefined) throw new Error('A production reference requires a production contract.');
  const { requireProduction, parseProductionSpec, parseProductionRepair, runProductionRepairs, proposeProductionPatch } = await import('@lolly/engine');
  if (o.productionRepair === undefined) {
    const out = await renderCandidate(toolId, query, o);
    if (o.production !== undefined) await requireProduction(out.production!, out.bytes, o.production);
    return out;
  }
  const contract = parseProductionSpec(o.production), plan = parseProductionRepair(o.productionRepair);
  const tool = await loadToolCached(toolId), expanded = await expandQuery(query), state = parseUrlState(expanded, tool.manifest);
  const declared = new Set(tool.manifest.inputs.map(input => input.id));
  if (Object.keys(plan.permitted).some(key => !declared.has(key))) throw new Error('Repair inputs must be declared tool inputs.');
  const { emoji: _emoji, userTemplates: _templates, ...repairProfile } = o.profile ?? {};
  const inputs = Object.fromEntries(buildInputModel(tool.manifest, { initial: state.values, profile: repairProfile }).filter(i => declared.has(i.id)).map(i => [i.id, i.value]));
  const run = await runProductionRepairs(inputs, plan, {
    render: async values => {
      const params = new URLSearchParams(expanded);
      for (const key of Object.keys(plan.permitted)) params.set(key, typeof values[key] === 'string' ? values[key] as string : JSON.stringify(values[key]));
      const out = await renderCandidate(toolId, params.toString(), o);
      return { ...out, report: out.production!, contract };
    },
    propose: (values, report) => proposeProductionPatch(values, report, plan),
  });
  const last = run.attempts.at(-1)!;
  try { await requireProduction(last.report, last.bytes, contract); }
  catch (error) { if (error instanceof Error) Object.assign(error, { attempts: run.attempts.map(a => a.report) }); throw error; }
  return { ...(last.textReport ? { textReport: last.textReport } : {}), bytes: last.bytes, mime: last.mime, format: last.format, tier: last.tier, warnings: last.warnings, ...(last.rights ? { rights: last.rights } : {}), ...(last.audio ? { audio: last.audio } : {}), ...(last.audioFailures ? { audioFailures: last.audioFailures } : {}), ...(last.songs ? { songs: last.songs } : {}), ...(last.designRecord ? { designRecord: last.designRecord } : {}), ...(last.intentRecord ? { intentRecord: last.intentRecord } : {}), ...(last.credential ? { credential: last.credential } : {}), ...(last.lock ? { lock: last.lock } : {}), production: last.report, productionAttempts: run.attempts.map(a => a.report) };
}

/** One candidate render as one request scope: its songs share the caps and one time budget. */
async function renderCandidate(toolId: string, query: string, o: RenderOpts = {}): Promise<RenderResult> {
  const { value, runs, failures } = await withAudioScope(o.rondo, () => renderCandidateBytes(toolId, query, o));
  return {
    ...value,
    ...(runs.length ? { audio: runs } : {}),
    ...(failures.length ? { audioFailures: failures } : {}),
  };
}

async function renderCandidateBytes(toolId: string, query: string, o: RenderOpts = {}): Promise<RenderResult> {
  const tool = await loadToolCached(toolId);
  const formats = (tool.manifest.render.formats ?? []).map(f => f.toLowerCase());
  const supported = new Set<string>();
  for (const f of formats) { supported.add(f); if (f === 'jpeg') supported.add('jpg'); if (f === 'jpg') supported.add('jpeg'); }

  const q = await expandQuery(query);
  const st = parseUrlState(q, tool.manifest);
  const fmt = normFormat(o.format ?? st.format ?? formats[0] ?? 'svg');
  // exr / .hdr are admitted for any tool, declared or not - depth is an export
  // concern and plans/61-deeprichpixels.md section 10 rules out per-tool depth declarations.
  // The honest gate is at render time (no vector root, or no float source ⇒ refuse).
  if (!supported.has(fmt) && !isDeepFormat(fmt)) {
    throw new RenderError(`Tool "${toolId}" does not support format "${fmt}". Supported: ${formats.join(', ')} (plus the pro float formats exr, hdr, which need hdr=1)`);
  }
  // Map jpeg↔jpg to what the engine's ExportFormat expects.
  const exportFmt = fmt === 'jpg' && !formats.includes('jpg') ? 'jpg' : fmt;
  assertMotionRequest(fmt, st);
  const sampled = assertSampleRequest(fmt, st.cuts, st.sampleTimes);
  const deliveredFormat = sampled ? sampleOutputFormat(fmt, st.cuts, st.sampleTimes) : fmt;
  if ((sampled || st.motionBlur || st.sequenceRange) && o.noBrowser) throw new RenderError('Timeline samples require the browser render tier.');

  const values: Record<string, unknown> = { ...st.values };
  if (o.transparentBg !== undefined) values['transparentBg'] = o.transparentBg;
  if (o.convertPaths !== undefined) values['convertPaths'] = o.convertPaths;

  const credentialFromIntent = !!o.intent && !o.c2pa && !st.c2pa;
  const merged: RenderOpts = {
    ...o,
    width: o.width ?? st.width ?? undefined,
    height: o.height ?? st.height ?? undefined,
    unit: o.unit ?? st.unit ?? undefined,
    dpi: o.dpi ?? st.dpi ?? undefined,
    password: o.password ?? st.password ?? undefined,
    // The credential is the one place an intent record can go, so an intent turns it on for
    // this render. An explicit setting, `c2pa: "off"` included, still wins.
    c2pa: o.c2pa ?? st.c2pa ?? (credentialFromIntent ? { on: true, days: null } : null),
    // The `hdr=` request, the CLI/MCP's only float pixel source (see exportOpts).
    hdr: o.hdr ?? st.hdr ?? null,
    depth: o.depth ?? st.depth ?? undefined,
    madeWith: o.madeWith ?? st.madeWith ?? null,
    spots: o.spots ?? st.spots ?? null,
  };
  const profile = o.profile ?? {};
  // The canvas size every browser-free render mounts with (engine 1.293): the request's
  // width and height in CSS pixels, or the tool's own size when either is missing.
  const canvasSize = canvasSizeOf(merged.width, merged.height, merged.unit || 'px');
  // The set and treatment travel in the query, so one reader answers for the
  // file, the editable link and the browser tier's URL alike.
  const emoji: EmojiRequest = { emoji: st.emoji, emojifx: st.emojiFx, emojistyle: st.emojiStyle };
  const warnings: string[] = [];
  // The password reaches the web shell over the one-time browser binding, and only for a
  // file that can carry it. Anything else is refused before it renders: an unlocked file
  // beside a warning is still an unlocked file.
  if (merged.password) {
    const refusal = exportPasswordRefusal(exportFmt, { password: merged.password, bleed: st.bleed, marks: st.marks });
    if (refusal) throw new RenderError(refusal);
  }
  const productionContract = o.production === undefined ? undefined : parseProductionSpec(o.production);
  let out: { textReport?: ExportTextReport; bytes: Uint8Array; mime: string; tier: string; productionInputs?: Record<string, string> };
  // The emoji artwork a browser-free render placed. Tier B stamps inside the web
  // shell, which records its own, so this stays empty there.
  let placed: C2paSourceIngredient[] = [];
  // What a browser-free render drew from the drawing operations (plan 326), for the same stamp.
  let drawn: DrawnHere | null = null;
  // What those sources ask of a delivery, for the same tier and the same reason.
  let evaluation: RightsEvaluationV1 | null = null;
  // The metadata a browser-free render embedded, for the credential below.
  let recorded: ExportMeta | null = null;
  // The text reports of SVGs drawn on the way to the file (the PNG fast path's), which the
  // missing-font check reads beside the file's own.
  const fontReports: ExportTextReport[] = [];
  const fontMessage = {
    fallbackHint: 'pass missingFont: "fallback"',
    where: (family: string) => fontLocations(Object.entries(values).map(([id, value]) => ({ id, value })), family),
    ...(['svg', 'pdf', 'pdf-cmyk', 'emf', 'eps', 'eps-cmyk', 'dxf', 'wmf', 'html'].includes(exportFmt) ? {} : { liveWords: PICTURE_LIVE_WORDS }),
  };
  // Under `fail`, a family with no font file stops the render before any browser tier is
  // asked to draw it in a face of its own. A MissingFontCheck passes every catch below.
  const failOnMissingFont = (reports: ReadonlyArray<ExportTextReport | undefined>): void => {
    if (o.missingFont !== 'fail') return;
    const missing = missingFonts(...reports);
    if (missing.length) throw new MissingFontCheck(missingFontFailure(missing, fontMessage));
  };
  // The browser tier sends a text report back only for these formats. For any other, the
  // faces are looked up here first, so a family with no file stops the render before a
  // browser draws it in a face of its own.
  const toBrowser = async () => {
    if (o.missingFont && !fontReports.length && !['svg', 'pdf', 'pdf-cmyk', 'emf'].includes(exportFmt)) {
      const probed = await probeFonts(toolId, values, profile, emoji, st.tokenSelection, canvasSize);
      if (probed) fontReports.push(probed);
      failOnMissingFont(fontReports);
    }
    return renderTierB(toolId, q, exportFmt, merged, warnings);
  };

  const floatScene = needsFloatScene(toolId, values.editingRange, exportFmt, merged.hdr);
  if (floatScene && o.noBrowser) throw new RenderError('HDR Design composition requires the browser render tier.');
  if (sampled || st.motionBlur || st.sequenceRange) {
    out = { ...(await toBrowser()), mime: mimeForFormat(deliveredFormat), tier: 'B' };
  } else if (TIER_A.has(exportFmt) && !floatScene) {
    try {
      const r = await renderTierA(toolId, values, exportFmt, exportOpts(merged), profile, emoji, productionContract, st.tokenSelection, { canvas: canvasSize }, st.communication, st.member);
      placed = r.ingredients;
      drawn = r.drawn;
      evaluation = r.rights;
      recorded = r.meta;
      warnings.push(...r.warnings);
      failOnMissingFont([r.textReport]);
      out = { bytes: r.bytes, mime: r.mime, tier: 'A', productionInputs: r.productionInputs, ...(r.textReport ? { textReport: r.textReport } : {}) };
    } catch (e) {
      if (e instanceof MissingFontCheck) throw e;
      // Same decision the CLI runner and the png fast path below already made:
      // on a browser-capable host, escalate ANY browser-free failure rather than
      // gate on needsBrowserTier's prose. The bridge's refusals (a script-drawn
      // tool's "root drawable" error) don't all match it, and a hook-integrity
      // blank is exactly what Tier B's real web shell fixes. A Tier-A-only host
      // (noBrowser) keeps the honest hard failure.
      if (o.noBrowser) throw e;
      warnings.push(`Browser-free path unavailable (${(e as Error).message}); trying the browser tier.`);
      placed = [];
      drawn = null;
      evaluation = null;
      out = { ...(await toBrowser()), tier: 'B' };
    }
  } else if (exportFmt === 'png' && formats.includes('svg') && !floatScene && values.editingRange !== 'hdr') {
    // SVG-native fast path: engine SVG → resvg PNG, no browser. A request with both
    // a width and a height hands that size to the SVG export (when the drawn root
    // <svg> has a viewBox), so a tool that lays itself out for the export's shape
    // draws the same picture into the PNG as into an SVG of that size, and the PNG
    // follows the height as the SVG does. One side keeps the scaling it always had.
    try {
      const requested = exportOpts(merged);
      const both = requested.width !== undefined && requested.height !== undefined;
      const px = targetPx(merged.width, merged.unit, merged.dpi);
      const pxBoth = both ? targetPx(merged.height, merged.unit, merged.dpi) : undefined;
      const svg = await renderTierA(toolId, values, 'svg', exportOpts({ ...merged, width: undefined, height: undefined, unit: 'px' }), profile, emoji, productionContract, st.tokenSelection, {
        canvas: canvasSize,
        ...(both ? { svg: { width: requested.width!, height: requested.height! } } : {}),
        admit: { ...(px ? { width: px } : {}), ...(pxBoth ? { height: pxBoth } : {}) },
      }, st.communication, st.member);
      if (svg.textReport) fontReports.push(svg.textReport);
      failOnMissingFont(fontReports);
      // The raster below is that SVG, so it placed the same artwork.
      placed = svg.ingredients;
      evaluation = svg.rights;
      recorded = svg.meta;
      warnings.push(...svg.warnings);
      const pxH = svg.svgSized ? targetPx(merged.height, merged.unit, merged.dpi) : undefined;
      const png = await svgToPng(new TextDecoder().decode(svg.bytes), px, merged.background, o.maxRasterPixels, pxH, svg.resvg);
      if (png.reduced) {
        warnings.push(`PNG reduced to ${png.width} x ${png.height} px to stay within this server's ${o.maxRasterPixels!.toLocaleString('en')}-pixel raster limit. Ask for svg for a file that scales to any size.`);
      }
      // The chunks the browser's PNG carries: DPI, provenance text, XMP and colour profile.
      const finished = await finishTierAPng(png.png, { ...(merged.unit ? { unit: merged.unit } : {}), ...(merged.dpi ? { dpi: merged.dpi } : {}) }, { meta: svg.meta, colorProfile: merged.colorProfile ?? null });
      out = { bytes: finished, mime: 'image/png', tier: 'A(resvg)', productionInputs: svg.productionInputs };
    } catch (e) {
      if (e instanceof MissingFontCheck) throw e;
      if (o.noBrowser) {
        // No silent Tier-B escalation on the browser-free contract. Surface the
        // fast path's own failure (hook error, resvg refusal) as the answer.
        throw e instanceof RenderError ? e : new RenderError(`SVG→PNG render failed: ${(e as Error).message}`);
      }
      warnings.push(`SVG→PNG fast path unavailable (${(e as Error).message}); trying the browser tier.`);
      placed = [];
      evaluation = null;
      out = { ...(await toBrowser()), tier: 'B' };
    }
  } else {
    if (o.noBrowser) {
      throw new RenderError(`Format "${fmt}" needs the browser render tier, which is not available for this request.`);
    }
    out = { ...(await toBrowser()), tier: 'B' };
  }
  // The file's own report: a browser-tier render is checked once it is back, and under
  // `fallback` every family is warned about once, whichever tier drew the file.
  failOnMissingFont([...fontReports, out.textReport]);
  if (o.missingFont === 'fallback') {
    const missing = missingFonts(...fontReports, out.textReport);
    if (missing.length) warnings.push(missingFontWarning(missing, fontMessage));
  }

  // A theme choice the tool ignores is reported by mountAndDraw on the browser-free
  // tiers; the browser tier's runtime lives in the web shell, so it is read here.
  if (out.tier.startsWith('B')) {
    try { warnings.push(...await browserTierThemeNotes(toolId, profile, st.tokenSelection)); }
    catch { /* a note, never a reason to fail a finished render */ }
    if (st.communication) {
      try {
        warnings.push(...await withHost(profile, async (_dom, host) => {
          if (!host.tokens?.snapshot) return ['The communication kind could not be checked: this host supplies no token document.'];
          return communicationIssues((await host.tokens.snapshot()).document, st.communication!).map(issue => issue.message);
        }, { tokenSelection: st.tokenSelection }));
      } catch { warnings.push('The communication kind could not be checked against the design system.'); }
    }
    if (st.member) {
      try {
        warnings.push(...await withHost(profile, async (_dom, host) => {
          if (!host.tokens?.snapshot) return ['The brand member could not be checked: this host supplies no token document.'];
          return memberIssues((await host.tokens.snapshot()).document, st.member!).map(issue => issue.message);
        }, { tokenSelection: st.tokenSelection }));
      } catch { warnings.push('The brand member could not be checked against the design system.'); }
    }
  }
  let bytes = out.bytes;
  // Read back before anything else trusts these bytes: a web shell that dropped the
  // password, for whatever reason, must not get an unlocked file delivered.
  let lock: ExportLockReading | null = null;
  if (merged.password) {
    try { lock = await assertExportLocked(out.bytes, deliveredFormat, merged.password); }
    catch (error) { throw new RenderError((error as Error).message); }
  }
  // The browser tier draws its emoji inside the web shell and hands back only
  // the bytes, so the census is established here instead: the same tool, the
  // same values, the same set, hydrated in Node. Without it the credential
  // stamped below would record no sources at all, which reads in Verify as a
  // file that used none, even where the picture carries a CC BY-SA glyph.
  // Only when a set was actually asked for: an ordinary browser render places
  // no artwork and should not pay a second hydrate to be told so.
  if (out.tier.startsWith('B') && !evaluation && carriesEmojiParams(q)) {
    try {
      const census = await emojiCensus(toolId, values, exportFmt, profile, emoji, st.tokenSelection, canvasSize);
      placed = census.ingredients;
      evaluation = census.rights;
    } catch (e) {
      // A hook that throws in jsdom is the one case left. Say which check failed
      // rather than letting the silence speak (plan 253 section 4.3 asks for
      // what was checked, in words), and never fail a finished render over it.
      warnings.push('This render drew emoji in the browser tier, and the source census could not be established '
        + `here (${(e as Error).message}), so the result records no creative sources and no rights answer. `
        + 'Ask for a format the browser-free tier renders, or read the set\'s licence from the catalog entry.');
    }
  }
  // A rondocode song on a Design timeline is mixed and recorded inside the web shell
  // (plan 301), whose credential records the song. The stamp below replaces that
  // credential, so the song ingredients it carried are read off the browser's
  // bytes first and carried into the new one.
  const songsIn = out.tier.startsWith('B') && AUDIO_BEARING.has(exportFmt) ? await songIngredientsIn(out.bytes) : [];
  if (songsIn.length) placed = [...placed, ...songsIn];
  const finished = await credentialAndRecord(out, {
    fmt, exportFmt, deliveredFormat, manifest: tool.manifest, values, merged, placed, recorded, sampled, warnings, drawn,
  });
  bytes = finished.bytes;
  const songs = songsIn.length ? { expected: songsIn.map((i) => i.title), recorded: await recordedSongs(bytes) } : null;
  const designRecord = finished.designRecord;

  let production: import('@lolly/engine').ProductionReport | undefined;
  if (o.production !== undefined) {
    const { inspectProductionBytes } = await import('@lolly-tools/node-shell/production');
    production = await inspectProductionBytes(bytes, productionContract, o.productionReference, undefined, { inputs: out.productionInputs });
  }
  return {
    ...(production ? { production } : {}),
    bytes, mime: out.mime, format: deliveredFormat, tier: out.tier, warnings, ...(out.textReport ? { textReport: out.textReport } : {}),
    ...(evaluation ? { rights: await rightsResult(evaluation, bytes) } : {}),
    ...(songs ? { songs } : {}),
    ...(designRecord ? { designRecord } : {}),
    ...(finished.intentRecord ? { intentRecord: finished.intentRecord } : {}),
    ...(credentialFromIntent ? { credentialFromIntent } : {}),
    ...(finished.credential ? { credential: finished.credential } : {}),
    ...(lock ? { lock } : {}),
  };
}

/**
 * The rights half of a render result. `creditsInFile` is measured by reading the
 * delivered bytes back, never by trusting that the stamp above ran: the stamp
 * catches its own failures and warns, so a promise of credits would otherwise
 * outlive a credential that was never written. Nothing to credit means nothing
 * to read back, and the field stays false rather than claiming a check happened.
 */
export async function rightsResult(evaluation: RightsEvaluationV1, bytes: Uint8Array): Promise<RenderRightsResult> {
  let creditsInFile = false;
  if (evaluation.plan.required.length) {
    try {
      const report = await verifyC2pa(bytes);
      creditsInFile = checkAttributionReadback(evaluation.plan, report).state === 'readback-confirmed';
    } catch { /* unreadable bytes are not a confirmed delivery, which is the default */ }
  }
  return {
    status: evaluation.status,
    issues: evaluation.issues.map((issue) => ({ code: issue.code, ...(issue.work ? { work: issue.work } : {}), summary: issue.summary })),
    credits: attributionCredits(evaluation.plan),
    fingerprint: evaluation.fingerprint,
    creditsInFile,
  };
}

export interface FileArg {
  base64: string;
  name?: string;
  mime?: string;
}

/**
 * A transform hook that cannot run in this Node host says so with a typed sentinel
 * (`err.code === 'NEEDS_BROWSER'`) or, for already-shipped tools, in its thrown sentence
 * (redact: "needs a browser canvas" / "isn't available in this app"). Those exports are
 * re-run on Tier B rather than failing - a rebuild-the-pixels utility has no honest
 * jsdom path. A failed verification gate reads like neither, so it still fails.
 *
 * Re-exported, NOT reimplemented: this file used to carry its own prose-only copy that
 * missed the "isn't"/"is not" split, so `convert-image` escalated correctly on the CLI
 * and failed hard over MCP. One predicate, one answer, whichever host you reach.
 */
export { needsBrowserTier };

/**
 * Tier-B transform - drive the real web shell, drop the caller's bytes into the tool's
 * file picker and capture the file its `[data-export-file]` button downloads. The
 * tool's own export gate runs in that browser, on these bytes; a thrown gate paints
 * its sentence on the button and downloads nothing, which surfaces here as a failure.
 */
async function transformTierB(
  toolId: string, fileInputId: string, file: { name: string; mime: string; bytes: Uint8Array }, query: string,
): Promise<{ bytes: Uint8Array; filename: string }> {
  return withBrowserJob(async () => {
  const base = await webShellBase();
  const p = new URLSearchParams(query);
  p.delete('export');
  const q = p.toString();
  const tmpl = process.env.LOLLY_TOOL_URL_TEMPLATE || `${base}/#/tool/{id}?{query}`;
  const url = tmpl.replace('{id}', encodeURIComponent(toolId)).replace('{query}', q);
  let browser: import('playwright-core').Browser;
  try {
    browser = await getBrowser();
  } catch (e) {
    if (e instanceof RenderError) throw e;
    throw new RenderError(`Tier-B browser unavailable: ${(e as Error).message}`);
  }
  const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true });
  try {
    await ctx.addInitScript(() => {
      Object.defineProperty(globalThis, '__LOLLY_AI_DISABLED__', { value: true, writable: false, configurable: false });
    });
    const page = await ctx.newPage();
    await installBrowserEgressPolicy(page, base);
    await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
    const picker = `.file-picker[data-input-id="${fileInputId}"] input.file-native`;
    try {
      await page.waitForSelector(picker, { state: 'attached', timeout: 30_000 });
    } catch {
      throw new RenderError(`The web shell showed no file picker for "${fileInputId}" on "${toolId}" - the built shell may predate this tool.`);
    }
    await page.setInputFiles(picker, { name: file.name, mimeType: file.mime || 'application/octet-stream', buffer: Buffer.from(file.bytes) });
    try {
      await page.waitForSelector('[data-export-file]:not([disabled])', { state: 'visible', timeout: 60_000 });
    } catch {
      throw new RenderError(`"${toolId}" never offered its export button for ${file.name} - the tool may have refused this file.`);
    }
    // [data-export-wait] means the tool's canvas still owes these inputs work
    // (redact: page previews rendering, or bars from the instruction string that
    // have not been snapped to cover against the real page yet). The export
    // button enables first, so clicking on sight burned bars exactly as supplied.
    // Best-effort - a stuck page proceeds rather than failing the run.
    await page.waitForFunction(() => !document.querySelector('[data-export-wait]'), undefined, { timeout: 30_000 })
      .catch(() => {});
    const downloadP = page.waitForEvent('download', { timeout: 120_000 })
      .then(d => ({ kind: 'download' as const, d }), () => ({ kind: 'timeout' as const }));
    const errorP = page.waitForFunction(() => {
      const b = document.querySelector('[data-export-file]');
      return b && b.classList.contains('is-error') ? (b.textContent || '').trim() || 'Export failed.' : null;
    }, undefined, { timeout: 120_000 })
      .then(h => h.jsonValue() as Promise<string>)
      .then(msg => ({ kind: 'error' as const, msg }), () => new Promise<never>(() => {}));
    await page.click('[data-export-file]');
    const outcome = await Promise.race([downloadP, errorP]);
    if (outcome.kind === 'error') throw new RenderError(outcome.msg);
    if (outcome.kind === 'timeout') throw new RenderError(`"${toolId}" produced no file for ${file.name} within the time limit. Nothing was written.`);
    const path = await outcome.d.path();
    if (!path) throw new RenderError(`Tier-B download for "${toolId}" yielded no file.`);
    const bytes = await readBoundedDownload(path);
    const filename = outcome.d.suggestedFilename() || file.name;
    await outcome.d.delete().catch(() => {});
    return { bytes, filename };
  } finally {
    await ctx.close();
  }
  });
}

/** What the web shell's Design check hook answered, or why it could not (lolly_check's render family). */
export type DesignChecksAnswer = { kind: 'answered'; value: unknown } | { kind: 'no-hook'; reason: string };

/**
 * The checks that need a painted canvas (plan 291 W1), run on this server's Tier B:
 * the document is opened in the web shell this server drives (LOLLY_WEB_BASE or the
 * built dist) as a saved session through `#/open` (plan 291 W9), pictures included,
 * and `window.lolly.document.check()` is evaluated, the function the app's "Before you
 * export" card runs. A shell without the route or the hook (deployed before plan 291)
 * is `no-hook`, so lolly_check reports the render family unavailable rather than
 * failing. The same browser, queue and egress policy as `renderTierB`; nothing is
 * downloaded.
 */
export async function designChecksTierB(
  session: { bytes: Uint8Array; name: string; tokenSelection?: Record<string, string> }, opts: { timeoutMs?: number } = {},
): Promise<DesignChecksAnswer> {
  const timeout = opts.timeoutMs ?? 90_000;
  return withBrowserJob(async () => {
    const base = await webShellBase();
    let browser: import('playwright-core').Browser;
    try {
      browser = await getBrowser();
    } catch (e) {
      if (e instanceof RenderError) throw e;
      throw new RenderError(`Tier-B browser unavailable: ${(e as Error).message}`);
    }
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 1000 } });
    try {
      await ctx.addInitScript(() => {
        Object.defineProperty(globalThis, '__LOLLY_AI_DISABLED__', { value: true, writable: false, configurable: false });
      });
      const page = await ctx.newPage();
      await installBrowserEgressPolicy(page, base);
      try {
        return await checksInOpenedPage(page, base, session.bytes, session.name, session.tokenSelection, timeout);
      } catch (error) {
        // A shell that cannot open the file (no #/open route, a refused file) cannot
        // paint it either: the family is unavailable on this server, said in words.
        if (error instanceof OpenSessionError) return { kind: 'no-hook', reason: `${error.message.replace(/\.$/, '')}, so the render family cannot run on this server.` };
        throw error;
      }
    } finally {
      await ctx.close();
    }
  });
}

/** Transform path: file in → file out via a tool's exportFile hook. */
export async function transform(
  toolId: string,
  file: FileArg,
  inputs: Record<string, unknown> = {},
  profile: Profile = {},
  o: { noBrowser?: boolean; rondo?: RondoCaps } = {},
): Promise<{ bytes: Uint8Array; filename: string; mime: string; tier: string; audio?: ComputedAudioRun[]; audioFailures?: ComputedAudioFailure[]; songs?: { expected: string[]; recorded: string[] } }> {
  const { value, runs, failures } = await withAudioScope(o.rondo, () => transformFile(toolId, file, inputs, profile, o));
  // A transform adds no provenance of its own, so what the file says about a song it
  // rendered is whatever its own bytes carry, read back rather than assumed.
  const expected = [...new Set(runs.map((r) => r.name))];
  return {
    ...value,
    ...(runs.length ? { audio: runs } : {}),
    ...(failures.length ? { audioFailures: failures } : {}),
    ...(expected.length ? { songs: { expected, recorded: await recordedSongs(value.bytes) } } : {}),
  };
}

async function transformFile(
  toolId: string,
  file: FileArg,
  inputs: Record<string, unknown>,
  profile: Profile,
  o: { noBrowser?: boolean },
): Promise<{ bytes: Uint8Array; filename: string; mime: string; tier: string }> {
  const tool = await loadToolCached(toolId);
  if (!tool.manifest.hooks?.exportFile) {
    throw new RenderError(`Tool "${toolId}" is not a transform (file-in/file-out) tool.`);
  }
  const { fileInputId } = await import('./schema.ts');
  const inputId = fileInputId(tool.manifest);
  if (!inputId) throw new RenderError(`Tool "${toolId}" declares no file input.`);

  // Reject before Buffer.from allocates. HTTP calls have a request-body cap,
  // but stdio clients reach this method directly.
  const compactBase64 = file.base64.replace(/\s/g, '');
  const padding = compactBase64.endsWith('==') ? 2 : compactBase64.endsWith('=') ? 1 : 0;
  const estimatedBytes = Math.max(0, Math.floor(compactBase64.length * 3 / 4) - padding);
  if (estimatedBytes > MAX_TRANSFORM_INPUT_BYTES) {
    throw new RenderError(`Transform input exceeds the ${MAX_TRANSFORM_INPUT_BYTES}-byte decoded-file limit.`);
  }
  const bytes = Uint8Array.from(Buffer.from(compactBase64, 'base64'));
  if (bytes.length > MAX_TRANSFORM_INPUT_BYTES) {
    throw new RenderError(`Transform input exceeds the ${MAX_TRANSFORM_INPUT_BYTES}-byte decoded-file limit.`);
  }
  const fileRef: InputFile = {
    __file: true,
    name: file.name || 'input',
    mime: file.mime || 'application/octet-stream',
    size: bytes.length,
    bytes,
    url: null,
  };
  const values: Record<string, unknown> = { ...inputs, [inputId]: fileRef };

  const done = (out: { bytes: Uint8Array; filename?: string }, tier: string) => {
    const filename = out.filename || `${toolId}-output`;
    const ext = filename.includes('.') ? filename.split('.').pop()! : '';
    return { bytes: out.bytes, filename, mime: mimeForFormat(ext), tier };
  };

  try {
    return await withHost(profile, async (_dom, host) => {
      await prerenderSongInputs(tool.manifest.inputs ?? [], values, host);
      const runtime = await createRuntime(tool, host, values as never);
      const res = await (runtime as unknown as { exportFile: () => Promise<{ bytes: Uint8Array; filename?: string }> }).exportFile();
      return done(res, 'A');
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (!needsBrowserTier(msg)) throw e;
    if (o.noBrowser) {
      throw new RenderError(`${msg} That needs the browser tier, which is not available for this request.`);
    }
    // Everything except the file itself travels as the tool's URL state - the same
    // canonical instruction string a share link and the CLI carry.
    const query = serializeUrlState(buildInputModel(tool.manifest, { initial: inputs as never }));
    const out = await transformTierB(toolId, inputId, { name: fileRef.name, mime: fileRef.mime, bytes }, query);
    return done(out, 'B');
  }
}
