// SPDX-License-Identifier: MPL-2.0
/**
 * White paper under a picture that goes into a file with no transparency.
 *
 * A JPEG encoder paints a clear pixel black, so a figure on a clear stage came out in a
 * black box. What is clear shows paper instead. A plain JPEG in the browser gets its
 * paper from the canvas (shells/web/src/bridge/export-backdrop.ts). An HDR one is built
 * from an array of pixels, in the browser and on the command line, and both call this.
 * So does a BMP drawn without a browser (raster.ts): most readers show it the same way.
 *
 * HDR needs a second step. The boost lifts near-white pixels, so on an HDR screen the
 * paper would shine far brighter than the page around the picture, and a soft shadow on
 * the paper would shine brighter than the paper. Nobody asked for a lamp there, so a
 * pixel is lifted by what the picture's own colour earns, times how much of the pixel
 * the picture covers.
 *
 * Pure: pixels in, pixels out. A picture with nothing clear is left as it was.
 */
import { convertSpace, fromU8Srgb } from '../../../engine/src/pixels.ts';
import type { DeepFrame } from '../../../engine/src/pixels.ts';

/** Straight RGBA laid on white paper, or the same array when no pixel of it is clear. */
export function onPaper<T extends Uint8Array | Uint8ClampedArray>(rgba: T): T {
  let out: Uint8Array | Uint8ClampedArray = rgba;
  for (let i = 3; i < rgba.length; i += 4) {
    const a = rgba[i]!;
    if (a === 255) continue;
    if (out === rgba) out = rgba.slice();
    for (let c = i - 3; c < i; c++) out[c] = 255 + Math.round(((rgba[c]! - 255) * a) / 255);
    out[i] = 255;
  }
  return out as T;
}

/**
 * Take the boost back off the paper, in place. `lit` is the HDR view of `sdr`, `sdr` is
 * `rgba` laid on paper and `view` is the transform that made `lit`. Row by row, so a
 * large picture needs no second set of frames.
 */
export function dimPaper(lit: DeepFrame, sdr: DeepFrame, rgba: Uint8ClampedArray, view: (frame: DeepFrame) => DeepFrame): void {
  const row = lit.width * 4;
  for (let at = 0; at < rgba.length; at += row) {
    const own = rgba.subarray(at, at + row);
    if (!own.some((value, i) => i % 4 === 3 && value < 255)) continue;
    const mine = fromU8Srgb(own, lit.width, 1);
    const unlit = convertSpace(mine, lit.space).data;
    const glow = view(mine).data;
    const plain = convertSpace({ ...sdr, height: 1, data: sdr.data.subarray(at, at + row) }, lit.space).data;
    for (let i = 3; i < row; i += 4) {
      const cover = own[i]! / 255;
      if (cover === 1) continue;
      for (let c = i - 3; c < i; c++) lit.data[at + c] = plain[c]! + (glow[c]! - unlit[c]!) * cover;
    }
  }
}
