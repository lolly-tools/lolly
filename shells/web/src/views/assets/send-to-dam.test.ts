// SPDX-License-Identifier: MPL-2.0
/**
 * Assets view mobile uploads-first ordering and permission-gated Send-to-DAM tests.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/assets/send-to-dam.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import type { AssetRef } from '@lolly-tools/core/host-v1';

const dom = new JSDOM('<!DOCTYPE html><body><main></main></body>', { url: 'https://lolly.test/#/a' });
for (const key of [
  'window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent',
  'KeyboardEvent', 'FocusEvent', 'CustomEvent', 'getComputedStyle', 'localStorage', 'CSS', 'HTMLDialogElement',
]) {
  Object.defineProperty(globalThis, key, { value: Reflect.get(dom.window, key), configurable: true, writable: true });
}
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
}
Object.defineProperty(globalThis, 'requestAnimationFrame', { value: (cb: FrameRequestCallback) => { cb(0); return 0; }, configurable: true, writable: true });
Object.defineProperty(globalThis, 'IntersectionObserver', { value: class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }, configurable: true, writable: true });

const { applyOrgDeliveryTargets, clearOrgDeliveryTargets } = await import('../../org/delivery-targets.ts');
const {
  compatibleDamTargetsForAsset,
  damDetailsActionHtml,
  damSendMenuHtml,
  damSendOps,
  enhanceSourcesRail,
  isMobileUploadsFirst,
  matchSourceNodeToDamTarget,
  openConfirmDialog,
  wireDragDrop,
} = await import('./send-to-dam.ts');
const { bodyHtml, renderShared } = await import('./sections.ts');
const { assetsSectionHtml } = await import('./filters.ts');
const { catTileMenuHtml } = await import('./tiles.ts');
import type { CatCtx } from './context.ts';

function userPng(id = 'user/raster/photo-1', name = 'Launch Hero'): AssetRef {
  return {
    id,
    source: 'user',
    type: 'raster',
    format: 'png',
    url: 'blob:https://lolly.test/photo-1',
    meta: { name, bytes: 4096 },
  };
}

function userSvg(id = 'user/vector/logo-1', name = 'Vector Mark'): AssetRef {
  return {
    id,
    source: 'user',
    type: 'vector',
    format: 'svg',
    url: 'blob:https://lolly.test/logo-1',
    meta: { name, bytes: 1024 },
  };
}

function libraryPng(id = 'lib/raster/brand-1', name = 'Brand Photo'): AssetRef {
  return {
    id,
    source: 'library',
    type: 'raster',
    format: 'png',
    url: '/catalog/brand-1.png',
    meta: { name },
  };
}

function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true });
}

function makeDragEvent(type: string, data: Record<string, string>): Event {
  const store = new Map(Object.entries(data));
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      types: [...store.keys()],
      dropEffect: 'none',
      getData: (k: string) => store.get(k) ?? '',
      setData: (k: string, v: string) => { store.set(k, v); },
    },
    configurable: true,
  });
  return event;
}

function makeOrderingCtx(assets: AssetRef[], sourceSelection = 'all'): CatCtx {
  const viewEl = document.createElement('main');
  document.body.replaceChildren(viewEl);
  const cat = {
    viewEl,
    sourceSelection,
    sourceStatuses: [{ id: 'dam', label: 'Brandfolder', status: 'current', count: 50 }],
    allAssets: assets,
    assetById: new Map(assets.map((a) => [a.id, a])),
    hiddenSet: new Set<string>(),
    favSet: new Set<string>(),
    selected: new Set<string>(),
    collapsed: new Set<string>(),
    overrides: {},
    query: '',
    typeFilter: 'all',
    catSort: 'modified',
    catSortRev: false,
    favStripOn: false,
    loadFailed: false,
    trashCount: 0,
    photoTreatments: [],
    iconThemes: [],
    catIconTheme: null,
    catPhotoTreatment: null,
    catFonts: [],
    palette: [],
    SWATCH_DOWNLOADS: [],
    assetPageSizes: new Map(),
    assetPageItems: new Map(),
    deferredBodies: new Map(),
    host: { speech: { isAvailable: () => false } },
    remote: {
      browser: { supported: true },
      html: () => '<section class="cat-remote" data-shared-library><h2>Shared library</h2></section>',
    },
    projects: { active: () => false, html: () => '' },
    thumbs: { assetTile: (ref: AssetRef) => `<div class="cat-tile" data-id="${ref.id}"></div>` },
    tiles: {
      groupSection: (key: string, label: string, _count: number, body: string | (() => string)) =>
        `<section class="cat-group" data-group="${key}"><h3>${label}</h3>${typeof body === 'function' ? body() : body}</section>`,
    },
    bulk: { pruneSelection() {}, syncBulkBar() {} },
    wiring: { reapplyTreatment() {} },
  } as unknown as CatCtx;
  cat.filters = {
    assetsSectionHtml: () => assetsSectionHtml(cat),
    matchesQuery: () => true,
    matchesType: () => true,
    playableHere: () => true,
  } as unknown as CatCtx['filters'];
  return cat;
}

test('mobile viewport places Your uploads before Shared library and connected provider browser on Lolly Work', () => {
  const upload = userPng();
  const damAsset: AssetRef = {
    id: 'ext/dam/1',
    source: 'library',
    type: 'raster',
    format: 'png',
    url: '/catalog/ext/dam/1.png',
    meta: { name: 'DAM Banner', provider: 'dam', providerLabel: 'Brandfolder', providerSections: ['Marketing'] },
  };
  setViewportWidth(390);
  const cat = makeOrderingCtx([upload, damAsset], 'all');
  assert.equal(isMobileUploadsFirst(cat), true);
  const html = bodyHtml(cat);
  const uploadsIdx = html.indexOf('data-group="your-uploads"');
  const providerBrowserIdx = html.indexOf('cat-provider-browser');
  const sharedIdx = html.indexOf('data-shared-library');
  assert.ok(uploadsIdx >= 0, 'renders Your uploads section');
  assert.ok(sharedIdx >= 0, 'renders Shared library section');
  assert.ok(uploadsIdx < sharedIdx, 'Your uploads appears before Shared library on mobile');
  if (providerBrowserIdx >= 0) {
    assert.ok(uploadsIdx < providerBrowserIdx, 'Your uploads appears before connected provider browser on mobile');
  }

  // Dynamic renderShared on mobile inserts Shared library after .cat-assets.
  cat.viewEl.innerHTML = `<div class="catalog-body" data-mobile-uploads-first="true"><section class="cat-assets"><section class="cat-group cat-group--uploads" data-group="your-uploads"></section></section></div>`;
  assert.equal(renderShared(cat), true);
  const body = cat.viewEl.querySelector('.catalog-body')!;
  assert.equal(body.firstElementChild?.classList.contains('cat-assets'), true, 'Your uploads stays first after dynamic shared load on mobile');
  assert.equal(body.lastElementChild?.hasAttribute('data-shared-library'), true, 'Shared library follows .cat-assets on mobile');

  // Explicit provider selection on mobile shows that provider first.
  const focusedDam = makeOrderingCtx([upload, damAsset], '["dam"]');
  assert.equal(isMobileUploadsFirst(focusedDam), false);
  const damHtml = bodyHtml(focusedDam);
  assert.ok(damHtml.indexOf('data-shared-library') < damHtml.indexOf('cat-assets'), 'explicit DAM selection leads when chosen');

  // Desktop viewport preserves desktop order (Shared library first).
  setViewportWidth(1280);
  const desktopCat = makeOrderingCtx([upload, damAsset], 'all');
  assert.equal(isMobileUploadsFirst(desktopCat), false);
  const desktopHtml = bodyHtml(desktopCat);
  assert.ok(desktopHtml.indexOf('data-shared-library') < desktopHtml.indexOf('data-group="your-uploads"'), 'desktop keeps Shared library first');

  // Responsive CSS also reinforces uploads-first below 768px.
  const css = readFileSync(new URL('../../styles/parts/assets.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /\.catalog-body\[data-mobile-uploads-first="true"\] > \.cat-assets \{ order: 0;/);
  assert.match(css, /\.catalog-body\[data-mobile-uploads-first="true"\] > \.cat-remote\[data-shared-library\] \{ order: 1; \}/);
});

test('unpermitted, signed-out, or zero-target users see no Send-to-DAM menu items and no active drop targets', () => {
  clearOrgDeliveryTargets();
  const upload = userPng();
  assert.deepEqual(compatibleDamTargetsForAsset(upload), []);
  assert.equal(damSendMenuHtml(upload), '');
  assert.equal(damDetailsActionHtml(upload), '');

  const viewEl = document.createElement('main');
  viewEl.innerHTML = `<aside class="asset-sources"><div role="tree"><div role="treeitem" data-source-node='["brandfolder-main"]'><div class="asset-source-row"><span>Brandfolder</span></div></div></div></aside><div class="catalog-body"><div class="cat-group cat-group--uploads"><div class="cat-group-body"><div class="cat-tile" data-id="${upload.id}"></div></div></div></div>`;
  document.body.replaceChildren(viewEl);
  const cat = {
    viewEl,
    sourceStatuses: [{ id: 'brandfolder-main', label: 'Brandfolder', status: 'current' }],
    assetById: new Map([[upload.id, upload]]),
    selected: new Set<string>(),
    favSet: new Set<string>(),
    hiddenSet: new Set<string>(),
    actions: { menuHtml: () => '' },
  } as unknown as CatCtx;

  const menu = catTileMenuHtml(cat, upload.id);
  assert.doesNotMatch(menu, /send-dam/);

  const rail = viewEl.querySelector<HTMLElement>('.asset-sources')!;
  enhanceSourcesRail(cat, rail);
  assert.equal(rail.querySelector('[data-dam-drop-target]'), null, 'no active DAM drop targets when unpermitted');

  const unwire = wireDragDrop(cat);
  try {
    const tile = viewEl.querySelector<HTMLElement>('.cat-tile')!;
    tile.dispatchEvent(makeDragEvent('dragstart', { 'text/lolly-asset': upload.id }));
    assert.equal(tile.getAttribute('data-play-state'), null, 'no carrying state when no permitted DAM targets');
    assert.equal(viewEl.querySelector('[data-dam-drop-tray]'), null, 'no drop tray when unpermitted');
  } finally {
    unwire();
  }
});

test('permitted users see Send to <Provider> or Send to DAM… for compatible user uploads only', () => {
  applyOrgDeliveryTargets([
    { id: 'brandfolder-main', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png', 'pdf'], maxBytes: 1024 * 1024, visibility: 'private' },
  ], 'Acme');
  try {
    const png = userPng();
    const svg = userSvg();
    const lib = libraryPng();

    assert.equal(compatibleDamTargetsForAsset(png).length, 1);
    assert.equal(compatibleDamTargetsForAsset(svg).length, 0, 'format mismatch excluded');
    assert.equal(compatibleDamTargetsForAsset(lib).length, 0, 'built-in library asset excluded');

    const singleMenu = damSendMenuHtml(png);
    assert.match(singleMenu, /data-act="send-dam:brandfolder-main"/);
    assert.match(singleMenu, /Send to Brandfolder DAM/);
    assert.match(damDetailsActionHtml(png), /Send to Brandfolder DAM/);
    assert.equal(damSendMenuHtml(svg), '');
    assert.equal(damSendMenuHtml(lib), '');

    // Multiple compatible targets collapse cleanly into "Send to DAM…".
    applyOrgDeliveryTargets([
      { id: 'brandfolder-main', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
      { id: 'press-archive', kind: 's3', label: 'Press Archive', formats: ['png', 'jpg'], maxBytes: 1024 * 1024, visibility: 'private' },
    ], 'Acme');
    const multiMenu = damSendMenuHtml(png);
    assert.match(multiMenu, /data-act="send-dam"/);
    assert.match(multiMenu, /Send to DAM…/);

    const matched = matchSourceNodeToDamTarget('brandfolder-main', 'Brandfolder DAM');
    assert.equal(matched?.destination.id, 'brandfolder-main');
  } finally {
    clearOrgDeliveryTargets();
  }
});

test('drag-and-drop onto a permitted DAM target highlights with Plan 418 tokens, confirms before sending, and shows honest receipt', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; method?: string }> = [];
  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), method: init?.method });
    return new Response(JSON.stringify({
      id: 'del_42',
      destinationId: 'brandfolder-main',
      state: 'awaiting-approval',
      approvalId: 'apr_9',
    }), { status: 202, headers: { 'content-type': 'application/json' } });
  };

  applyOrgDeliveryTargets([
    { id: 'brandfolder-main', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png', 'pdf'], maxBytes: 1024 * 1024, visibility: 'private' },
  ], 'Acme');

  const png = userPng();
  const svg = userSvg();
  const viewEl = document.createElement('main');
  viewEl.innerHTML = `
    <div class="catalog-workspace">
      <aside class="asset-sources">
        <div role="tree">
          <div role="treeitem" data-source-node='["brandfolder-main"]'>
            <div class="asset-source-row"><span>Brandfolder DAM</span></div>
          </div>
        </div>
      </aside>
      <div class="catalog-body">
        <section class="cat-group cat-group--uploads">
          <div class="cat-group-body">
            <div class="cat-tile" data-id="${png.id}" draggable="true"></div>
            <div class="cat-tile" data-id="${svg.id}" draggable="true"></div>
          </div>
        </section>
      </div>
    </div>`;
  document.body.replaceChildren(viewEl);

  const cat = {
    viewEl,
    mounted: true,
    sourcesOpen: true,
    dlDialog: null,
    dlModal: null,
    sourceStatuses: [{ id: 'brandfolder-main', label: 'Brandfolder DAM', status: 'current' }],
    assetById: new Map([[png.id, png], [svg.id, svg]]),
    bulk: {
      credentialedBytes: async () => new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' }),
    },
    downloads: {
      closeDownloadDialog: () => { cat.dlModal?.close(); },
    },
  } as unknown as CatCtx;
  cat.damSend = damSendOps(cat);

  const rail = viewEl.querySelector<HTMLElement>('.asset-sources')!;
  enhanceSourcesRail(cat, rail);
  const targetNode = rail.querySelector<HTMLElement>('[data-dam-drop-target="brandfolder-main"]')!;
  assert.ok(targetNode, 'matching rail provider is marked as a DAM drop target');

  const unwire = wireDragDrop(cat);
  try {
    const pngTile = viewEl.querySelector<HTMLElement>(`.cat-tile[data-id="${png.id}"]`)!;
    pngTile.dispatchEvent(makeDragEvent('dragstart', { 'text/lolly-asset': png.id }));
    assert.equal(pngTile.getAttribute('data-play-state'), 'carrying', 'dragged tile enters Plan 418 carrying state');

    const over = makeDragEvent('dragover', { 'text/lolly-asset': png.id });
    targetNode.dispatchEvent(over);
    assert.equal(over.defaultPrevented, true, 'valid DAM target accepts dragover');
    assert.equal(targetNode.getAttribute('data-play-state'), 'valid-target', 'target enters Plan 418 valid-target state');

    // Dropping opens confirmation dialog and sends NOTHING before user confirms.
    targetNode.dispatchEvent(makeDragEvent('drop', { 'text/lolly-asset': png.id }));
    assert.equal(requests.length, 0, 'dropping never uploads without explicit confirmation');
    const dlg = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm');
    assert.ok(dlg, 'confirmation dialog opens on drop');
    assert.match(dlg.textContent ?? '', /Brandfolder DAM/);
    assert.match(dlg.textContent ?? '', /will leave your device/i);

    // Cancelling sends nothing.
    dlg.querySelector<HTMLButtonElement>('[data-dam-cancel]')!.click();
    assert.equal(requests.length, 0, 'cancelling sends zero requests');

    // Confirming sends to the real org delivery endpoint and reports honest approval receipt.
    openConfirmDialog(cat, png, 'brandfolder-main', targetNode);
    const dlg2 = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm')!;
    dlg2.querySelector<HTMLButtonElement>('[data-dam-confirm]')!.click();
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(requests.length, 1);
    assert.match(requests[0]!.url, /\/api\/v1\/destinations\/brandfolder-main\/deliveries/);
    assert.equal(requests[0]!.method, 'POST');
    const statusText = dlg2.querySelector('.cat-send-status')?.textContent ?? '';
    assert.equal(statusText, 'Approval requested for Brandfolder DAM');
    assert.equal(targetNode.getAttribute('data-play-state'), 'committed', 'target flashes committed only after server receipt');
    cat.downloads.closeDownloadDialog();

    // Dropping an incompatible format (SVG onto PNG/PDF DAM) refuses cleanly with no dialog and no fetch.
    targetNode.dispatchEvent(makeDragEvent('drop', { 'text/lolly-asset': svg.id }));
    assert.equal(requests.length, 1, 'incompatible format triggers zero network requests');
    assert.equal(document.querySelector('dialog.cat-dam-confirm'), null, 'no confirm dialog for incompatible format');
    assert.equal(targetNode.getAttribute('data-play-state'), 'returned', 'target flashes returned on refusal');
  } finally {
    unwire();
    cat.downloads.closeDownloadDialog();
    clearOrgDeliveryTargets();
    globalThis.fetch = originalFetch;
  }
});
