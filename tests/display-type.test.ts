// SPDX-License-Identifier: MPL-2.0
/**
 * Display type checks (plan 399 M1): ink edges, pair gaps and small-size legibility,
 * on hand-built outlines and pictures. No font is read, so every number is exact.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DISPLAY_MIN_FONT_SIZE,
  INK_ALIGNMENT_MAX_FINDINGS,
  OVERSHOOT_RATIO,
  PAIR_GAP_SCANLINES,
  SMALL_SIZE_LONG_SIDE,
  edgeIsRound,
  gapFindings,
  inkAlignmentFindings,
  inkEdges,
  pairGaps,
  reduceRgba,
  smallSizeLegibility,
  strokeThickness,
  type InkAlignmentLayer,
  type RgbaImage,
} from '../engine/src/display-type.ts';

/** A square with its bottom edge on the baseline: flat on all four sides. */
const square = (x: number, size: number): string => `M${x} 0L${x} ${-size}L${x + size} ${-size}L${x + size} 0Z`;

/** A circle of four cubic arcs, its lowest point `drop` below the baseline. */
function circle(cx: number, r: number, drop = 0): string {
  const k = 0.5522847498 * r;
  const cy = drop - r;
  return [
    `M${cx - r} ${cy}`,
    `C${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r}`,
    `C${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy}`,
    `C${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r}`,
    `C${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy}Z`,
  ].join('');
}

test('inkEdges reads the exact bounds of a square and a circle', () => {
  assert.deepEqual(inkEdges(square(10, 100)), { left: 10, right: 110, top: -100, bottom: 0 });
  const round = inkEdges(circle(60, 50))!;
  assert.ok(Math.abs(round.left - 10) < 1e-6 && Math.abs(round.right - 110) < 1e-6);
  assert.ok(Math.abs(round.top + 100) < 1e-6 && Math.abs(round.bottom) < 1e-6);
  assert.equal(inkEdges(''), null);
  assert.equal(inkEdges('not a path'), null);
});

test('edgeIsRound tells a flat edge from a curved or pointed one', () => {
  for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
    assert.equal(edgeIsRound(square(0, 100), edge), false, `square ${edge}`);
    assert.equal(edgeIsRound(circle(50, 50), edge), true, `circle ${edge}`);
  }
  const triangle = 'M0 0L50 -100L100 0Z';
  assert.equal(edgeIsRound(triangle, 'top'), true);
  assert.equal(edgeIsRound(triangle, 'bottom'), false);
  // The closing piece of a contour is a straight edge even though no command draws one.
  assert.equal(edgeIsRound('M0 0L0 -100L100 -100L100 0', 'bottom'), false);
  assert.equal(edgeIsRound('', 'top'), false);
});

const layer = (id: string, over: Partial<InkAlignmentLayer>): InkAlignmentLayer => ({
  id, name: id, fontSize: 100, capHeight: 100, box: {}, ink: {}, ...over,
});

test('ink alignment: a shared box edge with letters that start at different distances', () => {
  const findings = inkAlignmentFindings([
    layer('Title', { box: { left: 40 }, ink: { left: 48 } }),
    layer('Subtitle', { fontSize: 60, box: { left: 40.3 }, ink: { left: 43 } }),
  ]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.edge, 'left');
  assert.equal(findings[0]!.a.name, 'Title');
  assert.equal(findings[0]!.b.name, 'Subtitle');
  assert.equal(findings[0]!.difference.toFixed(1), '5.0');
});

test('ink alignment: nothing when the boxes do not share the edge, the text is small or the ink agrees', () => {
  assert.deepEqual(inkAlignmentFindings([
    layer('a', { box: { left: 40 }, ink: { left: 48 } }),
    layer('b', { box: { left: 41 }, ink: { left: 43 } }),
  ]), []);
  assert.deepEqual(inkAlignmentFindings([
    layer('a', { box: { left: 40 }, ink: { left: 48 } }),
    layer('b', { fontSize: DISPLAY_MIN_FONT_SIZE - 1, box: { left: 40 }, ink: { left: 43 } }),
  ]), []);
  // 1.4 px on a 100 px face is under the 1.5% bar.
  assert.deepEqual(inkAlignmentFindings([
    layer('a', { box: { left: 40 }, ink: { left: 48 } }),
    layer('b', { box: { left: 40 }, ink: { left: 49.4 } }),
  ]), []);
});

test('ink alignment: a square beside a circle, with and without the overshoot', () => {
  const flat = square(0, 100);
  const flush = circle(50, 50);
  const overshot = circle(50, 50 + 100 * OVERSHOOT_RATIO, 100 * OVERSHOOT_RATIO);
  const asLayer = (id: string, d: string): InkAlignmentLayer => {
    const ink = inkEdges(d)!;
    return layer(id, {
      box: { baseline: 0, top: -120 },
      ink: { baseline: ink.bottom, top: ink.top },
      round: { baseline: edgeIsRound(d, 'bottom'), top: edgeIsRound(d, 'top') },
    });
  };
  // A circle drawn 2% past both lines is where a font puts a round letter: no finding.
  assert.deepEqual(inkAlignmentFindings([asLayer('Square', flat), asLayer('Circle', overshot)]), []);
  // A circle drawn level with the square is 2 px short of where it should reach.
  assert.equal(inkAlignmentFindings([asLayer('Square', flat), asLayer('Circle', flush)])[0]!.difference.toFixed(1), '2.0');
  // Pushed 6 px past the baseline it is 4 px beyond the expected overshoot.
  const pushed = asLayer('Circle', circle(50, 50, 6));
  const findings = inkAlignmentFindings([asLayer('Square', flat), pushed]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.edge, 'top');
  assert.equal(findings[0]!.difference.toFixed(1), '8.0');
  // Two flat edges get no allowance: the same 2 px offset between two squares is reported.
  const low = layer('Low', { box: { baseline: 0 }, ink: { baseline: 2 }, round: { baseline: false } });
  const level = layer('Level', { box: { baseline: 0 }, ink: { baseline: 0 }, round: { baseline: false } });
  assert.equal(inkAlignmentFindings([level, low]).length, 1);
  const lowRound = { ...low, round: { baseline: true } };
  assert.deepEqual(inkAlignmentFindings([level, lowRound]), []);
});

test('ink alignment: each pair once, largest first, capped', () => {
  const many = Array.from({ length: 6 }, (_, index) =>
    layer(`L${index}`, { box: { left: 0, right: 500 }, ink: { left: index * 3, right: 500 - index * 5 } }));
  const findings = inkAlignmentFindings(many);
  assert.equal(findings.length, INK_ALIGNMENT_MAX_FINDINGS);
  assert.equal(findings[0]!.edge, 'right');
  assert.equal(findings[0]!.difference, 25);
  assert.ok(findings.every((finding, index) => index === 0 || finding.difference <= findings[index - 1]!.difference));
});

/** Five bars 20 wide. Gaps: 10, 10, 4 (tight), 10, 25 (loose), 10. */
function bars(): Array<{ text: string; d: string }> {
  const gaps = [10, 10, 4, 10, 25, 10];
  const out = [{ text: 'A', d: square(0, 20).replace(/-20/g, '-100') }];
  let x = 20;
  gaps.forEach((gap, index) => {
    x += gap;
    out.push({ text: 'BCDEFG'[index]!, d: `M${x} 0L${x} -100L${x + 20} -100L${x + 20} 0Z` });
    x += 20;
  });
  return out;
}

test('pairGaps measures the distance between outlines, and gapFindings flags one tight and one loose pair', () => {
  const gaps = pairGaps(bars());
  assert.deepEqual(gaps.map((gap) => Math.round(gap.gap)), [10, 10, 4, 10, 25, 10]);
  const findings = gapFindings(gaps);
  assert.deepEqual(findings.map((finding) => [finding.pair, finding.spacing]), [['CD', 'tight'], ['EF', 'loose']]);
  assert.equal(findings[0]!.median, 10);
});

test('pairGaps reads the white between two shapes, not their closest point or their boxes', () => {
  // Two circles whose boxes are 10 apart hold more white than two squares 10 apart.
  const round = pairGaps([{ text: 'O', d: circle(50, 50) }, { text: 'O', d: circle(160, 50) }], { scanlines: 200 });
  assert.ok(round[0]!.gap > 14 && round[0]!.gap < 30, String(round[0]!.gap));
  // The arms of two Ts are 2 apart while their stems are 62 apart. The pair is not tight.
  const tee = (x: number): string => `M${x} -100L${x + 60} -100L${x + 60} -80L${x + 40} -80L${x + 40} 0L${x + 20} 0L${x + 20} -80L${x} -80Z`;
  const tees = pairGaps([{ text: 'T', d: tee(0) }, { text: 'T', d: tee(62) }]);
  assert.ok(tees[0]!.gap > 20, String(tees[0]!.gap));
  // Open space is read no deeper than the reach, so the stems do not count in full.
  assert.ok(tees[0]!.gap < 2 + 2 * 15 + 0.01, String(tees[0]!.gap));
  assert.ok(PAIR_GAP_SCANLINES >= 24);
});

test('pairGaps skips whitespace, punctuation, empty outlines and scripts that join', () => {
  const bar = (x: number): string => `M${x} 0L${x} -100L${x + 20} -100L${x + 20} 0Z`;
  const gaps = pairGaps([
    { text: 'A', d: bar(0) },
    { text: ' ', d: '' },
    { text: 'B', d: bar(60) },
    { text: '.', d: bar(90) },
    { text: 'Я', d: bar(120) },
    { text: 'Ω', d: bar(150) },
    { text: 'ب', d: bar(180) },
    { text: 'ت', d: bar(210) },
    { text: '7', d: bar(240) },
    { text: 'fi', d: bar(270) },
  ]);
  assert.deepEqual(gaps.map((gap) => gap.left + gap.right), ['ЯΩ', '7fi']);
});

test('gapFindings stays quiet on short runs, even runs and letters that touch', () => {
  const bar = (x: number): string => `M${x} 0L${x} -100L${x + 20} -100L${x + 20} 0Z`;
  assert.deepEqual(gapFindings(pairGaps([{ text: 'A', d: bar(0) }, { text: 'B', d: bar(21) }])), []);
  const even = [0, 30, 60, 90].map((x, index) => ({ text: 'ABCD'[index]!, d: bar(x) }));
  assert.deepEqual(gapFindings(pairGaps(even)), []);
  const touching = [0, 20, 40, 70].map((x, index) => ({ text: 'ABCD'[index]!, d: bar(x) }));
  assert.deepEqual(gapFindings(pairGaps(touching)), []);
});

/** White picture with black vertical strokes of `stroke` px every `pitch` px inside `box`. */
function striped(width: number, height: number, box: { x: number; y: number; width: number; height: number }, stroke: number, pitch: number): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = box.y; y < box.y + box.height; y++) {
    for (let x = box.x; x < box.x + box.width; x++) {
      if ((x - box.x) % pitch >= stroke) continue;
      const at = (y * width + x) * 4;
      data[at] = data[at + 1] = data[at + 2] = 0;
    }
  }
  return { width, height, data };
}

test('reduceRgba is a box filter: means are kept and the long side is 160', () => {
  const image = striped(1600, 800, { x: 0, y: 0, width: 1600, height: 800 }, 5, 10);
  const reduced = reduceRgba(image)!;
  assert.equal(reduced.width, SMALL_SIZE_LONG_SIDE);
  assert.equal(reduced.height, 80);
  // Every output pixel covers exactly one 10 px period, half of it black.
  assert.ok(Array.from({ length: reduced.width * reduced.height }, (_, i) => reduced.data[i * 4]).every((v) => v === 128));
  assert.equal(reduced.data[3], 255);
  const small = { width: 4, height: 2, data: new Uint8ClampedArray(32) };
  assert.equal(reduceRgba(small), small);
  assert.equal(reduceRgba({ width: 0, height: 2, data: new Uint8ClampedArray(0) }), null);
  assert.equal(reduceRgba({ width: 400, height: 400, data: new Uint8ClampedArray(16) }), null);
  // Transparent pixels do not darken their neighbours.
  const half = new Uint8ClampedArray(320 * 2 * 4);
  for (let i = 0; i < 320 * 2; i += 2) half.set([200, 100, 50, 255], i * 4);
  const mixed = reduceRgba({ width: 320, height: 2, data: half })!;
  assert.deepEqual(Array.from({ length: 4 }, (_, i) => mixed.data[i]), [200, 100, 50, 128]);
});

test('small size: a hairline title disappears at 160 px and a strong one survives', () => {
  const box = { x: 200, y: 300, width: 1200, height: 200 };
  const hairline = smallSizeLegibility(striped(1600, 800, box, 2, 40), box, { stroke: 2 })!;
  assert.equal(hairline.contrastLow, true);
  assert.equal(hairline.strokeThin, true);
  assert.equal(hairline.legible, false);
  assert.ok(hairline.ratio < 3, String(hairline.ratio));
  assert.equal(hairline.stroke, 0.2);

  const strong = smallSizeLegibility(striped(1600, 800, box, 20, 40), box, { stroke: 20 })!;
  assert.equal(strong.legible, true);
  assert.ok(strong.ratio > 7, String(strong.ratio));
  assert.equal(strong.stroke, 2);

  // Contrast alone is judged when no stroke is given.
  const unknown = smallSizeLegibility(striped(1600, 800, box, 20, 40), box)!;
  assert.equal(unknown.stroke, null);
  assert.equal(unknown.legible, true);
  assert.equal(smallSizeLegibility(striped(1600, 800, box, 20, 40), { x: 5000, y: 0, width: 10, height: 10 }), null);
});

test('strokeThickness recovers the thickness of a bar and of a ring', () => {
  const bar = strokeThickness('M0 0L0 -400L10 -400L10 0Z')!;
  assert.ok(Math.abs(bar - 10) < 0.5, String(bar));
  // A frame 10 thick: the inner square winds the other way, so it is taken out.
  const frame = strokeThickness('M0 0L0 -400L400 -400L400 0ZM10 -10L390 -10L390 -390L10 -390Z')!;
  assert.ok(Math.abs(frame - 10) < 0.5, String(frame));
  assert.equal(strokeThickness(''), null);
});
