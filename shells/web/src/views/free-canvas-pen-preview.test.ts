// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import type { FcCtx } from './free-canvas/context.ts';
import { cursorPoint, drawPoint } from './free-canvas/pen-assist.ts';

test('Pen previews placement on guides, on the grid and with Shift held', () => {
  const fc = {
    penDraft: { nodes: [{ x: 10, y: 10 }, { x: 30, y: 16 }, { x: 75, y: 54 }] },
    penTool: { penTol: () => 3 }, gridOn: true,
    stage: { gridRound: (v: number) => 10 * Math.round(v / 10) },
    gestures: { clearGuides() {}, otherAABBs: () => [], snapThreshNative: () => 2, drawGuides() {} },
    select: { getBoxes: () => [] }, helpers: { canvasWH: () => ({ w: 300, h: 200 }) },
  } as unknown as FcCtx;
  const at = { x: 113, y: 74 };
  const plain = { shiftKey: false, altKey: false };
  assert.deepEqual(cursorPoint(fc, at, plain), { x: 110, y: 70 });
  for (const mods of [plain, { ...plain, altKey: true }, { ...plain, shiftKey: true }]) {
    assert.deepEqual(cursorPoint(fc, at, mods), drawPoint(fc, mods, at));
  }
  assert.deepEqual(cursorPoint(fc, { x: 11, y: 11 }, { ...plain, shiftKey: true }), { x: 10, y: 10, closes: true });
});
