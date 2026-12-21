// SPDX-License-Identifier: MPL-2.0
/**
 * Plain directional arrow keys walk 2D spatial focus across browse and studio chrome
 * (#/, #/a, #/p, #/start) with the gliding focus reticle while yielding inside text inputs.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { shellSettled } from './helpers/shell-settled.ts';

test('plain Arrow keys walk 2D spatial focus across Tools, Assets, Projects and Design System Colours', { timeout: 180_000 }, async t => {
  let server: ViteDevServer | undefined;
  t.after(async () => {
    await server?.close();
  });

  let origin = process.env.LOLLY_IMPORT_TEST_URL;
  if (!origin) {
    const { createServer } = await import('vite');
    server = await createServer({
      root: fileURLToPath(new URL('../shells/web', import.meta.url)),
      server: { host: '127.0.0.1', port: 0 },
      logLevel: 'error',
    });
    await server.listen();
    origin = server.resolvedUrls!.local[0]!;
  }
  assert.notEqual(new URL(origin).port, '5173');

  let browser: Browser;
  try {
    browser = await chromium.launch({
      headless: true,
      ...(process.platform === 'darwin' ? { channel: 'chrome' } : {}),
    });
  } catch {
    t.skip('needs Playwright Chromium');
    return;
  }
  t.after(async () => {
    await browser.close();
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
  t.after(async () => {
    await page.close();
  });

  const readFocus = () =>
    page.evaluate(() => {
      const ae = document.activeElement as HTMLElement | null;
      const reticle = document.querySelector<HTMLElement>('.lolly-focus-reticle');
      return {
        tag: ae?.tagName ?? null,
        cls: ae?.className || null,
        href: (ae as HTMLAnchorElement | null)?.getAttribute?.('href') ?? null,
        reticleVisible: Boolean(reticle?.classList.contains('is-visible')),
        reticleBox: reticle
          ? `${reticle.style.getPropertyValue('--reticle-x')},${reticle.style.getPropertyValue('--reticle-y')},${reticle.style.getPropertyValue('--reticle-w')}x${reticle.style.getPropertyValue('--reticle-h')}`
          : '',
      };
    });

  // 1. #/ (Tools gallery): boot focus driver and walk 2D across cards + escape top row into chrome
  await page.goto(`${origin}#/`);
  await page.locator('.gtile a.gtile-name').first().waitFor({ timeout: 25_000 });
  // The first card can appear before the launcher finishes replacing its initial grid.
  // Let those requests settle before tracking focus across adjacent cards.
  await page.waitForLoadState('networkidle');
  await shellSettled(page);

  // Trigger lazy focus driver boot if not yet loaded, then verify plain-arrow spatial step
  await page.keyboard.press('ArrowDown');
  await page.locator('.lolly-focus-reticle').waitFor({ state: 'attached', timeout: 10_000 });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(40);
  const toolsInitial = await readFocus();
  assert.notEqual(toolsInitial.tag, 'BODY', 'plain ArrowDown activates spatial focus on Tools');
  assert.equal(toolsInitial.reticleVisible, true, 'gliding focus reticle is visible in keyboard mode');

  const firstToolCard = page.locator('.gtile a.gtile-name').first();
  const firstHref = await firstToolCard.getAttribute('href');
  await firstToolCard.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(40);
  const toolsRight = await readFocus();
  assert.notEqual(toolsRight.href, firstHref, 'ArrowRight moves to next tool card in row');

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(40);
  const toolsDown = await readFocus();
  assert.notEqual(toolsDown.href, toolsRight.href, 'ArrowDown moves to tool card in row below');

  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(40);
  const toolsLeft = await readFocus();
  assert.notEqual(toolsLeft.href, toolsDown.href, 'ArrowLeft moves left across tool cards');

  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(40);
  const toolsUp = await readFocus();
  assert.equal(toolsUp.href, firstHref, 'ArrowUp returns to top-left tool card');

  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(40);
  const toolsChrome = await readFocus();
  assert.notEqual(toolsChrome.href, firstHref, 'ArrowUp from top card row reaches chrome above the grid');

  // Verify typing inside the search input yields plain arrow keys without hijacking focus
  const searchInput = page.locator('.gallery-search').first();
  if ((await searchInput.count()) > 0 && (await searchInput.isVisible())) {
    await searchInput.click();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(30);
    const inSearch = await page.evaluate(() => Boolean(document.activeElement?.closest('.gallery-search-box')));
    assert.equal(inSearch, true, 'plain ArrowDown yields while focus is inside search input');
  }

  // 2. #/a (Assets): walk 2D across .cat-tile cards and colour swatches
  await page.goto(`${origin}#/a`);
  await page.locator('.cat-tile .cat-tile-open').first().waitFor({ timeout: 25_000 });
  await shellSettled(page);

  await page.locator('.cat-tile .cat-tile-open').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(40);
  const assetRight = await readFocus();
  assert.equal(assetRight.reticleVisible, true, 'reticle visible on Assets cards');

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(40);
  const assetDown = await readFocus();
  assert.notEqual(assetDown.reticleBox, assetRight.reticleBox, 'ArrowDown moves 2D across Assets cards');

  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(40);
  const assetLeft = await readFocus();
  assert.notEqual(assetLeft.reticleBox, assetDown.reticleBox, 'ArrowLeft moves across Assets cards');

  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(40);
  const assetUp = await readFocus();
  assert.notEqual(assetUp.reticleBox, assetLeft.reticleBox, 'ArrowUp moves up across Assets cards');

  // 3. #/p (Projects): plain ArrowDown activates spatial focus and walks chrome/tiles
  await page.goto(`${origin}#/p`);
  await page.locator('#view.projects-view .view-toggle').waitFor({ timeout: 25_000 });
  await shellSettled(page);

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(40);
  const proj1 = await readFocus();
  assert.notEqual(proj1.tag, 'BODY', 'Projects plain ArrowDown focuses initial spatial target');
  assert.equal(proj1.reticleVisible, true, 'reticle visible on Projects');

  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(40);
  const proj2 = await readFocus();
  assert.notEqual(proj2.reticleBox, proj1.reticleBox, 'ArrowRight moves focus across Projects controls');

  // 4. #/start?tab=color (Design System Setup - Colours room and swatches)
  await page.goto(`${origin}#/start?tab=color`);
  await page.locator('#view.start-view .start').waitFor({ timeout: 25_000 });
  await shellSettled(page);

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(40);
  const start1 = await readFocus();
  assert.notEqual(start1.tag, 'BODY', '#/start plain ArrowDown focuses initial spatial target');
  assert.equal(start1.reticleVisible, true, 'reticle visible on #/start');

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(40);
  const start2 = await readFocus();
  assert.notEqual(start2.reticleBox, start1.reticleBox, 'ArrowDown moves down from #/start header into room controls');

  const swatchTiles = page.locator('[data-be-tile]:visible');
  if ((await swatchTiles.count()) >= 2) {
    await swatchTiles.first().focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(40);
    const swRight = await readFocus();
    assert.equal(swRight.reticleVisible, true, 'reticle frames colour swatch tiles');
    const focusedTileIdx = await page.evaluate(() =>
      (document.activeElement as HTMLElement | null)?.getAttribute('data-be-tile'),
    );
    assert.equal(focusedTileIdx, '1', 'ArrowRight steps cleanly across Colours swatches');
  }
});
