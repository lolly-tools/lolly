// SPDX-License-Identifier: MPL-2.0
// Shared PDF handle and collectors. Pixel codecs belong to the caller.
import { PDFName, PDFDict, PDFArray, PDFRef, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import type { PDFDocument, PDFContext, PDFObject } from 'pdf-lib';
import { pdfNodesToSvg, cullPdfNodes, type CullWindow } from '../../../engine/src/pdf-svg.ts';
import { extractPageText, type PageText, type TaggedElement } from '../../../engine/src/pdf-text.ts';
import { findHiddenText as engineFindHiddenText, type HiddenTextFinding } from '../../../engine/src/pdf-redaction.ts';
import { bytesToBin } from '../../../engine/src/bytes.ts';
import { readColorTable, type ColorSwatch, type ColorTablePage } from '../../../engine/src/color-table.ts';
import {
  decodePdfImage, readPdfStructOrder, pdfMarksOnPage, renderPdfMark, pdfColorTablePage, PDF_MAX_VECTORS,
  type PdfImageCodec, type PdfImageDesc as ImageDesc, type PdfImageIssue, type ExtractedVector, type PdfPageMark,
} from './pdf-read.ts';
import { renderTilePixels, type TileSource } from './pdf-unpack/pdf-shading.ts';
import { readFontEmbedding, type FontEmbeddingInfo } from './pdf-unpack/font-embedding.ts';
import { addNodeFontChars, groupFontsByFamily } from './pdf-unpack/fonts.ts';
import { dictOf, getKey, nameOf, type Ref } from './pdf-unpack/pdf-objects.ts';
import { interpretPage, makeExtractCtx } from './pdf-unpack/resources.ts';

export { addNodeFontChars, groupFontsByFamily, isSystemFont, unpackFontFamily } from './pdf-unpack/fonts.ts';

export type { ExtractedVector } from './pdf-read.ts';
export { readColorTable } from '../../../engine/src/color-table.ts';
export type { ColorSwatch } from '../../../engine/src/color-table.ts';

/** A caller may keep its existing tile encoder as well as its picture codec. */
export interface PdfUnpackCodec extends PdfImageCodec {
  rasterizeTile?: (src: TileSource, size: number) => string | null | Promise<string | null>;
}

function bytesToBase64(bytes: Uint8Array): string { return btoa(bytesToBin(bytes)); }

async function rasterizeTile(codec: PdfUnpackCodec, src: TileSource, size: number): Promise<string | null> {
  if (codec.rasterizeTile) return codec.rasterizeTile(src, size);
  try {
    const bytes = await codec.encodePng({ width: size, height: size, data: renderTilePixels(src, size) });
    return bytes ? `data:image/png;base64,${bytesToBase64(bytes)}` : null;
  } catch { return null; }
}

/** This view's wording for an image the decode could not carry faithfully. */
function imageIssueText(issue: PdfImageIssue): string {
  switch (issue.code) {
    case 'unsupported-encoding': return `Skipped an embedded image in an unsupported encoding (${issue.filter}).`;
    case 'smask-undecodable': return 'Kept an embedded image opaque (its soft mask was undecodable).';
    default: return `Couldn’t import an embedded image (${issue.message}).`;
  }
}

/** Decode a raster XObject to browser-displayable bytes (shared by the boxes path,
 *  which stores them as an asset, and the page-SVG path, which inlines a data: URI). */
export function imageBytes(desc: ImageDesc, codec: PdfImageCodec, warn: (msg: string) => void): Promise<{ bytes: Uint8Array; mime: string; ext: string } | null> {
  return decodePdfImage(desc, codec, (issue) => warn(imageIssueText(issue)));
}

// ── whole pages as SVG (the asset-upload surface) ──────────────────────────────

/** One page rendered to a standalone SVG document (images inlined as data: URIs). */
export interface PdfPageSvg {
  svg: string;
  width: number;
  height: number;
  /** Drawable nodes the interpreter found - 0 means a blank/unimportable page.
   *  Counted before culling: this is the "was the print blank?" signal. */
  elementCount: number;
  /** Crop-cull counters, present only when `cull` was given. */
  culled?: { total: number; dropped: number; unbounded: number };
}

export interface PdfPageSvgOpts {
  warn?: (msg: string) => void;
  /** Namespace for generated <defs> ids - see PdfSvgOptions.idPrefix. Callers
   *  emitting several SVGs bound for one canvas MUST vary this. */
  idPrefix?: string;
  /** Crop hint in the page's own (point) space: nodes that provably cannot paint
   *  inside it are dropped before raster decode / tile raster / text outlining. */
  cull?: CullWindow;
  /**
   * Override an image node's payload. Called once per drawable image node with
   * its geometry in the page's own (point) space and the decoded fallback data:
   * URI (null when the XObject couldn't be decoded); return a data: URI to
   * substitute, or null to keep the fallback. Lets a caller re-source rasters it
   * knows better than the PDF's re-encode - the docs-screenshot pipeline swaps
   * the app's ORIGINAL webp/canvas pixels back in (lib/pdf-vector-shot.ts).
   */
  resolveImage?: (rect: { x: number; y: number; w: number; h: number }, fallback: string | null) => string | null;
  /**
   * Outline a text run's glyphs to SVG path `d` strings, one per line (baseline
   * at y=0, pen at x=0). Return null to keep the font-dependent `<text>` (an
   * uncovered glyph, an unresolved font). Lets a caller that can shape text
   * (HarfBuzz) make the SVG self-contained - the docs-screenshot pipeline outlines
   * every run so a shot needs no fonts at render time (lib/pdf-vector-shot.ts).
   */
  outlineText?: (run: { text: string; fontFamily: string; fontWeight: string | number; fontSize: number }) => Promise<string[] | null>;
  /**
   * Rasterise irreducibly-2-D function-based shadings (an OKLCH hue wheel, a
   * conic gradient) into small `<pattern>` tiles. Default true.
   *
   * Set false when a raster in the middle of otherwise-vector output is worse than
   * an approximation - every tile shading then paints its area-weighted MEAN colour
   * instead, with zero extra branching. The Design boxes path never reaches
   * here at all (it consumes nodes directly), so this only governs the page-SVG
   * surfaces: asset upload and the docs-screenshot pipeline.
   */
  rasterFallback?: boolean;
  /**
   * Draw only these nodes, by their index in the page's paint order (plan 380): a
   * lifted mark's own members and what sits inside its box. Absent, every node
   * that survives `cull` is drawn.
   */
  draw?: readonly number[];
  /**
   * Hoist byte-identical `<path>` elements into `<defs>` + `<use>` - see
   * PdfSvgOptions.dedupePaths for what it collapses and why the copies exist.
   *
   * Default false, and it must stay false for asset ingest: an ingested page is
   * stored as a user SVG asset that can be placed on a canvas and exported to
   * EMF/EPS/DXF, and `svg-ir.ts` skips `<use>` outright, so hoisted ink would
   * silently disappear from those formats. Only the docs-screenshot pipeline
   * (lib/pdf-vector-shot.ts) sets it, because a shot is terminal output.
   */
  dedupePaths?: boolean;
}

// ── embedded font programs ────────────────────────────────────────────────────

/** Which /FontFile* key holds the program, and what the bytes therefore are. */
const FONT_FILE_KEYS = [
  { key: 'FontFile', ext: 'pfb' as const },   // Type1
  { key: 'FontFile2', ext: 'ttf' as const },  // TrueType
  { key: 'FontFile3', ext: 'cff' as const },  // CFF - /Subtype refines this below
];

/**
 * Pull every embedded font program out of a document.
 *
 * Enumerating indirect objects (rather than crawling page resources) is
 * deliberate: a /FontDescriptor is reachable from pages, form XObjects,
 * annotation appearance streams, Type3 CharProcs resources and pattern
 * resources, and a resource crawl that misses one silently under-reports.
 *
 * Deduped by the font program's own object ref - the same face referenced from
 * forty pages is one font, and listing it forty times would be noise.
 */
function collectEmbeddedFonts(doc: PDFDocument): EmbeddedFont[] {
  const ctx = doc.context;
  const out: EmbeddedFont[] = [];
  const seen = new Set<string>();

  let entries: [unknown, PDFObject][] = [];
  try { entries = ctx.enumerateIndirectObjects() as unknown as [unknown, PDFObject][]; } catch { return out; }

  for (const [, obj] of entries) {
    const d = obj instanceof PDFDict ? obj : null;
    if (!d) continue;
    // A FontDescriptor is identifiable by /Type, but plenty of writers omit it - 
    // holding a /FontFile* key is the reliable signal.
    for (const { key, ext } of FONT_FILE_KEYS) {
      const ref = d.get(PDFName.of(key));
      if (!ref) continue;
      const tag = ref instanceof PDFRef ? ref.tag : '';
      if (tag && seen.has(tag)) continue;
      if (tag) seen.add(tag);

      let stream: PDFObject | undefined;
      try { stream = ctx.lookup(ref); } catch { continue; }
      if (!(stream instanceof PDFRawStream)) continue;

      let bytes: Uint8Array;
      try { bytes = decodePDFRawStream(stream).decode(); } catch { continue; }
      if (!bytes.length) continue;

      const name = nameOf(ctx, d.get(PDFName.of('FontName'))) || '(unnamed font)';
      // /FontFile3 covers three different things; its /Subtype says which, and
      // only /OpenType is a complete, installable file.
      const sub = nameOf(ctx, stream.dict.get(PDFName.of('Subtype'))) || '';
      const realExt = key === 'FontFile3' ? (sub === 'OpenType' ? 'otf' : 'cff') : ext;

      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      const embedding = readFontEmbedding(buf);

      out.push({
        name,
        family: name.replace(/^[A-Z]{6}\+/, ''),
        ext: realExt,
        bytes,
        // The "ABCDEF+" prefix is the PDF spec's own subset marker (section 9.6.4).
        subset: /^[A-Z]{6}\+/.test(name),
        // A bare CFF or a Type1 PFB fragment is a font PROGRAM, not a font FILE:
        // no system will install it without being wrapped in an sfnt container.
        installable: realExt === 'ttf' || realExt === 'otf',
        embedding,
      });
    }
  }
  out.sort((a, b) => a.family.localeCompare(b.family));
  return out;
}

// ── vector artwork ────────────────────────────────────────────────────────────

/** Pages a mark listing reads at most: the view's own page limit. */
export const PDF_MARK_SCAN_PAGES = 400;

/** Where a mark listing stopped: the last mark listed, by page and position on it (0-based). */
export interface PdfMarkCursor { page: number; index: number }

export interface PdfMarkScanOpts {
  /** The first N pages, when `pages` is not given. */
  maxPages?: number;
  /** 0-based pages to read, in any order; read in page order. */
  pages?: readonly number[];
  /** Marks in one listing, at most PDF_MAX_VECTORS (the default). */
  max?: number;
  /** Continue after this mark, from an earlier listing's `more`. */
  after?: PdfMarkCursor | null;
}

/** One listing of marks, with where to continue. */
export interface PdfMarkListing {
  vectors: ExtractedVector[];
  /** Pass as `after` for the next listing; null when this listing is complete. */
  more: PdfMarkCursor | null;
  /** One-based page of the first mark not listed, or null. */
  moreMarksFrom: number | null;
  /** One-based pages whose marks could not be read. */
  unreadPages: number[];
  /** 0-based pages the listing read. */
  pages: number[];
}

function markPages(total: number, { pages, maxPages }: PdfMarkScanOpts): number[] {
  if (pages) {
    const chosen = [...new Set(pages.filter((p) => Number.isSafeInteger(p) && p >= 0))].sort((a, b) => a - b);
    return chosen.slice(0, PDF_MARK_SCAN_PAGES);
  }
  const n = Number.isFinite(maxPages) ? Math.floor(maxPages!) : total;
  return Array.from({ length: Math.max(0, Math.min(total, n, PDF_MARK_SCAN_PAGES)) }, (_, i) => i);
}

/**
 * List a document's marks (plan 380). Every page is read for its marks first, so
 * a mark repeated across the pages is known before anything is drawn: its first
 * copy is listed, its score counts the pages it is on, and a later listing that
 * continues from `after` leaves out the same copies this one did. Then the marks
 * are drawn, a page at a time, each from its own nodes (`cleanMarkNodes`), until
 * `max` are listed. One page that cannot be read is reported and the rest kept.
 */
async function scanMarks(doc: PDFDocument, handle: PdfHandle, opts: PdfMarkScanOpts = {}): Promise<PdfMarkListing> {
  const pages = markPages(doc.getPageCount(), opts);
  const bound = Math.max(1, Math.min(PDF_MAX_VECTORS, Math.floor(opts.max ?? PDF_MAX_VECTORS) || PDF_MAX_VECTORS));
  const after = opts.after ?? null;
  const unread = new Set<number>();
  const found: Array<{ page: number; index: number; key: string }> = [];
  const seenOn = new Map<string, Set<number>>();
  for (const page of pages) {
    try {
      for (const mark of pdfMarksOnPage(interpretPage(doc, page))) {
        found.push({ page, index: mark.index, key: mark.key });
        const on = seenOn.get(mark.key) ?? new Set<number>();
        on.add(page);
        seenOn.set(mark.key, on);
      }
    } catch { unread.add(page + 1); }   // keep the other pages when one cannot be read
  }
  const firsts = new Set<string>();
  const queue = found.filter((f) => {
    if (firsts.has(f.key)) return false;
    firsts.add(f.key);
    return !after || f.page > after.page || (f.page === after.page && f.index > after.index);
  });
  const vectors: ExtractedVector[] = [];
  let next: (typeof queue)[number] | null = null;
  let held: { page: number; nodes: ReturnType<typeof interpretPage>['nodes']; marks: PdfPageMark[] } | null = null;
  for (const f of queue) {
    if (vectors.length >= bound) { next = f; break; }
    try {
      if (!held || held.page !== f.page) {
        const read = interpretPage(doc, f.page);
        held = { page: f.page, nodes: read.nodes, marks: pdfMarksOnPage(read) };
      }
      const mark = held.marks.find((m) => m.index === f.index);
      if (!mark) continue;
      const vector = await renderPdfMark(held, mark, f.page, `m${f.page + 1}-${f.index + 1}`,
        async (cull, idPrefix, draw) => (await handle.pageToSvg(f.page, { cull, idPrefix, ...(draw ? { draw } : {}) })).svg,
        seenOn.get(f.key)?.size ?? 1);
      if (vector) vectors.push(vector);
    } catch { unread.add(f.page + 1); }
  }
  const last = vectors[vectors.length - 1];
  return {
    vectors,
    more: next && last ? { page: last.page, index: last.index ?? 0 } : null,
    moreMarksFrom: next ? next.page + 1 : null,
    unreadPages: [...unread].sort((a, b) => a - b),
    pages,
  };
}

// ── embedded rasters ──────────────────────────────────────────────────────────

/** One image XObject, decoded to bytes a browser can show and save. */
export interface EmbeddedImage {
  bytes: Uint8Array;
  mime: string;
  /** Stored pixel dimensions - NOT the size it is drawn at on the page. */
  width: number;
  height: number;
  colorSpace: string | null;
  /** 0-based page it was first reached from. */
  page: number;
  /** A meaningful name when the source has one (a PSD/XCF layer name); absent for
   *  a PDF raster, which has only its stored resolution to go by. */
  name?: string;
}

export interface EmbeddedImageScan {
  images: EmbeddedImage[];
  /** Image XObjects found but not decodable here (JPX, CCITT, JBIG2, …). */
  skipped: number;
  skippedFilters: string[];
}

/**
 * Every raster the document embeds, at its STORED resolution.
 *
 * Stored resolution, not display size, is the honest thing to hand back: a logo
 * placed at 20mm may be a 4000px original, and someone extracting assets wants
 * the original. Deduped by stream, so a header image repeated on every page is
 * one image.
 */
async function collectEmbeddedImages(doc: PDFDocument, max: number, codec: PdfImageCodec, pages?: readonly number[]): Promise<EmbeddedImageScan> {
  const ctx = doc.context;
  const images: EmbeddedImage[] = [];
  const skippedFilters = new Set<string>();
  let skipped = 0;
  const seen = new Set<PDFRawStream>();
  const pageCount = doc.getPageCount();

  for (const p of pages ?? Array.from({ length: pageCount }, (_, i) => i)) {
    if (images.length >= max) break;
    const streams = new Map<string, ImageDesc>();
    try {
      const node = doc.getPage(p).node;
      makeExtractCtx(ctx, streams, new Map(), () => {}).resources(getKey(ctx, node, 'Resources'), 0);
    } catch { continue; }  // a malformed page's resources - keep scanning the rest
    for (const desc of streams.values()) {
      if (images.length >= max) break;
      if (seen.has(desc.stream)) continue;
      seen.add(desc.stream);
      const got = await imageBytes(desc, codec, () => {});
      if (got) images.push({ bytes: got.bytes, mime: got.mime, width: desc.width, height: desc.height, colorSpace: desc.colorSpace, page: p });
      else { skipped++; skippedFilters.add(desc.filter[desc.filter.length - 1] || 'raw'); }
    }
  }
  return { images, skipped, skippedFilters: [...skippedFilters] };
}

// ── attachments ───────────────────────────────────────────────────────────────

/** A file riding inside the PDF - the payload half of the structural scan. */
export interface EmbeddedAttachment {
  name: string;
  bytes: Uint8Array;
  /** Best-effort media type from /Subtype, else sniffed from the extension. */
  mime: string;
}

const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  gif: 'image/gif', svg: 'image/svg+xml', txt: 'text/plain', csv: 'text/csv',
  json: 'application/json', xml: 'application/xml', zip: 'application/zip',
};

/**
 * Pull out the files a document carries.
 *
 * `bridge/pdf-structure.ts` REPORTS these as a finding ("this PDF carries a
 * payload"); this hands over the actual bytes so a reader can look at what it
 * is. Same three places in the graph - the /EmbeddedFiles name tree, /AF
 * associated files, and /FileAttachment annotations - because a document that
 * hides something rarely puts it in the obvious one.
 */
function collectAttachments(doc: PDFDocument): EmbeddedAttachment[] {
  const ctx = doc.context;
  const out: EmbeddedAttachment[] = [];
  const seen = new Set<string>();

  const takeSpec = (spec: Ref, fallback = ''): void => {
    const d = dictOf(ctx, spec);
    if (!d) return;
    const name = strOfPdf(ctx, d.get(PDFName.of('UF'))) || strOfPdf(ctx, d.get(PDFName.of('F'))) || fallback;
    const ef = dictOf(ctx, d.get(PDFName.of('EF')));
    const ref = ef ? (ef.get(PDFName.of('UF')) ?? ef.get(PDFName.of('F'))) : undefined;
    if (!ref) return;                       // an external LINK, not a payload
    const tag = ref instanceof PDFRef ? ref.tag : '';
    if (tag && seen.has(tag)) return;
    if (tag) seen.add(tag);

    let stream: PDFObject | undefined;
    try { stream = ctx.lookup(ref); } catch { return; }
    if (!(stream instanceof PDFRawStream)) return;
    let bytes: Uint8Array;
    try { bytes = decodePDFRawStream(stream).decode(); } catch { return; }

    const declared = nameOf(ctx, stream.dict.get(PDFName.of('Subtype')))?.replace(/#2F/gi, '/') ?? '';
    const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
    out.push({
      name: name || '(unnamed attachment)',
      bytes,
      mime: declared.includes('/') ? declared : (EXT_MIME[ext] ?? 'application/octet-stream'),
    });
  };

  // 1. The /Names → /EmbeddedFiles tree (with /Kids interior nodes).
  const walk = (node: Ref, depth: number): void => {
    if (depth > 32) return;
    const d = dictOf(ctx, node);
    if (!d) return;
    const names = ctx.lookup(d.get(PDFName.of('Names')));
    if (names instanceof PDFArray) {
      const arr = names.asArray();
      for (let i = 0; i + 1 < arr.length; i += 2) takeSpec(arr[i + 1], strOfPdf(ctx, arr[i]) ?? '');
    }
    const kids = ctx.lookup(d.get(PDFName.of('Kids')));
    if (kids instanceof PDFArray) for (const k of kids.asArray()) walk(k, depth + 1);
  };
  walk(getKey(ctx, doc.catalog.get(PDFName.of('Names')), 'EmbeddedFiles'), 0);

  // 2. /AF associated files, on the catalog and on every page.
  const afRoots: Ref[] = [doc.catalog.get(PDFName.of('AF'))];
  try { for (const p of doc.getPages()) afRoots.push((p.node as unknown as PDFDict).get(PDFName.of('AF'))); } catch { /* malformed pages */ }
  for (const root of afRoots) {
    const arr = ctx.lookup(root as PDFObject | undefined);
    if (arr instanceof PDFArray) for (const spec of arr.asArray()) takeSpec(spec);
  }

  // 3. /FileAttachment annotations.
  try {
    for (const p of doc.getPages()) {
      const annots = ctx.lookup((p.node as unknown as PDFDict).get(PDFName.of('Annots')));
      if (!(annots instanceof PDFArray)) continue;
      for (const a of annots.asArray()) {
        if (nameOf(ctx, getKey(ctx, a, 'Subtype')) !== 'FileAttachment') continue;
        takeSpec(getKey(ctx, a, 'FS'));
      }
    }
  } catch { /* malformed annots */ }

  return out;
}

/** A PDF text string → its text. Named apart from the shading helpers' `nameOf`. */
function strOfPdf(ctx: PDFContext, o: Ref): string | null {
  const v = ctx.lookup(o as PDFObject | undefined);
  const s = v as unknown as { decodeText?: () => string };
  if (v && typeof s.decodeText === 'function') { try { return s.decodeText(); } catch { return null; } }
  return null;
}

/** An embedded font PROGRAM lifted out of a document, with its own caveats. */
export interface EmbeddedFont {
  /** /FontName, subset prefix and all - "ABCDEF+Inter-Regular". */
  name: string;
  /** The family with any "ABCDEF+" subset prefix removed. */
  family: string;
  /** File extension the bytes actually are. `cff`/`pfb` come only from PDFs (raw
   *  font programs); `woff`/`woff2` only from an SVG @font-face's embedded source. */
  ext: 'ttf' | 'otf' | 'cff' | 'pfb' | 'woff' | 'woff2';
  bytes: Uint8Array;
  /**
   * The document embeds only the glyphs it used. A subset font renders the
   * document it came from and little else - reusing it elsewhere silently drops
   * every character the original never printed, which is the single most
   * important warning to give someone before downloading the font.
   */
  subset: boolean;
  /** Whether the bytes are a font a system can actually install. */
  installable: boolean;
  /** The font's own OS/2 fsType statement, when it has one. */
  embedding: FontEmbeddingInfo;
  /** Share of the scanned text set in this family, 0 to 1 (plan 380 M6). */
  share?: number;
  /** True for standard OS, office and PDF symbol faces (plan 380 M6). */
  system?: boolean;
}

/** An opened document: page count + cached page→SVG / page→text converters. */
export interface PdfHandle {
  pageCount: number;
  /** Document title metadata when present and readable (plan 380 M7). */
  title?: string;
  /** True when the PDF carries an `/Encrypt` dictionary (plan 380 M6 D7). */
  isEncrypted?: boolean;
  pageToSvg(index: number, opts?: PdfPageSvgOpts): Promise<PdfPageSvg>;
  /**
   * Reconstruct a page's prose from the SAME interpreted nodes the SVG path
   * uses. No second parse and no OCR: for a born-digital PDF the glyphs and
   * their positions are already in the file, and `extractPageText` puts them
   * back into reading order. A page that is a scanned image comes back with
   * `scanned: true` and no text, which callers must surface as such.
   *
   * OPTIONAL, and callers must check for the method. A .pptx deck borrows this
   * interface to reuse the page picker (views/pptx-import.ts) but has no PDF
   * node graph behind it, so it simply does not offer the method - which is the
   * truthful answer, rather than a stub returning empty text that would read as
   * "this deck has no words".
   */
  pageToText?(index: number, warn?: (msg: string) => void): PageText;
  /**
   * Find text the page paints an opaque shape over - the failed-redaction check
   * (engine/src/pdf-redaction.ts). Runs on the same interpreted nodes as
   * everything else, so it is nearly free once a page has been read.
   *
   * `maxPages` bounds the walk for callers that must stay responsive on a large
   * document; the returned `scanned` count says how far it actually got, so a
   * caller can say "the first N pages" rather than implying the whole file was
   * checked. Optional for the same reason as `pageToText`.
   */
  findHiddenText?(opts?: { pages?: readonly number[]; maxPages?: number; minCoverage?: number }): { findings: HiddenTextFinding[]; scanned: number };
  /**
   * Every font PROGRAM the document embeds, deduped.
   *
   * Walks the object graph rather than the page resources: a font can be reached
   * through any page, any nested form XObject, any annotation appearance stream,
   * and enumerating indirect objects finds all of them without a recursive
   * resource crawl that could still miss one.
   */
  listFonts?(): EmbeddedFont[];
  /** One row per family, ordered by share of the scanned text, system faces last (plan 380 M6). */
  listFontFamilies?(opts?: Pick<PdfMarkScanOpts, 'pages' | 'maxPages'>): EmbeddedFont[];
  /** Every raster the document embeds, at its STORED resolution. */
  listImages?(opts?: { max?: number; pages?: readonly number[] }): Promise<EmbeddedImageScan>;
  /**
   * Vector artwork (logos, icons, marks) as standalone SVG, cropped to itself.
   *
   * Most logos in a PDF are vector, not raster - a group of paths - so this is
   * the asset most worth recovering, and the only one that stays useful at any
   * size. A PDF's marks each carry a `markKind` (plan 380); `pages`, `max` and
   * `after` choose the window and continue a listing.
   */
  listVectors?(opts?: PdfMarkScanOpts): Promise<ExtractedVector[]>;
  /**
   * The same listing with where it stopped: pass `more` back as `after` for the
   * next marks. Optional and feature-detected, as `listVectors` is.
   */
  listMarks?(opts?: PdfMarkScanOpts): Promise<PdfMarkListing>;
  /**
   * The colour table the document prints (plan 380): each swatch with the
   * standards' own name, its stated HEX, CMYK and spot, and the page. Read from the
   * page text and the chips beside it by `engine/src/color-table.ts`. `pages` or
   * `maxPages` choose the window, as for marks. Optional and feature-detected.
   */
  listSwatches?(opts?: Pick<PdfMarkScanOpts, 'pages' | 'maxPages'>): ColorSwatch[];
  /** Every file the document carries, with its bytes. */
  listAttachments?(): EmbeddedAttachment[];
  /**
   * The distinct colours the container paints with, as hex strings. Additive and
   * feature-detected: the PDF interpreter does not implement it (an SVG opener is
   * the first that does), so a caller must guard the call and treat its absence as
   * "no palette pass here", never as "this file has no colours".
   */
  listPalette?(): string[];
}

function cleanDocTitle(doc: PDFDocument): string | undefined {
  try {
    const raw = doc.getTitle();
    if (typeof raw !== 'string') return undefined;
    let cleaned = '';
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i);
      cleaned += c < 0x20 || c === 0x7f ? ' ' : raw[i]!;
    }
    const trimmed = cleaned.replace(/\s+/g, ' ').trim();
    return trimmed && trimmed.length <= 120 ? trimmed : undefined;
  } catch { return undefined; }
}

export function makeHandle(doc: PDFDocument, codec: PdfUnpackCodec): PdfHandle {
  const cache = new Map<string, PdfPageSvg>();
  const textCache = new Map<number, PageText>();
  const docTitle = cleanDocTitle(doc);
  return {
    pageCount: doc.getPageCount(),
    ...(docTitle ? { title: docTitle } : {}),
    isEncrypted: doc.isEncrypted,
    pageToText(index: number, warn: (msg: string) => void = () => {}): PageText {
      const hit = textCache.get(index);
      if (hit) return hit;
      const { nodes, width, height } = interpretPage(doc, index, warn);
      // A tagged document states its reading order; [] means untagged, and
      // extractPageText falls back to geometry on its own.
      let tagged: TaggedElement[] = [];
      try { tagged = readPdfStructOrder(doc, index); }
      catch (err) { warn(`struct-tree walk failed (${(err as Error)?.message})`); }
      const out = extractPageText(nodes, { width, height, tagged });
      textCache.set(index, out);
      return out;
    },
    listFonts(): EmbeddedFont[] {
      return collectEmbeddedFonts(doc);
    },
    listFontFamilies({ pages, maxPages }: Pick<PdfMarkScanOpts, 'pages' | 'maxPages'> = {}): EmbeddedFont[] {
      const charCounts = new Map<string, number>();
      for (const page of markPages(doc.getPageCount(), { pages, maxPages })) {
        try {
          addNodeFontChars(interpretPage(doc, page).nodes, charCounts);
        } catch { /* unreadable page contributes zero chars */ }
      }
      return groupFontsByFamily(collectEmbeddedFonts(doc), charCounts);
    },
    listImages({ max = 200, pages }: { max?: number; pages?: readonly number[] } = {}): Promise<EmbeddedImageScan> {
      return collectEmbeddedImages(doc, max, codec, pages);
    },
    // A deck repeats its logo on every page. Listed once: a repeat is the same
    // asset, and with PDF_MAX_VECTORS marks in a listing, twenty-eight copies of
    // one logo would crowd out the diagram on page 15. The key is the mark's own
    // geometry + shape count + palette; the SVG text differs per mark (ids).
    async listVectors(opts: PdfMarkScanOpts = {}): Promise<ExtractedVector[]> {
      return (await scanMarks(doc, this as PdfHandle, opts)).vectors;
    },
    listMarks(opts: PdfMarkScanOpts = {}): Promise<PdfMarkListing> {
      return scanMarks(doc, this as PdfHandle, opts);
    },
    listSwatches({ pages, maxPages }: Pick<PdfMarkScanOpts, 'pages' | 'maxPages'> = {}): ColorSwatch[] {
      const read: ColorTablePage[] = [];
      for (const page of markPages(doc.getPageCount(), { pages, maxPages })) {
        try {
          const { nodes, width, height } = interpretPage(doc, page);
          read.push(pdfColorTablePage(nodes, width, height, page + 1));
        } catch { /* one unreadable page gives no swatches; the rest are read */ }
      }
      return readColorTable(read);
    },
    listAttachments(): EmbeddedAttachment[] {
      return collectAttachments(doc);
    },
    findHiddenText({ pages, maxPages, minCoverage }: { pages?: readonly number[]; maxPages?: number; minCoverage?: number } = {}):
      { findings: HiddenTextFinding[]; scanned: number } {
      const target = markPages(doc.getPageCount(), { pages, maxPages });
      const findings: HiddenTextFinding[] = [];
      for (const i of target) {
        try {
          // Straight from the interpreter and NOT reordered - the check reads
          // "painted after" from array position, so a sorted list would be wrong.
          const { nodes } = interpretPage(doc, i);
          for (const f of engineFindHiddenText(nodes, { minCoverage })) findings.push({ ...f, page: i });
        } catch { /* one unreadable page must not cost the rest of the scan */ }
      }
      return { findings, scanned: target.length };
    },
    async pageToSvg(index: number, { warn = () => {}, resolveImage, outlineText, rasterFallback = true, cull, idPrefix, dedupePaths, draw }: PdfPageSvgOpts = {}): Promise<PdfPageSvg> {
      const ckey = `${index}|${cull ? `${cull.x},${cull.y},${cull.width},${cull.height},${cull.pad ?? ''}` : ''}|${idPrefix ?? ''}|${dedupePaths ? 'd' : ''}|${draw ? `only:${draw.join(',')}` : ''}`;
      const hit = cache.get(ckey);
      if (hit) return hit;
      const { nodes: pageNodes, width, height, imageStreams, tiles } = interpretPage(doc, index, warn);
      // Paint order is kept: `draw` is read as a set of positions, never as an order.
      const chosen = draw ? new Set(draw) : null;
      const allNodes = chosen ? pageNodes.filter((_, i) => chosen.has(i)) : pageNodes;
      const culled = cull ? cullPdfNodes(allNodes, cull) : null;
      const nodes = culled ? culled.nodes : allNodes;
      if (culled?.dropped) warn(`cull.dropped ${culled.dropped}/${culled.total} (unbounded kept: ${culled.unbounded})`);
      // A soft mask's own nodes are drawable too - a /Luminosity box-shadow mask IS a
      // blurred greyscale JPEG, and it needs inlining exactly like any page raster (a
      // 1-component DCTDecode stream, so `imageBytes` hands the JPEG straight through:
      // no decode, no canvas, no re-encode). The mask objects are SHARED between the
      // nodes they cover, so this over-enumerates and the `key in images` guard dedupes.
      const maskNodes = nodes.flatMap((n) => n._softMask?.nodes ?? []);
      // Inline every raster XObject the page actually uses, so the SVG is
      // self-contained (and survives storeUserUpload's DOMPurify pass, which
      // allows data:image/png|jpeg hrefs on <image>).
      const images: Record<string, string> = {};
      for (const n of [...nodes, ...maskNodes]) {
        const key = n._imageXObject;
        if (!key || key in images) continue;
        const desc = imageStreams.get(key);
        const got = desc ? await imageBytes(desc, codec, warn) : null;
        if (got) images[key] = `data:${got.mime};base64,${bytesToBase64(got.bytes)}`;
      }
      // Function-based shadings that survived to rung 3 get a raster tile, resolved
      // through the SAME `images` record (and the same data:-URI check) as an image
      // XObject - one sanctioned seam, not two. Lazy and deduped by key: three
      // instances of one hue wheel cost one tile. Every tile a node doesn't get
      // simply paints that node's flat back-stop instead.
      if (rasterFallback && tiles.size) {
        const want = new Map<string, number>();
        // Mask nodes included: a CSS `mask-image: linear-gradient()` arrives as a
        // gradient INSIDE the mask group, and its tileKey must resolve or the mask
        // renders as its flat back-stop.
        for (const n of [...nodes, ...maskNodes]) {
          const k = n._gradient?.tileKey;
          if (!k || !tiles.has(k)) continue;
          want.set(k, Math.max(want.get(k) ?? 0, n.w, n.h));
        }
        let budget = TILE_BYTE_BUDGET;
        for (const [key, dim] of want) {
          if (budget <= 0) { warn('shading.type1.averaged (page tile budget exhausted)'); break; }
          const uri = await rasterizeTile(codec, tiles.get(key)!, tileSize(dim));
          if (!uri) { warn('shading.type1.averaged (no canvas / tile render failed)'); continue; }
          budget -= uri.length;
          images[key] = uri;
        }
      }
      // Per-NODE substitution: the same XObject can draw at several geometries,
      // so re-sourcing keys the override by node, leaving other uses untouched.
      // Page nodes ONLY - deliberately not mask nodes: the docs pipeline swaps the
      // app's original screen pixels back in by geometry, and a soft mask's raster has
      // no on-screen counterpart to swap (it is a blur kernel, not a picture).
      if (resolveImage) {
        let i = 0;
        for (const n of nodes) {
          const key = n._imageXObject;
          if (!key) continue;
          const fallback = images[key] ?? null;
          const sub = resolveImage({ x: n.x, y: n.y, w: n.w, h: n.h }, fallback);
          if (sub && sub !== fallback) {
            const nk = `${key}~${i++}`;
            images[nk] = sub;
            n._imageXObject = nk;
          }
        }
      }
      // Outline text runs to real <path>s (self-contained, no font at render
      // time). Un-rotated runs only; a null result keeps the <text> fallback.
      if (outlineText) {
        for (const n of nodes) {
          if (n.kind !== 'text' || !n.text || (n.rot && Math.abs(n.rot) > 0.5)) continue;
          const lines = await outlineText({ text: n.text, fontFamily: n.fontFamily ?? '', fontWeight: n.fontWeight ?? 400, fontSize: n.fontSize ?? 12 });
          if (lines && lines.length) n._outlinePath = lines;
        }
      }
      const out: PdfPageSvg = {
        svg: pdfNodesToSvg(nodes, { width, height, images, ...(idPrefix ? { idPrefix } : {}), ...(dedupePaths ? { dedupePaths } : {}) }),
        width: Math.max(1, Math.round(width)),
        height: Math.max(1, Math.round(height)),
        elementCount: pageNodes.length,
        ...(culled ? { culled: { total: culled.total, dropped: culled.dropped, unbounded: culled.unbounded } } : {}),
      };
      cache.set(ckey, out);
      return out;
    },
  };
}

// Total data:-URI bytes one page may spend on shading tiles. A pathological PDF
// full of 2-D shadings must not be able to produce a 50 MB SVG; past the cap the
// remaining shadings paint their mean colour and the page says so.
export const TILE_BYTE_BUDGET = 1_000_000;

/** Tile edge for a shading painted at `dim` points: the next power of two, clamped.
 *  Small on purpose - this is a smooth colour field, not detail. */
export function tileSize(dim: number): number {
  const n = Math.max(1, Math.ceil(dim || 32));
  return Math.min(192, Math.max(32, 2 ** Math.ceil(Math.log2(n))));
}

/** A bounded terminal listing: the marks, the first omitted mark's page, and the pages that could not be read. */
export async function scanUnpackVectors(
  doc: PDFDocument, handle: PdfHandle, pages: readonly number[], max: number,
): Promise<{ vectors: ExtractedVector[]; moreMarksFrom: number | null; unreadPages: number[] }> {
  const { vectors, moreMarksFrom, unreadPages } = await scanMarks(doc, handle, { pages, max });
  return { vectors, moreMarksFrom, unreadPages };
}
