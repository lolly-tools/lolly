// SPDX-License-Identifier: MPL-2.0
/**
 * Browse-view top clearance across Duo cover display, Display Zoom, Dynamic Type,
 * unfolded Duo, iPhone and desktop postures.
 *
 * Ensures the floating brand wordmark, top view-toggle capsule and top-right
 * action cluster never collide with the first section ("Your uploads" in Assets,
 * the root toolbar in Projects, or the masonry grid in Tools and Utilities) at
 * scroll position zero, while keeping standard phone and desktop spacing compact.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { ViteDevServer } from 'vite';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';

interface PostureCase {
  id: string;
  width: number;
  height: number;
  safeTop: number;
  safeLeft: number;
  safeRight: number;
  osFs: number;
  iosLargeType: boolean;
  appleGlass: boolean;
}

const POSTURES: readonly PostureCase[] = [
  { id: 'duo-cover', width: 678, height: 466, safeTop: 25, safeLeft: 85, safeRight: 0, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'duo-cover-zoom-580', width: 580, height: 398, safeTop: 25, safeLeft: 85, safeRight: 0, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'duo-cover-zoom-641', width: 641, height: 440, safeTop: 25, safeLeft: 85, safeRight: 0, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'duo-cover-140', width: 678, height: 466, safeTop: 25, safeLeft: 85, safeRight: 0, osFs: 1.4, iosLargeType: false, appleGlass: true },
  { id: 'duo-cover-200', width: 678, height: 466, safeTop: 25, safeLeft: 85, safeRight: 0, osFs: 2, iosLargeType: true, appleGlass: true },
  { id: 'duo-unfolded-951', width: 951, height: 669, safeTop: 24, safeLeft: 0, safeRight: 84, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'duo-unfolded-669', width: 669, height: 951, safeTop: 24, safeLeft: 0, safeRight: 84, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'iphone-390', width: 390, height: 844, safeTop: 59, safeLeft: 0, safeRight: 0, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'iphone-320', width: 320, height: 568, safeTop: 20, safeLeft: 0, safeRight: 0, osFs: 1, iosLargeType: false, appleGlass: true },
  { id: 'desktop-1280', width: 1280, height: 800, safeTop: 0, safeLeft: 0, safeRight: 0, osFs: 1, iosLargeType: false, appleGlass: false },
];

test('Assets and Projects clear the floating wordmark and top navigation across Duo cover, phone and desktop postures', { timeout: 120_000 }, async (t) => {
  let server: ViteDevServer | undefined;
  t.after(async () => {
    await closeBrowser();
    await server?.close();
  });

  let origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;
  if (!origin) {
    const { createServer } = await import('vite');
    server = await createServer({
      root: fileURLToPath(new URL('../shells/web', import.meta.url)),
      server: { host: '127.0.0.1', port: 0 },
      logLevel: 'error',
    });
    await server.listen();
    origin = server.resolvedUrls!.local[0]!;
  }
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));

  const browser = await getBrowser({ graphics: 'auto' });
  const touchContext = await browser.newContext({
    viewport: { width: 678, height: 466 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const desktopContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    isMobile: false,
    hasTouch: false,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  try {
    const seed = () => {
      try {
        localStorage.setItem('lolly-theme', 'brand');
        localStorage.setItem('lolly-welcome-seen', '1');
        localStorage.setItem('lolly-welcome-dismissed', '1');
        localStorage.setItem('lolly-privacy-dismissed', '1');
        localStorage.setItem('lolly-privacy-ack', '1');
        localStorage.setItem('lolly-personalize-dismissed', '1');
      } catch {
        /* about:blank before navigation */
      }
    };
  await touchContext.addInitScript(seed);
  await desktopContext.addInitScript(seed);

  const touchPage = await touchContext.newPage();
  const desktopPage = await desktopContext.newPage();

  const applyPosture = async (p: PostureCase) => {
    const page = p.id === 'desktop-1280' ? desktopPage : touchPage;
    await page.setViewportSize({ width: p.width, height: p.height });
    await page.evaluate((cfg) => {
      const root = document.documentElement;
      root.dataset.theme = 'brand';
      if (cfg.appleGlass) root.dataset.appleGlass = '1';
      else delete root.dataset.appleGlass;
      root.style.setProperty('--safe-top-fb', `${cfg.safeTop}px`);
      root.style.setProperty('--safe-left-fb', `${cfg.safeLeft}px`);
      root.style.setProperty('--safe-right-fb', `${cfg.safeRight}px`);
      if (cfg.osFs !== 1) root.style.setProperty('--a11y-os-fs', String(cfg.osFs));
      else root.style.removeProperty('--a11y-os-fs');
      root.toggleAttribute('data-ios-large-type', cfg.iosLargeType);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, p);
    return page;
  };

  // Check Assets (#/a) across every posture.
  await touchPage.goto(`${origin}/#/a`, { waitUntil: 'domcontentloaded' });
  await touchPage.locator('.cat-group--uploads .cat-group-head').waitFor();
  await touchPage.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>('.mobile-brand-logo-img--base');
    return Boolean(img?.complete && img.naturalWidth > 0);
  });

  await desktopPage.goto(`${origin}/#/a`, { waitUntil: 'domcontentloaded' });
  await desktopPage.locator('.cat-group--uploads .cat-group-head').waitFor();
  await desktopPage.waitForFunction(() => {
    const img = document.querySelector<HTMLImageElement>('.mobile-brand-logo-img--base');
    return Boolean(img?.complete && img.naturalWidth > 0);
  });

  for (const p of POSTURES) {
    const page = await applyPosture(p);
    const measured = await page.evaluate(() => {
      const rect = (sel: string) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null;
      };
      const topbar = rect('.gallery-topbar');
      const logoSlot = rect('.gallery-topbar > .mobile-brand-logo');
      const logoImg = rect('.mobile-brand-logo-img--base');
      const navPill = rect('.gallery-topbar .view-toggle');
      const topRight = rect('.gallery-topbar .gallery-topright');
      const topbarBottom = Math.max(logoSlot?.bottom ?? 0, logoImg?.bottom ?? 0, navPill?.bottom ?? 0, topRight?.bottom ?? 0);
      const headBox = rect('.cat-group--uploads .cat-group-head')!;
      const headTitle = rect('.cat-group--uploads .cat-group-title')!;
      return {
        topbarTop: topbar?.top ?? logoSlot?.top ?? 0,
        topbarBottom,
        logoImgBottom: logoImg?.bottom ?? null,
        headBoxTop: headBox.top,
        headTitleTop: headTitle.top,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

    assert.equal(measured.overflowX, false, `${p.id} Assets has no horizontal overflow`);
    assert.ok(
      measured.headBoxTop - measured.topbarBottom >= 6,
      `${p.id} Assets section box clears the top bar (headBoxTop=${measured.headBoxTop}, topbarBottom=${measured.topbarBottom})`,
    );
    assert.ok(
      measured.headBoxTop - measured.topbarBottom <= 36,
      `${p.id} Assets leaves no excessive dead space below the top bar (gap=${measured.headBoxTop - measured.topbarBottom})`,
    );
    if (measured.logoImgBottom !== null && !p.iosLargeType) {
      assert.ok(
        measured.headTitleTop - measured.logoImgBottom >= 18,
        `${p.id} Assets "Your uploads" title clears the Lolly wordmark (titleTop=${measured.headTitleTop}, logoBottom=${measured.logoImgBottom})`,
      );
    }
    if (p.iosLargeType) {
      assert.ok(measured.topbarTop <= p.safeTop + 16, `${p.id} in-flow top bar does not double-stack top padding (topbarTop=${measured.topbarTop})`);
    }
  }

  // Collapsed "Your uploads" pill on Duo cover stays below every floating top-bar control.
  {
    const duoCover = POSTURES[0]!;
    const page = await applyPosture(duoCover);
    const toggle = page.locator('.cat-group--uploads .cat-group-head');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    const collapsedGap = await page.evaluate(() => {
      const controls = [...document.querySelectorAll('.gallery-topbar > .mobile-brand-logo, .gallery-topbar .view-toggle, .gallery-topbar .gallery-topright')]
        .map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
      const topbarBottom = Math.max(...controls.map(r => r.bottom));
      const pill = document.querySelector('.cat-group--uploads .cat-group-head')!.getBoundingClientRect();
      return pill.top - topbarBottom;
    });
    assert.ok(collapsedGap >= 6, `collapsed "Your uploads" pill clears the floating top bar on Duo cover (gap=${collapsedGap})`);
    await toggle.click();
  }

  // Projects (#/p) and Utilities (#/u) on Duo cover also clear the floating top bar without overflow.
  for (const [route, readySel] of [['#/p', '.projects-roothead'], ['#/u', '.tool-masonry .gtile']] as const) {
    await touchPage.goto(`${origin}/${route}`, { waitUntil: 'domcontentloaded' });
    await touchPage.locator(readySel).first().waitFor();
    const duoCover = POSTURES[0]!;
    await applyPosture(duoCover);
    const check = await touchPage.evaluate((sel) => {
      const controls = [...document.querySelectorAll('.gallery-topbar > .mobile-brand-logo, .gallery-topbar .view-toggle, .gallery-topbar .gallery-topright')]
        .map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
      const topbarBottom = Math.max(...controls.map(r => r.bottom));
      const first = (document.querySelector('.featured-mount .featured') ?? document.querySelector(sel))!.getBoundingClientRect();
      return {
        gap: first.top - topbarBottom,
        isFeaturedHero: Boolean(document.querySelector('.featured-mount .featured')),
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    }, readySel);
    assert.equal(check.overflowX, false, `${route} on Duo cover has no horizontal overflow`);
    if (!check.isFeaturedHero) {
      assert.ok(check.gap >= 8, `${route} on Duo cover clears the floating top bar (gap=${check.gap})`);
    }
  }
  } finally {
    await touchContext.close();
    await desktopContext.close();
  }
});
