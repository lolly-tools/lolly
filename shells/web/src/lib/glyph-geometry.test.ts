// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codePointLabel, glyphPathData, glyphSvg, outlineBox, outlineGeometry, parseCodePoint, type GlyphCommand } from './glyph-geometry.ts';

const c = (command: GlyphCommand['command'], ...args: number[]): GlyphCommand => ({ command, args });
// A square with one rounded corner, closed by returning to its first point as a TrueType outline does.
const SHAPE = [c('moveTo', 0, 0), c('lineTo', 100, 0), c('quadraticCurveTo', 100, 100, 50, 100), c('lineTo', 0, 100), c('lineTo', 0, 0), c('closePath')];

test('an outline lists each point once, with control points marked off the curve', () => {
  const geometry = outlineGeometry(SHAPE);
  assert.deepEqual(geometry.points, [
    { x: 0, y: 0, on: true }, { x: 100, y: 0, on: true }, { x: 100, y: 100, on: false }, { x: 50, y: 100, on: true }, { x: 0, y: 100, on: true },
  ]);
  assert.equal(geometry.contours, 1); assert.equal(geometry.onCurve, 4); assert.equal(geometry.offCurve, 1);
  assert.deepEqual(geometry.handles, [[100, 0, 100, 100], [100, 100, 50, 100]]);
});

test('a cubic curve has two control points and a handle from each end', () => {
  const geometry = outlineGeometry([c('moveTo', 0, 0), c('bezierCurveTo', 0, 50, 50, 100, 100, 100), c('closePath'), c('moveTo', 200, 0), c('lineTo', 300, 0)]);
  assert.equal(geometry.contours, 2); assert.equal(geometry.offCurve, 2); assert.equal(geometry.onCurve, 4);
  assert.deepEqual(geometry.handles, [[0, 0, 0, 50], [50, 100, 100, 100]]);
});

test('path data flips y, trims numbers and keeps every command', () => {
  assert.equal(glyphPathData(SHAPE), 'M0 0L100 0Q100 -100 50 -100L0 -100L0 0Z');
  assert.equal(glyphPathData([c('moveTo', 1.006, 2.5), c('bezierCurveTo', 1, 2, 3, 4, 5.129, 6)]), 'M1.01 -2.5C1 -2 3 -4 5.13 -6');
});

test('a saved glyph sits on its advance from ascender to descender and grows to hold an overhang', () => {
  const svg = glyphSvg({ commands: SHAPE, advanceWidth: 120, ascent: 800, descent: -200, title: 'A & <B>' });
  assert.match(svg, /viewBox="0 -800 120 1000"/);
  assert.match(svg, /<title>A &amp; &lt;B&gt;<\/title>/);
  assert.match(svg, /<path fill="currentColor" d="M0 0L100 0Q100 -100 50 -100L0 -100L0 0Z"\/>/);
  const wide = glyphSvg({ commands: [c('moveTo', -20, -300), c('lineTo', 200, 900)], advanceWidth: 120, ascent: 800, descent: -200 });
  assert.match(wide, /viewBox="-20 -900 220 1200"/);
  assert.match(glyphSvg({ commands: [], advanceWidth: 0, ascent: 800, descent: -200 }), /viewBox="0 -800 1 1000"/);
});

test('the box takes in control points, and an empty outline has none', () => {
  assert.deepEqual(outlineBox(outlineGeometry(SHAPE).points), { minX: 0, minY: 0, maxX: 100, maxY: 100 });
  assert.equal(outlineBox([]), null);
});

test('code points are written and read in the usual forms', () => {
  assert.equal(codePointLabel(0x41), 'U+0041'); assert.equal(codePointLabel(0x1f600), 'U+1F600');
  assert.equal(parseCodePoint('A'), 0x41); assert.equal(parseCodePoint(' u+0026 '), 0x26); assert.equal(parseCodePoint('0x41'), 0x41);
  assert.equal(parseCodePoint('😀'), 0x1f600); assert.equal(parseCodePoint('00E9'), 0xe9);
  assert.equal(parseCodePoint(''), null); assert.equal(parseCodePoint('hello'), null); assert.equal(parseCodePoint('U+110000'), null);
});
