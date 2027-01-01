// SPDX-License-Identifier: MPL-2.0
// Chart's type picker in the real web shell: open it from the keyboard, move to
// Line with the arrow keys, choose it with Enter, and the canvas and the trigger
// both follow. Gated on LOLLY_EXPORT_TEST_URL like the shell's other journeys.
import assert from 'node:assert/strict';
import test from 'node:test';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;

test('the chart type picker chooses Line from the keyboard', { skip: !origin, timeout: 120_000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => {
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
    });
    const page = await context.newPage();
    await page.goto(`${origin}/#/tool/chart?rm=vector&ct=bar`);
    const trigger = page.locator('#tool-inputs [data-option-picker][data-input-id="chartType"]');
    await trigger.waitFor({ timeout: 60_000 });
    if (await page.locator('.tmpl-chooser-modal').count()) {
      await page.keyboard.press('Escape');
      await page.locator('.tmpl-chooser-modal').waitFor({ state: 'detached' });
    }
    const canvas = page.locator('#tool-canvas');
    await page.waitForFunction(() => /^bar chart/i.test(document.querySelector('#tool-canvas')?.getAttribute('aria-label') ?? ''));
    const before = await canvas.innerHTML();
    assert.equal((await trigger.textContent())?.trim(), 'Bar');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');

    await trigger.focus();
    await page.keyboard.press('Enter');
    const listbox = page.getByRole('listbox', { name: 'Chart type' });
    await listbox.waitFor();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    const focused = (): Promise<string> => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    assert.equal(await focused(), 'Bar', 'opening focuses the chosen tile');
    // Down by geometry through Compare's rows into Change over time, whose first tile is Line.
    for (let i = 0; i < 6 && (await focused()) !== 'Line'; i++) await page.keyboard.press('ArrowDown');
    assert.equal(await focused(), 'Line');
    await page.keyboard.press('Enter');

    await listbox.waitFor({ state: 'detached' });
    await page.waitForFunction(() => /^line chart/i.test(document.querySelector('#tool-canvas')?.getAttribute('aria-label') ?? ''));
    const live = page.locator('#tool-inputs [data-option-picker][data-input-id="chartType"]');
    await page.waitForFunction(() => document.querySelector('#tool-inputs [data-option-picker][data-input-id="chartType"]')?.textContent?.trim() === 'Line');
    assert.equal(await live.getAttribute('aria-expanded'), 'false');
    assert.notEqual(await canvas.innerHTML(), before, 'the canvas drew the new type');
    assert.equal(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.inputId), 'chartType', 'focus is back on the trigger');
    await page.locator('.option-picker-panel').waitFor({ state: 'detached', timeout: 2000 });
    assert.equal(await page.locator('.option-picker-panel').count(), 0, 'no panel is left on the page');
    await context.close();
  } finally {
    await closeBrowser();
  }
});

test('phone table keeps edits, dismissal and row controls above the keyboard', {
  skip: !origin, timeout: 120_000,
}, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  try {
    await page.goto(`${origin}/t/chart?template=blank`);
    const expand = page.locator('[data-dts-pop]');
    await expand.waitFor({ timeout: 60_000 });
    const cell = (row: number, col: number) => page.locator(`[data-field-id="data:d:${row}:${col}"]`);
    assert.equal(await page.locator('[data-dts-del-col]:visible').count(), 0);
    assert.ok((await expand.boundingBox())!.y < (await cell(0, 0).boundingBox())!.y);
    await expand.tap();
    const panel = page.locator('.dts-panel');
    await panel.waitFor();
    const close = panel.getByRole('button', { name: 'Close table', exact: true });
    assert.ok(await close.locator('svg').isVisible());
    await cell(1, 2).fill('27');
    for (const side of ['bottom', 'left', 'right']) {
      await page.setViewportSize(side === 'bottom' ? { width: 375, height: 812 } : { width: 466, height: 678 });
      const buttons = await panel.evaluate((el, side) => {
        const style = document.documentElement.style;
        style.setProperty('--safe-top-fb', side === 'bottom' ? '50px' : '20px');
        style.setProperty('--safe-right-fb', side === 'right' ? '85px' : '0px');
        style.setProperty('--safe-left-fb', side === 'left' ? '85px' : '0px');
        style.setProperty('--vv-bottom', '310px');
        return [...el.querySelectorAll<HTMLElement>('[data-floatp-close], [data-dts-add-row], [data-dts-remove]')].map(b => {
          const r = b.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2;
          return b.contains(document.elementFromPoint(x, y)) && r.bottom <= innerHeight - 310
            && r.right <= innerWidth - (side === 'right' ? 85 : 0) && r.left >= (side === 'left' ? 85 : 0);
        });
      }, side);
      assert.deepEqual(buttons, [true, true, true]);
    }
    for (const label of ['Q5', 'Q6']) {
      await panel.locator('[data-dts-add-row]').tap();
      await page.keyboard.insertText(label);
    }
    assert.equal(await cell(5, 0).inputValue(), 'Q6');
    await panel.locator('[data-dts-remove]').tap();
    await panel.locator('[data-dts-del-row="5"]').tap();
    await page.evaluate(() => document.documentElement.style.removeProperty('--vv-bottom'));
    await close.tap();
    await page.locator('[data-dts-mode="text"]').tap();
    const raw = await page.locator('.dts-textarea').inputValue();
    assert.match(raw, /Q2,49,27,18/);
    assert.match(raw, /Q5,,,/);
    assert.doesNotMatch(raw, /Q6/);
    await page.locator('[data-dts-mode="table"]').tap();
    assert.equal(await cell(1, 2).inputValue(), '27');
  } finally {
    await page.close();
    await closeBrowser();
  }
});
