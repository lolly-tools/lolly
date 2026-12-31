// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
after(closeBrowser);

test('catalog review and cloud sign-in stack clear of bottom and side tabs', {
  skip: origin ? false : 'set LOLLY_EXPORT_TEST_URL', timeout: 90_000,
}, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({
    isMobile: true, hasTouch: true, viewport: { width: 375, height: 812 }, serviceWorkers: 'block',
  });
  t.after(() => page.close());
  await gotoSettled(page, `${origin}/#/projects`);
  await page.evaluate(async () => {
    const trustPath = '/src/catalog/integrity.ts';
    const syncPath = '/src/lib/sync-apply-prompt.ts';
    const trust = await import(trustPath);
    const sync = await import(syncPath);
    document.documentElement.dataset.nativeViewTabs = 'ios';
    sync.showSyncSignInNotice('iCloud');
    trust.noteCatalogIntegrityFailure(new Error('Catalog refused: the catalog offered is older than one already trusted'));
  });
  const review = page.locator('[data-catalog-trust-reset]');
  const signIn = page.locator('.notice-row .undo-toast-btn');
  for (const [width, height, left, right, bottom, scale] of [
    [375, 812, 0, 0, 34, 1], [390, 574, 0, 80, 0, 1], [320, 568, 68, 0, 0, 1.35],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(([left, right, bottom, scale]) => {
      const css = document.documentElement.style;
      css.setProperty('--safe-left', left + 'px');
      css.setProperty('--safe-right', right + 'px');
      css.setProperty('--safe-bottom', bottom + 'px');
      css.setProperty('--a11y-fs', String(scale));
    }, [left, right, bottom, scale]);
    const rows = await page.locator('.undo-toasts > .notice-row').evaluateAll(nodes => nodes.map(node => {
      const { x, y, right, bottom } = node.getBoundingClientRect();
      const label = node.querySelector('span')!;
      return { x, y, right, bottom, clipped: label.scrollWidth > label.clientWidth || node.scrollWidth > node.clientWidth };
    }));
    assert.equal(rows.length, 2);
    assert.ok(rows[0]!.bottom < rows[1]!.y);
    for (const row of rows) {
      assert.ok(row.x > left && row.right < width - right && row.y >= 0);
      assert.ok(row.bottom < height - bottom - 72);
      assert.equal(row.clipped, false);
    }
    for (const action of [review, signIn]) {
      assert.ok((await action.boundingBox())!.height >= 44);
      await action.tap({ trial: true });
    }
  }
  await review.tap();
  const dialog = page.locator('dialog.modal[open]');
  await dialog.waitFor();
  assert.equal(await signIn.isVisible(), false);
  await page.evaluate(async () => {
    const path = '/src/lib/undo-toast.ts';
    const { showUndoToast } = await import(path);
    showUndoToast({ message: 'Moved to trash', undo: () => {} });
  });
  const undo = page.locator('.undo-toast:not(.notice-row) .undo-toast-btn');
  await undo.tap();
  assert.equal(await dialog.evaluate(el => el.scrollWidth > el.clientWidth), false);
  await dialog.locator('[data-act="cancel"]').tap();
  await review.tap({ trial: true });
  await signIn.tap({ trial: true });
});
