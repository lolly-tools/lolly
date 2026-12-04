// SPDX-License-Identifier: MPL-2.0
/**
 * Touch gestures for Lolly Design (`free-canvas`):
 *  1. Single-finger stationary touch hold (460ms, <= 10px) cancels pending gestures,
 *     selects an unselected hit box, opens the context menu, and swallows the lift's
 *     pointerup and synthetic click so the menu stays open.
 *  2. Moving past 10px, landing a second finger, or receiving a native contextmenu
 *     event before 460ms cancels the long-press timer without opening the menu.
 *  3. Two clean single-finger touch taps within 300ms and 28px on the same box start
 *     text editing once, and a trailing synthetic dblclick within 350ms is ignored.
 *  4. Empty-stage touch taps released from a grab zone dispatch `fc-touch-tap` with
 *     `{ at, x, y }` coordinates.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import type { Box } from '../free-canvas-math.ts';
import type { FcCtx } from './context.ts';
import {
  clearTouchHold,
  onDblClick,
  onStageTouchDown,
  onStageTouchMove,
  onStageTouchUp,
} from './gestures.ts';
import { dropPress, pressZone } from './zones.ts';

const dom = new JSDOM('<!DOCTYPE html><body></body>');
const W = dom.window as unknown as typeof globalThis & {
  MouseEvent: typeof MouseEvent;
  CustomEvent: typeof CustomEvent;
};
for (const k of ['window', 'document', 'HTMLElement', 'Element', 'Event', 'MouseEvent', 'CustomEvent', 'Node']) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
(globalThis as Record<string, unknown>).requestAnimationFrame = () => 1;
(globalThis as Record<string, unknown>).cancelAnimationFrame = () => {};

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left, top, width, height,
    right: left + width, bottom: top + height,
    x: left, y: top,
    toJSON() { return this; },
  } as DOMRect;
}

function touchPointer(
  type: string,
  x: number,
  y: number,
  opts: { pointerId?: number; pointerType?: string; timeStamp?: number } = {}
): PointerEvent {
  const e = new W.MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.defineProperty(e, 'pointerId', { value: opts.pointerId ?? 1 });
  Object.defineProperty(e, 'pointerType', { value: opts.pointerType ?? 'touch' });
  Object.defineProperty(e, 'timeStamp', { value: opts.timeStamp ?? 0 });
  Object.defineProperty(e, 'buttons', { value: type === 'pointerup' || type === 'pointercancel' ? 0 : 1 });
  return e as unknown as PointerEvent;
}

interface Harness {
  fc: FcCtx;
  stageEl: HTMLElement;
  canvasEl: HTMLElement;
  contextCalls: Array<{ x: number; y: number; solo: boolean }>;
  textEditCalls: Array<{ id: string; point?: { x: number; y: number } }>;
  dropPressCount: number;
  cleanup(): void;
}

function makeHarness(boxes: Box[], selection: string[] = []): Harness {
  const viewEl = dom.window.document.createElement('div');
  const stageEl = dom.window.document.createElement('div');
  const canvasEl = dom.window.document.createElement('div');
  const rubber = dom.window.document.createElement('div');
  const guidesEl = dom.window.document.createElement('div');
  stageEl.appendChild(canvasEl);
  viewEl.appendChild(stageEl);
  dom.window.document.body.appendChild(viewEl);
  viewEl.getBoundingClientRect = () => rect(0, 0, 1000, 1000);
  stageEl.getBoundingClientRect = () => rect(0, 0, 1000, 1000);
  canvasEl.getBoundingClientRect = () => rect(0, 0, 1000, 1000);
  (canvasEl as HTMLElement & { setPointerCapture: (id: number) => void }).setPointerCapture = () => {};
  (canvasEl as HTMLElement & { releasePointerCapture: (id: number) => void }).releasePointerCapture = () => {};

  const contextCalls: Array<{ x: number; y: number; solo: boolean }> = [];
  const textEditCalls: Array<{ id: string; point?: { x: number; y: number } }> = [];
  const harness: Harness = {
    fc: null as unknown as FcCtx,
    stageEl,
    canvasEl,
    contextCalls,
    textEditCalls,
    dropPressCount: 0,
    cleanup() {
      clearTouchHold(harness.fc);
      viewEl.remove();
    },
  };

  const fc = {
    viewEl,
    stageEl,
    canvasEl,
    rubber,
    guidesEl,
    runtime: {},
    chromeKey: 'test',
    chromeNodes: {
      outlines: [],
      outlinePath: null,
      groupOutline: null,
      handles: [dom.window.document.createElement('div')],
      stem: null,
      rot: null,
    },
    nodeToolActive: false,
    textPathDrawing: false,
    gradEdit: null,
    spacePan: false,
    cfg: {
      idField: 'id', xField: 'x', yField: 'y', wField: 'w', hField: 'h',
      rotationField: 'rot', textField: 'text', kindField: 'kind',
    },
    vectorCfg: null,
    frameCfg: null,
    opts: { canEdit: () => true },
    mode: 'select',
    scaleContent: false,
    largeGrab: false,
    disposed: false,
    editing: null,
    penDraft: null,
    penEdit: null,
    armedKind: null,
    gesture: null,
    liveRects: new Map(),
    gestureKeysOff: null,
    moveRaf: 0,
    pendingMove: null,
    ctxSelKey: null,
    ctxFrozen: null,
    ctxBlockers: null,
    selection: new Set(selection),
    touchPts: new Map(),
    TWO_TAP_MS: 500,
    TWO_TAP_SLOP: 14,
    twoTapStart: 0,
    twoTapDone: false,
    stage: {
      clientToNative: (x: number, y: number) => ({ x, y }),
      metrics: () => ({ cr: rect(0, 0, 1000, 1000), sr: rect(0, 0, 1000, 1000), scale: 1 }),
      hideCamHud: () => {},
    },
    select: {
      getBoxes: () => boxes,
      idOf: (b: Box, i: number) => String(b.id ?? i),
      selectHit: (bs: Box[], x: number, y: number) => bs.findIndex((b) => {
        const bx = Number(b.x) || 0;
        const by = Number(b.y) || 0;
        const bw = Number(b.w) || 0;
        const bh = Number(b.h) || 0;
        return x >= bx && x <= bx + bw && y >= by && y <= by + bh;
      }),
      selectionForHit: (bs: Box[], i: number) => [String(bs[i]?.id ?? i)],
      selIndices: (bs: Box[]) => bs.map((b, i) => (fc.selection.has(String(b.id ?? i)) ? i : -1)).filter((i) => i >= 0),
      selectionLive: () => fc.selection.size > 0,
    },
    menus: {
      contextMenuAt: (x: number, y: number, solo: boolean) => {
        contextCalls.push({ x, y, solo });
      },
    },
    textEdit: {
      startTextEdit: (id: string, o?: { point?: { x: number; y: number } }) => {
        textEditCalls.push({ id, point: o?.point });
      },
      setFramesClipped: () => {},
      refreshFmtStates: () => {},
    },
    chromeSync: {
      renderChrome: () => {},
      chromeSet: (bs: Box[]) => ({
        idx: bs.map((b, i) => (fc.selection.has(String(b.id ?? i)) ? i : -1)).filter((i) => i >= 0),
        handles: true,
        rotate: true,
      }),
      chromeRect: (bs: Box[], i: number) => ({
        x: Number(bs[i]?.x) || 0,
        y: Number(bs[i]?.y) || 0,
        w: Number(bs[i]?.w) || 0,
        h: Number(bs[i]?.h) || 0,
        rot: Number(bs[i]?.rot) || 0,
      }),
      onGroupHandleDown: () => {},
    },
    connectors: { endLiveConnectors: () => {} },
    edges: { setHoverEdge: () => {} },
    pencil: { cancel: () => {} },
    pinch: { press: () => {} },
    selectionTransform: { hideLabel: () => {} },
    grabZones: {
      largeFor: () => true,
      showWash: () => {},
      hideWash: () => {},
    },
    zones: {
      dropPress: () => {
        harness.dropPressCount += 1;
        dropPress(fc);
      },
      holdCursor: () => {},
      releaseCursor: () => {},
    },
    gestures: {
      onCanvasPointerDown: () => {
        fc.gesture = { type: 'tap', pointerId: 1, startClient: { x: 0, y: 0 } };
      },
      onBackdropPointerDown: () => {},
      onGestureEnd: () => {
        fc.gesture = null;
      },
      onHandlePointerDown: () => {},
      applyGestureMove: () => {},
      clearTouchHold: () => clearTouchHold(fc),
    },
  } as unknown as FcCtx;

  harness.fc = fc;
  return harness;
}

test('single-finger stationary hold opens context menu, selects hit box, cancels gesture, and swallows lift + click', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const h = makeHarness([{ id: 'b1', kind: 'text', x: 100, y: 100, w: 200, h: 100, text: 'Hello' }]);
  try {
    h.fc.gesture = { type: 'tap', pointerId: 1, startClient: { x: 150, y: 140 } };

    let bubbleUpSaw = 0;
    let bubbleClickSaw = 0;
    h.stageEl.addEventListener('pointerdown', (ev) => onStageTouchDown(h.fc, ev as PointerEvent), true);
    h.stageEl.addEventListener('pointermove', (ev) => onStageTouchMove(h.fc, ev as PointerEvent), true);
    h.stageEl.addEventListener('pointerup', (ev) => onStageTouchUp(h.fc, ev as PointerEvent), true);
    h.canvasEl.addEventListener('pointerup', () => { bubbleUpSaw += 1; });
    h.canvasEl.addEventListener('click', () => { bubbleClickSaw += 1; });

    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 150, 140, { pointerId: 1, timeStamp: 100 }));
    // Small finger jitter within 10px does not cancel the hold.
    h.canvasEl.dispatchEvent(touchPointer('pointermove', 154, 143, { pointerId: 1, timeStamp: 250 }));

    t.mock.timers.tick(459);
    assert.equal(h.contextCalls.length, 0);

    t.mock.timers.tick(1);
    assert.equal(h.contextCalls.length, 1);
    assert.deepEqual(h.contextCalls[0], { x: 154, y: 143, solo: false });
    assert.deepEqual([...h.fc.selection], ['b1']);
    assert.equal(h.fc.gesture, null);
    assert.equal(h.dropPressCount, 1);

    // Lifting the finger and any trailing synthetic click must be swallowed.
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 154, 143, { pointerId: 1, timeStamp: 600 }));
    h.canvasEl.dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 154, clientY: 143 }));
    assert.equal(bubbleUpSaw, 0);
    assert.equal(bubbleClickSaw, 0);
  } finally {
    h.cleanup();
  }
});

test('moving past 10px, landing a second finger, or native contextmenu cancels long-press', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const h = makeHarness([{ id: 'b1', kind: 'text', x: 100, y: 100, w: 200, h: 100, text: 'Hello' }]);
  try {
    h.stageEl.addEventListener('pointerdown', (ev) => onStageTouchDown(h.fc, ev as PointerEvent), true);
    h.stageEl.addEventListener('pointermove', (ev) => onStageTouchMove(h.fc, ev as PointerEvent), true);
    h.stageEl.addEventListener('pointerup', (ev) => onStageTouchUp(h.fc, ev as PointerEvent), true);

    // Case 1: move > 10px before 460ms.
    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 150, 140, { pointerId: 1, timeStamp: 100 }));
    h.canvasEl.dispatchEvent(touchPointer('pointermove', 165, 140, { pointerId: 1, timeStamp: 200 }));
    t.mock.timers.tick(500);
    assert.equal(h.contextCalls.length, 0);
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 165, 140, { pointerId: 1, timeStamp: 700 }));

    // Case 2: second finger touches down before 460ms.
    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 150, 140, { pointerId: 2, timeStamp: 800 }));
    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 220, 140, { pointerId: 3, timeStamp: 900 }));
    t.mock.timers.tick(500);
    assert.equal(h.contextCalls.length, 0);
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 220, 140, { pointerId: 3, timeStamp: 1500 }));
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 150, 140, { pointerId: 2, timeStamp: 1510 }));

    // Case 3: native contextmenu already fired (Android) before 460ms.
    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 150, 140, { pointerId: 4, timeStamp: 2000 }));
    h.canvasEl.dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 150, clientY: 140 }));
    t.mock.timers.tick(500);
    assert.equal(h.contextCalls.length, 0);
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 150, 140, { pointerId: 4, timeStamp: 2600 }));
  } finally {
    h.cleanup();
  }
});

test('two clean single-finger touch taps within 300ms and 28px start text edit once and ignore trailing dblclick', () => {
  const h = makeHarness([{ id: 't1', kind: 'text', x: 100, y: 100, w: 200, h: 100, text: 'Editable' }]);
  try {
    h.stageEl.addEventListener('pointerdown', (ev) => onStageTouchDown(h.fc, ev as PointerEvent), true);
    h.stageEl.addEventListener('pointerup', (ev) => onStageTouchUp(h.fc, ev as PointerEvent), true);
    h.canvasEl.addEventListener('dblclick', (ev) => onDblClick(h.fc, ev));

    // First tap on t1.
    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 150, 140, { pointerId: 1, timeStamp: 100 }));
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 152, 141, { pointerId: 1, timeStamp: 170 }));
    assert.equal(h.textEditCalls.length, 0);

    // Second tap within 300ms and 28px on the same box.
    h.canvasEl.dispatchEvent(touchPointer('pointerdown', 160, 148, { pointerId: 2, timeStamp: 290 }));
    h.canvasEl.dispatchEvent(touchPointer('pointerup', 160, 148, { pointerId: 2, timeStamp: 350 }));
    assert.equal(h.textEditCalls.length, 1);
    assert.deepEqual(h.textEditCalls[0], { id: 't1', point: { x: 160, y: 148 } });
    assert.deepEqual([...h.fc.selection], ['t1']);

    // Trailing synthetic dblclick within 350ms must not restart text edit.
    const dbl = new W.MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: 160, clientY: 148 });
    Object.defineProperty(dbl, 'timeStamp', { value: 380 });
    h.canvasEl.dispatchEvent(dbl);
    assert.equal(h.textEditCalls.length, 1);
  } finally {
    h.cleanup();
  }
});

test('zones fc-touch-tap carries at, x, and y coordinates for empty-stage touch taps', () => {
  // Select a box at (100, 100, 120, 80) so its large corner grab zone reaches slightly outside.
  const h = makeHarness([{ id: 'b1', kind: 'box', x: 100, y: 100, w: 120, h: 80 }], ['b1']);
  try {
    const received: Array<{ at: number; x: number; y: number }> = [];
    h.stageEl.addEventListener('fc-touch-tap', (ev) => {
      received.push((ev as CustomEvent<{ at: number; x: number; y: number }>).detail);
    });

    // Press in the top edge grab zone off the drawn handles (empty canvas under the finger).
    const down = touchPointer('pointerdown', 130, 98, { pointerId: 1, timeStamp: 420 });
    const claimed = pressZone(h.fc, down, 'canvas');
    assert.equal(claimed, true);

    // Release short of drag threshold to replay the empty-canvas tap.
    const up = touchPointer('pointerup', 130, 98, { pointerId: 1, timeStamp: 470 });
    dom.window.dispatchEvent(up);

    assert.equal(received.length, 1);
    assert.deepEqual(received[0], { at: 420, x: 130, y: 98 });
  } finally {
    h.cleanup();
  }
});

test('editor.css suppresses Safari touch callouts on canvas chrome while keeping text editors editable', () => {
  const css = readFileSync(new URL('../../styles/parts/editor.css', import.meta.url), 'utf8');
  assert.match(css, /\.fc-stage[\s\S]*-webkit-touch-callout:\s*none;/);
  assert.match(css, /\.fc-text-edit,\s*\[contenteditable="true"\]\s*\{\s*-webkit-touch-callout:\s*default;\s*\}/);
});
