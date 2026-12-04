// SPDX-License-Identifier: MPL-2.0
/**
 * The shared drop-down sheet driver (lib/mobile-sheet.ts) behind a tool's inputs on a
 * phone and Design's phone panel: the `inset` a sheet that hangs below a bar reads, the
 * grip's expanded state, and the grip's keyboard activation.
 *
 * Run directly: node --import ./tests/css-stub.mjs --test shells/web/src/lib/mobile-sheet.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Event', 'MouseEvent', 'PointerEvent']) {
  const value = (dom.window as unknown as Record<string, unknown>)[key];
  if (value) (globalThis as Record<string, unknown>)[key] = value;
}
// The phone layout: a narrow window. jsdom has no layout, so heights are stubbed.
Object.defineProperty(dom.window, 'innerWidth', { configurable: true, value: 390 });
Object.defineProperty(dom.window, 'innerHeight', { configurable: true, value: 844 });
const mql = (query: string) => ({ matches: /max-width/.test(query), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
(dom.window as unknown as { matchMedia: typeof mql }).matchMedia = mql;
(globalThis as Record<string, unknown>).matchMedia = mql;
if (!(dom.window as unknown as { PointerEvent?: unknown }).PointerEvent) (globalThis as Record<string, unknown>).PointerEvent = dom.window.MouseEvent;

const { setupMobileSheet } = await import('./mobile-sheet.ts');

const rect = (top: number, height: number): DOMRect => ({ top, height, bottom: top + height, left: 0, right: 390, width: 390, x: 0, y: top, toJSON() { return this; } } as DOMRect);

function fixture(inset = 0, opts: { initial?: 'peek' | 'half' | 'full'; anchor?: 'top' | 'bottom' } = {}) {
  const layout = document.createElement('div');
  const sheet = document.createElement('div');
  const head = document.createElement('div');
  head.className = 'sidebar-header';
  sheet.append(head);
  const grip = document.createElement('button');
  layout.append(sheet, grip);
  document.body.append(layout);
  let height = 300;
  let top = inset;
  sheet.getBoundingClientRect = () => rect(top, height);
  head.getBoundingClientRect = () => rect(top, 52);
  grip.setPointerCapture = () => {};
  const changes: Array<string | undefined> = [];
  const handle = setupMobileSheet(layout, sheet, grip, {
    initial: opts.initial ?? 'peek',
    anchor: opts.anchor ?? 'top',
    inset: () => inset,
    onChange: (s) => changes.push(s),
  });
  return {
    layout,
    sheet,
    grip,
    handle,
    changes,
    setHeight: (h: number) => { height = h; },
    setRect: (t: number, h: number) => { top = t; height = h; },
  };
}

function pointerEvent(type: string, clientY: number, timeStamp: number): PointerEvent {
  const ev = new PointerEvent(type, { clientY, bubbles: true });
  Object.defineProperty(ev, 'timeStamp', { value: timeStamp });
  return ev;
}

test('a sheet that hangs below a bar measures its stops from the anchor edge', () => {
  const f = fixture(58);
  try {
    // The peek is the head strip plus the bar it hangs from, so the CSS stop for the peek
    // puts the sheet's edge under the strip, not 58px short of the strip's foot.
    assert.equal(f.layout.style.getPropertyValue('--peek-h'), `${52 + 58}px`);
    // A drag starts from the edge's distance from the anchor: the box (300) plus the bar.
    f.setHeight(300);
    f.grip.dispatchEvent(new PointerEvent('pointerdown', { clientY: 400, bubbles: true }));
    f.grip.dispatchEvent(new PointerEvent('pointermove', { clientY: 450, bubbles: true }));
    assert.equal(f.layout.style.getPropertyValue('--sheet-h'), `${300 + 58 + 50}px`);
    f.grip.dispatchEvent(new PointerEvent('pointerup', { clientY: 450, bubbles: true }));
  } finally { f.handle.teardown(); f.layout.remove(); }
});

test('without an inset nothing changes for a tool\'s sheet', () => {
  const f = fixture(0);
  try {
    assert.equal(f.layout.style.getPropertyValue('--peek-h'), '52px');
    f.grip.dispatchEvent(new PointerEvent('pointerdown', { clientY: 300, bubbles: true }));
    f.grip.dispatchEvent(new PointerEvent('pointermove', { clientY: 340, bubbles: true }));
    assert.equal(f.layout.style.getPropertyValue('--sheet-h'), '340px');
    f.grip.dispatchEvent(new PointerEvent('pointerup', { clientY: 340, bubbles: true }));
  } finally { f.handle.teardown(); f.layout.remove(); }
});

test('the grip says whether the sheet is open past its first stop, and the keyboard steps it', () => {
  const f = fixture(0);
  try {
    assert.equal(f.grip.getAttribute('aria-expanded'), 'false', 'at the peek');
    // Enter or Space on a button is a click with no pointer behind it (detail 0).
    f.grip.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    assert.equal(f.layout.getAttribute('data-sheet'), 'half');
    assert.equal(f.grip.getAttribute('aria-expanded'), 'true');
    f.grip.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    assert.equal(f.layout.getAttribute('data-sheet'), 'full');
    f.grip.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    assert.equal(f.layout.getAttribute('data-sheet'), 'half', 'and back, with the tap\'s bounce');
    // A pointer's own click (detail 1) is the drag handle's to answer, not this one's.
    f.grip.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    assert.equal(f.layout.getAttribute('data-sheet'), 'half');
    assert.deepEqual(f.changes, ['half', 'full', 'half']);
  } finally {
    f.handle.teardown();
    assert.equal(f.grip.hasAttribute('aria-expanded'), false, 'teardown takes the state off');
    f.layout.remove();
  }
});

test('gentle flick steps one stop in both directions (full -> half -> peek and peek -> half -> full)', () => {
  const f = fixture(0, { initial: 'full' });
  try {
    // Sheet stays visually near the bottom (dividerY = 700 > 2/3 of 844), so
    // positional thirds alone would snap back to full. A gentle upward flick
    // (80px in 100ms = 0.8 px/ms < 1.35) must step one stop to half.
    f.setRect(0, 700);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 700, 100));
    f.grip.dispatchEvent(pointerEvent('pointermove', 620, 200));
    f.grip.dispatchEvent(pointerEvent('pointerup', 620, 200));
    assert.equal(f.handle.state(), 'half');

    // Another gentle upward flick from half steps to peek.
    f.setRect(0, 420);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 420, 300));
    f.grip.dispatchEvent(pointerEvent('pointermove', 340, 400));
    f.grip.dispatchEvent(pointerEvent('pointerup', 340, 400));
    assert.equal(f.handle.state(), 'peek');

    // Gentle downward flick from peek steps to half (even while dividerY stays in the top third).
    f.setRect(0, 120);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 120, 500));
    f.grip.dispatchEvent(pointerEvent('pointermove', 200, 600));
    f.grip.dispatchEvent(pointerEvent('pointerup', 200, 600));
    assert.equal(f.handle.state(), 'half');

    // Gentle downward flick from half steps to full.
    f.setRect(0, 420);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 420, 700));
    f.grip.dispatchEvent(pointerEvent('pointermove', 500, 800));
    f.grip.dispatchEvent(pointerEvent('pointerup', 500, 800));
    assert.equal(f.handle.state(), 'full');
  } finally { f.handle.teardown(); f.layout.remove(); }
});

test('fast throw jumps straight between full and peek', () => {
  const f = fixture(0, { initial: 'full' });
  try {
    // 160px in 100ms = 1.6 px/ms >= 1.35 -> jumps straight from full to peek.
    f.setRect(0, 700);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 700, 100));
    f.grip.dispatchEvent(pointerEvent('pointermove', 540, 200));
    f.grip.dispatchEvent(pointerEvent('pointerup', 540, 200));
    assert.equal(f.handle.state(), 'peek');

    // Fast throw downward (160px in 100ms) jumps straight from peek to full.
    f.setRect(0, 120);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 120, 300));
    f.grip.dispatchEvent(pointerEvent('pointermove', 280, 400));
    f.grip.dispatchEvent(pointerEvent('pointerup', 280, 400));
    assert.equal(f.handle.state(), 'full');
  } finally { f.handle.teardown(); f.layout.remove(); }
});

test('holding still for 100ms before release cancels flick velocity and uses positional thirds', () => {
  const f = fixture(0, { initial: 'full' });
  try {
    // Fast upward move, then held for 100ms (> 90ms) while dividerY remains in the bottom third (700 > 562).
    f.setRect(0, 700);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 700, 100));
    f.grip.dispatchEvent(pointerEvent('pointermove', 580, 160));
    f.grip.dispatchEvent(pointerEvent('pointerup', 580, 260));
    assert.equal(f.handle.state(), 'full', 'stale velocity resets after 90ms hold and falls back to positional thirds');
  } finally { f.handle.teardown(); f.layout.remove(); }
});

test('bottom-anchored sheet flips flick direction for both gentle flicks and fast throws', () => {
  const f = fixture(0, { initial: 'peek', anchor: 'bottom' });
  try {
    // Bottom-anchored: dragging UP (dy < 0) grows the sheet toward full.
    f.setRect(720, 124);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 720, 100));
    f.grip.dispatchEvent(pointerEvent('pointermove', 640, 200));
    f.grip.dispatchEvent(pointerEvent('pointerup', 640, 200));
    assert.equal(f.handle.state(), 'half', 'gentle upward flick grows bottom sheet by one stop');

    // Fast upward throw from peek jumps straight to full.
    f.handle.setState('peek');
    f.setRect(720, 124);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 720, 300));
    f.grip.dispatchEvent(pointerEvent('pointermove', 560, 400));
    f.grip.dispatchEvent(pointerEvent('pointerup', 560, 400));
    assert.equal(f.handle.state(), 'full', 'fast upward throw jumps bottom sheet to full');

    // Gentle downward flick shrinks bottom sheet by one stop (full -> half).
    f.setRect(100, 744);
    f.grip.dispatchEvent(pointerEvent('pointerdown', 100, 500));
    f.grip.dispatchEvent(pointerEvent('pointermove', 180, 600));
    f.grip.dispatchEvent(pointerEvent('pointerup', 180, 600));
    assert.equal(f.handle.state(), 'half', 'gentle downward flick shrinks bottom sheet by one stop');
  } finally { f.handle.teardown(); f.layout.remove(); }
});
