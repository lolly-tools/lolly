// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;

test('Projects files a touch selection in a new folder and adds later files directly', { skip: !origin, timeout: 90_000 }, async () => {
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
    await pick('.projects-roothead', 'Cancelled');
    const confirm = page.locator('.movepicker-confirm');
    await confirm.waitFor();
    assert.ok(await confirm.isDisabled(), 'uploads need a real folder');
    await page.locator('.movepicker-cancel').tap();
    await pick('.projects-roothead', 'First', 'Second');
    await page.locator('.movepicker-newfolder').tap();
    await page.locator('.projects-prompt-input').fill('Art & photos');
    await page.locator('.projects-prompt [data-act="ok"]').tap();
    await page.locator('.movepicker-confirm:enabled').tap();
    const tiles = page.locator('.folder-tile[data-kind="image"]');
    await tiles.nth(1).waitFor();
    assert.equal(await page.locator('.projects-title').textContent(), 'Art & photos');
    await pick('.projects-head', 'Third');
    await tiles.nth(2).waitFor();
    assert.equal(await page.locator('.projects-movepicker').count(), 0);
    await page.reload();
    await tiles.nth(2).waitFor();
    assert.deepEqual((await tiles.locator('.tile-title').allTextContents()).sort(), ['First.svg', 'Second.svg', 'Third.svg']);
  } finally { await context.close(); await closeBrowser(); }
});
