// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import type { ViteDevServer } from 'vite';
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { buildLollyFile } from '../shells/web/src/lib/lolly-pack.ts';

let browser: Browser;
let server: ViteDevServer | undefined;
let origin = process.env.LOLLY_EXPORT_TEST_URL;
const designSystem = JSON.parse(readFileSync(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));

before(async () => {
  if (!origin) {
    const { createServer } = await import('vite');
    server = await createServer({ root: fileURLToPath(new URL('../shells/web', import.meta.url)), server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    await server.listen();
    origin = server.resolvedUrls!.local[0]!;
  }
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));
  browser = await chromium.launch({ headless: true, args: webGpuLaunchArgs('auto'), ...(process.platform === 'darwin' ? { channel: 'chrome' } : {}) });
});
after(async () => { await browser?.close(); await server?.close(); });

async function open(page: Page, route: string): Promise<void> {
  await page.goto(`${origin}/#/${route}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#view h1, #tool-canvas, #tool-content').first().waitFor({ state: 'attached', timeout: 60_000 });
  await page.waitForFunction(() => !document.querySelector('#view[data-route-mounting], dialog.view-loading[open]'));
}

async function reachable(page: Page, selector: string): Promise<boolean> {
  return page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return !!hit && (element.contains(hit) || hit.contains(element));
  });
}

/** The element a tap at the centre of `selector` would reach, for a failure message. */
async function hitAt(page: Page, selector: string): Promise<string> {
  return page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    const name = (el: Element): string => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;
    return hit ? name(hit) : `nothing (centre ${Math.round(rect.x + rect.width / 2)},${Math.round(rect.y + rect.height / 2)} in ${innerWidth}x${innerHeight})`;
  });
}

for (const width of [1440, 390]) {
  for (const appearance of ['light', 'dark', 'brand']) {
    test(`Component specimens retain their production context at ${width}px in ${appearance}`, { timeout: 120_000 }, async () => {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
      try {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(`${origin}/?_appearance=${appearance}#/components`, { waitUntil: 'domcontentloaded' });
        await page.locator('.cl-card').first().waitFor({ state: 'attached', timeout: 60_000 });
        await page.waitForFunction(() => !document.querySelector('#view[data-route-mounting], dialog.view-loading[open]'));
        // Every family starts shut and draws its specimens when it opens: open them all.
        assert.equal(await page.locator('details.cl-family[open]').count(), 0);
        await page.locator('.cl-fold-all').click();
        await page.waitForFunction(() => [...document.querySelectorAll('.cl-stage')].every(stage => stage.childNodes.length > 0));
        const result = await page.evaluate(async () => {
          const moduleUrl = '/src/views/components-data.ts';
          const { COMPONENT_SECTIONS }: typeof import('../shells/web/src/views/components-data.ts') = await import(moduleUrl);
          const stages = [...document.querySelectorAll<HTMLElement>('.cl-stage')];
          const thumb = document.querySelector<HTMLElement>('[data-cl-preview="sessionRow"] .store-sess-thumb')!;
          const swatches = [...document.querySelectorAll<HTMLElement>('[data-cl-preview="swatchTile"] button')];
          const cover = document.querySelector<HTMLElement>('.cl-stage > .ds-issue')!;
          const rooms = document.querySelector<HTMLElement>('.cl-stage .ds-room-nav')!;
          return {
            theme: document.documentElement.dataset.theme,
            expected: COMPONENT_SECTIONS.flatMap(section => section.items).length,
            count: stages.length,
            broken: document.querySelectorAll('.cl-broken').length,
            overflow: stages.filter(el => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2).map(el => el.getAttribute('aria-label')),
            pageOverflow: document.documentElement.scrollWidth > innerWidth + 2,
            thumb: [thumb.offsetWidth, thumb.offsetHeight],
            swatches: swatches.map(el => [el.offsetWidth, el.offsetHeight, getComputedStyle(el).backgroundImage]),
            coverWidth: cover.offsetWidth,
            roomsPosition: getComputedStyle(rooms).position,
            fieldShadow: getComputedStyle(document.querySelector<HTMLElement>('.cl-stage .block-field')!).boxShadow,
          };
        });
        assert.equal(result.theme, appearance);
        assert.equal(result.count, result.expected);
        assert.equal(result.broken, 0);
        assert.deepEqual(result.overflow, []);
        assert.equal(result.pageOverflow, false);
        assert.deepEqual(result.thumb, [40, 40]);
        assert.ok(result.swatches.every(([w, h]) => Number(w) >= 24 && Number(h) >= 24));
        assert.ok(result.coverWidth > 250);
        assert.notEqual(result.roomsPosition, 'fixed');
        assert.notEqual(result.fieldShadow, 'none');
        assert.deepEqual(errors, []);
        const menuStage = page.locator('[data-cl-preview="bodyPopover"]');
        await menuStage.getByRole('button').click();
        assert.equal(await page.locator('.cl-popover-demo').isVisible(), true);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.cl-popover-demo').count(), 0);
        const hud = page.locator('[data-cl-preview="zoomHud"]').first();
        await hud.getByRole('button', { name: 'Zoom in', exact: true }).click();
        assert.match(await hud.textContent() ?? '', /125%/);
        const choices = page.locator('[data-cl-preview="themeChoices"]');
        await choices.getByRole('radio', { name: 'Orchid', exact: true }).click();
        assert.equal(await choices.getByRole('radio', { name: 'Orchid', exact: true }).getAttribute('aria-checked'), 'true');
        assert.equal(await page.locator('html').getAttribute('data-theme'), appearance, 'specimen choices stay local');
      } finally {
        await context.close();
      }
    });
  }
}

test('Spreadsheet navigation clears its heading and leaves loaded data usable in every appearance', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await open(page, 'data');
    await page.locator('[data-file]').setInputFiles({ name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from('Item,Quantity\nSample,2\n') });
    await page.locator('[data-actions]').waitFor({ state: 'visible' });
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['light', 'dark', 'brand']) {
        await page.evaluate(async appearance => { const path = '/src/theme.ts'; (await import(path)).applyTheme(appearance, false); }, theme);
        const geometry = await page.evaluate(() => ({
          title: document.querySelector('.plat-title')!.getBoundingClientRect().top,
          nav: document.querySelector('.tools-home')!.getBoundingClientRect().bottom,
          overflow: document.documentElement.scrollWidth > innerWidth,
        }));
        assert.ok(geometry.title > geometry.nav, JSON.stringify({ width, theme, geometry }));
        assert.equal(geometry.overflow, false);
        await page.locator('[data-dl="csv"]').scrollIntoViewIfNeeded();
        assert.ok(await reachable(page, '[data-dl="csv"]'));
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    }
  } finally { await context.close(); }
});

test('phone tool controls clear the sheet grip and the Design top bar', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await open(page, 'tool/qr-code?url=https%3A%2F%2Fexample.com');
    const states: string[] = [];
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(400);
      states.push(await page.locator('.tool-layout').getAttribute('data-sheet') ?? '');
      assert.ok(await reachable(page, '.stage-nav-profile'), `settings reachable in ${states.at(-1)}`);
      const clearance = await page.evaluate(() => {
        const grip = document.querySelector('#sheet-grip')!.getBoundingClientRect();
        const hud = document.querySelector('.stage-nav')!.getBoundingClientRect();
        const body = document.querySelector('.sidebar-body')!.getBoundingClientRect();
        return { gripTop: grip.top, gripBottom: grip.bottom, hudTop: hud.top, bodyBottom: body.bottom, hudBottom: hud.bottom };
      });
      assert.ok(clearance.hudTop >= clearance.gripBottom, JSON.stringify(clearance));
      assert.ok(clearance.hudBottom <= 844, JSON.stringify(clearance));
      if (states.at(-1) !== 'peek') assert.ok(clearance.bodyBottom <= clearance.gripTop + 1, JSON.stringify(clearance));
      await page.locator('#sheet-grip').tap();
    }
    assert.deepEqual(states, ['half', 'full', 'half', 'peek']);
    for (const keyboard of [0, 300]) {
      await page.evaluate(bottom => {
        const style = document.documentElement.style;
        style.setProperty('--safe-top', '44px'); style.setProperty('--safe-bottom', '34px'); style.setProperty('--vv-bottom', `${bottom}px`);
      }, keyboard);
      await page.waitForTimeout(400);
      assert.ok(await reachable(page, '.stage-nav-profile'));
      const hud = await page.locator('.stage-nav').boundingBox();
      assert.ok(hud && hud.y + hud.height <= 844 - 34 - keyboard, JSON.stringify({ keyboard, hud }));
      await page.locator('#sheet-grip').tap();
    }
    await page.evaluate(() => { for (const name of ['--safe-top', '--safe-bottom', '--vv-bottom']) document.documentElement.style.removeProperty(name); });
    await open(page, 'tool/work-avatar?caption=Sample');
    await page.waitForTimeout(400);
    const artClearance = await page.evaluate(() => ({
      artTop: document.querySelector('#tool-canvas')!.getBoundingClientRect().top,
      controls: document.querySelector('.stage-nav')!.getBoundingClientRect().bottom,
      artRight: document.querySelector('#tool-canvas')!.getBoundingClientRect().right,
      hudLeft: document.querySelector('.stage-nav')!.getBoundingClientRect().left,
      art: document.querySelector('#tool-canvas')!.getBoundingClientRect().bottom,
      export: document.querySelector('.render-pill')!.getBoundingClientRect().top,
    }));
    assert.ok(artClearance.art < artClearance.export, JSON.stringify(artClearance));
    assert.ok(artClearance.artTop > artClearance.controls || artClearance.artRight <= artClearance.hudLeft, JSON.stringify(artClearance));
    await open(page, 'tool/design?boxes=%5B%5D');
    await page.locator('.design-topbar').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.stage-nav-level').isVisible(), false);
    assert.equal(await page.locator('.stage-nav--editor').isVisible(), false);
  } finally { await context.close(); }
});

test('Design keeps zoom reachable in the narrow dock and toolbar ink follows the artwork', { timeout: 90_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const frame = { id: 'board', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff', name: 'Board' };
    await open(page, 'tool/design?width=1920&height=1080&boxes=' + encodeURIComponent(JSON.stringify([frame])));
    await page.locator('.design-topbar').waitFor();
    await page.evaluate(() => { document.documentElement.dataset.appleGlass = '1'; });
    const grip = page.locator('.edge-dock-grip');
    await grip.press('Home');
    const dock = page.locator('.edge-dock-collapse');
    const picker = page.locator('.edge-dock .stage-nav-level');
    await picker.selectOption('400');
    await page.waitForSelector('[data-topbar="search"][data-light-backdrop]');
    await picker.selectOption('fit');
    await page.waitForFunction(() => !document.querySelector('[data-topbar="search"][data-light-backdrop]'));
    const avatar = await page.locator('.stage-nav-profile').boundingBox();
    const toggle = await dock.boundingBox();
    assert.ok(avatar && toggle && avatar.x + avatar.width <= toggle.x);
    await dock.click();
    assert.equal(await dock.getAttribute('aria-expanded'), 'false');
    assert.ok(await reachable(page, '[data-topbar="zoom-level"]'));
    await dock.click();
    assert.ok(await reachable(page, '.edge-dock .stage-nav-level'));
  } finally { await context.close(); }
});

test('phone canvas tools fit on open and zoom with a pinch', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 393, height: 659 }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const touch = await context.newCDPSession(page);
    for (const route of ['tool/filter?effect=halftone', 'tool/chart?heading=Sample']) {
      await open(page, route);
      const canvas = page.locator('#tool-canvas');
      await canvas.waitFor();
      await page.waitForTimeout(400);
      const geometry = await page.evaluate(() => {
        const rect = (selector: string): DOMRect => document.querySelector(selector)!.getBoundingClientRect();
        const art = rect('#tool-canvas');
        return { top: art.top, bottom: art.bottom, right: art.right, height: art.height,
          sheet: rect('#tool-sidebar').bottom, exportTop: rect('.render-pill').top, hudLeft: rect('.stage-nav').left,
          hudBottom: rect('.stage-nav').bottom };
      });
      const detail = JSON.stringify({ route, geometry });
      assert.equal(await page.locator('.stage-nav-level').isVisible(), false, detail);
      assert.ok(await reachable(page, '.stage-nav-profile'), detail);
      assert.ok(geometry.height > 120 && geometry.top >= geometry.sheet - 1 && geometry.bottom <= geometry.exportTop, detail);
      assert.ok(geometry.right <= geometry.hudLeft || geometry.top >= geometry.hudBottom, detail);

      const art = (await canvas.boundingBox())!;
      const x = art.x + art.width / 2, y = art.y + art.height / 2;
      const points = (spread: number) => [{ x: x - spread, y, id: 1 }, { x: x + spread, y, id: 2 }];
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(20) });
      for (const spread of [24, 28, 32, 36, 40]) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(spread) });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(width => document.querySelector('#tool-canvas')!.getBoundingClientRect().width > width * 1.5, art.width);
    }
  } finally { await context.close(); }
});

/** A one-field rules tool, the shape a workspace publishes: the sheet opens with the inputs. */
async function rulesToolBytes(): Promise<number[]> {
  const inputs = [{ id: 'price', label: 'Your price', type: 'text', default: '$1,200', maxLength: 40 }];
  const manifest = { id: 'locked-preview-fixture', name: 'Partner data sheet', description: 'Set your price, then download.', version: '1.0.0', engineVersion: '^1.199.0', status: 'community', inputs,
    render: { width: 1200, height: 800, formats: ['png', 'svg'] },
    designTool: { schemaVersion: 1, presentation: 'sidebar', inputs: inputs.map(input => ({ input, targets: [] })), choices: [], variants: [{ id: 'sheet', label: 'Sheet', width: 1200, height: 800 }], defaultVariant: 'sheet', formats: ['png', 'svg'] },
  };
  const template = '<svg class="lolly-locked-design" xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#e8f1ee"/><text x="80" y="420" font-size="96">{{price}}</text></svg>';
  const files = Object.fromEntries(Object.entries({ 'tool.json': JSON.stringify(manifest), 'template.html': template }).map(([path, text]) => [path, new TextEncoder().encode(text)]));
  const pack = await buildLollyFile({ kind: 'tool', session: null, toolId: manifest.id, userAssets: [], tool: { id: manifest.id, version: manifest.version, trust: 'custom', files } });
  return [...new Uint8Array(await pack.blob.arrayBuffer())];
}

// The locked tool's Preview used to stand alone on a row under the title, where on a
// phone it read as the next step and cost a row of the screen. It now sits at the right
// end of the title row, where other tools keep the collapse toggle.
test('a locked tool keeps Preview in the title row and the result in view at 1440, 390 and 360', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
    const bytes = await rulesToolBytes();
    await page.evaluate(async bytes => {
      const router = '/src/lib/drop-router.ts', bridge = '/src/bridge/index.ts';
      const { openLollyFile } = await import(router); const { createBridge } = await import(bridge);
      void openLollyFile(new File([new Uint8Array(bytes)], 'sheet.lolly'), await createBridge());
    }, bytes);
    await page.getByRole('button', { name: 'Trust & install', exact: true }).click();
    await page.locator('.lolly-locked-design').waitFor();
    for (const [width, height] of [[1440, 900], [390, 844], [360, 780]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => document.querySelector('#view')?.classList.contains('locked-inputs-open'));
      await page.waitForTimeout(400);
      const layout = await page.evaluate(() => {
        const box = (selector: string) => { const r = document.querySelector(selector)?.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null; };
        return {
          inRow: !!document.querySelector('.sidebar-header-row > .locked-inputs-done'),
          rows: document.querySelectorAll('.sidebar-header > .locked-inputs-done').length,
          done: box('.locked-inputs-done'), title: box('.sidebar-title'), row: box('.sidebar-header-row'),
          sidebar: box('#tool-sidebar'), canvas: box('#tool-canvas'), bar: box('.locked-actions'),
          overflow: document.documentElement.scrollWidth > innerWidth + 1, vw: innerWidth, vh: innerHeight,
        };
      });
      const where = JSON.stringify({ width, layout });
      assert.ok(layout.inRow && layout.rows === 0, where);
      assert.ok(layout.done && layout.title && layout.row, where);
      // Same row as the title, at its right end and inside the sidebar.
      assert.ok(layout.done.top < layout.title.bottom && layout.done.bottom > layout.title.top, where);
      assert.ok(layout.done.left >= layout.title.right - 1 && layout.done.right <= layout.sidebar!.right + 1, where);
      assert.ok(layout.done.bottom - layout.done.top >= 44, where);
      assert.equal(layout.overflow, false, where);
      assert.ok(await reachable(page, '.locked-inputs-done'), `${width} Preview is under ${await hitAt(page, '.locked-inputs-done')}`);
      assert.ok(layout.bar && layout.bar.bottom <= layout.vh + 1 && layout.bar.top >= 0, where);
      // On a phone the sheet sits over the top of the screen; the result starts under it
      // and above the locked bar, so its top edge is in view at rest.
      if (width < 640) assert.ok(layout.canvas && layout.canvas.top >= layout.sidebar!.bottom - 1 && layout.canvas.top < layout.bar.top, where);
      await page.locator('.locked-inputs-done').click();
      await page.waitForFunction(() => !document.querySelector('#view')?.classList.contains('locked-inputs-open'));
      assert.equal(await page.locator('#tool-sidebar').isVisible(), false);
      assert.ok(await page.locator('.locked-edit-inputs').evaluate(el => el === document.activeElement));
      assert.ok(await reachable(page, '.locked-edit-inputs'));
      await page.locator('.locked-edit-inputs').click();
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Doc Studio keeps its ribbon reachable and mirrors document colours without replacing edited text', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.addInitScript(doc => { (window as unknown as Record<string, unknown>).__lollyAutomationDesignSystem = doc; }, designSystem);
  try {
    const page = await context.newPage();
    await open(page, 'tool/doc-studio?docTitle=Sample&_themes=%7B%22colourway%22%3A%22morning%22%7D');
    await page.locator('.doc-tt-paper').waitFor({ state: 'visible' });
    const editable = page.getByRole('textbox', { name: 'Document body' });
    await editable.fill('Keep this edited document.');
    await page.waitForFunction(() => document.querySelector('#tool-canvas .doc')?.textContent?.includes('Keep this edited document.'));
    const editedText = await editable.innerText();
    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['light', 'dark', 'brand']) {
        await page.evaluate(async appearance => { const path = '/src/theme.ts'; (await import(path)).applyTheme(appearance, false); }, theme);
        await page.waitForTimeout(100);
        assert.ok(await reachable(page, '.doc-style-select'), `${width} ${theme} paragraph style`);
        assert.ok(await reachable(page, 'button[aria-label="Strikethrough"]'), `${width} ${theme} strikethrough`);
      }
    }
    for (const paper of ['dark', 'light']) {
      await page.evaluate(value => { (window as unknown as { __lollySetInput(id: string, value: string): void }).__lollySetInput('theme', value); }, paper);
      await page.waitForFunction(want => document.querySelector('#tool-canvas .doc')?.getAttribute('data-lolly-anno-theme') === want, paper);
      await page.waitForFunction(() => {
        const rendered = document.querySelector('#tool-canvas .doc')!;
        const editor = document.querySelector('.doc-tt-paper')!;
        const source = getComputedStyle(rendered), live = getComputedStyle(editor);
        return ['accent', 'ink', 'paper'].every(name => source.getPropertyValue(`--${name}`).trim() === live.getPropertyValue(`--doc-${name}`).trim());
      });
      assert.equal(await editable.innerText(), editedText);
    }
    await page.evaluate(() => { (window as unknown as { __lollySetInput(id: string, value: string): void }).__lollySetInput('accent', '#da1889'); });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.doc-tt-paper')!).getPropertyValue('--doc-accent').trim() === '#da1889');
    assert.equal(await editable.innerText(), editedText);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Page setup', exact: true }).click();
    const setup = page.getByRole('dialog', { name: 'Page setup', exact: true });
    const bounds = await setup.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 390 && bounds.y + bounds.height <= 844, JSON.stringify(bounds));
    await setup.locator('select').last().scrollIntoViewIfNeeded();
    assert.ok(await setup.locator('select').last().evaluate(element => {
      const r = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }));
    await page.keyboard.press('Escape');
    await setup.waitFor({ state: 'hidden' });
  } finally { await context.close(); }
});

test('capture controls remain reachable beside editor panels without opening a device', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    for (const tool of ['record', 'screencap']) {
      await open(page, `tool/${tool}?qa=1`);
      if (tool === 'record') await page.locator('.design-topbar').waitFor({ state: 'visible' });
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(400);
        const controls = tool === 'record' ? ['.canvas-record-btn', '.canvas-record-mic', '.crh-btn'] : ['.canvas-screen-btn:not([hidden])', '.canvas-screen-rec'];
        for (const control of controls) {
          if (!await reachable(page, control)) assert.fail(`${tool} ${width} ${control} is under ${await hitAt(page, control)}`);
        }
      }
    }
  } finally { await context.close(); }
});

// The phone layout's export sheet covers the whole screen above everything. Closed, it
// used to fade out from the desktop look whenever the window crossed 640px, so for that
// fade the scrim showed over the screen and took every tap: under load the fade outlasted
// the wait above and the Record button read as covered.
test('a change to the phone layout leaves the closed export sheet out of sight and out of the way', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    // An ordinary tool, its export closed, and Design's record tool, whose export sits
    // docked beside the inspector on a desk.
    for (const route of ['tool/qr-code?url=https%3A%2F%2Fexample.com', 'tool/record?qa=1']) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, route);
      await page.waitForTimeout(400);
      await page.setViewportSize({ width: 390, height: 900 });
      // The frame that applies the new width: media query listeners run before
      // animation frame callbacks, so the shell has answered the change by now.
      await page.waitForFunction(() => innerWidth === 390);
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
      const sheet = await page.evaluate(() => {
        const overlay = document.querySelector<HTMLElement>('.export-overlay')!;
        const popup = overlay.querySelector<HTMLElement>('.export-popup')!;
        const style = getComputedStyle(overlay);
        const covered = [[0.5, 0.5], [0.5, 0.9], [0.1, 0.2]].filter(([x, y]) => !!document.elementFromPoint(innerWidth * x!, innerHeight * y!)?.closest('.export-overlay'));
        return {
          open: document.querySelector('.tool-layout')!.classList.contains('export-open'),
          visibility: style.visibility,
          pointerEvents: style.pointerEvents,
          moving: [...overlay.getAnimations(), ...popup.getAnimations()].map(a => (a as CSSTransition).transitionProperty ?? a.constructor.name),
          covered,
        };
      });
      assert.deepEqual(sheet, { open: false, visibility: 'hidden', pointerEvents: 'none', moving: [], covered: [] }, route);
    }
  } finally { await context.close(); }
});

test('Calendar event cards follow document colourways and modes even with a different OS appearance', { timeout: 120_000 }, async () => {
  // The calendar draws on a treatment worked out from the colourway: the card
  // on a ground tinted with a tenth of the primary, the chip in the primary or,
  // where that would not read on the ground, the primary darkened until it
  // does. So the check is that the treatment follows every colourway and mode,
  // not that the card repeats the swatches.
  const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const luminance = (hex: string): number => {
    const [r, g, b] = rgb(hex).map((c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string): number => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.addInitScript(doc => { (window as unknown as Record<string, unknown>).__lollyAutomationDesignSystem = doc; }, designSystem);
  try {
    const page = await context.newPage();
    await open(page, 'tool/calendar-ics?eventName=Sample&meetingTime=2026-11-04T10%3A00&_themes=%7B%22%22%3A%22light%22%7D');
    for (const mode of ['light', 'dark']) {
      for (const colourway of ['spearmint', 'morning', 'spring', 'beach', 'afternoon', 'midnight']) {
        const colours = createTokenSet(designSystem, { selection: { '': mode, colourway } }).colors();
        const token = (path: string): string => String(colours.find(c => c.path === path)!.value).slice(0, 7).toLowerCase();
        const primary = token('color.semantic.primary'), surface = token('color.semantic.surface');
        await page.getByRole('radio', { name: new RegExp(`^${colourway}, ${mode} background$`, 'i') }).click();
        // Wait until the treatment is the one this colourway gives, not merely a
        // redraw: the hooks work it out after the colourway is applied, so the first
        // frames after the click still show the previous colourway's treatment.
        const settled = await page.waitForFunction(({ primary, surface }) => {
          const el = document.querySelector('[data-content-surface]');
          if (!el) return false;
          const vars = getComputedStyle(el);
          const accent = vars.getPropertyValue('--brand-primary').trim().toLowerCase();
          const ground = vars.getPropertyValue('--brand-surface').trim().toLowerCase();
          if (!/^#[0-9a-f]{6}$/.test(accent) || !/^#[0-9a-f]{6}$/.test(ground)) return false;
          if (document.querySelector('.cal-meta svg')?.getAttribute('stroke')?.toLowerCase() !== accent) return false;
          const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
          const lum = (hex: string): number => { const [r, g, b] = rgb(hex).map((c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const contrast = (a: string, b: string): number => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
          const tinted = rgb(ground).every((c, i) => { const sv = rgb(surface)[i]!, pv = rgb(primary)[i]!; return c >= Math.min(sv, pv) - 3 && c <= Math.max(sv, pv) + 3 && Math.abs(c - sv) <= Math.abs(pv - sv) * 0.25 + 3; });
          return tinted && (contrast(primary, ground) >= 4.5 ? accent === primary : contrast(accent, ground) >= 4.5);
        }, { primary, surface }, { timeout: 30_000 }).then(() => true, () => false);
        const seen = await page.evaluate(() => {
          const el = document.querySelector('[data-content-surface]')!;
          const vars = getComputedStyle(el);
          const chip = getComputedStyle(document.querySelector('.cal-chip')!);
          const card = getComputedStyle(document.querySelector('.cal-card')!);
          const asRgb = (colour: string): string => { const probe = document.createElement('span'); probe.style.color = colour; document.body.append(probe); const value = getComputedStyle(probe).color; probe.remove(); return value; };
          const read = (name: string): string => vars.getPropertyValue(name).trim().toLowerCase();
          return {
            accent: read('--brand-primary'), onAccent: read('--brand-on-primary'), ground: read('--brand-surface'),
            drawn: chip.backgroundColor === asRgb(read('--brand-primary')) && chip.color === asRgb(read('--brand-on-primary')) && card.backgroundColor === asRgb(read('--brand-surface')),
          };
        });
        const where = `${mode} ${colourway}`;
        assert.ok(settled, `${where}: the treatment follows the colourway (ground ${seen.ground}, accent ${seen.accent}; surface ${surface}, primary ${primary})`);
        assert.ok(seen.drawn, `${where}: the chip and card are drawn in the treatment's colours`);
        // The ground is the colourway's surface tinted towards its primary.
        rgb(seen.ground).forEach((c, i) => {
          const s = rgb(surface)[i]!, p = rgb(primary)[i]!;
          assert.ok(c >= Math.min(s, p) - 3 && c <= Math.max(s, p) + 3 && Math.abs(c - s) <= Math.abs(p - s) * 0.25 + 3, `${where}: the ground ${seen.ground} is the surface ${surface} tinted with ${primary}`);
        });
        // The accent is the primary, unless the primary would not read on the ground.
        if (contrast(primary, seen.ground) >= 4.5) assert.equal(seen.accent, primary, `${where}: the chip is the colourway's primary`);
        else assert.ok(contrast(seen.accent, seen.ground) >= 4.5, `${where}: the chip's accent reads on the ground`);
        assert.ok(contrast(seen.onAccent, seen.accent) >= 4.5, `${where}: the chip's text reads on the chip`);
      }
    }
  } finally { await context.close(); }
});

test('Convert accepts a font file and exposes subsetting and conversion through the shared controls', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await open(page, 'convert');
    await page.locator('[data-file]').setInputFiles({ name: 'sample.ttf', mimeType: 'font/ttf', buffer: readFileSync(new URL('../shells/web/public/fonts/Outfit[wght].ttf', import.meta.url)) });
    await page.locator('[data-format]').selectOption('woff');
    await page.locator('[data-subset]').selectOption('latin');
    await page.locator('[data-font-details]').waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const button = document.querySelector<HTMLButtonElement>('[data-convert]');
      return !!button && !button.disabled;
    });
    const convertButton = page.locator('[data-convert]');
    await convertButton.scrollIntoViewIfNeeded();
    assert.ok(await reachable(page, '[data-convert]'));
    await convertButton.click();
    const downloadButton = page.locator('[data-download]');
    await downloadButton.waitFor({ state: 'visible' });
    const [download] = await Promise.all([page.waitForEvent('download'), downloadButton.click()]);
    assert.equal(download.suggestedFilename(), 'sample-subset.woff');
    const path = await download.path();
    assert.ok(path);
    assert.equal(readFileSync(path).subarray(0, 4).toString(), 'wOFF');
  } finally { await context.close(); }
});

test('Countdown keeps its editable and running time readable in both document modes', { timeout: 120_000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.addInitScript(doc => { (window as unknown as Record<string, unknown>).__lollyAutomationDesignSystem = doc; }, designSystem);
  try {
    const page = await context.newPage();
    for (const mode of ['light', 'dark']) {
      await open(page, `tool/countdown-timer?qa=1&_themes=${encodeURIComponent(JSON.stringify({ '': mode }))}`);
      await page.locator('.ct-input').waitFor({ state: 'visible' });
      for (const selector of ['.ct-input', '.ct-time']) {
        if (selector === '.ct-time') await page.getByRole('button', { name: 'Start', exact: true }).click();
        const readable = await page.locator(selector).evaluate(element => {
          const foreground = getComputedStyle(element).color;
          const root = document.querySelector('.ct-root')!;
          const background = getComputedStyle(root).backgroundColor;
          return foreground !== background && getComputedStyle(element).color !== 'rgba(0, 0, 0, 0)';
        });
        assert.ok(readable, `${mode} ${selector}`);
      }
    }
  } finally { await context.close(); }
});
