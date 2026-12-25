// SPDX-License-Identifier: MPL-2.0
/**
 * Interactive performance heuristics across the web shell:
 *   LOLLY_IMPORT_TEST_URL=http://127.0.0.1:5187 LOLLY_WEBGPU_TEST_ADAPTER=swiftshader \
 *     node --import ./tests/browser-gpu.ts --test tests/interactive-perf-heuristics.browser.test.ts
 */
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import type { Page } from 'playwright';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;
const options = {
  skip: origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell',
  timeout: 120_000,
};

after(async () => {
  await closeBrowser();
});

async function prepareShellPage(page: Page): Promise<void> {
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin!).hostname));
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
}

async function waitForRouteMounted(page: Page, selector: string): Promise<void> {
  await page.locator(selector).first().waitFor({ state: 'attached', timeout: 30_000 });
  await page.waitForFunction(() => {
    const view = document.getElementById('view');
    return Boolean(view && !view.hasAttribute('data-route-mounting'));
  }, { timeout: 30_000 });
}

test('Assets defers collapsed Swatches and Fonts DOM until expanded, keeping warm view switches fast', options, async (t) => {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    await prepareShellPage(page);

    await page.goto(`${origin}/#/tools`, { waitUntil: 'domcontentloaded' });
    await waitForRouteMounted(page, '#view .tool-masonry .gtile');

    // Warm up Projects, Utilities, and Assets once so Vite transforms their modules before measuring warm switches.
    await page.evaluate(() => { window.location.hash = '#/p'; });
    await waitForRouteMounted(page, '#view .projects, #view .folder-tile');
    await page.evaluate(() => { window.location.hash = '#/u'; });
    await waitForRouteMounted(page, '#view .tool-masonry .gtile');
    await page.evaluate(() => { window.location.hash = '#/a'; });
    await waitForRouteMounted(page, '#view .catalog .cat-group');

    const deferredState = await page.evaluate(() => {
      const swatches = document.querySelector<HTMLElement>('.cat-group[data-group="swatches"]');
      const fonts = document.querySelector<HTMLElement>('.cat-group[data-group="fonts"]');
      return {
        swatchesPresent: Boolean(swatches),
        swatchesCollapsed: Boolean(swatches?.classList.contains('is-collapsed')),
        swatchesDeferred: Boolean(swatches?.querySelector('[data-cat-deferred]')),
        swatchTilesBefore: swatches?.querySelectorAll('.cat-swatch-tile').length ?? 0,
        fontsPresent: Boolean(fonts),
        fontsCollapsed: Boolean(fonts?.classList.contains('is-collapsed')),
        fontsDeferred: Boolean(fonts?.querySelector('[data-cat-deferred]')),
        fontCardsBefore: fonts?.querySelectorAll('.cat-font').length ?? 0,
      };
    });

    if (deferredState.swatchesPresent) {
      assert.equal(deferredState.swatchesCollapsed, true, 'Swatches starts collapsed on first visit');
      assert.equal(deferredState.swatchesDeferred, true, 'Collapsed Swatches keeps a deferred body placeholder');
      assert.equal(deferredState.swatchTilesBefore, 0, 'Collapsed Swatches builds zero swatch tiles on Assets open');

      // Expanding Swatches hydrates its cards in place.
      await page.locator('.cat-group[data-group="swatches"] [data-cat-toggle="swatches"]').click();
      const expandedSwatches = await page.evaluate(() => {
        const swatches = document.querySelector<HTMLElement>('.cat-group[data-group="swatches"]');
        return {
          deferredLeft: Boolean(swatches?.querySelector('[data-cat-deferred]')),
          swatchTilesAfter: swatches?.querySelectorAll('.cat-swatch-tile').length ?? 0,
        };
      });
      assert.equal(expandedSwatches.deferredLeft, false, 'Deferred placeholder is removed on expand');
      assert.ok(expandedSwatches.swatchTilesAfter > 0, 'Expanding Swatches renders the brand swatch cards');

      // Re-collapse Swatches so warm view transitions reflect the default collapsed reference state.
      await page.locator('.cat-group[data-group="swatches"] [data-cat-toggle="swatches"]').click();
    }
    if (deferredState.fontsPresent && deferredState.fontsCollapsed) {
      assert.equal(deferredState.fontsDeferred, true, 'Collapsed Fonts keeps a deferred body placeholder');
      assert.equal(deferredState.fontCardsBefore, 0, 'Collapsed Fonts builds zero font cards on Assets open');
    }

    const switchMs: Record<string, number> = {};
    for (const [label, hash, readySel] of [
      ['toProjects', '#/p', '#view .projects, #view .folder-tile'],
      ['toTools', '#/tools', '#view .tool-masonry .gtile'],
      ['toUtilities', '#/u', '#view .tool-masonry .gtile'],
      ['toAssets', '#/a', '#view .catalog .cat-group'],
    ] as const) {
      const elapsed = await page.evaluate(async ({ nextHash, sel }) => {
        const t0 = performance.now();
        window.location.hash = nextHash;
        await new Promise<void>((resolve, reject) => {
          const deadline = performance.now() + 15_000;
          const check = () => {
            const view = document.getElementById('view');
            if (view && !view.hasAttribute('data-route-mounting') && view.querySelector(sel)) {
              requestAnimationFrame(() => resolve());
              return;
            }
            if (performance.now() > deadline) {
              reject(new Error(`Timed out waiting for ${nextHash}`));
              return;
            }
            requestAnimationFrame(check);
          };
          requestAnimationFrame(check);
        });
        return +(performance.now() - t0).toFixed(2);
      }, { nextHash: hash, sel: readySel });
      switchMs[label] = elapsed;
    }
    t.diagnostic(`warm view switches (ms): ${JSON.stringify(switchMs)}`);
    for (const [label, ms] of Object.entries(switchMs)) {
      assert.ok(ms < 10_000, `warm ${label} switch completed without stall (${ms}ms)`);
    }
  } finally {
    await context.close();
  }
});

test('Launcher card drag caches slot geometry across pointermove frames and animates ghost via transform', options, async (t) => {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    await prepareShellPage(page);

    await page.goto(`${origin}/#/tools`, { waitUntil: 'domcontentloaded' });
    await waitForRouteMounted(page, '#view .tool-masonry .gtile[data-launcher-ref]');
    await page.evaluate(() => window.scrollTo(0, 380));
    await page.waitForTimeout(400);

    // The grid can redraw after it mounts, which would leave the pointer pressing a card that
    // has gone. Both boxes are used only once the first card has kept its place, under the
    // pointer's starting point, for five reads in a row.
    const boxes = await page.waitForFunction(() => {
      const cards = [...document.querySelectorAll('#view .tool-masonry .gtile[data-launcher-ref]')];
      if (cards.length < 4) return null;
      const [first, second] = cards.slice(0, 2).map((card) => {
        const { x, y, width, height } = card.getBoundingClientRect();
        return { x, y, width, height };
      });
      if (!first!.width || !first!.height || !second!.width || !second!.height) return null;
      const under = document.elementFromPoint(first!.x + first!.width / 2, first!.y + first!.height / 2);
      const at = JSON.stringify([first, second]);
      const seen = window as unknown as { __cardAt?: { card: Element; at: string; reads: number } };
      const last = seen.__cardAt;
      const reads = last && last.card === cards[0] && last.at === at && last.card.contains(under) ? last.reads + 1 : 1;
      seen.__cardAt = { card: cards[0]!, at, reads };
      return reads >= 5 ? { first: first!, second: second! } : null;
    }, undefined, { timeout: 15_000, polling: 100 });
    const { first: firstBox, second: secondBox } = (await boxes.jsonValue())!;

    const sx = firstBox.x + firstBox.width * 0.5;
    const sy = firstBox.y + firstBox.height * 0.5;
    // Stay inside the center dwell zone of card 1 so no reorder fires during pure pointer-follow steps.
    const ex = secondBox.x + secondBox.width * 0.5;
    const ey = secondBox.y + secondBox.height * 0.5;

    await page.mouse.move(sx, sy);
    await page.evaluate(() => {
      const orig = Element.prototype.getBoundingClientRect;
      let gridTileRectReads = 0;
      (window as unknown as Record<string, unknown>).__restoreRectProbe = () => {
        Element.prototype.getBoundingClientRect = orig;
        return gridTileRectReads;
      };
      Element.prototype.getBoundingClientRect = function (this: Element) {
        if (this.classList?.contains('gtile')) gridTileRectReads += 1;
        return orig.call(this);
      };
    });

    await page.mouse.down();
    const steps = 40;
    let sawTransformGhost = false;
    for (let i = 1; i <= steps; i++) {
      const ratio = i / steps;
      await page.mouse.move(sx + (ex - sx) * ratio, sy + (ey - sy) * ratio);
      if (i === 20) {
        sawTransformGhost = await page.evaluate(() => {
          const ghost = document.querySelector<HTMLElement>('.launcher-drag-ghost');
          return Boolean(ghost?.style.transform.includes('translate3d('));
        });
      }
    }
    const tileCount = await page.evaluate(() => document.querySelectorAll('#view .tool-masonry > .gtile').length);
    const gridTileRectReads = await page.evaluate(() =>
      (window as unknown as { __restoreRectProbe: () => number }).__restoreRectProbe(),
    );
    await page.keyboard.press('Escape');
    await page.mouse.up();

    t.diagnostic(`40-step card drag: ${gridTileRectReads} .gtile rect reads across ${tileCount} cards`);
    assert.equal(sawTransformGhost, true, 'drag ghost uses compositor translate3d transform');
    // Uncached per-move scanning would read tileCount * 40 (e.g. > 1,000 reads).
    // With cached slot geometry, pickup + initial hover reads at most ~2 * tileCount.
    assert.ok(
      gridTileRectReads <= tileCount * 2 + 4,
      `expected cached slot geometry (<= ${tileCount * 2 + 4} reads), got ${gridTileRectReads}`,
    );
  } finally {
    await context.close();
  }
});

test('Cover Flow scrubbing avoids O(clones) nested image measurements in backdrop sampling', options, async (t) => {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    await prepareShellPage(page);

    await page.goto(`${origin}/#/tools`, { waitUntil: 'domcontentloaded' });
    await waitForRouteMounted(page, '#view .tool-masonry .gtile');
    const viewport = page.locator('#view .featured-viewport').first();
    if ((await viewport.count()) === 0) return;
    await page.locator('#view .featured-viewport img').first().waitFor({ state: 'attached', timeout: 15_000 }).catch(() => {});

    const scrubStats = await page.evaluate(async () => {
      const vp = document.querySelector<HTMLElement>('#view .featured-viewport')!;
      const ftileImgs = vp.querySelectorAll('img').length;
      const orig = Element.prototype.getBoundingClientRect;
      let imgRectReads = 0;
      Element.prototype.getBoundingClientRect = function (this: Element) {
        if (this.tagName === 'IMG' && vp.contains(this)) imgRectReads += 1;
        return orig.call(this);
      };
      try {
        const start = vp.scrollLeft;
        for (let i = 1; i <= 30; i++) {
          vp.scrollLeft = start + i * 16;
          vp.dispatchEvent(new Event('scroll'));
          await new Promise((r) => requestAnimationFrame(r));
        }
      } finally {
        Element.prototype.getBoundingClientRect = orig;
      }
      return { ftileImgs, imgRectReads };
    });

    t.diagnostic(`30-frame Cover Flow scrub on 390x844: ${scrubStats.imgRectReads} Cover Flow img rect reads (${scrubStats.ftileImgs} imgs)`);
    // Before deduplicating seenMedia and skipping hidden clones, 30 frames on 390x844
    // performed > 4,500 img getBoundingClientRect reads. Keep a strict ceiling.
    assert.ok(
      scrubStats.imgRectReads <= Math.max(120, scrubStats.ftileImgs * 6),
      `Cover Flow backdrop sampling stayed bounded (${scrubStats.imgRectReads} reads)`,
    );
  } finally {
    await context.close();
  }
});

test('Tool slider and text scrubbing perform zero track or closed-export canvas reflows and zero panel rebuilds', options, async (t) => {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    await prepareShellPage(page);

    await page.goto(`${origin}/#/tool/qr-code`, { waitUntil: 'domcontentloaded' });
    await waitForRouteMounted(page, '#tool-canvas');
    await page.locator('#tool-inputs .custom-slider').first().waitFor({ state: 'attached', timeout: 15_000 });
    await page.waitForTimeout(200);

    const metrics = await page.evaluate(async () => {
      const panel = document.getElementById('tool-inputs')!;
      const canvas = document.getElementById('tool-canvas')!;
      const slider = panel.querySelector<HTMLElement>('.custom-slider')!;
      const track = slider.querySelector<HTMLElement>('.cs-track')!;
      const textInput = panel.querySelector<HTMLInputElement>('input[data-input-id]')!;
      const initialRect = track.getBoundingClientRect();

      let panelRebuilds = 0;
      const mo = new MutationObserver((records) => {
        for (const rec of records) {
          if (rec.target === panel && rec.type === 'childList' && rec.addedNodes.length > 1) {
            panelRebuilds += 1;
          }
        }
      });
      mo.observe(panel, { childList: true });

      const orig = Element.prototype.getBoundingClientRect;
      let trackReadsOnMove = 0;
      let canvasReadsWhileClosed = 0;
      let trackingMoves = false;
      Element.prototype.getBoundingClientRect = function (this: Element) {
        if (trackingMoves && this === track) trackReadsOnMove += 1;
        if (this === canvas) canvasReadsWhileClosed += 1;
        return orig.call(this);
      };

      const stamps: number[] = [];
      let active = true;
      const tick = (ts: number) => {
        if (!active) return;
        stamps.push(ts);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);

      try {
        slider.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
          clientX: initialRect.left + 4,
          clientY: initialRect.top + 4,
        }));
        trackingMoves = true;
        for (let i = 1; i <= 25; i++) {
          const x = initialRect.left + (initialRect.width * i) / 25;
          slider.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            pointerId: 1,
            pointerType: 'mouse',
            clientX: x,
            clientY: initialRect.top + 4,
          }));
          await new Promise((r) => requestAnimationFrame(r));
        }
        trackingMoves = false;
        slider.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
          clientX: initialRect.right - 2,
          clientY: initialRect.top + 4,
        }));

        textInput.focus();
        for (let i = 1; i <= 20; i++) {
          textInput.value = `https://lolly.tools/perf-${i}`;
          textInput.dispatchEvent(new Event('input', { bubbles: true }));
          await new Promise((r) => requestAnimationFrame(r));
        }
      } finally {
        active = false;
        mo.disconnect();
        Element.prototype.getBoundingClientRect = orig;
      }

      const intervals: number[] = [];
      for (let i = 1; i < stamps.length; i++) {
        intervals.push(+(stamps[i]! - stamps[i - 1]!).toFixed(2));
      }
      intervals.sort((a, b) => a - b);
      const p50 = intervals[Math.floor(intervals.length * 0.5)] ?? 0;
      const p95 = intervals[Math.floor(intervals.length * 0.95)] ?? 0;

      return {
        panelRebuilds,
        trackReadsOnMove,
        canvasReadsWhileClosed,
        p50,
        p95,
      };
    });

    t.diagnostic(`qr-code scrub: p50=${metrics.p50}ms p95=${metrics.p95}ms trackReadsOnMove=${metrics.trackReadsOnMove} canvasReadsWhileClosed=${metrics.canvasReadsWhileClosed}`);
    assert.equal(metrics.panelRebuilds, 0, 'sidebar inputs sync in place without rebuilding #tool-inputs');
    assert.equal(metrics.trackReadsOnMove, 0, 'slider caches track geometry on pointerdown with zero per-move reads');
    assert.equal(metrics.canvasReadsWhileClosed, 0, 'closed Export panel performs zero synchronous stageFacts canvas reads during scrubbing');
  } finally {
    await context.close();
  }
});
