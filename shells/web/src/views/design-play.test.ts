// SPDX-License-Identifier: MPL-2.0
/**
 * Design playful controls integration tests:
 * verifies Design topbar buttons and compact stage contextual strip share
 * shell-play tokens/states, never interfere with text editing or canvas keys,
 * and persist Hide hints / Show controls alongside Gallery.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/views/design-play.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/tool/design' });
for (const key of [
  'window', 'document', 'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement',
  'Element', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'FocusEvent',
  'localStorage', 'getComputedStyle',
] as const) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
}

class FakePointerEvent extends dom.window.MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  constructor(type: string, init: MouseEventInit & { pointerId?: number; pointerType?: string; isPrimary?: boolean } = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.pointerType = init.pointerType ?? 'mouse';
    this.isPrimary = init.isPrimary ?? true;
  }
}
Object.defineProperty(globalThis, 'PointerEvent', { value: FakePointerEvent, configurable: true, writable: true });
Object.defineProperty(dom.window, 'PointerEvent', { value: FakePointerEvent, configurable: true, writable: true });
Object.defineProperty(globalThis, 'ResizeObserver', {
  value: class { observe() {} disconnect() {} },
  configurable: true,
  writable: true,
});

const { mountDesignTopbar } = await import('./design-topbar.ts');
const { getPlayState, arePlayHintsHidden } = await import('../lib/shell-play.ts');

function mountFixture(opts: { hasSelection?: boolean; onSave?: () => void } = {}) {
  document.body.innerHTML = '';
  const stageEl = document.createElement('div');
  stageEl.className = 'tool-stage';
  const canvasEl = document.createElement('div');
  canvasEl.className = 'tool-canvas';
  document.body.append(stageEl, canvasEl);

  const calls: string[] = [];
  let hasSelection = opts.hasSelection ?? false;
  let scale = 1.5;

  const bar = mountDesignTopbar({
    toolName: 'Lolly Design',
    stageEl,
    canvasEl,
    history: {
      undo: () => calls.push('undo'),
      redo: () => calls.push('redo'),
      register: (sync) => sync(true, false),
    },
    zoom: {
      fitAll: () => calls.push('fitAll'),
      fitArtboard: () => calls.push('fitArtboard'),
      fitSelection: () => calls.push('fitSelection'),
      hasSelection: () => hasSelection,
      zoomBy: (f) => calls.push(`zoomBy:${f}`),
      zoomTo: (a) => { scale = a; calls.push(`zoomTo:${a}`); },
      actual: () => scale,
      subscribe: () => () => {},
    },
    timeline: { toggle: () => calls.push('timeline'), isOpen: () => false },
    navigator: { toggle: () => calls.push('navigator'), isOpen: () => false },
    inspector: { toggle: () => calls.push('inspector'), isOpen: () => false },
    present: () => calls.push('present'),
    exportSheet: () => calls.push('export'),
    model: { getInput: () => false, setInput: () => {} },
    loop: { get: () => false, set: () => {} },
    onFileMenu: () => calls.push('fileMenu'),
    onSave: opts.onSave,
    hasFrames: () => true,
  });

  return {
    stageEl,
    canvasEl,
    bar,
    calls,
    setSelection(v: boolean) { hasSelection = v; bar.sync(); },
  };
}

test('Design topbar shares semantic states and mounts a compact stage contextual strip without obscuring canvas controls', () => {
  localStorage.clear();
  const { stageEl, bar, calls, setSelection } = mountFixture({ hasSelection: false });

  const strip = stageEl.querySelector<HTMLElement>('[data-play-strip]')!;
  const restore = stageEl.querySelector<HTMLButtonElement>('[data-play-restore-hints]')!;
  assert.ok(strip, 'Design stage mounts compact contextual strip');
  assert.ok(strip.classList.contains('play-strip--stage'));
  assert.equal(strip.getAttribute('data-export-hide'), '');
  assert.equal(strip.getAttribute('data-live-hide'), '');
  assert.equal(strip.getAttribute('data-canvas-keys'), 'off');
  assert.equal(strip.hidden, true, 'hidden until a control is focused');

  // Focusing Export reveals the strip with document/zoom context, Export primary verb, and Undo secondary action.
  const exportBtn = bar.el.querySelector<HTMLButtonElement>('[data-topbar="export"]')!;
  exportBtn.dispatchEvent(new FakePointerEvent('pointerdown', { bubbles: true }));
  assert.equal(getPlayState(exportBtn), 'pressed');
  document.dispatchEvent(new FakePointerEvent('pointerup', { bubbles: true }));
  assert.equal(getPlayState(exportBtn), null);

  exportBtn.focus();
  assert.equal(getPlayState(exportBtn), 'focused');
  assert.equal(strip.hidden, false);
  assert.equal(strip.querySelector('[data-play-strip-name]')?.textContent, 'Lolly Design · 150%');
  assert.match(strip.querySelector('[data-play-action="primary"]')?.textContent ?? '', /Export/);
  assert.equal(strip.querySelector('[data-play-action="secondary"]')?.textContent, 'Undo');

  // When a canvas selection exists, the secondary verb upgrades to Zoom to selection.
  setSelection(true);
  assert.equal(strip.querySelector('[data-play-action="secondary"]')?.textContent, 'Zoom to selection');
  strip.querySelector<HTMLButtonElement>('[data-play-action="secondary"]')?.click();
  assert.deepEqual(calls, ['fitSelection']);
  assert.equal(getPlayState(strip), 'committed');

  // Clicking a topbar button flashes committed state and runs its native handler.
  exportBtn.click();
  assert.equal(getPlayState(exportBtn), 'committed');
  assert.ok(calls.includes('export'));

  // Escape inside strip returns focus to the originating topbar control with returned state.
  strip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, exportBtn);
  assert.equal(getPlayState(exportBtn), 'returned');

  // Hide hints and Show controls persist via the shared preference.
  strip.querySelector<HTMLButtonElement>('[data-play-hide-hints]')?.click();
  assert.equal(arePlayHintsHidden(), true);
  assert.equal(strip.hidden, true);
  assert.equal(restore.hidden, false);

  restore.click();
  assert.equal(arePlayHintsHidden(), false);
  assert.equal(strip.hidden, false);
  assert.equal(restore.hidden, true);

  bar.destroy();
  assert.equal(stageEl.querySelector('[data-play-strip]'), null);
  assert.equal(stageEl.querySelector('[data-play-restore-hints]'), null);
  localStorage.clear();
});

test('Design contextual strip hides automatically during text editing so it never conflicts with typing', () => {
  localStorage.clear();
  const { stageEl, bar } = mountFixture();

  const strip = stageEl.querySelector<HTMLElement>('[data-play-strip]')!;
  const exportBtn = bar.el.querySelector<HTMLButtonElement>('[data-topbar="export"]')!;
  exportBtn.focus();
  assert.equal(strip.hidden, false);

  // Focusing a text field hides the strip immediately.
  const editorField = document.createElement('input');
  editorField.type = 'text';
  stageEl.append(editorField);
  editorField.focus();
  assert.equal(strip.hidden, true, 'strip steps aside while editing text');

  // Returning focus to the topbar restores the strip.
  exportBtn.focus();
  assert.equal(strip.hidden, false);

  bar.destroy();
  localStorage.clear();
});
