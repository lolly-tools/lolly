// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
after(closeBrowser);

test('the starter poster controls clear the phone tabs and return the quick bar on dismissal', {
  skip: origin ? false : 'set LOLLY_EXPORT_TEST_URL', timeout: 90_000,
}, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({
    isMobile: true, hasTouch: true, viewport: { width: 375, height: 812 }, serviceWorkers: 'block',
  });
  t.after(() => page.close());
  const starter = `${origin}/t/design?template=brand-starter`;
  await gotoSettled(page, starter);
  const cue = page.locator('.first-piece-cue');
  const close = cue.locator('[data-first-piece-dismiss]');
  const purple = cue.locator('[data-first-piece-colour="#8551C8"]');
  const undo = cue.locator('[data-first-piece-undo]');
  const download = cue.locator('[data-first-piece-download]');
  const quick = page.locator('.tool-stage .ctx-bar');
  await cue.waitFor({ state: 'visible' });
  await quick.waitFor({ state: 'attached' });
  // UIKit paints over the web bar. Its invisible layout box must still be clear.
  await page.evaluate(() => {
    document.documentElement.dataset.nativeViewTabs = 'ios';
    document.documentElement.style.setProperty('--safe-bottom', '34px');
    window.dispatchEvent(new Event('resize'));
  });
  const checkBounds = async () => {
    await page.waitForFunction(() => {
      const panel = document.querySelector('.first-piece-cue')!.getBoundingClientRect();
      const tabs = document.querySelector('.design-compact-actions')!.getBoundingClientRect();
      const selection = document.querySelector('.fc-ctxbar')?.getBoundingClientRect();
      return tabs.height > 0 && panel.top >= 0 && panel.left >= 0 && panel.right <= innerWidth
        && panel.bottom < tabs.top && (!selection?.height || panel.bottom < selection.top);
    });
    assert.equal(await quick.isVisible(), false);
    assert.ok((await close.boundingBox())!.height >= 44);
    await close.tap({ trial: true });
  };
  await checkBounds();
  await purple.tap();
  await undo.waitFor({ state: 'visible' });
  await checkBounds();
  await undo.tap();
  assert.equal(await purple.getAttribute('aria-pressed'), 'false');
  await purple.tap();
  await download.tap();
  const sheet = page.locator('.tool-layout.export-open');
  await sheet.waitFor({ state: 'visible' });
  await sheet.locator('.export-popup .export-popup-close').first().tap();
  await sheet.waitFor({ state: 'hidden' });

  for (const [width, height] of [[844, 390], [320, 568], [375, 812]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(w => innerWidth === w, width);
    await checkBounds();
  }
  // The reported case has no selection and no intervening text toolbar.
  await page.touchscreen.tap(160, 150);
  await page.locator('.fc-ctxbar').waitFor({ state: 'hidden' });
  await checkBounds();
  await close.tap();
  await cue.waitFor({ state: 'hidden' });
  await quick.waitFor({ state: 'visible' });
  // Editing the starter can change the URL to a saved project.
  await gotoSettled(page, starter);
  await quick.waitFor({ state: 'visible' });
  await cue.waitFor({ state: 'attached' });
  assert.equal(await cue.isVisible(), false);
});
