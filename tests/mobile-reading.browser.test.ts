// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'set LOLLY_EXPORT_TEST_URL';
const cover = { width: 466, height: 678 };

after(closeBrowser);

test('the final tool controls stay put and accept a tap after the Home row retracts', { skip, timeout: 90_000 }, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({ viewport: cover, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  t.after(() => page.close());
  await gotoSettled(page, `${origin}/t/darkroom`);
  if (await page.locator('.tmpl-chooser-modal').count()) {
    await page.keyboard.press('Escape');
    await page.locator('.tmpl-chooser-dialog').waitFor({ state: 'detached' });
  }
  const body = page.locator('#tool-sidebar .sidebar-body');
  await body.locator('[data-ctx-collapse]').waitFor();
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-right-fb', '85px');
    document.documentElement.style.setProperty('--safe-top-fb', '20px');
  });
  const result = await body.evaluate(async el => {
    const frame = () => new Promise<void>(done => requestAnimationFrame(() => done()));
    const button = el.querySelector<HTMLElement>('[data-ctx-collapse]')!;
    const positions: number[] = [];
    // A fling straight to the end hides Home and clamps scrollTop on the next frame.
    // Repeat to catch the old loop where each new swipe uncovered Home again.
    for (let n = 0; n < 2; n++) {
      el.scrollTop = el.scrollHeight;
      for (let f = 0; f < 5; f++) await frame();
      positions.push(button.getBoundingClientRect().bottom);
    }
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    return {
      positions, x, y,
      remaining: el.scrollHeight - el.clientHeight - el.scrollTop,
      hit: button.contains(document.elementFromPoint(x, y)),
    };
  });
  assert.ok(Math.abs(result.remaining) <= 1, JSON.stringify(result));
  assert.equal(result.positions[0], result.positions[1]);
  assert.ok(result.hit, 'the last button sits inside the sheet and above its grip');
  // A locator click would automatically scroll the button back into view.
  await page.touchscreen.tap(result.x, result.y);
  await body.locator('[data-ctx-collapse][aria-expanded="false"]').waitFor();
  await body.evaluate(el => { el.scrollTop -= 40; });
  await page.locator('#tool-sidebar .sidebar-back-row').waitFor();
});

test('the docs header accounts for the status area once at the top and after scrolling', { skip, timeout: 90_000 }, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({ viewport: cover, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  t.after(() => page.close());
  await gotoSettled(page, `${origin}/#/docs/start/glossary`);
  await page.locator('.doc-pagebar-btn').waitFor();
  for (const [width, height, top, right] of [[466, 678, 20, 85], [390, 844, 59, 0], [669, 951, 24, 84]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(({ top, right }) => {
      const root = document.documentElement;
      root.style.setProperty('--safe-top-fb', top + 'px');
      root.style.setProperty('--safe-right-fb', right + 'px');
      root.dataset.nativeViewTabs = 'ios';
    }, { top, right });
    for (const y of [0, 220, 0]) {
      const layout = await page.evaluate(async y => {
        window.scrollTo({ top: y, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const back = rect('.chrome-topleft'), actions = rect('.gallery-topright');
        const tabs = rect('.gallery-topbar .view-toggle-wrap');
        const bar = rect('.doc-pagebar');
        return {
          status: back.top, right: actions.right, gap: bar.top - back.bottom,
          seam: rect('.docs-top-ground').bottom - bar.top,
          clear: !tabs.width || (tabs.left >= back.right && tabs.right <= actions.left),
          titleClear: rect('.docs-content h1').top >= bar.bottom,
        };
      }, y);
      assert.ok(layout.status >= top && layout.right <= width - right + 1 && layout.clear, JSON.stringify(layout));
      assert.ok(Math.abs(layout.seam) <= 1 && layout.gap >= 0 && layout.gap <= 12, JSON.stringify(layout));
      if (!y) assert.ok(layout.titleClear);
    }
    await page.locator('.doc-pagebar-btn').tap();
    await page.locator('.doc-pagebar-btn[aria-expanded="true"]').waitFor();
    await page.keyboard.press('Escape');
  }
});

test('Help keeps the status area and back button on the app surface over the light landing page', { skip, timeout: 90_000 }, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  t.after(() => page.close());
  await gotoSettled(page, `${origin}/#/docs/index`);
  await page.locator('.docs-reader--landing .form-page header nav').waitFor();
  await page.evaluate(() => {
    const root = document.documentElement;
    root.dataset.theme = 'brand';
    root.dataset.appleGlass = '1';
    root.style.setProperty('--safe-top-fb', '59px');
  });
  const samples = [];
  for (const y of [0, 8, 220, 0]) {
    const sample = await page.evaluate(async y => {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const ground = document.querySelector<HTMLElement>('.docs-top-ground')!;
      const style = getComputedStyle(ground);
      const rect = ground.getBoundingClientRect();
      const back = document.querySelector('.chrome-topleft')!.getBoundingClientRect();
      const nav = document.querySelector('.form-page header nav')!.getBoundingClientRect();
      return {
        top: rect.top, bottom: rect.bottom, opacity: style.opacity, background: style.backgroundColor,
        below: rect.bottom - back.bottom, navClear: nav.top >= rect.bottom,
      };
    }, y);
    assert.equal(sample.opacity, '1');
    assert.notEqual(sample.background, 'rgba(0, 0, 0, 0)');
    assert.equal(sample.top, 0);
    assert.ok(sample.below >= 0 && sample.below <= 12);
    if (y === 0) assert.ok(sample.navClear, 'the page links must stay clear of the back button');
    samples.push([sample.background, sample.bottom]);
  }
  for (const sample of samples) assert.deepEqual(sample, samples[0]);
});
