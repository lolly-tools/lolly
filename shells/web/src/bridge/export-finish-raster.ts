// SPDX-License-Identifier: MPL-2.0
/**
 * The pixels a finish mask is read from: the first page of the artwork PDF itself.
 *
 * The mask used to be read from a second picture of the live DOM. With bleed on, an
 * HTML root is stretched over the bleed box while an SVG inside it keeps its own
 * viewBox fit, and a stretched DOM picture matches neither: the plate for a 1200 by
 * 400 wordmark sat about 3.5% taller than its letters. Reading the page the
 * PDF writer produced means the plate matches the artwork for every tool, with or
 * without bleed, because it IS the artwork.
 *
 * pdf.js is loaded here and nowhere else in the export path, so an export with no
 * finish never fetches pdf.js.
 */

/** Dots per inch the mask is read at, before the edge limit. */
export const FINISH_MASK_DPI = 300;
/** The longest edge of the mask, in pixels. */
export const FINISH_MASK_MAX_EDGE = 4096;

/** Pixels per point for a page `wPt` by `hPt`: 300 dpi, held under the edge limit. */
export function finishMaskScale(wPt: number, hPt: number): number {
  return Math.min(FINISH_MASK_DPI / 72, FINISH_MASK_MAX_EDGE / Math.max(wPt, hPt, 1));
}

/**
 * Page 1 of `pdf` as RGBA, drawn on a transparent ground: a place the artwork never
 * painted has alpha 0, which the mask leaves out, while a white the artwork did paint
 * is a light area like any other.
 */
export async function pdfPagePixels(pdf: Uint8Array): Promise<{ rgba: Uint8ClampedArray; width: number; height: number }> {
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  if (!GlobalWorkerOptions.workerSrc) GlobalWorkerOptions.workerSrc = workerUrl;
  // A copy: pdf.js hands the bytes to its worker, and the caller still needs its own.
  const task = getDocument({ data: pdf.slice(), useSystemFonts: false, enableXfa: false });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const at1 = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: finishMaskScale(at1.width, at1.height) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    await page.render({ canvas, canvasContext: ctx, viewport, background: 'rgba(0,0,0,0)' }).promise;
    return { rgba: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
  } finally {
    void task.destroy().catch(() => {});
  }
}
