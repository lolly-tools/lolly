// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { InputModelItem } from '../../../../engine/src/inputs.ts';
import { sliderBounds, wirePose } from './canvas-pose.ts';

test('sliders and canvas use the first matching per-pose range', () => {
  const input = {
    min: -100,
    max: 100,
    step: 1,
    rangeWhen: [
      { when: { pose: ['sleep', 'sit'] }, min: -8, step: 2 },
      { when: { pose: 'sit' }, min: -20 },
    ],
  } as unknown as InputModelItem;
  assert.deepEqual(sliderBounds(input, { pose: 'sit' }), { min: -8, max: 100, step: 2 });
  assert.deepEqual(sliderBounds(input, { pose: 'wave' }), { min: -100, max: 100, step: 1 });
});

test('a nearby touch previews both eyes, commits once and respects cancellation and concurrent edits', () => {
  const dom = new JSDOM(
    '<main><svg data-pose-rig><g data-pose-joint="head 0 0"><g data-pose-gaze="x y -20 10"><g data-pose-pupil></g><g data-pose-pupil></g></g></g></svg></main>',
  );
  const w = dom.window;
  const canvas = w.document.querySelector('main')!;
  Object.assign(canvas, { setPointerCapture() {}, hasPointerCapture: () => false });
  const eye = canvas.querySelector('[data-pose-gaze]')!;
  Object.assign(eye, {
    getBoundingClientRect: () => ({ left: 30, right: 50, top: 10, bottom: 25, width: 20, height: 15 }),
    getScreenCTM: () => ({
      inverse: () => ({
        a: -0.5,
        b: 0, c: 0, d: 0.5, e: 120, f: 5,
      }),
    }),
  });
  const writes: Record<string, number>[] = [];
  let current = 0;
  const dispose = wirePose(canvas, {
    control: (id) => (id === 'head' ? null : { value: current, min: -100, max: 100, step: 1 }),
    commit: (patch) => writes.push(patch),
  });
  function send(type: string, x: number, y: number) {
    const event = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: 'touch' });
    eye.parentElement!.dispatchEvent(event);
  }
  function drag() {
    send('pointerdown', 21, 14);
    send('pointermove', 41, 42);
    for (const pupil of eye.children) assert.equal(pupil.getAttribute('transform')?.trim(), 'translate(-10 10)');
  }
  try {
    drag();
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
    send('pointerup', 41, 42);
    assert.equal(eye.querySelector('[transform]'), null);
    drag();
    send('pointercancel', 41, 42);
    drag();
    current = 40;
    send('pointerup', 41, 42);
    current = 0;
    drag();
    assert.equal(writes.length, 0);
    send('pointerup', 41, 42);
    assert.deepEqual(writes, [{ x: 50, y: 100 }]);
    assert.equal(eye.querySelector('[transform]'), null);
    const click = new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    assert.equal(canvas.dispatchEvent(click), false);
  } finally {
    dispose();
    w.close();
  }
});
