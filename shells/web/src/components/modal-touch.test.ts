// SPDX-License-Identifier: MPL-2.0
/**
 * Mobile bottom-sheet dialog swipe-down-to-dismiss (components/modal.ts).
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/modal-touch.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/p' });
for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent']) {
  const value = (dom.window as unknown as Record<string, unknown>)[key];
  if (value) (globalThis as Record<string, unknown>)[key] = value;
}
globalThis.history = dom.window.history as unknown as typeof globalThis.history;
globalThis.location = dom.window.location as unknown as typeof globalThis.location;

let viewportWidth = 390;
let viewportHeight = 844;
Object.defineProperty(dom.window, 'innerWidth', { configurable: true, get: () => viewportWidth });
Object.defineProperty(dom.window, 'innerHeight', { configurable: true, get: () => viewportHeight });

const mql = (query: string) => ({
  matches: /max-width:\s*640px/.test(query) ? viewportWidth <= 640 : false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
});
(dom.window as unknown as { matchMedia: typeof mql }).matchMedia = mql;
(globalThis as Record<string, unknown>).matchMedia = mql;

const dialogProto = dom.window.HTMLDialogElement.prototype as unknown as Record<string, unknown>;
dialogProto.showModal = function showModal(this: { open: boolean }): void { this.open = true; };
dialogProto.close = function close(this: { open: boolean }): void { this.open = false; };

const { mountModal } = await import('./modal.ts');

function touchEvent(type: string, x: number, y: number, timeStamp: number): Event {
  const ev = new dom.window.Event(type, { bubbles: true, cancelable: true });
  const touch = { clientX: x, clientY: y };
  Object.defineProperty(ev, 'touches', { value: type === 'touchend' || type === 'touchcancel' ? [] : [touch] });
  Object.defineProperty(ev, 'changedTouches', { value: [touch] });
  Object.defineProperty(ev, 'timeStamp', { value: timeStamp });
  return ev;
}

function rect(top: number, height: number): DOMRect {
  return {
    top,
    bottom: top + height,
    left: 0,
    right: viewportWidth,
    width: viewportWidth,
    height,
    x: 0,
    y: top,
    toJSON() { return this; },
  } as DOMRect;
}

function openBottomSheet(html = '<div class="body"><p>Hello</p></div>', opts: { dismissOnBackdrop?: boolean; top?: number; height?: number } = {}) {
  const closed: unknown[] = [];
  const handle = mountModal<string>(html, {
    className: 'modal',
    backStack: false,
    cancelValue: 'dismissed',
    dismissOnBackdrop: opts.dismissOnBackdrop,
    onClose: (r) => closed.push(r),
  });
  const top = opts.top ?? 484;
  const height = opts.height ?? 360;
  handle.el.getBoundingClientRect = () => rect(top, height);
  return { handle, closed };
}

test('downward flick on a phone bottom-sheet modal dismisses with cancelValue', () => {
  viewportWidth = 390;
  viewportHeight = 844;
  const { handle, closed } = openBottomSheet();
  try {
    const p = handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    const move = touchEvent('touchmove', 184, 590, 160);
    p.dispatchEvent(move);
    assert.equal(handle.el.dataset.sheetDragging, '1', 'transitions are suppressed while dragging');
    assert.equal(handle.el.style.transform, 'translateY(70px)', 'sheet follows the finger 1:1 downward');
    assert.equal(move.defaultPrevented, true, 'gesture claims scroll once vertical-locked');
    p.dispatchEvent(touchEvent('touchend', 184, 590, 160));
    assert.deepEqual(closed, ['dismissed']);
    assert.equal(handle.el.isConnected, false);
  } finally { handle.close(); }
});

test('slow drag past threshold dismisses, while short drag with pause snaps back', () => {
  viewportWidth = 390;
  viewportHeight = 844;
  const short = openBottomSheet();
  try {
    const p = short.handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    p.dispatchEvent(touchEvent('touchmove', 180, 570, 200));
    // Hold 120ms (> 90ms) so velocity resets; 50px < 108px threshold -> snaps back.
    p.dispatchEvent(touchEvent('touchend', 180, 570, 320));
    assert.deepEqual(short.closed, []);
    assert.equal(short.handle.el.open, true);
    assert.equal(short.handle.el.dataset.sheetDragging, undefined);
    assert.equal(short.handle.el.style.transform, '');
  } finally { short.handle.close(); }

  const far = openBottomSheet();
  try {
    const p = far.handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    p.dispatchEvent(touchEvent('touchmove', 180, 640, 200));
    // Hold 120ms so velocity resets; 120px >= 108px (360 * 0.3) -> dismisses.
    p.dispatchEvent(touchEvent('touchend', 180, 640, 320));
    assert.deepEqual(far.closed, ['dismissed']);
  } finally { far.handle.close(); }
});

test('upward, horizontal, scrolled-ancestor, control-target, and non-bottom-sheet swipes are ignored', () => {
  viewportWidth = 390;
  viewportHeight = 844;

  // 1. Upward swipe does not drag or dismiss.
  const up = openBottomSheet();
  try {
    const p = up.handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    p.dispatchEvent(touchEvent('touchmove', 180, 440, 150));
    assert.equal(up.handle.el.dataset.sheetDragging, undefined);
    assert.equal(up.handle.el.style.transform, '');
    p.dispatchEvent(touchEvent('touchend', 180, 440, 150));
    assert.deepEqual(up.closed, []);
  } finally { up.handle.close(); }

  // 2. Horizontal-dominant swipe cancels tracking and does not dismiss.
  const horiz = openBottomSheet();
  try {
    const p = horiz.handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    p.dispatchEvent(touchEvent('touchmove', 240, 535, 140));
    p.dispatchEvent(touchEvent('touchmove', 240, 660, 180));
    assert.equal(horiz.handle.el.dataset.sheetDragging, undefined);
    p.dispatchEvent(touchEvent('touchend', 240, 660, 180));
    assert.deepEqual(horiz.closed, []);
  } finally { horiz.handle.close(); }

  // 3. Scrolled ancestor inside the dialog blocks swipe-to-dismiss.
  const scrolled = openBottomSheet('<div class="list"><p>Row</p></div>');
  try {
    const list = scrolled.handle.el.querySelector<HTMLElement>('.list')!;
    list.scrollTop = 24;
    const p = list.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    p.dispatchEvent(touchEvent('touchmove', 180, 660, 150));
    p.dispatchEvent(touchEvent('touchend', 180, 660, 150));
    assert.deepEqual(scrolled.closed, []);
  } finally { scrolled.handle.close(); }

  // 4. Touch starting on an interactive control (input / slider) is ignored.
  const ctrl = openBottomSheet('<input type="text" /><div class="custom-slider"></div>');
  try {
    const input = ctrl.handle.el.querySelector('input')!;
    input.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    input.dispatchEvent(touchEvent('touchmove', 180, 660, 150));
    input.dispatchEvent(touchEvent('touchend', 180, 660, 150));
    assert.deepEqual(ctrl.closed, []);
  } finally { ctrl.handle.close(); }

  // 5. Centered dialog (bottom well above vh - 32) is ignored.
  const centered = openBottomSheet('<p>Center</p>', { top: 200, height: 260 });
  try {
    const p = centered.handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 300, 100));
    p.dispatchEvent(touchEvent('touchmove', 180, 460, 150));
    p.dispatchEvent(touchEvent('touchend', 180, 460, 150));
    assert.deepEqual(centered.closed, []);
  } finally { centered.handle.close(); }

  // 6. dismissOnBackdrop: false disables swipe-to-dismiss unless swipeToDismiss: true.
  const locked = openBottomSheet('<p>Locked</p>', { dismissOnBackdrop: false });
  try {
    const p = locked.handle.el.querySelector('p')!;
    p.dispatchEvent(touchEvent('touchstart', 180, 520, 100));
    p.dispatchEvent(touchEvent('touchmove', 180, 660, 150));
    p.dispatchEvent(touchEvent('touchend', 180, 660, 150));
    assert.deepEqual(locked.closed, []);
  } finally { locked.handle.close(); }
});

test('swipeToDismiss: true drags an inner .tmpl-chooser-panel and invokes onEscape', () => {
  viewportWidth = 390;
  viewportHeight = 844;
  let escaped = 0;
  const handle = mountModal('<div class="tmpl-chooser-panel"><header><h2>Start Filter</h2></header></div>', {
    className: 'modal-overlay tmpl-chooser-dialog',
    backStack: false,
    dismissOnBackdrop: false,
    swipeToDismiss: true,
    onEscape: () => { escaped++; handle.close(); },
  });
  try {
    const panel = handle.el.querySelector<HTMLElement>('.tmpl-chooser-panel')!;
    panel.getBoundingClientRect = () => rect(8, 828);
    const h2 = panel.querySelector('h2')!;
    h2.dispatchEvent(touchEvent('touchstart', 120, 28, 100));
    h2.dispatchEvent(touchEvent('touchmove', 120, 110, 150));
    assert.equal(panel.dataset.sheetDragging, '1');
    assert.equal(panel.style.transform, 'translateY(82px)');
    h2.dispatchEvent(touchEvent('touchend', 120, 110, 150));
    assert.equal(escaped, 1);
  } finally { handle.close(); }
});
