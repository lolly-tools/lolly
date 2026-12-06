// SPDX-License-Identifier: MPL-2.0
/**
 * The assets shelf: the picker in a floating, dockable window, handing each choice to whatever is open.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/assets-shelf.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';

const dom = new JSDOM('<!doctype html><html><body><main id="view"></main></body></html>', { url: 'https://lolly.tools/', pretendToBeVisual: true });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
(globalThis as { location?: Location }).location = dom.window.location as unknown as Location;
let mobile = false;
const mm = (q: string) => ({ matches: q.includes('max-width: 640px') ? mobile : !mobile, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
(globalThis.window as { matchMedia?: unknown }).matchMedia = mm;
(globalThis as { matchMedia?: unknown }).matchMedia = mm;

const { assetsShelfSeams, closeAssetsShelf, isAssetsShelfOpen, openAssetsShelf, toggleAssetsShelf } = await import('./assets-shelf.ts');
const { registerAssetPlacer } = await import('../lib/asset-placer.ts');

type Opts = Parameters<typeof assetsShelfSeams.openPicker>[1];
const mounts: Opts[] = [];
assetsShelfSeams.host = () => ({}) as HostV1;
assetsShelfSeams.openPicker = async (_host, opts) => { mounts.push(opts); return null; };
const logo = { id: 'lolly/logo/primary', type: 'vector' } as AssetRef;

test('the shelf is the picker in a window that stays, and each choice goes to what is open', async () => {
  mobile = false;
  const placed: string[] = [];
  assetsShelfSeams.place = async (ref) => { placed.push(ref.id); return { ok: true, label: 'Picture' }; };

  assert.equal(openAssetsShelf(), true);
  assert.equal(isAssetsShelfOpen(), true);
  const shelf = document.querySelector<HTMLElement>('.dock-win.assets-shelf')!;
  assert.ok(shelf);
  assert.equal(shelf.dataset.panel, 'assets');
  assert.equal(shelf.classList.contains('is-floating'), true, 'it opens floating');
  assert.equal(shelf.querySelector('.dock-win-title')!.textContent, 'Assets');
  assert.equal(mounts.length, 1);
  const opts = mounts[0]!;
  assert.equal(opts.embed, shelf.querySelector('.dock-win-body'), 'the picker draws inside the window, not in a dialog');
  assert.equal(opts.collect.assetsOnly, false);
  assert.equal(opts.collect.shelfMode, true);
  assert.equal(opts.signal.aborted, false);
  assert.deepEqual(await opts.collect.onAsset(logo), { ok: true, label: 'Picture' });
  assert.deepEqual(placed, [logo.id]);

  // Nested tool editing routes through the open view's registered placer.
  const nestedCalls: Array<{ url: string; mode?: string }> = [];
  const offPlacer = registerAssetPlacer(
    async () => ({ ok: true }),
    { editTool: async (url, mode) => { nestedCalls.push({ url, mode }); return logo; } },
  );
  try {
    assert.deepEqual(await opts.editTool('https://lolly.tools/#/t/qr-code', 'insert'), logo);
    assert.deepEqual(nestedCalls, [{ url: 'https://lolly.tools/#/t/qr-code', mode: 'insert' }]);
  } finally {
    offPlacer();
  }

  // Asking again brings the same shelf forward; the picker is not mounted twice.
  assert.equal(openAssetsShelf(), true);
  assert.equal(mounts.length, 1);
  assert.equal(document.querySelectorAll('.assets-shelf').length, 1);

  closeAssetsShelf();
  assert.equal(isAssetsShelfOpen(), false);
  assert.equal(opts.signal.aborted, true, 'closing the window ends the picker');
  assert.equal(document.querySelector('.assets-shelf'), null);

  // Toggle opens a fresh picker, then closes the shelf again.
  assert.equal(toggleAssetsShelf(), true);
  assert.equal(mounts.length, 2);
  assert.equal(toggleAssetsShelf(), true);
  assert.equal(isAssetsShelfOpen(), false);
});

test('a phone, or a page with no host yet, keeps the picker sheet and the Assets view', () => {
  mobile = true;
  assert.equal(openAssetsShelf(), false);
  mobile = false;
  assetsShelfSeams.host = () => null;
  assert.equal(openAssetsShelf(), false);
  assert.equal(isAssetsShelfOpen(), false);
  assetsShelfSeams.host = () => ({}) as HostV1;
});

test('a header button opens and closes the shelf and says which', async () => {
  const { createAssetsShelfButton } = await import('./assets-shelf.ts');
  mobile = false;
  const button = createAssetsShelfButton({ className: 'history-btn tool-assets-btn' });
  document.body.append(button);
  assert.equal(button.getAttribute('aria-label'), 'Assets');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  button.click();
  assert.equal(isAssetsShelfOpen(), true);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  // Closing the shelf from its own window is heard by the button too.
  closeAssetsShelf();
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  button.click();
  button.click();
  assert.equal(isAssetsShelfOpen(), false);
  // A button that has left the page stops listening, so a later change leaves the button alone.
  button.remove();
  openAssetsShelf();
  openAssetsShelf();
  closeAssetsShelf();
  assert.equal(button.getAttribute('aria-pressed'), 'false');
});

test('a list view for finding by name is one press away and is remembered', () => {
  mobile = false;
  localStorage.removeItem('lolly:assetsShelfList');
  assert.equal(openAssetsShelf(), true);
  const shelf = document.querySelector<HTMLElement>('.assets-shelf')!;
  const list = shelf.querySelector<HTMLButtonElement>('[data-docs-act="list"]')!;
  assert.equal(list.getAttribute('aria-label'), 'List');
  assert.equal(list.getAttribute('aria-pressed'), 'false');
  assert.equal(shelf.classList.contains('is-list'), false);
  list.click();
  assert.equal(shelf.classList.contains('is-list'), true);
  assert.equal(list.getAttribute('aria-pressed'), 'true');
  assert.equal(localStorage.getItem('lolly:assetsShelfList'), '1');
  // Opening the shelf again adds no second button.
  closeAssetsShelf();
  openAssetsShelf();
  assert.equal(document.querySelectorAll('.assets-shelf [data-docs-act="list"]').length, 1);
  list.click();
  assert.equal(localStorage.getItem('lolly:assetsShelfList'), '0');
  closeAssetsShelf();
});
