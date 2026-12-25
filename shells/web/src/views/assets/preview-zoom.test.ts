// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'CustomEvent', 'MouseEvent', 'AbortController', 'localStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { value: (dom.window as unknown as Record<string, unknown>)[key], configurable: true });
}
let resized: () => void = () => {};
let disconnected = false;
Object.defineProperty(globalThis, 'ResizeObserver', { value: class {
  constructor(callback: () => void) { resized = callback; disconnected = false; }
  observe() {}
  disconnect() { disconnected = true; }
}, configurable: true });
const { attachZoom, setCropModeActive } = await import('./shared.ts');

function mount() {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<div class="cat-zoom-stage"><img class="cat-thumb"></div><div class="cat-zoom-hud"></div>';
  document.body.append(dlg);
  const stage = dlg.querySelector<HTMLElement>('.cat-zoom-stage')!;
  const img = dlg.querySelector<HTMLImageElement>('img')!;
  let width = 440, height = 340;
  Object.defineProperties(stage, { clientWidth: { get: () => width }, clientHeight: { get: () => height } });
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width, height }) as DOMRect;
  Object.defineProperties(img, { naturalWidth: { value: 1000 }, naturalHeight: { value: 600 } });
  const dispose = attachZoom(dlg);
  const press = (type: string, id: number, x: number, y: number, at = 1000, pointerType = 'touch', target: Element = stage) => {
    const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.assign(e, { pointerId: id, pointerType });
    Object.defineProperty(e, 'timeStamp', { value: at });
    target.dispatchEvent(e);
    return e;
  };
  const tap = (at: number, x = 220, y = 170) => {
    press('pointerdown', 1, x, y, at);
    press('pointerup', 1, x, y, at + 20);
  };
  const fit = () => dlg.querySelector<HTMLButtonElement>('[data-zoomhud-nav="fit"]')!.click();
  const size = () => Number.parseFloat(img.style.width);
  // An offset of zero on the second axis may be left out of the written style.
  const pan = () => {
    const at = img.style.transform.match(/translate\(([-\d.]+)px(?:, ([-\d.]+)px)?\)/);
    return at ? [Number(at[1]), Number(at[2] ?? 0)] : undefined;
  };
  return { dlg, stage, img, press, tap, fit, size, pan, dispose,
    async resize(w: number, h: number) {
      width = w; height = h; resized();
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    },
    close() { dispose(); dlg.remove(); setCropModeActive(false); } };
}

test('pinch zoom holds the midpoint and hands off to one-finger pan without jumping', () => {
  const h = mount();
  try {
    h.press('pointerdown', 1, 120, 170);
    h.press('pointerdown', 2, 320, 170);
    h.press('pointermove', 1, 70, 170);
    h.press('pointermove', 2, 370, 170);
    assert.equal(h.size(), 600);
    assert.deepEqual(h.pan(), [0, 0]);
    h.press('pointerup', 1, 70, 170);
    h.press('pointermove', 2, 390, 185);
    assert.deepEqual(h.pan(), [20, 10], 'pan clamps to the visible vertical overflow');
    h.press('pointerup', 2, 390, 185);
    assert.equal(h.stage.classList.contains('is-panning'), false);
    h.fit();
    assert.equal(h.size(), 400);
    assert.deepEqual(h.pan(), [0, 0]);
  } finally { h.close(); }
});

test('double-tap zooms and fits once even when the browser synthesizes dblclick', () => {
  const h = mount();
  try {
    h.tap(1000); h.tap(1120);
    assert.equal(h.size(), 1000);
    h.press('dblclick', 0, 220, 170, 1141, 'mouse');
    assert.equal(h.size(), 1000, 'compatibility mouse event must not toggle back');
    h.tap(2000); h.tap(2120);
    assert.equal(h.size(), 400);
    h.press('dblclick', 0, 220, 170, 3000, 'mouse');
    assert.equal(h.size(), 1000, 'a real mouse double-click still works');
  } finally { h.close(); }
});

test('a single fitted swipe is unclaimed; long presses, moved taps and pinches are not double taps', () => {
  const h = mount();
  try {
    h.press('pointerdown', 1, 120, 170, 1000);
    assert.equal(h.press('pointermove', 1, 220, 170, 1050).defaultPrevented, false);
    h.press('pointerup', 1, 220, 170, 1100);
    h.tap(1200);
    assert.equal(h.size(), 400);
    h.press('pointerdown', 1, 220, 170, 2000);
    h.press('pointerup', 1, 220, 170, 2500);
    h.tap(2600);
    assert.equal(h.size(), 400);
    h.press('pointerdown', 1, 120, 170, 3000);
    h.press('pointerdown', 2, 320, 170, 3010);
    h.press('pointerup', 1, 120, 170, 3100);
    h.press('pointerup', 2, 320, 170, 3110);
    h.tap(3200);
    assert.equal(h.size(), 400);
  } finally { h.close(); }
});

test('crop ownership, interactive children and cancellation leave no stale drag', () => {
  const h = mount();
  try {
    h.tap(1000); h.tap(1120);
    h.press('pointerdown', 1, 220, 170);
    h.press('lostpointercapture', 1, 220, 170, 1200, 'touch', h.img);
    h.press('pointermove', 1, 240, 170);
    assert.deepEqual(h.pan(), [20, 0], 'a child losing capture does not cancel the stage');
    h.press('pointercancel', 1, 240, 170);
    h.press('pointermove', 1, 300, 170);
    assert.deepEqual(h.pan(), [20, 0]);
    const button = document.createElement('button'); h.stage.append(button);
    h.press('pointerdown', 3, 220, 170, 1400, 'touch', button);
    h.press('pointermove', 3, 250, 170);
    assert.deepEqual(h.pan(), [20, 0]);
    h.press('pointerdown', 1, 220, 170);
    setCropModeActive(true);
    h.press('pointermove', 1, 260, 170);
    setCropModeActive(false);
    h.press('pointermove', 1, 300, 170);
    assert.deepEqual(h.pan(), [20, 0]);
  } finally { h.close(); }
});

test('rotation refits the new viewport and disconnects observation when the inspector closes', async () => {
  const h = mount();
  try {
    h.tap(1000); h.tap(1120);
    await h.resize(340, 240);
    assert.equal(h.size(), 300);
    assert.deepEqual(h.pan(), [0, 0]);
    assert.equal(h.dlg.querySelector('.cat-zoom-pct'), null, 'Fit is not labelled as actual 100%');
    assert.deepEqual([...h.dlg.querySelectorAll('[data-zoomhud-nav]')].map(el => el.getAttribute('data-zoomhud-nav')), ['out', 'fit', 'in']);
    const pendingResize = h.resize(540, 340);
    h.dispose();
    await pendingResize;
    assert.equal(h.size(), 300, 'closing cancels the pending refit');
    assert.equal(disconnected, true);
    h.tap(3000); h.tap(3120);
    assert.equal(h.size(), 300);
  } finally { h.close(); }
});
