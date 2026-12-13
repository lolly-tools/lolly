// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
const win = dom.window as unknown as Window & typeof globalThis;
globalThis.window = win;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.requestAnimationFrame = ((fn: FrameRequestCallback) => setTimeout(() => fn(0), 0)) as unknown as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as unknown as typeof cancelAnimationFrame;

const mm = ((q: string) => ({
  get matches() { return q.includes('pointer: coarse'); },
  media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
})) as unknown as typeof globalThis.matchMedia;
win.matchMedia = mm;
globalThis.matchMedia = mm;
function size(width: number, height: number): void {
  Object.defineProperty(win, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: height, configurable: true });
}

const { followSplitPane } = await import('./split-inspector.ts');
const { startLayoutPosture, NATIVE_FOLD_EVENT } = await import('./layout-posture.ts');

test('the asset dialog owns its divider only in two columns', () => {
  size(890, 626);
  const stop = startLayoutPosture(win);
  const dialog = document.createElement('dialog');
  document.body.append(dialog);
  const off = followSplitPane(dialog);
  try {
    assert.ok(dialog.classList.contains('is-split-pane'));
    assert.ok(dialog.querySelector('.split-divider'));
    assert.equal(document.documentElement.hasAttribute('data-edge-dock'), false);
    win.dispatchEvent(new win.CustomEvent(NATIVE_FOLD_EVENT, { detail: { state: 'half-opened', orientation: 'horizontal', bounds: { x: 0, y: 313, width: 890, height: 0 }, isSeparating: true, occlusion: 'none' } }));
    assert.equal(dialog.classList.contains('is-split-pane'), false);
    assert.equal(dialog.querySelector('.split-divider'), null);
  } finally { off(); stop(); dialog.remove(); }
});
