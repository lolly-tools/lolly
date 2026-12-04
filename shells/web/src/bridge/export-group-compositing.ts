// SPDX-License-Identifier: MPL-2.0
import { PDF_BLEND_MODES } from './export-pdf-doc.ts';
import { attachPdfTextReport, pdfTextReport } from './export-text-report.ts';
import type { ExportOpts } from './export-shared.ts';

/** Configure text report, hidden-text mode, metadata and PDF tagging on a new PdfDoc. */
export function initPdfDocFeatures(
  pdf: { setHiddenText(on: boolean): unknown; enableTagging(opts: { lang?: string; title?: string }): unknown },
  opts: ExportOpts,
  applyMeta: (doc: unknown, meta: ExportOpts['meta']) => void,
): void {
  attachPdfTextReport(pdf, opts._textReport);
  if (opts.hiddenText === false) pdf.setHiddenText(false);
  applyMeta(pdf, opts.meta);
  const lang = (typeof document !== 'undefined' && document.documentElement?.lang?.trim()) || 'en';
  const title = opts.meta?.tool?.trim() || 'Lolly export';
  pdf.enableTagging({ lang, title });
  opts._textReport?.setTagged?.(true);
}

/** Emit invisible searchable text behind an outlined or pictured PDF run and update the text report. */
export function recordPdfHiddenText(
  pdf: { hiddenText?: (text: string, x: number, y: number, w: number, size: number) => unknown },
  text: string, x: number, y: number, w: number, size: number,
): void {
  pdf.hiddenText?.(text, x, y, w, size);
  if (text.trim()) pdfTextReport(pdf)?.setHiddenText?.(true);
}

/** Minimal PDF drawing surface needed for group compositing and leaf opacity. */
export interface PdfCompositingSurface {
  saveGraphicsState(): unknown;
  restoreGraphicsState(): unknown;
  GState?: new (opts: { opacity?: number; 'stroke-opacity'?: number }) => unknown;
  setGState?: (gs: unknown) => unknown;
  beginGroup?: () => unknown;
  endGroup?: (bbox: number[]) => string;
  paintGroup?: (key: string, alpha?: number, mask?: string, blend?: string | null) => unknown;
}

/** Paint an element with clip, leaf opacity, or an isolated PDF transparency group (plan 383 M7). */
export async function paintPdfElementWithCompositing<TClip>(
  pdf: PdfCompositingSurface, style: CSSStyleDeclaration, clipShape: TClip | null,
  x: number, y: number, w: number, h: number, scaleX: number, scaleY: number,
  regionW: number, regionH: number, elOpacity: number, isLeaf: boolean,
  applyClip: (doc: PdfCompositingSurface, shape: TClip, cx: number, cy: number, sx: number, sy: number) => void,
  paint: (clipped: boolean) => Promise<void>,
): Promise<void> {
  const cssBlend = (style.mixBlendMode || 'normal').toLowerCase();
  const pdfBlend = cssBlend !== 'normal' ? (PDF_BLEND_MODES[cssBlend] ?? null) : null;
  const useGroup = (elOpacity < 1 || pdfBlend !== null)
    && (!isLeaf || pdfBlend !== null)
    && typeof pdf.beginGroup === 'function'
    && typeof pdf.endGroup === 'function'
    && typeof pdf.paintGroup === 'function';
  const alpha = (!useGroup && elOpacity < 1 && isLeaf && typeof pdf.GState === 'function' && typeof pdf.setGState === 'function') ? elOpacity : 1;
  if (!clipShape && alpha === 1 && !useGroup) { await paint(false); return; }
  pdf.saveGraphicsState();
  try {
    if (clipShape) applyClip(pdf, clipShape, x, y, scaleX, scaleY);
    if (useGroup && pdf.beginGroup && pdf.endGroup && pdf.paintGroup) {
      pdf.beginGroup();
      try { await paint(Boolean(clipShape)); }
      finally {
        const bbox = [Math.min(0, x - w) - 100, Math.min(0, y - h) - 100, Math.max(regionW, x + w * 2) + 100, Math.max(regionH, y + h * 2) + 100];
        pdf.paintGroup(pdf.endGroup(bbox), elOpacity, undefined, pdfBlend);
      }
    } else {
      if (alpha < 1 && pdf.GState && pdf.setGState) pdf.setGState(new pdf.GState({ opacity: alpha, 'stroke-opacity': alpha }));
      await paint(Boolean(clipShape));
    }
  } finally { pdf.restoreGraphicsState(); }
}

/** Wrap a tagged PDF block or figure draw with beginMarkedContent / endMarkedContent. */
export async function withPdfMarkedContent(
  pdf: { beginMarkedContent?: (tag: 'P' | 'Figure', opts?: { alt?: string }) => unknown; endMarkedContent?: () => unknown },
  tag: 'P' | 'Figure' | null,
  draw: () => Promise<void> | void,
  alt?: string,
): Promise<void> {
  if (!tag) { await draw(); return; }
  pdf.beginMarkedContent?.(tag, alt ? { alt } : undefined);
  try { await draw(); }
  finally { pdf.endMarkedContent?.(); }
}

/** Whether an element holds inline text content that should be tagged as a PDF paragraph. */
export function hasInlinePdfText(el: Element): boolean {
  return Array.from(el.childNodes).some(n => (n.nodeType === 3 && Boolean(n.textContent?.trim()))
    || (n.nodeType === 1 && ['inline', 'inline-block', 'inline-flex'].includes(window.getComputedStyle(n as Element).display)));
}

/**
 * Whether the page contains a visible Design group whose blend mode PDF cannot
 * represent in a vector transparency group (e.g. plus-lighter / plus-darker),
 * or whether the PDF writer lacks group compositing. Translucent groups and
 * standard PDF blend modes stay vector through beginGroup/endGroup (plan 383 M7).
 */
export function hasVisibleDesignGroupComposite(root: Element, hasVectorGroups = true): boolean {
  const groups = [...root.querySelectorAll('[data-design-group]')];
  if (root.matches('[data-design-group]')) groups.unshift(root);
  return groups.some(group => {
    const style = window.getComputedStyle(group);
    const blend = (style.mixBlendMode || 'normal').toLowerCase();
    const opacity = Number(style.opacity || 1);
    const unsupportedBlend = blend !== 'normal' && !(blend in PDF_BLEND_MODES);
    if (hasVectorGroups && !unsupportedBlend) return false;
    if (opacity >= 1 && blend === 'normal') return false;
    for (let node: Element | null = group; node; node = node.parentElement) {
      const state = node === group ? style : window.getComputedStyle(node);
      if (state.display === 'none' || state.visibility === 'hidden' || Number(state.opacity || 1) === 0) return false;
      if (node === root) break;
    }
    return true;
  });
}

export async function paintDesignGroupPage(
  pdf: { addImage(...args: unknown[]): void; beginGroup?: () => unknown; endGroup?: (bbox: number[]) => string; paintGroup?: (...args: unknown[]) => unknown },
  root: Element,
  region: { x: number; y: number; w: number; h: number },
  options: { rasterFallback: boolean; dpi: number; maxPixels: number },
  capture: (node: HTMLElement, width: number, height: number) => Promise<string | null>,
): Promise<boolean> {
  const hasVectorGroups = typeof pdf.beginGroup === 'function' && typeof pdf.endGroup === 'function' && typeof pdf.paintGroup === 'function';
  if (!hasVisibleDesignGroupComposite(root, hasVectorGroups)) return false;
  if (!options.rasterFallback) throw new Error('This PDF page needs raster capture to preserve group opacity and blending. Enable raster fallback or export SVG.');
  const width = Math.max(2, Math.min(options.maxPixels, Math.round(region.w * options.dpi / 72)));
  const height = Math.max(2, Math.min(options.maxPixels, Math.round(region.h * options.dpi / 72)));
  const image = await capture(root as HTMLElement, width, height);
  if (!image) throw new Error('This PDF page could not capture its group opacity and blending. Retry or export SVG.');
  pdf.addImage(image, 'PNG', region.x, region.y, region.w, region.h);
  return true;
}
