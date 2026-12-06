// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';

const dom = new JSDOM('<!doctype html><html><body><div id="slot"></div></body></html>', {
  url: 'https://lolly.tools/#/unpack',
  pretendToBeVisual: true,
});
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => dom.window.requestAnimationFrame(cb)) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame = ((h: number) => dom.window.cancelAnimationFrame(h)) as typeof cancelAnimationFrame;
(globalThis as { location?: Location }).location = dom.window.location as unknown as Location;

const { registerAssetPlacer } = await import('./asset-placer.ts');
const { readRecentAssets } = await import('./picker-memory.ts');
const { offerPreparationResult } = await import('./prepare-entry.ts');
const {
  hasPendingDesignAssetRef,
  mountSavedToAssetsLine,
  registerBlobAssetSaver,
  returnToShelfSeams,
  saveBlobToAssets,
  takePendingDesignAssetRef,
} = await import('./return-to-shelf.ts');

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 15));

test('mountSavedToAssetsLine renders Saved notice, records Recent, and stashes or places in Design', async () => {
  localStorage.clear();
  const navigated: string[] = [];
  returnToShelfSeams.navigate = (href) => { navigated.push(href); };

  const container = document.getElementById('slot')!;
  const svgRef: AssetRef = {
    id: 'user/upload/1700000001000-brand-mark.svg',
    source: 'user',
    type: 'vector',
    format: 'svg',
    url: 'blob:mark',
    meta: { name: 'brand-mark.svg' },
  };

  mountSavedToAssetsLine(container, { ref: svgRef, label: 'brand-mark.svg' });
  assert.match(container.textContent ?? '', /Saved brand-mark\.svg to Assets\./);
  const btn = container.querySelector<HTMLButtonElement>('[data-return-to-design]')!;
  assert.ok(btn);
  assert.equal(btn.textContent, 'Use in Design');

  // Outside Design: stashes pending asset ref and navigates to #/tool/design.
  returnToShelfSeams.isDesignOpen = () => false;
  btn.click();
  await tick();
  assert.equal(readRecentAssets()[0], svgRef.id);
  assert.equal(hasPendingDesignAssetRef(), true);
  assert.deepEqual(takePendingDesignAssetRef(), svgRef);
  assert.equal(hasPendingDesignAssetRef(), false);
  assert.deepEqual(navigated, ['#/tool/design']);

  // Inside Design with an active placer: places directly without navigating again.
  const placed: string[] = [];
  const off = registerAssetPlacer((ref) => { placed.push(ref.id); return { ok: true }; });
  returnToShelfSeams.isDesignOpen = () => true;
  try {
    btn.click();
    await tick();
    assert.deepEqual(placed, [svgRef.id]);
    assert.deepEqual(navigated, ['#/tool/design']);
  } finally {
    off();
  }

  // Non-visual data records omit the Use in Design button.
  const dataRef: AssetRef = { id: 'user/file-result/op-1', source: 'user', type: 'data', format: 'zip', url: 'blob:zip' };
  mountSavedToAssetsLine(container, { ref: dataRef, label: 'bundle.zip' });
  assert.equal(container.querySelector('[data-return-to-design]'), null);
});

test('offerPreparationResult offers Save to Assets alongside Prepare and swaps in Use in Design', async () => {
  localStorage.clear();
  const savedFiles: string[] = [];
  registerBlobAssetSaver(async (_host, file) => {
    savedFiles.push(file.name);
    return {
      id: `user/upload/1700000002000-${file.name}`,
      source: 'user',
      type: 'video',
      format: 'webm',
      url: 'blob:clip',
      meta: { name: file.name },
    };
  });

  try {
    const host = { assets: {}, log() {} } as unknown as HostV1;
    const direct = await saveBlobToAssets(host, new Blob(['qr'], { type: 'image/svg+xml' }), 'code.svg');
    assert.equal(readRecentAssets()[0], direct.id);

    offerPreparationResult(host, new Blob(['clip'], { type: 'video/webm' }), 'trimmed.webm');
    const offer = document.querySelector<HTMLElement>('.prepare-offer')!;
    assert.ok(offer);
    assert.match(offer.textContent ?? '', /Prepare this copy for sharing/);

    const saveBtn = offer.querySelector<HTMLButtonElement>('[data-save-asset]')!;
    assert.ok(saveBtn);
    assert.equal(saveBtn.textContent, 'Save to Assets');
    saveBtn.click();
    await tick();

    assert.deepEqual(savedFiles, ['code.svg', 'trimmed.webm']);
    assert.match(offer.textContent ?? '', /Saved trimmed\.webm to Assets\./);
    const useBtn = offer.querySelector<HTMLButtonElement>('[data-return-to-design]')!;
    assert.ok(useBtn);

    returnToShelfSeams.isDesignOpen = () => false;
    useBtn.click();
    await tick();
    assert.equal(document.querySelector('.prepare-offer'), null, 'Use in Design dismisses the transient offer');
    assert.equal(takePendingDesignAssetRef()?.meta?.name, 'trimmed.webm');
  } finally {
    registerBlobAssetSaver(null);
  }
});
