// SPDX-License-Identifier: MPL-2.0
/**
 * Turning a posed figure with a finger, on the page people use: the gesture, the undo step and
 * the bar, with the tool that ships in Lolly Demo.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

test('a finger turns a 3D mascot, two fingers size it, and Undo takes one step back', { timeout: 240_000 }, async () => {
  // The shared preview shows the blank starter, which has no mascots.
  process.env.LOLLY_ROOT = root;
  process.env.LOLLY_PROFILE = 'lolly-demo';
  const { createServer } = await import('vite');
  const require = createRequire(import.meta.url);
  const server = await createServer({ root: join(root, 'shells/web'), configFile: join(root, 'shells/web/vite.config.js'),
    cacheDir: join(root, 'node_modules/.vite-pose-turn-test'), server: { host: '127.0.0.1', port: 0, fs: { allow: [root, dirname(require.resolve('harfbuzzjs'))] } }, logLevel: 'error' });
  await server.listen();
  const origin = server.resolvedUrls!.local[0]!;
  const browser = await getBrowser();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await gotoSettled(page, `${origin}#/tool/fauna-mascots?medium=clay&animal=koala`);
    const figure = page.locator('.tool-canvas svg[data-pose-rig][data-pose-view]').first();
    await figure.waitFor({ timeout: 90_000 });
    const look = async (): Promise<number[]> => (await figure.getAttribute('data-pose-view'))!.split(' ').map(Number);
    const bar = page.getByRole('toolbar').filter({ has: page.getByRole('button', { name: 'Zoom in' }) }).last();
    await bar.waitFor();
    // A figure can be painted under the loading card. The first press has
    // to reach the canvas, including when the phone sheet has just moved.
    await page.waitForFunction(() => {
      const canvas = document.querySelector('.tool-canvas');
      const r = canvas?.querySelector('svg[data-pose-rig][data-pose-view]')?.getBoundingClientRect();
      return !!r && r.width > 0 && r.height > 0 &&
        canvas?.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }, undefined, { timeout: 60_000 });
    const box = await figure.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    });
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]): Promise<unknown> =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });

    const before = await look();
    await touch('touchStart', [cx, cy]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [cx + i * 8, cy]);
    await page.waitForTimeout(150);
    await touch('touchEnd');
    await page.waitForFunction((was) => document.querySelector<SVGElement>('svg[data-pose-rig]')?.dataset.poseView?.split(' ')[0] !== was, String(before[0]), { timeout: 60_000 });
    const turned = await look();
    assert.deepEqual(turned.slice(7), before.slice(7), 'one finger leaves the size and the place alone');

    await touch('touchStart', [cx - 30, cy], [cx + 30, cy]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [cx - 30 - i * 3, cy], [cx + 30 + i * 3, cy]);
    await touch('touchEnd');
    await page.waitForFunction((was) => Number(document.querySelector<SVGElement>('svg[data-pose-rig]')?.dataset.poseView?.split(' ')[7]) > was * 1.3, before[7]!, { timeout: 60_000 });
    assert.equal((await look())[0], turned[0], 'two fingers do not turn the figure');

    await page.getByRole('button', { name: /^Undo/ }).first().tap();
    await page.waitForFunction((want) => document.querySelector<SVGElement>('svg[data-pose-rig]')?.dataset.poseView === want, turned.join(' '), { timeout: 60_000 });
    await page.getByRole('button', { name: 'Reset', exact: true }).tap();
    await page.waitForFunction((want) => document.querySelector<SVGElement>('svg[data-pose-rig]')?.dataset.poseView === want, before.join(' '), { timeout: 60_000 });
  } finally {
    await closeBrowser();
    await server.close();
  }
});
