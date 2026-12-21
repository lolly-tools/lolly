// SPDX-License-Identifier: MPL-2.0
/**
 * Assets view mobile uploads-first ordering and permission-gated Send-to-DAM tests.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/assets/send-to-dam.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { embedC2pa } from '../../../../../engine/src/c2pa.ts';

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
const { registerSessionSource } = await import('../../lib/session-source.ts');
const { mountAssetSourceNavigation } = await import('../../components/asset-source-navigation.ts');
const {
  classifyDamAsset,
  compatibleDamTargetsForAsset,
  damDetailsActionHtml,
  damSendMenuHtml,
  damSendOps,
  enhanceSourcesRail,
  isMobileUploadsFirst,
  matchSourceNodeToDamTarget,
  matchSourceNodeToDamTargets,
  openConfirmDialog,
  wireDragDrop,
} = await import('./send-to-dam.ts');
const { bodyHtml, renderShared, syncMobileUploadsOrder } = await import('./sections.ts');
const { assetsSectionHtml } = await import('./filters.ts');
const { catTileMenuHtml } = await import('./tiles.ts');
import type { CatCtx } from './context.ts';

/** Minimal valid 1x1 PNG for real C2PA signing/verification tests. */
const TINY_PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
  0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54,
  0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

let signedPngCache: Uint8Array | null = null;
async function makeSignedLollyPng(): Promise<Uint8Array> {
  if (signedPngCache) return signedPngCache;
  signedPngCache = await embedC2pa(TINY_PNG, 'png', {
    title: 'Launch Hero',
    environment: { format: 'png', tool: 'poster', version: '1.0.0' },
  });
  return signedPngCache;
}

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

function sharedProjectPng(id = 'project/p1/f1', name = 'Shared Original.png'): AssetRef {
  return {
    id,
    source: 'remote',
    type: 'raster',
    format: 'png',
    url: '/api/v1/projects/p1/files/f1',
    checksum: 'a'.repeat(64),
    meta: { name, bytes: 8192, projectId: 'p1', projectFileId: 'f1', projectChecksum: 'a'.repeat(64) },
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

function makeDragEvent(type: string, data: Record<string, string>): Event & { dataTransfer: { dropEffect: string } } {
  const store = new Map(Object.entries(data));
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & { dataTransfer: { dropEffect: string } };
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

const flush = async (ms = 25) => new Promise((r) => setTimeout(r, ms));

test('mobile and desktop breakpoint transitions reorder actual DOM nodes in place', () => {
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
  cat.viewEl.innerHTML = `<div class="catalog-body">${bodyHtml(cat)}</div>`;
  const body = cat.viewEl.querySelector('.catalog-body')!;
  const assetsEl = body.querySelector(':scope > .cat-assets')!;
  const sharedEl = body.querySelector(':scope > [data-shared-library]')!;
  const uploadsEl = assetsEl.querySelector(':scope > .cat-group--uploads')!;
  const providerEl = assetsEl.querySelector(':scope > .cat-provider-browser');
  assert.equal(body.firstElementChild, assetsEl, 'Your uploads section leads DOM on mobile');
  assert.equal(assetsEl.nextElementSibling, sharedEl, 'Shared library follows Your uploads on mobile');
  if (providerEl) {
    assert.ok(Boolean(uploadsEl.compareDocumentPosition(providerEl) & Node.DOCUMENT_POSITION_FOLLOWING), 'Your uploads precedes provider browser on mobile');
  }

  // Resize from mobile -> desktop: moves existing DOM nodes without recreating them.
  setViewportWidth(1280);
  syncMobileUploadsOrder(cat);
  assert.equal(body.firstElementChild, sharedEl, 'Shared library leads DOM after resizing to desktop');
  assert.equal(sharedEl.nextElementSibling, assetsEl, 'same .cat-assets node preserved on resize');
  if (providerEl) {
    assert.ok(Boolean(providerEl.compareDocumentPosition(uploadsEl) & Node.DOCUMENT_POSITION_FOLLOWING), 'provider browser precedes uploads on desktop');
  }

  // Resize from desktop -> mobile: moves existing DOM nodes back.
  setViewportWidth(390);
  syncMobileUploadsOrder(cat);
  assert.equal(body.firstElementChild, assetsEl, 'Your uploads leads DOM again after resizing back to mobile');
  assert.equal(assetsEl.nextElementSibling, sharedEl);

  // Dynamic renderShared preserves mobile order.
  assert.equal(renderShared(cat), true);
  assert.equal(body.firstElementChild, assetsEl);
  assert.equal(assetsEl.nextElementSibling?.hasAttribute('data-shared-library'), true);

  // Explicit DAM selection on mobile shows that DAM first.
  const focusedDam = makeOrderingCtx([upload, damAsset], '["dam"]');
  assert.equal(isMobileUploadsFirst(focusedDam), false);
  const damHtml = bodyHtml(focusedDam);
  assert.ok(damHtml.indexOf('data-shared-library') < damHtml.indexOf('cat-assets'));

  // m6 + m7: Empty device library still reorders .cat-group--uploads above [data-shared-library]
  // on breakpoint flip AND preserves keyboard focus on a control inside [data-shared-library].
  setViewportWidth(1280);
  const emptyCat = makeOrderingCtx([], 'all');
  emptyCat.remote = {
    browser: { supported: true },
    html: () => '<section class="cat-remote" data-shared-library><h2>Shared library</h2><button type="button" id="shared-btn">Refresh</button></section>',
  } as unknown as CatCtx['remote'];
  emptyCat.viewEl.innerHTML = `<div class="catalog-body">${bodyHtml(emptyCat)}</div>`;
  const emptyBody = emptyCat.viewEl.querySelector('.catalog-body')!;
  const sharedBtn = emptyBody.querySelector<HTMLButtonElement>('#shared-btn')!;
  sharedBtn.focus();
  assert.equal(document.activeElement, sharedBtn);
  assert.equal(emptyBody.firstElementChild?.hasAttribute('data-shared-library'), true);

  setViewportWidth(390);
  syncMobileUploadsOrder(emptyCat);
  assert.equal(emptyBody.firstElementChild?.classList.contains('cat-group--uploads'), true, 'empty library puts uploads first on mobile');
  assert.equal(emptyBody.firstElementChild?.nextElementSibling?.hasAttribute('data-shared-library'), true);
  assert.equal(document.activeElement, sharedBtn, 'keyboard focus survives breakpoint DOM reorder');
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

  assert.doesNotMatch(catTileMenuHtml(cat, upload.id), /send-dam/);
  const rail = viewEl.querySelector<HTMLElement>('.asset-sources')!;
  enhanceSourcesRail(cat, rail);
  assert.equal(rail.querySelector('[data-dam-drop-target]'), null);

  const unwire = wireDragDrop(cat);
  try {
    const tile = viewEl.querySelector<HTMLElement>('.cat-tile')!;
    tile.dispatchEvent(makeDragEvent('dragstart', { 'text/lolly-asset': upload.id }));
    assert.equal(tile.getAttribute('data-play-state'), null);
    assert.equal(viewEl.querySelector('[data-dam-drop-tray]'), null);
  } finally {
    unwire();
  }
});

test('shared-project originals enforce projectFiles capability and never fall back to raw bytes', async () => {
  const unregister = registerSessionSource({
    scope: 'org:acme',
    label: 'Acme',
  } as unknown as Parameters<typeof registerSessionSource>[0]);
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; body: unknown }> = [];
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), body: init?.body });
    return new Response(JSON.stringify({ id: 'del_proj', state: 'delivered' }), {
      status: 201, headers: { 'content-type': 'application/json' },
    });
  };
  try {
    // Export-only destination (no projectFiles) must NOT accept a shared-project original.
    applyOrgDeliveryTargets([
      { id: 'export-only', kind: 's3', label: 'Export Archive', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
      { id: 'dam-proj', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private', projectFiles: true },
    ], 'Acme');

    const proj = sharedProjectPng();
    assert.equal(classifyDamAsset(proj).kind, 'project-original');
    const compatible = compatibleDamTargetsForAsset(proj);
    assert.deepEqual(compatible.map((c) => c.destination.id), ['dam-proj'], 'only projectFiles-capable target is eligible');

    // Library or federated provider asset with forged projectFileId is rejected.
    const forged: AssetRef = { ...libraryPng(), meta: { name: 'Forged', projectId: 'p1', projectFileId: 'f1', projectChecksum: 'a'.repeat(64) } };
    assert.equal(classifyDamAsset(forged).kind, 'none');

    const viewEl = document.createElement('main');
    document.body.replaceChildren(viewEl);
    const cat = {
      viewEl,
      mounted: true,
      dlDialog: null,
      dlModal: null,
      bulk: { credentialedBytes: async () => { throw new Error('must never read raw bytes for shared original'); } },
      downloads: { closeDownloadDialog: () => { cat.dlModal?.close(); } },
    } as unknown as CatCtx;

    openConfirmDialog(cat, proj, 'dam-proj');
    const dlg = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm')!;
    assert.ok(dlg.getAttribute('aria-labelledby'), 'dialog wired with aria-labelledby');
    assert.ok(dlg.getAttribute('aria-describedby'), 'dialog wired with aria-describedby');
    assert.equal(document.activeElement, dlg.querySelector('[data-dam-cancel]'), 'initial focus lands safely on Cancel');

    dlg.querySelector<HTMLButtonElement>('[data-dam-confirm]')!.click();
    await flush();
    assert.equal(calls.length, 1);
    assert.match(calls[0]!.url, /projectId=p1&fileId=f1&checksum=a{64}/);
    assert.equal(calls[0]!.body, undefined, 'shared original sends empty-body server selector');
    assert.equal(dlg.querySelector('.cat-send-status')?.textContent, 'Delivered to Brandfolder DAM');
    cat.downloads.closeDownloadDialog();
  } finally {
    unregister();
    clearOrgDeliveryTargets();
    globalThis.fetch = originalFetch;
  }
});

test('ordinary unsigned uploads are refused locally with zero network requests while real C2PA-signed exports deliver', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    return new Response(JSON.stringify({ id: 'del_signed', state: 'awaiting-approval', approvalId: 'apr_1' }), {
      status: 202, headers: { 'content-type': 'application/json' },
    });
  };
  applyOrgDeliveryTargets([
    { id: 'brandfolder-main', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
  ], 'Acme');

  const viewEl = document.createElement('main');
  document.body.replaceChildren(viewEl);
  const upload = userPng();
  let currentBytes: Uint8Array = TINY_PNG;
  const cat = {
    viewEl,
    mounted: true,
    dlDialog: null,
    dlModal: null,
    bulk: { credentialedBytes: async () => new Blob([currentBytes.slice().buffer as ArrayBuffer], { type: 'image/png' }) },
    downloads: { closeDownloadDialog: () => { cat.dlModal?.close(); } },
  } as unknown as CatCtx;

  try {
    // 1. Ordinary unsigned PNG upload: refused locally, Confirm stays disabled, 0 fetches.
    openConfirmDialog(cat, upload, 'brandfolder-main');
    const dlgUnsigned = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm')!;
    await flush(50);
    const confirmBtn = dlgUnsigned.querySelector<HTMLButtonElement>('[data-dam-confirm]')!;
    assert.equal(confirmBtn.disabled, true, 'Confirm disabled for unsigned upload');
    assert.match(dlgUnsigned.querySelector('.cat-send-status')?.textContent ?? '', /Only signed Lolly exports/);
    confirmBtn.click();
    await flush();
    assert.equal(fetchCalls, 0, 'unsigned upload never touches network');
    cat.downloads.closeDownloadDialog();

    // 2. Real C2PA-signed Lolly export PNG: verified locally, Confirm enables, delivers honestly.
    currentBytes = await makeSignedLollyPng();
    openConfirmDialog(cat, upload, 'brandfolder-main');
    const dlgSigned = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm')!;
    await flush(60);
    const confirmSigned = dlgSigned.querySelector<HTMLButtonElement>('[data-dam-confirm]')!;
    assert.equal(confirmSigned.disabled, false, 'Confirm enabled for real C2PA-signed Lolly export');
    confirmSigned.click();
    await flush(40);
    assert.equal(fetchCalls, 1);
    assert.equal(dlgSigned.querySelector('.cat-send-status')?.textContent, 'Approval requested for Brandfolder DAM');
    cat.downloads.closeDownloadDialog();
  } finally {
    cat.downloads.closeDownloadDialog();
    clearOrgDeliveryTargets();
    globalThis.fetch = originalFetch;
  }
});

test('sign-out / clearing targets mid-confirmation aborts with zero network calls', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => { fetchCalls++; return new Response('{}', { status: 201 }); };
  applyOrgDeliveryTargets([
    { id: 'brandfolder-main', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
  ], 'Acme');

  const signedBytes = await makeSignedLollyPng();
  const viewEl = document.createElement('main');
  document.body.replaceChildren(viewEl);
  const cat = {
    viewEl,
    mounted: true,
    dlDialog: null,
    dlModal: null,
    bulk: { credentialedBytes: async () => new Blob([signedBytes.slice().buffer as ArrayBuffer], { type: 'image/png' }) },
    downloads: { closeDownloadDialog: () => { cat.dlModal?.close(); } },
  } as unknown as CatCtx;

  try {
    openConfirmDialog(cat, userPng(), 'brandfolder-main');
    const dlg = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm')!;
    await flush(60);
    // Simulate sign-out / account switch clearing org delivery targets before user clicks Confirm.
    clearOrgDeliveryTargets();
    dlg.querySelector<HTMLButtonElement>('[data-dam-confirm]')!.click();
    await flush();
    assert.equal(fetchCalls, 0, 'cleared permissions abort with zero network calls');
    assert.match(dlg.querySelector('.cat-send-status')?.textContent ?? '', /permissions changed/i);
    cat.downloads.closeDownloadDialog();
  } finally {
    cat.downloads.closeDownloadDialog();
    clearOrgDeliveryTargets();
    globalThis.fetch = originalFetch;
  }
});

test('Sources tree expand/collapse preserves DAM drop targets without duplicating pills, and ambiguous mapping opens picker', () => {
  applyOrgDeliveryTargets([
    { id: 'bf-emea', kind: 'brandfolder', label: 'Brandfolder EMEA', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
    { id: 'bf-amer', kind: 'brandfolder', label: 'Brandfolder AMER', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
    { id: 's3-extra', kind: 's3', label: 'Press S3', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
  ], 'Acme');

  const viewEl = document.createElement('main');
  const rail = document.createElement('aside');
  rail.className = 'asset-sources';
  viewEl.append(rail);
  document.body.replaceChildren(viewEl);

  const cat = {
    viewEl,
    sourceStatuses: [{ id: 'brandfolder', label: 'Brandfolder', status: 'current' }],
  } as unknown as CatCtx;

  const expanded = new Set<string>();
  const dispose = mountAssetSourceNavigation(
    rail,
    [{ id: '["brandfolder"]', label: 'Brandfolder', children: [{ id: '["brandfolder","folder","f1"]', label: 'Logos' }] }],
    'all',
    expanded,
    cat.sourceStatuses,
    () => {},
    () => enhanceSourcesRail(cat, rail),
  );

  try {
    assert.equal(matchSourceNodeToDamTargets('brandfolder', 'Brandfolder').length, 2);
    assert.equal(matchSourceNodeToDamTarget('brandfolder', 'Brandfolder'), null, 'ambiguous mapping returns null for single-target lookup');
    const itemBefore = rail.querySelector<HTMLElement>('[data-source-node=\'["brandfolder"]\']')!;
    assert.equal(itemBefore.dataset.damDropTargets, 'bf-emea,bf-amer');
    assert.equal(rail.querySelectorAll('.asset-source-destinations').length, 1);

    // Trigger expand (which calls tree.replaceChildren() internally).
    itemBefore.querySelector<HTMLButtonElement>('.asset-source-disclosure')!.click();
    const itemAfter = rail.querySelector<HTMLElement>('[data-source-node=\'["brandfolder"]\']')!;
    assert.notEqual(itemAfter, itemBefore, 'tree rebuilt its DOM node on expand');
    assert.equal(itemAfter.dataset.damDropTargets, 'bf-emea,bf-amer', 'DAM drop target survives expand');
    assert.equal(rail.querySelectorAll('.asset-source-destinations').length, 1, 'extra destination pills are not duplicated');
  } finally {
    dispose();
    clearOrgDeliveryTargets();
  }
});

test('multi-selection drag is refused cleanly, incompatible dragover does not light valid-target, and closing modal mid-flight clears busy and surfaces receipt', async () => {
  const originalFetch = globalThis.fetch;
  let resolveFetch: ((res: Response) => void) | null = null;
  globalThis.fetch = () => new Promise<Response>((resolve) => { resolveFetch = resolve; });

  applyOrgDeliveryTargets([
    { id: 'brandfolder-main', kind: 'brandfolder', label: 'Brandfolder DAM', formats: ['png'], maxBytes: 1024 * 1024, visibility: 'private' },
  ], 'Acme');

  const png = userPng();
  const svg = userSvg();
  const signedBytes = await makeSignedLollyPng();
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
    selected: new Set<string>(),
    dlDialog: null,
    dlModal: null,
    sourceStatuses: [{ id: 'brandfolder-main', label: 'Brandfolder DAM', status: 'current' }],
    assetById: new Map([[png.id, png], [svg.id, svg]]),
    bulk: { credentialedBytes: async () => new Blob([signedBytes.slice().buffer as ArrayBuffer], { type: 'image/png' }) },
    downloads: { closeDownloadDialog: () => { cat.dlModal?.close(); } },
  } as unknown as CatCtx;
  cat.damSend = damSendOps(cat);

  const rail = viewEl.querySelector<HTMLElement>('.asset-sources')!;
  enhanceSourcesRail(cat, rail);
  const targetNode = rail.querySelector<HTMLElement>('[data-dam-drop-target="brandfolder-main"]')!;
  const unwire = wireDragDrop(cat);

  try {
    // 1. Incompatible SVG dragover does NOT apply valid-target.
    const svgTile = viewEl.querySelector<HTMLElement>(`.cat-tile[data-id="${svg.id}"]`)!;
    svgTile.dispatchEvent(makeDragEvent('dragstart', { 'text/lolly-asset': svg.id }));
    const badOver = makeDragEvent('dragover', { 'text/lolly-asset': svg.id });
    targetNode.dispatchEvent(badOver);
    assert.equal(targetNode.getAttribute('data-play-state'), null, 'incompatible asset does not light valid-target');
    assert.equal(badOver.dataTransfer.dropEffect, 'none');
    svgTile.dispatchEvent(makeDragEvent('dragend', {}));

    // 2. Multi-selection dragover refuses accessibly ONCE per drag gesture without needing a drop event.
    cat.selected.add(png.id);
    cat.selected.add(svg.id);
    const pngTile = viewEl.querySelector<HTMLElement>(`.cat-tile[data-id="${png.id}"]`)!;
    pngTile.dispatchEvent(makeDragEvent('dragstart', {
      'text/lolly-asset': png.id,
      'text/lolly-assets': JSON.stringify([png.id, svg.id]),
    }));
    const multiOver1 = makeDragEvent('dragover', {
      'text/lolly-asset': png.id,
      'text/lolly-assets': JSON.stringify([png.id, svg.id]),
    });
    targetNode.dispatchEvent(multiOver1);
    assert.equal(multiOver1.dataTransfer.dropEffect, 'none');
    assert.equal(targetNode.getAttribute('data-play-state'), 'returned', 'multi-selection dragover surfaces refusal immediately');
    const toastCountAfterFirst = document.querySelectorAll('.undo-toast, [role="status"], [role="alert"]').length;
    // Repeated dragover within the same gesture does not spam duplicate toasts.
    const multiOver2 = makeDragEvent('dragover', {
      'text/lolly-asset': png.id,
      'text/lolly-assets': JSON.stringify([png.id, svg.id]),
    });
    targetNode.dispatchEvent(multiOver2);
    assert.equal(document.querySelectorAll('.undo-toast, [role="status"], [role="alert"]').length, toastCountAfterFirst);
    assert.equal(document.querySelector('dialog.cat-dam-confirm'), null, 'multi-selection drag does not open confirm dialog');
    pngTile.dispatchEvent(makeDragEvent('dragend', {}));
    cat.selected.clear();

    // 3. Closing confirmation dialog during in-flight delivery still clears busy state and surfaces receipt.
    openConfirmDialog(cat, png, 'brandfolder-main', targetNode);
    const dlg = document.querySelector<HTMLDialogElement>('dialog.cat-dam-confirm')!;
    await flush(60);
    dlg.querySelector<HTMLButtonElement>('[data-dam-confirm]')!.click();
    await flush(20);
    assert.equal(dlg.querySelector<HTMLButtonElement>('[data-dam-cancel]')?.textContent, 'Close', 'Cancel switches to Close while in flight');
    assert.equal(targetNode.getAttribute('data-play-state'), 'busy');

    // User closes dialog while request is still pending.
    cat.downloads.closeDownloadDialog();
    assert.equal(document.querySelector('dialog.cat-dam-confirm'), null);

    // Server responds after dialog closed.
    resolveFetch!(new Response(JSON.stringify({ id: 'del_late', state: 'delivered' }), {
      status: 201, headers: { 'content-type': 'application/json' },
    }));
    await flush(40);
    assert.notEqual(targetNode.getAttribute('data-play-state'), 'busy', 'busy state is never stranded');
    assert.equal(targetNode.getAttribute('data-play-state'), 'committed', 'target reflects final committed receipt');
  } finally {
    unwire();
    cat.downloads.closeDownloadDialog();
    clearOrgDeliveryTargets();
    globalThis.fetch = originalFetch;
  }
});
