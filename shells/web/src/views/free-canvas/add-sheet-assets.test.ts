// SPDX-License-Identifier: MPL-2.0
/**
 * Phone compact Add sheet Assets tab contract (M2):
 *   - `Add` tab is active by default, keeping all existing `.fc-pop-item` rows visible,
 *   - tapping `Assets` embeds `host.assets.pick` inside `.fc-add-sheet` with no new phone bar,
 *   - choosing an asset places it on the Design canvas and closes the Add sheet.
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

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true, url: 'https://lolly.test/' });
for (const k of [
  'window', 'document', 'HTMLElement', 'Element', 'KeyboardEvent', 'Event', 'CustomEvent',
  'MouseEvent', 'Node', 'getComputedStyle', 'MutationObserver', 'AbortController',
]) {
  (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k];
}
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => dom.window.requestAnimationFrame(cb)) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame = ((h: number) => dom.window.cancelAnimationFrame(h)) as typeof cancelAnimationFrame;
(globalThis as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
(globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} disconnect() {} };

const { initFreeCanvas } = await import('../free-canvas.ts');

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
  left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() { return this; },
} as DOMRect);

test('compact Add sheet offers Add and Assets tabs and places a chosen asset onto the canvas', async () => {
  const doc = dom.window.document;
  const viewEl = doc.createElement('div');
  const stageEl = doc.createElement('div');
  const canvasEl = doc.createElement('div');
  stageEl.appendChild(canvasEl);
  viewEl.appendChild(stageEl);
  doc.body.appendChild(viewEl);
  stageEl.getBoundingClientRect = () => rect(0, 0, 390, 760);
  canvasEl.getBoundingClientRect = () => rect(0, 0, 390, 760);

  let boxes: Array<Record<string, unknown>> = [];
  const subs: Array<() => void> = [];
  const runtime = {
    getModel: () => [{ id: 'boxes', value: boxes }],
    setInput(id: string, value: unknown) {
      if (id === 'boxes') boxes = value as Array<Record<string, unknown>>;
      for (const s of subs) s();
    },
    subscribe(fn: () => void) { subs.push(fn); return () => { subs.splice(subs.indexOf(fn), 1); }; },
  };

  let capturedPickOpts: Record<string, unknown> | null = null;
  const host = {
    assets: {
      pick: async (opts: Record<string, unknown>) => {
        capturedPickOpts = opts;
        const embed = opts.embed as HTMLElement;
        const stub = doc.createElement('div');
        stub.className = 'embedded-picker-stub';
        embed.appendChild(stub);
        return null;
      },
    },
  };

  const handle = initFreeCanvas({
    viewEl,
    stageEl,
    canvasEl,
    runtime: runtime as never,
    host: host as never,
    input: {
      id: 'boxes',
      fields: [],
      canvas: {
        idField: 'id', xField: 'x', yField: 'y', wField: 'w', hField: 'h', rotationField: 'rot',
        fillField: 'bg', imageField: 'image', fitField: 'fit', labelField: 'name', pathField: 'path',
        addKinds: [
          { id: 'box', label: 'Box', seed: { kind: 'box' } },
          { id: 'image', label: 'Image', seed: { kind: 'image' } },
          { id: 'frame', label: 'Artboard', seed: { kind: 'frame', bg: '#ffffff' } },
        ],
      } as never,
    },
    nativeW: 1000,
    nativeH: 1000,
    setCanvasSize: () => {},
  } as never);

  try {
    stageEl.dataset.designLayout = 'compact';
    const anchor = doc.createElement('button');
    anchor.getBoundingClientRect = () => rect(20, 700, 72, 44);
    stageEl.appendChild(anchor);

    handle.design.openAddMenu!(anchor);
    const sheet = doc.querySelector<HTMLElement>('.fc-popover.fc-add-sheet')!;
    assert.ok(sheet, 'compact Add sheet opened');

    const addTab = sheet.querySelector<HTMLButtonElement>('[data-add-tab="add"]')!;
    const assetsTab = sheet.querySelector<HTMLButtonElement>('[data-add-tab="assets"]')!;
    assert.ok(addTab && assetsTab, 'both Add and Assets tabs exist');
    assert.equal(addTab.getAttribute('aria-selected'), 'true');
    assert.equal(assetsTab.getAttribute('aria-selected'), 'false');
    assert.equal(capturedPickOpts, null, 'picker is not mounted until Assets tab is tapped');

    const itemLabels = [...sheet.querySelectorAll('.fc-pop-item')].map((el) => el.textContent);
    assert.deepEqual(itemLabels, ['Box', 'Image', 'Artboard', 'Line', 'Pen', 'Pencil']);

    // Tap Assets tab -> mounts embedded picker in shelfMode inside the Add sheet.
    assetsTab.click();
    assert.equal(assetsTab.getAttribute('aria-selected'), 'true');
    assert.equal(sheet.querySelector<HTMLElement>('[data-add-pane="add"]')!.hidden, true);
    const assetsPane = sheet.querySelector<HTMLElement>('[data-add-pane="assets"]')!;
    assert.equal(assetsPane.hidden, false);
    assert.ok(capturedPickOpts, 'picker mounted on Assets tab tap');
    assert.ok(assetsPane.querySelector('.embedded-picker-stub'));

    const collect = (capturedPickOpts as { collect: { shelfMode: boolean; onAsset(ref: AssetRef): Promise<{ ok: boolean }> } }).collect;
    assert.equal(collect.shelfMode, true);

    const markRef: AssetRef = {
      id: 'lolly/logo/primary',
      source: 'library',
      type: 'vector',
      format: 'svg',
      width: 240,
      height: 120,
      url: 'blob:logo',
      meta: { name: 'Primary Logo' },
    };
    const res = await collect.onAsset(markRef);
    assert.equal(res.ok, true);
    assert.equal(boxes.length, 1, 'chosen asset placed onto Design canvas');
    assert.deepEqual(boxes[0]!.image, markRef);
    assert.equal(doc.querySelector('.fc-popover'), null, 'Add sheet closed after placing asset');
    assert.equal((capturedPickOpts as { signal: AbortSignal }).signal.aborted, true, 'closing sheet aborts embedded picker');
  } finally {
    handle.destroy();
    viewEl.remove();
    doc.body.innerHTML = '';
  }
});
