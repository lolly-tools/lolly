// SPDX-License-Identifier: MPL-2.0
/** At phone widths nothing outside the asset sheet may sit on its close button. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
const origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;
const entry = { id: 'ext/dam/art', name: 'Campaign artwork', provider: 'dam', type: 'vector', version: '1234567890123456',
  formats: [{ format: 'svg', url: '/catalog/ext/dam/art/one' }],
  meta: { providerLabel: 'Campaign library', assetFiles: [{ id: 'a'.repeat(24), name: 'art.svg', format: 'svg', role: 'original', url: '/catalog/ext/dam/art/one' }] } };

test('the asset sheet close button is clear of the floating chrome on a phone', { skip: origin ? false : 'set LOLLY_ASSETS_TEST_URL or LOLLY_IMPORT_TEST_URL', timeout: 90_000 }, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 430, height: 932 }]) {
      const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      await page.route('**/catalog/assets/index.json*', route => route.fulfill({ json: { assets: [] } }));
      await page.route('**/catalog/ext/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#30ba78"/></svg>' }));
      await page.route('**/api/v1/catalog/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/sources')) return route.fulfill({ json: { scope: 'fixture', sources: [{ id: 'dam', label: 'Campaign library', status: 'current', count: 1 }] } });
        if (path === '/api/v1/catalog/assets') return route.fulfill({ json: { assets: [entry], total: 1, nextCursor: null, version: 'fixture', complete: true,
          capabilities: { indexedFilters: ['scope', 'q', 'source', 'types', 'tag', 'taxonomyKind', 'taxonomyId'] }, facets: { sources: [], sections: [], collections: [], tags: [] } } });
        return route.fulfill({ json: { ...entry, canEdit: false } });
      });
      await page.goto(`${origin}/#/a`, { waitUntil: 'domcontentloaded' });
      await page.locator('.gallery-topbar .profile-link, .gallery-topbar .profile-fab').first().waitFor();
      await page.locator('.cat-remote .cat-tile-open').first().tap();
      const close = page.locator('dialog.cat-details[open] .cat-details-close');
      await close.waitFor();
      const found = await close.evaluate(async (button) => {
        await Promise.all(button.closest('dialog')!.getAnimations({ subtree: true }).map(a => a.finished.catch(() => null)));
        const dialog = button.closest('dialog')!, box = button.getBoundingClientRect();
        const centre = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        // Chrome outside the sheet whose box meets the button: it must be under a modal sheet, so inert and not the hit target.
        const outside = [...document.querySelectorAll<HTMLElement>('button, a, [role="button"]')].filter(node => !dialog.contains(node)).filter((node) => {
          const r = node.getBoundingClientRect();
          return r.width > 0 && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
        });
        const corners = [[box.left + 2, box.top + 2], [box.right - 2, box.top + 2], [box.left + 2, box.bottom - 2], [box.right - 2, box.bottom - 2]]
          .map(([x, y]) => document.elementFromPoint(x!, y!)).filter(node => !!node && !dialog.contains(node)).map(node => (node as HTMLElement).className);
        return { modal: dialog.matches(':modal'), centreIsClose: centre === button || button.contains(centre), corners,
          painted: outside.filter(node => !node.closest('[inert]') && document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2).indexOf(node) === 0).map(node => node.className) };
      });
      assert.equal(found.modal, true, `${viewport.width}: the sheet is a modal in the top layer`);
      assert.equal(found.centreIsClose, true, `${viewport.width}: the close button is the element at its own centre`);
      assert.deepEqual(found.corners, [], `${viewport.width}: nothing outside the sheet is hit at the close button's corners`);
      assert.deepEqual(found.painted, [], `${viewport.width}: nothing outside the sheet is drawn on the close button`);
      await close.tap();
      await page.locator('dialog.cat-details').waitFor({ state: 'detached' });
      assert.equal(await page.locator('.gallery-topbar .profile-link, .gallery-topbar .profile-fab').first().isVisible(), true, `${viewport.width}: the floating buttons return`);
      await context.close();
    }
  } finally {
    await closeBrowser();
  }
});
