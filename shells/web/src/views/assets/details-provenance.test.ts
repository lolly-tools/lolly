// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import type { DetailsCtx } from './details-context.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.HTMLButtonElement = dom.window.HTMLButtonElement;
globalThis.HTMLDetailsElement = dom.window.HTMLDetailsElement;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
dom.window.matchMedia = () => ({
  matches: false,
  media: '',
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent() { return false; },
}) as MediaQueryList;

const { renderAuthorship } = await import('./details-provenance.ts');
const { renderOrigins, renderPassport } = await import('./details-panels.ts');
const { mountAssetInspectorDock } = await import('../../components/asset-inspector-dock.ts');

function mkCtx(ref: AssetRef, verifiedCred: DetailsCtx['verifiedCred'] = null, isUser = false): DetailsCtx {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<div data-origins></div><div data-authorship></div><div data-passport></div>';
  return {
    dlg,
    ref,
    isUser,
    verifiedCred,
    cat: { thumbs: { genAiPillEl: () => document.createElement('span') } },
  } as unknown as DetailsCtx;
}

test('renderAuthorship shows verified Content Credential author, catalog creators, and self-declaration priority', () => {
  const photo = {
    id: 'lolly/photos/test',
    type: 'raster',
    format: 'jpg',
    url: '/test.jpg',
    meta: {
      attribution: 'Andy Fitzsimon',
      rights: { works: [{ id: 'lolly/photos/test', creators: [{ name: 'Andy Fitzsimon', role: 'photographer' }], rights: [] }] },
    },
  } as unknown as AssetRef;

  const fromCatalog = mkCtx(photo, null);
  renderAuthorship(fromCatalog);
  assert.match(fromCatalog.dlg.querySelector('[data-authorship]')!.textContent ?? '', /Andy Fitzsimon · recorded by the catalog/);

  const fromCred = mkCtx(photo, { found: true, state: 'valid', trusted: true, author: 'Andy Fitzsimon', origin: 'camera', camera: 'FUJIFILM X-S20' });
  renderAuthorship(fromCred);
  assert.match(fromCred.dlg.querySelector('[data-authorship]')!.textContent ?? '', /Andy Fitzsimon · Content Credential/);

  const selfDeclared = mkCtx({
    ...photo,
    meta: { ...photo.meta, authorDeclaration: { name: 'A. Self', assertedBy: 'user', declaredAt: '2026-12-27T00:00:00Z' } },
  } as unknown as AssetRef, { found: true, state: 'valid', trusted: true, author: 'Other Name' }, true);
  renderAuthorship(selfDeclared);
  assert.match(selfDeclared.dlg.querySelector('[data-authorship]')!.textContent ?? '', /A\. Self · self-declared/);
});

test('renderOrigins and renderPassport require a trusted valid credential for camera capture', () => {
  const photo = { id: 'lolly/photos/test', type: 'raster', format: 'jpg', url: '/test.jpg', meta: { license: 'CC0-1.0' } } as unknown as AssetRef;
  const trusted = { found: true, state: 'valid', trusted: true, author: 'Andy Fitzsimon', origin: 'camera' as const, camera: 'FUJIFILM X-S20' };
  const dt = mkCtx(photo, trusted);
  renderOrigins(dt);
  assert.equal(dt.dlg.querySelector('[data-origins]')!.textContent, 'Captured by a camera · FUJIFILM X-S20 · Content Credential');
  renderPassport(dt, trusted);
  assert.match(dt.dlg.querySelector('[data-passport]')!.textContent ?? '', /camera capture/i);

  const untrusted = { found: true, state: 'valid', trusted: false, author: 'Spoofed', origin: 'camera' as const, camera: 'FakeCam' };
  const dtUntrusted = mkCtx(photo, untrusted);
  renderOrigins(dtUntrusted);
  assert.equal(dtUntrusted.dlg.querySelector('[data-origins]')!.textContent, 'Not recorded');
  renderAuthorship(dtUntrusted);
  assert.equal(dtUntrusted.dlg.querySelector('[data-authorship]')!.textContent, 'Not declared');
  renderPassport(dtUntrusted, untrusted);
  assert.doesNotMatch(dtUntrusted.dlg.querySelector('[data-passport]')!.textContent ?? '', /camera capture/i);

  const empty = mkCtx(photo, null);
  renderOrigins(empty);
  assert.equal(empty.dlg.querySelector('[data-origins]')!.textContent, 'Not recorded');
});

test('renderAuthorship preserves focus across async re-renders', () => {
  const photo = { id: 'user/upload/1', type: 'raster', format: 'jpg', url: '/u.jpg', meta: {} } as unknown as AssetRef;
  const dt = mkCtx(photo, null, true);
  dt.dlg.open = true;
  document.body.append(dt.dlg);
  try {
    renderAuthorship(dt);
    const btn = dt.dlg.querySelector<HTMLButtonElement>('[data-act="author-declare"]');
    assert.ok(btn);
    btn.focus();
    assert.equal(document.activeElement, btn);
    dt.verifiedCred = { found: true, state: 'valid', trusted: true, author: 'Andy Fitzsimon' };
    renderAuthorship(dt);
    assert.equal(document.activeElement?.getAttribute('data-act'), 'author-declare');
  } finally {
    dt.dlg.remove();
  }
});

test('mountAssetInspectorDock keeps Source history below Checks at the very bottom', async () => {
  const dialog = document.createElement('dialog');
  const body = document.createElement('div');
  body.className = 'cat-details-body';
  body.innerHTML = `
    <h2 class="cat-details-name">Photo</h2>
    <div data-source-history-slot><details data-source-history><summary>Source history</summary><p>Held</p></details></div>
    <section class="cat-details-provenance"><div data-passport></div></section>
    <dl class="cat-details-meta"></dl>
  `;
  dialog.append(body);
  document.body.append(dialog);
  const dispose = mountAssetInspectorDock(dialog);
  try {
    await new Promise(resolve => setTimeout(resolve, 10));
    const kids = [...body.children];
    const checksIdx = kids.findIndex(el => el.getAttribute('data-inspector-section') === 'checks');
    const historyIdx = kids.findIndex(el => el.hasAttribute('data-source-history-slot'));
    assert.ok(checksIdx >= 0, 'checks section exists');
    assert.ok(historyIdx > checksIdx, 'source history sits below checks');
    assert.equal(historyIdx, kids.length - 1, 'source history is the last element');
  } finally {
    dispose();
    dialog.remove();
  }
});
