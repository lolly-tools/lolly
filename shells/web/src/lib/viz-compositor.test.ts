// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compositorOverlayRects, normalizeCompositorConfig } from './viz-compositor.ts';

test('normalizeCompositorConfig clamps dimensions and frame rate safely', () => {
  const n = normalizeCompositorConfig({ width: 99999, height: 10, fps: 120 });
  assert.equal(n.width, 3840);
  assert.equal(n.height, 160);
  assert.equal(n.fps, 60);
  assert.equal(n.logoCorner, 'top-right');
});

test('compositorOverlayRects preserves aspect ratio and respects safe margins', () => {
  const rects = compositorOverlayRects(
    { width: 1280, height: 720, fps: 30, safeMarginPx: 32, logoCorner: 'top-right' },
    400,
    100,
  );
  assert.ok(rects.logo);
  assert.ok(Math.abs(rects.logo.w / rects.logo.h - 4) < 0.05);
  assert.equal(rects.logo.x + rects.logo.w, 1280 - 32);
  assert.equal(rects.logo.y, 32);
  assert.equal(rects.lowerThird.x, 32);
  assert.ok(rects.lowerThird.y + rects.lowerThird.h <= 720 - 32);

  const noLogo = compositorOverlayRects({ width: 1280, height: 720, fps: 30 });
  assert.equal(noLogo.logo, null);
});
