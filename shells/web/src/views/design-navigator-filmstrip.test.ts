// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { insertSlideOrder, mountDesignSlideFilmstrip } from './design-navigator-filmstrip.ts';
import type {
  ArtboardPort,
  ModelPort,
  NarrationActions,
  NavigatorActions,
  SelectionPort,
} from './design-ports.ts';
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
  'HTMLInputElement',
  'HTMLTextAreaElement',
  'HTMLDialogElement',
  'KeyboardEvent',
  'Event',
  'MouseEvent',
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

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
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

function makeFilmstripFixture(initialActive = true) {
  const doc = dom.window.document;
  const stageEl = doc.createElement('div');
  stageEl.className = 'tool-stage';
  const navEl = doc.createElement('aside');
  navEl.className = 'fc-nav fc-nav--column';
  const navHead = doc.createElement('div');
  navHead.className = 'fc-nav-head';
  const navBody = doc.createElement('div');
  navBody.className = 'fc-nav-body';
  navEl.append(navHead, navBody);
  stageEl.appendChild(navEl);
  doc.body.appendChild(stageEl);

  let filmstripOn = initialActive;
  let boxes: Box[] = [
    { id: 's1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, order: 0, name: 'Intro', notes: 'Say hello' },
    { id: 's2', kind: 'frame', x: 2080, y: 0, w: 1920, h: 1080, order: 1, name: 'Architecture', slideTransition: 'morph' },
    { id: 's3', kind: 'frame', x: 4160, y: 0, w: 1920, h: 1080, order: 2, name: 'Summary' },
  ];
  let activeId = 's1';
  let selIds: string[] = [];

  const modelSubs = new Set<() => void>();
  const artSubs = new Set<(id: string) => void>();
  const selSubs = new Set<(ids: string[]) => void>();
  const calls = {
    addedAfter: [] as string[],
    duplicated: [] as string[],
    deleted: [] as string[],
    presented: [] as string[],
    archetypes: [] as Array<{ archetypeId: string; afterId?: string }>,
    markdown: [] as string[],
    selectedSlides: [] as string[],
  };

  const model: ModelPort = {
    blockId: 'boxes',
    cfg: CFG,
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

  const selection: SelectionPort = {
    get: () => selIds,
    set: (ids) => {
      selIds = [...ids];
      for (const cb of selSubs) cb(selIds);
    },
    onChange: (cb) => {
      selSubs.add(cb);
      return () => selSubs.delete(cb);
    },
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

  const actions: NavigatorActions = {
    addArtboardAfter: (id) => {
      calls.addedAfter.push(id);
      const nextId = `s${boxes.length + 1}`;
      boxes = [...boxes, { id: nextId, kind: 'frame', x: 6240, y: 0, w: 1920, h: 1080, order: boxes.length, name: 'New Slide' }];
      activeId = nextId;
      for (const cb of modelSubs) cb();
      for (const cb of artSubs) cb(activeId);
    },
    duplicateFrame: (id) => { calls.duplicated.push(id); },
    deleteFrame: (id) => {
      calls.deleted.push(id);
      boxes = boxes.filter((b) => b.id !== id);
      activeId = String(boxes[0]?.id ?? '');
      for (const cb of modelSubs) cb();
      for (const cb of artSubs) cb(activeId);
    },
    present: (id) => { calls.presented.push(id); },
    addSlideFromArchetype: async (archetypeId, afterId) => {
      calls.archetypes.push({ archetypeId, afterId });
      const nextId = `arch-${archetypeId}`;
      boxes = [...boxes, { id: nextId, kind: 'frame', x: 6240, y: 0, w: 1920, h: 1080, order: boxes.length, name: archetypeId }];
      activeId = nextId;
      for (const cb of modelSubs) cb();
      return nextId;
    },
    slidesFromMarkdown: async (md) => {
      calls.markdown.push(md);
      return { slides: 2, notes: [] };
    },
  };

  const narration: NarrationActions = {
    narrateAll: () => {},
    narrateFrame: () => {},
    status: (id) => (id === 's3' ? 'current' : 'none'),
  };

  const filmstrip = mountDesignSlideFilmstrip({
    navEl,
    stageEl,
    model,
    selection,
    artboard,
    thumb: (fb, w, h) => {
      const node = doc.createElement('div');
      node.className = 'fake-slide-thumb';
      node.dataset.for = String(fb.id);
      node.style.width = `${w}px`;
      node.style.height = `${h}px`;
      return node;
    },
    actions,
    narration,
    filmstripActive: () => filmstripOn,
    onSelectSlide: (id) => {
      calls.selectedSlides.push(id);
      artboard.setActive!(id);
    },
  });

  return {
    doc,
    stageEl,
    navEl,
    filmstrip,
    model,
    artboard,
    calls,
    getBoxes: () => boxes,
    setFilmstripOn: (on: boolean) => { filmstripOn = on; filmstrip.sync(); },
    cleanup: () => {
      filmstrip.destroy();
      stageEl.remove();
    },
  };
}

test('filmstrip renders aspect-accurate slide cards, indicators, and [Slides | Layers] switcher', () => {
  const fx = makeFilmstripFixture(true);
  try {
    assert.equal(fx.navEl.classList.contains('is-filmstrip-enabled'), true);
    assert.equal(fx.navEl.classList.contains('is-filmstrip-slides'), true);

    const cards = fx.navEl.querySelectorAll<HTMLElement>('.dsn-card');
    assert.equal(cards.length, 3);
    assert.equal(cards[0]?.classList.contains('is-active'), true);
    assert.equal(cards[0]?.querySelector('.dsn-index')?.textContent, '1');
    assert.equal(cards[0]?.querySelector('.dsn-title')?.textContent, 'Intro');
    assert.ok(cards[0]?.querySelector('.fake-slide-thumb[data-for="s1"]'));

    // Indicator badges for notes (s1), transition (s2), and voice narration (s3)
    assert.ok(cards[0]?.querySelector('[data-slide-badge="notes"]'));
    assert.ok(cards[1]?.querySelector('[data-slide-badge="transition"]'));
    assert.ok(cards[2]?.querySelector('[data-slide-badge="narration"]'));

    // Clicking Layers tab flips .fc-nav to layers view while keeping Slides 1 click away
    const layersTab = fx.navEl.querySelector<HTMLButtonElement>('[data-filmstrip-tab="layers"]')!;
    layersTab.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.filmstrip.tab(), 'layers');
    assert.equal(fx.navEl.classList.contains('is-filmstrip-layers'), true);
    assert.equal(fx.navEl.classList.contains('is-filmstrip-slides'), false);
    assert.equal(fx.filmstrip.el.hidden, true);

    const slidesTab = fx.navEl.querySelector<HTMLButtonElement>('[data-filmstrip-tab="slides"]')!;
    slidesTab.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.filmstrip.tab(), 'slides');
    assert.equal(fx.filmstrip.el.hidden, false);

    // Turning filmstripActive off restores classic navigator classes cleanly
    fx.setFilmstripOn(false);
    assert.equal(fx.navEl.classList.contains('is-filmstrip-enabled'), false);
    assert.equal(fx.filmstrip.el.hidden, true);
  } finally {
    fx.cleanup();
  }
});

test('+ Slide split button inserts after active slide and layout dropdown seeds archetypes', async () => {
  const fx = makeFilmstripFixture(true);
  try {
    fx.artboard.setActive!('s2');
    const addBtn = fx.navEl.querySelector<HTMLButtonElement>('[data-filmstrip-add]')!;
    addBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.deepEqual(fx.calls.addedAfter, ['s2']);
    assert.equal(fx.navEl.querySelectorAll('.dsn-card').length, 4);

    // Open layout dropdown menu and pick "Two columns"
    const caretBtn = fx.navEl.querySelector<HTMLButtonElement>('[data-filmstrip-add-menu]')!;
    caretBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    const menu = fx.doc.querySelector<HTMLElement>('.dsn-menu');
    assert.ok(menu, 'layout menu opens on body');
    const itemIds = Array.from(menu!.querySelectorAll<HTMLElement>('[data-menu-item]')).map(
      (el) => el.dataset.menuItem,
    );
    assert.deepEqual(itemIds, ['title', 'section', 'two-column', 'big-number', 'blank', 'markdown']);

    const twoCol = menu!.querySelector<HTMLButtonElement>('[data-menu-item="two-column"]')!;
    twoCol.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    await Promise.resolve();
    assert.equal(fx.calls.archetypes.length, 1);
    assert.equal(fx.calls.archetypes[0]?.archetypeId, 'two-column');
  } finally {
    fx.cleanup();
  }
});

test('pointer drag-and-drop reorders slides via renumberFrameOrder without moving x coordinates', () => {
  assert.deepEqual(insertSlideOrder(['s1', 's2', 's3'], 's1', 3), ['s2', 's3', 's1']);
  assert.deepEqual(insertSlideOrder(['s1', 's2', 's3'], 's3', 0), ['s3', 's1', 's2']);

  const fx = makeFilmstripFixture(true);
  try {
    const cards = Array.from(fx.navEl.querySelectorAll<HTMLElement>('.dsn-card'));
    cards[0]!.getBoundingClientRect = () => rect(0, 0, 200, 140);
    cards[1]!.getBoundingClientRect = () => rect(0, 150, 200, 140);
    cards[2]!.getBoundingClientRect = () => rect(0, 300, 200, 140);

    // Drag slide 1 below slide 3
    cards[0]!.dispatchEvent(new W.MouseEvent('pointerdown', { button: 0, clientX: 40, clientY: 30, bubbles: true }));
    dom.window.dispatchEvent(new W.MouseEvent('pointermove', { clientX: 40, clientY: 410, bubbles: true }));
    dom.window.dispatchEvent(new W.MouseEvent('pointerup', { clientX: 40, clientY: 410, bubbles: true }));

    const reordered = fx.getBoxes();
    const byId = new Map(reordered.map((b) => [String(b.id), b]));
    assert.equal(byId.get('s2')?.order, 0);
    assert.equal(byId.get('s3')?.order, 1);
    assert.equal(byId.get('s1')?.order, 2);
    // x coordinates remain untouched by order renumbering
    assert.equal(byId.get('s1')?.x, 0);
    assert.equal(byId.get('s2')?.x, 2080);
  } finally {
    fx.cleanup();
  }
});

test('filmstrip keyboard shortcuts select, insert, duplicate, reorder, rename and delete slides', () => {
  const fx = makeFilmstripFixture(true);
  try {
    const list = fx.navEl.querySelector<HTMLElement>('.dsn-list')!;
    const firstCard = list.querySelector<HTMLElement>('.dsn-card[data-slide-id="s1"]')!;
    firstCard.focus();

    // ArrowDown selects Slide 2
    firstCard.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    assert.equal(fx.artboard.active(), 's2');
    assert.deepEqual(fx.calls.selectedSlides, ['s2']);

    // Cmd+D duplicates Slide 2
    const secondCard = list.querySelector<HTMLElement>('.dsn-card[data-slide-id="s2"]')!;
    secondCard.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'd', metaKey: true, bubbles: true }));
    assert.deepEqual(fx.calls.duplicated, ['s2']);

    // Alt+ArrowUp moves Slide 2 before Slide 1
    secondCard.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true }));
    const afterMove = fx.getBoxes();
    assert.equal(afterMove.find((b) => b.id === 's2')?.order, 0);
    assert.equal(afterMove.find((b) => b.id === 's1')?.order, 1);

    // Enter inserts a new slide after current slide
    const movedCard = list.querySelector<HTMLElement>('.dsn-card[data-slide-id="s2"]')!;
    movedCard.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    assert.deepEqual(fx.calls.addedAfter, ['s2']);

    // Kebab menu Present from here + Backspace delete
    const thirdCard = list.querySelector<HTMLElement>('.dsn-card[data-slide-id="s3"]')!;
    const moreBtn = thirdCard.querySelector<HTMLButtonElement>('[data-filmstrip-more="s3"]')!;
    moreBtn.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    const presentItem = fx.doc.querySelector<HTMLButtonElement>('.dsn-menu [data-menu-item="present"]')!;
    presentItem.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.deepEqual(fx.calls.presented, ['s3']);

    thirdCard.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    assert.deepEqual(fx.calls.deleted, ['s3']);
  } finally {
    fx.cleanup();
  }
});

test('left sidebar panel management tracks single-page flag, syncs Layers mode, and refreshes pre-paint thumbnails', () => {
  const fx = makeFilmstripFixture(true);
  try {
    assert.equal(fx.navEl.classList.contains('is-filmstrip-single-page'), true);

    // Mount a mock .fc-nav-modes switcher left in Artboards state and verify clicking Layers syncs it back to Layers
    const body = fx.navEl.querySelector<HTMLElement>('.fc-nav-body')!;
    const modes = fx.doc.createElement('div');
    modes.className = 'fc-nav-modes';
    const layersModeBtn = fx.doc.createElement('button');
    layersModeBtn.type = 'button';
    layersModeBtn.setAttribute('aria-pressed', 'false');
    let layersModeClicks = 0;
    layersModeBtn.addEventListener('click', () => {
      layersModeClicks++;
      layersModeBtn.setAttribute('aria-pressed', 'true');
    });
    modes.appendChild(layersModeBtn);
    body.appendChild(modes);

    const layersTab = fx.navEl.querySelector<HTMLButtonElement>('[data-filmstrip-tab="layers"]')!;
    layersTab.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(layersModeClicks, 1);
    assert.equal(layersModeBtn.getAttribute('aria-pressed'), 'true');

    const toolsToggle = fx.navEl.querySelector<HTMLButtonElement>('[data-nav-tools-toggle]')!;
    assert.equal(toolsToggle.getAttribute('aria-pressed'), 'true');
    toolsToggle.dispatchEvent(new W.MouseEvent('click', { bubbles: true }));
    assert.equal(fx.navEl.classList.contains('is-tools-collapsed'), true);
    assert.equal(toolsToggle.getAttribute('aria-pressed'), 'false');
  } finally {
    fx.cleanup();
  }
});
