// SPDX-License-Identifier: MPL-2.0
/** Translate in Batch (plan 439) with a stand-in for the browser's translator: copies, drafts, fit, review. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
import { shellSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_BATCH_TEST_URL ?? process.env.LOLLY_EXPORT_TEST_URL;
test('chosen rows get translated copies whose drafts and fit wait in Exceptions', {
  skip: origin ? false : 'set LOLLY_BATCH_TEST_URL or LOLLY_EXPORT_TEST_URL to a running web shell', timeout: 120_000,
}, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      (globalThis as { Translator?: unknown }).Translator = {
        availability: async (pair: { targetLanguage: string }) => (pair.targetLanguage === 'de' ? 'available' : 'unavailable'),
        create: async () => ({ translate: async (text: string) => `${text} auf Deutsch gesagt `.repeat(8).trim() }),
      };
    });
    await page.goto(`${origin}/#/batch?tool=agenda`, { waitUntil: 'networkidle' });
    await shellSettled(page);
    await page.locator('[data-cell][data-col="title"]').first().fill('Community day in the hall');
    await page.locator('[data-select-row]').first().check();
    await page.locator('[data-translate-rows]').click();
    const dialog = page.locator('dialog.pro-tr');
    assert.equal(await dialog.locator('[data-go]').isDisabled(), true);
    await dialog.locator('input[value="fr"]').check();
    assert.equal(await dialog.locator('[data-go]').textContent(), 'Add untranslated copies');
    await dialog.locator('input[value="fr"]').uncheck();
    await dialog.locator('input[value="de"]').check();
    assert.equal(await dialog.locator('[data-go]').textContent(), 'Translate');
    await dialog.locator('[data-go]').click();
    await dialog.waitFor({ state: 'detached' });
    assert.equal(await page.locator('#pro-grid-host tbody tr').count(), 2);

    await page.locator('[data-pro-lens="exceptions"]').click();
    const card = page.locator('.pro-lens-card');
    await card.getByText(/^Machine draft: /).waitFor();
    // The stage is laid out offscreen, as an export is.
    await card.getByText(/^Cut off: /).first().waitFor({ timeout: 20_000 });
    await card.getByRole('button', { name: 'Accept the translation of row 2' }).click();
    await card.getByText(/^Machine draft: /).waitFor({ state: 'detached' });
    // Accepting the wording does not hide the fit.
    await card.getByText(/^Cut off: /).first().waitFor({ timeout: 20_000 });
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await closeBrowser();
  }
});
