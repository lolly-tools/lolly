// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
import { shellSettled } from './helpers/shell-settled.ts';
import { browseSearch } from './helpers/browse-search.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;

test('personal launcher reorders tiles, groups into folders, persists across reload, and flattens cleanly during search and on Utilities', {
  skip: origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell',
  timeout: 120_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        for (const key of [
          'lolly-welcome-dismissed',
          'lolly-tips-dismissed',
          'lolly-privacy-ack',
          'lolly-personalize-dismissed',
        ]) {
          localStorage.setItem(key, '1');
        }
      });

      await page.goto(`${origin}/#/`, { waitUntil: 'networkidle' });
      const topSlots = page.locator('.tool-masonry > .gtile:not(.is-filtered):not(.gtile--hiddenbox)');
      await topSlots.first().waitFor();

      const readRefs = async (): Promise<string[]> =>
        topSlots.evaluateAll((els) =>
          els.map((el) => {
            const h = el as HTMLElement;
            return h.dataset.launcherGroup
              ? `group:${h.dataset.launcherGroup}`
              : (h.dataset.launcherRef ?? h.dataset.selectRef ?? '');
          }),
        );

      const initialRefs = await readRefs();
      assert.ok(initialRefs.length >= 3, 'at least three visible tool tiles on Home');
      const firstRef = initialRefs[0]!;
      const secondRef = initialRefs[1]!;

      // 1. Reorder first tile one slot right via Alt+Shift+ArrowRight.
      const firstLink = page.locator(`.tool-masonry > .gtile[data-select-ref="${firstRef}"] a.gtile-name`);
      const firstToolName = ((await firstLink.textContent()) ?? '').trim() || firstRef;
      await firstLink.focus();
      await page.keyboard.press('Alt+Shift+ArrowRight');

      const reorderedRefs = await readRefs();
      assert.equal(reorderedRefs[0], secondRef, 'second tile moved to slot 0');
      assert.equal(reorderedRefs[1], firstRef, 'first tile moved to slot 1');

      // 2. Group tile at slot 1 with its neighbor via tile context menu -> Group with neighbor.
      await page.locator(`.tool-masonry > .gtile[data-select-ref="${firstRef}"]`).click({ button: 'right' });
      const ctxMenu = page.locator('.ctx-menu');
      await ctxMenu.waitFor({ state: 'visible' });
      await ctxMenu.locator('[data-act="launcher:group-neighbor"]').click();

      const popover = page.locator('.launcher-folder-popover');
      await popover.waitFor({ state: 'visible' });
      const titleInput = popover.locator('.launcher-folder-title-input');
      const renameSaved = page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const onSaved = (ev: Event): void => {
              const detail = (ev as CustomEvent<{ layout?: { groups?: Array<{ name?: string }> } }>).detail;
              if (detail?.layout?.groups?.[0]?.name === 'Print Kit') {
                window.removeEventListener('lolly:launcher-changed', onSaved);
                resolve();
              }
            };
            window.addEventListener('lolly:launcher-changed', onSaved);
          }),
      );
      await titleInput.fill('Print Kit');
      await titleInput.press('Enter');
      await renameSaved;
      await page.keyboard.press('Escape');
      await popover.waitFor({ state: 'hidden' });

      const groupCard = page.locator('.tool-masonry > .gtile--group').first();
      await groupCard.waitFor({ state: 'visible' });
      assert.equal((await groupCard.locator('.launcher-group-title').textContent())?.trim(), 'Print Kit');
      assert.equal((await groupCard.locator('.launcher-group-count').textContent())?.trim(), '2');

      // 3. Reload page and verify personal folder + custom title persist in profile.toolLauncher.
      await page.reload({ waitUntil: 'networkidle' });
      const groupAfterReload = page.locator('.tool-masonry > .gtile--group').first();
      await groupAfterReload.waitFor({ state: 'visible' });
      assert.equal((await groupAfterReload.locator('.launcher-group-title').textContent())?.trim(), 'Print Kit');

      // 4. Searching flattens folders so grouped tools remain searchable, and clearing restores the folder.
      const searchInput = await browseSearch(page);
      await searchInput.fill(firstToolName);
      await page.locator(`.tool-masonry > .gtile[data-select-ref="${firstRef}"]:not(.is-filtered)`).waitFor({ state: 'visible' });
      assert.equal(await page.locator('.tool-masonry > .gtile--group').count(), 0, 'folder card yields during active search');

      await searchInput.fill('');
      if (await page.locator('.spotlight-panel').isVisible()) await page.keyboard.press('Escape');
      await page.locator('.tool-masonry > .gtile--group').first().waitFor({ state: 'visible' });

      // 5. Utilities view (#/u) maintains its own independent personal launcher layout + Carry Mode + Ungroup.
      await page.goto(`${origin}/#/u`, { waitUntil: 'networkidle' });
      const utilSlots = page.locator('#view .tool-masonry--utility > .gtile:not(.is-filtered):not(.gtile--hiddenbox)');
      await utilSlots.first().waitFor();
      assert.equal(await page.locator('.tool-masonry > .gtile--group').count(), 0, 'Utilities starts independent of Home folders');

      const utilRefs = await readRefs();
      assert.ok(utilRefs.length >= 2, 'at least two utilities visible');
      const u0 = utilRefs[0]!;
      const utilityTitle = page.locator(`.tool-masonry > .gtile[data-select-ref="${u0}"] .gtile-name`);
      await utilityTitle.scrollIntoViewIfNeeded();
      await utilityTitle.hover();
      const titleBox = await utilityTitle.boundingBox();
      assert.ok(titleBox);
      const x = titleBox.x + titleBox.width / 2, y = titleBox.y + titleBox.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 24, y, { steps: 6 });
      await page.locator('.launcher-drag-ghost, [data-drag-status-pill]').waitFor();
      await page.keyboard.press('Escape');
      await page.mouse.up();
      assert.deepEqual(await readRefs(), utilRefs, 'Escape restores the utility dragged by its title');

      await page.locator(`.tool-masonry > .gtile[data-select-ref="${u0}"]`).click({ button: 'right' });
      await ctxMenu.waitFor({ state: 'visible' });
      await ctxMenu.locator('[data-act="launcher:carry"]').click();

      const carryHud = page.locator('.launcher-carry-hud');
      await carryHud.waitFor({ state: 'visible' });
      await carryHud.locator('[data-carry-act="group"]').click();
      await popover.waitFor({ state: 'visible' });
      await popover.locator('[data-launcher-ungroup]').click();
      await popover.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.tool-masonry > .gtile--group').count(), 0, 'Ungroup restores individual utility cards');
    } finally {
      await context.close();
    }
  } finally {
    await closeBrowser();
  }
});

test('a touch drag keeps the tool artwork under the finger and commits the drop', {
  skip: origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell', timeout: 60_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 850 }, hasTouch: true });
    try {
      await page.goto(`${origin}/#/tools`, { waitUntil: 'networkidle' });
      await shellSettled(page);
      const tiles = page.locator('.tool-masonry > .gtile[data-launcher-ref]:visible');
      await tiles.first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await tiles.first().tap({ trial: true });
      const positions = await page.waitForFunction(() => {
        const slots = [...document.querySelectorAll<HTMLElement>('.tool-masonry > .gtile[data-launcher-ref]')].filter(el => el.offsetHeight);
        const [first, second] = slots;
        if (!first || !second) return false;
        const point = (el: HTMLElement, fraction: number) => {
          const box = el.getBoundingClientRect();
          return { x: box.left + box.width * fraction, y: box.top + box.height * .7 };
        };
        const from = point(first, .5), to = point(second, .9);
        if (!first.contains(document.elementFromPoint(from.x, from.y)) || !second.contains(document.elementFromPoint(to.x, to.y))) return false;
        return { from, next: second.dataset.launcherRef! };
      });
      const points = await positions.jsonValue();
      assert.ok(points);
      const { x, y } = points.from;
      const client = await page.context().newCDPSession(page);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      const art = page.locator('.launcher-drag-ghost .launcher-group-cell');
      await page.waitForFunction(() => !!document.querySelector('.launcher-drag-ghost .launcher-group-cell'));
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 20, y }] });
      const destination = await tiles.nth(1).boundingBox();
      assert.ok(destination);
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove',
        touchPoints: [{ x: destination.x + destination.width * .9, y: destination.y + destination.height * .7 }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await art.waitFor({ state: 'detached' });
      assert.equal(await tiles.first().getAttribute('data-launcher-ref'), points.next);
    } finally { await page.close(); }
  } finally { await closeBrowser(); }
});
