// SPDX-License-Identifier: MPL-2.0
/** Tools must leave a retained document pathname without opening that document. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import type { ViteDevServer } from 'vite';
import { shellSettled } from './helpers/shell-settled.ts';

interface NavigationGuard { armed: boolean; stateWrites: number; toolMounted: boolean }
declare global {
  interface Window {
    toolsNavigationGuard: NavigationGuard;
    heldBar?: { bar: Element | null; since: number };
  }
}

test('native and Jelly Tools tabs leave Assets and Projects for the gallery without creating a session', { timeout: 180_000 }, async t => {
  let server: ViteDevServer | undefined;
  t.after(async () => { await server?.close(); });
  let origin = process.env.LOLLY_IMPORT_TEST_URL;
  if (!origin) {
    const { createServer } = await import('vite');
    server = await createServer({ root: fileURLToPath(new URL('../shells/web', import.meta.url)), server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    await server.listen();
    origin = server.resolvedUrls!.local[0]!;
  }
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));
  const browser = await chromium.launch({ headless: true, ...(process.platform === 'darwin' ? { channel: 'chrome' } : {}) });
  t.after(async () => { await browser.close(); });
  await t.test('stationary colours and the glass tab corners stay steady halfway through a browse switch', async () => {
    const page = await browser.newPage({ viewport: { width: 812, height: 760 }, reducedMotion: 'no-preference' });
    try {
      await page.goto(origin!);
      await page.locator('#view .gallery-topbar [data-vt="utilities"]').waitFor();
      await shellSettled(page);
      // A swatch in both snapshots exposes additive blending in the rendered pixels.
      await page.addStyleTag({ content: `
        .gallery-topbar .view-toggle-wrap {
          background: repeating-conic-gradient(#143c46 0 25%, #506e82 0 50%) 0 0 / 18px 18px;
        }
        #view::after { content: ""; position: fixed; left: 40px; top: 120px; width: 16px; height: 16px;
          z-index: 2147483647; background: rgb(64, 96, 128); }
        html[data-browse-swap]::view-transition-new(root) {
          animation-duration: 1s; animation-delay: -500ms; animation-play-state: paused;
        }
      ` });
      const pixel = async () => {
        const png = await page.screenshot({ clip: { x: 48, y: 128, width: 1, height: 1 } });
        return [...await sharp(png).removeAlpha().raw().toBuffer()];
      };
      // The gallery mounts from a short tool list, then again when the whole catalog arrives.
      // Between the two there is no bar to measure, so wait for the second one.
      await page.waitForFunction(() => {
        const bar = [...document.querySelectorAll('.gallery-topbar .view-toggle')].find(el => el.getClientRects().length) ?? null;
        const synced = !!window.__toolIndex && !document.querySelector('#view[data-route-mounting]');
        const held = window.heldBar;
        if (!synced || !bar || held?.bar !== bar) { window.heldBar = { bar: synced ? bar : null, since: performance.now() }; return false; }
        return performance.now() - held.since > 500;
      });
      const bounds = await page.locator('.gallery-topbar .view-toggle:visible').boundingBox();
      assert.ok(bounds);
      const clip = { x: Math.ceil(bounds.x), y: Math.ceil(bounds.y), width: Math.floor(bounds.width) - 1, height: Math.floor(bounds.height) - 1 };
      const corners = async () => {
        const image = await sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
        const lastRow = (clip.height - 1) * clip.width;
        const offsets = [0, clip.width - 1, lastRow, lastRow + clip.width - 1];
        return offsets.flatMap(pixel => [...image.subarray(pixel * 3, pixel * 3 + 3)]);
      };
      const before = await corners();
      assert.deepEqual(await pixel(), [64, 96, 128]);
      await page.locator('#view .gallery-topbar [data-vt="utilities"]').click();
      await page.waitForFunction(() => {
        const root = document.documentElement;
        const opacity = Number(getComputedStyle(root, '::view-transition-new(root)').opacity);
        return root.hasAttribute('data-browse-swap') && opacity > 0 && opacity < 1;
      });
      const during = await corners();
      assert.ok(during.every((value, i) => Math.abs(value - before[i]!) <= 2),
        `the glass tab corners changed from ${before} to ${during}`);
      const middle = await pixel();
      assert.ok(middle.every((value, i) => Math.abs(value - [64, 96, 128][i]!) <= 1),
        `the transition changed a stationary colour to ${middle}`);
    } finally { await page.close(); }
  });
  for (const animated of [false, true]) {
    for (const from of ['a', 'p'] as const) {
      await t.test(`${animated ? 'Jelly' : 'Native'} ${from === 'a' ? 'Assets' : 'Projects'} to Tools`, async () => {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
        try {
          const page = await context.newPage();
          const sessionRequests: string[] = [];
          page.on('request', request => {
            if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method()) && /\/api\/.*(?:sessions|documents)(?:\/|$)/.test(new URL(request.url()).pathname)) sessionRequests.push(request.method());
          });
          await page.addInitScript(() => {
            for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
            window.toolsNavigationGuard = { armed: false, stateWrites: 0, toolMounted: false };
            const put = IDBObjectStore.prototype.put, add = IDBObjectStore.prototype.add;
            IDBObjectStore.prototype.put = function (...args) {
              if (this.name === 'state' && window.toolsNavigationGuard.armed) window.toolsNavigationGuard.stateWrites++;
              return put.apply(this, args);
            };
            IDBObjectStore.prototype.add = function (...args) {
              if (this.name === 'state' && window.toolsNavigationGuard.armed) window.toolsNavigationGuard.stateWrites++;
              return add.apply(this, args);
            };
            new MutationObserver(() => {
              if (window.toolsNavigationGuard.armed && document.querySelector('#view.tool-view')) window.toolsNavigationGuard.toolMounted = true;
            }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
          });
          // Browse tabs can sit over a canonical tool pathname after leaving an editor.
          const pathname = animated ? '/t/qr-code' : '/design';
          await page.goto(`${origin}${pathname}?retained=document#/${from}`, { waitUntil: 'domcontentloaded' });
          await page.locator(`#view.${from === 'a' ? 'catalog' : 'projects'}-view .view-toggle`).waitFor();
          await shellSettled(page);
          const before = await page.evaluate(async ({ animated, from }) => {
            const dbModule = '/src/bridge/db.ts', homeModule = '/src/lib/home-destination.ts';
            const db = await (await import(dbModule)).openDB();
            (await import(homeModule)).setHomeDestination('projects');
            if (animated) {
              const flagsModule = '/src/feature-flags.ts', jellyModule = '/src/lib/jelly.ts', toggleModule = '/src/components/view-toggle.ts';
              (await import(flagsModule)).setFlagMirror('jelly-effects', true);
              await (await import(jellyModule)).ensureJelly(true);
              (await import(toggleModule)).syncJellyNavToggle(from === 'a' ? 'catalog' : 'projects');
            }
            const keys = await db.getAllKeys('state');
            window.toolsNavigationGuard.armed = true;
            return keys;
          }, { animated, from });
          if (animated) await page.locator('.jelly-nav-wrap jelly-segmented').getByRole('radio', { name: 'Tools', exact: true }).click();
          else await page.locator('#view .view-toggle [data-vt="tools"]').click();
          await page.waitForFunction(() => location.hash === '#/tools' || !!document.querySelector('#view.tool-view'));
          assert.equal(new URL(page.url()).hash, '#/tools', 'Tools has its own route rather than clearing the hash onto the retained tool path');
          await page.locator('#view.gallery-view .tool-masonry .gtile[data-tool-id]').first().waitFor();
          await shellSettled(page);
          const after = await page.evaluate(async () => {
            const module = '/src/bridge/db.ts', db = await (await import(module)).openDB();
            await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
            return { keys: await db.getAllKeys('state'), guard: window.toolsNavigationGuard };
          });
          assert.deepEqual(after.keys, before, 'navigation creates no saved document');
          assert.equal(after.guard.stateWrites, 0, 'no document state is written during navigation');
          assert.equal(after.guard.toolMounted, false, 'no editor briefly mounts on the way to Tools');
          assert.deepEqual(sessionRequests, [], 'navigation creates no remote session');
        } finally { await context.close(); }
      });
    }
  }
});
