// SPDX-License-Identifier: MPL-2.0
/**
 * Street Map in a real page: a bundled city draws with no download, any other city is
 * downloaded once and then drawn from the device, and typing picks a place. The map
 * service is played by tests/helpers/mvt.ts, so nothing here reaches the network.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { BrowserContext, Page } from 'playwright-core';

import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { encodeTile } from './helpers/mvt.ts';
import type { CanvasCommitEl } from '../shells/web/src/lib/canvas-commit.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'set LOLLY_EXPORT_TEST_URL';
const production = process.env.LOLLY_PRODUCTION_TEST_URL;

// A render succeeds before the delayed draft and checkpoint writes. Wait for
// the edited document itself so a missing offline writer cannot pass unnoticed.
async function storedMap(page: Page, target: { style: string; checkpointView?: string }) {
  const saved = () => page.evaluate(expected => new Promise<boolean>((resolve, reject) => {
    const slot = history.state?.lollyHistory?.slot;
    if (!slot) return resolve(false);
    const open = indexedDB.open('lolly');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['state', 'revision-documents']);
      const record = tx.objectStore('state').get(slot);
      const revision = tx.objectStore('revision-documents').get(slot);
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        const data = record.result?.data;
        const ready = !expected.checkpointView || (revision.result?.head && data?.view === expected.checkpointView);
        resolve(data?.mapStyle === expected.style && !!ready);
      };
      db.close();
    };
  }), target);
  // Poll the resolved database result. A promise itself is always truthy.
  for (let attempt = 0; attempt < 75; attempt++) {
    if (await saved()) return;
    await page.waitForTimeout(200);
  }
  assert.fail(`No offline ${target.style} map stored for the current document`);
}

test('a fresh Lolly Demo pin opens the editable coast after an offline reload', {
  skip: production ? false : 'set LOLLY_PRODUCTION_TEST_URL to the built Lolly Demo shell',
  timeout: 120_000,
}, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({ viewport: { width: 1360, height: 925 }, locale: 'en-AU' });
  try {
    const requests: string[] = [];
    context.on('request', r => { if (new URL(r.url()).hostname === 'tiles.openfreemap.org') requests.push(r.url()); });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const gallery = `${production}/#/?sort=az`;
    await page.goto(gallery);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller && !!window.__toolIndex);
    const card = page.locator('.gtile[data-tool-id="street-map"]');
    // The signed index can replace the first, provisional gallery. Wait
    // for its lazy cover before opening the context menu.
    await card.scrollIntoViewIfNeeded();
    await card.locator('.gcar.has-art img[src]:not([src=""])').first().waitFor({ state: 'attached' });
    await card.click({ button: 'right' });
    await page.getByText('Available offline', { exact: true }).last().click();
    await page.getByText('Street Map is available offline', { exact: true }).first().waitFor({ state: 'attached' });
    // Disconnect immediately, then unload the online gallery. Its pending
    // previews can fail during navigation. Count every missing script from
    // the cold offline visit and the later reload of the edited document.
    await context.setOffline(true);
    await page.goto('about:blank');
    const missingCode: string[] = [];
    // The worker can finish a fetch for the old gallery even after unload.
    // Observe the new page's requests, including offline responses from the
    // worker. A missing cached module reaches the page as HTTP 503.
    page.on('requestfailed', request => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/_app/') && path.endsWith('.js')) missingCode.push(path);
    });
    page.on('response', response => {
      const path = new URL(response.url()).pathname;
      if (response.status() >= 400 && path.startsWith('/_app/') && path.endsWith('.js')) missingCode.push(path);
    });
    await page.goto(gallery, { waitUntil: 'load' });
    await card.locator('a[href*="city-poster"]').first().click();
    await credit(page, /OpenFreeMap © OpenMapTiles © OpenStreetMap contributors/);
    assert.equal(await value(page, 'city'), 'Noosa');
    const colours = await paints(page);
    for (const ink of ['#f39dbd', '#da1889', '#ace1ad', '#f9f7ef']) assert.ok(colours.includes(ink), ink);
    assert.equal(await value(page, 'mapStyle'), 'cutout');
    await page.locator('[role="radio"][data-badge-value="land"]').click();
    await page.locator('#tool-canvas .sm-map-g > .sm-land:only-child').waitFor({ state: 'attached' });
    await storedMap(page, { style: 'land' });
    await page.locator('.history-btn[aria-label="Undo"]').click();
    await page.locator('#tool-canvas .sm-map-g > path:nth-of-type(2)').waitFor({ state: 'attached' });
    assert.equal(await value(page, 'mapStyle'), 'cutout');
    await page.locator('[data-kit-action="view-zoom-in"]').first().click();
    await page.waitForFunction(() => {
      const canvas = document.getElementById('tool-canvas') as CanvasCommitEl;
      return String(canvas.__lollyModel!().find(input => input.id === 'view')!.value).startsWith('0.043');
    });
    const zoomed = String(await value(page, 'view'));
    await storedMap(page, { style: 'cutout', checkpointView: zoomed });
    await page.reload({ waitUntil: 'load' });
    await credit(page, /OpenStreetMap contributors/);
    // The preset can paint before the editor applies the saved framing.
    await page.waitForFunction(expected => {
      const canvas = document.getElementById('tool-canvas') as CanvasCommitEl;
      return canvas?.__lollyModel?.().find(input => input.id === 'view')?.value === expected;
    }, zoomed);
    assert.equal(await value(page, 'mapStyle'), 'cutout');
    assert.deepEqual(missingCode, []);
    assert.deepEqual(requests, []);
  } finally { await context.close(); await closeBrowser(); }
});

/** One pattern repeated across the tile, because a default view shows only a part of one. */
const CELLS = Array.from({ length: 64 }, (_, i) => [(i % 8) * 512, Math.floor(i / 8) * 512] as const);
const square = (at: number, size: number) => CELLS.map(([x, y]) => [[x + at, y + at], [x + at + size, y + at], [x + at + size, y + at + size], [x + at, y + at + size]]);
const across = (at: number) => CELLS.slice(0, 8).map(([y]) => [[0, y + at], [4096, y + at]]);
const TILE = Buffer.from(encodeTile({
  transportation: [
    { type: 2, tags: { class: 'primary' }, lines: across(100) },
    { type: 2, tags: { class: 'minor' }, lines: across(200) },
    { type: 2, tags: { class: 'rail' }, lines: across(300) },
  ],
  water: [{ type: 3, tags: { class: 'lake' }, lines: square(20, 60) }],
  building: [{ type: 3, tags: { render_height: 9 }, lines: square(120, 60) }],
  landcover: [{ type: 3, tags: { class: 'grass' }, lines: square(400, 60) }],
}));

/** Stands in for the map service and records what it was asked for. */
async function mapService(context: BrowserContext): Promise<{ asked: string[]; down: boolean }> {
  const service = { asked: [] as string[], down: false };
  await context.route('https://tiles.openfreemap.org/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    service.asked.push(path);
    if (service.down) { await route.abort(); return; }
    const headers = { 'access-control-allow-origin': '*' };
    if (path === '/planet') await route.fulfill({ headers, json: { tiles: ['https://tiles.openfreemap.org/planet/20261220_001001_pt/{z}/{x}/{y}.pbf'] } });
    else await route.fulfill({ headers, contentType: 'application/x-protobuf', body: TILE });
  });
  return service;
}

const value = (page: Page, id: string) => page.evaluate((key) =>
  (document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(input => input.id === key)!.value, id);
const credit = (page: Page, text: RegExp) => page.locator('#tool-canvas .sm-credit').last().filter({ hasText: text }).waitFor();
/** Fill colours and stroke colours of the drawn paths. */
const paints = (page: Page) => page.locator('#tool-canvas .sm-map-g path').evaluateAll(paths => paths.map(p => (p.getAttribute('fill') === 'none' ? p.getAttribute('stroke') : p.getAttribute('fill'))));

test('Street Map draws bundled cities offline, downloads others once and keeps them', { skip, timeout: 180_000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1300, height: 950 } });
  try {
    const service = await mapService(context);
    const page = await context.newPage(); page.setDefaultTimeout(30_000);
    const open = async (query: string): Promise<void> => {
      await page.goto('about:blank');
      await page.goto(`${origin}/#/tool/street-map?${query}`);
    };

    await open('city=paris');
    await credit(page, /^© OpenStreetMap contributors$/);
    assert.deepEqual(service.asked, [], 'a bundled city asks for nothing');

    const look = 'roadColor=%23112233&waterColor=%23445566&buildingColor=%23778899&parkColor=%23aabbcc&railColor=%23ddeeff';
    const poster = new URL('../brands/lolly-demo/tools/street-map/templates/city-poster.json', import.meta.url);
    const { city, view } = JSON.parse(readFileSync(poster, 'utf8')).values;
    service.down = true;
    await open(`${new URLSearchParams({ city, view })}&${look}&showParks=true`);
    await credit(page, /OpenFreeMap © OpenMapTiles © OpenStreetMap contributors/);
    const colours = await paints(page);
    for (const paint of ['#112233', '#445566', '#aabbcc']) assert.ok(colours.includes(paint));
    assert.deepEqual(service.asked, [], 'the poster with custom colours needs no index or tile download');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const motion of ['glide', 'layers']) {
      await page.locator(`[role="radio"][data-badge-value="${motion}"]`).click();
      await page.locator('[data-kit-action="view-play"]').first().waitFor();
      await page.waitForFunction((mode) => document.querySelector(`[data-badge-value="${mode}"][aria-checked="true"]`) &&
        !!(document.querySelector('.sm-clock') as HTMLCanvasElement & {
        __lollyFrameRender?: unknown;
      })?.__lollyFrameRender, motion);
      const poses = await page.evaluate(() => {
        const clock = document.querySelector('.sm-clock') as HTMLCanvasElement & {
          __lollyFrameRender(t: number, seconds?: number): void;
          __lollyFrameDriven: boolean;
        };
        const plate = document.querySelector('.sm-plate')!;
        const pose = () => [plate.getAttribute('transform'), ...Array.from(plate.querySelectorAll('path'), p => p.getAttribute('opacity'))];
        const initial = pose();
        clock.__lollyFrameDriven = true;
        clock.__lollyFrameRender(0.32, 6);
        const middle = pose();
        clock.__lollyFrameRender(0.6, 6);
        clock.__lollyFrameRender(0.32, 6);
        const repeat = pose();
        clock.__lollyFrameRender(0);
        clock.__lollyFrameDriven = false;
        return { initial, middle, repeat, still: pose(), creditMoves: !!plate.querySelector('.sm-credit') };
      });
      assert.ok(poses.initial.every(v => v == null), 'reduced motion leaves the poster at rest');
      assert.notDeepEqual(poses.middle, poses.initial);
      assert.deepEqual(poses.repeat, poses.middle, 'seeking to the same time restores the same inks and camera');
      assert.deepEqual(poses.still, poses.initial);
      assert.equal(poses.creditMoves, false);
      assert.equal(await value(page, 'view'), view);
    }
    assert.deepEqual(service.asked, [], 'motion stays inside the saved coast');
    const map = page.locator('#tool-canvas .sm-map-wrap svg');
    for (const style of ['cutout', 'land', 'full']) {
      await page.locator(`[role="radio"][data-badge-value="${style}"]`).click();
      await page.waitForFunction(mode => {
        const g = document.querySelector('#tool-canvas .sm-map-g');
        if (!g?.querySelector('path')) return false;
        return mode === 'full' ? !g.querySelector('.sm-land') :
          !!g.querySelector('.sm-land') && (g.children.length === 1) === (mode === 'land');
      }, style);
      if (style === 'land') {
        assert.equal(await map.locator('path').count(), 1);
        assert.equal(await map.locator('image, mask, clipPath, rect').count(), 0);
        await credit(page, /OpenStreetMap contributors/);
      }
      if (style === 'full') {
        assert.deepEqual(await paints(page), colours);
        continue;
      }
      const alpha = await map.evaluate(async svg => {
        const image = new Image(900, 900);
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 900;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0, 900, 900);
        return [ctx.getImageData(850, 100, 1, 1).data[3], ctx.getImageData(70, 170, 1, 1).data[3]];
      });
      assert.deepEqual(alpha, [0, 255], 'open sea is transparent and the land is solid');
    }
    assert.deepEqual(service.asked, [], 'style changes reuse the saved coast');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    service.down = false;

    await open(`city=Kyoto&${look}&showBuildings=true&showParks=true&showRail=true`);
    await credit(page, /OpenFreeMap © OpenMapTiles © OpenStreetMap contributors/);
    await page.waitForFunction(() => document.querySelectorAll('#tool-canvas .sm-map-g path').length >= 6);
    assert.deepEqual(new Set(await paints(page)), new Set(['#112233', '#445566', '#778899', '#aabbcc', '#ddeeff']));
    const tiles = (service.asked as string[]).filter(path => path.endsWith('.pbf'));
    assert.ok(tiles.length > 0 && tiles.length <= 9, `one screen of streets took ${tiles.length} map squares`);
    assert.ok(tiles.every(path => path.startsWith('/planet/20261220_001001_pt/14/')));
    assert.equal(new Set(tiles).size, tiles.length, 'and none twice');

    /* A new page has an empty memory, so this comes from the device. */
    service.asked.length = 0; service.down = true;
    await open(`city=Kyoto&${look}`);
    await credit(page, /OpenFreeMap/);
    assert.deepEqual(service.asked, [], 'a saved area is not asked for again');
    assert.deepEqual(new Set(await paints(page)), new Set(['#112233', '#445566']), 'the extra layers are off by default');

    /* Somewhere new with the service down says so and offers another try. */
    await open('city=Oslo');
    const status = page.locator('#tool-canvas .sm-status');
    await status.filter({ hasText: /Oslo could not be downloaded/ }).waitFor();
    service.down = false;
    await status.getByRole('button').click();
    await credit(page, /OpenFreeMap/);
    await page.waitForFunction(() => document.querySelector('#tool-canvas .sm-status')?.textContent === '');
  } finally { await context.close(); await closeBrowser(); }
});

test('Street Map finds a city as it is typed, and saves the framing', { skip, timeout: 180_000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1300, height: 950 } });
  try {
    const service = await mapService(context);
    const page = await context.newPage(); page.setDefaultTimeout(30_000);
    await page.goto(`${origin}/#/tool/street-map?city=berlin`);
    await credit(page, /^© OpenStreetMap contributors$/);
    const city = page.locator('[data-input-id="city"]').first(), options = page.locator('#tool-canvas .sm-suggest button');

    await city.fill('Kyot');
    await options.filter({ hasText: 'Kyoto, Japan' }).waitFor();
    assert.deepEqual(service.asked, [], 'half a name downloads nothing');
    await options.filter({ hasText: 'Kyoto, Japan' }).click();
    await credit(page, /OpenFreeMap/);
    assert.equal(await value(page, 'city'), 'Kyoto');

    await city.fill('Springfield');
    await options.filter({ hasText: 'Springfield, Ohio, United States' }).click();
    await page.waitForFunction(() => (document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(input => input.id === 'city')!.value === 'Springfield, Ohio, US');
    /* A new city is loaded once the typing rests. */
    await page.waitForFunction(() => String((document.getElementById('tool-canvas') as unknown as { __smPlace?: string }).__smPlace).includes('39.92'));

    /* A drag moves the map and is saved; another city starts at its own centre. */
    const box = (await page.locator('#tool-canvas .sm-map-wrap').boundingBox())!;
    await page.mouse.move(box.x + 450, box.y + 450); await page.mouse.down();
    await page.mouse.move(box.x + 300, box.y + 400, { steps: 6 }); await page.mouse.up();
    await page.waitForFunction(() => String((document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(input => input.id === 'view')!.value).startsWith('1,-'));
    const [zoom, x, y] = String(await value(page, 'view')).split(',').map(Number);
    assert.equal(zoom, 1);
    assert.ok(Math.abs(x! / y! - 3) < 0.05, `the map moved with the pointer: ${x}, ${y}`);
    await city.fill('Berlin');
    await page.waitForFunction(() => String((document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(input => input.id === 'view')!.value).startsWith('1,0.00,0.00'));
    await credit(page, /^© OpenStreetMap contributors$/);
  } finally { await context.close(); await closeBrowser(); }
});

test('on a phone the map is explored with full size buttons and a finger, and no keyboard opens', { skip, timeout: 180_000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({
    serviceWorkers: 'block', viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true,
    geolocation: { latitude: 41.890213, longitude: 12.492231 }, permissions: ['geolocation'],
  });
  try {
    await mapService(context);
    const page = await context.newPage(); page.setDefaultTimeout(30_000);
    await page.goto(`${origin}/#/tool/street-map?city=Paris`);
    await credit(page, /^© OpenStreetMap contributors$/);
    await page.locator('dialog.view-loading[open]').waitFor({ state: 'hidden' });
    for (const style of ['full', 'cutout', 'land']) {
      const choice = page.locator(`[role="radio"][data-badge-value="${style}"]`);
      await choice.waitFor();
      assert.ok(await choice.evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.height >= 44 && el.contains(document.elementFromPoint(box.x + box.width / 2, box.bottom - 3));
      }), `${style} is reachable above the sheet handle without scrolling`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const button = (id: string) => page.locator(`[data-kit-action="${id}"]`);
    const view = (start: string) => page.waitForFunction((text) => String((document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(input => input.id === 'view')!.value).startsWith(text), start);
    for (const id of ['view-panel', 'view-zoom-out', 'view-zoom-in', 'view-locate', 'view-reset']) {
      const box = (await button(id).boundingBox())!;
      assert.ok(box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= 390, `${id} is on screen and big enough: ${JSON.stringify(box)}`);
    }
    await button('view-zoom-in').tap(); await view('1.6,-270.00,-270.00');
    await button('view-right').tap(); await view('1.6,-495.00,-270.00');
    await button('view-reset').tap(); await view('1,0.00,0.00');

    const canvas = page.locator('#tool-canvas'), before = (await canvas.boundingBox())!.width;
    await button('view-panel').tap();
    await page.waitForFunction((width) => document.getElementById('tool-canvas')!.getBoundingClientRect().width > width * 1.2, before);

    const map = (await page.locator('.sm-map-wrap').boundingBox())!, x = map.x + map.width / 2, y = map.y + map.height / 2;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(500);
    assert.ok(!(await page.evaluate(() => document.activeElement?.matches('input, textarea'))), 'a tap on the map does not open the City field');
    await page.touchscreen.tap(x, y); await page.touchscreen.tap(x, y);
    await page.waitForFunction(() => String((document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(input => input.id === 'view')!.value).startsWith('2,'));

    await button('view-locate').tap();
    await page.locator('.stage-kit-status').filter({ hasText: 'to within about 100 m' }).waitFor();
    assert.equal(await value(page, 'city'), '41.89, 12.492', 'the place is kept rounded');
  } finally { await context.close(); await closeBrowser(); }
});
