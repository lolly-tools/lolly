// SPDX-License-Identifier: MPL-2.0
/*
 * custom-slider.ts - touch scroll passthrough, horizontal scrub lock, tap jump,
 * pointercancel cleanup, and desktop mouse drag behaviour.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/custom-slider.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const g = globalThis as Record<string, unknown>;
g.document = dom.window.document;
g.window = dom.window;
g.HTMLElement = dom.window.HTMLElement;
g.Element = dom.window.Element;
g.Event = dom.window.Event;
g.CustomEvent = dom.window.CustomEvent;
g.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
g.requestAnimationFrame ??= () => 1;
g.cancelAnimationFrame ??= () => {};

const { mountCustomSlider } = await import('./custom-slider.ts');

interface PointerInit {
  pointerType: 'touch' | 'mouse' | 'pen';
  pointerId?: number;
  clientX: number;
  clientY: number;
}

function pointerEvent(type: string, init: PointerInit): PointerEvent {
  const ev = new dom.window.Event(type, { bubbles: true, cancelable: true });
  Object.assign(ev, {
    pointerType: init.pointerType,
    pointerId: init.pointerId ?? 1,
    clientX: init.clientX,
    clientY: init.clientY,
  });
  return ev as unknown as PointerEvent;
}

function createSlider(initial = 20) {
  const el = dom.window.document.createElement('div');
  el.className = 'custom-slider';
  el.dataset.min = '0';
  el.dataset.max = '100';
  el.dataset.step = '1';
  el.setAttribute('role', 'slider');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-valuemin', '0');
  el.setAttribute('aria-valuemax', '100');
  el.setAttribute('aria-valuenow', String(initial));

  const track = dom.window.document.createElement('div');
  track.className = 'cs-track';
  const fill = dom.window.document.createElement('div');
  fill.className = 'cs-fill';
  const thumb = dom.window.document.createElement('div');
  thumb.className = 'cs-thumb';
  track.append(fill, thumb);
  el.append(track);
  dom.window.document.body.append(el);

  track.getBoundingClientRect = () => ({
    left: 0,
    right: 200,
    top: 0,
    bottom: 26,
    width: 200,
    height: 26,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });

  const captured: number[] = [];
  el.setPointerCapture = (id: number) => {
    captured.push(id);
  };

  const log: string[] = [];
  const inputs: number[] = [];
  const commits: number[] = [];

  mountCustomSlider(el, {
    onDragStart: () => log.push('start'),
    onInput: (v) => {
      log.push(`input:${v}`);
      inputs.push(v);
    },
    onDragEnd: () => log.push('end'),
    onCommit: (v) => {
      log.push(`commit:${v}`);
      commits.push(v);
    },
  });

  return { el, captured, log, inputs, commits };
}

test('touch vertical drag aborts cleanly with zero value mutation', () => {
  const { el, captured, log, inputs, commits } = createSlider(20);

  const down = pointerEvent('pointerdown', { pointerType: 'touch', clientX: 40, clientY: 10 });
  el.dispatchEvent(down);
  assert.equal(down.defaultPrevented, false);
  assert.deepEqual(captured, []);
  assert.equal(el.classList.contains('dragging'), false);

  el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', clientX: 42, clientY: 34 }));
  el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', clientX: 120, clientY: 40 }));
  el.dispatchEvent(pointerEvent('pointerup', { pointerType: 'touch', clientX: 120, clientY: 40 }));

  assert.deepEqual(captured, []);
  assert.deepEqual(inputs, []);
  assert.deepEqual(commits, []);
  assert.deepEqual(log, []);
  assert.equal(el.getAttribute('aria-valuenow'), '20');
  assert.equal(el.classList.contains('dragging'), false);
});

test('touch horizontal drag locks capture and fires start, input, end, commit', () => {
  const { el, captured, log, inputs, commits } = createSlider(20);

  const down = pointerEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: 40, clientY: 10 });
  el.dispatchEvent(down);
  assert.equal(down.defaultPrevented, false);
  assert.deepEqual(captured, []);

  el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', pointerId: 7, clientX: 80, clientY: 13 }));
  assert.deepEqual(captured, [7]);
  assert.equal(el.classList.contains('dragging'), true);
  assert.deepEqual(inputs, [40]);

  el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', pointerId: 7, clientX: 120, clientY: 14 }));
  assert.deepEqual(inputs, [40, 60]);

  el.dispatchEvent(pointerEvent('pointerup', { pointerType: 'touch', pointerId: 7, clientX: 120, clientY: 14 }));
  assert.equal(el.classList.contains('dragging'), false);
  assert.deepEqual(commits, [60]);
  assert.deepEqual(log, ['start', 'input:40', 'input:60', 'end', 'commit:60']);
  assert.equal(el.getAttribute('aria-valuenow'), '60');
});

test('touch tap jumps to tapped value and commits; pointercancel before lock makes zero change', () => {
  const tap = createSlider(20);
  tap.el.dispatchEvent(pointerEvent('pointerdown', { pointerType: 'touch', clientX: 150, clientY: 10 }));
  tap.el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', clientX: 151, clientY: 11 }));
  tap.el.dispatchEvent(pointerEvent('pointerup', { pointerType: 'touch', clientX: 151, clientY: 11 }));

  assert.deepEqual(tap.captured, []);
  assert.deepEqual(tap.inputs, [76]);
  assert.deepEqual(tap.commits, [76]);
  assert.deepEqual(tap.log, ['start', 'input:76', 'end', 'commit:76']);
  assert.equal(tap.el.getAttribute('aria-valuenow'), '76');

  const cancel = createSlider(20);
  cancel.el.dispatchEvent(pointerEvent('pointerdown', { pointerType: 'touch', clientX: 150, clientY: 10 }));
  cancel.el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', clientX: 151, clientY: 11 }));
  cancel.el.dispatchEvent(pointerEvent('pointercancel', { pointerType: 'touch', clientX: 151, clientY: 11 }));

  assert.deepEqual(cancel.captured, []);
  assert.deepEqual(cancel.inputs, []);
  assert.deepEqual(cancel.commits, []);
  assert.deepEqual(cancel.log, []);
  assert.equal(cancel.el.getAttribute('aria-valuenow'), '20');
});

test('pointercancel mid-drag cleans up dragging state and fires onDragEnd', () => {
  const { el, log, commits } = createSlider(20);

  el.dispatchEvent(pointerEvent('pointerdown', { pointerType: 'touch', pointerId: 3, clientX: 40, clientY: 10 }));
  el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', pointerId: 3, clientX: 100, clientY: 12 }));
  assert.equal(el.classList.contains('dragging'), true);

  el.dispatchEvent(pointerEvent('pointercancel', { pointerType: 'touch', pointerId: 3, clientX: 100, clientY: 12 }));
  assert.equal(el.classList.contains('dragging'), false);
  assert.deepEqual(commits, [50]);
  assert.deepEqual(log, ['start', 'input:50', 'end', 'commit:50']);

  // A subsequent lostpointercapture does not double-fire end or commit.
  el.dispatchEvent(pointerEvent('lostpointercapture', { pointerType: 'touch', pointerId: 3, clientX: 100, clientY: 12 }));
  assert.deepEqual(log, ['start', 'input:50', 'end', 'commit:50']);

  // Child implicit touch capture releasing to el on lock must not abort subsequent touch moves.
  const childCapture = createSlider(50);
  const track = childCapture.el.querySelector('.cs-track')!;
  track.dispatchEvent(pointerEvent('pointerdown', { pointerType: 'touch', pointerId: 9, clientX: 80, clientY: 10 }));
  track.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', pointerId: 9, clientX: 140, clientY: 10 }));
  track.dispatchEvent(pointerEvent('lostpointercapture', { pointerType: 'touch', pointerId: 9, clientX: 140, clientY: 10 }));
  childCapture.el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'touch', pointerId: 9, clientX: 60, clientY: 10 }));
  childCapture.el.dispatchEvent(pointerEvent('pointerup', { pointerType: 'touch', pointerId: 9, clientX: 60, clientY: 10 }));
  assert.equal(childCapture.el.getAttribute('aria-valuenow'), '30');
  assert.deepEqual(childCapture.commits, [30]);
});

test('desktop mouse keeps immediate pointerdown jump, 1:1 drag, and cancel cleanup', () => {
  const { el, captured, log, inputs, commits } = createSlider(20);

  const down = pointerEvent('pointerdown', { pointerType: 'mouse', pointerId: 1, clientX: 100, clientY: 10 });
  el.dispatchEvent(down);
  assert.equal(down.defaultPrevented, true);
  assert.deepEqual(captured, [1]);
  assert.equal(el.classList.contains('dragging'), true);
  assert.deepEqual(inputs, [50]);

  el.dispatchEvent(pointerEvent('pointermove', { pointerType: 'mouse', pointerId: 1, clientX: 140, clientY: 40 }));
  assert.deepEqual(inputs, [50, 70]);

  el.dispatchEvent(pointerEvent('pointerup', { pointerType: 'mouse', pointerId: 1, clientX: 140, clientY: 40 }));
  assert.equal(el.classList.contains('dragging'), false);
  assert.deepEqual(commits, [70]);
  assert.deepEqual(log, ['start', 'input:50', 'input:70', 'end', 'commit:70']);

  // Mouse pointercancel cleans up dragging without leaving the class stuck.
  const mouseCancel = createSlider(20);
  mouseCancel.el.dispatchEvent(pointerEvent('pointerdown', { pointerType: 'mouse', pointerId: 2, clientX: 60, clientY: 10 }));
  assert.equal(mouseCancel.el.classList.contains('dragging'), true);
  mouseCancel.el.dispatchEvent(pointerEvent('pointercancel', { pointerType: 'mouse', pointerId: 2, clientX: 60, clientY: 10 }));
  assert.equal(mouseCancel.el.classList.contains('dragging'), false);
  assert.deepEqual(mouseCancel.log, ['start', 'input:30', 'end', 'commit:30']);
});
