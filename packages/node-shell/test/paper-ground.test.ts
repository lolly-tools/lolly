// SPDX-License-Identifier: MPL-2.0
/**
 * packages/node-shell/src/paper-ground.ts - white paper under a picture that goes into an
 * HDR JPEG, which has no transparency.
 *
 * Both gain-map encoders use this module, and each has a case of its own for a clear
 * stage: hdr.test.ts here, and shells/web/src/bridge/export-gainmap-jpeg.test.ts. The BMP
 * drawn without a browser uses the first half of it, and its case is at the end of this file.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fromU8Srgb } from '../../../engine/src/pixels.ts';
import type { DeepFrame } from '../../../engine/src/pixels.ts';
import { hdrViewTransform } from '../../../engine/src/hdr.ts';
import { decodeBmp } from '../../../engine/src/bmp.ts';
import { dimPaper, onPaper } from '../src/paper-ground.ts';
import { rasterizeSvgToBmp } from '../src/raster.ts';

const px = (...pixels: number[][]): Uint8ClampedArray => Uint8ClampedArray.from(pixels.flat());
const boost = (frame: DeepFrame): DeepFrame => hdrViewTransform(frame, { targets: ['#30ba78'] });
/** The light of each pixel on an HDR screen, where ordinary white is 1. */
function light(rgba: Uint8ClampedArray): number[] {
  const n = rgba.length / 4, sdr = fromU8Srgb(onPaper(rgba), n, 1), lit = boost(sdr);
  dimPaper(lit, sdr, rgba, boost);
  return Array.from({ length: n }, (_, i) => 0.2627 * lit.data[i * 4]! + 0.678 * lit.data[i * 4 + 1]! + 0.0593 * lit.data[i * 4 + 2]!);
}

test('a picture with nothing clear is handed back as the same array', () => {
  const opaque = px([1, 2, 3, 255], [200, 100, 50, 255]);
  assert.equal(onPaper(opaque), opaque);
});

test('what is clear turns white, and the source is not touched', () => {
  const rgba = px([54, 59, 84, 255], [0, 0, 0, 0], [0, 0, 0, 128], [255, 0, 0, 51]);
  const before = Uint8ClampedArray.from(rgba);
  assert.deepEqual(onPaper(rgba), px([54, 59, 84, 255], [255, 255, 255, 255], [127, 127, 127, 255], [255, 204, 204, 255]));
  assert.deepEqual(rgba, before);
});

test('the paper keeps ordinary brightness while a white part of the picture is lit', () => {
  const [paper, eye] = light(px([0, 0, 0, 0], [255, 255, 255, 255])) as [number, number];
  assert.ok(Math.abs(paper - 1) < 1e-3, `paper is ${paper}`);
  assert.ok(eye > 4, `a white highlight is ${eye}`);
});

test('a soft shadow on the paper stays darker than the paper', () => {
  const [paper, shadow] = light(px([0, 0, 0, 0], [20, 20, 40, 36])) as [number, number];
  assert.ok(shadow < 0.8 * paper, `shadow ${shadow}, paper ${paper}`);
});

test('an edge is lit by as much of the pixel as the picture covers', () => {
  const [half, whole] = light(px([255, 255, 255, 128], [255, 255, 255, 255])) as [number, number];
  assert.ok(Math.abs(half - (1 + (whole - 1) * 128 / 255)) < 1e-2, `half covered ${half}, covered ${whole}`);
});

test('a BMP drawn without a browser goes out on white in 24 bits', async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8"><rect width="4" height="8" fill="#363b54"/></svg>';
  const bmp = await rasterizeSvgToBmp(svg, 8, 8);
  assert.equal(bmp[28], 24, 'bits a pixel');
  const { rgba } = decodeBmp(bmp), at = (x: number): number[] => [...rgba.subarray((8 * 4 + x) * 4, (8 * 4 + x) * 4 + 3)];
  assert.deepEqual([at(1), at(6)], [[0x36, 0x3b, 0x54], [255, 255, 255]]);
});
