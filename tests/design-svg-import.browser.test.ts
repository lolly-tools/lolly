// SPDX-License-Identifier: MPL-2.0
/** LOLLY_IMPORT_TEST_URL=http://127.0.0.1:5188 LOLLY_BROWSER_CHANNEL=chrome node --test tests/design-svg-import.browser.test.ts */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
import { shellSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;
test('SVG import keeps brand font snapping, fits both text layers and offers Type setup without losing the design', {
  skip: origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell', timeout: 120_000,
}, async (ctx) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await context.addInitScript(() => {
    for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
  });
  try {
    await page.goto(`${origin}/#/p`, { waitUntil: 'networkidle' }); await shellSettled(page);
    await page.locator('.profile-link, .profile-fab').filter({ visible: true }).first().click();
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('menuitem', { name: 'Open…', exact: true }).click(),
    ]);
    await chooser.setFiles(fileURLToPath(new URL('./fixtures/public-journeys/welcome.svg', import.meta.url)));
    await page.getByRole('button', { name: 'Edit in Design', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'This design uses your brand fonts' }).waitFor();
    assert.match(await page.locator('dialog').innerText(), /Arial/);
    assert.match(await page.locator('dialog').innerText(), /Design System Setup → Type/);
    const headline = page.locator('#tool-canvas .lolly-box-text').filter({ hasText: 'Welcome to Northstar' });
    const supportingText = page.locator('#tool-canvas .lolly-box-text').filter({ hasText: 'Make something useful together.' });
    const textMetrics = () => page.locator('#tool-canvas .lolly-box-text').evaluateAll(elements => elements.filter(el => el.textContent?.trim()).map(el => {
      const box = el.closest<HTMLElement>('.lolly-box')!;
      const text = el as HTMLElement;
      return { text: text.textContent, width: box.clientWidth, height: box.clientHeight,
        needWidth: text.scrollWidth, needHeight: text.scrollHeight,
        padding: getComputedStyle(text).padding, font: getComputedStyle(text).fontFamily };
    }));
    await Promise.all([headline.waitFor(), supportingText.waitFor()]);
    await page.evaluate(() => document.fonts.ready);
    const firstText = await textMetrics();
    assert.deepEqual(firstText.map(layer => layer.text?.trim()).sort(), ['Make something useful together.', 'Welcome to Northstar']);
    await page.getByRole('button', { name: 'Add brand fonts', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(/area=type/);
    // The studio opens on its Type room; the bar shows the system's name, with no page title.
    await page.locator('[data-ds-room="type"][aria-current="page"]:visible, [data-ds-readonly-line]:visible').first().waitFor();
    await page.goBack();
    await Promise.all([headline.waitFor(), supportingText.waitFor()]);
    await page.evaluate(() => document.fonts.ready);
    const text = [...firstText, ...await textMetrics()];
    assert.equal(text.length, 4);
    for (const layer of text) {
      assert.ok(layer.needWidth <= layer.width + 0.5, `${layer.text}: horizontal clipping ${JSON.stringify(layer)}`);
      assert.ok(layer.needHeight <= layer.height + 0.5, `${layer.text}: vertical clipping ${JSON.stringify(layer)}`);
      assert.equal(layer.padding, '0px', JSON.stringify(layer));
      assert.doesNotMatch(layer.font, /^Arial(?:,|$)/, 'uninstalled Arial still snaps to the brand font');
    }
    const unchanged = await page.evaluate(async () => {
      const path = '/src/views/design-import-text.ts';
      const { prepareSvgText } = await import(path);
      const nodes = [{ kind: 'text', text: 'Known face\nSecond line', fontFamily: 'SUSE', fontSize: 24, w: 700, h: 200 }];
      const remapped = await prepareSvgText(nodes, { fonts: { knownFamilies: ['SUSE'] } });
      return { remapped, width: nodes[0]!.w, height: nodes[0]!.h };
    });
    assert.deepEqual(unchanged, { remapped: [], width: 700, height: 200 }, 'known fonts are quiet and existing space is retained');
  } catch (error) {
    ctx.diagnostic(JSON.stringify({ url: page.url(), dialogs: await page.locator('dialog').allTextContents(), focused: await page.locator(':focus').evaluateAll(es => es.map(e => e.outerHTML.slice(0,300))) }));
    throw error;
  } finally { await context.close(); await closeBrowser(); }
});

test('Open imports a file from the profile menu after a cold-start WebGPU check', {
  skip: origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell', timeout: 120_000,
}, async (ctx) => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  // Hold the lazy menu chunk through the first press. The link behind the
  // trigger would navigate to Settings if the press reached it too early.
  let releaseMenu!: () => void;
  const menu = new Promise<void>(resolve => { releaseMenu = resolve; });
  let menuRequested = false;
  await page.route('**/components/profile-menu.ts*', async route => {
    menuRequested = true;
    await menu;
    await route.continue();
  });
  // Every adapter request waits until the test releases it, then goes to the real
  // adapter. Until then the startup check is running, so the Projects view and its
  // profile menu cannot mount. The test releases the adapter when the shell starts waiting.
  await context.addInitScript(() => {
    for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
    const w = window as unknown as { __releaseAdapter?: () => void };
    const gpu = (globalThis as unknown as { GPU?: { prototype: { requestAdapter: (options?: unknown) => Promise<unknown> } } }).GPU;
    if (!gpu) return;
    const request = gpu.prototype.requestAdapter;
    let released = false;
    const waiting: Array<() => void> = [];
    w.__releaseAdapter = () => { released = true; for (const go of waiting.splice(0)) go(); };
    gpu.prototype.requestAdapter = function (this: unknown, options?: unknown) {
      if (released) return request.call(this, options);
      return new Promise(resolve => { waiting.push(() => resolve(request.call(this, options))); });
    };
  });
  try {
    await page.goto(`${origin}/#/p`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.getElementById('view')?.hasAttribute('data-route-mounting'));
    assert.deepEqual(await page.evaluate(() => ({
      webgpu: document.documentElement.dataset.webgpu ?? 'pending',
      mounting: document.getElementById('view')?.hasAttribute('data-route-mounting') ?? false,
    })), { webgpu: 'pending', mounting: true });
    await page.evaluate(() => (window as unknown as { __releaseAdapter: () => void }).__releaseAdapter());
    await shellSettled(page);
    await page.locator('.profile-link, .profile-fab').filter({ visible: true }).first().click();
    releaseMenu();
    assert.ok(menuRequested, 'the first click happened with the profile menu still loading');
    assert.equal(new URL(page.url()).hash, '#/p');
    const open = page.getByRole('menuitem', { name: 'Open…', exact: true });
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), open.click()]);
    await chooser.setFiles(fileURLToPath(new URL('./fixtures/public-journeys/welcome.svg', import.meta.url)));
    await page.waitForFunction(() => !document.querySelector('body > input[type="file"]'));
    const editInDesign = page.getByRole('button', { name: 'Edit in Design', exact: true });
    await editInDesign.waitFor();
    assert.equal(await page.evaluate(() => document.getElementById('view')?.hasAttribute('data-route-mounting')), false,
      'the chooser opens once the Projects view has mounted');
    await editInDesign.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'This design uses your brand fonts' }).waitFor();
    await page.locator('#tool-canvas .lolly-box-text').filter({ hasText: 'Welcome to Northstar' }).waitFor();
  } catch (error) {
    ctx.diagnostic(JSON.stringify({ url: page.url(), dialogs: await page.locator('dialog').allTextContents() }));
    throw error;
  } finally { releaseMenu(); await context.close(); await closeBrowser(); }
});
