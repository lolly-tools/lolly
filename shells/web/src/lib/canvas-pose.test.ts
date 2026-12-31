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
  const writes: Record<string, unknown>[] = [];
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

test('3D orbit wraps across 180, clamps elevation, cleans readout, and supports Shift-drag pan', () => {
  const dom = new JSDOM(
    '<main><svg data-pose-rig data-pose-orbit="orbit elevation 1 0.5" data-pose-move="geeko"><g><image width="800" height="800"/></g></svg></main>',
  );
  const w = dom.window;
  const canvas = w.document.querySelector('main')!;
  Object.assign(canvas, { setPointerCapture() {}, hasPointerCapture: () => false });
  const rig = canvas.querySelector('svg')!;
  Object.assign(rig, {
    getBoundingClientRect: () => ({ left: 0, right: 400, top: 0, bottom: 400, width: 400, height: 400 }),
  });
  const state: { orbit: number; elevation: number; geeko: Record<string, number> } = {
    orbit: 170,
    elevation: 40,
    geeko: { scale: 1, x: 0, y: 0 },
  };
  const commits: Record<string, unknown>[] = [];
  const dispose = wirePose(canvas, {
    control: (id) =>
      id === 'orbit'
        ? { value: state.orbit, min: -180, max: 180, step: 1 }
        : id === 'elevation'
          ? { value: state.elevation, min: -35, max: 55, step: 1 }
          : null,
    vectorControl: (id) =>
      id === 'geeko'
        ? {
            value: { ...state.geeko },
            fields: {
              scale: { min: 0.25, max: 3, step: 0.05 },
              x: { min: -100, max: 100, step: 1 },
              y: { min: -100, max: 100, step: 1 },
            },
          }
        : null,
    commit: (patch) => commits.push(patch),
  });
  function send(type: string, x: number, y: number, shiftKey = false) {
    const ev = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, shiftKey });
    Object.assign(ev, { pointerId: 2, isPrimary: true, pointerType: 'mouse' });
    rig.dispatchEvent(ev);
  }
  try {
    // Orbit drag wraps 170 + 25 = 195 -> -165, elevation clamps 40 + 40 = 80 -> 55
    send('pointerdown', 100, 100);
    send('pointermove', 125, 180);
    assert.ok(w.document.querySelector('.pose-drag-readout')?.textContent?.includes('-165'));
    send('pointerup', 125, 180);
    assert.equal(w.document.querySelector('.pose-drag-readout'), null);
    assert.deepEqual(commits.pop(), { orbit: -165, elevation: 55 });

    // Escape cancels orbit commit
    send('pointerdown', 100, 100);
    send('pointermove', 120, 110);
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
    send('pointerup', 120, 110);
    assert.equal(commits.length, 0);

    // Shift-drag pans geeko vector in percent
    send('pointerdown', 100, 100, true);
    send('pointermove', 140, 60, true);
    assert.ok(w.document.querySelector('.pose-drag-readout')?.textContent?.includes('+10%'));
    send('pointerup', 140, 60, true);
    assert.equal(w.document.querySelector('.pose-drag-readout'), null);
    assert.deepEqual(commits.pop(), { geeko: { scale: 1, x: 10, y: -10 } });
  } finally {
    dispose();
    w.close();
  }
});

test('a joint drawn in layers turns as one, and a mirrored figure turns with the hand', () => {
  const dom = new JSDOM(
    '<main><svg data-pose-rig data-pose-orbit="orbit elevation -1 0.5"><g data-pose-joint="head 0 0" id="ears"></g><g data-pose-joint="arm 0 0"></g><g data-pose-joint="head 0 0" id="head"></g><image/></svg></main>',
  );
  const w = dom.window;
  const canvas = w.document.querySelector('main')!;
  Object.assign(canvas, { setPointerCapture() {}, hasPointerCapture: () => false });
  const head = canvas.querySelector('#head')!;
  Object.assign(head, { getScreenCTM: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }) });
  const commits: Record<string, unknown>[] = [];
  const dispose = wirePose(canvas, {
    control: () => ({ value: 0, min: -180, max: 180, step: 1 }),
    commit: (patch) => commits.push(patch),
  });
  const send = (on: Element, type: string, x: number, y: number) => {
    const event = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: 'mouse' });
    on.dispatchEvent(event);
  };
  try {
    send(head, 'pointerdown', 100, 0);
    send(head, 'pointermove', 0, 100);
    assert.deepEqual(
      [...canvas.querySelectorAll('g')].map((g) => g.getAttribute('transform')?.trim() ?? ''),
      ['rotate(90 0 0)', '', 'rotate(90 0 0)'],
    );
    send(head, 'pointerup', 0, 100);
    assert.equal(canvas.querySelector('g[transform]'), null);
    const image = canvas.querySelector('image')!;
    send(image, 'pointerdown', 0, 0);
    send(image, 'pointerup', 40, 0);
    assert.deepEqual(commits, [{ head: 90 }, { orbit: -40 }]);
  } finally {
    dispose();
    w.close();
  }
});

test('a rig marked live follows the pointer through its own redraws, as one gesture', async () => {
  const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
  const w = dom.window;
  const canvas = w.document.querySelector('main')!;
  Object.assign(canvas, { setPointerCapture() {}, hasPointerCapture: () => false });
  const state: Record<string, number> = { orbit: 43, elevation: 6 };
  const log: string[] = [];
  // Every write replaces the whole drawing, as a tool that redraws itself does.
  const paint = () => {
    canvas.innerHTML = `<svg data-pose-rig data-pose-live data-pose-orbit="orbit elevation -1 0.5"><image data-at="${state.orbit}"/></svg>`;
  };
  paint();
  const dispose = wirePose(canvas, {
    control: (id) => (id in state ? { value: state[id]!, min: id === 'orbit' ? -180 : -35, max: id === 'orbit' ? 180 : 55, step: 1 } : null),
    commit: () => log.push('commit'),
    live: {
      begin: () => log.push('begin'),
      write: (patch) => {
        Object.assign(state, patch);
        log.push(`write ${state.orbit} ${state.elevation}`);
        w.setTimeout(paint, 5);
      },
      end: () => log.push('end'),
    },
  });
  const send = (type: string, x: number, y: number) => {
    const ev = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.assign(ev, { pointerId: 3, isPrimary: true, pointerType: 'mouse' });
    (type === 'pointerdown' ? canvas.querySelector('svg')! : canvas).dispatchEvent(ev);
  };
  const frames = (ms: number) => new Promise((done) => w.setTimeout(done, ms));
  try {
    send('pointerdown', 100, 100);
    send('pointermove', 101, 100);
    assert.equal(log.length, 0, 'a click is not a drag');
    // Three quick moves: the first is written, the other two wait for the picture and only the newest is.
    send('pointermove', 110, 100);
    send('pointermove', 120, 100);
    send('pointermove', 130, 120);
    assert.deepEqual(log, ['begin', 'write 33 6'], 'a mirrored rig turns against the pointer');
    assert.equal(canvas.querySelector<SVGImageElement>('image')!.style.transform, '', 'no stand-in preview');
    await frames(80);
    assert.deepEqual(log.slice(2), ['write 13 16']);
    // The drawing under the pointer has been replaced twice; letting go still writes the last value.
    send('pointermove', 140, 120);
    send('pointerup', 145, 120);
    assert.deepEqual(log.slice(-2), ['write -2 16', 'end']);
    assert.ok(!log.includes('commit'));

    await frames(20);
    log.length = 0;
    send('pointerdown', 100, 100);
    send('pointermove', 130, 100);
    w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.deepEqual(log, ['begin', 'write -32 16', 'write -2 16', 'end'], 'Escape goes back to where the drag began');
  } finally {
    dispose();
    w.close();
  }
});
