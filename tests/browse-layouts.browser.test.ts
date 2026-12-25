// SPDX-License-Identifier: MPL-2.0
/**
 * Browse layouts in the real shell (plan 302, PR 2: Tools and Utilities, Grid and Card).
 *
 * The hard requirement this file exists for: in Card, EVERY card-size step makes the
 * thumbnail bigger, not only the column wider (plan 296's build moved only the column).
 * Around it, the things a layout switch must never break: the tiles are the same
 * nodes after a round trip, a search still hides tools, the selection dot can be hit,
 * nothing overflows the page, the first card row clears the top bar directly with no retired Yours shelf,
 * Compact is shorter and keeps every status badge whole,
 * Compact gives a phone two Grid columns, right-to-left mirrors the dot,
 * large text clips nothing, hidden previews leave the icon in the slot, and "+ New"
 * is quiet until the card is hovered and opens the starting points, never a seeded look.
 *
 * Gated on LOLLY_IMPORT_TEST_URL, the lolly-start dev shell CI's browser shard starts.
 * Locally:  LOLLY_IMPORT_TEST_URL=http://127.0.0.1:<port> LOLLY_BROWSER_CHANNEL=chrome \
 *             node --test tests/browse-layouts.browser.test.ts
 */
import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
import test, { after } from 'node:test';
import { selectBrowseTile } from './helpers/select-browse-tile.ts';
import type { Page } from 'playwright-core';
import { closeBrowser, getBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;
const diag = (...a: unknown[]) => appendFileSync('/tmp/diag.log', a.join(' ') + '\n');
const skip = origin ? false : 'set LOLLY_IMPORT_TEST_URL to a local Vite shell';
// The shared browser outlives every test body, so close it once or the file never exits.
after(() => closeBrowser());

type Box = { x: number; y: number; width: number; height: number };

async function openGallery(page: Page, route: string, seed: Record<string, string> = {}): Promise<void> {
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('browse-test-seeded')) return;
    sessionStorage.setItem('browse-test-seeded', '1');
    for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, seed);
  await page.goto(`${origin}/${route}`, { waitUntil: 'load' });
  await page.locator('.tool-masonry .gtile[data-tool-id]').first().waitFor({ timeout: 60_000 });
  await settled(page);
}

/**
 * Wait until the gallery has stopped redrawing. A cold visit paints from the slim
 * index first and mounts again, with new tile nodes, once the full index arrives
 * (views/gallery.ts, paintedFromSlim), so a test that keeps tile nodes must wait for
 * that second mount and then for one quiet second.
 */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => !!(window as unknown as { __toolIndex?: unknown }).__toolIndex, null, { timeout: 60_000 });
  await page.evaluate(() => new Promise<void>((resolve) => {
    let grid = document.querySelector('.tool-masonry');
    let quiet = 0;
    const observer = new MutationObserver(() => { quiet = 0; });
    const watch = (): void => { observer.disconnect(); if (grid) observer.observe(grid, { childList: true }); };
    watch();
    const started = Date.now();
    const tick = setInterval(() => {
      const now = document.querySelector('.tool-masonry');
      if (now !== grid) { grid = now; watch(); quiet = 0; } else quiet += 100;
      if ((quiet >= 1000 && grid?.querySelector('.gtile[data-tool-id]')) || Date.now() - started > 20_000) {
        clearInterval(tick);
        observer.disconnect();
        resolve();
      }
    }, 100);
  }));
}

/** The live thumbnail slot of a card: its still look, or the icon that stands in. */
const thumbOf = (page: Page, selector: string): Promise<Box> => page.locator(selector).first().evaluate((tile) => {
  const slot = (tile.querySelector(':scope > .gcar') as HTMLElement | null)?.offsetParent
    ? tile.querySelector(':scope > .gcar')! : tile.querySelector('.gtile-cap > .tool-card-icon')!;
  const r = slot.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});

const thumbVars = (page: Page): Promise<{ w: number; h: number }> => page.locator('.tool-masonry').evaluate((grid) => {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--browse-thumb-w);height:var(--browse-thumb-h)';
  grid.append(probe);
  const r = probe.getBoundingClientRect();
  probe.remove();
  return { w: r.width, h: r.height };
});

async function openOptions(page: Page): Promise<void> {
  if (await page.locator('#filter-popover').isHidden()) await page.locator('.gallery-viewopts').click();
  await page.locator('#filter-popover').waitFor({ state: 'visible' });
}

/**
 * Move the card-size slider the way a keyboard user does: Home, then step right.
 *
 * The popover's range input becomes the app's own slider on the first idle moment
 * after load (components/custom-slider.ts, `installRangeUpgrader`), and the upgrade
 * hides the input. On a busy CI runner that moment can come while this function is
 * sending keys; a key aimed at the input then goes to the page and the step never
 * changes. So the keys wait for the slider in its final form.
 */
async function setStep(page: Page, step: number): Promise<void> {
  await openOptions(page);
  await page.locator('#filter-popover .view-options-size .custom-slider[data-cs-for-range]').waitFor();
  const slider = page.locator('#filter-popover').getByRole('slider', { name: 'Card size' });
  await slider.focus();
  await slider.press('Home');
  for (let i = 0; i < step; i++) await slider.press('ArrowRight');
  await page.waitForFunction((want) => (document.querySelector('.tool-masonry')?.getAttribute('data-card-size') ?? '2') === String(want), step);
}

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Tools Card at ${width}px, ${theme}: every card-size step grows the thumbnail, and a switch keeps the tiles`, { skip, timeout: 120_000 }, async (ctx) => {
      const browser = await getBrowser();
      const mobile = width < 640;
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
      try {
        const page = await context.newPage();
        await openGallery(page, '#/', { theme });

        // Grid to Card through the real control: same nodes, attribute flipped in place.
        const before = await page.evaluate(() => {
          const w = window as unknown as { __tiles: Element[] };
          w.__tiles = [...document.querySelectorAll('.tool-masonry .gtile[data-tool-id]')];
          return w.__tiles.length;
        });
        await openOptions(page);
        const stripTiles = page.locator('.featured-mount .ftile');
        const stripCount = await stripTiles.count();
        const favToggle = page.locator('#filter-popover [data-favstrip-toggle]');
        const toggleVisible = await favToggle.isVisible();
        const flipStart = Date.now();
        await page.locator('#filter-popover [data-layout-mode="card"]').click();
        await page.locator('.tool-masonry[data-browse-layout="card"]').waitFor();
        ctx.diagnostic(`Grid to Card switch with ${before} tiles: ${Date.now() - flipStart} ms including the click`);
        assert.equal(await page.evaluate(() => {
          const w = window as unknown as { __tiles: Element[] };
          const now = [...document.querySelectorAll('.tool-masonry .gtile[data-tool-id]')];
          // Tiles inside a group rejoin the list in Card, so the grid's tiles are a subset.
          return now.length >= w.__tiles.length && w.__tiles.every(el => now.includes(el));
        }), true, 'Card draws the same tile nodes; nothing re-rendered');
        assert.match(page.url(), /[?&]layout=card\b/);
        assert.equal(await stripTiles.count(), stripCount, 'switching layout keeps the strip');
        assert.equal(await favToggle.isVisible(), toggleVisible);
        assert.equal(await page.locator('#filter-popover [data-layout-mode="list"]').count(), 1, 'List is available alongside Grid and Card');

        // The requirement: column AND thumbnail grow at every step, for a look and for any icon tile.
        const look = '.tool-masonry .gtile--has-preview:not(.is-filtered)';
        const icon = '.tool-masonry .gtile:not(.gtile--has-preview):not(.is-filtered):not(.gtile--hiddenbox)';
        const hasIconTile = (await page.locator(icon).count()) > 0;
        type StepSizes = { look: Box; icon: Box | null; card: number };
        let last = null as StepSizes | null;
        for (const step of [0, 1, 2, 3, 4]) {
          await setStep(page, step);
          const now: StepSizes = {
            look: await thumbOf(page, look),
            icon: hasIconTile ? await thumbOf(page, icon) : null,
            card: await page.locator(look).first().evaluate(el => el.getBoundingClientRect().width),
          };
          const want = await thumbVars(page);
          const checks: Array<readonly ['look' | 'icon', Box]> = [['look', now.look]];
          if (now.icon) checks.push(['icon', now.icon]);
          for (const [kind, box] of checks) {
            assert.ok(Math.abs(box.width - want.w) <= 1 && Math.abs(box.height - want.h) <= 1,
              `step ${step}: the ${kind} thumbnail is ${box.width}x${box.height}, the step says ${want.w}x${want.h}`);
            if (last) {
              const prev = last[kind];
              if (prev) {
                assert.ok(box.width > prev.width && box.height > prev.height,
                  `step ${step}: the ${kind} thumbnail grew from ${prev.width}x${prev.height} to ${box.width}x${box.height}`);
              }
            }
          }
          if (last && !mobile) assert.ok(now.card >= last.card, `step ${step}: the column does not shrink`);
          last = now;
        }
        await setStep(page, 2);
        await page.keyboard.press('Escape');

        // A touch hold enters selection; its controls then become reachable.
        await selectBrowseTile(page, page.locator(look).first(), mobile);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'no horizontal overflow');
        // Check the thumbnail in the content area above the floating selection toolbar.
        const selectedTile = page.locator(look).first();
        await selectedTile.evaluate(tile => tile.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await selectedTile.locator('.tile-check').click({ trial: true });
        const dotHit = await selectedTile.evaluate((tile) => {
          const dot = tile.querySelector<HTMLElement>('.tile-check')!;
          const thumb = tile.querySelector<HTMLElement>(':scope > .gcar')!.getBoundingClientRect();
          const r = dot.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { hit: !!hit && dot.contains(hit), inside: r.left >= thumb.left - 1 && r.bottom <= thumb.bottom + 1 && r.top >= thumb.top - 1 };
        });
        assert.deepEqual(dotHit, { hit: true, inside: true }, 'the dot is hit-testable on the thumbnail corner');

        // Back to Grid with the same tiles.
        await openOptions(page);
        await page.locator('#filter-popover [data-layout-mode="grid"]').click();
        assert.equal(await page.locator('.tool-masonry').getAttribute('data-browse-layout'), null);
        assert.equal(await page.evaluate(() => {
          const w = window as unknown as { __tiles: Element[] };
          return [...document.querySelectorAll('.tool-masonry .gtile[data-tool-id]')].every(el => w.__tiles.includes(el));
        }), true);
        assert.doesNotMatch(page.url(), /[?&]layout=/, 'Grid leaves the address');
      } finally {
        await context.close();
      }
    });
  }
}

test('Tools Card: search still hides tools, Compact is shorter, RTL mirrors the dot, large text clips nothing', { skip, timeout: 120_000 }, async () => {
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const began = Date.now(); const said = (what: string) => diag('DIAG-NAV', Date.now() - began, new Date().toISOString(), what.slice(0, 200)); page.on('framenavigated', (f) => said('nav ' + f.url())); page.on('console', (m) => { if (/vite|error/i.test(m.type() + m.text())) said(m.text()); });
    await openGallery(page, '#/?layout=card&q=qr');
    const filtered = await page.locator('.tool-masonry .gtile.is-filtered').evaluateAll(els => els.map(el => el.getClientRects().length));
    assert.ok(filtered.length > 0, 'the search filtered something');
    assert.deepEqual([...new Set(filtered)], [0], 'a filtered tool has no box in Card');
    assert.ok(await page.locator('.tool-masonry .gtile:not(.is-filtered)[data-tool-id]').count() > 0);

    await page.goto(`${origin}/#/?layout=card`, { waitUntil: 'load' });
    await page.locator('.tool-masonry[data-browse-layout="card"] .gtile[data-tool-id]').first().waitFor();
    await settled(page);
    const cardHeight = (): Promise<number> => page.locator('.tool-masonry .gtile[data-tool-id]').first().evaluate(el => el.getBoundingClientRect().height);
    const comfortable = await cardHeight();
    await openOptions(page);
    await page.locator('#filter-popover [data-density-mode="compact"]').click();
    assert.equal(await page.locator('.tool-masonry').getAttribute('data-browse-density'), 'compact');
    assert.ok(await cardHeight() < comfortable, 'Compact cards are shorter');
    // The detail line leads with the status badge; the description gives way, never the
    // badge ("Experimental" is what says exports carry a watermark). "Community" alone is
    // left to Grid's picture and the About dialog, so a row spends the line on the text.
    const statuses = page.locator('.tool-masonry .gtile:not(.is-filtered)[data-tool-id] .gtile-meta > .gtile-status');
    const badges = await statuses.evaluateAll(els => els.filter(el => el.getClientRects().length > 0).map((el) => {
      const meta = el.parentElement!.getBoundingClientRect(), b = el.querySelector('.badge')!.getBoundingClientRect();
      return b.width > 0 && b.left >= meta.left - 1 && b.right <= meta.right + 1 && el.scrollWidth <= el.clientWidth + 1;
    }));
    assert.ok(badges.length > 0, 'some tool carries a status');
    assert.deepEqual([...new Set(badges)], [true], 'every status badge shows whole in Compact');
    const community = await statuses.evaluateAll(els => els.filter(el => el.querySelector(':scope > .badge-community:only-child')).map(el => el.getClientRects().length));
    assert.deepEqual([...new Set(community)].filter(n => n > 0), [], 'a row draws no "Community" badge');
    await page.locator('#filter-popover [data-density-mode="comfortable"]').click();
    await page.keyboard.press('Escape');

    // The quiet "+ New": muted at rest, full while its card is hovered.
    // The density switch redraws the cards. Wait until the grid stops changing, then look
    // the card up by selector on every check, because an older handle may be detached.
    await settled(page);
    const quietSel = '.tool-masonry .gtile:not(.gtile--unavailable)[data-tool-id] .gtile-new-icon';
    const quiet = page.locator(quietSel).first();
    await page.mouse.move(2, 450);
    assert.ok(Number(await quiet.evaluate(el => getComputedStyle(el).opacity)) < 1, 'quiet at rest');
    const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THR || 1) });
    await page.evaluate((sel) => { const T = (window as any).__T = [] as any[]; const t0 = performance.now(); let last = ''; let lf = t0;
      new MutationObserver((m) => T.push([Math.round(performance.now()-t0), 'mut', m.length, (m[0]!.target as HTMLElement).className?.toString().slice(0,40)])).observe(document.querySelector('.tool-masonry')!, { childList: true });
      const f = () => { const n = performance.now(); if (n-lf > 300) T.push([Math.round(n-t0), 'gap', Math.round(n-lf)]); lf = n; const el = document.querySelector(sel) as HTMLElement; const c = el?.closest('article') as HTMLElement; const r = c?.getBoundingClientRect(); const v = JSON.stringify([c?.dataset.toolId, el && getComputedStyle(el).opacity, c?.matches(':hover'), Math.round(r?.x), Math.round(r?.y), Math.round(r?.height), scrollY, [...document.querySelectorAll('article:hover')].map(x => (x as HTMLElement).dataset.toolId)]); if (v !== last) { T.push([Math.round(n-t0), v]); last = v; } requestAnimationFrame(f); }; f();
      document.addEventListener('mousemove', (e) => T.push([Math.round(performance.now()-t0), 'move', e.clientX, e.clientY]), true); }, quietSel);
    await quiet.locator('xpath=ancestor::article[1]').hover();
    let bad: unknown; try {
    await page.waitForFunction((sel) => { const el = document.querySelector(sel); return !!el && getComputedStyle(el).opacity === '1'; }, quietSel, { timeout: 2_000 });
    } catch (e) { bad = e; diag('DIAG-FAIL', JSON.stringify(await page.evaluate(() => ({ now: performance.now(), vis: document.visibilityState, focus: document.hasFocus(), hoverMedia: matchMedia('(hover: hover)').matches, anims: document.getAnimations().map(a => [a.playState, a.currentTime, ((a.effect as any)?.target as HTMLElement)?.className?.toString().slice(0, 40)]).slice(0, 6), under: document.elementsFromPoint(185, 475).slice(0, 4).map(x => x.tagName + '.' + x.className) })))); }
    said('hover done'); diag('DIAG', bad ? 'FAIL' : 'ok', JSON.stringify(await page.evaluate(() => ((window as any).__T || ['page was reloaded']).slice(0, 40)))); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); if (bad) throw bad;
    assert.equal(await page.locator('.tool-masonry .gtile-new:visible').count(), 0, 'Card draws no Grid pill');

    // Right to left: the dot moves to the thumbnail's inline start, the right side.
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const rtl = await page.locator('.tool-masonry .gtile--has-preview:not(.is-filtered)').first().evaluate((tile) => {
      const t = tile.getBoundingClientRect(), d = tile.querySelector('.tile-check')!.getBoundingClientRect(), th = tile.querySelector(':scope > .gcar')!.getBoundingClientRect();
      return { thumbOnRight: th.right > t.left + t.width / 2, dotOnThumb: d.right <= th.right + 1 && d.left >= th.left - 1 };
    });
    assert.deepEqual(rtl, { thumbOnRight: true, dotOnThumb: true });
    await page.evaluate(() => { document.documentElement.dir = 'ltr'; });

    // Large text: rows grow with the type and nothing in a card is cut off.
    await page.evaluate(() => { document.documentElement.dataset.a11yText = 'large'; });
    const clipped = await page.locator('.tool-masonry .gtile:not(.is-filtered)[data-tool-id], .tool-masonry .gtile:not(.is-filtered)[data-tool-id] .gtile-meta').evaluateAll(els =>
      els.filter(el => el.scrollHeight > el.clientHeight + 1).length);
    assert.equal(clipped, 0, 'no clipped text column under large text');
    await page.evaluate(() => { delete document.documentElement.dataset.a11yText; });

    // Hidden previews: the icon takes the slot of a look.
    await page.evaluate(() => { document.documentElement.dataset.a11yPreviews = 'hidden'; });
    const slot = await page.locator('.tool-masonry .gtile--has-preview:not(.is-filtered)').first().evaluate((tile) => {
      const icon = tile.querySelector('.gtile-cap > .tool-card-icon')!.getBoundingClientRect();
      return { gcar: tile.querySelector(':scope > .gcar')!.getClientRects().length, icon: icon.width > 0 && icon.height > 0 };
    });
    assert.deepEqual(slot, { gcar: 0, icon: true });
  } finally {
    await context.close();
  }
});

// With the strip switched off, the first row clears the toolbar in Card.
test('Tools Card: the retired Yours shelf stays absent even with saved sessions, and the first card row clears the top bar cleanly', { skip, timeout: 150_000 }, async () => {
  const browser = await getBrowser();
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    const mobile = width < 640;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await openGallery(page, '#/?layout=card', { 'lolly-fav-strip-tools': 'off' });
      await page.evaluate(async () => {
        const path = '/src/lib/host-ref.ts', host = (await import(path)).getHostRef();
        for (const id of ['design', 'chart', 'qr-code', 'gradient']) await host.state.save(`${id}:browse-layouts`, { __toolId: id, __label: id }, null);
      });
      await page.reload({ waitUntil: 'load' });
      await page.locator('.tool-masonry[data-browse-layout="card"] .gtile[data-tool-id]').first().waitFor({ timeout: 60_000 });
      await settled(page);
      assert.equal(await page.locator('.yours-shelf').count(), 0, 'retired Yours shelf never renders');
      const at = await page.evaluate(() => {
        const view = document.querySelector('#view')!.getBoundingClientRect();
        const banners = [...document.querySelectorAll<HTMLElement>('.first-minute-card:not([hidden])')]
          .filter(el => getComputedStyle(el).position !== 'fixed' && el.getClientRects().length > 0)
          .map(el => el.getBoundingClientRect());
        const first = [...document.querySelectorAll('.tool-masonry .gtile:not(.is-filtered)')].find(el => el.getClientRects().length)!;
        return banners.length
          ? { gap: first.getBoundingClientRect().top - banners[banners.length - 1]!.bottom, clearance: banners[0]!.top - view.top }
          : { gap: 0, clearance: first.getBoundingClientRect().top - view.top };
      });
      assert.ok(at.gap >= 0 && at.gap <= 24, `at ${width}px the first card row starts ${at.gap}px below any in-flow banner`);
      assert.ok(at.clearance >= 40 && at.clearance <= 140, `at ${width}px the leading element sits ${at.clearance}px inside the view`);
      if (mobile) {
        // Touch leaves previews clear until a hold or keyboard focus starts selection.
        const dot = await page.locator('.tool-masonry .gtile--has-preview:not(.is-filtered) .tile-check').first().evaluate((el) => {
          const s = getComputedStyle(el);
          return { opacity: s.opacity, pointerEvents: s.pointerEvents };
        });
        assert.deepEqual(dot, { opacity: '0', pointerEvents: 'none' }, 'selection controls do not cover previews at rest');
        const tile = page.locator('.tool-masonry .gtile--has-preview:not(.is-filtered)').first();
        await selectBrowseTile(page, tile, true);
        const selected = tile.locator('.tile-check');
        assert.equal(await selected.getAttribute('aria-pressed'), 'true', 'a touch hold can select the card');
        assert.equal(await selected.evaluate(el => getComputedStyle(el).pointerEvents), 'auto');
      }
    } finally {
      await context.close();
    }
  }
});

test('Tools Grid Compact on a phone: two columns at the default step, where Comfortable draws one', { skip, timeout: 90_000 }, async () => {
  const browser = await getBrowser();
  const columns = async (density: Record<string, string>): Promise<number> => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await openGallery(page, '#/', density);
      return await page.locator('.tool-masonry').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    } finally {
      await context.close();
    }
  };
  assert.equal(await columns({}), 1);
  assert.equal(await columns({ 'lolly-density-tools': 'compact' }), 2);
});

test('Tools Card: the quiet "+ New" opens the starting points, not the look on the card', { skip, timeout: 90_000 }, async () => {
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    // Most recent first, the order this test was written for: Design leads the arranged
    // order, and Design writes its own document into the address as soon as it opens.
    await openGallery(page, '#/?layout=card&sort=recent');
    // A tile with looks: a click on its body opens the look it shows, seeded with z=.
    // "+ New" sits on the same body and must never be claimed by that click.
    const tile = page.locator('.tool-masonry[data-browse-layout="card"] .gtile--has-preview:not(.is-filtered)[data-tool-id]').first();
    const id = (await tile.getAttribute('data-tool-id'))!;
    const seen: string[] = [];
    page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) seen.push(frame.url()); });
    await tile.hover();
    await tile.locator('.gtile-new-icon').click();
    await page.waitForURL(u => u.pathname === `/${id}` || u.hash.startsWith(`#/tool/${id}`), { timeout: 30_000 });
    await page.waitForTimeout(1_500);
    seen.push(page.url());
    const short = (u: string): string => u.slice(0, 120);
    // An empty `template=` asks for the chooser; a look gives its own template.
    assert.ok(seen.some(u => new RegExp(`#/tool/${id}\\?template=(?:&|$)`).test(u)), `"+ New" asked for the starting points: ${seen.map(short).join(' | ')}`);
    const seeded = seen.filter(u => /[?&]z=/.test(new URL(u).search + new URL(u).hash));
    assert.deepEqual(seeded.map(short), [], 'no look was seeded');
  } finally {
    await context.close();
  }
});

test('Utilities Card: an icon in every slot, and the choice is kept apart from Tools', { skip, timeout: 90_000 }, async () => {
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await openGallery(page, '#/u', { 'lolly-layout-utilities': 'card' });
    assert.equal(await page.locator('.tool-masonry').getAttribute('data-browse-layout'), 'card');
    const slots = await page.locator('.tool-masonry .gtile:not(.is-filtered):not(.gtile--hiddenbox)').evaluateAll(tiles => tiles.map((tile) => {
      const icon = tile.querySelector('.gtile-cap > .tool-card-icon')?.getBoundingClientRect();
      return !!icon && icon.width > 0 && icon.height > 0;
    }));
    assert.ok(slots.length > 3 && slots.every(Boolean), 'every utility shows its icon as the thumbnail');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    await page.goto(`${origin}/#/`, { waitUntil: 'load' });
    const tools = page.locator('#view .tool-masonry:not(.tool-masonry--utility)');
    await tools.locator('.gtile[data-tool-id]').first().waitFor();
    assert.equal(await tools.getAttribute('data-browse-layout'), null, 'Tools keeps its own layout');
  } finally {
    await context.close();
  }
});

test('Gallery and Cover Flow keep the list in place and stack the utility title under its icon', { skip }, async () => {
  const browser = await getBrowser();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await openGallery(page, '#/u?view=gallery');
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 400 }]) {
      await page.setViewportSize(viewport);
      const options = page.locator('#filter-popover');
      if (!(await options.isVisible())) await page.locator('.gallery-viewopts').click();
      const mode = options.locator('[data-be-seg="featured-view"]');
      await mode.locator('[data-view="gallery"]').click();
      const listTop = () => page.locator('.tool-masonry').evaluate(el => el.getBoundingClientRect().top);
      const before = await listTop();
      await mode.locator('[data-view="coverflow"]').click();
      const tile = page.locator('.featured--coverflow .ftile--icon.is-centred').first();
      await tile.waitFor({ state: 'attached' });
      assert.ok(Math.abs(await listTop() - before) < 1, 'changing strip mode keeps the first row at the same height');
      const glyph = await tile.locator('.ftile-iconfill svg').boundingBox();
      const title = await tile.locator('.ftile-iconname').boundingBox();
      assert.ok(glyph && title && glyph.height > 32 && title.y >= glyph.y + glyph.height - 1, 'the title clears the icon');
    }
  } finally {
    await page.close();
  }
});
