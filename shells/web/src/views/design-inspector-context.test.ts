// SPDX-License-Identifier: MPL-2.0
/**
 * The design-system context strip in Design's Document controls (plan 286 section 5.1).
 *
 * The inspector's Style & look section shows which design system, render version and
 * theme choices the document draws with, above the Theme row the choices are made in.
 * This file pins the column half: the strip is drawn from the theme port, it says
 * whether the document chose its own theme choices, its two actions go back through
 * the port and never through the document's inputs, and it repaints when the choice
 * changes. The port itself is tested in lib/document-theme-context.test.ts.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/design-inspector-context.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { initDesignInspector } from './design-inspector.ts';
import type { ArtboardPort, ModelPort, SelectionPort } from './design-ports.ts';
import type { Box, BoxFieldConfig } from './free-canvas-math.ts';
import type { TokensSnapshot } from '@lolly-tools/core/host-v1';
import type { DocumentThemePort, DocumentTokenContext, ThemeSelection } from '../lib/document-theme.ts';

// ── jsdom bootstrap (design-inspector.test.ts's, trimmed to this column) ──────
const dom = new JSDOM('<!DOCTYPE html><body></body>');
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'KeyboardEvent', 'Event', 'MouseEvent', 'Node', 'getComputedStyle']) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
(dom.window as unknown as { CSS: { escape(s: string): string } }).CSS = {
  escape: (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`),
};
globalThis.CSS = (dom.window as unknown as { CSS: typeof globalThis.CSS }).CSS;
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
  dom.window.setTimeout(() => cb(0), 0) as unknown as number) as typeof requestAnimationFrame;
const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as unknown as Storage;

// ── the document under test ───────────────────────────────────────────────────

const CFG = {
  idField: 'id', xField: 'x', yField: 'y', wField: 'w', hField: 'h',
  fillField: 'bg', textField: 'text',
} as unknown as BoxFieldConfig;

const SNAPSHOT: TokensSnapshot = {
  document: {
    base: {}, light: {}, dark: {},
    $themes: [{ name: 'light', selectedTokenSets: { base: 'enabled', light: 'enabled' } }, { name: 'dark', selectedTokenSets: { base: 'enabled', dark: 'enabled' } }],
  },
  system: { id: 'starter', label: 'Starter', active: true, locked: false, source: 'shipped', headId: null },
  version: 'latest',
  selection: { choices: { '': 'light' } },
};

/**
 * A theme port over one light/dark group, recording what the strip asks of the port.
 * `hooks.changed` stands in for the controller's `onChange`, which the session wires
 * to the inspector's `sync()`; a test that sets it gets the production rebuild.
 */
function themePort(opts: { selection?: ThemeSelection; groups?: boolean; context?: boolean } = {}) {
  let selection = opts.selection;
  const calls: string[] = [];
  const hooks = { changed: () => {} };
  const port: DocumentThemePort = {
    groups: () => (opts.groups === false ? [] : [{
      id: '', label: 'Theme', kind: 'mode', canonical: 'light',
      options: [{ id: 'light', label: 'Light', canonical: true }, { id: 'dark', label: 'Dark', canonical: false }], active: selection?.[''] ?? 'light',
    }]),
    choose: async (group, option) => { calls.push(`choose ${option}`); selection = { [group]: option }; hooks.changed(); },
    ...(opts.context === false ? {} : {
      context: (): DocumentTokenContext => (selection ? { snapshot: SNAPSHOT, selection } : { snapshot: SNAPSHOT }),
      inspect: async () => { calls.push('inspect'); },
      follow: async () => { calls.push('follow'); selection = undefined; hooks.changed(); },
    }),
  };
  return { port, calls, hooks };
}

function mount(theme: DocumentThemePort) {
  document.body.innerHTML = '<div id="stage"><div id="tool-canvas"></div></div>';
  const stageEl = document.getElementById('stage')!;
  const canvasEl = document.getElementById('tool-canvas')!;
  canvasEl.style.width = '1600px';
  canvasEl.style.height = '900px';
  let rows: Box[] = [];
  const subs: Array<() => void> = [];
  const inputs = new Map<string, unknown>([['background', '#0b1220']]);
  const writes: string[] = [];
  const model: ModelPort = {
    blockId: 'boxes',
    cfg: CFG,
    frame: null,
    getBoxes: () => rows,
    commit: (next) => { writes.push('commit'); rows = next; subs.slice().forEach((f) => { f(); }); },
    setField: () => { writes.push('setField'); },
    subscribe: (cb) => { subs.push(cb); return () => { const i = subs.indexOf(cb); if (i >= 0) subs.splice(i, 1); }; },
    getInput: (id) => inputs.get(id),
    setInput: (id, value) => { writes.push(`setInput ${id}`); inputs.set(id, value); subs.slice().forEach((f) => { f(); }); },
  };
  // Nothing selected, so the column shows the Document section.
  const selection: SelectionPort = { get: () => [], set: () => {}, onChange: () => () => {} };
  const artboard: ArtboardPort = { active: () => '', focus: () => {}, onChange: () => () => {} };
  const handle = initDesignInspector({
    stageEl, canvasEl, model, selection, artboard, theme,
    actions: { pickImage: () => {}, openGradient: () => {}, arrange: () => {}, openTimeline: () => {}, openStudio: () => {} },
  });
  const slot = document.createElement('div');
  slot.className = 'edge-dock-slot';
  stageEl.appendChild(slot);
  slot.appendChild(handle.el);
  return {
    el: handle.el,
    writes,
    strip: () => handle.el.querySelector<HTMLElement>('[data-sec="look"] [data-token-context]'),
    themeRow: () => handle.el.querySelector<HTMLElement>('.fc-seg[data-seg="lolly-doc-theme-0"]'),
    sync: () => handle.sync(),
    destroy: () => { handle.destroy(); document.body.innerHTML = ''; },
  };
}

const settle = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

// ── tests ─────────────────────────────────────────────────────────────────────

test('Style & look leads with interactive theme controls and places the compact Design system row at the foot', () => {
  const h = mount(themePort().port);
  try {
    const strip = h.strip();
    assert.ok(strip, 'the Design system row is in Style & look');
    assert.equal(strip!.getAttribute('role'), 'group');
    assert.equal(strip!.getAttribute('aria-label'), 'Design system context');
    assert.equal(strip!.dataset.tokenContextScope, 'system');
    const text = strip!.textContent!;
    for (const part of ['Design system', 'Starter', 'Tokens']) assert.match(text, new RegExp(part));
    assert.doesNotMatch(text, /Render version|Bundled with this app|Source and fallbacks/, 'no uneditable diagnostic dump in Style & look');
    assert.equal(strip!.querySelector('[data-token-context-follow]'), null, 'a document following the design system has nothing to reset');
    assert.ok(h.themeRow()!.compareDocumentPosition(strip!) & 4, 'interactive Theme row leads before the Design system summary row');
  } finally { h.destroy(); }
});

test('a document with its own choices offers Reset, and both actions go to the port, never to the inputs', async () => {
  const theme = themePort({ selection: { '': 'dark' } });
  const h = mount(theme.port);
  try {
    const strip = h.strip()!;
    assert.equal(strip.dataset.tokenContextScope, 'document');
    assert.ok(strip.querySelector('[data-token-context-follow]'));
    strip.querySelector<HTMLButtonElement>('[data-token-context-inspect]')!.click();
    strip.querySelector<HTMLButtonElement>('[data-token-context-follow]')!.click();
    await settle();
    assert.deepEqual(theme.calls, ['inspect', 'follow']);
    assert.deepEqual(h.writes, [], 'no document input write, so no undo step and no design-system write');
  } finally { h.destroy(); }
});

test('the Design system row repaints when the document choice changes', async () => {
  const theme = themePort();
  const h = mount(theme.port);
  try {
    assert.equal(h.strip()!.dataset.tokenContextScope, 'system');
    [...h.themeRow()!.querySelectorAll<HTMLButtonElement>('.fc-seg-btn')][1]!.click();
    await settle();
    assert.deepEqual(theme.calls, ['choose dark']);
    h.sync();
    assert.equal(h.strip()!.dataset.tokenContextScope, 'document');
    h.strip()!.querySelector<HTMLButtonElement>('[data-token-context-follow]')!.click();
    await settle();
    h.sync();
    assert.equal(h.strip()!.dataset.tokenContextScope, 'system');
  } finally { h.destroy(); }
});

test('focus survives the rebuild when Reset clears document theme overrides', async () => {
  const theme = themePort({ selection: { '': 'dark' } });
  const h = mount(theme.port);
  theme.hooks.changed = () => { h.sync(); };
  try {
    [...h.themeRow()!.querySelectorAll<HTMLButtonElement>('.fc-seg-btn')][0]!.click();
    await settle();
    assert.deepEqual(theme.calls, ['choose light']);
    [...h.themeRow()!.querySelectorAll<HTMLButtonElement>('.fc-seg-btn')][1]!.click();
    await settle();
    const follow = h.strip()!.querySelector<HTMLButtonElement>('[data-token-context-follow]')!;
    follow.focus();
    follow.click();
    await settle();
    assert.deepEqual(theme.calls, ['choose light', 'choose dark', 'follow']);
    assert.equal(h.strip()!.querySelector('[data-token-context-follow]'), null, 'nothing left to reset');
    assert.ok(h.el.contains(document.activeElement), 'focus stays in the column, not on the page');
    assert.ok(document.activeElement!.hasAttribute('data-token-context-inspect'), 'focus moves to the Tokens action');
  } finally { h.destroy(); }
});

test('one theme still shows the strip; a port with no context shows only the Theme row', () => {
  const single = mount(themePort({ groups: false }).port);
  try {
    assert.ok(single.strip(), 'a design system with nothing to choose still says what the document draws with');
    assert.equal(single.themeRow(), null);
  } finally { single.destroy(); }
  const bare = mount(themePort({ context: false }).port);
  try {
    assert.equal(bare.strip(), null);
    assert.ok(bare.themeRow());
  } finally { bare.destroy(); }
});

test('tapping a theme option in a scrolled inspector keeps scrollTop across delayed theme and audit repaints', async () => {
  const theme = themePort();
  const h = mount(theme.port);
  const scroll = h.el.querySelector<HTMLElement>('.fc-insp-scroll')!;
  theme.hooks.changed = () => {
    setTimeout(() => { h.sync(); }, 25);
  };
  // Simulate iOS WebKit resetting scrollTop whenever innerHTML shrinks content mid-rebuild.
  const rawDesc = Object.getOwnPropertyDescriptor(dom.window.Element.prototype, 'innerHTML')!;
  Object.defineProperty(scroll, 'innerHTML', {
    configurable: true,
    get() { return rawDesc.get!.call(this); },
    set(v: string) { rawDesc.set!.call(this, v); scroll.scrollTop = 0; },
  });
  try {
    scroll.scrollTop = 172;
    const darkBtn = [...h.themeRow()!.querySelectorAll<HTMLButtonElement>('.fc-seg-btn')][1]!;
    darkBtn.click();
    assert.equal(document.activeElement, document.body);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(scroll.scrollTop, 172, 'scrollTop survives both delayed theme repaint and mounted audit repaint');
    assert.equal(h.strip()!.dataset.tokenContextScope, 'document');
  } finally { h.destroy(); }
});
