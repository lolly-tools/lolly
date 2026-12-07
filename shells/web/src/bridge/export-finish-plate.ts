// SPDX-License-Identifier: MPL-2.0
/**
 * Write one finish plate onto a Print PDF page.
 *
 * The plate is a named /Separation that overprints, with a process alternate a
 * RIP falls back to when it drops the plate. That is the same construction the
 * CMYK pass gives a design-system swatch declared as a finish (renderCmykPdf in
 * export.ts). The difference is where the area comes from: here it is either a
 * rectangle (the whole artwork) or a 1-bit image mask worked out from the
 * rendered pixels (`artworkFinishMask` in the engine).
 *
 * Pure pdf-lib object work: no DOM and no canvas, so it runs under node:test.
 * The caller hands in the pdf-lib module it already loaded.
 */

// Types only, so pdf-lib stays a lazy runtime import in the caller.
import type { PDFDict, PDFDocument } from 'pdf-lib';

/** The pdf-lib module itself, as the lazy import hands it over. */
export type PdfLib = typeof import('pdf-lib');

/** A box on the page in PDF points, origin at the bottom left. */
export interface PlateRect { x: number; y: number; w: number; h: number }

export interface FinishPlateMask {
  /** One bit per pixel, rows padded to a byte, most significant bit first. 1 = the finish applies. */
  bits: Uint8Array;
  rowBytes: number;
  width: number;
  height: number;
}

export interface FinishPlateOpts {
  /** The mask to paint. Absent paints the whole of `rect`. */
  mask?: FinishPlateMask;
  /** The artwork's box on the page: the mask is stretched over this box. */
  rect: PlateRect;
  /** Paint only inside this box (the bleed box, when the page has marks around the artwork). */
  clip?: PlateRect;
  /** The plate's ink name, as it shows in a separations list. */
  inkName: string;
  /** The process alternate at full tint, each 0..1. */
  altCmyk: readonly [number, number, number, number];
}

export interface FinishPlateNames { colorSpace: string; extGState: string; xObject: string | null }

// The fill overprint state the CMYK pass already uses for a finish swatch
// (OVERPRINT_GS_DEFS.GSfo in export-pdf-vector.ts). Restated here so this
// module stays free of that file's imports.
const OVERPRINT_NAME = 'GSfo';

const num = (n: number): string => {
  const s = (Math.round(n * 10000) / 10000).toFixed(4).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
};

function freeName(dict: PDFDict, PDFName: PdfLib['PDFName'], base: string): string {
  if (!dict.get(PDFName.of(base))) return base;
  for (let i = 2; ; i++) {
    const name = `${base}_${i}`;
    if (!dict.get(PDFName.of(name))) return name;
  }
}

/**
 * Append the plate to `pageIndex` of `pdfDoc` as a content stream of its own,
 * after everything already on the page. Returns each resource name used by the plate.
 *
 * Mask polarity: a PDF image mask paints where a sample decodes to 0. With the
 * default `/Decode [0 1]` that is a 0 bit. The mask here sets a bit to 1 where
 * the finish applies, so the image carries `/Decode [1 0]`, which turns a 1 bit
 * into the painted value.
 */
export function appendFinishPlate(pdfDoc: PDFDocument, pdfLib: PdfLib, opts: FinishPlateOpts, pageIndex = 0): FinishPlateNames {
  const { PDFName, PDFDict } = pdfLib;
  const ctx = pdfDoc.context;
  const page = pdfDoc.getPage(pageIndex);
  // Closes whatever graphics state the page's own content left open, so the
  // matrix below is the page's and not the artwork's.
  page.node.normalize();

  const resources = page.node.Resources() || ctx.obj({});
  page.node.set(PDFName.of('Resources'), resources);
  const sub = (key: string): PDFDict => {
    const d = resources.lookupMaybe(PDFName.of(key), PDFDict) || ctx.obj({});
    resources.set(PDFName.of(key), d);
    return d;
  };

  const csDict = sub('ColorSpace');
  const colorSpace = freeName(csDict, PDFName, 'CSfinish');
  const fn = ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: [...opts.altCmyk], N: 1 });
  csDict.set(PDFName.of(colorSpace), ctx.register(ctx.obj(['Separation', opts.inkName, 'DeviceCMYK', ctx.register(fn)])));

  const gsDict = sub('ExtGState');
  const existing = gsDict.lookupMaybe(PDFName.of(OVERPRINT_NAME), PDFDict);
  let extGState = OVERPRINT_NAME;
  if (!existing) {
    gsDict.set(PDFName.of(extGState), ctx.register(ctx.obj({ Type: 'ExtGState', op: true, OPM: 1 })));
  } else if (String(existing.get(PDFName.of('op'))) !== 'true') {
    extGState = freeName(gsDict, PDFName, 'GSfinish');
    gsDict.set(PDFName.of(extGState), ctx.register(ctx.obj({ Type: 'ExtGState', op: true, OPM: 1 })));
  }

  const { rect, clip, mask } = opts;
  const ops: string[] = ['q', `/${extGState} gs`, `/${colorSpace} cs`, '1 scn'];
  if (clip) ops.push(`${num(clip.x)} ${num(clip.y)} ${num(clip.w)} ${num(clip.h)} re W n`);
  let xObject: string | null = null;
  if (mask) {
    const xDict = sub('XObject');
    xObject = freeName(xDict, PDFName, 'ImFinish');
    const image = ctx.flateStream(mask.bits, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: mask.width,
      Height: mask.height,
      ImageMask: true,
      BitsPerComponent: 1,
      Decode: [1, 0],
    });
    xDict.set(PDFName.of(xObject), ctx.register(image));
    ops.push(`${num(rect.w)} 0 0 ${num(rect.h)} ${num(rect.x)} ${num(rect.y)} cm`, `/${xObject} Do`);
  } else {
    ops.push(`${num(rect.x)} ${num(rect.y)} ${num(rect.w)} ${num(rect.h)} re f`);
  }
  ops.push('Q');

  page.node.addContentStream(ctx.register(ctx.flateStream(`${ops.join('\n')}\n`)));
  return { colorSpace, extGState, xObject };
}

/** The Info keyword line a finish plate is declared with, shared with the palette finishes. */
export function finishPlateNote(entries: string[]): string {
  return `Finish plates emitted as overprinting named /Separation plates (100% K process fallback): ${[...new Set(entries)].join('; ')}`;
}
