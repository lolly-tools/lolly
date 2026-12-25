// SPDX-License-Identifier: MPL-2.0
/** Exercise SVG lifting, compositing and export seeks through the shipped WebGL renderer. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium, type Browser } from 'playwright';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { enumerateSvgLayers } from '../engine/src/svg-layers.ts';
import { baseHost } from './helpers/host.ts';

const root = join(import.meta.dirname, '..');
const tool = await loadTool('flythrough', p => readFile(join(root, 'community', p), 'utf8'));
const executablePath = process.env.LOLLY_BROWSER_PATH || chromium.executablePath();
const skip = !existsSync(executablePath) && 'Install Playwright Chromium for Flythrough coverage';

async function open(browser: Browser, svg: string, loop: boolean, settings: Record<string, number> = {}) {
  const shot = enumerateSvgLayers(svg, { cropToInk: false });
  assert.ok(shot.layers.length >= 2);
  const host = baseHost({ lift: { svg: async () => ({
    layers: shot.layers.map(layer => ({ svg: layer.markup })), viewBox: shot.viewBox,
  }) } });
  const runtime = await createRuntime(tool, host, { move: 'landscape', loop, width: 640, height: 360, ...settings });
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/tools/flythrough/lib/three.min.js') {
      return route.fulfill({ path: join(root, 'community/flythrough/lib/three.min.js'), contentType: 'application/javascript' });
    }
    if (path !== '/') return route.abort();
    return route.fulfill({ contentType: 'text/html', body: `<!doctype html><body>
      <script>
        document.addEventListener('tool:ready', () => {
          document.querySelector('canvas').__lollyFrameDriven = true
          document.body.dataset.state = 'ready'
        })
        document.addEventListener('tool:failed', e => document.body.dataset.state = e.detail.message)
      </script>
      <div>${runtime.getHydrated()}</div>` });
  });
  await page.goto('https://fly.test/');
  await page.waitForFunction(() => document.body.dataset.state);
  assert.equal(await page.getAttribute('body', 'data-state'), 'ready');
  return { page, errors };
}

type Driven = HTMLCanvasElement & { __lollyFrameRender(t: number): void };

test('Flythrough seeks reproduce the same gallery pixels, including the loop seam', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const { page, errors } = await open(browser, await readFile(join(root, 'docs/shots/aud-gallery-landscape.svg'), 'utf8'), true);
  const result = await page.evaluate(() => {
    const c = document.querySelector<Driven>('canvas')!;
    function frame(time: number) {
      c.__lollyFrameRender(time);
      return c.toDataURL();
    }
    const start = frame(0);
    const middle = frame(0.31);
    const high = frame(0.5);
    return {
      moving: start !== high && middle !== high,
      repeat: middle === frame(0.31),
      mirror: middle === frame(0.69),
      seam: start === frame(1),
      error: c.getContext('webgl2')!.getError(),
    };
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(result, { moving: true, repeat: true, mirror: true, seam: true, error: 0 });
});

test('Flythrough keeps transformed SVG holes clear and holds the last non-looping pose', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const { page, errors } = await open(browser, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
    <rect width="160" height="90" fill="#006aff"/>
    <g transform="translate(80 45)"><path fill="#ff3200" fill-rule="evenodd"
      d="M-40 -30h80v60h-80z M-10 -10h20v20h-20z"/></g>
    <rect x="200" y="10" width="50" height="30" fill="#fff"/>
  </svg>`, false);
  const result = await page.evaluate(() => {
    const c = document.querySelector<Driven>('canvas')!;
    c.__lollyFrameRender(0);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.drawImage(c, 0, 0, 160, 90);
    const rgb = (x: number) => Array.from(ctx.getImageData(x, 45, 1, 1).data.slice(0, 3));
    const start = c.toDataURL();
    c.__lollyFrameRender(1);
    const end = c.toDataURL();
    c.__lollyFrameRender(1.1);
    return { hole: rgb(80), panel: rgb(100), lifted: end !== start, held: end === c.toDataURL() };
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(result, { hole: [0, 106, 255], panel: [255, 50, 0], lifted: true, held: true });
});

test('Light and Shadow affect the raised sample independently while the original face stays intact', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const svg = await readFile(join(root, 'community/flythrough/assets/sample.svg'), 'utf8');
  async function capture(light: number, shadow: number) {
    const { page, errors } = await open(browser, svg, false, { light, shadow });
    const result = await page.evaluate(() => {
      const c = document.querySelector<Driven>('canvas')!;
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.canvas.width = 160;
      ctx.canvas.height = 90;
      c.__lollyFrameRender(0);
      const flat = c.toDataURL();
      c.__lollyFrameRender(1);
      ctx.drawImage(c, 0, 0, 160, 90);
      const pixels = ctx.getImageData(0, 0, 160, 90).data;
      return { flat, sum: pixels.reduce((total, channel) => total + channel, 0) };
    });
    assert.deepEqual(errors, []);
    await page.close();
    return result;
  }
  const neutral = await capture(0, 0);
  const lit = await capture(2, 0);
  const shaded = await capture(2, 1);
  assert.ok(neutral.flat === lit.flat && lit.flat === shaded.flat);
  assert.ok(lit.sum > neutral.sum, 'raking light catches extruded walls');
  assert.ok(shaded.sum < lit.sum, 'projected shadows darken receivers');
});
