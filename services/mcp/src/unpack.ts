// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_unpack` (plan 380 M8): take a PDF, PDF-compatible `.ai`, or SVG apart
 * into an `UnpackReportV1` (schemas/unpack-report-v1.schema.json) plus embedded
 * `image/svg+xml` resources for the extracted vector marks.
 *
 * Uses the same node-shell readers as `lolly unpack`: vector marks with kind
 * and print paint sources, standards colour-table swatches (HEX, CMYK, spot,
 * page), font families ordered by text share (facts only, never font program
 * bytes), picture facts, and honest notices. Encrypted PDFs stop with
 * `source.encrypted` (D7).
 */

import { createHash } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { PDFDocument } from 'pdf-lib';
import { UNPACK_REPORT_FORMAT, type UnpackMarkV1, type UnpackReportV1 } from '@lolly-tools/core/unpack-report-v1';
import { NODE_PDF_IMAGE_CODEC, PDF_MAX_VECTORS, type ExtractedVector } from '@lolly-tools/node-shell/pdf-read';
import { makeHandle, scanUnpackVectors } from '@lolly-tools/node-shell/pdf-unpack';
import { svgFontFamilies, svgImages, svgTextContent, svgVectors } from '@lolly-tools/node-shell/svg-unpack';
// Imported, not read from disk: the bundled Vercel function carries no schemas/ directory.
import unpackSchema from '../../../schemas/unpack-report-v1.schema.json' with { type: 'json' };
import type { ContentBlock } from './protocol.ts';
import { FILE_SIZE_NOTE } from './read.ts';
import {
  INT,
  STR,
  STRUCTURED_LIMITS,
  ToolCodeError,
  contractPart,
  errorOut,
  failure,
  maxFileBytes,
  maxSlides,
  obj,
  plural,
  readFileArg,
  resourceUri,
  success,
  structuredLimitsFor,
  type Env,
  type Schema,
  type StructuredCtx,
  type StructuredLimitsV1,
  type StructuredResult,
} from './structured.ts';

export type UnpackToolCodeV1 =
  | 'source.missing'
  | 'source.too-large'
  | 'source.unreadable'
  | 'source.encrypted'
  | 'source.unsupported'
  | 'request.invalid'
  | 'output.too-large'
  | 'internal';

const CODES: Record<UnpackToolCodeV1, true> = {
  'source.missing': true,
  'source.too-large': true,
  'source.unreadable': true,
  'source.encrypted': true,
  'source.unsupported': true,
  'request.invalid': true,
  'output.too-large': true,
  internal: true,
};
export const UNPACK_TOOL_CODES = Object.keys(CODES) as UnpackToolCodeV1[];

export type UnpackLimitsV1 = StructuredLimitsV1;
export const UNPACK_LIMITS: Readonly<UnpackLimitsV1> = STRUCTURED_LIMITS;
const UNPACK_DEFAULT_MAX_MARKS = 40;
const UNPACK_MAX_PAGES = 400;
const HEX6 = /^#[0-9a-fA-F]{6}$/;

// ─── schema & tool definition ────────────────────────────────────────────────

const reportPart = contractPart(unpackSchema as Schema);

const MARK_RESOURCE_ROW = obj({ file: STR, uri: STR, bytes: INT, page: { type: 'integer', minimum: 1 } });
const PICTURE_ROW = obj(
  { index: INT, mime: STR, width: INT, height: INT, bytes: INT, page: { type: 'integer', minimum: 1 }, name: STR },
  ['name'],
);

const UNPACK_OUT = obj(
  {
    reportDelivery: obj({ mode: { enum: ['inline', 'resource'] }, bytes: INT, uri: STR }, ['uri']),
    report: { $ref: '#/$defs/unpackReport' },
    markResources: { type: 'array', items: MARK_RESOURCE_ROW },
    pictures: { type: 'array', items: PICTURE_ROW },
    note: STR,
  },
  ['report'],
);

export const UNPACK_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  $defs: { ...reportPart.defs, unpackReport: reportPart.root },
  oneOf: [UNPACK_OUT, errorOut(UNPACK_TOOL_CODES)],
};

const FILE_ARG = {
  type: 'object',
  description: 'The source file: a PDF, a PDF-compatible Illustrator .ai, or an SVG.',
  properties: {
    base64: { type: 'string', description: 'The file bytes, base64-encoded.' },
    name: { type: 'string', description: 'The file name, e.g. guidelines.pdf or mark.svg.' },
    mime: { type: 'string', description: 'The MIME type, if known.' },
  },
  required: ['base64'],
  additionalProperties: false,
};

export const UNPACK_TOOL_DEF = {
  name: 'lolly_unpack',
  title: 'Unpack brand document',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  description:
    `Extract vector marks, named colour swatches (HEX, CMYK, spot), font usage stats and picture facts from a PDF, PDF-compatible .ai or SVG (${FILE_SIZE_NOTE}). ` +
    'Returns unpack-report-v1 with SVG mark resources and notices for scanned pages or undecodable text; refuses encrypted PDFs, runs no OCR, and never extracts font program bytes. ' +
    'Do not use to read deck text and speaker notes in reading order (use lolly_read instead) or to trace edges from a raster image (use lolly_trace_edges).',
  inputSchema: {
    type: 'object',
    properties: {
      file: FILE_ARG,
      pages: {
        type: 'string',
        description: 'Optional 1-based page ranges for PDF/.ai, e.g. "1-12" or "4-6,9".',
      },
      maxMarks: {
        type: 'integer',
        minimum: 1,
        maximum: PDF_MAX_VECTORS,
        description: `Maximum vector marks to return (default ${UNPACK_DEFAULT_MAX_MARKS}, max ${PDF_MAX_VECTORS}).`,
      },
    },
    required: ['file'],
    additionalProperties: false,
  },
  outputSchema: UNPACK_OUTPUT_SCHEMA,
};

// ─── helpers ─────────────────────────────────────────────────────────────────

const serial = (index: number): string => String(index + 1).padStart(2, '0');

function isPdfBytes(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, 1024));
  return head.includes('%PDF-');
}

function isEpsBytes(bytes: Uint8Array, name: string): boolean {
  if (bytes.length >= 4 && bytes[0] === 0xc5 && bytes[1] === 0xd0 && bytes[2] === 0xd3 && bytes[3] === 0xc6) return true;
  const head = new TextDecoder().decode(bytes.subarray(0, 256));
  if (/^%!PS-Adobe/m.test(head) && !/%%Creator:[^\n]*Illustrator/i.test(head)) return true;
  return /\.eps$/i.test(name);
}

function isAseBytes(bytes: Uint8Array, name: string): boolean {
  if (bytes.length >= 4 && bytes[0] === 0x41 && bytes[1] === 0x53 && bytes[2] === 0x45 && bytes[3] === 0x46) return true;
  return /\.ase$/i.test(name);
}

function isSvgBytes(bytes: Uint8Array, name: string): boolean {
  if (/\.svg$/i.test(name)) return true;
  const head = new TextDecoder().decode(bytes.subarray(0, 512)).trimStart();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && /<svg[\s>]/i.test(head));
}

function fallbackName(value: unknown): string {
  const b64 = value && typeof value === 'object' && typeof (value as { base64?: unknown }).base64 === 'string'
    ? (value as { base64: string }).base64 : '';
  const peek = Uint8Array.from(Buffer.from(b64.replace(/\s/g, '').slice(0, 1400), 'base64'));
  if (isPdfBytes(peek)) return 'document.pdf';
  if (isSvgBytes(peek, '')) return 'artwork.svg';
  return 'document.pdf';
}

function parsePagesArg(value: string | undefined, total: number, maxAllowed: number): number[] {
  if (value === undefined) {
    const cap = Math.min(total, maxAllowed, UNPACK_MAX_PAGES);
    if (total > maxAllowed) {
      throw new ToolCodeError('source.too-large', `This document has ${total} pages and this server reads up to ${maxAllowed} in one call; pass pages (e.g. "1-${maxAllowed}") or run lolly unpack on the CLI.`);
    }
    return Array.from({ length: cap }, (_, i) => i);
  }
  if (!/^[1-9]\d*(?:-[1-9]\d*)?(?:,[1-9]\d*(?:-[1-9]\d*)?)*$/.test(value)) {
    throw new ToolCodeError('request.invalid', 'pages needs 1-based page ranges such as "4-6,9".');
  }
  const pages = new Set<number>();
  for (const part of value.split(',')) {
    const [first, last = first] = part.split('-').map(Number) as [number, number?];
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first > last || last > total) {
      throw new ToolCodeError('request.invalid', `The page range ${part} is outside this document's ${total} pages.`);
    }
    if (last - first + 1 > maxAllowed) {
      throw new ToolCodeError('source.too-large', `Read at most ${maxAllowed} pages in one call.`);
    }
    for (let p = first; p <= last; p++) pages.add(p - 1);
    if (pages.size > maxAllowed) {
      throw new ToolCodeError('source.too-large', `Read at most ${maxAllowed} pages in one call.`);
    }
  }
  return [...pages].sort((a, b) => a - b);
}

function formatRanges(pages: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const first = pages[i]! + 1;
    let last = first;
    while (pages[i + 1] === last) { i++; last++; }
    parts.push(first === last ? String(first) : `${first}-${last}`);
  }
  return parts.join(',');
}

function markFacts(vector: ExtractedVector): Pick<UnpackMarkV1, 'kind' | 'score' | 'why' | 'ground' | 'dropped'> {
  if (!vector.markKind) return {};
  return {
    kind: vector.markKind,
    ...(typeof vector.score === 'number' ? { score: vector.score } : {}),
    ...(vector.why ? { why: vector.why } : {}),
    ...(vector.ground && HEX6.test(vector.ground) ? { ground: vector.ground } : {}),
    ...(vector.dropped ? { dropped: { text: vector.dropped.text, background: vector.dropped.background, pictures: vector.dropped.pictures } } : {}),
  };
}

function asUnpackError(err: unknown): ToolCodeError<UnpackToolCodeV1> {
  if (err instanceof ToolCodeError && Object.hasOwn(CODES, err.code)) return err as ToolCodeError<UnpackToolCodeV1>;
  const message = err instanceof Error ? err.message : String(err);
  return new ToolCodeError('internal', message);
}

// ─── the call ────────────────────────────────────────────────────────────────

/** Take a PDF, PDF-compatible `.ai`, or SVG apart into `UnpackReportV1` + SVG mark resources. */
export async function callUnpack(
  args: Record<string, unknown>,
  env: Env = process.env,
  limits: Readonly<UnpackLimitsV1> = structuredLimitsFor(env),
): Promise<StructuredResult> {
  const ctx: StructuredCtx = { env, limits };
  try {
    const extra = Object.keys(args).find((key) => key !== 'file' && key !== 'pages' && key !== 'maxMarks');
    if (extra) throw new ToolCodeError('request.invalid', `lolly_unpack takes file, pages and maxMarks, not ${extra}.`);
    if (args.pages !== undefined && typeof args.pages !== 'string') {
      throw new ToolCodeError('request.invalid', 'pages must be a string such as "1-12" or "4-6,9".');
    }
    let maxMarks = UNPACK_DEFAULT_MAX_MARKS;
    if (args.maxMarks !== undefined) {
      if (typeof args.maxMarks !== 'number' || !Number.isInteger(args.maxMarks) || args.maxMarks < 1 || args.maxMarks > PDF_MAX_VECTORS) {
        throw new ToolCodeError('request.invalid', `maxMarks must be an integer between 1 and ${PDF_MAX_VECTORS}.`);
      }
      maxMarks = args.maxMarks;
    }

    const file = readFileArg<UnpackToolCodeV1>(args.file, {
      max: maxFileBytes(ctx),
      what: 'file',
      fallbackName: fallbackName(args.file),
      missing: 'source.missing',
      tooLarge: 'source.too-large',
      invalid: 'request.invalid',
      hint: 'Run lolly unpack on the CLI for this file.',
    });
    const bytes = file.bytes;
    const name = file.name;
    const sha256 = createHash('sha256').update(bytes).digest('hex');

    if (isEpsBytes(bytes, name)) {
      throw new ToolCodeError('source.unsupported', 'This is an EPS file. Unpack reads PDF and SVG. Save the file as PDF or SVG in the app that made it, then open that file.');
    }
    if (isAseBytes(bytes, name)) {
      throw new ToolCodeError('source.unsupported', 'This is an Adobe Swatch Exchange (.ase) file. Unpack reads PDF, PDF-compatible .ai, and SVG.');
    }

    const notices: UnpackReportV1['notices'] = [];
    const markSvgs: Array<{ file: string; page: number; svg: string }> = [];
    const pictures: Array<{ index: number; mime: string; width: number; height: number; bytes: number; page: number; name?: string }> = [];
    let report: UnpackReportV1;

    if (isSvgBytes(bytes, name)) {
      const xml = new TextDecoder().decode(bytes);
      const dom = new (JSDOM as unknown as new (html: string, opts?: Record<string, unknown>) => JSDOM)(xml, { contentType: 'image/svg+xml' });
      const doc = dom.window.document as unknown as Document;
      if (doc.documentElement?.localName.toLowerCase() !== 'svg') {
        throw new ToolCodeError('source.unreadable', 'This SVG could not be parsed.');
      }
      const vectors = svgVectors(doc).slice(0, maxMarks);
      const marks: UnpackMarkV1[] = vectors.map((v, i) => {
        const markFile = `marks/mark-${serial(i)}.svg`;
        markSvgs.push({ file: markFile, page: 1, svg: v.svg });
        if (v.notes?.length) {
          for (let k = 0; k < v.notes.length; k++) {
            notices.push({ code: v.noteCodes?.[k] ?? 'svg.note', message: v.notes[k]! });
          }
        }
        return {
          file: markFile,
          page: 1,
          fills: v.fills.map((hex) => ({ hex })),
          ...markFacts(v),
        };
      });
      const fonts = svgFontFamilies(doc).map((f) => ({
        family: f.family,
        ...(f.name ? { name: f.name } : {}),
        ext: f.ext,
        subset: f.subset,
        installable: f.installable,
        embedding: f.embedding,
        ...(typeof f.share === 'number' ? { share: f.share } : {}),
        ...(f.system ? { system: true } : {}),
      }));
      const imgScan = svgImages(doc);
      imgScan.images.forEach((im, i) => {
        pictures.push({
          index: i + 1, mime: im.mime, width: im.width, height: im.height,
          bytes: im.bytes.length, page: 1, ...(im.name ? { name: im.name } : {}),
        });
      });
      if (imgScan.skipped) {
        notices.push({ code: 'images.linked', message: `${imgScan.skipped} linked external image reference(s) were not fetched.` });
      }
      const titleText = doc.querySelector('svg > title')?.textContent?.trim();
      const textPage = svgTextContent(doc);
      if (!textPage.blocks.length && !marks.length && !pictures.length) {
        notices.push({ code: 'svg.empty', message: 'No text, vector marks, or embedded images were found in this SVG.' });
      }
      report = {
        format: UNPACK_REPORT_FORMAT,
        source: { name, sha256, kind: 'svg', pages: 1, ...(titleText ? { title: titleText } : {}) },
        scanned: { pages: '1', moreMarksFrom: null },
        marks,
        fonts,
        notices,
      };
    } else if (isPdfBytes(bytes)) {
      let pdfDoc: PDFDocument;
      try {
        pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      } catch {
        throw new ToolCodeError('source.unreadable', 'This PDF appears damaged and could not be read.');
      }
      if (pdfDoc.isEncrypted) {
        throw new ToolCodeError('source.encrypted', 'This PDF is encrypted. Unpack does not bypass passwords or document restrictions.');
      }
      const total = pdfDoc.getPageCount();
      if (total < 1) throw new ToolCodeError('source.unreadable', 'This PDF has no pages.');
      const pageLimit = Math.min(UNPACK_MAX_PAGES, maxSlides(ctx));
      const pages = parsePagesArg(args.pages as string | undefined, total, pageLimit);

      const handle = makeHandle(pdfDoc, NODE_PDF_IMAGE_CODEC);
      const vectorScan = await scanUnpackVectors(pdfDoc, handle, pages, maxMarks);
      const marks: UnpackMarkV1[] = vectorScan.vectors.map((v, i) => {
        const markFile = `marks/mark-${serial(i)}.svg`;
        markSvgs.push({ file: markFile, page: v.page + 1, svg: v.svg });
        return {
          file: markFile,
          page: v.page + 1,
          fills: v.fills.map((hex, k) => {
            const src = v.fillSources?.[k];
            return src ? { hex, source: src } : { hex };
          }),
          ...markFacts(v),
        };
      });

      const fonts = (handle.listFontFamilies?.({ pages }) ?? handle.listFonts?.() ?? []).map((f) => ({
        family: f.family,
        ...(f.name ? { name: f.name } : {}),
        ext: f.ext,
        subset: f.subset,
        installable: f.installable,
        embedding: f.embedding,
        ...(typeof f.share === 'number' ? { share: f.share } : {}),
        ...(f.system ? { system: true } : {}),
      }));

      const swatches = handle.listSwatches?.({ pages }) ?? [];
      const imgScan = await handle.listImages?.();
      (imgScan?.images ?? []).forEach((im, i) => {
        pictures.push({
          index: i + 1, mime: im.mime, width: im.width, height: im.height,
          bytes: im.bytes.length, page: im.page + 1, ...(im.name ? { name: im.name } : {}),
        });
      });
      if (imgScan?.skipped) {
        notices.push({ code: 'images.skipped', message: `${imgScan.skipped} image(s) use unsupported compression and were not decoded.` });
      }

      let scannedPages = 0;
      let undecodablePages = 0;
      for (const p of pages) {
        try {
          const text = handle.pageToText?.(p);
          if (text?.scanned) scannedPages++;
          if (text && !text.blocks.length && text.undecodable) undecodablePages++;
        } catch {
          /* per-page text errors stay non-fatal */
        }
      }
      if (scannedPages) notices.push({ code: 'pages.scanned', pages: scannedPages, message: `${plural(scannedPages, 'page')} are scanned images with no text layer.` });
      if (undecodablePages) notices.push({ code: 'text.undecodable', pages: undecodablePages, message: `${plural(undecodablePages, 'page')} contain text whose font encoding could not be decoded.` });

      const kind = /\.ai$/i.test(name) ? 'ai' : 'pdf';
      const title = handle.title;
      report = {
        format: UNPACK_REPORT_FORMAT,
        source: { name, sha256, kind, pages: total, ...(title ? { title } : {}) },
        scanned: {
          pages: formatRanges(pages),
          moreMarksFrom: vectorScan.moreMarksFrom,
        },
        marks,
        fonts,
        notices,
        ...(swatches.length ? { swatches } : {}),
      };
    } else if (/\.ai$/i.test(name)) {
      throw new ToolCodeError('source.unsupported', 'This Illustrator file has no PDF content. Save a PDF-compatible .ai file, PDF, or SVG in the app that made the file.');
    } else {
      throw new ToolCodeError('source.unsupported', 'Unpack reads PDF, PDF-compatible .ai, and SVG files.');
    }

    const reportJson = JSON.stringify(report);
    const reportBytes = Buffer.byteLength(reportJson, 'utf8');
    const resources: ContentBlock[] = [];
    const inline = reportBytes <= limits.inlineBytes;
    const reportUri = resourceUri('unpack', sha256, 'unpack-report.json');
    if (!inline) {
      resources.push({ type: 'resource', resource: { uri: reportUri, mimeType: 'application/json', text: reportJson } });
    }

    const markResources: Array<{ file: string; uri: string; bytes: number; page: number }> = [];
    for (const m of markSvgs) {
      const uri = resourceUri('unpack', sha256, m.file);
      const svgBytes = Buffer.byteLength(m.svg, 'utf8');
      markResources.push({ file: m.file, uri, bytes: svgBytes, page: m.page });
      resources.push({ type: 'resource', resource: { uri, mimeType: 'image/svg+xml', text: m.svg } });
    }

    const summary = [
      `Unpacked ${name} (${report.source.kind}, ${plural(report.source.pages, 'page')}, scanned ${report.scanned.pages}):`,
      `${plural(report.marks.length, 'mark')},`,
      `${plural(report.swatches?.length ?? 0, 'swatch', 'swatches')},`,
      `${plural(report.fonts.length, 'font family', 'font families')},`,
      `${plural(pictures.length, 'picture')}.`,
    ].join(' ');

    const structured = {
      reportDelivery: inline
        ? { mode: 'inline' as const, bytes: reportBytes }
        : { mode: 'resource' as const, bytes: reportBytes, uri: reportUri },
      ...(inline ? { report } : {}),
      markResources,
      pictures,
      note: 'Marks are embedded as image/svg+xml resources; font entries carry family facts only and never font program bytes.',
    };

    return success<UnpackToolCodeV1>(
      summary,
      structured,
      resources,
      ctx,
      'output.too-large',
      'narrow pages or maxMarks, or run lolly unpack on the CLI.',
    );
  } catch (err) {
    return failure(asUnpackError(err));
  }
}
