// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { chromium } from 'playwright';
import { shellSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;
const options = { skip: origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell', timeout: 120_000 };

test('Profile creates and reopens editable systems beside a locked deployment brand', options, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
    });
    await page.route('**/catalog/assets/index.json?paged=1', async route => {
      const response = await route.fetch();
      if (response.status() === 304) { await route.fulfill({ response }); return; }
      const index = await response.json();
      for (const asset of index.assets) if (asset.type === 'tokens') asset.brandLock = true;
      await route.fulfill({ response, json: index });
    });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const read = () => page.evaluate(async () => {
      const path = '/src/bridge/index.ts';
      const host = await (await import(path)).createBridge();
      return { record: await host.designSystems.active(), doc: await host.tokens.raw(), locked: await host.tokens.isLocked() };
    });
    const profile = async () => {
      await page.goto(`${origin}/#/profile?focus=design-systems-section`, { waitUntil: 'networkidle' }); await shellSettled(page);
      await page.locator('[data-ds-act="new"]').waitFor();
    };
    await profile();
    assert.equal(await page.locator('[data-nav="hotfolder-section"]').count(), 0);
    assert.equal(await page.locator('#hotfolder-section').count(), 0);
    const shipped = await read();
    assert.equal(shipped.record.id, 'shipped');
    assert.equal(shipped.locked, true);
    await page.locator('[data-ds-row="shipped"] .ds-row-lock').waitFor();

    await page.getByRole('button', { name: 'Make a new one', exact: true }).click();
    await page.waitForURL('**/#/start?rename=1');
    const name = page.getByRole('textbox', { name: 'Design system name', exact: true });
    await name.waitFor();
    // A slow load keeps the loading card over Start until the view has mounted, and
    // the name field takes focus as the card closes.
    await page.locator('dialog.view-loading').waitFor({ state: 'detached' });
    assert.equal(await name.evaluate(el => el === document.activeElement), true);
    const created = await read();
    assert.notEqual(created.record.id, 'shipped');
    assert.equal(created.record.source.kind, 'local');
    assert.equal(created.locked, false);
    await name.fill('My local system');
    await name.blur();
    await page.getByText('Design system name saved.', { exact: true }).waitFor();
    await page.locator('[data-ds-room="color"]').click();
    // With nothing of the system's own yet, the starter neutrals show open (plan 346
    // change 18); a group someone folded is opened again before editing one.
    const starter = page.locator('details[data-be-group="Starter colours"]');
    if (!(await starter.evaluate(d => (d as HTMLDetailsElement).open))) await starter.locator('.be-pal-group-label').click();
    await page.locator('[data-be-tile="0"]').click();
    await page.locator('[data-be-editor-name]').fill('My edited colour');
    await page.locator('[data-be-editor-name]').press('Enter');
    // The tick shows only in Select mode (plan 346 change 8), so wait for the renamed
    // one to exist rather than to be visible.
    await page.getByRole('checkbox', { name: 'Select My edited colour', exact: true, includeHidden: true }).waitFor({ state: 'attached' });
    // The Tokens room mirrors the same status, so read the Colours room's own.
    await page.locator('.be-palette [data-be-save-state]').filter({ hasText: /^Saved$/ }).waitFor();
    const edited = await read();
    assert.notDeepEqual(edited.doc, created.doc);

    await profile();
    await page.locator('[data-ds-row="shipped"] [data-ds-act="studio"]').click();
    await page.waitForURL('**/#/start');
    await page.locator('[data-ds-fork]').waitFor();
    assert.equal(await name.count(), 0, 'the inherited system has no editor');
    assert.deepEqual((await read()).doc, shipped.doc);
    await profile();
    await page.locator(`[data-ds-row="${created.record.id}"] [data-ds-act="studio"]`).click();
    await name.waitFor();
    assert.equal(await name.inputValue(), 'My local system');
    assert.deepEqual((await read()).doc, edited.doc);
    await page.reload({ waitUntil: 'networkidle' }); await shellSettled(page);
    await name.waitFor();
    assert.equal((await read()).locked, false);
    assert.deepEqual((await read()).doc, edited.doc, 'local edits survive a reload on the locked deployment');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('cold catalog and welcome progress while the local profile read is pending', options, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      const pending: Array<() => void> = [];
      let released = false;
      const get = IDBObjectStore.prototype.get;
      IDBObjectStore.prototype.get = function (key) {
        const request = get.call(this, key);
        if (this.name !== 'profile' || key !== 'me') return request;
        const add = request.addEventListener.bind(request);
        request.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: AddEventListenerOptions) => {
          add(type, event => {
            const fire = () => typeof listener === 'function' ? listener.call(request, event) : listener.handleEvent(event);
            if (type === 'success' && !released) pending.push(fire);
            else fire();
          }, options);
        }) as typeof request.addEventListener;
        return request;
      };
      Object.assign(window, {
        profileReadWaiting: () => pending.length > 0,
        releaseProfileRead: () => { released = true; for (const fire of pending.splice(0)) fire(); },
      });
    });
    const assets = page.waitForRequest('**/catalog/assets/index.json?paged=1');
    await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => (window as unknown as { profileReadWaiting(): boolean }).profileReadWaiting());
    await assets;
    // The decision does not wait for the profile read: the greeting opens, held out of
    // the page until the gallery mounts, so the loading view is never pushed down and
    // the card never shows there half laid out.
    await page.waitForFunction(() => {
      const url = performance.getEntriesByType('resource').map(entry => entry.name).find(name => name.includes('/src/components/welcome-hero.ts'));
      return url ? import(url).then((m: { welcomeHeroOpen(): boolean }) => m.welcomeHeroOpen()) : false;
    });
    assert.equal(await page.locator('.welcome-hero').count(), 0, 'not in the loading view');
    await page.evaluate(() => (window as unknown as { releaseProfileRead(): void }).releaseProfileRead());
    await page.locator('.gallery > .welcome-hero:first-child').waitFor({ state: 'attached' });
    assert.equal(await page.locator('.welcome-hero').count(), 1, 'placed by the gallery mount, in its first paint');
  } finally { await browser.close(); }
});

test('cold brand discovery shares a slow asset sync without a second index request', options, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    let reads = 0;
    await page.route('**/catalog/assets/index.json?paged=1', async route => {
      reads++;
      await new Promise<void>(resolve => setTimeout(resolve, 750));
      await route.continue();
    });
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' }); await shellSettled(page);
    assert.equal(reads, 1);
  } finally { await browser.close(); }
});

test('local looks compare without writes, apply through recovery, and retain search tags', options, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const context = await browser.newContext({ viewport: { width: 1024, height: 1000 }, hasTouch: true, reducedMotion: 'reduce' });
    await context.addInitScript(() => { for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1'); });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/#/start`, { waitUntil: 'networkidle' }); await shellSettled(page);
    const read = () => page.evaluate(async () => { const p = '/src/bridge/index.ts'; return (await (await import(p)).createBridge()).tokens.raw(); });
    const before = await read();
    // The way into Find a look: a plain button on a blank or owned Board, the bar's
    // Make it yours menu on a system that came with the app.
    const door = page.locator('[data-ds-door="looks"]:visible').first();
    if (await door.count()) await door.click();
    else { await page.locator('[data-start-make]').click(); await page.getByRole('menuitem', { name: 'Find a look', exact: true }).click(); }
    let dialog = page.getByRole('dialog', { name: 'Find a look', exact: true });
    // A click previews; nothing is written until Use.
    await dialog.locator('[data-look-preview="example:playroom"]').click();
    await dialog.locator('.ds-looks-preview-name', { hasText: 'Playroom' }).waitFor();
    assert.deepEqual(await read(), before);
    assert.equal(await dialog.locator('[data-look-select]').count(), 0, 'the checkboxes wait for Compare');
    await dialog.locator('[data-looks-compare-toggle]').click();
    await dialog.locator('[data-look-select="example:sunroom"]').check();
    await dialog.locator('[data-look-select="example:orchard"]').check();
    assert.equal(await dialog.locator('[data-look-detail]').count(), 2);
    await dialog.locator('[data-look-select="example:playroom"]').click();
    assert.equal(await dialog.locator('[data-look-select="example:playroom"]').isChecked(), false);
    assert.deepEqual(await read(), before);
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.screenshot({ path: '/tmp/lolly-brand-looks-tablet.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { document.documentElement.dataset.a11yText = 'large'; });
    assert.equal(await dialog.evaluate(el => el.scrollWidth > el.clientWidth + 1), false);
    await dialog.locator('[data-look-detail="example:sunroom"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: '/tmp/lolly-brand-looks-phone.png', fullPage: true });
    await dialog.locator('[data-look-detail="example:sunroom"] [data-look-use]').click();
    await dialog.waitFor({ state: 'detached' });
    assert.notDeepEqual(await read(), before);
    await page.getByRole('button', { name: 'Find a look', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Find a look', exact: true });
    await dialog.locator('[data-looks-compare-toggle]').click();
    const saved = dialog.locator('[data-look-select]:not([data-look-select^="example:"])').last();
    await saved.check();
    const detail = dialog.locator('[data-look-detail]:not([data-look-detail^="example:"])');
    await detail.locator('summary').click();
    await detail.locator('[data-look-tags]').fill('School, Summer');
    await detail.getByRole('button', { name: 'Save tags', exact: true }).click();
    await dialog.getByText('Tags saved.', { exact: true }).waitFor();
    const savedId = await saved.getAttribute('data-look-select');
    const hostileLabel = '<img src=x onerror="throw new Error(\'unsafe brand label\')">';
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await page.evaluate(async ({ id, label }) => {
      const path = '/src/bridge/index.ts';
      const host = await (await import(path)).createBridge();
      const record = await host.designSystems.get(id);
      await host.designSystems.put({ ...record, label });
    }, { id: savedId, label: hostileLabel });
    await page.reload({ waitUntil: 'networkidle' }); await shellSettled(page);
    await page.getByRole('button', { name: 'Find a look', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Find a look', exact: true });
    await dialog.locator('[data-looks-search]').fill('school');
    await dialog.locator('[data-looks-compare-toggle]').click();
    assert.equal(await dialog.locator('[data-look-select]').count(), 1);
    await dialog.locator('[data-look-select]').check();
    assert.equal(await dialog.locator('h4').textContent(), hostileLabel);
    assert.equal(await dialog.locator('img[src="x"]').count(), 0);
    await dialog.locator('summary').click();
    const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Download design context', exact: true }).click()]);
    const report = JSON.parse(await readFile((await download.path())!, 'utf8'));
    assert.equal(report.format, 'lolly-design-context');
    assert.equal(report.name, hostileLabel);
    assert.ok(report.tokens && report.colors.length);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the real extension collector measures bounded styles without carrying page text', options, async () => {
  const source = await readFile(new URL('../shells/chrome-extension/background.js', import.meta.url), 'utf8');
  const capsSource = source.match(/const SITE_CAPS = (\{[\s\S]*?\n\});/)?.[1];
  assert.ok(capsSource);
  const caps = vm.runInNewContext(`(${capsSource})`);
  const collector = source.slice(source.indexOf('async function collectSite(caps, expectedOrigin)'));
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    await page.route(`${origin}/brand-capture-fixture`, route => route.fulfill({ contentType: 'text/html', body: '<style>p { font-size:24px; padding-left:16px; border-radius:12px }</style>' + '<p>Private words</p>'.repeat(250) }));
    await page.goto(`${origin}/brand-capture-fixture`);
    const result = await page.evaluate(async ({ collector, caps }) => {
      const collect = new Function(`return (${collector})`)();
      return (await collect(caps, location.origin)).styles;
    }, { collector, caps });
    assert.equal(result.mode, 'computed');
    assert.equal(result.sampled, 200);
    assert.equal(result.truncated, true);
    assert.ok(result.values.some((v: { property: string; value: string }) => v.property === 'font-size' && v.value === '24px'));
    assert.ok(!JSON.stringify(result).includes('Private words'));
  } finally { await browser.close(); }
});

test('export offers an individual brand fix and ordinary Undo restores the original colour', options, async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' });
    await page.addInitScript(() => { for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1'); });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const boxes = [{ id: 'brand-test', kind: 'text', name: 'Greeting', text: 'Hello', x: 30, y: 30, w: 200, h: 100, fg: '#ed1234', font: 'sans' }];
    await page.goto(`${origin}/#/tool/design?boxes=${encodeURIComponent(JSON.stringify(boxes))}`, { waitUntil: 'networkidle' }); await shellSettled(page);
    const text = page.locator('.lolly-box[data-box-id="brand-test"] .lolly-box-text').first();
    const color = () => text.evaluate(el => getComputedStyle(el).color);
    const before = await color();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await page.locator('[data-action="preflight-open"]').click();
    const dialog = page.locator('.preflight-modal');
    const fix = dialog.locator('[data-preflight-fix]').first();
    await fix.waitFor();
    assert.equal(await fix.evaluate(el => el.getBoundingClientRect().height >= 44), true);
    await fix.click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.lolly-box[data-box-id="brand-test"] .lolly-box-text')!).color !== 'rgb(237, 18, 52)');
    assert.notEqual(await color(), before);
    await dialog.locator('[data-preflight-close]').click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.lolly-box[data-box-id="brand-test"] .lolly-box-text')!).color === 'rgb(237, 18, 52)');
    assert.equal(await color(), before);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
