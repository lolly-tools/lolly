// SPDX-License-Identifier: MPL-2.0
/** LOLLY_GALLERY_TEST_URL=http://localhost:5173 node --test tests/gallery-preview.browser.test.ts */
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { shellSettled } from './helpers/shell-settled.ts';
import { pollPage } from './helpers/page-poll.ts';

const origin = process.env.LOLLY_GALLERY_TEST_URL;
test('the greeting\'s Bring a file opens the native import picker before loading import handlers', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 60_000,
}, async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ serviceWorkers: 'block' });
  try {
    await page.goto(`${origin}/#/`, { waitUntil: 'domcontentloaded' });
    await page.locator('.welcome-hero').waitFor();
    const chooserReady = page.waitForEvent('filechooser');
    await page.locator('.welcome-hero [data-choice="import"]').click();
    const chooser = await chooserReady;
    assert.equal(chooser.isMultiple(), true);
    assert.match(await chooser.element().getAttribute('accept') ?? '', /\.lolly/);
    await chooser.setFiles([]);
    assert.equal(await page.locator('.welcome-hero').count(), 0);
  } finally { await browser.close(); }
});

test('the classic welcome dialog (#/?welcome=classic) defers tool previews until the gallery is entered', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 120_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
  const renders: string[] = [];
  let releaseTools!: () => void;
  const toolsReady = new Promise<void>(resolve => { releaseTools = resolve; });
  page.on('request', request => {
    if (/\/tools\/[^/]+\/(hooks\.js|template\.html)$/.test(request.url())) renders.push(request.url());
  });
  try {
    await page.route('**/catalog/tools/index.json', async route => { await toolsReady; await route.continue(); });
    await page.route('**/src/lib/offline-manager.ts', async route => { await toolsReady; await route.continue(); });
    await page.goto(`${origin}/#/?welcome=classic`, { waitUntil: 'domcontentloaded' });
    await page.locator('.welcome-dialog').waitFor();
    // ?welcome forces the welcome open on every gallery mount (for screenshots), so the
    // re-mount after the held tool index would reopen it: leave the address as a visit's.
    await page.evaluate(() => history.replaceState(history.state, '', '#/'));
    await page.waitForTimeout(3000);
    assert.equal(renders.length, 0, 'covered cards must not start tool renderers');
    await page.locator('.welcome-dialog [data-choice="explore"]').click();
    releaseTools();
    await page.locator('.gtile[data-tool-id="design"] .gcar-slide.is-loaded').first().waitFor({ timeout: 90_000 });
    assert.ok(renders.some(url => url.includes('/tools/design/')), 'the queue resumes after dismissal');
  } finally { releaseTools(); await browser.close(); }
});

test('the greeting in place lets the gallery\'s previews load under it', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 120_000,
}, async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, serviceWorkers: 'block' });
  try {
    await page.goto(`${origin}/#/`, { waitUntil: 'domcontentloaded' });
    await page.locator('.welcome-hero').waitFor();
    await page.locator('.gtile[data-tool-id="design"] .gcar-slide.is-loaded').first().waitFor({ timeout: 90_000 });
    assert.equal(await page.locator('.welcome-hero').count(), 1, 'the greeting is still up: nothing waited for it');
  } finally { await browser.close(); }
});

test('the welcome leaves a complete gallery behind it and holds housekeeping only while the mark draws', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 180_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: 'block' });
  const probeId = 'welcome-gate-probe', staleId = 'welcome-gate/stale-probe';
  const staleMeta = (id: string) => import('/src/bridge/db.ts' as string)
    .then(async (m: { openDB(): Promise<{ get(store: string, key: string): Promise<unknown> }> }) => !!await (await m.openDB()).get('asset-meta', id));
  try {
    // Visit 1 creates the app's database. Seed an installed tool and a catalog record
    // the next prune must remove, then forget everything localStorage knows, so the
    // next visit is a cold first run whose welcome has not been settled.
    const seed = await context.newPage();
    await seed.goto(`${origin}/#/`, { waitUntil: 'domcontentloaded' });
    await seed.locator('.welcome-hero').waitFor();
    await seed.waitForFunction(() => !!window.localStorage.getItem('sbt-tool-index'), undefined, { timeout: 60_000 });
    await seed.evaluate(async ({ probeId, staleId }) => {
      const enc = (text: string) => new TextEncoder().encode(text);
      const manifest = {
        id: probeId, name: 'Welcome Gate Probe', description: 'Installed from a .lolly file', version: '1.0.0',
        category: 'everyone', status: 'community', inputs: [], render: { width: 400, height: 400, formats: ['svg'] },
      };
      const installed = await import('/src/lib/installed-tools.ts' as string);
      await installed.installTool({ manifest, trust: 'custom', files: { 'tool.json': enc(JSON.stringify(manifest)), 'template.html': enc('<svg viewBox="0 0 10 10"></svg>') } });
      const { openDB } = await import('/src/bridge/db.ts' as string);
      await (await openDB()).put('asset-meta', { id: staleId, version: '1', tier: 'on-demand', formats: [] });
    }, { probeId, staleId });
    assert.equal(await seed.evaluate(staleMeta, staleId), true);
    // Clear storage from a same-origin page that runs no app code.
    await seed.goto(`${origin}/catalog/tools/index.slim.json`);
    await seed.evaluate(() => window.localStorage.clear());
    await seed.close();

    // Visit 2: the cold first run under test.
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    const housekeeping: Array<{ url: string; at: number }> = [];
    const prefetchOnly = /\/catalog\/assets\/lolly\/(?:logo\/(?:reverse|mono|mono-reverse)|demo\/(?:lolly-spin|app-screenshot))\.svg$/;
    page.on('request', request => {
      const url = request.url();
      if (prefetchOnly.test(url) || url.endsWith('/src/lib/offline-manager.ts')) housekeeping.push({ url, at: Date.now() });
    });
    await page.goto(`${origin}/#/`, { waitUntil: 'domcontentloaded' });
    const greeting = page.locator('.welcome-hero');
    await greeting.waitFor();

    // Under the greeting: the full tool index with the installed tool merged in,
    // painted into the gallery.
    await page.waitForFunction((id) => {
      const tools = window.__toolIndex?.tools ?? [];
      return tools.length > 1 && tools.some(tool => tool.id === id);
    }, probeId, { timeout: 60_000 });
    await page.locator(`.gtile[data-tool-id="${probeId}"]`).waitFor({ state: 'attached', timeout: 60_000 });
    const painted = await page.evaluate(() => ({
      tiles: document.querySelectorAll('.gtile[data-tool-id]').length,
      listed: (window.__toolIndex?.tools ?? []).filter(tool => tool.listed !== false).length,
      slimOnly: !window.__toolIndex,
    }));
    assert.equal(painted.slimOnly, false);
    assert.ok(painted.tiles > 20, `the gallery lists the catalog behind the welcome (${painted.tiles} tiles of ${painted.listed})`);

    // A greeting in place can stay up for the whole visit, so maintenance waits only
    // for the mark's drawing (at most four seconds), then runs with the greeting still up.
    assert.equal(await greeting.count(), 1, 'the greeting is up');
    await pollPage(page, async (id) => {
      const { openDB } = await import('/src/bridge/db.ts' as string);
      return !await (await openDB()).get('asset-meta', id);
    }, staleId, { timeout: 60_000, interval: 250, message: 'the stale-asset prune' });
    // The request log, not Resource Timing: a dev shell's module requests fill that buffer.
    // The first visit may already have fetched the core files (nothing held maintenance
    // there for long either), so any housekeeping request shows maintenance has run.
    for (const deadline = Date.now() + 90_000; housekeeping.length === 0;) {
      assert.ok(Date.now() < deadline, 'housekeeping never started while the greeting was up');
      await page.waitForTimeout(250);
    }
    assert.equal(await greeting.count(), 1, 'housekeeping ran without the greeting being closed');
    assert.equal(await page.locator(`.gtile[data-tool-id="${probeId}"]`).count(), 1, 'the installed tool is still listed');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('gallery renders branded templates, preserves their framing, and invalidates palette caches', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 120_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true, channel: process.env.LOLLY_BROWSER_CHANNEL });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'reduce' });
  const errors: string[] = [], artworkRequests: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (/\/catalog\/previews\/.*\.(svg|webp|png)|\/tools\/[^/]+\/card\.(html|svg|png|webm)/.test(r.url())) artworkRequests.push(r.url());
  });
  await page.addInitScript(() => {
    for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack', 'lolly-capture-neutral']) localStorage.setItem(key, '1');
  });
  try {
    await page.goto(`${origin}/#/`, { waitUntil: 'networkidle' }); await shellSettled(page);
    const design = page.locator('.gtile[data-tool-id="design"]');
    await design.locator('.gcar-slide.is-loaded').first().waitFor({ timeout: 60_000 });
    const cover = design.locator('.gcar-img').first();
    assert.ok((await cover.getAttribute('src'))?.startsWith('data:image/'));
    const previewText = await cover.evaluate(i => {
      const svg = new DOMParser().parseFromString(atob((i as HTMLImageElement).src.split(',')[1]!), 'image/svg+xml');
      return { outlines: svg.querySelectorAll('path').length, editableText: svg.querySelectorAll('text').length };
    });
    assert.ok(previewText.outlines > 0, 'the SVG image carries the brand font outlines');
    assert.equal(previewText.editableText, 0, 'an image cannot inherit fonts installed in the app');
    assert.equal(await design.locator('.gcar-open').first().getAttribute('href'), '#/tool/design?template=brand-starter');
    assert.deepEqual(await cover.evaluate(i => [(i as HTMLImageElement).naturalWidth, (i as HTMLImageElement).naturalHeight]), [1920, 1080]);
    await page.locator('.ftile[data-tool="design"] .ftile-img.is-active').first().waitFor({ timeout: 60_000 });
    assert.deepEqual(artworkRequests, [], 'gallery never fetches artwork generated for another palette');
    // Run the real renderer twice with an edited primary token and the SAME brand ID,
    // then revisit it. This catches a cache keyed only by input values or brand ID.
    const facts = await page.evaluate(async () => {
      const bridgePath = '/src/bridge/index.ts', previewPath = '/src/lib/gallery-preview.ts';
      const { createBridge } = await import(bridgePath);
      const { renderGalleryLook } = await import(previewPath);
      const host = await createBridge();
      const original = await host.tokens.get();
      const hostTokensColors = host.tokens.colors.bind(host.tokens);
      let primary = '#b83a74';
      const resolve = (ref: string) => ref.replace(/[{}]/g, '') === 'color.semantic.primary' ? primary : original.resolve(ref);
      const records = new Map();
      let writes = 0;
      host.tokens = {
        ...host.tokens,
        active: async () => ({ id: 'preview-palette-test' }),
        get: async () => ({ ...original, query: () => original.query().map((e: { path: string }) => e.path === 'color.semantic.primary' ? { ...e, value: primary } : e), resolve }),
        resolve: async (ref: string) => resolve(ref),
        colors: async () => (await hostTokensColors()).map((color: { ref?: string }) => color.ref === '{color.semantic.primary}' ? { ...color, value: primary, faces: undefined } : color),
      };
      host.previews = {
        get: async (key: string) => records.get(key) ?? null,
        put: async (key: string, record: unknown) => { records.set(key, record); writes++; },
      };
      const tool = { id: 'design', version: 'browser-test', formats: ['svg'] };
      const look = { templateId: 'carousel', values: {} };
      const first = await renderGalleryLook(host, tool, 0, look);
      primary = '#1b7c91';
      const second = await renderGalleryLook(host, tool, 0, look);
      const cached = await renderGalleryLook(host, tool, 0, look);
      const pixel = async (src: string) => {
        const img = new Image(); img.src = src; await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d')!; ctx.drawImage(img, 0, 0);
        return Array.from(ctx.getImageData(20, 20, 1, 1).data);
      };
      return { changed: first !== second, reused: cached === second, writes, first: await pixel(first), second: await pixel(second) };
    });
    assert.deepEqual(facts, { changed: true, reused: true, writes: 2, first: [184, 58, 116, 255], second: [27, 124, 145, 255] });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('every tool near the screen gets a cover before an extra template is drawn; a tool below the fold gets one when the page comes near', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 120_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 850 }, reducedMotion: 'no-preference' });
  const ids = ['design', 'gradient', 'qr-code'];
  try {
    await page.route('**/catalog/tools/index*.json', async route => {
      const response = await route.fetch();
      const data = await response.json();
      if (Array.isArray(data.tools)) data.tools = data.tools.filter((tool: { id: string }) => ids.includes(tool.id));
      await route.fulfill({ response, json: data });
    });
    await page.addInitScript(() => {
      localStorage.setItem('lolly-featured-view', 'coverflow');
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
      window.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = '.tool-masonry { display:block!important } .tool-masonry .gtile { min-height:1100px!important; content-visibility:auto!important }';
        document.head.append(style);
      });
      document.addEventListener('load', event => {
        const img = event.target;
        if (!(img instanceof HTMLImageElement) || !img.matches('.gcar-img, .ftile-img')) return;
        const index = img.matches('.ftile-img')
          ? [...img.parentElement!.querySelectorAll('.ftile-img')].indexOf(img)
          : Number(img.closest<HTMLElement>('[data-ex-index]')?.dataset.exIndex ?? 0);
        const win = window as Window & { firstExtra?: { covers: string[]; near: string[]; belowFold: boolean; source: string } };
        // A finished picture (a baked file) is read at once, ahead of any draw (plan 371);
        // the order under test is covers against the first extra that had to be drawn.
        if (index === 0 || win.firstExtra || img.currentSrc.includes('/catalog/previews/covers/')) return;
        const tiles = [...document.querySelectorAll<HTMLElement>('.gtile[data-tool-id]:not(.is-filtered)')];
        win.firstExtra = {
          source: img.matches('.ftile-img') ? 'featured' : 'grid',
          covers: tiles.filter(tile => {
            const cover = tile.querySelector<HTMLImageElement>('.gcar-img');
            return cover?.complete && cover.naturalWidth > 0;
          }).map(tile => tile.dataset.toolId!),
          near: tiles.filter(tile => tile.getBoundingClientRect().top <= innerHeight + 250).map(tile => tile.dataset.toolId!),
          belowFold: tiles.some(tile => tile.getBoundingClientRect().top > innerHeight + 250),
        };
      }, true);
    });
    await page.goto(`${origin}/#/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as Window & { firstExtra?: unknown }).firstExtra, undefined, { timeout: 90_000 });
    const facts = await page.evaluate(() => (window as Window & { firstExtra?: { covers: string[]; near: string[]; belowFold: boolean; source: string } }).firstExtra);
    assert.ok(facts);
    // Either consumer of the shared queue may draw the first extra: a browser with no hover
    // (headless Chromium) counts a grid card on the screen as wanted, so its extras come first.
    assert.ok(['featured', 'grid'].includes(facts.source), `the first extra came from the shared strip/grid queue (${facts.source})`);
    assert.equal(facts.belowFold, true, 'the fixture must include tools outside the lazy-loading margin');
    for (const id of facts.near) assert.ok(facts.covers.includes(id), `${id}, near the screen, has its cover before any extra template is drawn`);
    // A cover far below the fold is drawn when the page comes near it (plan 371), not on arrival.
    const far = ids.filter(id => !facts.near.includes(id));
    assert.ok(far.length > 0, 'the fixture keeps a tool beyond the margin');
    for (const id of far) {
      await page.locator(`.gtile[data-tool-id="${id}"]`).scrollIntoViewIfNeeded();
      await page.locator(`.gtile[data-tool-id="${id}"] .gcar-slide.is-loaded`).first().waitFor({ timeout: 60_000 });
    }
  } finally { await browser.close(); }
});

test('transparent covers switch ink and open targets with the live gallery theme', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 120_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' });
  try {
    await page.route('**/catalog/tools/index*.json', async route => {
      const response = await route.fetch();
      const data = await response.json();
      if (Array.isArray(data.tools)) data.tools = data.tools.filter((tool: { id: string }) => ['wordmark', 'snippet'].includes(tool.id));
      data.defaultHiddenTools = [];
      await route.fulfill({ response, json: data });
    });
    await page.addInitScript(() => {
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack', 'lolly-capture-neutral']) localStorage.setItem(key, '1');
    });
    await page.goto(`${origin}/?theme=light#/`, { waitUntil: 'domcontentloaded' });
    // A launcher can keep hidden tiles detached until the user reveals them.
    await page.locator('.gtile[data-tool-id="snippet"] .gcar').waitFor();
    const reveal = page.getByRole('button', { name: /^Show hidden tools/ });
    if (await reveal.isVisible()) await reveal.click();
    const sources = new Map<string, string>();
    for (const theme of ['light', 'dark', 'brand', 'light']) {
      await page.evaluate(async theme => {
        const themePath = '/src/theme.ts';
        const { applyTheme } = await import(themePath);
        applyTheme(theme, false);
      }, theme);
      const expected = `#/tool/wordmark?template=brand-starter${theme === 'light' ? '' : '-dark'}`;
      await page.waitForFunction(href => document.querySelector('.gtile[data-tool-id="wordmark"] .gcar-open')?.getAttribute('href') === href, expected);
      const tile = page.locator('.gtile[data-tool-id="wordmark"]');
      const img = tile.locator('.gcar-img').first();
      await tile.locator('.gcar-slide.is-loaded').first().waitFor();
      assert.equal(await img.evaluate(i => i.style.backgroundColor), '', 'transparency is not replaced by a backing panel');
      const src = await img.getAttribute('src');
      assert.ok(src);
      if (sources.has(theme)) assert.equal(src, sources.get(theme));
      sources.set(theme, src);
    }
    assert.notEqual(sources.get('light'), sources.get('dark'));
    assert.equal(sources.get('dark'), sources.get('brand'));
  } finally { await browser.close(); }
});

test('the Tools gallery draws a missing cover and restores the saved picture after reload', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 120_000,
}, async () => {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1360, height: 900 } });
  try {
    await page.route('**/catalog/previews/covers.json', route => route.fulfill({ status: 404, body: '' }));
    await page.route('**/catalog/tools/index*.json', async route => {
      const response = await route.fetch();
      const data = await response.json();
      data.tools = data.tools.filter((tool: { id: string }) => tool.id === 'design');
      await route.fulfill({ response, json: data });
    });
    await page.addInitScript(() => {
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
    });
    const picture = async () => {
      const img = page.locator('.gtile[data-tool-id="design"] .gcar-slide--ex.is-loaded .gcar-img').first();
      await img.waitFor({ timeout: 50_000 });
      return img.evaluate(async el => {
        const path = '/src/lib/preview-cache.ts';
        const { previewCacheCounts } = await import(path);
        return { ...previewCacheCounts(), width: (el as HTMLImageElement).naturalWidth };
      });
    };
    await page.goto(`${origin}/#/tools`, { waitUntil: 'domcontentloaded' });
    const cold = await picture();
    assert.ok(cold.writes > 0 && cold.width > 0);
    await page.reload({ waitUntil: 'domcontentloaded' });
    const warm = await picture();
    assert.ok(warm.hits > 0 && warm.width === cold.width);
    assert.equal(warm.writes, 0);
  } finally { await browser.close(); }
});
