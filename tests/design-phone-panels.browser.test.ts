// SPDX-License-Identifier: MPL-2.0
/**
 * On a phone, Design keeps its inspector and its layers list in the tool view's own
 * drop-down panel (views/design-phone-panel.ts on lib/mobile-sheet.ts), the panel every
 * regular tool keeps its inputs in, and its export in the shared bottom-up export panel.
 *
 * Driven the way a person drives it on a 390 x 844 phone: taps, real touch drags through
 * the DevTools protocol, the keyboard. It checks the stops against the tool view's, the
 * canvas band the panel leaves, the grip covering nothing, focus going in and back, and
 * that a wider window, a landscape phone and two panes keep the layouts they had.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { BrowserContext, CDPSession, Page } from 'playwright-core';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
import { gotoSettled } from './helpers/shell-settled.ts';

const origin = process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'set LOLLY_EXPORT_TEST_URL';
type Browser = Awaited<ReturnType<typeof getBrowser>>;
type EditorWindow = Window & { lolly?: { ui?: { apply(state: unknown): void } } };

/**
 * An artboard with a circle in it, given in the address. Not a template: a template seeds
 * itself after the view mounts and then poses the editor (its panels included), which
 * on a slow runner happens after the test has started opening panels.
 */
const DOC = new URLSearchParams({
  width: '1920', height: '1080',
  boxes: JSON.stringify([
    { id: 'board', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, bg: '#ffffff', name: 'Board' },
    { id: 'disc', kind: 'box', frame: 'board', x: 1200, y: 300, w: 400, h: 400, bg: '#555555', shape: 'circle' },
  ]),
}).toString();

async function visit(page: Page, tool = 'design', query = DOC): Promise<void> {
  await page.goto(`${origin}/t/${tool}${query ? `?${query}` : ''}`);
  await page.waitForFunction(() => !!(window as EditorWindow).lolly?.ui);
  await page.locator('dialog.view-loading[open]').waitFor({ state: 'hidden' });
  await page.waitForSelector('.tool-stage[data-design-layout]');
  await page.locator('.tool-stage').evaluate(el => Promise.all(el.getAnimations()
    .filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished)));
  // A tool that starts by offering its templates (org-chart): pass on the offer.
  if (await page.locator('.tmpl-chooser-modal').count()) {
    await page.keyboard.press('Escape');
    await page.locator('.tmpl-chooser-dialog').waitFor({ state: 'detached' });
  }
  if (query === DOC) await page.locator('#tool-canvas [data-box-id="disc"]').waitFor();
}

async function phone(browser: Browser, opts: { large?: boolean; dark?: boolean } = {}): Promise<BrowserContext> {
  const context = await browser.newContext({
    serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true,
    ...(opts.large ? { reducedMotion: 'reduce' as const } : {}), ...(opts.dark ? { colorScheme: 'dark' as const } : {}),
  });
  if (opts.large) await context.addInitScript(() => localStorage.setItem('lolly-a11y', JSON.stringify({ largeText: true, reduceMotion: true })));
  return context;
}

/** The panel's state, its geometry, the grip's box and the top/bottom bar edges. */
const panel = (page: Page) => page.evaluate(() => {
  const el = document.querySelector<HTMLElement>('.design-phone-panel');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const grip = document.querySelector<HTMLElement>('.tool-layout > .dpp-sheet-grip')!;
  const g = grip.getBoundingClientRect();
  return {
    snap: el.dataset.snap, tab: el.dataset.tab, top: r.top, bottom: r.bottom, height: r.height,
    gripTop: g.top, gripBottom: g.bottom, gripHeight: g.height, expanded: grip.getAttribute('aria-expanded'),
    topbarBottom: document.querySelector('.design-topbar')!.getBoundingClientRect().bottom,
    active: document.activeElement?.textContent ?? '',
    activeClass: document.activeElement?.className ?? '',
  };
});
/** Wait out the 0.34s settle (or none, under reduced motion). */
const settled = (page: Page) => page.waitForFunction(() => {
  const el = document.querySelector('.design-phone-panel');
  return !!el && el.getAnimations().length === 0 && document.querySelector('.tool-layout > .dpp-sheet-grip')!.getAnimations().length === 0;
});

/** The grip's height, and what a press finds one pixel inside and outside each edge. */
const gripHits = (page: Page) => page.evaluate(() => {
  const grip = document.querySelector('.tool-layout > .dpp-sheet-grip')!;
  const { top, bottom, height } = grip.getBoundingClientRect();
  const at = (y: number) => document.elementFromPoint(195, y);
  return {
    height: Math.round(height),
    above: !!at(top - 1)?.closest('.tool-stage'),
    inTop: at(top + 1) === grip, inBottom: at(bottom - 1) === grip,
    below: !!at(bottom + 1)?.closest('.design-phone-panel'),
  };
});

/**
 * A drag that stops before the finger lifts. On Linux, Chromium turns a release that is
 * still moving into a fling, and over `touch-action: none` the next tap within about half
 * a second only stops that fling and never becomes a click (a plain page does the same).
 * The panel snaps by where it is let go, not by speed, so the pause changes no stop.
 */
async function touchDrag(cdp: CDPSession, x: number, from: number, to: number, steps = 10, beforeRelease?: () => Promise<void>): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + (to - from) * (i / steps), id: 1 }] });
  }
  for (let i = 0; i < 4; i++) {
    await new Promise(resolve => setTimeout(resolve, 40));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: to, id: 1 }] });
  }
  await beforeRelease?.();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('Design keeps its inputs in a bottom-anchored phone sheet above the action bar', { skip, timeout: 240000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  try {
    for (const opts of [{}, { large: true, dark: true }]) {
      const label = opts.large ? 'large text, dark, reduced motion' : 'default';
      const context = await phone(browser, opts);
      try {
        const page = await context.newPage();
        await visit(page);
        // Closed at peek: 0px height, grip hidden, zero duplicate strip over the canvas.
        let p = (await panel(page))!;
        assert.ok(p, `the panel is mounted (${label})`);
        assert.equal(p.snap, 'peek');
        assert.equal(p.expanded, 'false', 'the grip says the panel is collapsed');
        assert.equal(Math.round(p.height), 0, `peek has zero height (${label})`);
        assert.equal(Math.round(p.gripHeight), 0, `grip is hidden at peek (${label})`);
        assert.equal(await page.locator('.is-compact-sheet').count(), 0, 'no fallback compact sheet');
        assert.equal(await page.locator('.design-phone-panel .fc-insp').count(), 1, 'the live inspector is in the panel');
        assert.equal(await page.locator('.design-phone-panel .fc-nav').count(), 1, 'the live layers list is in the panel');
        assert.equal(await page.locator('.dpp-tabs').count(), 0, 'no duplicate top tab strip');

        // The bottom bar's Inspect opens the bottom sheet to half above .design-compact-actions.
        await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
        await settled(page);
        p = (await panel(page))!;
        assert.equal(p.snap, 'half');
        assert.equal(p.expanded, 'true');
        assert.equal(Math.round(p.bottom), 844, `open sheet reaches the bottom (${label})`);
        assert.ok(Math.abs(p.height - (844 / 2 + 60)) <= 1, `half reserves 50dvh above the dock (${label}): ${p.height}`);
        assert.equal(p.activeClass, 'dpp-close', 'focus moved into the panel');
        assert.equal(await page.locator('.dpp-name').textContent(), 'Canvas');

        // A tap on the grip expands to full, stopping below the top bar.
        const cdp = await context.newCDPSession(page);
        await page.touchscreen.tap(195, (p.gripTop + p.gripBottom) / 2);
        await settled(page);
        p = (await panel(page))!;
        assert.equal(p.snap, 'full');
        assert.ok(p.gripTop >= p.topbarBottom - 0.5, `full never covers the top bar (${label})`);
        // A drag released in the middle third stops at half, one in the bottom third at peek.
        await touchDrag(cdp, 195, (p.gripTop + p.gripBottom) / 2, 420);
        await settled(page);
        assert.equal((await panel(page))!.snap, 'half');
        p = (await panel(page))!;
        await touchDrag(cdp, 195, (p.gripTop + p.gripBottom) / 2, 740);
        await settled(page);
        assert.equal((await panel(page))!.snap, 'peek');
        // Reopen to half and drag the head strip up to full.
        await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
        await settled(page);
        const name = (await page.locator('.dpp-name').boundingBox())!;
        await touchDrag(cdp, name.x + name.width / 2, name.y + name.height / 2, 120);
        await settled(page);
        assert.equal((await panel(page))!.snap, 'full', 'the head strip is a drag handle');

        // The bottom dock's Layer/Page button switches to the layers list in the same panel.
        await page.getByRole('button', { name: 'Layer/Page', exact: true }).last().tap();
        await page.waitForSelector('.design-phone-panel[data-tab="layers"] .fc-nav:visible');
        assert.equal(await page.locator('.design-phone-panel .fc-insp:visible').count(), 0);
        assert.equal(await page.locator('.dpp-name').textContent(), 'Layers');
        assert.equal(await page.getByRole('button', { name: 'Layer/Page', exact: true }).last().getAttribute('aria-pressed'), 'true');

        // The close chevron collapses to peek and hands focus back.
        await page.locator('.dpp-close').tap();
        await settled(page);
        p = (await panel(page))!;
        assert.equal(p.snap, 'peek');
        assert.ok(['Layer/Page', 'Inspect'].includes(p.active), `close restored focus (${p.active})`);

        // Escape folds an open sheet to peek and hands focus back.
        await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
        await settled(page);
        await page.keyboard.press('Escape');
        await settled(page);
        p = (await panel(page))!;
        assert.equal(p.snap, 'peek');
        assert.ok(['Layer/Page', 'Inspect'].includes(p.active), `Escape restored focus (${p.active})`);

        // The keyboard can move an open sheet through its grip.
        await page.getByRole('button', { name: 'Inspect', exact: true }).last().click();
        await settled(page);
        await page.locator('.tool-layout > .dpp-sheet-grip').focus();
        await page.keyboard.press('Enter');
        await settled(page);
        assert.equal((await panel(page))!.snap, 'full', 'Enter on the grip steps the panel');
        await cdp.detach();
      } finally { await context.close(); }
    }
  } finally { await closeBrowser(); }
});

test('each Design phone sheet paints through the tab bar to the safe area', { skip, timeout: 120000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await phone(browser, { large: true });
  try {
    const page = await context.newPage();
    await visit(page);
    // Give the sheet a colour distinct from the canvas and exercise a home indicator inset.
    await page.addStyleTag({ content: ':root { --safe-bottom: 20px; --ui-color-surface-raised: rgb(45, 90, 165); }' });
    const { default: sharp } = await import('sharp');
    for (const tab of ['design_add', 'design_layers', 'design_inspect', 'design_more']) {
      const trigger = page.locator(`.design-compact-actions [data-design-tab="${tab}"]`);
      await trigger.tap();
      const sheet = page.locator('.fc-popover--bottom-sheet, .design-phone-panel:not([data-snap="peek"])').last();
      await sheet.waitFor({ state: 'visible' });
      const rect = (await sheet.boundingBox())!;
      const dock = (await trigger.boundingBox())!;
      if (tab === 'design_inspect' || tab === 'design_layers') {
        assert.equal(Math.round(rect.y + rect.height), 844, `${tab} extends under the tabs`);
      } else {
        assert.ok(rect.y + rect.height <= dock.y + 1, `${tab} keeps the menu above the controls`);
      }
      // Sample beside the capsule at the join and the foot. Its shadow can darken nearby pixels.
      const strip = await page.screenshot({ animations: 'disabled', clip: { x: 1, y: 0, width: 1, height: 844 } });
      const { data, info } = await sharp(strip).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const edge = Math.floor(Math.min(rect.y + rect.height, dock.y));
      for (const y of [edge - 1, edge + 1, 843]) {
        const i = y * info.channels;
        assert.ok([45, 90, 165].every((v, ch) => Math.abs(data[i + ch]! - v) < 12), `${tab} sheet colour at y=${y}: ${data.subarray(i, i + 3).join(',')}`);
      }
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'hidden' });
    }
  } finally { await context.close(); await closeBrowser(); }
});

test('selected layer properties scroll behind tappable tabs and the last control clears them', { skip, timeout: 120000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await phone(browser);
  try {
    const page = await context.newPage();
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await visit(page);
      await page.evaluate(() => (window as EditorWindow).lolly!.ui!.apply({ v: 1, sel: ['disc'] }));
      const tab = page.locator('.design-compact-actions [data-design-tab="design_inspect"]');
      await tab.tap();
      await page.locator('.design-phone-panel:visible, .fc-insp.is-compact-sheet:visible').evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
      const scroll = page.locator('.fc-insp-scroll:visible');
      await scroll.waitFor();
      const geometry = await scroll.evaluate(el => {
        const tab = document.querySelector<HTMLElement>('.design-compact-actions [data-design-tab="design_inspect"]')!;
        const bar = tab.parentElement!.getBoundingClientRect();
        const r = tab.getBoundingClientRect();
        const stack = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        el.scrollTop = el.scrollHeight;
        const controls = [...el.querySelectorAll<HTMLElement>('button, input, select')].filter(e => e.getClientRects().length);
        return {
          bottom: el.getBoundingClientRect().bottom, tabOnTop: tab.contains(stack[0]!),
          scrollUnderTab: stack.includes(el), scrollTop: el.scrollTop,
          lastBottom: Math.max(...controls.map(e => e.getBoundingClientRect().bottom)), barTop: bar.top,
        };
      });
      assert.equal(Math.round(geometry.bottom), viewport.height, 'the scroll viewport reaches the screen edge');
      assert.ok(geometry.tabOnTop && geometry.scrollUnderTab, 'the live tab sits over the live scroll area');
      assert.ok(geometry.scrollTop > 0 && geometry.lastBottom <= geometry.barTop + 1, 'the last input scrolls clear');
      await tab.tap();
    }
  } finally { await context.close(); await closeBrowser(); }
});

test('the canvas keeps its band: the selection is framed above the bottom sheet, and a canvas drag never moves the panel', { skip, timeout: 180000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await phone(browser);
  try {
    const page = await context.newPage();
    await visit(page);
    const cdp = await context.newCDPSession(page);
    // A drag on the canvas at peek and at half belongs to the canvas, never the sheet.
    await touchDrag(cdp, 200, 300, 650);
    assert.equal((await panel(page))!.snap, 'peek', 'a canvas drag at peek');
    await page.evaluate(() => (window as EditorWindow).lolly!.ui!.apply({ v: 1, sel: ['disc'] }));
    await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
    await settled(page);
    const p = (await panel(page))!;
    assert.equal(p.snap, 'half', 'Inspect opened the panel to half');
    // The selected circle sits in the band between the top bar and the open bottom sheet.
    const disc = await page.locator('#tool-canvas [data-box-id="disc"]').evaluate(el => {
      const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom };
    });
    assert.ok(disc.top >= p.topbarBottom && disc.bottom <= p.top, `the selection is in view above the panel: ${JSON.stringify(disc)} top ${p.top} topbar ${p.topbarBottom}`);
    // A drag on the pasteboard above the sheet stays on the canvas.
    const dragY = Math.round((p.topbarBottom + p.top) / 2);
    await touchDrag(cdp, 60, dragY, Math.max(p.topbarBottom + 20, dragY - 40));
    assert.equal((await panel(page))!.snap, 'half', 'a canvas drag at half');
    // The grip straddles the top edge of the sheet: canvas above, panel below.
    assert.deepEqual(await gripHits(page), { height: 24, above: true, inTop: true, inBottom: true, below: true }, 'at half');
    await page.keyboard.press('Escape');
    await settled(page);
    const closed = (await panel(page))!;
    assert.equal(Math.round(closed.height), 0, 'collapsed at peek');
    assert.equal(Math.round(closed.gripHeight), 0, 'grip hidden at peek');
    await cdp.detach();
  } finally { await context.close(); await closeBrowser(); }
});

test('a focused field with the soft keyboard up lifts and clamps the sheet above the keyboard', { skip, timeout: 120000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await phone(browser);
  try {
    const page = await context.newPage();
    await visit(page);
    await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
    await settled(page);
    const field = page.locator('.design-phone-panel .num-field-in').first();
    await field.focus();
    // A keyboard taking the lower 320px: the visual viewport shrinks, the layout one stays.
    await page.evaluate(() => {
      const vv = window.visualViewport!;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => 844 - 320 });
      vv.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--vv-bottom').trim() === '320px');
    await settled(page);
    const after = (await panel(page))!;
    assert.equal(after.snap, 'half', 'still at half');
    assert.ok(after.bottom <= 844 - 320 + 1, `the sheet lifted above the keyboard: bottom ${after.bottom}`);
    const box = (await field.boundingBox())!;
    assert.ok(box.y + box.height <= 844 - 320, 'the focused field stays above the keyboard');
    assert.equal(await field.evaluate(el => el === document.activeElement), true, 'and keeps focus');
  } finally { await context.close(); await closeBrowser(); }
});

test('the grip fills the free band in a tool view and covers nothing there', { skip, timeout: 180000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  try {
    for (const tool of ['darkroom', 'quote-card']) {
      const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true });
      try {
        const page = await context.newPage();
        await gotoSettled(page, `${origin}/t/${tool}`);
        await page.waitForSelector('#sheet-grip');
        await page.locator('dialog.view-loading[open]').waitFor({ state: 'hidden' });
        await page.waitForSelector('.stage-nav-profile');
        if (await page.locator('.tmpl-chooser-modal').count()) {
          await page.keyboard.press('Escape');
          await page.locator('.tmpl-chooser-dialog').waitFor({ state: 'detached' });
        }
        // Measured at rest: the sheet, the grip and the HUD all ease into place at mount.
        await page.waitForFunction(() => ['.sidebar', '#sheet-grip', '.stage-nav', '.tool-stage']
          .every(sel => (document.querySelector(sel)?.getAnimations({ subtree: true }) ?? []).length === 0));
        const r = await page.evaluate(() => {
          const grip = document.getElementById('sheet-grip')!.getBoundingClientRect();
          const body = document.querySelector('.sidebar-body')!.getBoundingClientRect();
          const chip = document.querySelector('.stage-nav-profile')!.getBoundingClientRect();
          const hud = document.querySelector('.stage-nav')!.getBoundingClientRect();
          const hit = (x: number, y: number) => document.elementFromPoint(x, y);
          const g = document.getElementById('sheet-grip');
          return {
            height: grip.height, top: grip.top, bottom: grip.bottom, bodyBottom: body.bottom, hudTop: hud.top,
            // One pixel either side of each edge: hit testing works in whole pixels.
            aboveIsBody: !!hit(60, grip.top - 1)?.closest('.sidebar-body'),
            topIsGrip: hit(60, grip.top + 1) === g,
            bottomIsGrip: hit(chip.left + chip.width / 2, grip.bottom - 1) === g,
            hudBelow: !!hit(chip.left + chip.width / 2, grip.bottom + 1)?.closest('.stage-nav'),
            hitTargets: [hit(60, grip.top - 1), hit(60, grip.top + 1), hit(chip.left + chip.width / 2, grip.bottom - 1), hit(chip.left + chip.width / 2, grip.bottom + 1)].map(el => el?.tagName + '.' + el?.className),
            dialogs: [...document.querySelectorAll('dialog[open]')].map(el => el.className),
          };
        });
        // Sub-pixel layout puts the edges a fraction apart; the test is that they meet.
        assert.ok(Math.abs(r.height - 36) < 0.5, `${tool}: the grip is the whole 36px band (${r.height})`);
        assert.ok(r.top >= r.bodyBottom - 0.01 && r.top - r.bodyBottom < 0.5, `${tool}: it starts where the controls end (${r.top} / ${r.bodyBottom})`);
        assert.ok(r.bottom <= r.hudTop + 0.01 && r.hudTop - r.bottom < 0.5, `${tool}: it ends where the HUD with the profile chip begins (${r.bottom} / ${r.hudTop})`);
        assert.deepEqual([r.aboveIsBody, r.topIsGrip, r.bottomIsGrip, r.hudBelow], [true, true, true, true], `${tool}: ${JSON.stringify(r)}`);
      } finally { await context.close(); }
    }
  } finally { await closeBrowser(); }
});

test('org-chart and record get the same panel; desktop, a landscape phone and two panes keep theirs', { skip, timeout: 240000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  try {
    for (const tool of ['org-chart', 'record']) {
      const context = await phone(browser);
      try {
        const page = await context.newPage();
        await visit(page, tool, '');
        assert.equal((await panel(page))?.snap, 'peek', `${tool} has the panel`);
        await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
        await settled(page);
        assert.equal((await panel(page))?.snap, 'half', `${tool} opens it to half`);
      } finally { await context.close(); }
    }
    for (const [width, height, layout] of [[1280, 800, 'wide'], [844, 390, 'compact'], [768, 1024, 'wide']] as const) {
      const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height }, hasTouch: width !== 1280 });
      try {
        const page = await context.newPage();
        await visit(page);
        assert.equal(await page.locator('.tool-stage').getAttribute('data-design-layout'), layout);
        assert.equal(await page.locator('.design-phone-panel').count(), 0, `no phone panel at ${width} x ${height}`);
        assert.equal(await page.locator('.tool-layout').getAttribute('data-dpp-sheet'), null);
        if (width === 844) {
          await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
          await page.waitForSelector('.fc-insp.is-compact-sheet');
        }
      } finally { await context.close(); }
    }
    // A fold: a phone that opens into two panes and folds back. The inspector and the
    // layers list leave the panel for the control pane and come back to the panel.
    const context = await phone(browser);
    try {
      const page = await context.newPage();
      await visit(page);
      await page.getByRole('button', { name: 'Inspect', exact: true }).last().tap();
      await settled(page);
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForFunction(() => document.documentElement.dataset.layout === 'split' && !document.querySelector('.design-phone-panel'));
      await page.waitForSelector('.edge-dock .fc-insp');
      assert.equal(await page.locator('.tool-stage .fc-nav, .edge-dock .fc-nav').count(), 1, 'the layers list went home');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForSelector('.design-phone-panel .fc-insp');
      assert.equal(await page.locator('.design-phone-panel .fc-nav').count(), 1);
      assert.equal((await panel(page))?.snap, 'half', 'the open inspector comes back open');
    } finally { await context.close(); }
  } finally { await closeBrowser(); }
});

test('a phone sheet closes from its grip or the first outside tap without activating the toolbar', { skip, timeout: 120000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await phone(browser, { large: true });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    for (const [route, trigger, panel, grip, profile] of [
      ['tools', '.gallery-viewopts', '#filter-popover', '.filter-sheet-grip', '.gallery-topright .profile-link'],
      ['assets', '.cat-viewopts-btn', '.cat-viewopts', '.filter-sheet-grip', '.gallery-topright .profile-link'],
      ['design', '[data-design-tab="design_add"]', '.fc-popover--bottom-sheet', '.fc-sheet-head', '.dtb-profile .profile-link'],
    ] as const) {
      if (route === 'design') await visit(page);
      else await gotoSettled(page, `${origin}/#/${route}`);
      const opener = page.locator(trigger).first();
      const sheet = page.locator(panel).first();
      const other = page.locator(`${profile}:visible`).first();
      await other.waitFor({ state: 'visible' });
      const box = await other.boundingBox();
      assert.ok(box, route);
      // Count the press as well as the click. A route check alone misses controls
      // that act immediately or open another panel without navigating.
      await other.evaluate(el => {
        for (const type of ['pointerdown', 'click']) el.addEventListener(type, e => {
          e.preventDefault();
          el.setAttribute('data-pressed', type);
        });
      });
      await opener.tap();
      await sheet.waitFor({ state: 'visible' });
      await sheet.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await sheet.waitFor({ state: 'hidden' });
      assert.equal(await other.getAttribute('data-pressed'), null, route);
      assert.ok(await opener.evaluate(el => el === document.activeElement), route);

      await opener.tap();
      const handle = sheet.locator(grip);
      await sheet.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
      const r = (await handle.boundingBox())!;
      assert.ok(r.height >= 44, `${route} has a full touch target`);
      const y = r.y + 9;
      await touchDrag(cdp, r.x + r.width / 2, y, y + 12);
      assert.ok(await sheet.isVisible(), 'a small drag settles back');
      await touchDrag(cdp, r.x + r.width / 2, y, y + 155);
      await sheet.waitFor({ state: 'hidden' });
      await opener.tap();
      if (route === 'design') {
        await page.locator('[data-design-tab="design_more"]').first().tap();
        await page.locator('[data-design-sheet="design_more"]').waitFor();
        await page.locator('.fc-sheet-close').first().tap();
        assert.equal(await page.locator('.fc-sheet-scrim').count(), 0);
      } else {
        await handle.focus();
        await page.keyboard.press('Enter');
      }
      await sheet.waitFor({ state: 'hidden' });
    }
  } finally { await context.close(); await closeBrowser(); }
});

test('phone panels and their handles leave the canvas visible beside either status column', { skip, timeout: 150000 }, async () => {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 460, height: 678 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    const check = async (...selectors: string[]) => {
      for (const selector of selectors) await page.locator(selector).waitFor({ state: 'visible' });
      for (const [left, right] of [[0, 85], [85, 0], [0, 0]]) {
        const measured = await page.evaluate(({ left, right, selectors }) => {
          const root = document.documentElement;
          root.style.setProperty('--safe-left-fb', left + 'px');
          root.style.setProperty('--safe-right-fb', right + 'px');
          return selectors.map(selector => {
            const box = document.querySelector(selector)!.getBoundingClientRect();
            return [Math.round(box.left), Math.round(innerWidth - box.right)];
          });
        }, { left, right, selectors });
        for (const [i, bounds] of measured.entries()) assert.deepEqual(bounds, [left, right], selectors[i]);
      }
    };
    await gotoSettled(page, `${origin}/t/quote-card?template=blank`);
    await check('.sidebar', '#sheet-grip');
    const bottom = async () => page.locator('.sidebar').evaluate(el => el.getBoundingClientRect().bottom);
    for (const [top, side] of [[54, 0], [20, 85]] as const) {
      const edges = await page.evaluate(({ top, side }) => {
        const root = document.documentElement;
        root.style.setProperty('--safe-top-fb', top + 'px');
        root.style.setProperty('--safe-right-fb', side + 'px');
        const sheet = document.querySelector('.sidebar')!.getBoundingClientRect();
        const header = document.querySelector('.sidebar-header')!.getBoundingClientRect();
        return { y: sheet.top, right: innerWidth - sheet.right, padding: header.top - top };
      }, { top, side });
      assert.equal(edges.y, 0, 'the panel fills the status area');
      assert.equal(edges.right, side);
      assert.ok(edges.padding >= 0 && edges.padding <= 1, 'the header clears the inset once');
    }
    // Start a real drag. Counting the top padding twice makes the divider jump.
    const cdp = await context.newCDPSession(page);
    await page.waitForFunction(() => ['.sidebar', '#sheet-grip'].every(s => document.querySelector(s)!.getAnimations().length === 0));
    const y = await bottom();
    assert.equal(await page.evaluate(y => document.elementFromPoint(115, y)?.id, y), 'sheet-grip');
    await touchDrag(cdp, 115, y, y + 40, 10, async () => {
      assert.ok(Math.abs(await bottom() - y - 40) < 1, 'the divider follows the finger');
    });
    const backdrop = await page.locator('.tool-layout').evaluate(el => getComputedStyle(el).backgroundImage);
    assert.match(backdrop, /repeating-conic-gradient/, 'one checkerboard continues behind the header');
    await page.locator('.render-pill-get').tap();
    await check('.export-open .export-popup');
    await page.locator('.export-popup [data-export-close]').tap();
    await page.locator('.export-open .export-popup').waitFor({ state: 'hidden' });
    await visit(page);
    for (const tab of ['design_inspect', 'design_layers', 'design_add', 'design_more']) {
      await page.locator(`.design-compact-actions [data-design-tab="${tab}"]`).tap();
      const panel = tab === 'design_inspect' || tab === 'design_layers';
      await check('.design-topbar', ...(panel
        ? ['.design-phone-panel', '.dpp-sheet-grip']
        : ['.fc-popover--bottom-sheet:not(.is-leaving)']));
    }
    await page.locator('.fc-sheet-close').first().tap();
    await page.locator('.design-topbar .dtb-primary').tap();
    await check('.export-open .export-popup');
    // A native tab forwards a click to the compact button even over the web scrim.
    // The inspector also owns a close button with the same presentation class.
    await page.locator('.design-compact-actions [data-design-tab="design_inspect"]').evaluate(el => (el as HTMLElement).click());
    assert.equal(await page.locator('.tool-layout.export-open').count(), 0, 'the native tab closes Export');
    await page.locator('.dpp-sheet-grip').waitFor({ state: 'visible' });
  } finally { await context.close(); await closeBrowser(); }
});
