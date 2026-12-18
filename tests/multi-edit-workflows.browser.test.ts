// SPDX-License-Identifier: MPL-2.0
/**
 * End-to-end Playwright workflow tests for `#/multi` Multi-edit and `#/batch` -> `#/multi`:
 *  1. Click-to-focus on a variation card's rendered headline/price/logo (both Design
 *     `__designTool` named fields and annotated tool inputs), live preview updates,
 *     inner-SVG aspect protection, and `Alt+ArrowDown` / `Alt+ArrowUp` cross-variation focus jump.
 *  2. Multi-page `deck-studio` and multi-frame `design` variations rendering unclipped
 *     pages and flipping per-card and in sync via the `.me-gridbar` page stepper.
 *  3. Moving content (`@keyframes` and timed sequence layers) pausing and scrubbing
 *     in sync across variations.
 */
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import type { Browser, BrowserContext } from 'playwright-core';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP =
  process.env.LOLLY_BROWSER_CHANNEL || process.env.LOLLY_BROWSER_PATH || existsSync(chromium.executablePath())
    ? false
    : 'Install Playwright Chromium.';

async function findFreePort(preferred = 5189): Promise<number> {
  const tryPort = (port: number): Promise<number> =>
    new Promise((resolve, reject) => {
      const srv = createServer();
      srv.unref();
      srv.on('error', reject);
      srv.listen(port, '127.0.0.1', () => {
        const addr = srv.address();
        const bound = typeof addr === 'object' && addr ? addr.port : port;
        srv.close(() => resolve(bound));
      });
    });

  for (const candidate of [preferred, preferred + 1, preferred + 2, 0]) {
    if (candidate === 5173) continue;
    try {
      const found = await tryPort(candidate);
      if (found !== 5173) return found;
    } catch {
      /* port in use, try next */
    }
  }
  return tryPort(0);
}

async function waitUntil(
  predicate: () => Promise<boolean>,
  timeoutMs: number,
  label: string,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

describe('multi-edit interactive, multi-page, and moving workflows', { skip: SKIP, timeout: 180_000 }, () => {
  let viteProc: ChildProcess | null = null;
  let baseUrl = '';
  let browser: Browser | null = null;

  before(async () => {
    const externalUrl =
      process.env.LOLLY_BULK_EDITOR_TEST_URL ||
      process.env.LOLLY_EXPORT_TEST_URL ||
      process.env.LOLLY_DESIGN_TEST_URL;
    if (externalUrl) {
      baseUrl = externalUrl.replace(/\/$/, '');
    } else {
      const port = await findFreePort(5189);
      assert.notEqual(port, 5173, 'must never touch port 5173');
      baseUrl = `http://127.0.0.1:${port}`;
      viteProc = spawn(
        process.execPath,
        [
          join(ROOT, 'node_modules', '.bin', 'vite'),
          '--host',
          '127.0.0.1',
          '--port',
          String(port),
          '--strictPort',
          '--bypass-lock',
        ],
        {
          cwd: join(ROOT, 'shells', 'web'),
          stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env },
        },
      );
      await waitUntil(
        async () => {
          try {
            const res = await fetch(`${baseUrl}/`);
            return res.ok;
          } catch {
            return false;
          }
        },
        60_000,
        `Vite server on ${baseUrl}`,
      );
    }
    browser = await getBrowser();
  });

  after(async () => {
    await closeBrowser();
    browser = null;
    if (viteProc) {
      try {
        viteProc.kill('SIGTERM');
      } catch {
        /* already exited */
      }
      viteProc = null;
    }
  });

  async function createCleanContext(): Promise<BrowserContext> {
    const context = await browser!.newContext({
      viewport: { width: 1440, height: 960 },
    });
    await context.addInitScript(() => {
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) {
        localStorage.setItem(key, '1');
      }
    });
    return context;
  }

  it('click-to-focus resolves Design headline/price/logo named fields, updates live preview, and jumps across variations via Alt+ArrowDown', async () => {
    const context = await createCleanContext();
    const page = await context.newPage();
    page.on('pageerror', (err) => console.error('[browser pageerror]', err.message));
    try {
      await gotoSettled(page, `${baseUrl}/#/p`);

      // Seed 2 localized Design sessions with __designTool named fields (headline, price, partnerLogo)
      // plus 1 quote-card session to verify inner-SVG icons never collapse stage aspect ratio.
      await page.evaluate(async () => {
        const hostPath = '/src/lib/host-ref.ts';
        const bridgePath = '/src/bridge/index.ts';
        const host = (await import(hostPath)).getHostRef() ?? (await (await import(bridgePath)).createBridge());
        const makeDraft = () => ({
          schemaVersion: 1,
          id: 'localized-offer',
          name: 'Localized Offer',
          version: '1.0.0',
          presentation: 'sidebar',
          formats: ['png', 'svg'],
          defaultVariant: 'board',
          variants: [{ id: 'board', label: 'Offer', width: 1200, height: 630, background: '#ffffff', boxes: [] }],
          inputs: [
            {
              input: { id: 'headline', label: 'Headline', type: 'text', default: 'Cloud Native Summit' },
              targets: [{ variantId: 'board', layerId: 'headline-layer', property: 'text' }],
            },
            {
              input: { id: 'price', label: 'Price', type: 'text', default: '$49' },
              targets: [{ variantId: 'board', layerId: 'price-layer', property: 'text' }],
            },
            {
              input: { id: 'partnerLogo', label: 'Partner Logo', type: 'text', default: 'ACME Partner' },
              targets: [{ variantId: 'board', layerId: 'logo-layer', property: 'text' }],
            },
          ],
          choices: [],
          recipes: [],
        });

        const makeBoxes = (headline: string, price: string, logo: string) => [
          { id: 'board', kind: 'frame', order: 0, x: 0, y: 0, w: 1200, h: 630, bg: '#ffffff' },
          { id: 'headline-layer', kind: 'text', frame: 'board', x: 60, y: 60, w: 900, h: 120, text: headline, fontSize: 56, fg: '#111111' },
          { id: 'price-layer', kind: 'text', frame: 'board', x: 60, y: 240, w: 420, h: 100, text: price, fontSize: 44, fg: '#0c322c' },
          { id: 'logo-layer', kind: 'text', frame: 'board', x: 60, y: 420, w: 420, h: 90, text: logo, fontSize: 32, fg: '#333333' },
        ];

        await host.state.save('design:loc-en', {
          __toolId: 'design',
          __label: 'Offer (EN)',
          __designTool: makeDraft(),
          boxes: makeBoxes('Cloud Native Summit', '$49', 'ACME Partner'),
        });
        await host.state.save('design:loc-de', {
          __toolId: 'design',
          __label: 'Offer (DE)',
          __designTool: makeDraft(),
          boxes: makeBoxes('Cloud Native Gipfel', '45 EUR', 'Nordlicht Partner'),
        });
        await host.state.save('quote-card:loc-fr', {
          __toolId: 'quote-card',
          __label: 'Quote (FR)',
          quote: 'Construire ensemble',
          name: 'Claire Martin',
          role: 'Architecte',
        });
      });

      await gotoSettled(
        page,
        `${baseUrl}/?open=1#/multi?s=${encodeURIComponent('design:loc-en')},${encodeURIComponent('design:loc-de')},${encodeURIComponent('quote-card:loc-fr')}`,
      );

      // Wait for all 3 variation canvases to hydrate
      await page.waitForSelector('#me-c0 [data-box-id="price-layer"]', { timeout: 30_000 });
      await page.waitForSelector('#me-c1 [data-box-id="price-layer"]', { timeout: 30_000 });
      await page.waitForSelector('#me-c2 [data-canvas-input="name"]', { timeout: 30_000 });

      // Verify quote-card's inner 48x36 quotation-mark SVG did NOT hijack its .me-stage aspect ratio (1600/1200 = 1.333)!
      const quoteStageBox = await page.locator('[data-me-cell="2"] .me-stage').boundingBox();
      assert.ok(quoteStageBox && quoteStageBox.width > 150);
      const quoteRatio = quoteStageBox.width / quoteStageBox.height;
      assert.ok(quoteRatio > 1.25 && quoteRatio < 1.45, `expected ~1600/1200 aspect, got ${quoteRatio}`);

      // Click directly on EN card's rendered price layer -> opens card 0 and focuses card 0's Price input!
      await page.locator('#me-c0 [data-box-id="price-layer"]').click();
      await page.waitForFunction(() => {
        const card = document.querySelector<HTMLDetailsElement>('details[data-me-card="0"]');
        const active = document.activeElement as HTMLElement | null;
        return Boolean(
          card?.open &&
            active &&
            card.contains(active) &&
            active.closest('[data-design-field-id="price"]'),
        );
      });

      // Edit EN price and verify live preview updates immediately
      await page.keyboard.type('$59');
      await page.waitForFunction(
        () => document.querySelector('#me-c0 [data-box-id="price-layer"]')?.textContent?.includes('$59'),
      );

      // Press Alt+ArrowDown -> opens DE card (variation 1) and focuses DE's exact same Price field!
      await page.keyboard.press('Alt+ArrowDown');
      await page.waitForFunction(() => {
        const card1 = document.querySelector<HTMLDetailsElement>('details[data-me-card="1"]');
        const active = document.activeElement as HTMLElement | null;
        return Boolean(
          card1?.open &&
            active &&
            card1.contains(active) &&
            active.closest('[data-design-field-id="price"]'),
        );
      });

      // Update DE price and verify DE preview updates while EN stays '$59'
      await page.keyboard.type('55 EUR');
      await page.waitForFunction(
        () =>
          document.querySelector('#me-c1 [data-box-id="price-layer"]')?.textContent?.includes('55 EUR') &&
          document.querySelector('#me-c0 [data-box-id="price-layer"]')?.textContent?.includes('$59'),
      );

      // Click on DE card's Partner Logo layer -> focuses partnerLogo named field on card 1
      await page.locator('#me-c1 [data-box-id="logo-layer"]').click();
      await page.waitForFunction(() => {
        const card1 = document.querySelector<HTMLDetailsElement>('details[data-me-card="1"]');
        const active = document.activeElement as HTMLElement | null;
        return Boolean(
          card1?.open &&
            active &&
            card1.contains(active) &&
            active.closest('[data-design-field-id="partnerLogo"]'),
        );
      });

      // Click on Quote card's annotated {{name}} span -> opens card 2 and focuses [data-input-id="name"]
      await page.locator('#me-c2 [data-canvas-input="name"]').click();
      await page.waitForFunction(() => {
        const card2 = document.querySelector<HTMLDetailsElement>('details[data-me-card="2"]');
        const active = document.activeElement as HTMLElement | null;
        return Boolean(
          card2?.open &&
            active &&
            card2.contains(active) &&
            active.getAttribute('data-input-id') === 'name',
        );
      });
    } finally {
      await context.close();
    }
  });

  it('renders unclipped multi-frame Design artboards and multi-page decks and flips pages per-card and in sync', async () => {
    const context = await createCleanContext();
    const page = await context.newPage();
    try {
      await gotoSettled(page, `${baseUrl}/#/p`);

      await page.evaluate(async () => {
        const hostPath = '/src/lib/host-ref.ts';
        const bridgePath = '/src/bridge/index.ts';
        const host = (await import(hostPath)).getHostRef() ?? (await (await import(bridgePath)).createBridge());

        // Multi-frame Design session: Frame 1 is landscape 1200x600 at (0,0);
        // Frame 2 is portrait 1080x1920 placed off-origin at (1600, 300)!
        await host.state.save('design:frames-a', {
          __toolId: 'design',
          __label: 'Campaign Frames EN',
          boxes: [
            { id: 'f1', kind: 'frame', order: 0, x: 0, y: 0, w: 1200, h: 600, bg: '#ffffff' },
            { id: 't1', kind: 'text', frame: 'f1', x: 50, y: 50, w: 800, h: 120, text: 'EN Frame One', size: 48, fg: '#111111' },
            { id: 'f2', kind: 'frame', order: 1, x: 1600, y: 300, w: 1080, h: 1920, bg: '#eef4f2' },
            { id: 't2', kind: 'text', frame: 'f2', x: 1660, y: 420, w: 800, h: 160, text: 'EN Story Two', size: 64, fg: '#0c322c' },
          ],
        });

        // Multi-page Deck Studio session with 2 slides
        await host.state.save('deck-studio:deck-b', {
          __toolId: 'deck-studio',
          __label: 'Pitch Deck DE',
          deck: [
            { layout: 'title', heading: 'Willkommen Folie 1', subtitle: 'Uberblick' },
            { layout: 'title', heading: 'Preise Folie 2', subtitle: 'Details' },
          ],
        });
      });

      await gotoSettled(
        page,
        `${baseUrl}/?open=2#/multi?s=${encodeURIComponent('design:frames-a')},${encodeURIComponent('deck-studio:deck-b')}`,
      );

      await page.waitForSelector('#me-c0 .lolly-frame-page', { timeout: 30_000 });
      await page.waitForSelector('#me-c1 .ds-slide[data-pdf-page]', { timeout: 30_000 });

      // Synced page bar is visible in .me-gridbar showing "1 / 2"
      const syncBar = page.locator('[data-me-page-bar]');
      await syncBar.waitFor({ state: 'visible' });
      assert.equal(await syncBar.locator('[data-me-sync-page-read]').textContent(), '1 / 2');

      // Card 0 starts on landscape Frame 1 (1200x600 => width > height)
      const stage0Page1 = await page.locator('[data-me-cell="0"] .me-stage').boundingBox();
      assert.ok(stage0Page1 && stage0Page1.width > stage0Page1.height * 1.8);

      // Click synced gridbar Next Page (`›`) -> flips BOTH cards to page 2!
      await syncBar.locator('[data-me-sync-page-dir="1"]').click();
      assert.equal(await syncBar.locator('[data-me-sync-page-read]').textContent(), '2 / 2');

      // Card 0 reframes to portrait Frame 2 (1080x1920 => height > width) and EN Story Two sits inside stage bounds!
      await page.waitForFunction(() => {
        const st = document.querySelector<HTMLElement>('[data-me-cell="0"] .me-stage');
        if (!st) return false;
        const r = st.getBoundingClientRect();
        return r.height > r.width * 1.5;
      });

      const storyInsideStage = await page.evaluate(() => {
        const st = document.querySelector<HTMLElement>('[data-me-cell="0"] .me-stage')!.getBoundingClientRect();
        const box = document.querySelector<HTMLElement>('#me-c0 [data-box-id="t2"]')!.getBoundingClientRect();
        return (
          box.width > 10 &&
          box.left >= st.left - 2 &&
          box.right <= st.right + 2 &&
          box.top >= st.top - 2 &&
          box.bottom <= st.bottom + 2
        );
      });
      assert.equal(storyInsideStage, true, 'off-origin Frame 2 content must be framed inside .me-stage');

      // Card 1 (deck-studio) hides slide 0 and displays slide 1 ("Preise Folie 2")
      const deckSlideStates = await page.evaluate(() => {
        const slides = [...document.querySelectorAll<HTMLElement>('#me-c1 [data-pdf-page]')];
        return slides.map((s) => ({
          hidden: s.getAttribute('data-me-page-hidden') === '1',
          display: getComputedStyle(s).display,
          text: s.textContent ?? '',
        }));
      });
      assert.equal(deckSlideStates.length, 2);
      assert.equal(deckSlideStates[0]!.display, 'none');
      assert.notEqual(deckSlideStates[1]!.display, 'none');
      assert.match(deckSlideStates[1]!.text, /Preise Folie 2/);

      // Per-card page stepper on card 1 flips card 1 back to 1 / 2 independently
      await page.locator('[data-me-card-pages="1"] [data-me-page-dir="-1"]').click();
      assert.equal(
        await page.locator('[data-me-card-pages="1"] [data-me-page-read]').textContent(),
        '1 / 2',
      );
      assert.equal(
        await page.locator('[data-me-card-pages="0"] [data-me-page-read]').textContent(),
        '2 / 2',
      );
    } finally {
      await context.close();
    }
  });

  it('pauses and scrubs moving sequence and @keyframes content in sync across variations', async () => {
    const context = await createCleanContext();
    const page = await context.newPage();
    try {
      await gotoSettled(page, `${baseUrl}/#/p`);

      await page.evaluate(async () => {
        const hostPath = '/src/lib/host-ref.ts';
        const bridgePath = '/src/bridge/index.ts';
        const host = (await import(hostPath)).getHostRef() ?? (await (await import(bridgePath)).createBridge());

        const animCss =
          '@keyframes meSpinTest { from { transform: rotate(0deg); } to { transform: rotate(360deg); } } .lolly-box { animation: meSpinTest 4s linear infinite; }';

        for (const [slot, label, lateText] of [
          ['design:mot-en', 'Motion EN', 'Late Offer EN'],
          ['design:mot-de', 'Motion DE', 'Spates Angebot DE'],
        ] as const) {
          await host.state.save(slot, {
            __toolId: 'design',
            __label: label,
            customCss: animCss,
            boxes: [
              {
                id: 'intro-box',
                kind: 'text',
                x: 80,
                y: 80,
                w: 600,
                h: 120,
                text: 'Intro 0-2s',
                fontSize: 44,
                fg: '#111111',
                start: 0,
                dur: 2,
              },
              {
                id: 'late-box',
                kind: 'text',
                x: 80,
                y: 260,
                w: 600,
                h: 120,
                text: lateText,
                fontSize: 44,
                fg: '#0c322c',
                start: 2,
                dur: 2,
              },
            ],
          });
        }
      });

      await gotoSettled(
        page,
        `${baseUrl}/?open=3#/multi?s=${encodeURIComponent('design:mot-en')},${encodeURIComponent('design:mot-de')}`,
      );

      await page.waitForSelector('#me-c0 [data-box-id="intro-box"]', { timeout: 30_000 });
      await page.waitForSelector('#me-c1 [data-box-id="intro-box"]', { timeout: 30_000 });

      const motionBar = page.locator('[data-me-motion-bar]');
      await motionBar.waitFor({ state: 'visible' });
      const toggleBtn = motionBar.locator('[data-me-motion-toggle]');
      const scrubber = motionBar.locator('input[data-me-motion-scrub]');
      await scrubber.waitFor({ state: 'visible' });

      // Click Pause toggle -> marks .me-grid.is-motion-paused and pauses CSS animations
      await toggleBtn.click();
      assert.equal(await toggleBtn.getAttribute('aria-pressed'), 'true');
      const isPausedState = await page.evaluate(() => {
        const grid = document.querySelector('[data-me-grid]');
        const box = document.querySelector<HTMLElement>('#me-c0 [data-box-id="intro-box"]');
        return {
          gridPaused: grid?.classList.contains('is-motion-paused') ?? false,
          playState: box ? getComputedStyle(box).animationPlayState : '',
        };
      });
      assert.equal(isPausedState.gridPaused, true);
      assert.equal(isPausedState.playState, 'paused');

      // Scrub to 500ms -> intro-box (0..2000ms) active, late-box (2000..4000ms) hidden (.seq-off) on BOTH variations
      await scrubber.evaluate((el: HTMLInputElement) => {
        el.value = '500';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const at500 = await page.evaluate(() => ({
        c0IntroOff: document.querySelector('#me-c0 [data-box-id="intro-box"]')?.classList.contains('seq-off'),
        c0LateOff: document.querySelector('#me-c0 [data-box-id="late-box"]')?.classList.contains('seq-off'),
        c1IntroOff: document.querySelector('#me-c1 [data-box-id="intro-box"]')?.classList.contains('seq-off'),
        c1LateOff: document.querySelector('#me-c1 [data-box-id="late-box"]')?.classList.contains('seq-off'),
      }));
      assert.deepEqual(at500, {
        c0IntroOff: false,
        c0LateOff: true,
        c1IntroOff: false,
        c1LateOff: true,
      });

      // Scrub to 2800ms -> intro-box hidden (.seq-off), late-box visible on BOTH variations in sync!
      await scrubber.evaluate((el: HTMLInputElement) => {
        el.value = '2800';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const at2800 = await page.evaluate(() => ({
        c0IntroOff: document.querySelector('#me-c0 [data-box-id="intro-box"]')?.classList.contains('seq-off'),
        c0LateOff: document.querySelector('#me-c0 [data-box-id="late-box"]')?.classList.contains('seq-off'),
        c1IntroOff: document.querySelector('#me-c1 [data-box-id="intro-box"]')?.classList.contains('seq-off'),
        c1LateOff: document.querySelector('#me-c1 [data-box-id="late-box"]')?.classList.contains('seq-off'),
      }));
      assert.deepEqual(at2800, {
        c0IntroOff: true,
        c0LateOff: false,
        c1IntroOff: true,
        c1LateOff: false,
      });
    } finally {
      await context.close();
    }
  });
});
