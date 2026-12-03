// SPDX-License-Identifier: MPL-2.0
/**
 * The shared bottom bar's markup contract.
 *
 * Open, Settings, Verify and Docs now live in components/profile-menu.ts, so
 * footerNav() renders only the mobile browse view toggle (.gallery-footer-views,
 * hidden above 640px) and the shared search box.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/footer-nav.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><main id="view"></main></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const { footerNav, gallerySearchBox } = await import('./footer-nav.ts');

test('bottom bar omits Open, Settings, Verify and Docs (moved to profile menu)', () => {
  const html = footerNav({ searchHtml: gallerySearchBox({ placeholder: 'Search', ariaLabel: 'Search' }) });
  const wrap = dom.window.document.createElement('div');
  wrap.innerHTML = html;
  const footer = wrap.querySelector('footer.gallery-footer')!;
  assert.ok(footer, 'renders footer.gallery-footer');
  assert.equal(footer.querySelector('[data-open-file]'), null, 'Open moved to profile menu');
  assert.equal(footer.querySelector('a[href="#/settings"]'), null, 'Settings moved to profile menu');
  assert.equal(footer.querySelector('a[href="#/verify"]'), null, 'Verify moved to profile menu');
  assert.equal(footer.querySelector('a[href^="#/docs"]'), null, 'Docs moved to profile menu');
  assert.ok(footer.querySelector('.gallery-search-wrap'), 'keeps the shared search box');
});

test('bottom bar includes the mobile browse view toggle with active tab state', () => {
  const html = footerNav({ searchHtml: '', activeTab: 'catalog' });
  const wrap = dom.window.document.createElement('div');
  wrap.innerHTML = html;
  const nav = wrap.querySelector('.gallery-footer-views');
  assert.ok(nav, 'mobile bottom browse nav rendered inside footer');
  for (const key of ['tools', 'utilities', 'catalog', 'projects']) {
    assert.ok(nav!.querySelector(`[data-vt="${key}"]`), `missing browse tab: ${key}`);
  }
  assert.equal(nav!.querySelector('[data-vt="catalog"]')?.getAttribute('aria-current'), 'page');
  assert.equal(nav!.querySelector('[data-vt="tools"]')?.getAttribute('aria-current'), null);
});
