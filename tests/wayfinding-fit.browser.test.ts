// SPDX-License-Identifier: MPL-2.0
/**
 * Signage fits and wraps its direction labels in hooks.js with no template script.
 * Verifies in Chromium that long labels wrap cleanly without horizontal overflow
 * and that the hydrated markup carries no inline script tag.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const LABEL = 'Registration and Conference Information Desk';

async function signMarkup(directions: Array<{ label: string; arrow: string }>): Promise<string> {
  const tool = await loadTool('wayfinding-signage', (p: string) => readFile(new URL(`../community/${p}`, import.meta.url), 'utf8'));
  const runtime = await createRuntime(tool, baseHost(), { directions: directions as never });
  assert.deepEqual(runtime.hookErrors ?? [], [], 'the hooks render');
  const html = runtime.getHydrated();
  assert.equal(html.includes('<script'), false, 'template carries no script');
  runtime.destroy();
  return html;
}

function mount(page: Page, markup: string, style = 'width:1123px;height:1588px'): Promise<void> {
  return page.evaluate(({ markup, style }) => {
    const canvas = document.createElement('div');
    canvas.id = 'canvas';
    canvas.setAttribute('style', `position:relative;${style}`);
    document.body.append(canvas);
    canvas.innerHTML = markup;
  }, { markup, style });
}

test('Signage fits and wraps direction labels without a template script', { timeout: 120_000 }, async (t) => {
  let browser: Browser;
  try { browser = await chromium.launch({ headless: true }); }
  catch { t.skip('needs Playwright Chromium'); return; }
  t.after(() => browser.close());

  const markup = await signMarkup([
    { label: 'Hall', arrow: 'left' },
    { label: LABEL, arrow: 'right' },
    { label: 'Cafe', arrow: 'left' },
  ]);

  const page = await browser.newPage();
  t.after(() => page.close());
  await page.setContent('<!doctype html><body>');
  await mount(page, markup);
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll('#canvas .way-label')].map((el) => ({
      box: el.clientWidth,
      text: el.scrollWidth,
    })),
  );
  assert.equal(boxes.length, 3);
  for (const { box, text } of boxes) {
    assert.ok(box > 0, 'label has layout width');
    assert.ok(text <= box + 1, `label fits without horizontal overflow (${text} in ${box})`);
  }
});

test('direction markers fit the scaled preview and trim motion is screen-only', async (t) => {
  const tool = await loadTool('wayfinding-signage', p => readFile(new URL('../community/' + p, import.meta.url), 'utf8'));
  let browser: Browser;
  try { browser = await chromium.launch(); }
  catch { t.skip('needs Playwright Chromium'); return; }
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const signLook of ['signal', 'orbit']) {
    const sign = await createRuntime(tool, baseHost(), {
      signLook, signMotion: true, size: 'screen-16x9', heading: 'Open Summit',
    });
    await page.setContent('<style>' + tool.styles + '</style><body></body>');
    await mount(page, sign.getHydrated() as string, 'width:1240px;height:698px');
    assert.equal(await page.locator('.way-arrow svg').count(), 4);
    assert.equal(await page.locator('.way-glide').evaluate(el => el.getAnimations().length), 1);
    for (const width of [1240, 1920, 640]) {
      const overflow = await page.locator('#canvas').evaluate((canvas, w) => {
        canvas.style.width = w + 'px';
        canvas.style.height = Math.round(w * 9 / 16) + 'px';
        return [...canvas.querySelectorAll('.way-row,.way-label,.way')].filter(el => {
          // Font ink can extend beyond a line box. The containing row must fit all of it.
          const row = el.closest('.way-row') ?? el;
          return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > row.clientHeight + 1;
        }).map(el => el.className);
      }, width);
      assert.deepEqual(overflow, [], signLook + ' at ' + width);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('.way-glide').evaluate(el => el.getAnimations().length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await sign.setInput('size', 'a3');
    assert.doesNotMatch(sign.getHydrated() as string, /class="way-glide"/);
    await sign.setInput('size', 'screen-16x9');
    for (const kind of ['safety-notice', 'funded-project']) {
      await sign.setInput('kind', kind);
      assert.doesNotMatch(sign.getHydrated() as string, /class="way-(glide|key)"/);
    }
    sign.destroy();
  }
});
