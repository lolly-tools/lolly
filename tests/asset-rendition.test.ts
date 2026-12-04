// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  requiredPixels,
  selectAssetRendition,
  renditionShortfallNotice,
  type AssetRendition,
} from '../engine/src/asset-rendition.ts';
import { checkImageRenditionFindings } from '../engine/src/design-check.ts';

const PHOTO_RENDITIONS: readonly AssetRendition[] = [
  { role: 'rendition', url: '/img-600.jpg', format: 'jpg', width: 600, height: 400 },
  { role: 'rendition', url: '/img-1200.jpg', format: 'jpg', width: 1200, height: 800 },
  { role: 'original', url: '/img-2400.jpg', format: 'jpg', width: 2400, height: 1600 },
];

test('selectAssetRendition picks the smallest permitted rendition covering the placed box', () => {
  const small = selectAssetRendition(PHOTO_RENDITIONS, { width: 500, height: 350, dpi: 96 });
  assert.equal(small.sufficient, true);
  assert.equal(small.chosen?.url, '/img-600.jpg');
  assert.equal(small.notice, undefined);

  const medium = selectAssetRendition(PHOTO_RENDITIONS, { width: 1080, height: 720, dpi: 96 });
  assert.equal(medium.sufficient, true);
  assert.equal(medium.chosen?.url, '/img-1200.jpg');

  const print = selectAssetRendition(PHOTO_RENDITIONS, { width: '148mm', height: '100mm', dpi: 300 });
  assert.equal(print.requiredWidth, 1748);
  assert.equal(print.sufficient, true);
  assert.equal(print.chosen?.url, '/img-2400.jpg');
});

test('selectAssetRendition skips unpermitted renditions and reports shortfall without silent enlargement', () => {
  const limited: readonly AssetRendition[] = [
    { role: 'rendition', url: '/img-600.jpg', width: 600, height: 400 },
    { role: 'rendition', url: '/img-1200.jpg', width: 1200, height: 900 },
    { role: 'original', url: '/img-4000.jpg', width: 4000, height: 3000, permitted: false },
  ];
  // 148mm at 300 DPI = 1748 px (plan 387 M9 example)
  const res = selectAssetRendition(limited, { width: '148mm', height: '105mm', dpi: 300 });
  assert.equal(res.sufficient, false);
  assert.equal(res.chosen?.url, '/img-1200.jpg');
  assert.equal(res.neededPx, 1748);
  assert.equal(res.largestPx, 1200);
  assert.equal(res.notice, 'needs 1748 px, largest file 1200');
  assert.equal(renditionShortfallNotice(1748, 1200), 'needs 1748 px, largest file 1200');
});

test('requiredPixels scales by framing zoom above 100%', () => {
  const base = requiredPixels({ width: 800, height: 600, dpi: 96, zoom: 100 });
  assert.deepEqual(base, { width: 800, height: 600 });
  const zoomed = requiredPixels({ width: 800, height: 600, dpi: 96, zoom: 150 });
  assert.deepEqual(zoomed, { width: 1200, height: 900 });
});

test('checkImageRenditionFindings emits lolly check warning for shortfalls and stays silent when covered', () => {
  const findings = checkImageRenditionFindings([
    {
      layerId: 'hero-ok',
      artboardId: 'a5',
      name: 'Hero OK',
      target: { width: 1000, height: 700, dpi: 96 },
      renditions: PHOTO_RENDITIONS,
    },
    {
      layerId: 'hero-short',
      artboardId: 'a5',
      name: 'Poster photo',
      target: { width: '148mm', height: '105mm', dpi: 300 },
      renditions: [{ role: 'rendition', url: '/img-1200.jpg', width: 1200, height: 900 }],
    },
  ]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.code, 'design.image.resolution');
  assert.equal(findings[0]!.severity, 'warn');
  assert.equal(findings[0]!.layerId, 'hero-short');
  assert.equal(findings[0]!.message, 'Poster photo: needs 1748 px, largest file 1200');
  assert.equal(findings[0]!.evidence?.neededPx, 1748);
  assert.equal(findings[0]!.evidence?.largestPx, 1200);
});
