// SPDX-License-Identifier: MPL-2.0
/**
 * Shelf-mode contract for `views/picker.ts` (M6a):
 *   - `shelfMode` opens on asset tabs (Catalogue or Private assets), never forcing Tools first,
 *   - the Tools tab shows "Make an image from a tool" without session quick-add buttons,
 *   - choosing a tool opens `editTool` in insert mode; cancelling at any depth returns to the shelf,
 *   - committing a nested tool render hands the AssetRef to `collect.onAsset` while keeping the shelf open.
 */
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { AssetRef } from '@lolly-tools/core/host-v1';

registerHooks({
  load(url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) {
    if (url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: 'export default {};' };
    return next(url, ctx);
  },
} as Parameters<typeof registerHooks>[0]);

const dom = new JSDOM('<!DOCTYPE html><body><div id="shelf"></div></body>', {
  pretendToBeVisual: true,
  url: 'https://lolly.test/',
});
for (const k of [
  'window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLImageElement',
  'Element', 'Node', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'DOMParser',
  'getComputedStyle', 'MutationObserver', 'IntersectionObserver', 'localStorage',
]) {
  const v = (dom.window as unknown as Record<string, unknown>)[k];
  if (v !== undefined) (globalThis as Record<string, unknown>)[k] = v;
}
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => dom.window.requestAnimationFrame(cb)) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame = ((h: number) => dom.window.cancelAnimationFrame(h)) as typeof cancelAnimationFrame;
(globalThis as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
(globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
if (!(globalThis as Record<string, unknown>).IntersectionObserver) {
  (globalThis as Record<string, unknown>).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
}

const { openPicker } = await import('./picker.ts');

const TOOLS = [
  { id: 'qr-code', name: 'QR Code', exportable: true, formats: ['svg', 'png'] },
  { id: 'badge-maker', name: 'Badge Maker', exportable: true, formats: ['svg', 'png'] },
];
(dom.window as unknown as Record<string, unknown>).__toolIndex = { tools: TOOLS };

const mark: AssetRef = { id: 'lolly/mark', source: 'library', type: 'vector', format: 'svg', url: 'blob:mark', meta: { name: 'Mark', tags: ['logo'] } };

function makeHost() {
  return {
    capabilities: [],
    log() {},
    profile: { get: async () => ({}), set: async () => {} },
    state: { list: async () => [], load: async () => null, save: async () => {}, delete: async () => {} },
    compose: { render: async () => null, renderUrl: async () => null, _describeUrl: async () => null },
    assets: {
      query: async () => [mark],
      get: async (id: string) => (id === mark.id ? mark : null),
      isAvailable: async () => true,
      _listUserAssets: async () => [],
      _userAssetsCount: async () => 0,
      _deleteUserAsset: async () => {},
      _iconThemes: async () => [],
      _photoTreatments: async () => [],
      _uploadUserAsset: async () => {},
    },
  };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await new Promise<void>((r) => setTimeout(r, 0));
};

test('shelfMode opens on Catalogue, renders Make an image from a tool, and delivers nested renders without closing', async () => {
  localStorage.clear();
  const hostEl = document.getElementById('shelf')!;
  const abort = new AbortController();
  const placed: AssetRef[] = [];
  const editorLog: string[] = [];
  let nextResult: AssetRef | null = null;

  void openPicker(makeHost() as never, {
    embed: hostEl,
    signal: abort.signal,
    type: 'image',
    motion: true,
    allowUpload: true,
    editTool: async (url: string, mode?: string) => {
      editorLog.push(`${mode ?? 'none'}:${url}`);
      return nextResult;
    },
    collect: {
      assetsOnly: false,
      shelfMode: true,
      folderName: 'Assets',
      onAsset: async (ref: AssetRef) => { placed.push(ref); return { ok: true, label: 'Placed' }; },
      onSession: async () => false,
      onOpenTool() { throw new Error('shelfMode must not navigate away on tool click'); },
      onQuickAddTool: async () => false,
    },
  } as never);
  await settle();

  const panel = hostEl.querySelector<HTMLElement>('.asset-picker-panel')!;
  assert.ok(panel);
  const activeTab = () => panel.querySelector<HTMLElement>('.asset-picker-tab[aria-selected="true"]')?.dataset.tab;
  assert.equal(activeTab(), 'library', 'shelfMode starts on Catalogue rather than Tools');

  const toolsTab = panel.querySelector<HTMLButtonElement>('.asset-picker-tab[data-tab="tools"]')!;
  assert.ok(toolsTab, 'Tools tab is offered on the shelf');
  toolsTab.click();
  await settle();
  assert.equal(activeTab(), 'tools');

  const toolsPane = panel.querySelector<HTMLElement>('[data-pane="tools"]')!;
  assert.equal(toolsPane.hidden, false);
  assert.match(toolsPane.textContent ?? '', /Make an image from a tool/);
  assert.equal(toolsPane.querySelector('[data-quickadd-tool]'), null, 'no folder quick-add button on the shelf');

  // Cancelling a nested tool edit leaves the shelf open on the Tools tab.
  nextResult = null;
  toolsPane.querySelector<HTMLButtonElement>('[data-tool-id="qr-code"]')!.click();
  await settle();
  assert.equal(editorLog.length, 1);
  assert.match(editorLog[0]!, /^insert:/);
  assert.equal(placed.length, 0);
  assert.equal(panel.isConnected, true);
  assert.equal(activeTab(), 'tools');

  // Committing a nested tool edit hands the rendered AssetRef to onAsset and keeps the shelf open.
  const qrRender: AssetRef = { id: 'lolly:qr-code?format=svg', source: 'user', type: 'vector', format: 'svg', url: 'blob:qr', meta: { name: 'QR Code' } };
  nextResult = qrRender;
  toolsPane.querySelector<HTMLButtonElement>('[data-tool-id="qr-code"]')!.click();
  await settle();
  assert.deepEqual(placed, [qrRender]);
  assert.equal(panel.isConnected, true, 'shelf stays open after placing a tool render');

  abort.abort();
  await settle();
});
