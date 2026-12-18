// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { holdStageView } from '../lib/stage-lod.ts';
import {
  computeVerticalSlideStack,
  createDesignSlideView,
  WHEEL_STEP_COOLDOWN_MS,
  WHEEL_STEP_DETENT_PX,
} from './design-slide-view.ts';
import { mountDesignTopbar } from './design-topbar.ts';
import {
  designViewModeVisible,
  resolveDesignViewMode,
  type DesignIntent,
  type DesignViewMode,
} from './design-workspace.ts';
import type { ArtboardPort, ModelPort, SelectionPort } from './design-ports.ts';
import type { Box, BoxFieldConfig, FrameFields } from './free-canvas-math.ts';
import type { FcCtx } from './free-canvas/context.ts';
import { selectHit } from './free-canvas/select.ts';
import { clientToNative, metrics } from './free-canvas/stage.ts';

const dom = new JSDOM('<!DOCTYPE html><body></body>');
const W = dom.window as unknown as typeof globalThis & {
  Event: typeof Event;
  MouseEvent: typeof MouseEvent;
  KeyboardEvent: typeof KeyboardEvent;
  WheelEvent: typeof WheelEvent;
};
for (const k of [
  'window',
  'document',
  'HTMLElement',
  'HTMLButtonElement',
  'HTMLInputElement',
  'KeyboardEvent',
  'Event',
  'MouseEvent',
  'WheelEvent',
  'Node',
  'DOMParser',
  'getComputedStyle',
]) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
(globalThis as Record<string, unknown>).requestAnimationFrame = (cb: FrameRequestCallback): number => {
  cb(0);
  return 1;
};
(globalThis as Record<string, unknown>).cancelAnimationFrame = (): void => {};

const CFG: BoxFieldConfig = {
  idField: 'id',
  xField: 'x',
  yField: 'y',
  wField: 'w',
  hField: 'h',
  rotationField: 'rot',
};

const FF: FrameFields = {
  idField: 'id',
  kindField: 'kind',
  xField: 'x',
  yField: 'y',
  wField: 'w',
  hField: 'h',
  frameField: 'frame',
  orderField: 'order',
  frameKind: 'frame',
};

const mkRect = (left: number, top: number, width: number, height: number): DOMRect => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  x: left,
  y: top,
  toJSON() { return this; },
} as DOMRect);

function makeSlideViewFixture(opts: {
  intent?: DesignIntent;
  savedViewMode?: unknown;
  urlViewParam?: unknown;
  boxes?: Box[];
} = {}) {
  const doc = dom.window.document;
  const stageEl = doc.createElement('div');
  stageEl.className = 'tool-stage';
  const canvasEl = doc.createElement('div');
  canvasEl.id = 'tool-canvas';
  canvasEl.className = 'fc-has-frames';
  stageEl.appendChild(canvasEl);
  doc.body.appendChild(stageEl);

  let intent: DesignIntent = opts.intent ?? 'slides';
  let boxes: Box[] = opts.boxes ?? [
    { id: 's1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, order: 0, name: 'Slide 1' },
    { id: 'b1', kind: 'text', frame: 's1', x: 120, y: 140, w: 600, h: 120, text: 'Deck title' },
    { id: 's2', kind: 'frame', x: 2074, y: 0, w: 1920, h: 1080, order: 1, name: 'Slide 2' },
    { id: 'b2', kind: 'box', frame: 's2', x: 2074 + 240, y: 300, w: 480, h: 260, text: 'Slide 2 card' },
    { id: 's3', kind: 'frame', x: 4148, y: 0, w: 1920, h: 1080, order: 2, name: 'Slide 3' },
    { id: 'b3', kind: 'text', frame: 's3', x: 4148 + 320, y: 420, w: 500, h: 140, text: 'Closing CTA' },
    { id: 'loose', kind: 'box', frame: '', x: -500, y: 200, w: 200, h: 200, text: 'Scratch note' },
  ];

  let activeId = 's1';
  let selected: string[] = [];
  let userZoomed = false;
  let viewState = { scale: 0.5, x: 0, y: 0 };
  let fitCount = 0;
  let commitCount = 0;
  let quietWriteCount = 0;
  const zoomSubs = new Set<(scale: number) => void>();
  const modelSubs = new Set<() => void>();
  const artSubs = new Set<(id: string) => void>();

  function syncCanvasDom(): void {
    stageEl.getBoundingClientRect = () => mkRect(0, 0, 1200, 800);
    canvasEl.getBoundingClientRect = () =>
      mkRect(viewState.x, viewState.y, 1920 * viewState.scale, 1080 * viewState.scale);
    canvasEl.replaceChildren();
    for (const row of boxes) {
      if (row.kind !== 'frame') continue;
      const page = doc.createElement('div');
      page.className = 'lolly-frame-page';
      page.dataset.frameId = String(row.id);
      page.getBoundingClientRect = () =>
        mkRect(
          viewState.x + Number(row.x) * viewState.scale,
          viewState.y + Number(row.y) * viewState.scale,
          Number(row.w) * viewState.scale,
          Number(row.h) * viewState.scale,
        );
      canvasEl.appendChild(page);
    }
  }
  syncCanvasDom();

  const model: ModelPort = {
    blockId: 'boxes',
    cfg: CFG,
    frame: { frameField: 'frame', frameKind: 'frame', orderField: 'order', labelField: 'name' },
    getBoxes: () => boxes,
    commit: (next) => {
      commitCount += 1;
      boxes = next;
      syncCanvasDom();
      for (const cb of modelSubs) cb();
    },
    setField: (ids, field, value) => {
      const set = new Set(ids);
      boxes = boxes.map((b) => (set.has(String(b.id)) ? ({ ...b, [field]: value } as Box) : b));
      syncCanvasDom();
      for (const cb of modelSubs) cb();
    },
    subscribe: (cb) => {
      modelSubs.add(cb);
      return () => modelSubs.delete(cb);
    },
    getInput: () => undefined,
    setInput: () => {},
  };

  const selection: SelectionPort = {
    get: () => selected,
    set: (ids) => { selected = [...ids]; },
    onChange: () => () => {},
  };

  const artboard: ArtboardPort = {
    active: () => activeId,
    focus: (id) => {
      activeId = id;
      for (const cb of artSubs) cb(id);
    },
    setActive: (id) => {
      activeId = id;
      for (const cb of artSubs) cb(id);
    },
    onChange: (cb) => {
      artSubs.add(cb);
      return () => artSubs.delete(cb);
    },
  };

  const stageZoom = {
    fit: () => { fitCount += 1; },
    isUserZoomed: () => userZoomed,
    viewState: () => ({ ...viewState }),
    applyView: (next: { scale: number; x: number; y: number }) => {
      viewState = { ...next };
      syncCanvasDom();
      for (const cb of zoomSubs) cb(viewState.scale);
    },
    subscribe: (cb: (scale: number) => void) => {
      zoomSubs.add(cb);
      return () => zoomSubs.delete(cb);
    },
  };

  let lastUrlMode: DesignViewMode | null | undefined;
  const controller = createDesignSlideView({
    stageEl,
    canvasEl,
    design: { artboard, model, selection, isTimelineOpen: () => false },
    stageZoom,
    getIntent: () => intent,
    savedViewMode: opts.savedViewMode,
    urlViewParam: opts.urlViewParam,
    quietWrite: (next) => {
      quietWriteCount += 1;
      boxes = next;
      syncCanvasDom();
      for (const cb of modelSubs) cb();
    },
    onUrlChange: (m) => { lastUrlMode = m; },
  });

  return {
    doc,
    stageEl,
    canvasEl,
    controller,
    model,
    selection,
    artboard,
    stageZoom,
    getBoxes: () => boxes,
    getFitCount: () => fitCount,
    getCommitCount: () => commitCount,
    getQuietWriteCount: () => quietWriteCount,
    getLastUrlMode: () => lastUrlMode,
    setIntent: (next: DesignIntent) => { intent = next; controller.sync(); },
    setUserZoomed: (z: boolean) => { userZoomed = z; },
    cleanup: () => {
      controller.destroy();
      stageEl.remove();
    },
  };
}

test('defaults to 2D canvas, respects explicit and ?_viewMode overrides, and wires topbar switcher', () => {
  assert.equal(resolveDesignViewMode({ intent: 'general' }), 'canvas');
  assert.equal(resolveDesignViewMode({ intent: 'slides' }), 'canvas');
  assert.equal(resolveDesignViewMode({ intent: 'slides', explicit: 'slide' }), 'slide');
  assert.equal(resolveDesignViewMode({ intent: 'general', urlParam: 'scroll' }), 'scroll');
  assert.equal(designViewModeVisible('general', [{ kind: 'frame' }]), false);
  assert.equal(designViewModeVisible('slides', [{ kind: 'frame' }]), true);
  assert.equal(designViewModeVisible('general', [{ kind: 'frame' }, { kind: 'frame' }]), true);

  const fx = makeSlideViewFixture({ intent: 'general' });
  try {
    assert.equal(fx.controller.getMode(), 'canvas');
    assert.equal(fx.stageEl.dataset.designViewMode, undefined);

    // Multi-frame documents keep 2D canvas until the user chooses Slide or Scroll
    fx.setIntent('slides');
    assert.equal(fx.controller.getMode(), 'canvas');
    assert.equal(fx.stageEl.dataset.designViewMode, undefined);

    // Mount topbar with viewMode port and verify Slide / Scroll / Canvas buttons switch modes
    const topbar = mountDesignTopbar({
      toolName: 'Design',
      stageEl: fx.stageEl,
      canvasEl: fx.canvasEl,
      history: { undo() {}, redo() {}, register() {} },
      viewMode: {
        get: () => fx.controller.getMode(),
        set: (m) => fx.controller.setMode(m),
        visible: () => fx.controller.visible(),
      },
      zoom: {
        fitAll() {},
        fitArtboard() {},
        zoomBy() {},
        zoomTo() {},
        actual: () => 1,
        subscribe: () => () => {},
      },
      timeline: { toggle() {}, isOpen: () => false },
      navigator: { toggle() {}, isOpen: () => true },
      present() {},
      exportSheet() {},
      model: { getInput: () => undefined, setInput() {} },
      loop: { get: () => false, set() {} },
      onFileMenu() {},
      hasFrames: () => true,
    });

    const slideBtn = topbar.el.querySelector<HTMLButtonElement>('[data-topbar="view-slide"]')!;
    const scrollBtn = topbar.el.querySelector<HTMLButtonElement>('[data-topbar="view-scroll"]')!;
    const canvasBtn = topbar.el.querySelector<HTMLButtonElement>('[data-topbar="view-canvas"]')!;
    assert.equal(canvasBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(slideBtn.getAttribute('aria-pressed'), 'false');

    slideBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.controller.getMode(), 'slide');
    assert.equal(fx.getLastUrlMode(), 'slide');
    assert.equal(fx.stageEl.dataset.designViewMode, 'slide');
    assert.equal(slideBtn.getAttribute('aria-pressed'), 'true');

    scrollBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.controller.getMode(), 'scroll');
    assert.equal(fx.getLastUrlMode(), 'scroll');
    assert.equal(scrollBtn.getAttribute('aria-pressed'), 'true');

    canvasBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.controller.getMode(), 'canvas');
    assert.equal(fx.controller.explicitMode(), 'canvas');
    assert.equal(fx.stageEl.dataset.designViewMode, undefined);
    topbar.destroy();
  } finally {
    fx.cleanup();
  }
});

test('slide mode marks active page, suspends during export holds, and steps 1D on unzoomed wheel and keys', () => {
  const fx = makeSlideViewFixture({ intent: 'slides', savedViewMode: 'slide' });
  try {
    assert.equal(fx.controller.getMode(), 'slide');
    assert.equal(fx.stageEl.dataset.designViewMode, 'slide');
    const activePages = () =>
      Array.from(fx.canvasEl.querySelectorAll<HTMLElement>('.lolly-frame-page[data-slide-active="1"]')).map(
        (el) => el.dataset.frameId,
      );
    assert.deepEqual(activePages(), ['s1']);

    // Export hold strips data-design-view-mode so multi-page export renders every slide
    const releaseHold = holdStageView(fx.stageEl);
    assert.equal(fx.stageEl.dataset.designViewMode, undefined);
    releaseHold();
    assert.equal(fx.stageEl.dataset.designViewMode, 'slide');

    const wheelAt = (deltaY: number, ts: number, ctrlKey = false): WheelEvent => {
      const ev = new W.WheelEvent('wheel', { deltaY, ctrlKey, bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'timeStamp', { value: ts });
      return ev;
    };

    // Unzoomed wheel past detent steps Slide 1 -> Slide 2, and cooldown prevents runaway jumps
    fx.stageEl.dispatchEvent(wheelAt(WHEEL_STEP_DETENT_PX + 10, 1000));
    assert.equal(fx.artboard.active(), 's2');
    assert.deepEqual(activePages(), ['s2']);

    // Second wheel event inside cooldown window stays on Slide 2
    fx.stageEl.dispatchEvent(wheelAt(WHEEL_STEP_DETENT_PX + 10, 1050));
    assert.equal(fx.artboard.active(), 's2');

    // After cooldown, wheel steps Slide 2 -> Slide 3
    fx.stageEl.dispatchEvent(wheelAt(WHEEL_STEP_DETENT_PX + 10, 1000 + WHEEL_STEP_COOLDOWN_MS + 20));
    assert.equal(fx.artboard.active(), 's3');

    // Ctrl+wheel (pinch zoom) and zoomed-in wheel panning never step slides
    const ctrlWheel = wheelAt(-120, 2000, true);
    fx.stageEl.dispatchEvent(ctrlWheel);
    assert.equal(ctrlWheel.defaultPrevented, false);
    assert.equal(fx.artboard.active(), 's3');

    fx.setUserZoomed(true);
    fx.stageEl.dispatchEvent(wheelAt(-120, 2500));
    assert.equal(fx.artboard.active(), 's3');
    fx.setUserZoomed(false);

    // ArrowUp steps Slide 3 -> Slide 2 when no child object is selected, but yields when a box is selected
    dom.window.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    assert.equal(fx.artboard.active(), 's2');

    fx.selection.set(['b2']);
    dom.window.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    assert.equal(fx.artboard.active(), 's2');
  } finally {
    fx.cleanup();
  }
});

test('scroll mode stacks slides in 1D with zero hit-test drift on Slide 2 & Slide 3, tracks scroll centre, and restores 2D canvas cleanly', () => {
  const fx = makeSlideViewFixture({ intent: 'slides' });
  try {
    fx.controller.setMode('scroll');
    assert.equal(fx.stageEl.dataset.designViewMode, 'scroll');
    assert.equal(fx.getCommitCount(), 0, 'scroll stacking uses quietWrite without pushing undo steps');
    assert.equal(fx.getQuietWriteCount(), 1);

    const stacked = fx.getBoxes();
    const s1 = stacked.find((b) => b.id === 's1')!;
    const s2 = stacked.find((b) => b.id === 's2')!;
    const b2 = stacked.find((b) => b.id === 'b2')!;
    const s3 = stacked.find((b) => b.id === 's3')!;
    const b3 = stacked.find((b) => b.id === 'b3')!;

    // Slides are stacked in a clean 1D vertical column (x = 0) with frame-local box offsets intact
    assert.equal(s1.x, 0);
    assert.equal(s1.y, 0);
    assert.equal(s2.x, 0);
    assert.ok(Number(s2.y) > 1080);
    assert.equal(b2.x, 240);
    assert.equal(b2.y, Number(s2.y) + 300);
    assert.equal(s3.x, 0);
    assert.ok(Number(s3.y) > Number(s2.y) + 1080);
    assert.equal(b3.x, 320);
    assert.equal(b3.y, Number(s3.y) + 420);

    // Pan vertically so Slide 2 sits in the viewport and verify ZERO coordinate drift via real stage.ts + select.ts!
    fx.stageZoom.applyView({ scale: 0.5, x: 120, y: -380 });
    assert.equal(fx.artboard.active(), 's2', 'scrolling Slide 2 across stage centre updates activeFrameId');

    const fakeFc = {
      stageEl: fx.stageEl,
      canvasEl: fx.canvasEl,
      nativeW: 1920,
      nativeH: 1080,
      gestureMetrics: null,
      cfg: { ...CFG, kindField: 'kind' },
      frameCfg: { frameField: 'frame', frameKind: 'frame', orderField: 'order' },
      timeCfg: null,
      hasIdField: true,
      hierarchy: null,
      helpers: { canvasWH: () => ({ w: 1920, h: 1080 }) },
      stage: { metrics: () => metrics(fakeFc as unknown as FcCtx) },
      select: { hasFrames: () => true },
      document: {
        activeArtboardId: () => fx.artboard.active(),
        setActiveArtboard: (id: string) => fx.artboard.setActive!(id),
      },
    } as unknown as FcCtx;

    // Click center of b2 on Slide 2 in client coordinates -> clientToNative -> selectHit hits b2 accurately!
    const m2 = metrics(fakeFc);
    const b2ClientX = m2.cr.left + (Number(b2.x) + Number(b2.w) / 2) * m2.scale;
    const b2ClientY = m2.cr.top + (Number(b2.y) + Number(b2.h) / 2) * m2.scale;
    const b2Native = clientToNative(fakeFc, b2ClientX, b2ClientY);
    assert.ok(Math.abs(b2Native.x - (Number(b2.x) + Number(b2.w) / 2)) < 1e-6);
    assert.ok(Math.abs(b2Native.y - (Number(b2.y) + Number(b2.h) / 2)) < 1e-6);
    const hitIdx2 = selectHit(fakeFc, stacked, b2Native.x, b2Native.y);
    assert.equal(stacked[hitIdx2]?.id, 'b2');

    // Scroll down to Slide 3, click b3 on Slide 3 -> hits b3 with 0.000px drift, and updates active slide!
    fx.controller.selectSlide('s3');
    assert.equal(fx.artboard.active(), 's3');
    const m3 = metrics(fakeFc);
    const b3ClientX = m3.cr.left + (Number(b3.x) + Number(b3.w) / 2) * m3.scale;
    const b3ClientY = m3.cr.top + (Number(b3.y) + Number(b3.h) / 2) * m3.scale;
    const b3Native = clientToNative(fakeFc, b3ClientX, b3ClientY);
    const hitIdx3 = selectHit(fakeFc, stacked, b3Native.x, b3Native.y);
    assert.equal(stacked[hitIdx3]?.id, 'b3');

    // Drag/move b3 by (+50, +25) while in scroll mode, then switch back to 2D canvas mode:
    // Slide 2 & Slide 3 return to their 2D horizontal pasteboard slots AND b3 keeps its (+50, +25) edit!
    fx.model.commit(
      stacked.map((b) => (b.id === 'b3' ? { ...b, x: Number(b.x) + 50, y: Number(b.y) + 25 } : b)),
    );
    fx.controller.setMode('canvas');
    const restored = fx.getBoxes();
    assert.equal(restored.find((b) => b.id === 's2')?.x, 2074);
    assert.equal(restored.find((b) => b.id === 's2')?.y, 0);
    assert.equal(restored.find((b) => b.id === 's3')?.x, 4148);
    assert.equal(restored.find((b) => b.id === 's3')?.y, 0);
    assert.equal(restored.find((b) => b.id === 'b3')?.x, 4148 + 320 + 50);
    assert.equal(restored.find((b) => b.id === 'b3')?.y, 420 + 25);
  } finally {
    fx.cleanup();
  }
});

test('computeVerticalSlideStack orders slides by page order and leaves frame-less docs untouched', () => {
  const noFrames = computeVerticalSlideStack([{ id: 'a', kind: 'box', x: 10, y: 20, w: 100, h: 100 }], FF);
  assert.equal(noFrames.changed, false);

  const reordered = computeVerticalSlideStack(
    [
      { id: 'first-in-array', kind: 'frame', x: 0, y: 0, w: 1280, h: 720, order: 1 },
      { id: 'second-in-array', kind: 'frame', x: 1400, y: 0, w: 1280, h: 720, order: 0 },
    ],
    FF,
  );
  assert.equal(reordered.changed, true);
  assert.equal(reordered.positions.get('second-in-array')?.y, 0);
  assert.equal(reordered.positions.get('first-in-array')?.y, 720 + 64);
});
