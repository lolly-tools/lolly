// SPDX-License-Identifier: MPL-2.0
/**
 * content-inventory.ts - the host half of `lolly read` and `lolly_read` (plan 291
 * W2): read a deck once, through the rebrand reader and census, and hand back the
 * `ContentInventoryV1` the engine projects from them.
 *
 * The engine's `inventoryFromSource` is pure, so the I/O it needs happens here:
 *   - `readDeck` reads the pptx, PDF or Photoshop bytes into a source deck, its
 *     census and its pictures (one per distinct SHA-256);
 *   - for a pptx, the same engine reader (`readPptx`) is run over the package to
 *     keep what the source deck flattens away: the notes as paragraphs with their
 *     line breaks, each picture's crop, and the SVG part of each drawing, which
 *     the inventory reports in place of the drawing's raster stand-in;
 *   - each picture's pixel size is read from its header, without decoding;
 *   - with a media directory, each distinct picture is written once as
 *     `<sha256>.<ext>`. A file already there with the same bytes is reused; one
 *     with other bytes is refused unless `force` is set, and nothing is written
 *     until every name has been checked;
 *   - with `thumbnails` as well, each slide is drawn once through the faithful
 *     compile and resvg, and written beside the pictures as `<sha256>.png`.
 *
 *   - with `ocr`, the slides that are pictures of their text are rebuilt from their
 *     regions and read one crop at a time, and each frame read that way records the
 *     model, its release and languages from the node catalogue, and its confidence;
 *   - what the file carries that could act elsewhere (an Office package's macros,
 *     controls and embedded objects by part name, a PDF's scripts, launch actions and
 *     attachments from the Verify structure walk, through `pdf-active-content.ts`, which
 *     the web shell's Read and extract view calls too) is counted into warnings. None
 *     of it is run or opened.
 *
 * No browser, no network, and no model unless the caller passes one. jsdom parses
 * the XML when the caller passes no parser, imported only when needed so a host
 * without it can still pass its own.
 */

import { createHash, randomUUID } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import {
  ENGINE_VERSION,
  activeContentWarnings,
  censusDeck,
  compileFaithful,
  framePreviewSvg,
  inventoryFromSource,
  isDocx,
  ooxmlActiveContent,
  openXlsx,
  readDocx,
  readPptx,
  type ActiveContentV1,
  type DocBlock,
  type DocInline,
  type DocTableCell,
  type InventoryMediaInputV1,
  type InventoryNotesParaInputV1,
  type InventoryRecognizerV1,
  type XlsxCellFormatter,
  type XlsxRecalculator,
} from '@lolly/engine';
import { createCalcEngine, xlsxRecalculator } from '../../../engine/src/calc.ts';
import type {
  ContentInventoryV1,
  DeckCensusV1,
  InventoryCropV1,
  InventorySourceKindV1,
  SlideSourceV1,
  SourceDeckV1,
  SourceObjectV1,
  SourceParaV1,
  SourceRunV1,
  SourceWarningV1,
} from '@lolly-tools/core';

import { compileGridcraftCalc, createGridcraftCalcRunner } from './gridcraft-calc.ts';
import { OCR_MODELS } from './ml/ocr-models.ts';
import { pdfActiveContent } from './pdf-active-content.ts';
import { inflatePptx } from './pptx.ts';
import type { FlattenedOcrV1 } from './rebrand/flattened.ts';
import {
  MEDIA_REF_PREFIX,
  RebrandPipelineError,
  pictureDimensions,
  readDeck,
  type PipelineMediaV1,
  type RebrandXmlParserV1,
} from './rebrand/pipeline.ts';
import { nodeRebrandFs, writeAtomic } from './rebrand-project-store.ts';
import { rasterizeSvgToPng } from './raster.ts';
import { createXlsxNumfmtKernel } from './xlsx-numfmt.ts';

export interface ReadInventoryInputV1 {
  bytes: Uint8Array;
  /** The file name, recorded on the inventory and used in messages. */
  name: string;
  /** Parses a pptx's XML parts. jsdom's `DOMParser` when absent. */
  parseXml?: RebrandXmlParserV1;
  /** Write each distinct picture here as `<sha256>.<ext>`. Nothing is written when this is absent. */
  mediaDir?: string;
  /** Replace a file under `mediaDir` whose bytes differ from the picture of the same name. */
  force?: boolean;
  /** Draw each slide as a PNG under `mediaDir` and record it as the slide's `thumbnail`. Needs `mediaDir`. */
  thumbnails?: boolean;
  /** Media over this many bytes is left unstored and reported, as the rebrand reader does. */
  maxMediaBytes?: number;
  /**
   * Text recognition for the slides that are pictures of their text, one crop at a
   * time (`nodeFlattenedOcr` in `rebrand/ocr-node.ts` adapts the node runner). Such
   * a slide is then rebuilt from its regions and its words carry the model and
   * confidence. Without it the slide stays one picture, and only a scan's own text
   * layer gives its words.
   */
  ocr?: FlattenedOcrV1;
  /** The model `ocr` reads with, recorded on every frame it read. */
  ocrModel?: string;
  /** What a slide that stays a picture records when no `ocr` was passed: `not-run` (default) or `unavailable`. */
  ocrMissing?: 'not-run' | 'unavailable';
  signal?: AbortSignal;
}

export interface ReadInventoryResultV1 {
  inventory: ContentInventoryV1;
  /** The pictures by media ref, for a host that hands them on another way (an MCP file handle). */
  media: Map<string, PipelineMediaV1>;
  /** Files written under `mediaDir` by this call. */
  written: string[];
  /** Files already under `mediaDir` with the same bytes, left as they were. */
  reused: string[];
  /** The source deck and its census the inventory was projected from, for a caller that reads the layout too (`lolly compose --suggest`). */
  source: SourceDeckV1;
  census: DeckCensusV1;
}

export type ContentInventoryErrorCode = 'media.exists' | 'media.unwritable' | 'thumbnails.no-media';

/** A refusal or failure with a stable code, so a caller branches on `code`, never on the wording. */
export class ContentInventoryError extends Error {
  readonly code: ContentInventoryErrorCode;
  /** The files concerned. */
  readonly files: string[];
  constructor(code: ContentInventoryErrorCode, message: string, files: string[] = []) {
    super(message);
    this.name = 'ContentInventoryError';
    this.code = code;
    this.files = files;
  }
}

let parser: RebrandXmlParserV1 | null = null;

/** jsdom's `DOMParser` for XML, made once per process. */
export async function inventoryXmlParser(): Promise<RebrandXmlParserV1> {
  if (parser) return parser;
  let JSDOM: typeof import('jsdom').JSDOM;
  try {
    ({ JSDOM } = await import('jsdom'));
  } catch {
    throw new Error('Reading a pptx needs an XML parser: install jsdom, or pass parseXml.');
  }
  const domParser = new new JSDOM('').window.DOMParser();
  parser = (xml: string): Document => domParser.parseFromString(xml, 'application/xml') as unknown as Document;
  return parser;
}

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/bmp': 'bmp',
  'image/tiff': 'tif',
  'image/svg+xml': 'svg',
  'image/x-emf': 'emf',
  'image/emf': 'emf',
  'image/x-wmf': 'wmf',
  'image/wmf': 'wmf',
  'image/avif': 'avif',
  'image/heic': 'heic',
};

/** The file name a picture is written under: its hash and the extension its type implies. */
export function mediaFileName(sha256: string, mime: string): string {
  return `${sha256}.${MIME_EXT[mime.toLowerCase()] ?? 'bin'}`;
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * What the source deck flattens away from a pptx: notes paragraphs by slide
 * position, crops by object id, and the SVG part bytes of each drawing by object id.
 */
function pptxExtras(
  parts: Record<string, Uint8Array>,
  parseXml: RebrandXmlParserV1,
  source: SourceDeckV1,
): { notesParas: Array<InventoryNotesParaInputV1[] | undefined>; crops: Map<string, InventoryCropV1>; svgs: Map<string, Uint8Array> } {
  const deck = readPptx(parts, parseXml);
  const notesParas: Array<InventoryNotesParaInputV1[] | undefined> = [];
  const crops = new Map<string, InventoryCropV1>();
  const svgs = new Map<string, Uint8Array>();
  source.slides.forEach((slide, position) => {
    const read = deck.slides[position];
    if (!read) return;
    notesParas[position] = read.notesParas;
    // Object ids are `<slide id>.<z>`, z counted over the inherited furniture and then
    // the slide's own nodes: the numbering `sourceDeckFromPptx` gives them.
    const ordered = [...(read.inherited ?? []), ...read.nodes];
    ordered.forEach((node, z) => {
      if (node.type !== 'pic') return;
      const svg = node.svg ? parts[node.svg] : undefined;
      if (svg && svg.length > 0) svgs.set(`${slide.id}.${z}`, svg);
      if (!node.srcRect) return;
      const crop: InventoryCropV1 = {};
      for (const edge of ['l', 't', 'r', 'b'] as const) {
        const value = node.srcRect[edge];
        if (typeof value === 'number' && Number.isFinite(value) && value !== 0) crop[edge] = Math.round(value * 1e6) / 1e6;
      }
      if (Object.keys(crop).length > 0) crops.set(`${slide.id}.${z}`, crop);
    });
  });
  return { notesParas, crops, svgs };
}

const errorCode = (err: unknown): unknown => (err as { code?: unknown } | null)?.code;

/** The bytes under `path`, null when nothing is there; any other failure is the folder's, with a stable code. */
async function existing(path: string, dir: string): Promise<Uint8Array | null> {
  try {
    if (!(await stat(path)).isFile()) return new Uint8Array(0);
    return new Uint8Array(await readFile(path));
  } catch (err) {
    if (errorCode(err) === 'ENOENT') return null;
    throw new ContentInventoryError('media.unwritable', `Cannot use ${dir} as the media folder: ${(err as Error).message}`, [path]);
  }
}

/** Refuse a media folder that is a file, before any picture is read. */
async function checkMediaDir(dir: string): Promise<void> {
  try {
    if (!(await stat(dir)).isDirectory()) {
      throw new ContentInventoryError('media.unwritable', `Cannot use ${dir} as the media folder: a file is there, not a folder.`, [dir]);
    }
  } catch (err) {
    if (err instanceof ContentInventoryError) throw err;
    if (errorCode(err) === 'ENOENT') return;
    throw new ContentInventoryError('media.unwritable', `Cannot use ${dir} as the media folder: ${(err as Error).message}`, [dir]);
  }
}

/** The long edge of a slide thumbnail, in px. */
export const THUMBNAIL_LONG_EDGE_PX = 640;

/** Types resvg draws from a data URI. A metafile is left undrawn rather than broken. */
const DRAWABLE = /^image\/(?:png|jpeg|jpg|gif|webp|svg\+xml)$/i;

/**
 * Each slide drawn as a PNG: the faithful compile (one layer per source object, the
 * source's own geometry) through the frame preview, rasterised by resvg. A slide
 * that fails to draw gets no thumbnail and a warning; the read itself stands.
 */
async function drawThumbnails(
  source: SourceDeckV1,
  media: ReadonlyMap<string, PipelineMediaV1>,
  warnings: Array<{ code: string; message: string }>,
  signal?: AbortSignal,
): Promise<Array<{ bytes: Uint8Array; width: number; height: number } | undefined>> {
  const hrefs = new Map<string, string>();
  const assetHref = (ref: string): string | undefined => {
    const cached = hrefs.get(ref);
    if (cached !== undefined) return cached;
    const item = media.get(ref);
    if (!item || !DRAWABLE.test(item.mime)) return undefined;
    const href = `data:${item.mime.toLowerCase()};base64,${Buffer.from(item.bytes).toString('base64')}`;
    hrefs.set(ref, href);
    return href;
  };
  let frames: ReturnType<typeof compileFaithful>['frames'];
  try {
    frames = compileFaithful(source).frames;
  } catch (err) {
    warnings.push({ code: 'thumbnails-unavailable', message: `The slides could not be drawn: ${(err as Error).message}` });
    return [];
  }
  const out: Array<{ bytes: Uint8Array; width: number; height: number } | undefined> = [];
  for (const [position, frame] of frames.entries()) {
    signal?.throwIfAborted();
    const long = Math.max(frame.width, frame.height, 1);
    const width = Math.max(1, Math.round((frame.width / long) * THUMBNAIL_LONG_EDGE_PX));
    const height = Math.max(1, Math.round((frame.height / long) * THUMBNAIL_LONG_EDGE_PX));
    try {
      const svg = framePreviewSvg(frame, { assetHref, emptySlots: false });
      out[position] = { bytes: await rasterizeSvgToPng(svg, width, height), width, height };
    } catch (err) {
      warnings.push({ code: 'thumbnail-failed', message: `Slide ${position + 1} could not be drawn: ${(err as Error).message}` });
    }
  }
  return out;
}

let cachedXlsxHelpers: Promise<{ formatCell?: XlsxCellFormatter; recalc?: XlsxRecalculator }> | null = null;

function loadNodeXlsxHelpers(): Promise<{ formatCell?: XlsxCellFormatter; recalc?: XlsxRecalculator }> {
  cachedXlsxHelpers ??= (async () => {
    let formatCell: XlsxCellFormatter | undefined;
    let recalc: XlsxRecalculator | undefined;
    try {
      const wasm = new Uint8Array(await readFile(new URL('../wasm/xlsx-numfmt/xlsx-numfmt.wasm', import.meta.url)));
      formatCell = (await createXlsxNumfmtKernel(wasm)).formatCell;
    } catch { /* optional formatter */ }
    try {
      const wasm = new Uint8Array(await readFile(new URL('../wasm/gridcraft-calc/gridcraft-calc.wasm', import.meta.url)));
      const mod = await compileGridcraftCalc(wasm);
      const engine = createCalcEngine(createGridcraftCalcRunner(mod), () => ({ now: Date.now(), seed: 0 }));
      recalc = xlsxRecalculator(engine);
    } catch { /* optional recalculator */ }
    return { ...(formatCell ? { formatCell } : {}), ...(recalc ? { recalc } : {}) };
  })();
  return cachedXlsxHelpers;
}

const EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  svg: 'image/svg+xml',
  emf: 'image/emf',
  wmf: 'image/wmf',
  avif: 'image/avif',
  heic: 'image/heic',
};

function mimeFromPartName(name: string): string {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  return EXT_MIME[ext] ?? 'application/octet-stream';
}

function docInlinesToRuns(
  inlines: readonly DocInline[],
  flags: { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; sizePt?: number; href?: string } = {},
  depth = 0,
): SourceRunV1[] {
  if (depth > 20) return [];
  const out: SourceRunV1[] = [];
  for (const node of inlines) {
    switch (node.type) {
      case 'text':
        if (node.text) {
          out.push({
            text: node.text,
            ...(flags.bold ? { bold: true } : {}),
            ...(flags.italic ? { italic: true } : {}),
            ...(flags.underline ? { underline: true } : {}),
            ...(flags.strike ? { strike: true } : {}),
            ...(flags.sizePt ? { sizePt: flags.sizePt } : {}),
            ...(flags.href ? { href: flags.href } : {}),
          });
        }
        break;
      case 'code':
        if (node.text) {
          out.push({
            text: node.text,
            font: 'monospace',
            fontProvenance: 'literal',
            ...(flags.bold ? { bold: true } : {}),
            ...(flags.italic ? { italic: true } : {}),
            ...(flags.sizePt ? { sizePt: flags.sizePt } : {}),
          });
        }
        break;
      case 'br':
        out.push({ text: '\n' });
        break;
      case 'footnoteRef':
        out.push({ text: `[${node.id}]` });
        break;
      case 'strong':
        out.push(...docInlinesToRuns(node.inlines, { ...flags, bold: true }, depth + 1));
        break;
      case 'em':
        out.push(...docInlinesToRuns(node.inlines, { ...flags, italic: true }, depth + 1));
        break;
      case 'underline':
        out.push(...docInlinesToRuns(node.inlines, { ...flags, underline: true }, depth + 1));
        break;
      case 'strike':
        out.push(...docInlinesToRuns(node.inlines, { ...flags, strike: true }, depth + 1));
        break;
      case 'link':
        out.push(...docInlinesToRuns(node.inlines, { ...flags, href: node.href }, depth + 1));
        break;
    }
  }
  return out;
}

function docCellText(cell: DocTableCell): string {
  return docInlinesToRuns(cell.inlines).map((r) => r.text).join('').replace(/\s+/g, ' ').trim();
}

const HEADING_SIZES_PT = [28, 22, 18, 16, 14, 13] as const;

function readDocxAsSource(
  parts: Record<string, Uint8Array>,
  bytes: Uint8Array,
  name: string,
  parseXml: RebrandXmlParserV1,
  maxMediaBytes: number,
): { source: SourceDeckV1; census: DeckCensusV1; media: Map<string, PipelineMediaV1>; active: ActiveContentV1 } {
  const active = ooxmlActiveContent(Object.keys(parts));
  let parsed: ReturnType<typeof readDocx>;
  try {
    parsed = readDocx(parts, parseXml);
  } catch (err) {
    throw new RebrandPipelineError('source.unreadable', `${name}: ${(err as Error).message}`);
  }
  const media = new Map<string, PipelineMediaV1>();
  const mediaRefByName = new Map<string, { ref: string; mime: string }>();
  const warnings: SourceWarningV1[] = [];
  for (const m of parsed.media) {
    const partBytes = parts[m.path];
    if (!(partBytes instanceof Uint8Array) || partBytes.length === 0) continue;
    if (partBytes.length > maxMediaBytes) {
      warnings.push({ code: 'media-skipped', message: `Image ${m.name} exceeds the media byte limit and was omitted.` });
      continue;
    }
    const sha = sha256Hex(partBytes);
    const ref = `${MEDIA_REF_PREFIX}${sha}`;
    const mime = mimeFromPartName(m.name);
    if (!media.has(ref)) media.set(ref, { bytes: partBytes, mime });
    mediaRefByName.set(m.name, { ref, mime });
  }
  if (parsed.truncated) {
    warnings.push({ code: 'nodes-truncated', message: 'The Word document exceeded the reader element cap and was truncated.' });
  }

  const pageWidth = 794;
  const pageHeight = 1123;
  const objects: SourceObjectV1[] = [];
  const readingOrder: string[] = [];
  let yCursor = 48;
  const pushObj = (partial: Omit<SourceObjectV1, 'id' | 'fingerprint' | 'box' | 'readingIndex'> & { heightPx?: number }): void => {
    const idx = objects.length;
    const id = `doc.${idx}`;
    const h = partial.heightPx ?? 48;
    const box = { x: 64, y: Math.min(pageHeight - 48, yCursor), w: pageWidth - 128, h, rot: 0 };
    yCursor = Math.min(pageHeight - 24, yCursor + h + 12);
    const { heightPx: _drop, ...rest } = partial;
    const fp = sha256Hex(new TextEncoder().encode(`${id}:${JSON.stringify(rest)}`)).slice(0, 16);
    objects.push({
      ...rest,
      id,
      fingerprint: fp,
      box,
      readingIndex: idx,
    });
    readingOrder.push(id);
  };

  for (const block of parsed.blocks as DocBlock[]) {
    switch (block.type) {
      case 'heading': {
        const sizePt = HEADING_SIZES_PT[Math.min(6, Math.max(1, block.level)) - 1] ?? 16;
        const runs = docInlinesToRuns(block.inlines, { bold: true, sizePt });
        if (runs.length) {
          pushObj({
            kind: 'text',
            origin: 'slide',
            fidelity: { state: 'editable' },
            placeholder: block.level === 1 ? 'title' : 'subTitle',
            text: { paras: [{ runs }] },
            heightPx: 40,
          });
        }
        break;
      }
      case 'para':
      case 'quote': {
        const runs = docInlinesToRuns(block.inlines, block.type === 'quote' ? { italic: true } : {});
        if (runs.length) {
          pushObj({
            kind: 'text',
            origin: 'slide',
            fidelity: { state: 'editable' },
            placeholder: 'body',
            text: { paras: [{ runs }] },
          });
        }
        break;
      }
      case 'list': {
        const paras: SourceParaV1[] = block.items
          .map((item) => ({
            lvl: item.level,
            bullet: (block.ordered ? 'number' : 'bullet') as 'number' | 'bullet',
            runs: docInlinesToRuns(item.inlines),
          }))
          .filter((p) => p.runs.length > 0);
        if (paras.length) {
          pushObj({
            kind: 'text',
            origin: 'slide',
            fidelity: { state: 'editable' },
            placeholder: 'body',
            text: { paras },
          });
        }
        break;
      }
      case 'code': {
        const paras: SourceParaV1[] = block.text.split('\n').map((line) => ({
          runs: [{ text: line, font: 'monospace', fontProvenance: 'literal' as const }],
        }));
        pushObj({
          kind: 'text',
          origin: 'slide',
          fidelity: { state: 'editable' },
          placeholder: 'body',
          text: { paras },
        });
        break;
      }
      case 'table': {
        const rows = [
          ...(block.header ? [block.header.map(docCellText)] : []),
          ...block.rows.map((row) => row.map(docCellText)),
        ];
        if (rows.length) {
          pushObj({
            kind: 'table',
            origin: 'slide',
            fidelity: { state: 'editable' },
            table: rows,
            heightPx: Math.min(320, rows.length * 28),
          });
        }
        break;
      }
      case 'image': {
        const hit = mediaRefByName.get(block.ref);
        if (hit) {
          pushObj({
            kind: 'pic',
            origin: 'slide',
            fidelity: { state: 'raster-preserved' },
            media: hit.ref,
            mediaMime: hit.mime,
            ...(block.alt ? { alt: block.alt } : {}),
            heightPx: 160,
          });
        }
        break;
      }
      case 'footnote': {
        const runs = docInlinesToRuns([{ type: 'text', text: `[${block.id}] ` }, ...block.inlines]);
        if (runs.length) {
          pushObj({
            kind: 'text',
            origin: 'slide',
            fidelity: { state: 'editable' },
            placeholder: 'ftr',
            text: { paras: [{ runs }] },
            heightPx: 28,
          });
        }
        break;
      }
    }
  }

  const hash = `sha256:${sha256Hex(bytes)}`;
  const docTitle = parsed.coreProps?.title?.trim() || undefined;
  const slide: SlideSourceV1 = {
    id: 'doc',
    index: 0,
    width: pageWidth,
    height: pageHeight,
    background: {},
    objects,
    readingOrder,
    warnings: [],
    origin: { kind: 'docx' },
  };
  const source: SourceDeckV1 = {
    version: 1,
    source: {
      kind: 'docx',
      hash,
      lineageId: hash,
      instanceId: randomUUID(),
      name,
      bytes: bytes.length,
      pageCount: 1,
      ...(docTitle ? { title: docTitle } : {}),
    },
    slides: [slide],
    fonts: [],
    warnings,
    reader: { name: 'lolly/docx-read', version: ENGINE_VERSION },
  };
  return { source, census: censusDeck(source), media, active };
}

async function readXlsxAsSource(
  parts: Record<string, Uint8Array>,
  bytes: Uint8Array,
  name: string,
): Promise<{ source: SourceDeckV1; census: DeckCensusV1; media: Map<string, PipelineMediaV1>; active: ActiveContentV1 }> {
  const active = ooxmlActiveContent(Object.keys(parts));
  let book: ReturnType<typeof openXlsx>;
  try {
    book = openXlsx(bytes);
  } catch (err) {
    throw new RebrandPipelineError('source.unreadable', `${name}: ${(err as Error).message}`);
  }
  const helpers = await loadNodeXlsxHelpers();
  const sheetList = book.sheets();
  if (!sheetList.length) {
    throw new RebrandPipelineError('source.unreadable', `${name}: workbook contains no worksheets.`);
  }
  const pageWidth = 1280;
  const pageHeight = 720;
  const slides: SlideSourceV1[] = [];
  const warnings: SourceWarningV1[] = [];
  const XLSX_INVENTORY_ROW_LIMIT = 50_000;

  for (const [pos, info] of sheetList.entries()) {
    const slideId = `sheet-${pos + 1}`;
    const objects: SourceObjectV1[] = [];
    const readingOrder: string[] = [];
    const titleId = `${slideId}.0`;
    objects.push({
      id: titleId,
      fingerprint: sha256Hex(new TextEncoder().encode(`${titleId}:${info.name}`)).slice(0, 16),
      kind: 'text',
      box: { x: 48, y: 32, w: pageWidth - 96, h: 40, rot: 0 },
      origin: 'slide',
      fidelity: { state: 'editable' },
      placeholder: 'title',
      readingIndex: 0,
      text: { paras: [{ runs: [{ text: info.name, bold: true, sizePt: 20 }] }] },
    });
    readingOrder.push(titleId);

    try {
      const read = book.read({
        sheet: info.index,
        limit: XLSX_INVENTORY_ROW_LIMIT,
        ...(helpers.formatCell ? { formatCell: helpers.formatCell } : {}),
        ...(helpers.recalc ? { recalc: helpers.recalc, recalcWhen: 'missing' as const } : {}),
      });
      if (read.rows.length > 0) {
        const tableId = `${slideId}.1`;
        objects.push({
          id: tableId,
          fingerprint: sha256Hex(new TextEncoder().encode(`${tableId}:${read.rows.length}`)).slice(0, 16),
          kind: 'table',
          box: { x: 48, y: 88, w: pageWidth - 96, h: pageHeight - 128, rot: 0 },
          origin: 'slide',
          fidelity: { state: 'editable' },
          readingIndex: 1,
          table: read.rows,
        });
        readingOrder.push(tableId);
      }
      if (read.truncated) {
        warnings.push({
          code: 'nodes-truncated',
          message: `Worksheet "${info.name}" exceeded ${XLSX_INVENTORY_ROW_LIMIT} rows and was truncated.`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/has no cells/i.test(msg)) {
        throw new RebrandPipelineError('source.unreadable', `${name} (${info.name}): ${msg}`);
      }
    }

    slides.push({
      id: slideId,
      index: pos,
      width: pageWidth,
      height: pageHeight,
      background: {},
      objects,
      readingOrder,
      warnings: [],
      origin: { kind: 'docx', layoutName: info.name },
    });
  }

  const hash = `sha256:${sha256Hex(bytes)}`;
  const source: SourceDeckV1 = {
    version: 1,
    source: {
      kind: 'docx',
      hash,
      lineageId: hash,
      instanceId: randomUUID(),
      name,
      bytes: bytes.length,
      pageCount: slides.length,
    },
    slides,
    fonts: [],
    warnings,
    reader: { name: 'lolly/xlsx-import', version: ENGINE_VERSION },
  };
  return { source, census: censusDeck(source), media: new Map(), active };
}

function hasZipPartCaseInsensitive(parts: Record<string, Uint8Array>, targetLower: string): boolean {
  return Object.keys(parts).some((k) => k.toLowerCase() === targetLower);
}

/**
 * Read a deck, Word document, or Excel workbook into a content inventory. Throws
 * `RebrandPipelineError` (`source.unreadable`, `source.encrypted`, `source.too-large`)
 * or `ContentInventoryError` (`media.exists`, `media.unwritable`).
 */
export async function readContentInventory(input: ReadInventoryInputV1): Promise<ReadInventoryResultV1> {
  input.signal?.throwIfAborted();
  if (input.thumbnails && !input.mediaDir) {
    throw new ContentInventoryError('thumbnails.no-media', 'Thumbnails are written beside the pictures, so they need a media folder.');
  }
  if (input.mediaDir) await checkMediaDir(input.mediaDir);
  const parseXml = input.parseXml ?? (await inventoryXmlParser());
  const isZip =
    input.bytes.length >= 4 &&
    input.bytes[0] === 0x50 &&
    input.bytes[1] === 0x4b &&
    input.bytes[2] === 0x03 &&
    input.bytes[3] === 0x04;

  let zipParts: Record<string, Uint8Array> | null = null;
  let inventoryKindOverride: InventorySourceKindV1 | undefined;
  let source: SourceDeckV1;
  let census: DeckCensusV1;
  let baseMedia: Map<string, PipelineMediaV1>;
  let notesParas: Array<InventoryNotesParaInputV1[] | undefined> | undefined;
  let crops: Map<string, InventoryCropV1> | undefined;
  let svgParts: Map<string, Uint8Array> | undefined;
  const warnings: Array<{ code: string; message: string }> = [];
  let active: ActiveContentV1 = {};

  if (isZip) {
    try {
      zipParts = await inflatePptx(input.bytes);
    } catch (err) {
      throw new RebrandPipelineError('source.unreadable', `${input.name}: ${(err as Error).message}`);
    }
  }

  if (zipParts && isDocx(zipParts)) {
    const docxRead = readDocxAsSource(zipParts, input.bytes, input.name, parseXml, input.maxMediaBytes ?? 64 * 1024 * 1024);
    source = docxRead.source;
    census = docxRead.census;
    baseMedia = docxRead.media;
    active = docxRead.active;
    inventoryKindOverride = 'docx';
  } else if (zipParts && hasZipPartCaseInsensitive(zipParts, 'xl/workbook.xml')) {
    const xlsxRead = await readXlsxAsSource(zipParts, input.bytes, input.name);
    source = xlsxRead.source;
    census = xlsxRead.census;
    baseMedia = xlsxRead.media;
    active = xlsxRead.active;
    inventoryKindOverride = 'xlsx';
  } else {
    const read = await readDeck({
      bytes: input.bytes,
      name: input.name,
      parseXml,
      ...(input.maxMediaBytes !== undefined ? { maxMediaBytes: input.maxMediaBytes } : {}),
      ...(input.ocr ? { ocr: input.ocr } : {}),
      ...(input.ocr && input.ocrModel ? { ocrModel: input.ocrModel } : {}),
      ...(!input.ocr && input.ocrMissing ? { ocrMissing: input.ocrMissing } : {}),
      ...(input.signal ? { signal: input.signal } : {}),
    });
    source = read.source;
    census = read.census;
    baseMedia = new Map(read.media);
    if (source.source.kind === 'pptx') {
      try {
        const parts = zipParts ?? (await inflatePptx(input.bytes));
        active = ooxmlActiveContent(Object.keys(parts));
        const extras = pptxExtras(parts, parseXml, source);
        notesParas = extras.notesParas;
        crops = extras.crops;
        svgParts = extras.svgs;
      } catch (err) {
        warnings.push({ code: 'notes-structure-unavailable', message: `The notes paragraphs and picture crops could not be read again: ${(err as Error).message}` });
      }
    } else if (source.source.kind === 'pdf') {
      active = await pdfActiveContent(input.bytes);
    }
  }
  warnings.push(...activeContentWarnings(active));

  const media = new Map(baseMedia);
  const vectors = new Map<string, string>();
  const maxSvg = input.maxMediaBytes ?? 64 * 1024 * 1024;
  for (const slide of source.slides) {
    for (const object of slide.objects) {
      if (object.kind !== 'vector') continue;
      const bytes = svgParts?.get(object.id) ?? (object.vector ? new TextEncoder().encode(object.vector) : undefined);
      if (!bytes || bytes.length === 0 || bytes.length > maxSvg) continue;
      const ref = `${MEDIA_REF_PREFIX}${sha256Hex(bytes)}`;
      if (!media.has(ref)) media.set(ref, { bytes, mime: 'image/svg+xml' });
      vectors.set(object.id, ref);
    }
  }

  let thumbnails: Array<{ file: string; width: number; height: number } | undefined> | undefined;
  const facts = new Map<string, InventoryMediaInputV1>();
  const planned: Array<{ ref: string; path: string; bytes: Uint8Array }> = [];
  if (input.thumbnails && input.mediaDir) {
    const drawn = await drawThumbnails(source, media, warnings, input.signal);
    thumbnails = drawn.map((thumb, position) => {
      if (!thumb) return undefined;
      const path = join(input.mediaDir!, mediaFileName(sha256Hex(thumb.bytes), 'image/png'));
      planned.push({ ref: `thumbnail/${position + 1}`, path, bytes: thumb.bytes });
      return { file: path, width: thumb.width, height: thumb.height };
    });
  }
  for (const [ref, item] of media) {
    const fromRef = ref.startsWith(MEDIA_REF_PREFIX) ? ref.slice(MEDIA_REF_PREFIX.length) : '';
    const sha256 = /^[0-9a-f]{64}$/.test(fromRef) ? fromRef : sha256Hex(item.bytes);
    const entry: InventoryMediaInputV1 = { sha256, mime: item.mime, bytes: item.bytes.length };
    const size = pictureDimensions(item.bytes);
    if (size && size.width >= 1 && size.height >= 1) {
      entry.width = size.width;
      entry.height = size.height;
    }
    if (input.mediaDir) {
      const path = join(input.mediaDir, mediaFileName(sha256, item.mime));
      entry.file = path;
      planned.push({ ref, path, bytes: item.bytes });
    }
    facts.set(ref, entry);
  }

  const written: string[] = [];
  const reused: string[] = [];
  if (input.mediaDir && planned.length > 0) {
    // Every name is checked before any byte is written, so a refusal leaves the
    // directory exactly as it was.
    const toWrite: typeof planned = [];
    const conflicts: string[] = [];
    const seen = new Set<string>();
    for (const item of planned) {
      // Two slides that draw the same thumbnail share one file.
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      const there = await existing(item.path, input.mediaDir);
      if (there === null) toWrite.push(item);
      else if (sameBytes(there, item.bytes)) reused.push(item.path);
      else if (input.force) toWrite.push(item);
      else conflicts.push(item.path);
    }
    if (conflicts.length > 0) {
      throw new ContentInventoryError(
        'media.exists',
        `${conflicts.length === 1 ? 'A file' : `${conflicts.length} files`} under the media folder already ${conflicts.length === 1 ? 'holds' : 'hold'} other bytes under a picture's name (${conflicts[0]}). Nothing was written; pass --force to replace ${conflicts.length === 1 ? 'that file' : 'them'}, or choose another folder.`,
        conflicts,
      );
    }
    for (const item of toWrite) {
      input.signal?.throwIfAborted();
      try {
        await writeAtomic(nodeRebrandFs, item.path, item.bytes);
      } catch (err) {
        throw new ContentInventoryError('media.unwritable', `Could not write ${item.path}: ${(err as Error).message}`, [item.path]);
      }
      written.push(item.path);
    }
  }

  const inventory = inventoryFromSource(source, census, {
    ...(inventoryKindOverride ? { kind: inventoryKindOverride } : {}),
    name: input.name,
    sha256: sha256Hex(input.bytes),
    bytes: input.bytes.length,
    media: facts,
    ...(notesParas ? { notesParas } : {}),
    ...(crops ? { crops } : {}),
    ...(vectors.size > 0 ? { vectors } : {}),
    ...(thumbnails ? { thumbnails } : {}),
    recognizers: RECOGNIZERS,
    warnings,
  });
  return { inventory, media, written, reused, source, census };
}

/** The node OCR catalogue as the inventory reads it: each model's release and languages. */
const RECOGNIZERS: ReadonlyMap<string, InventoryRecognizerV1> = new Map(OCR_MODELS.map((m) => [m.id, { version: m.version, languages: m.languages }]));
