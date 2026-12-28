// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;

test('Projects adds loose files at the root, then collects existing and new files inside a folder', { skip: !origin, timeout: 90_000 }, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const pick = async (toolbar: string, ...names: string[]) => {
    const add = page.locator(toolbar).getByRole('button', { name: 'Add files', exact: true });
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), add.tap()]);
    assert.ok(chooser.isMultiple());
    assert.match(await chooser.element().getAttribute('accept') ?? '', /image\/svg\+xml/);
    await chooser.setFiles(names.map(name => ({
      name: name + '.svg', mimeType: 'image/svg+xml',
      buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><title>${name}</title><rect width="72" height="72"/></svg>`),
    })));
  };
  try {
    await page.goto(`${origin}/#/p`, { waitUntil: 'domcontentloaded' });
    const tiles = page.locator('.folder-tile[data-kind="image"]');
    const names = async () => (await tiles.locator('.tile-title').allTextContents()).sort();
    await pick('.projects-roothead', 'First', 'Second');
    await tiles.nth(1).waitFor();
    assert.equal(await page.locator('.projects-movepicker').count(), 0);
    assert.equal(await page.locator('.folder-tile[data-kind="folder"]').count(), 0);
    await page.reload();
    await tiles.nth(1).waitFor();
    assert.deepEqual(await names(), ['First.svg', 'Second.svg']);
    await tiles.first().locator('[data-open-image]').tap();
    await page.locator('.projects-asset-view').waitFor();
    assert.equal(await page.getByText(/This asset is unavailable/).count(), 0);
    await page.goBack();
    await page.locator('.projects-asset-view').waitFor({ state: 'detached' });
    await page.locator('.projects-roothead [data-create-btn="folder"]').tap();
    await page.locator('.projects-prompt-input').fill('Art & photos');
    await page.locator('.projects-prompt [data-act="ok"]').tap();
    await page.locator('.folder-tile[data-kind="folder"] .tile-primary').tap();
    await page.locator('.projects-blank').waitFor();
    assert.equal(await page.locator('[data-create-btn="upload"]').count(), 1);
    await pick('.projects-head', 'Third');
    await tiles.first().waitFor();
    await page.getByRole('button', { name: 'Add from…', exact: true }).tap();
    await page.getByRole('tab', { name: 'Catalogue' }).waitFor();
    await page.locator('.asset-picker-addurl').waitFor();
    await page.getByRole('tab', { name: 'Private assets' }).tap();
    await page.locator('[data-asset-id]:visible').filter({ hasText: 'First.svg' }).first().tap();
    await page.locator('.asset-picker-close').tap();
    await tiles.nth(1).waitFor();
    assert.deepEqual(await names(), ['First.svg', 'Third.svg']);
    await page.locator('.projects-back').tap();
    await page.locator('.projects-roothead').waitFor();
    assert.deepEqual(await names(), ['Second.svg']);
  } finally { await context.close(); await closeBrowser(); }
});
