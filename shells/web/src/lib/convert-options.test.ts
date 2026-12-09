// SPDX-License-Identifier: MPL-2.0
/**
 * The Convert view's choices taken over from the Convert Image and Convert Font tools
 * (lib/convert-options.ts): which conversions carry a photo's details, what the report
 * states, the subset presets, and what a subset choice means for a real font.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inspectFont } from '../../../../engine/src/font-inspect.ts';
import { conversionFindings } from './file-conversion.ts';
import {
  canCarryDetails, carriesDetails, carryLine, convertFindings, fontDetails, requestedCodePoints,
  subsetMode, subsetStatus, subsetText, MAX_SUBSET_CHARACTERS,
} from './convert-options.ts';

const OUTFIT = new Uint8Array(readFileSync(new URL('../../public/fonts/Outfit[wght].ttf', import.meta.url)));

test('details carry into PNG, JPEG and WebP copies of a photo, and nowhere else', () => {
  for (const target of ['png', 'jpeg', 'webp']) assert.equal(canCarryDetails('raster', target), true, target);
  for (const target of ['avif', 'tiff', 'bmp', 'pdf', 'ico', 'jxl']) assert.equal(canCarryDetails('raster', target), false, target);
  assert.equal(canCarryDetails('svg', 'png'), false, 'an SVG has no photo details');
});

test('details are kept unless turned off, as the Convert Image tool did', () => {
  assert.equal(carriesDetails('raster', 'webp', {}), true);
  assert.equal(carriesDetails('raster', 'webp', { keepDetails: true }), true);
  assert.equal(carriesDetails('raster', 'webp', { keepDetails: false }), false);
  assert.equal(carriesDetails('raster', 'avif', { keepDetails: true }), false);
});

test('the report states what carries, and that location stays behind until asked', () => {
  const codes = (list: Array<{ code: string }>): string[] => list.map((f) => f.code);
  const kept = convertFindings('raster', 'jpeg', {});
  assert.ok(!codes(kept).includes('metadata-not-carried'));
  const line = kept.find((f) => f.code === 'metadata-details-carried');
  assert.match(line?.message ?? '', /^Author, copyright and capture date carry/);
  assert.match(line?.message ?? '', /Location, camera details and content credentials do not\./);
  assert.match(convertFindings('raster', 'jpeg', { keepLocation: true }).find((f) => f.code === 'metadata-details-carried')?.message ?? '', /capture date and location carry/);
  // Everything else in the shared report is untouched.
  assert.deepEqual(codes(kept).filter((c) => c !== 'metadata-details-carried'), codes(conversionFindings('raster', 'jpeg')).filter((c) => c !== 'metadata-not-carried'));
  assert.deepEqual(convertFindings('raster', 'jpeg', { keepDetails: false }), conversionFindings('raster', 'jpeg'));
  assert.deepEqual(convertFindings('raster', 'avif', {}), conversionFindings('raster', 'avif'));
});

test('the carry line lists what carried and what dropped, and is empty for nothing', () => {
  assert.equal(carryLine(undefined), '');
  assert.equal(carryLine({ carried: [], dropped: [] }), '');
  assert.equal(carryLine({ carried: ['author', 'copyright'], dropped: [{ field: 'location', why: 'off' }] }), 'Carried: author, copyright. Dropped: location (off)');
});

test('subset presets match the Convert Font tool', () => {
  assert.equal(subsetMode('nonsense'), 'all');
  assert.equal(subsetMode('western'), 'western');
  assert.equal(subsetText('all', 'abc'), '');
  assert.equal(subsetText('latin', 'ignored').length, 95);
  assert.equal(subsetText('latin', '').at(0), ' ');
  assert.equal(subsetText('latin', '').at(-1), '~');
  assert.equal(subsetText('western', '').length, 95 + 96 + 12);
  assert.equal(subsetText('text', 'Hello'), 'Hello');
  assert.deepEqual(requestedCodePoints('aab\n\tb'), [0x61, 0x62]);
  assert.ok(MAX_SUBSET_CHARACTERS <= 4096, 'a text option in a saved operation is capped at 4096 characters');
});

test('a subset choice is checked against the font before any bytes are written', () => {
  const info = inspectFont(OUTFIT);
  assert.deepEqual(subsetStatus(info, 'all', ''), { text: '', ok: true });
  assert.deepEqual(subsetStatus(null, 'latin', ''), { text: 'This font could not be read, so it cannot be subset.', ok: false });
  assert.deepEqual(subsetStatus(info, 'text', ''), { text: 'Type the characters to keep.', ok: false });
  const latin = subsetStatus(info, 'latin', '');
  assert.equal(latin.ok, true);
  assert.match(latin.text, /^The subset keeps 95 of 95 characters/);
  const mixed = subsetStatus(info, 'text', `Ab${String.fromCodePoint(0x4e2d)}`);
  assert.equal(mixed.ok, true);
  assert.match(mixed.text, /keeps 2 of 3 characters/);
  assert.match(mixed.text, new RegExp(`Not in this font: ${String.fromCodePoint(0x4e2d)}\\.`));
  assert.deepEqual(subsetStatus(info, 'text', String.fromCodePoint(0x4e2d)), { text: 'None of those characters are in this font.', ok: false });
  assert.deepEqual(subsetStatus({ ...info, subsetRefusal: 'no-subsetting' }, 'latin', ''), { text: 'This font says it must not be subset, so it is not subset.', ok: false });
});

test('a font shows what its own tables state', () => {
  const rows = fontDetails(inspectFont(OUTFIT));
  const value = (label: string): string => rows.find((row) => row.label === label)?.value ?? '';
  assert.deepEqual(rows.map((row) => row.label).slice(0, 3), ['Outlines', 'Family', 'Weight']);
  assert.equal(value('Outlines'), 'TrueType outlines (glyf)');
  assert.match(value('Family'), /^Outfit/);
  assert.match(value('Weight'), /^100 to 900 \(variable, default \d+\)$/);
  assert.match(value('Glyphs'), /glyphs, .* characters mapped$/);
  assert.match(value('Embedding'), /This is the font's own statement, not its licence\.$/);
});

test('a subset font states that glyphs were removed', () => {
  assert.ok(!convertFindings('ttf', 'woff', {}).some((f) => f.code === 'font-subset'));
  assert.ok(convertFindings('ttf', 'woff', { subset: 'latin' }).some((f) => f.code === 'font-subset'));
});
