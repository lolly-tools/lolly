// SPDX-License-Identifier: MPL-2.0
/**
 * Free-Canvas camera glide (views/tool-stage-nav.ts): discrete camera framing
 * verbs (focusRect, fit, fitSelection, zoomBy, zoomTo/zoomActual) interpolate
 * smoothly over 190ms with cubic ease-out, engage onMotion for the glide,
 * cancel immediately on user gestures, and apply in a single frame under
 * reduced motion, Performance UI, or headless runtimes without rAF.
 *
 * Run directly: node --test shells/web/src/views/tool-stage-nav.glide.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true });
for (const k of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'getComputedStyle']) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
if (typeof dom.window.matchMedia !== 'function') {
  (dom.window as unknown as { matchMedia: (q: string) => { matches: boolean } }).matchMedia = () => ({ matches: false });
}

const { setupStageNav } = await import('./tool-stage-nav.ts');

const STAGE_W = 1000, STAGE_H = 700, NATIVE_W = 1000;

function transformOf(outer: HTMLElement): { scale: number; tx: number; ty: number } {
  const t = outer.style.transform;
  if (!t) return { scale: 1, tx: 0, ty: 0 };
  const s = t.match(/scale\(([\d.e+-]+)\)/);
  const p = t.match(/translate\(([\d.e+-]+)px(?:,\s*([\d.e+-]+)px)?\)/);
  return { scale: s ? Number(s[1]) : 1, tx: p ? Number(p[1]) : 0, ty: p ? Number(p[2] ?? 0) : 0 };
}

function fakeRaf() {
  const g = globalThis as Record<string, unknown>;
  let nextId = 1;
  const pending = new Map<number, FrameRequestCallback>();
  const prevRaf = g.requestAnimationFrame;
  const prevCaf = g.cancelAnimationFrame;
  g.requestAnimationFrame = (cb: FrameRequestCallback): number => {
    const id = nextId++;
    pending.set(id, cb);
    return id;
  };
  g.cancelAnimationFrame = (id: number): void => { pending.delete(id); };
  return {
    count: () => pending.size,
    tick(now: number): void {
      const entries = [...pending.entries()];
      pending.clear();
      for (const [, cb] of entries) cb(now);
    },
    restore(): void {
      if (prevRaf === undefined) delete g.requestAnimationFrame;
      else g.requestAnimationFrame = prevRaf;
      if (prevCaf === undefined) delete g.cancelAnimationFrame;
      else g.cancelAnimationFrame = prevCaf;
    },
  };
}

function mount(sel?: { x: number; y: number; w: number; h: number }, editorLayout = true) {
  const stage = document.createElement('div');
  const outer = document.createElement('div');
  const canvas = document.createElement('div');
  outer.appendChild(canvas);
  stage.appendChild(outer);
  document.body.appendChild(stage);
  const rect = (x: number, y: number, w: number, h: number): DOMRect =>
    ({ x, y, left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, toJSON: () => ({}) }) as DOMRect;
  stage.getBoundingClientRect = () => rect(0, 0, STAGE_W, STAGE_H);
  canvas.getBoundingClientRect = () => {
    const { scale } = transformOf(outer);
    return rect(0, 0, NATIVE_W * scale, 500 * scale);
  };
  outer.getBoundingClientRect = () => {
    const { scale, tx, ty } = transformOf(outer);
    return rect(tx, ty, NATIVE_W * scale, 500 * scale);
  };
  Object.defineProperty(outer, 'offsetWidth', { value: NATIVE_W, configurable: true });
  Object.defineProperty(outer, 'offsetHeight', { value: 500, configurable: true });
  const nav = setupStageNav(stage, outer, canvas, NATIVE_W, null, undefined, {
    hud: false,
    selectionRect: () => sel ?? null,
    editorLayout,
  });
  return { stage, outer, canvas, nav, teardown() { nav.destroy(); stage.remove(); } };
}

test('zoomBy glides over 190ms with cubic ease-out and engages onMotion', () => {
  const raf = fakeRaf();
  const h = mount();
  let starts = 0, ends = 0;
  const off = h.nav.onMotion(() => { starts += 1; }, () => { ends += 1; });
  try {
    h.nav.zoomBy(2);
    assert.equal(starts, 1, 'motion starts when glide begins');
    assert.equal(ends, 0);
    assert.equal(transformOf(h.outer).scale, 1, 'holds starting pose until first animation frame');
    assert.equal(h.nav.viewState().scale, 2, 'viewState reports the logical destination mid-glide');

    raf.tick(100); // t = 0
    assert.ok(Math.abs(transformOf(h.outer).scale - 1) < 1e-9);
    raf.tick(195); // t = 0.5 -> p = 1 - 0.5^3 = 0.875 -> scale = 1.875
    assert.ok(Math.abs(transformOf(h.outer).scale - 1.875) < 1e-6, `midpoint follows cubic ease-out, got ${transformOf(h.outer).scale}`);
    assert.equal(ends, 0, 'still moving mid-glide');

    raf.tick(290); // t = 1 -> scale = 2
    assert.ok(Math.abs(transformOf(h.outer).scale - 2) < 1e-9, 'lands cleanly on target scale');
    assert.equal(ends, 1, 'motion ends when glide completes');
    assert.equal(raf.count(), 0, 'no trailing animation frames remain');
  } finally { off(); h.teardown(); raf.restore(); }
});

test('a wheel gesture cancels an in-flight camera glide immediately', () => {
  const raf = fakeRaf();
  const h = mount({ x: 100, y: 100, w: 200, h: 100 });
  try {
    h.nav.fitSelection();
    raf.tick(0);
    raf.tick(95); // mid-glide
    const midScale = transformOf(h.outer).scale;
    assert.ok(midScale > 1, 'glide advanced toward selection');

    h.stage.dispatchEvent(new dom.window.WheelEvent('wheel', { deltaY: 80, clientX: 500, clientY: 350, ctrlKey: true, bubbles: true, cancelable: true }));
    const afterWheel = transformOf(h.outer).scale;
    assert.ok(afterWheel < midScale, 'wheel zoomed immediately from the interrupted pose');

    raf.tick(300);
    assert.ok(Math.abs(transformOf(h.outer).scale - afterWheel) < 1e-9, 'cancelled glide never overwrites the wheel pose');
    assert.ok(Math.abs(h.nav.viewState().scale - afterWheel) < 1e-5, 'viewState matches the interrupted pose after cancellation');
  } finally { h.teardown(); raf.restore(); }
});

test('a layout refit cancels a glide and applies the new framing immediately', () => {
  const raf = fakeRaf();
  const h = mount();
  try {
    h.nav.zoomBy(2);
    raf.tick(100);
    raf.tick(195);
    h.nav.fit({ animate: false });
    assert.equal(h.outer.style.transform, '');
    raf.tick(290);
    assert.equal(h.outer.style.transform, '', 'the old glide cannot restore its destination');
  } finally { h.teardown(); raf.restore(); }
});

test('reduced motion and perf-ui skip the glide and apply framing in one frame', () => {
  const raf = fakeRaf();
  const h = mount();
  try {
    document.documentElement.dataset.a11yMotion = 'reduce';
    h.nav.zoomBy(2);
    assert.ok(Math.abs(transformOf(h.outer).scale - 2) < 1e-9, 'reduced motion applies synchronously');
    delete document.documentElement.dataset.a11yMotion;

    document.documentElement.setAttribute('data-perf-ui', '');
    h.nav.fit();
    assert.equal(h.outer.style.transform, '', 'perf-ui fits synchronously');
  } finally {
    delete document.documentElement.dataset.a11yMotion;
    document.documentElement.removeAttribute('data-perf-ui');
    h.teardown();
    raf.restore();
  }
});

function touchPointer(target: Element, type: string, id: number, x: number, y: number, timeStamp: number): void {
  const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: id, pointerType: 'touch' });
  Object.defineProperty(e, 'timeStamp', { value: timeStamp });
  target.dispatchEvent(e);
}

test('single-finger pan flick when zoomed glides smoothly within pan bounds and cancels on pointerdown', () => {
  const raf = fakeRaf();
  const h = mount();
  try {
    h.nav.applyView({ scale: 2, x: -200, y: -150 });
    // Flick right at 2 px/ms over 32ms so projected throw (+280px) reaches tx = 80.
    touchPointer(h.stage, 'pointerdown', 1, 300, 250, 100);
    touchPointer(h.stage, 'pointermove', 1, 332, 250, 116);
    touchPointer(h.stage, 'pointermove', 1, 364, 250, 132);
    touchPointer(h.stage, 'pointerup', 1, 364, 250, 132);

    const onRelease = transformOf(h.outer);
    assert.equal(onRelease.tx, -136, 'holds release pose until first glide frame');
    assert.ok(h.nav.viewState().x > onRelease.tx, 'logical viewState projects ahead along the flick');
    assert.ok(h.nav.viewState().x <= 500, 'projected target respects upper pan bound');

    raf.tick(200);
    raf.tick(295); // midpoint of 190ms glide
    const midTx = transformOf(h.outer).tx;
    assert.ok(midTx > onRelease.tx && midTx < h.nav.viewState().x, 'glides smoothly mid-flight');

    // Touching down cancels the inertial glide at its current pose.
    touchPointer(h.stage, 'pointerdown', 2, 400, 250, 300);
    touchPointer(h.stage, 'pointerup', 2, 400, 250, 316);
    raf.tick(500);
    assert.ok(Math.abs(transformOf(h.outer).tx - midTx) < 1e-6, 'pointerdown cancels inertial glide in place');
  } finally { h.teardown(); raf.restore(); }
});

test('a 100ms pause before release stops single-finger pan in place without inertia', () => {
  const raf = fakeRaf();
  const h = mount();
  try {
    h.nav.applyView({ scale: 2, x: -200, y: -150 });
    touchPointer(h.stage, 'pointerdown', 1, 300, 250, 100);
    touchPointer(h.stage, 'pointermove', 1, 364, 250, 132);
    // Hold still for 100ms (> 80ms pause window) before releasing.
    touchPointer(h.stage, 'pointerup', 1, 364, 250, 232);

    const onRelease = transformOf(h.outer);
    assert.equal(onRelease.tx, -136);
    assert.equal(h.nav.viewState().x, -136, 'hold-to-stop suppresses inertial glide');
    raf.tick(300);
    raf.tick(500);
    assert.equal(transformOf(h.outer).tx, -136, 'stays in place across subsequent frames');
  } finally { h.teardown(); raf.restore(); }
});

test('ordinary tool two-finger pan clamps at the stage bounds', () => {
  const raf = fakeRaf();
  const h = mount(undefined, false);
  try {
    h.nav.applyView({ scale: 2, x: 490, y: -150 });
    touchPointer(h.stage, 'pointerdown', 1, 100, 100, 100);
    touchPointer(h.stage, 'pointerdown', 2, 100, 500, 100);
    touchPointer(h.stage, 'pointermove', 1, 120, 100, 116);
    touchPointer(h.stage, 'pointermove', 2, 120, 500, 116);
    touchPointer(h.stage, 'pointerup', 1, 120, 100, 132);
    touchPointer(h.stage, 'pointerup', 2, 120, 500, 132);
    assert.equal(h.nav.viewState().scale, 2);
    assert.equal(h.nav.viewState().x, 500);
  } finally { h.teardown(); raf.restore(); }
});

test('reduced motion suppresses the Design single-finger pan glide', () => {
  const raf = fakeRaf();
  const h = mount();
  try {
    // Reduced motion suppresses inertial glide.
    document.documentElement.dataset.a11yMotion = 'reduce';
    h.nav.applyView({ scale: 2, x: -200, y: -150 });
    touchPointer(h.stage, 'pointerdown', 2, 300, 250, 400);
    touchPointer(h.stage, 'pointermove', 2, 364, 250, 416);
    touchPointer(h.stage, 'pointerup', 2, 364, 250, 416);
    assert.equal(transformOf(h.outer).tx, -136, 'reduced motion does not jump or glide on release');
    assert.equal(h.nav.viewState().x, -136);
  } finally {
    delete document.documentElement.dataset.a11yMotion;
    h.teardown();
    raf.restore();
  }
});
