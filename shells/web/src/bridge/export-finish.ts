// SPDX-License-Identifier: MPL-2.0
/**
 * The finish step of a Print PDF: the keyword line that declares the plates, and
 * the plate worked out from the artwork (`_finish`).
 *
 * renderCmykPdf in export.ts calls in here after the colour swap, so the swap
 * never reads the plate's content stream, and before the marks, so the marks
 * stay the last thing on the page.
 */
import type { PDFDocument } from 'pdf-lib';
import { FINISH_MASK_CMYK, artworkFinishInkName, artworkFinishMask, normalizeArtworkFinish, serializeArtworkFinish } from '@lolly/engine';
import type { ArtworkFinish } from '@lolly-tools/core/host-v1';
import { appendFinishPlate, finishPlateNote } from './export-finish-plate.ts';
import type { PdfLib, PlateRect } from './export-finish-plate.ts';

type Log = (level: 'debug' | 'info' | 'warn' | 'error', msg: string) => void;

/** The page and bleed box of a page with marks, in CSS-style points from the top left. */
export interface FinishGeometry { page: { h: number }; boxes: { bleed: PlateRect } }

/** Declare the plates in the Info keywords, so the note travels with the file. */
export function noteFinishPlates(pdfDoc: PDFDocument, kw: string[], entries: string[], log: Log): void {
  if (!entries.length) return;
  const msg = finishPlateNote(entries);
  pdfDoc.setKeywords([...kw, msg]);
  log('info', `pdf: ${msg}`);
}

export interface ArtworkFinishJob {
  pdfDoc: PDFDocument;
  pdfLib: PdfLib;
  finish: ArtworkFinish;
  /** Absent when the page is the artwork alone, with no bleed or marks. */
  geo: FinishGeometry | null | undefined;
  /** The artwork page as an RGB PDF, read for a plate that follows the artwork. */
  rgbBytes: Uint8Array;
  kw: string[];
  /** "Name (kind)" for each design-system finish plate already written. */
  paletteNotes: string[];
  log: Log;
}

/** Write the plate asked for by `_finish` onto page 1. Writes nothing when no part of the artwork matches. */
export async function writeArtworkFinish(job: ArtworkFinishJob): Promise<void> {
  const { pdfDoc, pdfLib, geo, log } = job;
  const finish = normalizeArtworkFinish(job.finish);
  if (!finish) return;
  const size = pdfDoc.getPage(0).getSize();
  const pageH = geo ? geo.page.h : size.height;
  const full: PlateRect = { x: 0, y: 0, w: size.width, h: size.height };
  // With bleed the plate runs to the bleed box, as the artwork under the plate does:
  // a foil that stopped at the trim would show a bare edge wherever the cut drifts.
  const bleed = geo?.boxes.bleed;
  const plateRect: PlateRect = bleed ? { x: bleed.x, y: pageH - (bleed.y + bleed.h), w: bleed.w, h: bleed.h } : full;
  const inkName = artworkFinishInkName(finish.kind);
  if (finish.from === 'whole') {
    appendFinishPlate(pdfDoc, pdfLib, { rect: plateRect, inkName, altCmyk: FINISH_MASK_CMYK });
  } else {
    // Read from the artwork page itself, so the plate matches the printed artwork.
    const { pdfPagePixels } = await import('./export-finish-raster.ts');
    const px = await pdfPagePixels(job.rgbBytes);
    const mask = artworkFinishMask(px.rgba, px.width, px.height, finish);
    if (mask.covered === 0) {
      log('info', `pdf: no finish plate written, because no part of the artwork matches ${serializeArtworkFinish(finish)}`);
      return;
    }
    appendFinishPlate(pdfDoc, pdfLib, {
      mask: { bits: mask.bits, rowBytes: mask.rowBytes, width: px.width, height: px.height },
      rect: full, ...(geo ? { clip: plateRect } : {}), inkName, altCmyk: FINISH_MASK_CMYK,
    });
  }
  noteFinishPlates(pdfDoc, job.kw, [...job.paletteNotes, `${inkName} (${finish.kind})`], log);
}
