// SPDX-License-Identifier: MPL-2.0
/** The box measurements behind PowerPoint shapes: corner radii and where a block's text goes. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

class Rect { x: number; y: number; width: number; height: number; constructor(x = 0, y = 0, width = 0, height = 0) { this.x = x; this.y = y; this.width = width; this.height = height; } }
(globalThis as { DOMRect?: unknown }).DOMRect ??= Rect;
const { pptxCornerRadius, pptxTextRect } = await import('./export-pptx.ts');

const corners = (value: string) => ({ borderTopLeftRadius: value, borderTopRightRadius: value, borderBottomRightRadius: value, borderBottomLeftRadius: value });

test('a percentage corner is a share of the shorter side, so a circle stays a circle', () => {
  assert.equal(pptxCornerRadius(corners('50%'), 400, 400), 200);
  assert.equal(pptxCornerRadius(corners('50%'), 400, 100), 50);
  assert.equal(pptxCornerRadius(corners('100%'), 80, 80), 40);
  assert.equal(pptxCornerRadius(corners('22.5%'), 200, 200), 45);
});

test('a length keeps its px, and the largest corner speaks for the box', () => {
  assert.equal(pptxCornerRadius(corners('12px'), 400, 400), 12);
  assert.equal(pptxCornerRadius({ ...corners('0px'), borderTopRightRadius: '96px' }, 400, 400), 96);
  assert.equal(pptxCornerRadius(corners('0px'), 400, 400), 0);
});

test('text sits inside the padding and the border of its block', () => {
  const style = { paddingLeft: '16px', paddingRight: '16px', paddingTop: '6px', paddingBottom: '8px', borderLeftWidth: '2px', borderRightWidth: '2px', borderTopWidth: '2px', borderBottomWidth: '2px' } as unknown as CSSStyleDeclaration;
  const box = pptxTextRect(style, new DOMRect(100, 50, 120, 40));
  assert.deepEqual([box.x, box.y, box.width, box.height], [118, 58, 84, 22]);
});

test('a block with no padding, or one its padding fills, keeps its own box', () => {
  const plain = new DOMRect(0, 0, 100, 20);
  assert.equal(pptxTextRect({} as CSSStyleDeclaration, plain), plain);
  assert.equal(pptxTextRect({ paddingLeft: '60px', paddingRight: '60px' } as CSSStyleDeclaration, plain), plain);
});
