// SPDX-License-Identifier: MPL-2.0
// Design Import + asset upload - PDF / Adobe Illustrator (.ai) parser.
//
// The SHELL half of the PDF import path. An Illustrator .ai file saved with PDF
// compatibility (Illustrator's default) IS a PDF, so .ai and .pdf both land here.
// The shared pdf-unpack handle owns the byte work and resource collectors.
// This view supplies the browser codec and stores the interpreted artwork.
// Nothing leaves the device. The same interpreted nodes serve two ingest surfaces:
//
//   parsePdfFile          → Design boxes (image/vector placeholders resolved
//                           into individually-stored user assets)
//   ingestPdfAsSvgAssets  → whole pages as standalone SVG user assets (the upload
//                           paths: catalog drop area, asset-picker upload), via the
//                           engine's pdfNodesToSvg with images inlined as data: URIs
//
// A multi-page document asks which page(s) with the pickPdfPages dialog - single-
// select for a canvas import, multi-select (or all) for asset uploads - so the two
// surfaces stay behaviourally identical.
//
// Fidelity: rectangles/ellipses/text/groups come back as editable boxes; arbitrary
// paths come back as crisp vector (SVG) image boxes; raster image XObjects are decoded
// where the browser can (JPEG directly; Flate RGB/Gray via canvas). Clipped paint
// remains in SVG assets. Unsupported content is reported for source review.

import { closeButtonHtml } from '../lib/close-button.ts';
import type { PDFDocument, PDFRawStream } from 'pdf-lib';
import { finalizeBoxes, type DesignMapOptions } from '@lolly/engine';
import { bytesToBase64 } from '../lib/util/bytes.ts';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { renderTilePixels, type TileSource } from '../lib/pdf-shading.ts';
import { buildPattern, buildShading, getKey, type Ref, type ShadingCtx, type SoftMaskIdRegistry } from '../lib/pdf-objects.ts';
import { loadPdfDocument, type PdfImageCodec, type PdfImageDesc as ImageDesc, type PdfPixels, type PdfWalk, type PdfResourceDecoders } from '@lolly-tools/node-shell/pdf-read';
import { makeHandle, imageBytes as decodeImageBytes, TILE_BYTE_BUDGET, tileSize, type PdfHandle } from '@lolly-tools/node-shell/pdf-unpack';
import { interpretPage, makeExtractCtx, buildSoftMask } from '@lolly-tools/node-shell/pdf-unpack/resources';
export type { PdfHandle, PdfPageSvg, PdfPageSvgOpts, EmbeddedFont, EmbeddedImage, EmbeddedImageScan, EmbeddedAttachment, ExtractedVector, PdfMarkCursor, PdfMarkListing } from '@lolly-tools/node-shell/pdf-unpack';
import { storeUserUpload } from './picker.ts';
import { trapFocus } from '../lib/focus-trap.ts';
import type { FocusTrap } from '../lib/focus-trap.ts';
import { NAV_EVENTS } from '../utils.ts';
import { pdfFontMetrics } from '../lib/pdf-font-metrics.ts';
import { pdfDesignNodes, type PdfDesignNotice } from '../lib/pdf-design-nodes.ts';
import { setDesignImportReport, type DesignImportFinding } from '../lib/design-import-report.ts';
import { setRulesSourcePages } from '../lib/design-tool-source.ts';
import { openProgress } from '../components/open-progress.ts';
import { t } from '../i18n.ts';

// ── document loading + per-page interpretation (shared by both surfaces) ────────

async function loadDoc(file: File | Blob): Promise<PDFDocument> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    return await loadPdfDocument(bytes);
  } catch (err) {
    throw new Error('Couldn’t read this PDF/.ai - it may be encrypted or damaged. (' + msg(err) + ')');
  }
}

/**
 * Parse a PDF / .ai file into a Design boxes array.
 *
 * Page choice for a multi-page document: an explicit `page` (0-based) wins; else with
 * `interactive` set the shared pickPdfPages dialog asks (single-select; cancelling
 * throws an 'Import cancelled.' error); else the first page imports with a warn - 
 * the pre-existing headless behaviour, kept for non-UI callers.
 */
export async function parsePdfFile(
  file: File | Blob,
  { host, warn = () => {}, page, interactive, map }: {
    host: HostV1; warn?: (msg: string) => void; page?: number; interactive?: boolean; map?: DesignMapOptions;
  } = {} as { host: HostV1; warn?: (msg: string) => void },
) {
  const doc = await loadDoc(file);
  const pageCount = doc.getPageCount();
  if (!pageCount) throw new Error('This PDF has no pages.');

  let pageIndex = Math.min(Math.max(Math.floor(page ?? 0), 0), pageCount - 1);
  if (pageCount > 1 && page == null) {
    if (interactive) {
      const picked = await pickPdfPages(makeHandle(doc, UNPACK_CODEC), { mode: 'single', fileName: (file as File).name || '' });
      if (!picked?.length) throw new Error('Import cancelled.');
      pageIndex = picked[0]!;
    } else {
      warn(`Imported the first of ${pageCount} pages.`);
    }
  }

  const { boxes, width, height, findings } = await pageToBoxes(doc, pageIndex, host, warn, map, newImportCaches());
  setDesignImportReport(file, findings);
  return { boxes, width, height, background: '#ffffff' };
}

/**
 * What one import remembers across its pages: the stored ref for every vector
 * path (keyed by the SVG it became) and for every image XObject (keyed by the
 * pdf-lib stream object, which pdf-lib hands back by identity for one /XObject
 * ref). A deck puts the same logo and the same colour bar on every page; without
 * this a 28-page import decoded, soft-masked and stored the same picture 28 times.
 */
interface ImportCaches {
  vectors: Map<string, AssetRef>;
  images: Map<PDFRawStream, string>;
}
const newImportCaches = (): ImportCaches => ({ vectors: new Map(), images: new Map() });

/** One page of a document as an editable frame: its boxes in page coordinates. */
export interface PdfPageFrame {
  name: string;
  width: number;
  height: number;
  boxes: unknown[];
  /** This page's own ground where the source declares one (a slide's background). */
  background?: string;
}

/** Pages beyond this are skipped with a warning on a headless (no picker) import -
 *  the page picker's own ceiling, so both routes agree on what "all pages" means. */
export const MAX_PAGE_FRAMES = 60;

/**
 * SEVERAL pages of a PDF/.ai as editable frames - the artboards import. `pages`
 * names the 0-based indices to take; without it an interactive caller gets the
 * shared multi-page picker (every page pre-selected, cancelling throws
 * 'Import cancelled.') and a headless one takes every page up to
 * {@link MAX_PAGE_FRAMES}. Each page runs the SAME interpret → resolve → finalize
 * pass `parsePdfFile` runs on one, so an artboard is exactly what "replace the
 * board" would have imported for that page. A page that fails to interpret is
 * warned about and skipped rather than failing the whole document.
 */
export async function parsePdfPages(
  file: File | Blob,
  { host, warn = () => {}, pages, interactive, map }: {
    host: HostV1; warn?: (msg: string) => void; pages?: number[]; interactive?: boolean; map?: DesignMapOptions;
  },
): Promise<PdfPageFrame[]> {
  const doc = await loadDoc(file);
  const pageCount = doc.getPageCount();
  if (!pageCount) throw new Error('This PDF has no pages.');

  let picked: number[];
  if (Array.isArray(pages) && pages.length) {
    picked = pages.map((p) => Math.floor(p)).filter((p) => p >= 0 && p < pageCount);
  } else if (pageCount > 1 && interactive) {
    const chosen = await pickPdfPages(makeHandle(doc, UNPACK_CODEC), { mode: 'multi', fileName: (file as File).name || '', intent: 'artboards' });
    if (!chosen?.length) throw new Error('Import cancelled.');
    picked = chosen;
  } else {
    picked = Array.from({ length: Math.min(pageCount, MAX_PAGE_FRAMES) }, (_, i) => i);
    if (pageCount > MAX_PAGE_FRAMES) warn(`This document has ${pageCount} pages - only the first ${MAX_PAGE_FRAMES} were imported.`);
  }

  const frames: PdfPageFrame[] = [];
  const importedPages: number[] = [];
  const findings: DesignImportFinding[] = [];
  setDesignImportReport(file, findings);
  const caches = newImportCaches();
  const progress = interactive ? openProgress({ name: (file as File).name, progressLabel: t('Preparing the pages') }) : null;
  progress?.phase('pages');
  progress?.progress(0, picked.length);
  const left = (): void => progress?.left();
  const checkStopped = (): void => {
    if (progress?.stop()) throw new DOMException('Import cancelled.', 'AbortError');
  };
  if (progress) for (const event of NAV_EVENTS) window.addEventListener(event, left);
  try {
    for (const [index, p] of picked.entries()) {
      // Let the progress card paint and Cancel run between page conversions.
      if (progress) await new Promise<void>(resolve => setTimeout(resolve, 0));
      checkStopped();
      if (picked.length > 1) warn(`Reading page ${p + 1} of ${pageCount}…`);
      try {
        const { boxes, width, height, findings: pageFindings } = await pageToBoxes(doc, p, host, warn, map, caches);
        checkStopped();
        findings.push(...pageFindings);
        importedPages.push(p);
        frames.push({ name: `Page ${p + 1}`, width, height, boxes });
      } catch (err) {
        checkStopped();
        warn(`Skipped page ${p + 1} (${msg(err)}).`);
        findings.push({page:p,kind:'review',message:`This page could not be imported: ${msg(err)}`});
      }
      progress?.progress(index + 1, picked.length);
    }
  } finally {
    if (progress) for (const event of NAV_EVENTS) window.removeEventListener(event, left);
    progress?.close();
  }
  if (!frames.length) throw new Error('Couldn’t find any importable artwork in that document.');
  setRulesSourcePages(file, importedPages);
  return frames;
}

/**
 * One page → Design boxes: interpret the content stream, resolve every placeholder
 * (vector paths and image XObjects) to a stored asset, then finalize. Shared by the
 * single-page and the per-page (artboards) imports so the two cannot drift.
 */
async function pageToBoxes(
  doc: PDFDocument, pageIndex: number, host: HostV1, warn: (msg: string) => void, map: DesignMapOptions | undefined, caches: ImportCaches,
): Promise<{ boxes: unknown[]; width: number; height: number; findings: DesignImportFinding[] }> {
  // Diagnostics are collected, not forwarded: one line per approximated paint would
  // be dozens of toasts. Summarised below, and only for the genuinely lossy rungs -
  // a tiling pattern that collapsed to its inner paint lost nothing.
  const diagnostics: string[] = [];
  const { nodes, width, height, imageStreams, tiles } = interpretPage(doc, pageIndex, (m) => diagnostics.push(m));
  if (!nodes.length) throw new Error('Couldn’t find any importable artwork on that page.');
  const lossy = diagnostics.filter((m) => !/^(pattern\.tiling\.collapsed|shading\.type1\.(flat|axialised))\b/.test(m)).length;
  if (lossy) warn(`Approximated ${lossy} fill${lossy === 1 ? '' : 's'} that couldn’t be reproduced exactly.`);

  const images = new Map<string, string>();
  const notices: PdfDesignNotice[] = [];
  let tileBudget = TILE_BYTE_BUDGET;
  const drawable = await pdfDesignNodes(nodes, {
    width, height, notice: notice => notices.push(notice),
    image: async key => {
      if (images.has(key)) return images.get(key);
      const desc = imageStreams.get(key);
      let uri = desc ? caches.images.get(desc.stream) : undefined;
      if (!uri && desc) {
        const decoded = await imageBytes(desc, message => {warn(message);notices.push({kind:'review',message});});
        if (decoded) {uri = `data:${decoded.mime};base64,${bytesToBase64(decoded.bytes)}`;caches.images.set(desc.stream, uri);}
      }
      if (!uri && tiles.has(key)) {
        if (tileBudget <= 0) throw new Error('This page has too many complex fills. Simplify it in the source editor before importing.');
        uri = rasterizeTile(tiles.get(key)!, tileSize(Math.max(width, height))) || undefined;
        tileBudget -= uri?.length || 0;
      }
      if (uri) images.set(key, uri);
      return uri;
    },
    store: async svg => {
      const cached = caches.vectors.get(svg); if (cached) return cached;
      const ref = await storeUserUpload(host as Parameters<typeof storeUserUpload>[0], new File([svg], 'pdf-artwork.svg', {type:'image/svg+xml'}), {batch:true});
      caches.vectors.set(svg, ref); return ref;
    },
  });
  const boxes = finalizeBoxes(drawable, {prefix:'p', ...map});
  for (const [i, box] of boxes.entries()) {
    const node = drawable[i]!;
    Object.assign(box, {name:node.name, x:node.x, y:node.y, w:node.w, h:node.h});
    if (node.kind === 'text') box.fontSize = Number(node.fontSize);
  }
  const fixed = notices.filter(n => n.kind === 'fixed').length;
  if (fixed) warn(`${fixed} clipped or styled objects were kept as images to preserve their appearance.`);
  for (const notice of notices.filter(n => n.kind === 'review')) warn(`${notice.object || 'Page'}: ${notice.message}`);
  const findings: DesignImportFinding[] = notices.map(n => ({...n,page:pageIndex}));
  if (lossy) findings.push({page:pageIndex,kind:'review',message:'Some colours or effects were approximated. Compare this page with the original before sharing.'});
  if (!boxes.length) throw new Error('Couldn’t find any importable artwork on that page.');
  return {boxes, width:Math.max(1, Math.round(width)), height:Math.max(1, Math.round(height)), findings};
}

function msg(err: unknown): string { return String((err && (err as Error).message) || err); }

// ── resource extraction ─────────────────────────────────────────────────────

// ── image resolution ──────────────────────────────────────────────────────────

/** Decode displayable bytes into pixels via the browser's own decoders. */
async function decodeToImageData(bytes: Uint8Array, mime: string): Promise<ImageData | null> {
  try {
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const g = c.getContext('2d')!;
    g.drawImage(bmp, 0, 0);
    return g.getImageData(0, 0, bmp.width, bmp.height);
  } catch {
    return null;
  }
}

/** RGBA pixels to a PNG through a canvas. */
async function canvasPng(pixels: PdfPixels): Promise<Uint8Array | null> {
  const canvas = document.createElement('canvas');
  canvas.width = pixels.width; canvas.height = pixels.height;
  const img = pixels instanceof ImageData ? pixels : new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height);
  canvas.getContext('2d')!.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

/** The browser's codec for node-shell's image decode: canvas in, canvas out. */
const CANVAS_CODEC: PdfImageCodec = { encodePng: canvasPng, decode: decodeToImageData };

const UNPACK_CODEC = { ...CANVAS_CODEC, rasterizeTile };

function imageBytes(desc: ImageDesc, warn: (msg: string) => void): Promise<{ bytes: Uint8Array; mime: string; ext: string } | null> {
  return decodeImageBytes(desc, CANVAS_CODEC, warn);
}

/**
 * This view's pixel work and resource decoders for another reader of the same page
 * walk: the Rebrand ingest reads a PDF deck with them (`sourceDeckFromPdf`), so its
 * pictures, soft masks, shadings and patterns come out as they do here. A function
 * based shading keeps its flat colour there, since no tile is rasterised for it.
 */
export function rebrandPdfReaders(): { codec: PdfImageCodec; decoders: PdfResourceDecoders } {
  const maskIds: SoftMaskIdRegistry = { groups: new Map(), ids: new Map() };
  const tiles = new Map<string, TileSource>();
  const shadingCtx = (walk: PdfWalk): ShadingCtx => ({ ctx: walk.ctx, tiles, warn: walk.warn, resources: (d: Ref, depth: number) => walk.resources(d, depth) });
  return {
    codec: CANVAS_CODEC,
    decoders: {
      softMask: (walk, sm, depth) => buildSoftMask(walk, maskIds, sm, depth),
      shading: (walk, ref) => buildShading(shadingCtx(walk), ref),
      pattern: (walk, ref, depth) => buildPattern(shadingCtx(walk), ref, depth),
      fontMetrics: pdfFontMetrics,
    },
  };
}

/** Rasterise one function-based shading to a PNG data: URI. Returns null where
 *  there is no canvas at all (node/jsdom) - the node's flat back-stop paints. */
function rasterizeTile(src: TileSource, size: number): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const g = canvas.getContext('2d');
    if (!g) return null;
    const img = g.createImageData(size, size);
    img.data.set(renderTilePixels(src, size));
    g.putImageData(img, 0, 0);
    // toDataURL is synchronous on an HTMLCanvasElement - no convertToBlob dance.
    const uri = canvas.toDataURL('image/png');
    return /^data:image\//i.test(uri) ? uri : null;
  } catch { return null; }
}

/** Open a PDF/.ai for page-level conversion (shared by uploads and the page picker). */
export async function openPdfFile(file: File | Blob): Promise<PdfHandle> {
  return makeHandle(await loadDoc(file), UNPACK_CODEC);
}

// ── raster inspection (the /verify Lolly-Imprint scan) ─────────────────────────

/** The result of decoding a PDF's embedded raster image XObjects for pixel-domain
 *  inspection. `skipped`/`skippedFilters` count the image XObjects present that
 *  this path can't yet turn into pixels - TIFF-predictor Flate (Predictor 2) and
 *  JPXDecode / CCITTFax / JBIG2 - so a caller can report the coverage gap honestly
 *  instead of reading "no hit" as "nothing there". A FlateDecode PNG-
 *  predictor rasters (/Predictor 15) ARE decoded now (via unfilterPng), so Lolly's
 *  own PDF PNG embeds are readable by the Lolly-Imprint scan. */
export interface PdfImageScan {
  /** Image XObjects decoded to browser-readable bytes, native stored resolution. */
  images: Array<{ bytes: Uint8Array; mime: string }>;
  /** How many image XObjects were found but NOT decodable to pixels by this path. */
  skipped: number;
  /** Distinct undecodable filter names seen (for the coverage log). */
  skippedFilters: string[];
}

/**
 * Enumerate + decode a PDF/.ai's raster image XObjects to browser-decodable bytes,
 * for pixel-domain inspection (the Lolly-Imprint check on /verify). Reuses the
 * exact decode `imageBytes` uses: DCTDecode (JPEG) pass-through and Flate
 * RGB/Gray (no predictor OR a PNG predictor, unfiltered via unfilterPng), at
 * each image's NATIVE stored resolution (NO resize, so the watermark's 8×8 grid
 * stays intact). Walks page and nested-form resources, dedupes image streams
 * shared across pages (a logo reused on every slide decodes once), caps the
 * count, and reports what it couldn't decode. Read-only: never touches
 * storeUserUpload. Never throws for a per-image fault: a bad XObject is
 * counted as skipped and the walk continues.
 */
export async function extractPdfImageBytes(
  file: File | Blob,
  { max = 32 }: { max?: number } = {},
): Promise<PdfImageScan> {
  const doc = await loadDoc(file);
  const ctx = doc.context;
  const images: Array<{ bytes: Uint8Array; mime: string }> = [];
  const skippedFilters = new Set<string>();
  let skipped = 0;
  const seen = new Set<PDFRawStream>();
  const pageCount = doc.getPageCount();
  for (let p = 0; p < pageCount && images.length < max; p++) {
    const imageStreams = new Map<string, ImageDesc>();
    try {
      const node = doc.getPage(p).node;
      makeExtractCtx(ctx, imageStreams, new Map(), () => {}).resources(getKey(ctx, node, 'Resources'), 0);
    } catch { continue; } // a malformed page's resources - skip it, keep scanning
    for (const desc of imageStreams.values()) {
      if (images.length >= max) break;
      if (seen.has(desc.stream)) continue;
      seen.add(desc.stream);
      const got = await imageBytes(desc, () => {});
      if (got) images.push({ bytes: got.bytes, mime: got.mime });
      else { skipped++; skippedFilters.add(desc.filter[desc.filter.length - 1] || 'raw'); }
    }
  }
  return { images, skipped, skippedFilters: [...skippedFilters] };
}

function xmlEsc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));
}

// Previews (and selection) are capped so a 500-page manual can't queue hundreds of
// full-page conversions from one drop; the footer note says what was cut.
const MAX_PICK_PAGES = 60;

/**
 * The shared "which page(s)?" dialog for a multi-page PDF/.ai. Thumbnails are the
 * pages' actual SVG conversions, generated in the background (and cached on the
 * handle, so a later ingest of the picked pages costs nothing extra).
 *
 * mode 'single' (canvas import, picker upload): clicking a page resolves [index].
 * mode 'multi'  (catalog upload): pages toggle, everything starts selected - "all of
 * them" is the one-click default - and the Add button resolves the selection.
 * Cancel / Escape / backdrop resolve null.
 */
export type PickPagesIntent = 'library' | 'artboards' | 'scenes';

/** What the dialog says the pages will become, per intent - the sub line and the
 *  Add button. The library ingest is the default and reads exactly as it always did. */
const PICK_COPY: Record<PickPagesIntent, { sub: string; add: (n: number) => string }> = {
  library: {
    sub: 'Each selected page is added to your library as an SVG.',
    add: (n) => (n === 1 ? 'Add 1 page' : `Add ${n} pages`),
  },
  artboards: {
    sub: 'Each selected page becomes its own artboard, with its parts editable.',
    add: (n) => (n === 1 ? 'Import 1 page as an artboard' : `Import ${n} pages as artboards`),
  },
  scenes: {
    sub: 'Each selected page becomes a timed scene on the timeline.',
    add: (n) => (n === 1 ? 'Add 1 scene' : `Add ${n} scenes`),
  },
};

export function pickPdfPages(
  handle: PdfHandle,
  { mode, fileName = '', intent = 'library' }: { mode: 'single' | 'multi'; fileName?: string; intent?: PickPagesIntent },
): Promise<number[] | null> {
  return new Promise((resolve) => {
    const total = handle.pageCount;
    const shown = Math.min(total, MAX_PICK_PAGES);
    const usable = new Set<number>(Array.from({ length: shown }, (_, i) => i));
    const selected = new Set<number>(mode === 'multi' ? usable : []);
    const copy = PICK_COPY[intent] ?? PICK_COPY.library;

    let trap: FocusTrap | undefined;
    const overlay = document.createElement('div');
    overlay.className = 'pdfpick-overlay';
    overlay.innerHTML = `
      <div class="pdfpick-backdrop" aria-hidden="true"></div>
      <div class="pdfpick-panel" role="dialog" aria-modal="true" aria-label="${mode === 'single' ? 'Choose a page' : 'Choose pages'}">
        <header class="pdfpick-head">
          <span class="pdfpick-title">${mode === 'single' ? 'Choose a page' : 'Choose pages'}${fileName ? ` - ${xmlEsc(fileName)}` : ''}</span>
          ${closeButtonHtml({ className: 'pdfpick-close' })}
        </header>
        <p class="pdfpick-sub">${mode === 'single' ? 'Pick the page to import.' : copy.sub}</p>
        <div class="pdfpick-grid">
          ${Array.from({ length: shown }, (_, i) => `
            <button type="button" class="pdfpick-page${mode === 'multi' ? ' is-on' : ''}" data-page="${i}" aria-pressed="${mode === 'multi'}">
              <span class="pdfpick-thumb" aria-hidden="true"></span>
              <span class="pdfpick-cap">Page ${i + 1}</span>
            </button>`).join('')}
        </div>
        <footer class="pdfpick-actions">
          <span class="pdfpick-note">${total > shown ? `Showing the first ${shown} of ${total} pages.` : ''}</span>
          ${mode === 'multi' ? '<button type="button" class="pdfpick-btn pdfpick-all"></button>' : ''}
          <button type="button" class="pdfpick-btn pdfpick-cancel">Cancel</button>
          ${mode === 'multi' ? '<button type="button" class="pdfpick-btn pdfpick-btn--primary pdfpick-add"></button>' : ''}
        </footer>
      </div>`;
    document.body.appendChild(overlay);

    const opener = document.activeElement;
    const done = (val: number[] | null): void => {
      trap?.release();
      document.removeEventListener('keydown', onKey);
      NAV_EVENTS.forEach(ev => window.removeEventListener(ev, onNav));
      overlay.remove();
      if (opener instanceof HTMLElement) opener.focus();
      resolve(val);
    };
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    document.addEventListener('keydown', onKey);
    // A route change cancels the dialog exactly like Escape/backdrop (resolve null) - 
    // the body-mounted overlay must not outlive the view that spawned it, and the
    // trap's inert background must be released (NAV_EVENTS contract, utils.ts).
    const onNav = (): void => done(null);
    NAV_EVENTS.forEach(ev => window.addEventListener(ev, onNav));
    overlay.querySelector('.pdfpick-backdrop')?.addEventListener('click', () => done(null));
    overlay.querySelector('.pdfpick-close')?.addEventListener('click', () => done(null));
    overlay.querySelector('.pdfpick-cancel')?.addEventListener('click', () => done(null));

    const addBtn = overlay.querySelector<HTMLButtonElement>('.pdfpick-add');
    const allBtn = overlay.querySelector<HTMLButtonElement>('.pdfpick-all');
    const sync = (): void => {
      if (addBtn) {
        addBtn.disabled = selected.size === 0;
        addBtn.textContent = copy.add(selected.size);
      }
      if (allBtn) allBtn.textContent = (usable.size > 0 && selected.size === usable.size) ? 'Select none' : 'Select all';
    };
    const paint = (btn: HTMLButtonElement): void => {
      const i = Number(btn.dataset.page);
      btn.classList.toggle('is-on', selected.has(i));
      btn.setAttribute('aria-pressed', String(selected.has(i)));
    };

    overlay.querySelector('.pdfpick-grid')?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.pdfpick-page');
      if (!btn || btn.disabled) return;
      const i = Number(btn.dataset.page);
      if (mode === 'single') { done([i]); return; }
      if (selected.has(i)) selected.delete(i); else selected.add(i);
      paint(btn); sync();
    });
    allBtn?.addEventListener('click', () => {
      const all = selected.size < usable.size;
      selected.clear();
      if (all) for (const i of usable) selected.add(i);
      overlay.querySelectorAll<HTMLButtonElement>('.pdfpick-page').forEach(paint);
      sync();
    });
    addBtn?.addEventListener('click', () => done([...selected].sort((a, b) => a - b)));
    trap = trapFocus(overlay, {
      initialFocus: overlay.querySelector<HTMLElement>(mode === 'multi' ? '.pdfpick-add' : '.pdfpick-page'),
    });
    sync();

    // Thumbnails: convert sequentially in the background; the conversions are cached on
    // the handle so confirming costs nothing extra. A page that fails (or holds no
    // artwork) is disabled and dropped from the selection - it can't become an empty asset.
    void (async () => {
      for (let i = 0; i < shown; i++) {
        if (!overlay.isConnected) return;
        const btn = overlay.querySelector<HTMLButtonElement>(`.pdfpick-page[data-page="${i}"]`);
        const thumb = btn?.querySelector<HTMLElement>('.pdfpick-thumb');
        try {
          const pageSvg = await handle.pageToSvg(i);
          if (!overlay.isConnected) return;
          if (!pageSvg.elementCount) throw new Error('empty page');
          if (thumb) {
            const img = document.createElement('img');
            img.alt = '';
            img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(pageSvg.svg);
            thumb.replaceChildren(img);
          }
        } catch {
          usable.delete(i); selected.delete(i);
          if (btn) { btn.disabled = true; paint(btn); }
          if (thumb) thumb.textContent = 'No artwork';
          sync();
        }
      }
    })();
  });
}

/**
 * Upload-path entry: convert a PDF/.ai into stored SVG user assets.
 *
 * One page → converted directly. Multi-page → the pickPdfPages dialog asks which
 * (mode 'multi' offers all-of-them; 'single' picks one, for the asset-picker where a
 * single slot is being filled). Returns the stored refs - empty when cancelled or
 * nothing converted. Per-page failures warn and continue.
 */
export async function ingestPdfAsSvgAssets(
  host: HostV1,
  file: File | Blob,
  { mode = 'multi', warn = () => {}, intent = 'library' }: { mode?: 'single' | 'multi'; warn?: (msg: string) => void; intent?: PickPagesIntent } = {},
): Promise<AssetRef[]> {
  const name = (file as File).name || 'document.pdf';
  const handle = await openPdfFile(file);
  if (!handle.pageCount) throw new Error('This PDF has no pages.');

  let pages: number[];
  if (handle.pageCount === 1) {
    pages = [0];
  } else {
    const picked = await pickPdfPages(handle, { mode, fileName: name, intent });
    if (!picked?.length) return [];
    pages = picked;
  }

  const base = name.replace(/\.(pdf|ai)$/i, '').trim() || 'page';
  const refs: AssetRef[] = [];
  for (const p of pages) {
    try {
      const pageSvg = await handle.pageToSvg(p, { warn });
      if (!pageSvg.elementCount) { warn(`Page ${p + 1} has no importable artwork - skipped.`); continue; }
      const svgName = handle.pageCount === 1 ? `${base}.svg` : `${base} - page ${p + 1}.svg`;
      const svgFile = new File([pageSvg.svg], svgName, { type: 'image/svg+xml' });
      refs.push(await storeUserUpload(host as Parameters<typeof storeUserUpload>[0], svgFile));
    } catch (err) {
      warn(`Couldn’t convert page ${p + 1} (${msg(err)}).`);
    }
  }
  if (!refs.length && handle.pageCount === 1) throw new Error('Couldn’t find any importable artwork in this PDF.');
  return refs;
}
