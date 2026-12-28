// SPDX-License-Identifier: MPL-2.0
/** Drag tool and asset cards onto the Projects tab in the real shell. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Page } from 'playwright-core';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
import { pollPage } from './helpers/page-poll.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;
const skip = origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell';
const ASSET_A = 'user/vector/1791536400000-drag-a', ASSET_B = 'user/vector/1791536400001-drag-b';

async function openShell(phone = false): Promise<Page> {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.addInitScript(() => { for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack', 'lolly-personalize-dismissed']) localStorage.setItem(key, '1'); });
  await page.goto(`${origin}/#/`, { waitUntil: 'networkidle' });
  await page.locator('.tool-masonry > .gtile[data-launcher-ref]').first().waitFor();
  return page;
}

/** Seed one device folder and two assets through the real bridge. Returns the folder id. */
const seed = (page: Page): Promise<string> => page.evaluate(async ([a, b]) => {
  const { createBridge } = await import('/src/bridge/index.ts' as string);
  const { createFolderStore } = await import('/src/folders.ts' as string);
  const host = await createBridge();
  for (const id of [a, b]) {
    await host.assets._importUserAsset({ id, type: 'vector', format: 'svg', width: 64, height: 48,
      blob: new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><rect width="64" height="48" fill="#30a46c"/></svg>'], { type: 'image/svg+xml' }), meta: { name: id!.endsWith('a') ? 'Drag asset A' : 'Drag asset B', bytes: 120, addedAt: 1 } });
  }
  return (await createFolderStore(host).create('Launch')).id as string;
}, [ASSET_A, ASSET_B]);

const sessions = (page: Page): Promise<Array<{ slot: string; label: string; toolId: string }>> => page.evaluate(async () => {
  const { createBridge } = await import('/src/bridge/index.ts' as string);
  const rows = await (await createBridge()).state.list();
  return rows.map((row: { slot: string; label: string; toolId: string }) => ({ slot: row.slot, label: row.label, toolId: row.toolId }));
});

const folderRefs = (page: Page, id: string): Promise<string[]> => page.evaluate(async (folderId) => {
  const { createBridge } = await import('/src/bridge/index.ts' as string);
  const { createFolderStore } = await import('/src/folders.ts' as string);
  const folder = await createFolderStore(await createBridge()).get(folderId);
  return (folder?.items ?? []).map((item: { ref: string }) => item.ref);
}, id);

/** The centre of the Projects tab a pointer can reach: the jelly segment or the plain link. */
const projectsTab = (page: Page): Promise<{ x: number; y: number }> => page.evaluate(() => {
  const jelly = document.querySelector('.jelly-nav-wrap:not([hidden]) jelly-segmented');
  const segment = jelly ? [...jelly.shadowRoot!.querySelectorAll<HTMLElement>('button.segment')].at(-1) : null;
  const link = [...document.querySelectorAll<HTMLElement>('.view-toggle-opt[data-vt="projects"]')].find((el) => el.getClientRects().length > 0);
  const box = (segment?.getClientRects().length ? segment : link)!.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
});

/** The centre of a card once it has stopped moving: covers above it load late and push the grid down. */
const centre = async (page: Page, selector: string): Promise<{ x: number; y: number }> => {
  const card = page.locator(selector).first();
  await card.scrollIntoViewIfNeeded();
  let box = (await card.boundingBox())!;
  for (let still = 0; still < 3;) {
    await page.waitForTimeout(150);
    const next = (await card.boundingBox())!;
    still = next.x === box.x && next.y === box.y ? still + 1 : 0;
    box = next;
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Lift the first of `refs` (the others are selected first) and carry it to the Projects tab. */
async function liftToolsToTab(page: Page, refs: string[]): Promise<void> {
  if (refs.length > 1) {
    for (const ref of refs) {
      await page.locator(`.tool-masonry > .gtile[data-launcher-ref="${ref}"]`).click({ button: 'right' });
      await page.locator('.ctx-menu [data-act="select"]').click();
    }
  }
  const from = await centre(page, `.tool-masonry > .gtile[data-launcher-ref="${refs[0]}"]`);
  const tab = await projectsTab(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 24, from.y - 24, { steps: 4 });
  await page.mouse.move(tab.x, tab.y, { steps: 12 });
}

test('two selected tool cards dropped on the Projects tab become two sessions that open as the tools do', { skip, timeout: 180_000 }, async () => {
  const page = await openShell();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    const refs = await page.locator('.tool-masonry > .gtile[data-tool-id][data-launcher-ref]:not(.gtile--unavailable)').evaluateAll((els) => els.slice(0, 2).map((el) => (el as HTMLElement).dataset.launcherRef!));
    assert.equal(refs.length, 2);
    await liftToolsToTab(page, refs);
    const ghost = page.locator('.launcher-drag-ghost, [data-drag-status-pill]');
    await ghost.getByText('Drop to add 2 sessions to Projects', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => {
      const jelly = document.querySelector('.jelly-nav-wrap:not([hidden]) jelly-segmented');
      return !!(jelly?.shadowRoot ?? document).querySelector('[data-drop-over]');
    }), true, 'the Projects tab shows it will take the cards');
    await page.mouse.up();

    await page.locator('.undo-toast').getByText('2 sessions added to Projects', { exact: true }).waitFor();
    assert.match(page.url(), /#\/$|#\/tools/, 'the drop does not leave the tools view');
    const saved = await sessions(page);
    assert.deepEqual(saved.map((row) => row.toolId).sort(), [...refs].sort());

    // Each session opens with the inputs the tool itself opens with.
    const values = () => page.locator('#view input:not([type="file"]), #view textarea, #view select').evaluateAll((els) => els.map((el) => {
      const field = el as HTMLInputElement;
      return `${field.name || field.id}=${field.type === 'checkbox' ? field.checked : field.value}`;
    }).sort());
    // The sidebar fills in over several frames, so a reading counts once it has stopped changing.
    const settled = async (): Promise<string[]> => {
      let last = await values();
      for (let same = 0; same < 4;) {
        await page.waitForTimeout(250);
        const next = await values();
        same = JSON.stringify(next) === JSON.stringify(last) ? same + 1 : 0;
        last = next;
      }
      return last;
    };
    for (const row of saved) {
      await page.goto(`${origin}/#/tool/${row.toolId}`, { waitUntil: 'networkidle' });
      await page.locator('#tool-canvas').waitFor();
      const fresh = await settled();
      assert.ok(fresh.length > 0, `${row.label} shows inputs to compare`);
      await page.goto(`${origin}/#/p`, { waitUntil: 'networkidle' });
      await page.locator(`[data-open-session="${row.slot}"]`).first().click();
      await page.locator('#tool-canvas').waitFor();
      assert.deepEqual(await settled(), fresh, `${row.label} opens with the tool's own inputs`);
    }

    // Undo takes back exactly the sessions the drop made.
    await page.goto(`${origin}/#/`, { waitUntil: 'networkidle' });
    await page.locator('.tool-masonry > .gtile[data-launcher-ref]').first().waitFor();
    await liftToolsToTab(page, [refs[0]!]);
    await page.locator('.launcher-drag-ghost, [data-drag-status-pill]').getByText('Drop to add a session to Projects', { exact: true }).waitFor();
    await page.mouse.up();
    const notice = page.locator('.undo-toast').filter({ hasText: '1 session added to Projects' });
    await notice.waitFor();
    assert.equal((await sessions(page)).length, 3);
    await notice.getByRole('button', { name: 'Undo', exact: true }).click();
    await pollPage(page, async (count) => {
      const { createBridge } = await import('/src/bridge/index.ts' as string);
      return (await (await createBridge()).state.list()).length === count;
    }, 2, { message: 'Undo removing the third session' });
    assert.deepEqual((await sessions(page)).map((row) => row.slot).sort(), saved.map((row) => row.slot).sort(), 'Undo leaves the first two sessions');
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
    await closeBrowser();
  }
});

test('a tool card held on the Projects tab opens Projects, drops into a folder, and Escape goes back', { skip, timeout: 180_000 }, async () => {
  const page = await openShell();
  try {
    const folder = await seed(page);
    const ref = 'view:music';
    const home = page.url();

    await liftToolsToTab(page, [ref]);
    await page.waitForFunction(() => location.hash.startsWith('#/p'));
    const ghost = page.locator('.launcher-drag-ghost, [data-drag-status-pill]');
    await ghost.getByText('Drop on a folder, or anywhere for the top of Projects', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction((href) => location.href === href, home);
    await ghost.waitFor({ state: 'detached' });
    await page.mouse.up();
    assert.equal((await sessions(page)).length, 0, 'Escape adds nothing');

    await page.locator('.tool-masonry > .gtile[data-launcher-ref]').first().waitFor();
    await liftToolsToTab(page, [ref]);
    await page.waitForFunction(() => location.hash.startsWith('#/p'));
    const tile = `.folder-tile[data-kind="folder"][data-ref="${folder}"]`;
    await page.locator(tile).waitFor();
    const over = await centre(page, tile);
    await page.mouse.move(over.x, over.y, { steps: 8 });
    await page.locator(`${tile}.is-drop`).waitFor();
    await page.mouse.up();
    await page.locator('.undo-toast').filter({ hasText: 'to Launch' }).waitFor();
    const saved = await sessions(page);
    assert.equal(saved.length, 1);
    assert.deepEqual(await folderRefs(page, folder), [saved[0]!.slot]);
    assert.match(page.url(), /#\/p/, 'a drop in Projects stays in Projects');
    const slot = saved[0]!.slot;
    assert.match(slot, /^__music__:/);
    const seedValue = await page.evaluate(async slot => {
      const { createBridge } = await import('/src/bridge/index.ts' as string);
      const data = await (await createBridge()).state.load(slot);
      return new URLSearchParams(data.__musicStudio.params).get('seed');
    }, slot);
    assert.ok(seedValue);
    await page.locator(tile).first().dblclick();
    await page.locator(`[data-open-session="${slot}"]`).first().click();
    await page.waitForFunction(seed => document.querySelector<HTMLInputElement>('.ms-seed-input')?.value === seed, seedValue);
    assert.match(page.url(), /#\/music\?/);
  } finally {
    await page.context().close();
    await closeBrowser();
  }
});

test('selected asset cards go to a project from the tab, and into a folder when held there', { skip, timeout: 180_000 }, async () => {
  const page = await openShell();
  try {
    const folder = await seed(page);
    await page.goto(`${origin}/#/a`, { waitUntil: 'networkidle' });
    const tileA = `.cat-tile[data-id="${ASSET_A}"]`, tileB = `.cat-tile[data-id="${ASSET_B}"]`;
    await page.locator(tileA).waitFor();
    await page.locator(`${tileA} .cat-check`).click();
    await page.locator(`${tileB} .cat-check`).click();

    // Released on the tab: the chooser asks which project takes both. A system drag at rest repeats
    // dragover and the driver sends one event per move, so each carry ends with a second small move.
    let from = await centre(page, tileA), tab = await projectsTab(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 20, from.y + 20, { steps: 4 });
    await page.mouse.move(tab.x, tab.y, { steps: 10 });
    await page.mouse.move(tab.x + 2, tab.y + 1);
    await page.mouse.up();
    await page.getByRole('button', { name: 'Launch', exact: true }).click();
    await page.locator('.undo-toast').getByText('2 assets added to Launch', { exact: true }).waitFor();
    assert.deepEqual((await folderRefs(page, folder)).sort(), [ASSET_A, ASSET_B]);
    assert.match(page.url(), /#\/a/);
    await page.locator('.undo-toast').getByRole('button', { name: 'Undo', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('.undo-toast'));
    assert.deepEqual(await folderRefs(page, folder), []);

    // Held on the tab: Projects opens and the folder takes the cards as references.
    from = await centre(page, tileA); tab = await projectsTab(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 20, from.y + 20, { steps: 4 });
    await page.mouse.move(tab.x, tab.y, { steps: 10 });
    await page.mouse.move(tab.x + 2, tab.y + 1);
    await page.waitForFunction(() => location.hash.startsWith('#/p'));
    const target = `.folder-tile[data-kind="folder"][data-ref="${folder}"]`;
    await page.locator(target).waitFor();
    const over = await centre(page, target);
    await page.mouse.move(over.x, over.y, { steps: 8 });
    await page.mouse.move(over.x + 2, over.y + 1);
    await page.locator(`${target}.is-drop`).waitFor();
    await page.mouse.up();
    await page.locator('.undo-toast').getByText('2 assets added to Launch', { exact: true }).waitFor();
    assert.deepEqual((await folderRefs(page, folder)).sort(), [ASSET_A, ASSET_B]);
    await page.mouse.move(over.x + 40, over.y + 40, { steps: 3 });
    assert.match(page.url(), /#\/p/, 'a drop in Projects stays in Projects');
    assert.equal(await page.evaluate(async (id) => {
      const { createBridge } = await import('/src/bridge/index.ts' as string);
      return (await (await createBridge()).assets._listUserAssets()).filter((asset: { id: string }) => asset.id.startsWith(id)).length;
    }, 'user/vector/17915364'), 2, 'the folder holds references: no asset was copied');
  } finally {
    await page.context().close();
    await closeBrowser();
  }
});

test('a finger can carry an asset to the Projects chooser', { skip, timeout: 90_000 }, async () => {
  const page = await openShell(true);
  try {
    const folder = await seed(page);
    await page.goto(`${origin}/#/a`, { waitUntil: 'networkidle' });
    const tile = page.locator(`.cat-tile[data-id="${ASSET_A}"]`);
    await tile.scrollIntoViewIfNeeded();
    const start = await centre(page, `.cat-tile[data-id="${ASSET_A}"] .cat-tile-open`);
    const tab = await page.evaluate(async () => {
      const { visibleViewTab } = await import('/src/components/view-toggle.ts' as string);
      const rect = visibleViewTab('projects').getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    });
    const input = await page.context().newCDPSession(page);
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    await page.locator('.cat-tile.is-touch-held').waitFor({ timeout: 4000 });
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [tab] });
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.getByRole('button', { name: 'Launch', exact: true }).click();
    await page.locator('.undo-toast').waitFor();
    assert.deepEqual(await folderRefs(page, folder), [ASSET_A]);
  } finally {
    await page.context().close();
    await closeBrowser();
  }
});
