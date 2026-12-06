// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for `compareThreeChecks` (Step 5, `R9`, `C8`) and `diffDocumentSources` (Step 4, `R1`).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInputModel,
  compareThreeChecks,
  diffDocuments,
  diffDocumentSources,
  packQuery,
  serializeUrlState,
  type RgbaImageInput,
  type ThreeCheckFixtureSpec,
  type ToolManifest,
} from './index.ts';

function makeWhiteImage(width: number, height: number): RgbaImageInput {
  const data = new Uint8Array(width * height * 4);
  data.fill(255);
  return { width, height, data };
}

function paintRect(
  img: RgbaImageInput,
  x: number,
  y: number,
  w: number,
  h: number,
  rgba: readonly [number, number, number, number],
): void {
  for (let ry = 0; ry < h; ry++) {
    for (let rx = 0; rx < w; rx++) {
      const px = x + rx;
      const py = y + ry;
      if (px < 0 || py < 0 || px >= img.width || py >= img.height) continue;
      const off = (py * img.width + px) * 4;
      img.data[off] = rgba[0];
      img.data[off + 1] = rgba[1];
      img.data[off + 2] = rgba[2];
      img.data[off + 3] = rgba[3];
    }
  }
}

function cloneImage(img: RgbaImageInput): RgbaImageInput {
  return { width: img.width, height: img.height, data: new Uint8Array(img.data) };
}

const CAPTION_FIXTURE: ThreeCheckFixtureSpec = {
  id: 'qr-with-caption',
  band: {
    minDiffRatio: 0,
    maxDiffRatio: 0.02, // 2.0% whole-image ceiling
    maxChannelDelta: 4,
  },
  regions: [
    {
      id: 'hero-qr',
      x: 20,
      y: 10,
      w: 60,
      h: 60,
      minInkRatio: 0.4,
      maxInkRatio: 0.9,
      maxMeanDelta: 12,
      maxCentroidShiftPx: 1.0,
    },
    {
      id: 'caption-line',
      x: 20,
      y: 82,
      w: 60,
      h: 10,
      minInkRatio: 0.15,
      maxInkRatio: 0.4,
      maxMeanDelta: 15,
      maxCentroidShiftPx: 1.0,
    },
  ],
  semantic: {
    required: true,
    options: { mode: 'structure' },
  },
};

function makeBaselineWithCaption(): RgbaImageInput {
  // 100x100 = 10,000 pixels total
  const img = makeWhiteImage(100, 100);
  // Paint QR block inside (20, 10, 60, 60): 40x40 dark ink = 1,600 / 3,600 = 0.4444 ink ratio
  paintRect(img, 30, 20, 40, 40, [20, 24, 28, 255]);
  // Paint caption line inside (20, 82, 60, 10): 40x3 = 120 pixels = 1.20% of whole image, 20% of 600px region!
  paintRect(img, 30, 85, 40, 3, [20, 24, 28, 255]);
  return img;
}

test('compareThreeChecks positive control: minor AA edge jitter passes all three checks', () => {
  const expected = makeBaselineWithCaption();
  const actual = cloneImage(expected);

  // Perturb 80 edge pixels slightly (0.8% of 10,000 whole image < 2.0% ceiling)
  for (let rx = 0; rx < 40; rx++) {
    const topOff = (20 * actual.width + (30 + rx)) * 4;
    actual.data[topOff] = 35;
    actual.data[topOff + 1] = 38;
    actual.data[topOff + 2] = 42;
    const capOff = (85 * actual.width + (30 + rx)) * 4;
    actual.data[capOff] = 32;
    actual.data[capOff + 1] = 36;
    actual.data[capOff + 2] = 40;
  }

  const verdict = compareThreeChecks(CAPTION_FIXTURE, expected, actual, {
    expected: { kind: 'structure', value: { pages: 1, text: ['Scan to verify'] } },
    actual: { kind: 'structure', value: { pages: 1, text: ['Scan to verify'] } },
  });

  assert.equal(verdict.passed, true, `Expected pass, got failures: ${verdict.failures.join('; ')}`);
  assert.equal(verdict.wholeImage.passed, true);
  assert.ok(verdict.wholeImage.diffRatio > 0 && verdict.wholeImage.diffRatio < 0.02);
  assert.equal(verdict.regions.passed, true);
  assert.equal(verdict.semantic.passed, true);
  assert.equal(verdict.semantic.equality, 'equivalent-content');
});

test('compareThreeChecks negative control 1: blanked caption region is caught by Check 2 even when whole-frame diff < 1.5%', () => {
  const expected = makeBaselineWithCaption();
  const missingCaption = cloneImage(expected);
  // Blank the 40x3 = 120-pixel caption back to white (120 / 10,000 = 1.20% whole-image diff < 1.5%!)
  paintRect(missingCaption, 30, 85, 40, 3, [255, 255, 255, 255]);

  const verdict = compareThreeChecks(CAPTION_FIXTURE, expected, missingCaption, {
    expected: { kind: 'structure', value: { pages: 1, text: ['Scan to verify'] } },
    actual: { kind: 'structure', value: { pages: 1, text: ['Scan to verify'] } },
  });

  // Whole-image pixel diff is only 1.2% (< 1.5% and inside the 2.0% whole-image fuzz band!)
  assert.equal(verdict.wholeImage.passed, true);
  assert.ok(verdict.wholeImage.diffRatio < 0.015, `Expected < 1.5% diff, got ${verdict.wholeImage.diffRatio}`);

  // Check 2 (declared caption-line region) catches the blanked caption immediately
  assert.equal(verdict.regions.passed, false);
  const captionRegion = verdict.regions.regions.find((r) => r.id === 'caption-line')!;
  assert.equal(captionRegion.inkRatio, 0);
  assert.equal(captionRegion.passed, false);
  assert.equal(verdict.passed, false);
});

test('compareThreeChecks negative control 2: shifted region ink fails maxCentroidShiftPx', () => {
  const expected = makeBaselineWithCaption();
  const shiftedCaption = cloneImage(expected);
  // Shift caption right by 4px inside the declared caption-line region (same ink count, shifted centroid)
  paintRect(shiftedCaption, 30, 85, 40, 3, [255, 255, 255, 255]);
  paintRect(shiftedCaption, 34, 85, 40, 3, [20, 24, 28, 255]);

  const verdict = compareThreeChecks(CAPTION_FIXTURE, expected, shiftedCaption, {
    expected: { kind: 'structure', value: { pages: 1, text: ['Scan to verify'] } },
    actual: { kind: 'structure', value: { pages: 1, text: ['Scan to verify'] } },
  });

  assert.equal(verdict.regions.passed, false);
  const captionRegion = verdict.regions.regions.find((r) => r.id === 'caption-line')!;
  assert.ok(captionRegion.centroidShiftPx !== null && captionRegion.centroidShiftPx > 3.5);
  assert.equal(verdict.passed, false);
});

test('compareThreeChecks negative control 3: undetermined semantic check fails closed', () => {
  const expected = makeBaselineWithCaption();
  const actual = cloneImage(expected);

  // Supply an incomplete/unavailable fidelity source so compareSources returns equality === 'undetermined'
  const verdict = compareThreeChecks(CAPTION_FIXTURE, expected, actual, {
    expected: {
      kind: 'structure',
      value: { pages: 1, text: ['Scan to verify'] },
    },
    actual: {
      kind: 'structure',
      value: { pages: 1, text: ['Scan to verify'] },
      fidelity: { level: 'unavailable', limitations: ['Extractor timed out before reading page text.'] },
    },
  });

  assert.equal(verdict.wholeImage.passed, true);
  assert.equal(verdict.regions.passed, true);
  assert.equal(verdict.semantic.equality, 'undetermined');
  assert.equal(verdict.semantic.passed, false);
  assert.equal(verdict.passed, false);
  assert.match(verdict.semantic.message ?? '', /undetermined/);
});

const MINI_DESIGN_MANIFEST: ToolManifest = {
  id: 'mini-design',
  name: 'Mini Design',
  version: '1.0.0',
  category: 'social',
  render: { width: 800, height: 600 },
  inputs: [
    { id: 'background', type: 'color', label: 'Background', default: '#ffffff' },
    { id: 'title', type: 'text', label: 'Title', default: 'Untitled' },
    {
      id: 'boxes',
      type: 'blocks',
      label: 'Boxes',
      default: [],
      fields: [
        { id: 'id', type: 'text', label: 'ID', default: '' },
        { id: 'kind', type: 'text', label: 'Kind', default: 'box' },
        { id: 'x', type: 'number', label: 'X', default: 0 },
        { id: 'y', type: 'number', label: 'Y', default: 0 },
        { id: 'text', type: 'text', label: 'Text', default: '' },
      ],
    },
  ],
};

test('diffDocumentSources unpacks ?z= compressed URLs and aligns blocks by stable id (add, remove, change, reorder)', async () => {
  const stateA = {
    background: '#ffffff',
    title: 'Q4 Report',
    boxes: [
      { id: 'b1', kind: 'text', x: 10, y: 20, text: 'Alpha' },
      { id: 'b2', kind: 'box', x: 100, y: 200, text: '' },
      { id: 'b3', kind: 'text', x: 50, y: 60, text: 'Gamma' },
    ],
  };
  const stateB = {
    background: '#112233',
    title: 'Q4 Report',
    boxes: [
      // b3 moved before b1 without field edits; b1 edited x; b2 removed; b4 added!
      { id: 'b3', kind: 'text', x: 50, y: 60, text: 'Gamma' },
      { id: 'b1', kind: 'text', x: 25, y: 20, text: 'Alpha' },
      { id: 'b4', kind: 'box', x: 300, y: 400, text: '' },
    ],
  };

  const queryA = serializeUrlState(buildInputModel(MINI_DESIGN_MANIFEST, { initial: stateA }));
  const queryB = serializeUrlState(buildInputModel(MINI_DESIGN_MANIFEST, { initial: stateB }));
  const zA = await packQuery(queryA);
  const zB = await packQuery(queryB);
  assert.ok(zA && zB, 'CompressionStream packed both queries');

  const diff = diffDocumentSources(
    { kind: 'url', url: `https://lolly.tools/t/mini-design?z=${zA}`, manifest: MINI_DESIGN_MANIFEST },
    { kind: 'url', url: `https://lolly.tools/t/mini-design?z=${zB}`, manifest: MINI_DESIGN_MANIFEST },
  );

  assert.equal(diff.equality, 'different');
  assert.deepEqual(diff.inputs, { added: [], removed: [], changed: ['background'] });
  assert.deepEqual(diff.blocks.boxes, {
    added: ['b4'],
    removed: ['b2'],
    changed: [{ id: 'b1', fields: { added: [], removed: [], changed: ['x'] } }],
    reordered: ['b3'],
  });
});

test('diffDocumentSources reports pure reorder without false field edits and diffs TypedPayloadRecordV1 payloads', () => {
  const before = {
    values: {
      title: 'Deck',
      boxes: [
        { id: 'layer-a', kind: 'chart', x: 0, y: 0, chartId: 'c1' },
        { id: 'layer-b', kind: 'text', x: 10, y: 20, text: 'Notes' },
      ],
    },
    payloads: {
      c1: { id: 'c1', kind: 'chart', schemaVersion: 1, value: { version: 1, mark: 'bar', rows: [1, 2] } },
    },
  };
  const reorderedOnly = {
    values: {
      title: 'Deck',
      boxes: [
        { id: 'layer-b', kind: 'text', x: 10, y: 20, text: 'Notes' },
        { id: 'layer-a', kind: 'chart', x: 0, y: 0, chartId: 'c1' },
      ],
    },
    payloads: {
      c1: { id: 'c1', kind: 'chart', schemaVersion: 1, value: { version: 1, mark: 'bar', rows: [1, 2] } },
    },
  };

  const orderDiff = diffDocumentSources(before, reorderedOnly);
  assert.equal(orderDiff.equality, 'different');
  assert.deepEqual(orderDiff.blocks.boxes?.changed, [], 'no fields changed when only row order moved');
  assert.equal(orderDiff.blocks.boxes?.reordered.length, 1);
  assert.deepEqual(orderDiff.payloads, { added: [], removed: [], changed: [] });

  // Edit payload c1 and add payload c2
  const payloadEdited = {
    ...reorderedOnly,
    payloads: {
      c1: { id: 'c1', kind: 'chart', schemaVersion: 1, value: { version: 1, mark: 'line', rows: [1, 2, 3] } },
      c2: { id: 'c2', kind: 'chart', schemaVersion: 1, value: { version: 1, mark: 'arc', rows: [5] } },
    },
  };
  const payloadDiff = diffDocumentSources(reorderedOnly, payloadEdited);
  assert.deepEqual(payloadDiff.payloads, { added: ['c2'], removed: [], changed: ['c1'] });

  // Legacy diffDocuments stays backward-compatible
  assert.deepEqual(diffDocuments('?a=1&b=2', '?a=1&b=3').inputs, {
    added: [],
    removed: [],
    changed: ['b'],
  });
});
