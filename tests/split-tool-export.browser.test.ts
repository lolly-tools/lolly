// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;

test('an unfolded tool can export with a saved floating panel position', { skip: !origin, timeout: 120_000 }, async () => {
  const browser = await getBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 951, height: 669 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const placement = { mode: 'floating', box: { x: 200, y: 180, w: 360, h: 400 } };
    await page.addInitScript(value => {
      localStorage.setItem('lolly-split', JSON.stringify({ tool: 1 / 3 }));
      localStorage.setItem('lolly:exportPanelFloat', JSON.stringify(value));
    }, placement);
    await page.goto(`${origin}/t/quote-card?template=blank`);
    const trigger = page.getByRole('button', { name: 'Export options' });
    await trigger.click();
    const panel = page.getByRole('dialog', { name: 'Export', exact: true });
    for (const viewport of [{ width: 951, height: 669 }, { width: 669, height: 951 }]) {
      await page.setViewportSize(viewport);
      await page.waitForSelector('html[data-layout="split"] .tool-layout.export-open');
      await page.waitForFunction(() => {
        const box = document.querySelector('.export-popup')?.getBoundingClientRect();
        const pane = document.querySelector('.sidebar')?.getBoundingClientRect();
        return box && pane && box.height > 0 && box.top >= 0 && box.bottom <= innerHeight + 1 &&
          box.left >= pane.left - 1 && box.right <= pane.right + 1;
      });
      await panel.locator('.export-popup-close').click();
      assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
      await trigger.click();
    }
    await panel.locator('[data-fmt-trigger]').click();
    await panel.locator('[data-fmt="png"]').click();
    const download = page.waitForEvent('download');
    await panel.locator('[data-action="download"]').click();
    const file = await download;
    assert.match(file.suggestedFilename(), /\.png$/i);
    const bytes = await readFile((await file.path())!);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForSelector('.export-popup.is-floating');
    assert.deepEqual(await panel.boundingBox(), { x: 200, y: 180, width: 360, height: 400 });
  } finally {
    await closeBrowser();
  }
});
