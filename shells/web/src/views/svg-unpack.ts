// SPDX-License-Identifier: MPL-2.0
/**
 * SVG reader for Unpack (#/unpack).
 *
 * An SVG is a design container too - often the richest one, since everything in it
 * is already text: the colours it paints with, the words it sets, the rasters it
 * embeds as data: URIs, the @font-face files it carries, and its reusable symbols.
 * This module pulls each of those out as the same `PdfHandle` shape the PDF reader
 * returns, so the view runs the identical passes over either.
 *
 * Two rules run through it:
 *
 *  - NAMES, NEVER BYTES for anything linked. A `<image href="photo.png">` or an
 *    `@font-face` that names a family with no embedded source is COUNTED and named,
 *    never fetched - Unpack takes a file apart, it does not go and get the pieces
 *    that live elsewhere. Absence of bytes is also not a licence: a names-only font
 *    row states nothing about reuse.
 *
 *  - Every helper is PURE and takes a `Document` or an SVG string, so the node tests
 *    parse with jsdom and never need a browser. Only `openSvgFile` reaches for the
 *    DOM (DOMParser), and only to build the handle.
 *
 * Sanitisation trap (see the ingest path): DOMPurify strips `fr` off
 * `<radialGradient>` and removes `<use>` entirely, so extracted geometry is never
 * factored behind `<use>`; download bytes go out un-DOMPurify'd, and anything bound
 * for the catalogue is re-sanitised by storeUserUpload on the way in.
 */

import type { PageText } from '@lolly/engine';
import type { UnpackHandle } from './unpack-open.ts';
import type { PdfPageSvg, EmbeddedImageScan, EmbeddedFont, ExtractedVector } from './pdf-import.ts';
import { svgPalette, svgImages, svgTextContent, svgFonts, svgFontFamilies, svgFontShares, svgVectors } from '@lolly-tools/node-shell/svg-unpack';
export { parseDataUri, rasterSize, svgPalette, svgImages, svgTextContent, svgFonts, svgFontFamilies, svgFontShares, svgVectors } from '@lolly-tools/node-shell/svg-unpack';

function numAttr(el: Element, name: string): number {
  const v = parseFloat(el.getAttribute(name) || '');
  return Number.isFinite(v) ? v : 0;
}
const DRAWABLE = 'path,rect,circle,ellipse,polygon,polyline,line,text';

// ── page render (browser only) ────────────────────────────────────────────────────

/** Root width/height for the preview: viewBox first (the true user space), else the
 *  width/height attributes, else a sane default. */
function rootSize(svg: Element): { w: number; h: number } {
  const vb = svg.getAttribute('viewBox');
  if (vb) { const p = vb.split(/[\s,]+/).map(Number); if (p[2] && p[3]) return { w: p[2], h: p[3] }; }
  const w = numAttr(svg, 'width'), h = numAttr(svg, 'height');
  return { w: w || 1080, h: h || 1080 };
}

/**
 * Light in-place sanitisation for the preview `<img>`: drop `<script>`/`<foreignObject>`,
 * strip on* handlers and any external href/src (data: and #fragment survive), but KEEP
 * `<style>` so class-driven fills still paint. The result is bound for an `<img>`,
 * which runs no scripts and loads no subresources; this is defence in depth on top of
 * that. The download and catalogue paths re-sanitise separately.
 */
function scrubForPreview(svg: SVGSVGElement): void {
  svg.querySelectorAll('script, foreignObject').forEach((n) => n.remove());
  const scrub = (el: Element): void => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) { el.removeAttribute(attr.name); continue; }
      if (name === 'href' || name === 'xlink:href' || name === 'src') {
        const v = String(attr.value || '').trim();
        if (!/^data:/i.test(v) && !v.startsWith('#')) el.removeAttribute(attr.name);
      }
    }
  };
  scrub(svg);
  svg.querySelectorAll('*').forEach(scrub);
  // Neutralise @import in <style>, the one external door an <img> would still honour.
  svg.querySelectorAll('style').forEach((s) => {
    if (s.textContent && /@import/i.test(s.textContent)) s.textContent = s.textContent.replace(/@import[^;]+;/gi, '');
  });
}

// ── the opener ────────────────────────────────────────────────────────────────────

/**
 * Open an SVG file as an Unpack handle. Parses once with DOMParser; the pure helpers
 * above do the actual extraction over that Document (or the raw text for the palette),
 * so the same passes run in the node tests against jsdom.
 */
export async function openSvgFile(file: File | Blob): Promise<UnpackHandle> {
  const svgText = await file.text();
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const root = doc.querySelector('svg');
  if (!root || doc.querySelector('parsererror')) {
    throw new Error('This file is not readable as SVG.');
  }

  const rawTitle = root.querySelector(':scope > title')?.textContent?.replace(/\s+/g, ' ').trim();
  const title = rawTitle && rawTitle.length <= 120 ? rawTitle : undefined;
  let pageCache: PdfPageSvg | null = null;

  return {
    pageCount: 1,
    ...(title ? { title } : {}),
    async pageToSvg(index: number): Promise<PdfPageSvg> {
      if (index !== 0) throw new Error(`No page ${index + 1} in an SVG.`);
      if (pageCache) return pageCache;
      const clone = root.cloneNode(true) as SVGSVGElement;
      scrubForPreview(clone);
      const { w, h } = rootSize(root);
      pageCache = {
        svg: new XMLSerializer().serializeToString(clone),
        width: w,
        height: h,
        elementCount: clone.querySelectorAll(DRAWABLE).length,
      };
      return pageCache;
    },
    pageToText(index: number): PageText {
      if (index !== 0) return { blocks: [], text: '', markdown: '', columns: 1, scanned: false, rotated: 0, order: 'geometric' };
      return svgTextContent(doc);
    },
    listPalette(): string[] {
      return svgPalette(svgText);
    },
    listImages(): Promise<EmbeddedImageScan> {
      return Promise.resolve(svgImages(doc));
    },
    listFonts(): EmbeddedFont[] {
      return svgFonts(doc);
    },
    listFontFamilies(): EmbeddedFont[] {
      return svgFontFamilies(doc);
    },
    listVectors(): Promise<ExtractedVector[]> {
      return Promise.resolve(svgVectors(doc));
    },
  };
}
