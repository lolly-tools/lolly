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

async function open(browser: Browser, svg: string, loop: boolean, settings: Record<string, number | boolean> = {}) {
  const shot = enumerateSvgLayers(svg, { cropToInk: false });
  assert.ok(shot.layers.length >= 2);
  const host = baseHost({ lift: { svg: async () => ({
    layers: shot.layers.map(layer => ({ svg: layer.markup })), viewBox: shot.viewBox,
  }) } });
  const { width = 640, height = 360, ...inputs } = settings;
  const canvasSize = { width: Number(width), height: Number(height) };
  const runtime = await createRuntime(tool, host, { move: 'landscape', loop, ...inputs }, { canvasSize });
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
  assert.deepEqual(await page.locator('#fly-canvas').evaluate((c: HTMLCanvasElement) =>
    ({ width: c.width, height: c.height })), canvasSize);
  return { page, errors };
}

type Driven = HTMLCanvasElement & { __lollyFrameRender(t: number, seconds?: number, size?: { width: number; height: number }): void };

test('Flythrough seeks reproduce the same gallery pixels, including the loop seam', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const { page, errors } = await open(browser, await readFile(join(root, 'docs/shots/aud-gallery-landscape.svg'), 'utf8'), true);
  // Live MediaRecorder capture bypasses the frame clock for MP4 and WebM.
  assert.equal(await page.locator('canvas[data-capture-stream]').count(), 0);
  const result = await page.evaluate(() => {
    const c = document.querySelector<Driven>('canvas')!;
    function frame(time: number) {
      c.__lollyFrameRender(time);
      return c.toDataURL();
    }
    const start = frame(0);
    const middle = frame(0.31);
    const high = frame(0.5);
    c.__lollyFrameRender(0.5, 3, { width: 960, height: 540 });
    const sized = c.width === 960 && c.height === 540;
    return {
      sized,
      moving: start !== high && middle !== high,
      repeat: middle === frame(0.31) && c.width === 640 && c.height === 360,
      mirror: middle === frame(0.69),
      seam: start === frame(1),
      error: c.getContext('webgl2')!.getError(),
    };
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(result, { sized: true, moving: true, repeat: true, mirror: true, seam: true, error: 0 });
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

test('a single SVG group of cards separates at the clear gutters in parallel projection', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
    <rect width="160" height="90" fill="#fff"/>
    <g>
      <rect x="10" y="28" width="40" height="32" fill="#ff0000"/>
      <rect x="60" y="28" width="40" height="32" fill="#00ff00"/>
      <rect x="110" y="28" width="40" height="32" fill="#0000ff"/>
    </g>
  </svg>`;
  assert.equal(enumerateSvgLayers(svg, { cropToInk: false }).layers.length, 2);
  const { page, errors } = await open(browser, svg, false, { iso: true });
  const result = await page.evaluate(() => {
    const c = document.querySelector<Driven>('canvas')!;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    ctx.canvas.width = c.width;
    ctx.canvas.height = c.height;
    function separation(time: number) {
      c.__lollyFrameRender(time);
      ctx.drawImage(c, 0, 0);
      const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
      const centers = [0, 1, 2].map(channel => {
        let x = 0, y = 0, n = 0;
        for (let i = 0; i < rgba.length; i += 4) {
          if (rgba[i + channel]! < 248 || rgba[i + (channel + 1) % 3]! > 5 || rgba[i + (channel + 2) % 3]! > 5) continue;
          x += (i / 4) % c.width;
          y += Math.floor(i / (4 * c.width));
          n++;
        }
        if (n < 500) throw new Error('A card disappeared');
        return [x / n, y / n] as const;
      });
      const a = centers[0]!, b = centers[1]!, d = centers[2]!;
      // Under an orthographic camera the three centres on one slab
      // would remain collinear for every pitch, pan, roll and zoom.
      return Math.abs(b[1] - a[1] - (b[0] - a[0]) * (d[1] - a[1]) / (d[0] - a[0]));
    }
    return { flat: separation(0), relief: separation(1) };
  });
  assert.deepEqual(errors, []);
  assert.ok(result.flat < 1 && result.relief > 10, JSON.stringify(result));
});

test('the atlas stays in frame through the bank, including on a portrait canvas', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const svg = await readFile(join(root, 'community/flythrough/assets/headland.svg'), 'utf8');
  const { page, errors } = await open(browser, svg, true, { width: 360, height: 640 });
  const result = await page.evaluate(() => {
    const c = document.querySelector<Driven>('canvas')!;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    ctx.canvas.width = c.width;
    ctx.canvas.height = c.height;
    const frames = [];
    for (const time of [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]) {
      c.__lollyFrameRender(time);
      ctx.drawImage(c, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let ink = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i]! < 210) continue;
        const x = i / 4 % c.width, y = Math.floor(i / 4 / c.width);
        if (x < 2 || x >= c.width - 2 || y < 2 || y >= c.height - 2) throw new Error('Artwork clipped at ' + time);
        ink++;
      }
      frames.push(ink);
    }
    return frames;
  });
  assert.deepEqual(errors, []);
  assert.ok(result.every(ink => ink > 200));
  assert.deepEqual(result, result.slice().reverse());
});

test('Reverse poses brings the exploded camera and thickness back down together', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const svg = await readFile(join(root, 'community/flythrough/assets/headland.svg'), 'utf8');
  async function frames(reverse: boolean) {
    const { page, errors } = await open(browser, svg, false, { reverse });
    const pixels = await page.evaluate(() => {
      const c = document.querySelector<Driven>('canvas')!;
      return [0, 0.5, 1].map(time => {
        c.__lollyFrameRender(time);
        return c.toDataURL();
      });
    });
    assert.deepEqual(errors, []);
    await page.close();
    return pixels;
  }
  const forward = await frames(false);
  const back = await frames(true);
  assert.ok(forward[0] !== forward[2]);
  assert.ok(forward.every((frame, i) => frame === back[2 - i]));
});

test('overlapping cards keep their fine marks and leave clearance for the tilted card below', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  // Separate SVG groups model a printed label on the red dialog over a blue card.
  const { page, errors } = await open(browser, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
    <g><rect width="160" height="90" fill="#efefef"/></g>
    <g><rect x="82" y="54" width="18" height="30" fill="#0000ff"/></g>
    <g><rect x="30" y="20" width="85" height="38" fill="#ff0000"/></g>
    <g fill="#00ff00">
      <circle cx="62" cy="32" r="1"/><circle cx="72" cy="32" r="1"/><circle cx="82" cy="32" r="1"/>
      <circle cx="62" cy="42" r="1"/><circle cx="72" cy="42" r="1"/><circle cx="82" cy="42" r="1"/>
    </g>
  </svg>`, true);
  const frames = await page.evaluate(() => {
    const c = document.querySelector<Driven>('canvas')!;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    ctx.canvas.width = c.width;
    ctx.canvas.height = c.height;
    return [0.25, 0.35, 0.5, 0.65, 0.75].map(time => {
      c.__lollyFrameRender(time);
      ctx.drawImage(c, 0, 0);
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, green = 0, detached = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 2]! > 245 && pixels[i]! < 15 && pixels[i + 1]! < 15) blue++;
        if (pixels[i + 1]! < 200 || pixels[i]! > 110 || pixels[i + 2]! > 40) continue;
        green++;
        // Both sides of a green mark should still be on the red surface.
        if (pixels[i - 8 * 4]! < 230 || pixels[i + 8 * 4]! < 230) detached++;
      }
      return { blue, green, detached };
    });
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(frames, frames.slice().reverse());
  for (const frame of frames) {
    assert.ok(frame.green > 5 && frame.detached === 0, JSON.stringify(frame));
    // The deep wall used to hide most of the card at the top of the flight.
    assert.ok(frame.blue > 4000, JSON.stringify(frame));
  }
});

test('a held frame survives still capture, video export and reverse playback', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const svg = await readFile(join(root, 'community/flythrough/assets/headland.svg'), 'utf8');
  for (const loop of [true, false]) {
    const { page, errors } = await open(browser, svg, loop, { reverse: true, holdFrame: true, framePosition: 35 });
    const result = await page.evaluate(async () => {
      const c = document.querySelector<Driven>('canvas')! as Driven & { __lollyFrameDriven: boolean };
      const preview = c.toDataURL();
      c.__lollyFrameRender(0);
      const still = c.toDataURL();
      c.__lollyFrameRender(0, 6);
      const start = c.toDataURL();
      c.__lollyFrameRender(0.35, 6);
      const chosen = c.toDataURL();
      c.__lollyFrameRender(0.7, 6, { width: 320, height: 180 });
      c.__lollyFrameDriven = false;
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return { still: preview === still, match: chosen === preview, moving: start !== preview, restored: preview === c.toDataURL() };
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(result, { still: true, match: true, moving: true, restored: true });
    await page.close();
  }
});

test('dragging a held flight edits the nearest saved pose in reverse order', { skip }, async t => {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const svg = await readFile(join(root, 'community/flythrough/assets/headland.svg'), 'utf8');
  for (const [framePosition, row] of [[0, 1], [50, 0], [100, 1]] as const) {
    const { page, errors } = await open(browser, svg, true, { reverse: true, holdFrame: true, framePosition });
    const edit = await page.evaluate(() => {
      const c = document.querySelector<Driven>('canvas')!;
      const panel = document.createElement('div');
      panel.id = 'tool-inputs';
      document.body.appendChild(panel);
      const changes: string[] = [];
      for (const i of [0, 1]) {
        const input = document.createElement('input');
        input.dataset.fieldId = 'poses:' + i + ':tiltZ';
        input.oninput = () => changes.push(input.dataset.fieldId + '=' + input.value);
        panel.appendChild(input);
      }
      const before = c.toDataURL();
      const drag = (type: string, clientX: number) =>
        c.dispatchEvent(new PointerEvent(type, { pointerId: 3, ctrlKey: true, clientX }));
      drag('pointerdown', 10);
      drag('pointermove', 34);
      const during = c.toDataURL();
      drag('pointerup', 34);
      c.__lollyFrameRender(0);
      return { changes, moved: before !== during, held: c.toDataURL() === during };
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(edit, { changes: ['poses:' + row + ':tiltZ=12'], moved: true, held: true });
    await page.close();
  }
});
