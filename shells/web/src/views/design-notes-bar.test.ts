// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import {
  mountDesignNotesBar,
  NOTES_BAR_COLLAPSED_H,
  NOTES_BAR_DEFAULT_H,
  NOTES_BAR_MAX_H,
  NOTES_BAR_MIN_H,
} from './design-notes-bar.ts';
import type { ArtboardPort, ModelPort, NarrationActions, NarrationStatus } from './design-ports.ts';
import type { DesignViewMode } from './design-workspace.ts';
import type { Box, BoxFieldConfig } from './free-canvas-math.ts';

const dom = new JSDOM('<!DOCTYPE html><body></body>');
const W = dom.window as unknown as typeof globalThis & {
  Event: typeof Event;
  MouseEvent: typeof MouseEvent;
  KeyboardEvent: typeof KeyboardEvent;
};
for (const k of [
  'window',
  'document',
  'HTMLElement',
  'HTMLButtonElement',
  'HTMLTextAreaElement',
  'KeyboardEvent',
  'Event',
  'MouseEvent',
  'Node',
  'DOMParser',
  'MutationObserver',
  'getComputedStyle',
]) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}

const storage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => { storage.set(k, String(v)); },
  removeItem: (k: string) => { storage.delete(k); },
  clear: () => storage.clear(),
};

const BASE_CFG: BoxFieldConfig = {
  idField: 'id',
  xField: 'x',
  yField: 'y',
  wField: 'w',
  hField: 'h',
  rotationField: 'rot',
};

function makeNotesFixture(opts: {
  initialMode?: DesignViewMode;
  timelineOpen?: boolean;
  withNarration?: boolean;
  boxes?: Box[];
} = {}) {
  storage.clear();
  const doc = dom.window.document;
  const stageEl = doc.createElement('div');
  stageEl.className = 'tool-stage';
  const canvasEl = doc.createElement('div');
  canvasEl.id = 'tool-canvas';
  stageEl.appendChild(canvasEl);
  doc.body.appendChild(stageEl);

  let boxes: Box[] = opts.boxes ?? [
    { id: 's1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, order: 0, name: 'Opening', notes: 'Welcome everyone' },
    { id: 's2', kind: 'frame', x: 2080, y: 0, w: 1920, h: 1080, order: 1, name: 'Metrics', notes: '' },
  ];
  let activeId = String(boxes[0]?.id ?? '');
  let viewMode: DesignViewMode = opts.initialMode ?? 'slide';
  let timelineOpen = opts.timelineOpen ?? false;
  let resizeEvents = 0;
  canvasEl.addEventListener('canvas-resize', () => { resizeEvents += 1; });

  const modelSubs = new Set<() => void>();
  const artboardSubs = new Set<(id: string) => void>();
  const fieldWrites: Array<{ ids: string[]; field: string; value: unknown }> = [];

  const model: ModelPort = {
    blockId: 'boxes',
    cfg: BASE_CFG,
    frame: {
      frameField: 'frame',
      frameKind: 'frame',
      orderField: 'order',
      labelField: 'name',
      transitionField: 'slideTransition',
    },
    getBoxes: () => boxes,
    commit: (next) => {
      boxes = next;
      for (const cb of modelSubs) cb();
    },
    setField: (ids, field, value) => {
      fieldWrites.push({ ids, field, value });
      const set = new Set(ids);
      boxes = boxes.map((b) => (set.has(String(b.id)) ? ({ ...b, [field]: value } as Box) : b));
      for (const cb of modelSubs) cb();
    },
    subscribe: (cb) => {
      modelSubs.add(cb);
      return () => modelSubs.delete(cb);
    },
    getInput: () => undefined,
    setInput: () => {},
  };

  const artboard: ArtboardPort = {
    active: () => activeId,
    focus: (id) => {
      activeId = id;
      for (const cb of artboardSubs) cb(id);
    },
    setActive: (id) => {
      activeId = id;
      for (const cb of artboardSubs) cb(id);
    },
    onChange: (cb) => {
      artboardSubs.add(cb);
      return () => artboardSubs.delete(cb);
    },
  };

  const narratedIds: string[] = [];
  let narrationState: NarrationStatus = 'pending';
  const narration: NarrationActions | undefined = opts.withNarration
    ? {
        narrateAll: () => {},
        narrateFrame: (frameId) => { narratedIds.push(frameId); },
        status: (frameId) => {
          const row = boxes.find((b) => b.id === frameId);
          return String(row?.notes ?? '').trim() ? narrationState : 'none';
        },
      }
    : undefined;

  const bar = mountDesignNotesBar({
    stageEl,
    canvasEl,
    model,
    artboard,
    narration,
    isTimelineOpen: () => timelineOpen,
    viewMode: () => viewMode,
  });

  return {
    stageEl,
    canvasEl,
    bar,
    model,
    artboard,
    fieldWrites,
    narratedIds,
    getBoxes: () => boxes,
    getResizeEvents: () => resizeEvents,
    setViewMode: (m: DesignViewMode) => { viewMode = m; bar.sync(); },
    setTimelineOpen: (open: boolean) => { timelineOpen = open; bar.sync(); },
    setNarrationState: (st: NarrationStatus) => { narrationState = st; bar.sync(); },
    cleanup: () => {
      bar.destroy();
      stageEl.remove();
    },
  };
}

test('speaker notes bar syncs two-way with active slide notes and reserves bottom stage band', () => {
  const fx = makeNotesFixture();
  try {
    assert.equal(fx.bar.isVisible(), true);
    assert.equal(fx.bar.el.hasAttribute('data-export-hide'), true);
    assert.equal(fx.bar.el.getAttribute('data-canvas-keys'), 'off');
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), `${NOTES_BAR_DEFAULT_H}px`);

    const slideMeta = fx.bar.el.querySelector<HTMLElement>('[data-notes-slide]')!;
    assert.equal(slideMeta.textContent, 'Slide 1 · Opening');

    const input = fx.bar.el.querySelector<HTMLTextAreaElement>('[data-notes-input]')!;
    assert.equal(input.value, 'Welcome everyone');

    input.value = 'Updated opening talk track';
    input.dispatchEvent(new W.Event('input', { bubbles: true }));
    assert.equal(fx.fieldWrites.length, 1);
    assert.deepEqual(fx.fieldWrites[0], {
      ids: ['s1'],
      field: 'notes',
      value: 'Updated opening talk track',
    });
    assert.equal(fx.getBoxes()[0]?.notes, 'Updated opening talk track');

    // Switching active slide switches notes content and header label
    fx.artboard.setActive!('s2');
    assert.equal(slideMeta.textContent, 'Slide 2 · Metrics');
    assert.equal(input.value, '');

    // External model edit (such as Inspector notes edit or PPTX import) updates textarea live
    fx.model.setField(['s2'], 'notes', 'Walk through Q4 ARR chart');
    assert.equal(input.value, 'Walk through Q4 ARR chart');
  } finally {
    fx.cleanup();
  }
});

test('collapse, expand and keyboard resize update --stage-reserve-bottom with equality guard', () => {
  const fx = makeNotesFixture();
  try {
    const before = fx.getResizeEvents();
    // Redundant sync with identical height must not dispatch extra canvas-resize events
    fx.bar.sync();
    assert.equal(fx.getResizeEvents(), before);

    const toggle = fx.bar.el.querySelector<HTMLButtonElement>('[data-notes-toggle]')!;
    toggle.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.bar.isOpen(), false);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), `${NOTES_BAR_COLLAPSED_H}px`);
    assert.equal(fx.getResizeEvents(), before + 1);

    toggle.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.bar.isOpen(), true);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), `${NOTES_BAR_DEFAULT_H}px`);

    const grip = fx.bar.el.querySelector<HTMLElement>('.design-notes-grip')!;
    grip.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }));
    assert.equal(fx.bar.height(), NOTES_BAR_DEFAULT_H + 32);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), `${NOTES_BAR_DEFAULT_H + 32}px`);

    fx.bar.setHeight(999);
    assert.equal(fx.bar.height(), NOTES_BAR_MAX_H);
    fx.bar.setHeight(20);
    assert.equal(fx.bar.height(), NOTES_BAR_MIN_H);
  } finally {
    fx.cleanup();
  }
});

test('steps aside in canvas view, when timeline opens, or on compact phone layout without clobbering timeline reserve', () => {
  const fx = makeNotesFixture({ initialMode: 'scroll' });
  try {
    assert.equal(fx.bar.isVisible(), true);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), `${NOTES_BAR_DEFAULT_H}px`);

    // Timeline opens and writes its own 220px reserve: notes bar steps aside and leaves 220px intact
    fx.stageEl.style.setProperty('--stage-reserve-bottom', '220px');
    fx.setTimelineOpen(true);
    assert.equal(fx.bar.isVisible(), false);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), '220px');

    // Timeline closes: notes bar returns and restores its own reserve
    fx.stageEl.style.removeProperty('--stage-reserve-bottom');
    fx.setTimelineOpen(false);
    assert.equal(fx.bar.isVisible(), true);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), `${NOTES_BAR_DEFAULT_H}px`);

    // Switching to 2D canvas mode hides notes bar and clears its reserve
    fx.setViewMode('canvas');
    assert.equal(fx.bar.isVisible(), false);
    assert.equal(fx.stageEl.style.getPropertyValue('--stage-reserve-bottom'), '');

    // Returning to slide mode brings notes bar back, and compact phone layout hides it
    fx.setViewMode('slide');
    assert.equal(fx.bar.isVisible(), true);
    fx.stageEl.dataset.designLayout = 'compact';
    fx.bar.sync();
    assert.equal(fx.bar.isVisible(), false);
  } finally {
    fx.cleanup();
  }
});

test('narrate trigger reflects slide notes availability and narration status, and keys stay isolated', () => {
  const fx = makeNotesFixture({ withNarration: true });
  try {
    const narrateBtn = fx.bar.el.querySelector<HTMLButtonElement>('[data-notes-narrate]')!;
    assert.equal(narrateBtn.hidden, false);
    assert.equal(narrateBtn.getAttribute('aria-disabled'), null);

    narrateBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.deepEqual(fx.narratedIds, ['s1']);

    fx.setNarrationState('stale');
    assert.match(narrateBtn.textContent ?? '', /Re-narrate/);

    // Slide 2 has empty notes, so Narrate is aria-disabled and ignores clicks
    fx.artboard.setActive!('s2');
    assert.equal(narrateBtn.getAttribute('aria-disabled'), 'true');
    narrateBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.deepEqual(fx.narratedIds, ['s1']);

    // Bare keys pressed inside notes bar do not bubble to window canvas shortcuts
    let leakedToWindow = false;
    const onWinKey = (): void => { leakedToWindow = true; };
    dom.window.addEventListener('keydown', onWinKey);
    const input = fx.bar.el.querySelector<HTMLTextAreaElement>('[data-notes-input]')!;
    input.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    dom.window.removeEventListener('keydown', onWinKey);
    assert.equal(leakedToWindow, false);
  } finally {
    fx.cleanup();
  }
});
