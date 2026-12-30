// SPDX-License-Identifier: MPL-2.0
/** Photos in a docs screenshot are stored as JPEG, and interface pictures stay PNG. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { encodeShotPhotos } from '../scripts/lib/shot-photos.ts';

const svg = (png: Buffer): Uint8Array => new TextEncoder().encode(
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><image href="data:image/png;base64,${png.toString('base64')}" width="400" height="300"/></svg>`);
const noisy = (alpha: number): Promise<Buffer> => {
  const px = Buffer.alloc(400 * 300 * 4);
  for (let i = 0; i < 400 * 300; i++) {
    const wave = Math.round(110 + 90 * Math.sin(i / 37) * Math.cos(i / 4001));
    px[i * 4] = wave; px[i * 4 + 1] = (wave * 7 + i) % 256; px[i * 4 + 2] = 255 - wave; px[i * 4 + 3] = alpha;
  }
  return sharp(px, { raw: { width: 400, height: 300, channels: 4 } }).blur(1.2).png().toBuffer();
};

test('a large opaque photo becomes a smaller JPEG of the same size', async () => {
  const before = svg(await noisy(255));
  const after = await encodeShotPhotos(before);
  const text = new TextDecoder().decode(after);
  assert.match(text, /data:image\/jpeg;base64,/);
  assert.ok(after.length < before.length / 2);
  const jpeg = Buffer.from(/base64,([^"]+)/.exec(text)![1]!, 'base64');
  const { width, height } = await sharp(jpeg).metadata();
  assert.deepEqual([width, height], [400, 300]);
});

test('a picture with transparency and a small picture keep their bytes', async () => {
  const clear = svg(await noisy(128));
  assert.equal(await encodeShotPhotos(clear), clear);
  const small = svg(await sharp({ create: { width: 40, height: 30, channels: 3, background: '#0a5' } }).png().toBuffer());
  assert.equal(await encodeShotPhotos(small), small);
});
