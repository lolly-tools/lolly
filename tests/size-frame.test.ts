// SPDX-License-Identifier: MPL-2.0
/**
 * What one size of a size set draws (plan 377): the engine rule the terminal's
 * `--sizes` and the web app's Batch view both call, so both give the same answers.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { designFramePages, sizeDescription, sizeFrame, sizeParams, SizeRefusal, type SizeRefusalKind } from '../engine/src/index.ts';

const design = { id: 'design', render: {} };
const square = { id: 'social-square', width: 1080, height: 1080, unit: 'px' as const };
const strip = { id: 'strip', label: 'Strip', width: 1500, height: 500, unit: 'px' as const };
const doorCard = { id: 'door-card', label: 'Door card', width: 148, height: 210, unit: 'mm' as const, dpi: 150 };
const session = {
  boxes: [
    { id: 'late', kind: 'frame', w: 1500, h: 500, order: 2, x: 0 },
    { id: 'first', kind: 'frame', w: 1080, h: 1080, order: 1, x: 0 },
    { id: 'gone', kind: 'frame', w: 1080, h: 1080, order: 0, x: 0, hidden: 'yes' },
    { id: 'label', kind: 'text', frame: 'first' },
  ],
};

function refusal(run: () => unknown): { kind: SizeRefusalKind; message: string } {
  try { run(); } catch (error) {
    assert.ok(error instanceof SizeRefusal);
    return { kind: error.kind, message: error.message };
  }
  assert.fail('expected a refusal');
}

test('a size gives its render settings, 300 dpi when it states none', () => {
  assert.deepEqual(sizeParams(square), { width: '1080', height: '1080', unit: 'px', dpi: '300' });
  assert.deepEqual(sizeParams(doorCard), { width: '148', height: '210', unit: 'mm', dpi: '150' });
  assert.equal(sizeDescription(doorCard), 'door-card (148 x 210 mm)');
});

test('a session renders its visible frames as pages, by order then x', () => {
  assert.deepEqual(designFramePages(session), ['first', 'late']);
  assert.deepEqual(designFramePages({ boxes: JSON.stringify(session.boxes) }), ['first', 'late']);
  assert.deepEqual(designFramePages({}), []);
});

test('Design draws a size from the artboard of exactly that size', () => {
  assert.equal(sizeFrame(design, session, square, 'png'), '1');
  assert.equal(sizeFrame(design, session, strip, 'png'), '2');
  assert.equal(sizeFrame(design, session, strip, 'png', 'late'), '2');
  assert.deepEqual(refusal(() => sizeFrame(design, session, doorCard, 'png')), {
    kind: 'no-artboard', message: 'Size door-card (148 x 210 mm): the document has no artboard of that size.',
  });
  // A stated page of another size is refused, never resized.
  assert.equal(refusal(() => sizeFrame(design, session, square, 'png', 'late')).kind, 'no-artboard');
  // A whole-document format cannot draw one of several artboards; with one, it draws the document.
  assert.equal(refusal(() => sizeFrame(design, session, square, 'pdf')).kind, 'format');
  assert.equal(sizeFrame(design, { boxes: [session.boxes[1]] }, square, 'pdf'), null);
});

test('a tool that follows the canvas draws any size; any other tool is refused', () => {
  assert.equal(sizeFrame({ id: 'logo-wall', render: { followsCanvasSize: true } }, {}, doorCard, 'png'), null);
  assert.equal(sizeFrame({ id: 'logo-wall', render: { followsCanvasSize: true } }, {}, doorCard, 'png', '2'), '2');
  assert.deepEqual(refusal(() => sizeFrame({ id: 'qr-code', render: {} }, {}, square, 'png')), {
    kind: 'fixed-size', message: 'Size social-square (1080 x 1080 px): "qr-code" does not follow the canvas size.',
  });
});
