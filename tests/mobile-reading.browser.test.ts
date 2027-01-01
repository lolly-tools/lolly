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

test('photo framing owns the phone action slot until Done', { skip, timeout: 120_000 }, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({ viewport: cover, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  t.after(() => page.close());
  await gotoSettled(page, `${origin}/t/quote-card?template=blank&layout=portrait&headshot=lolly%2Fdemo%2Fsample-portrait&backdrop=lolly%2Fdemo%2Fsample-photo&ground=paper`);
  const photo = page.locator('[data-framing="backdropFraming"]').first();
  await photo.waitFor();
  const save = page.locator('#render-save');
  await save.waitFor();
  for (const side of ['right', 'left', 'bottom']) {
    await page.setViewportSize(side === 'bottom' ? { width: 375, height: 812 } : cover);
    await page.evaluate(side => {
      const style = document.documentElement.style;
      for (const edge of ['left', 'right', 'bottom']) style.removeProperty('--safe-' + edge + '-fb');
      style.setProperty('--safe-' + side + '-fb', side === 'bottom' ? '34px' : '85px');
    }, side);
    await photo.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, button: 0 });
    const done = page.locator('.framing-btn--done');
    await done.waitFor();
    assert.equal(await save.isVisible(), false);
    const buttons = await page.locator('.framing-btn:visible').evaluateAll(elements => elements.map(el => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return { x, y, left: r.left, right: r.right, height: r.height, hit: el.contains(document.elementFromPoint(x, y)) };
    }));
    assert.ok(buttons.length >= 2);
    for (const button of buttons) {
      assert.ok(button.hit && button.height >= 44, JSON.stringify(button));
      assert.ok(button.left >= (side === 'left' ? 85 : 0));
      assert.ok(button.right <= page.viewportSize()!.width - (side === 'right' ? 85 : 0));
    }
    const last = buttons.at(-1)!;
    await page.touchscreen.tap(last.x, last.y);
    await save.waitFor();
    assert.equal(await done.isVisible(), false);
    assert.equal(await page.locator('.tool-layout.export-open,.export-shutter.is-active').count(), 0);
  }
});

test('hold explains Fit, dragging Export moves the quick bar and close stays reachable', { skip, timeout: 120_000 }, async t => {
  const browser = await getBrowser({ graphics: 'auto' });
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  t.after(() => page.close());
  await gotoSettled(page, `${origin}/t/design?template=blank`);
  const bar = page.locator('.ctx-bar');
  const fit = bar.locator('[data-ctx-action="piece-fit"]');
  await fit.waitFor();
  assert.equal(await bar.locator('[data-ctx-title]').isVisible(), false);
  assert.equal(await bar.locator('[data-ctx-scope-badge]').isVisible(), false);
  const session = await page.context().newCDPSession(page);
  const finger = async (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: { x: number; y: number }) => {
    await session.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
  };
  // Keep one touch stream through the drag and subsequent taps. Check the
  // actual hit target after the compositor releases the dragged layer.
  const press = async (target: typeof fit) => {
    await target.tap({ trial: true });
    const centre = await target.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    });
    assert.ok(centre, String(target));
    await finger('touchStart', centre);
    return centre;
  };
  await bar.evaluate(el => el.addEventListener('click', e => {
    if ((e.target as Element).closest('[data-ctx-action]')) el.setAttribute('data-activated', '1');
  }));
  await press(fit);
  const tip = page.locator('.lolly-tooltip--action');
  await tip.waitFor();
  assert.equal(await tip.textContent(), 'Fit');
  await finger('touchEnd');
  await tip.waitFor({ state: 'detached' });
  const originalY = (await bar.boundingBox())!.y;
  const start = await press(bar.locator('[data-ctx-action="piece-export"]'));
  for (const dy of [18, 45, 90, 135]) await finger('touchMove', { x: start.x, y: start.y - dy });
  // Stop the finger before lifting, as in design-phone-panels.browser.test.ts.
  // Linux Chromium treats a moving release as a fling and consumes the next
  // tap to stop it, even over touch-action: none.
  for (let i = 0; i < 4; i++) {
    await new Promise(resolve => setTimeout(resolve, 40));
    await finger('touchMove', { x: start.x, y: start.y - 135 });
  }
  await finger('touchEnd');
  await page.locator('.ctx-bar.is-dragging').waitFor({ state: 'detached' });
  assert.ok((await bar.boundingBox())!.y < originalY - 80);
  assert.equal(await bar.getAttribute('data-activated'), null);
  await press(bar.locator('[data-ctx-dismiss]'));
  await finger('touchEnd');
  await bar.waitFor({ state: 'hidden' });
  await press(page.locator('[data-ctx-restore]'));
  await finger('touchEnd');
  await press(fit);
  await finger('touchEnd');
  await page.locator('.ctx-bar[data-activated]').waitFor();
  assert.equal(await bar.getAttribute('data-activated'), '1');
});
