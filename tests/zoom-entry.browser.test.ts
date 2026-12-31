// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
after(closeBrowser);

test('Work Avatar keeps partial zoom entries and applies the completed crop', {
  skip: origin ? false : 'set LOLLY_EXPORT_TEST_URL', timeout: 90_000,
}, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({
    isMobile: true, hasTouch: true, viewport: { width: 393, height: 852 }, serviceWorkers: 'block',
  });
  t.after(() => page.close());
  const photo = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><circle cx="25" cy="25" r="24"/></svg>';
  await gotoSettled(page, `${origin}/t/work-avatar?${new URLSearchParams({ photo })}`);
  const row = page.locator('#tool-sidebar .vector-input[data-input-id="imageFraming"]');
  const zoom = row.locator('[data-vec-field="zoom"]');
  const x = row.locator('[data-vec-field="x"]');
  const rotate = row.locator('[data-vec-field="rotate"]');
  await zoom.waitFor({ state: 'visible' });
  assert.equal(await zoom.getAttribute('inputmode'), 'decimal');
  assert.equal(await rotate.getAttribute('inputmode'), null);
  assert.match(await zoom.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')!)?.textContent ?? ''),
    /100% fits the frame.*400%/);
  // Let the normal input coalescer and the subsequent render run between keys.
  const settle = () => page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const scale = () => page.locator('.wa-img').first().evaluate(img => (img as HTMLElement).style.transform);

  await x.fill('23');
  await x.press('Tab');
  await zoom.focus();
  await zoom.selectText();
  const original = await zoom.elementHandle();
  const before = await scale();
  for (const [key, draft] of [['Backspace', ''], ['2', '2'], ['5', '25'], ['0', '250']] as const) {
    await page.keyboard.press(key);
    await settle();
    assert.equal(await original.evaluate(el => el === document.activeElement), true);
    assert.equal(await zoom.inputValue(), draft);
    if (draft !== '250') assert.equal(await scale(), before);
  }
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.wa-img')?.style.transform.includes('scale(2.5)'));
  await page.keyboard.press('Tab');
  assert.ok(await x.evaluate(el => el === document.activeElement));
  assert.equal(await x.inputValue(), '23');

  for (const [value, key, expected] of [['', 'Tab', '250'], ['90', 'Enter', '100'], ['480', 'Tab', '400'], ['137', 'Enter', '137']] as const) {
    await zoom.fill(value);
    await settle();
    assert.equal(await zoom.inputValue(), value);
    await page.keyboard.press(key);
    await settle();
    assert.equal(await zoom.inputValue(), expected);
  }
  await rotate.focus();
  await rotate.selectText();
  for (const key of ['-', '1', '2', '.', '5']) {
    await page.keyboard.press(key);
    await settle();
  }
  await page.keyboard.press('Tab');
  assert.equal(await rotate.inputValue(), '-12.5');
  assert.equal(await zoom.inputValue(), '137');
  assert.equal(await x.inputValue(), '23');
});
