// SPDX-License-Identifier: MPL-2.0
/**
 * The finish plate request and its mask (engine 1.407, `engine/src/artwork-finish.ts`):
 * the `_finish` grammar both ways, and the 1-bit mask each source gives.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTWORK_FINISH_KINDS, ARTWORK_FINISH_SOURCES, artworkFinishInkName, artworkFinishMask,
  parseArtworkFinish, serializeArtworkFinish,
} from '../engine/src/artwork-finish.ts';

test('parse: a kind alone is the whole artwork at the default threshold', () => {
  for (const kind of ARTWORK_FINISH_KINDS) {
    assert.deepEqual(parseArtworkFinish(kind), { kind, from: 'whole', threshold: 60 });
  }
  assert.deepEqual(parseArtworkFinish('  FOIL:Dark  '), { kind: 'foil', from: 'dark', threshold: 60 });
  assert.deepEqual(parseArtworkFinish('spot-uv:light:35'), { kind: 'spot-uv', from: 'light', threshold: 35 });
  assert.deepEqual(parseArtworkFinish('emboss:colour:20:FF8800'), { kind: 'emboss', from: 'colour', threshold: 20, color: '#ff8800' });
  assert.deepEqual(parseArtworkFinish('emboss:colour::#ff8800'), { kind: 'emboss', from: 'colour', threshold: 60, color: '#ff8800' });
});

test('parse: the threshold is clamped to 0..100 and rounded', () => {
  assert.equal(parseArtworkFinish('foil:dark:250')!.threshold, 100);
  assert.equal(parseArtworkFinish('foil:dark:-4')!.threshold, 0);
  assert.equal(parseArtworkFinish('foil:dark:49.6')!.threshold, 50);
});

test('parse: anything that does not read is no finish, and nothing throws', () => {
  for (const raw of [null, undefined, '', '1', 'gold', 'foil:middle', 'foil:dark:lots', 'foil:colour', 'foil:colour:20', 'foil:colour:20:f80', 'foil:colour:20:zzzzzz', 'foil:dark:50:ff8800:more']) {
    assert.equal(parseArtworkFinish(raw as string | null | undefined), null, String(raw));
  }
});

test('serialise: canonical and shortest, and every form round-trips', () => {
  assert.equal(serializeArtworkFinish({ kind: 'foil', from: 'whole', threshold: 12 }), 'foil');
  assert.equal(serializeArtworkFinish({ kind: 'foil', from: 'dark', threshold: 60 }), 'foil:dark');
  assert.equal(serializeArtworkFinish({ kind: 'foil', from: 'dark', threshold: 50 }), 'foil:dark:50');
  assert.equal(serializeArtworkFinish({ kind: 'soft-touch', from: 'colour', threshold: 60, color: '#FF8800' }), 'soft-touch:colour:60:ff8800');
  assert.equal(serializeArtworkFinish(null), '');
  assert.equal(serializeArtworkFinish({ kind: 'foil', from: 'colour', threshold: 10 }), '', 'a colour finish with no colour is no finish');
  for (const kind of ARTWORK_FINISH_KINDS) for (const from of ARTWORK_FINISH_SOURCES) for (const threshold of [0, 37, 60, 100]) {
    const f = from === 'colour' ? { kind, from, threshold, color: '#12ab9f' } : { kind, from, threshold };
    const back = parseArtworkFinish(serializeArtworkFinish(f));
    assert.deepEqual(back, from === 'whole' ? { kind, from, threshold: 60 } : f);
  }
});

test('ink names read as a printer expects in a separations list', () => {
  assert.deepEqual(ARTWORK_FINISH_KINDS.map(artworkFinishInkName), ['Foil', 'Spot UV', 'Emboss', 'Deboss', 'Soft Touch']);
});

/** Pixels from rows of `[r, g, b, a]`. */
function pixels(rows: number[][][]): { rgba: Uint8Array; w: number; h: number } {
  const h = rows.length, w = rows[0]!.length;
  return { rgba: Uint8Array.from(rows.flat(2)), w, h };
}
const K = [0, 0, 0, 255], W = [255, 255, 255, 255], CLEAR = [0, 0, 0, 0], ORANGE = [255, 136, 0, 255], NEAR_ORANGE = [250, 140, 10, 255];
const bit = (m: { bits: Uint8Array; rowBytes: number }, x: number, y: number): number => (m.bits[y * m.rowBytes + (x >> 3)]! >> (7 - (x & 7))) & 1;

test('mask: rows pad to a byte and the first pixel is the most significant bit', () => {
  // 10 wide, so two bytes a row with six padding bits.
  const row = [K, W, W, W, W, W, W, W, K, K];
  const { rgba, w, h } = pixels([row, row.map(() => W), row]);
  const m = artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'dark', threshold: 50 });
  assert.equal(m.rowBytes, 2);
  assert.equal(m.bits.length, 6);
  assert.deepEqual([...m.bits], [0b10000000, 0b11000000, 0, 0, 0b10000000, 0b11000000]);
  assert.equal(m.covered, 6);
});

test('mask: whole takes every opaque pixel and never a clear one', () => {
  const { rgba, w, h } = pixels([[K, W, CLEAR, [10, 10, 10, 127], [10, 10, 10, 128]]]);
  const m = artworkFinishMask(rgba, w, h, { kind: 'spot-uv', from: 'whole', threshold: 60 });
  assert.deepEqual([0, 1, 2, 3, 4].map((x) => bit(m, x, 0)), [1, 1, 0, 0, 1]);
  assert.equal(m.covered, 3);
});

test('mask: light and dark split on OKLab lightness, each including the threshold side', () => {
  const grey = [119, 119, 119, 255]; // OKLab L close to 0.57
  const { rgba, w, h } = pixels([[K, grey, W, CLEAR]]);
  const light = artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'light', threshold: 60 });
  assert.deepEqual([0, 1, 2, 3].map((x) => bit(light, x, 0)), [0, 0, 1, 0]);
  const dark = artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'dark', threshold: 60 });
  assert.deepEqual([0, 1, 2, 3].map((x) => bit(dark, x, 0)), [1, 1, 0, 0]);
  // The ends: 0 as dark keeps only black, 100 as light keeps only white.
  assert.equal(artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'dark', threshold: 0 }).covered, 1);
  assert.equal(artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'light', threshold: 0 }).covered, 3);
  // A clear pixel is never dark, though its stored colour is black.
  assert.equal(bit(dark, 3, 0), 0);
});

test('mask: colour takes pixels within the radius, and the radius grows with the threshold', () => {
  const { rgba, w, h } = pixels([[ORANGE, NEAR_ORANGE, K, W]]);
  const exact = artworkFinishMask(rgba, w, h, { kind: 'emboss', from: 'colour', threshold: 0, color: '#ff8800' });
  assert.deepEqual([0, 1, 2, 3].map((x) => bit(exact, x, 0)), [1, 0, 0, 0]);
  const near = artworkFinishMask(rgba, w, h, { kind: 'emboss', from: 'colour', threshold: 10, color: '#ff8800' });
  assert.deepEqual([0, 1, 2, 3].map((x) => bit(near, x, 0)), [1, 1, 0, 0]);
  // 100 is a radius of 0.5: black is further than that from orange, white is nearer.
  const wide = artworkFinishMask(rgba, w, h, { kind: 'emboss', from: 'colour', threshold: 100, color: '#ff8800' });
  assert.deepEqual([0, 1, 2, 3].map((x) => bit(wide, x, 0)), [1, 1, 0, 1]);
});

test('mask: a partly clear pixel is read over white', () => {
  // Black at about 55% alpha over white is a mid grey, so it is neither very dark nor very light.
  const { rgba, w, h } = pixels([[[0, 0, 0, 140]]]);
  assert.equal(artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'dark', threshold: 20 }).covered, 0);
  assert.equal(artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'dark', threshold: 80 }).covered, 1);
});

test('mask: nothing matching is an empty mask, and a short buffer is not read', () => {
  const { rgba, w, h } = pixels([[W, W]]);
  const none = artworkFinishMask(rgba, w, h, { kind: 'foil', from: 'dark', threshold: 10 });
  assert.equal(none.covered, 0);
  assert.deepEqual([...none.bits], [0]);
  assert.equal(artworkFinishMask(rgba, 50, 50, { kind: 'foil', from: 'whole', threshold: 60 }).covered, 0);
});
