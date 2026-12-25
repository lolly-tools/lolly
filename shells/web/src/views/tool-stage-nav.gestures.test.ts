// SPDX-License-Identifier: MPL-2.0
/**
 * Gesture ownership on the stage (lib/stage-gestures.ts): a press that starts inside an
 * element marked `data-stage-gestures="own"` is not tracked for the stage's pan or
 * pinch, and a plain wheel over it is left alone, while Ctrl or Cmd with the wheel still
 * zooms the stage. Everything else on the stage pans and pinches as before.
 *
 * Driven through real pointer and wheel events against the real controller in jsdom
 * (see tool-stage-nav.keys.test.ts for why jsdom's zero rects are fine here).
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

function mount(editorLayout = false) {
  const stage = document.createElement('div');
  const outer = document.createElement('div');
  const canvas = document.createElement('div');
  const owned = document.createElement('canvas');
  owned.setAttribute('data-stage-gestures', 'own');
  const plain = document.createElement('div');
  canvas.append(owned, plain);
  outer.appendChild(canvas);
  stage.appendChild(outer);
  document.body.appendChild(stage);
  const nav = setupStageNav(stage, outer, canvas, 800, null, undefined, { editorLayout });
  return { stage, outer, owned, plain, nav, teardown() { nav.destroy(); stage.remove(); } };
}

/** jsdom has no PointerEvent; a MouseEvent carrying the pointer fields is what the handlers read. */
function pointer(target: Element, type: string, id: number, x: number, y: number, pointerType = 'touch', button = 0, timeStamp?: number): void {
  const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button });
  Object.assign(e, { pointerId: id, pointerType });
  if (timeStamp !== undefined) Object.defineProperty(e, 'timeStamp', { value: timeStamp });
  target.dispatchEvent(e);
}

function transformOf(outer: HTMLElement): { scale: number; tx: number; ty: number } {
  const t = outer.style.transform;
  if (!t) return { scale: 1, tx: 0, ty: 0 };
  const s = t.match(/scale\(([\d.e+-]+)\)/);
  const p = t.match(/translate\(([\d.e+-]+)px(?:,\s*([\d.e+-]+)px)?\)/);
  return { scale: s ? Number(s[1]) : 1, tx: p ? Number(p[1]) : 0, ty: p ? Number(p[2] ?? 0) : 0 };
}

function mountSized(editorLayout = false) {
  const h = mount(editorLayout);
  const rect = (x: number, y: number, w: number, hgt: number): DOMRect =>
    ({ x, y, left: x, top: y, right: x + w, bottom: y + hgt, width: w, height: hgt, toJSON: () => ({}) }) as DOMRect;
  h.stage.getBoundingClientRect = () => rect(0, 0, 1000, 700);
  Object.defineProperty(h.outer, 'offsetWidth', { value: 1000, configurable: true });
  Object.defineProperty(h.outer, 'offsetHeight', { value: 500, configurable: true });
  h.outer.getBoundingClientRect = () => {
    const { scale, tx, ty } = transformOf(h.outer);
    return rect(tx, ty, 1000 * scale, 500 * scale);
  };
  const canvas = h.outer.firstElementChild as HTMLElement;
  canvas.getBoundingClientRect = () => {
    const { scale } = transformOf(h.outer);
    return rect(0, 0, 800 * scale, 500 * scale);
  };
  return h;
}

function tap(target: Element, id: number, x: number, y: number, at: number): void {
  pointer(target, 'pointerdown', id, x, y, 'touch', 0, at);
  pointer(target, 'pointerup', id, x, y, 'touch', 0, at + 16);
}

function pinch(target: Element): void {
  pointer(target, 'pointerdown', 1, 100, 100);
  pointer(target, 'pointerdown', 2, 200, 100);
  pointer(target, 'pointermove', 1, 60, 100);
  pointer(target, 'pointermove', 2, 240, 100);
  pointer(target, 'pointerup', 1, 60, 100);
  pointer(target, 'pointerup', 2, 240, 100);
}

test('a pinch on an element that owns its gestures leaves the stage view alone', () => {
  const h = mount();
  try {
    pinch(h.owned);
    assert.equal(h.outer.style.transform, '', 'no stage zoom');
    assert.equal(h.nav.isZoomed(), false);
  } finally { h.teardown(); }
});

test('a pinch anywhere else on the stage still zooms the view', () => {
  const h = mount();
  try {
    // The fingers stay down so the settle-at-fit on release cannot clear the transform.
    pointer(h.plain, 'pointerdown', 1, 100, 100);
    pointer(h.plain, 'pointerdown', 2, 200, 100);
    pointer(h.plain, 'pointermove', 1, 40, 100);
    pointer(h.plain, 'pointermove', 2, 260, 100);
    assert.match(h.outer.style.transform, /scale\(/, 'the stage zoomed');
  } finally { h.teardown(); }
});

test('a plain wheel over an owning element is left to it; Ctrl or Cmd still zooms the stage', () => {
  const h = mount();
  try {
    // Zoomed first, so a plain wheel anywhere else would pan.
    h.nav.zoomBy(2);
    const before = h.outer.style.transform;
    const plain = new dom.window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 });
    h.owned.dispatchEvent(plain);
    assert.equal(plain.defaultPrevented, false, 'the stage did not claim it');
    assert.equal(h.outer.style.transform, before, 'no pan');
    const elsewhere = new dom.window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 });
    h.plain.dispatchEvent(elsewhere);
    assert.equal(elsewhere.defaultPrevented, true, 'a wheel elsewhere pans the zoomed stage');
    const zoom = new dom.window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -40, ctrlKey: true });
    h.owned.dispatchEvent(zoom);
    assert.equal(zoom.defaultPrevented, true, 'Ctrl with the wheel is the stage zoom, over any element');
  } finally { h.teardown(); }
});

test('a middle-button drag on an owning element does not pan the stage', () => {
  const h = mount();
  try {
    pointer(h.owned, 'pointerdown', 7, 100, 100, 'mouse', 1);
    pointer(h.owned, 'pointermove', 7, 160, 140, 'mouse', 1);
    assert.equal(h.outer.style.transform, '');
    assert.equal(h.stage.classList.contains('is-grabbing'), false);
  } finally { h.teardown(); }
});

test('two-finger pan at scale 1 preserves translation on release instead of resetting', () => {
  const h = mountSized();
  try {
    // Vertical finger pair (200px apart) moving in 10px horizontal steps stays inside PINCH_DEADZONE (2%).
    pointer(h.plain, 'pointerdown', 1, 200, 200, 'touch', 0, 100);
    pointer(h.plain, 'pointerdown', 2, 200, 400, 'touch', 0, 100);
    for (let step = 1; step <= 8; step++) {
      const x = 200 + step * 10;
      pointer(h.plain, 'pointermove', 1, x, 200, 'touch', 0, 100 + step * 16);
      pointer(h.plain, 'pointermove', 2, x, 400, 'touch', 0, 100 + step * 16);
    }
    pointer(h.plain, 'pointerup', 1, 280, 200, 'touch', 0, 240);
    pointer(h.plain, 'pointerup', 2, 280, 400, 'touch', 0, 240);
    const pose = transformOf(h.outer);
    assert.equal(pose.scale, 1, 'scale stays at 1 when finger spread stays inside the deadzone');
    assert.equal(pose.tx, 80, 'horizontal two-finger pan survives release');
    assert.equal(pose.ty, 0, 'vertical translation remains unchanged');
    assert.equal(h.nav.isZoomed(), true, 'panned view remains active after release');
  } finally { h.teardown(); }
});

test('ordinary tools reserve one-finger drag and taps for input even when zoomed', () => {
  const h = mountSized();
  try {
    tap(h.plain, 1, 300, 200, 100);
    tap(h.plain, 2, 305, 204, 220);
    assert.equal(h.nav.viewState().scale, 1);
    pinch(h.plain);
    const before = h.nav.viewState();
    assert.ok(before.scale > 1);
    pointer(h.plain, 'pointerdown', 3, 100, 100);
    pointer(h.plain, 'pointermove', 3, 200, 180);
    pointer(h.plain, 'pointerup', 3, 200, 180);
    assert.deepEqual(h.nav.viewState(), before);
  } finally { h.teardown(); }
});

test('lifting one finger does not turn ordinary tool navigation into a one-finger drag', () => {
  const h = mountSized();
  try {
    pointer(h.plain, 'pointerdown', 1, 100, 100);
    pointer(h.plain, 'pointerdown', 2, 200, 100);
    pointer(h.plain, 'pointermove', 2, 260, 100);
    pointer(h.plain, 'pointerup', 2, 260, 100);
    const before = h.nav.viewState();
    assert.ok(before.scale > 1);
    pointer(h.plain, 'pointermove', 1, 200, 180);
    pointer(h.plain, 'pointerup', 1, 200, 180);
    assert.deepEqual(h.nav.viewState(), before);
  } finally { h.teardown(); }
});

test('double-tap at Fit zooms in 2x about the tapped point and a second double-tap returns to Fit', () => {
  const h = mountSized(true);
  try {
    tap(h.plain, 1, 300, 200, 100);
    tap(h.plain, 2, 305, 204, 240);
    const zoomed = transformOf(h.outer);
    assert.equal(zoomed.scale, 2, 'double-tap at Fit zooms in to 2x');
    assert.equal(zoomed.tx, -305, 'zoom-in pins the tapped x coordinate');
    assert.equal(zoomed.ty, -204, 'zoom-in pins the tapped y coordinate');
    assert.equal(h.nav.isUserZoomed(), true, 'double-tap zoom marks the view as user zoomed');

    tap(h.plain, 3, 305, 204, 500);
    tap(h.plain, 4, 305, 204, 620);
    assert.equal(h.outer.style.transform, '', 'second double-tap returns to Fit');
    assert.equal(h.nav.isZoomed(), false);
  } finally { h.teardown(); }
});

test('two taps 200px apart or a drag followed by a tap do not trigger double-tap zoom', () => {
  const h = mountSized(true);
  try {
    tap(h.plain, 1, 100, 200, 100);
    tap(h.plain, 2, 300, 200, 220);
    assert.equal(h.outer.style.transform, '', 'distant taps do not trigger double-tap');

    // Drag 200px then tap near the lift point within 300ms.
    pointer(h.plain, 'pointerdown', 3, 100, 100, 'touch', 0, 500);
    pointer(h.plain, 'pointermove', 3, 300, 100, 'touch', 0, 540);
    pointer(h.plain, 'pointerup', 3, 300, 100, 'touch', 0, 560);
    tap(h.plain, 4, 300, 100, 620);
    assert.equal(h.outer.style.transform, '', 'a drag followed by a tap does not trigger double-tap');
  } finally { h.teardown(); }
});

test('fc-touch-tap supports bidirectional double-tap and defaults omitted coordinates to stage centre', () => {
  const h = mountSized(true);
  try {
    h.stage.dispatchEvent(new dom.window.CustomEvent('fc-touch-tap', { detail: { at: 100 } }));
    h.stage.dispatchEvent(new dom.window.CustomEvent('fc-touch-tap', { detail: { at: 220 } }));
    const zoomed = transformOf(h.outer);
    assert.equal(zoomed.scale, 2, 'fc-touch-tap double-tap zooms to 2x');
    assert.equal(zoomed.tx, -500, 'defaults x anchor to stage centre (500)');
    assert.equal(zoomed.ty, -350, 'defaults y anchor to stage centre (350)');

    h.stage.dispatchEvent(new dom.window.CustomEvent('fc-touch-tap', { detail: { at: 500 } }));
    h.stage.dispatchEvent(new dom.window.CustomEvent('fc-touch-tap', { detail: { at: 620 } }));
    assert.equal(h.outer.style.transform, '', 'second fc-touch-tap double-tap returns to Fit');
  } finally { h.teardown(); }
});
