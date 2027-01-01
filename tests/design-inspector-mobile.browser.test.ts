// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Page } from 'playwright-core';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
import type { CanvasCommitEl } from '../shells/web/src/lib/canvas-commit.ts';
import type { UiState } from '../shells/web/src/lib/editor-state.ts';
import { expandQuery } from '../engine/src/url-pack.ts';
import { setTimeout as wait } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
import { parseUrlState } from '../engine/src/url-mode.ts';
const manifest = JSON.parse(readFileSync(new URL('../community/design/tool.json', import.meta.url), 'utf8'));
const sharedInk = async (url: string) => {
  const state = parseUrlState(await expandQuery(new URL(url).search), manifest);
  return (state.values.boxes as Array<Record<string, unknown>>)?.find(b => b.id === 'headline')?.fg;
};

const origin = process.env.LOLLY_EXPORT_TEST_URL;
const skip = origin ? false : 'set LOLLY_EXPORT_TEST_URL';
type EditorWindow = Window & { lolly?: { ui?: { getState(): UiState; apply(state: UiState): void } } };
const select = (page: Page, ids = ['headline']): Promise<void> => page.evaluate(sel => {
  (window as EditorWindow).lolly!.ui!.apply({ v: 1, sel });
}, ids);
const selection = (page: Page) => page.evaluate(() => (window as EditorWindow).lolly!.ui!.getState().sel);
const readInk = (page: Page) => page.evaluate(() => {
  const boxes = (document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(i => i.id === 'boxes')!.value as Array<Record<string, unknown>>;
  return boxes.find(b => b.id === 'headline')?.fg;
});
async function visit(page: Page): Promise<void> {
  await page.goto(`${origin}/t/design?template=video&editingRange=hdr`);
  await page.waitForFunction(() => !!(window as EditorWindow).lolly?.ui);
  // The editor's chrome is imported after the view mounts: wait for its layout attribute
  // as well as the timeline, so a test reads the layout it is in, never a missing one.
  await page.waitForSelector('.tool-stage[data-design-layout]');
  await page.waitForSelector('.tl-panel:not([hidden])');
  // The editor paints before the mount finishes, and the shared Loading card
  // (components/view-loading.ts) keeps the page inert until then: keys pressed on
  // the timeline handle before it closes go to the card.
  await page.locator('dialog.view-loading[open]').waitFor({ state: 'hidden' });
  // The stage slides in (the card-in entrance) and the top bar rides inside it: a
  // 44px control measured mid-slide reads 43.99999px. Measure the settled layout.
  await page.locator('.tool-stage').evaluate(el => Promise.all(el.getAnimations()
    .filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished)));
}

test('Design keeps compact actions, panels and timeline resizing usable across the viewport matrix', { skip, timeout: 180000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  try {
    // Each window and the layout Design must take there: compact on phones and the
    // landscape phone, wide on the tablets (two panes) and the desktop. Stated, not read,
    // so a window in the wrong layout fails instead of skipping its checks.
    const matrix: Array<[number, number, 'compact' | 'wide']> = [
      [320, 568, 'compact'], [360, 640, 'compact'], [390, 844, 'compact'], [768, 1024, 'wide'],
      [844, 390, 'compact'], [1024, 768, 'wide'], [1440, 1000, 'wide'],
    ];
    for (const [width, height, layout] of matrix) {
      const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: width!, height: height! }, hasTouch: true });
      try {
        const page = await context.newPage();
        await visit(page);
        assert.equal(await page.locator('.tool-stage').getAttribute('data-design-layout'), layout, `the ${layout} layout at ${width}x${height}`);
        const compact = layout === 'compact';
        if (compact) {
          const profile = page.locator('.design-topbar .profile-link:visible');
          const box = (await profile.boundingBox())!;
          assert.ok(box.width >= 44 && box.height >= 44 && box.x + box.width <= width!, 'profile queue stays reachable on phones');
        }
        const title = (await page.locator('.dtb-tool-title').boundingBox())!;
        const exp = (await page.locator('[data-topbar="export"]').boundingBox())!;
        assert.ok(title.width > 0 && title.x >= 0 && title.x + title.width <= width!, `visible tool heading at ${width}`);
        assert.equal(await page.locator('.dtb-tool-title').innerText(), 'Design');
        assert.ok(exp.x >= 0 && exp.x + exp.width <= width! && exp.width >= 44, `Export at ${width}`);
        const handle = page.getByRole('separator', { name: 'Resize timeline' });
        assert.ok((await handle.boundingBox())!.height >= 44);
        await handle.focus(); await handle.press('Home');
        const before = (await page.locator('.tl-panel').boundingBox())!.height;
        await handle.press('End');
        const after = (await page.locator('.tl-panel').boundingBox())!.height;
        assert.ok(after > before, `resize range at ${width} x ${height}`);
        if (width === 390) {
          await handle.press('Home');
          const rect = (await handle.boundingBox())!;
          const client = await context.newCDPSession(page);
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rect.x + 100, y: rect.y + 22 }] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: rect.x + 100, y: rect.y - 26 }] });
          await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          assert.ok((await page.locator('.tl-panel').boundingBox())!.height > before + 30, 'a real touch drag changes timeline height');
          await client.detach();
        }
        if (compact) {
          const actions = (await page.locator('.design-compact-actions').boundingBox())!;
          const timeline = (await page.locator('.tl-panel').boundingBox())!;
          assert.ok(timeline.y + timeline.height <= actions.y + 1);
          for (const button of await page.locator('.design-compact-actions button:visible').all()) {
            const rect = (await button.boundingBox())!;
            assert.ok(rect.width >= 44 && rect.height >= 44);
          }
          await page.getByRole('button', { name: 'Layer/Page', exact: true }).click();
          await page.waitForSelector('.tl-panel', { state: 'hidden' });
          await page.getByRole('button', { name: 'Inspect', exact: true }).click();
        } else if (await page.evaluate(() => document.documentElement.dataset.layout === 'split')) {
          // Two panes (a near-square touch screen): the layers list and the inspector are
          // tabs of one control pane. Opening the list brings its tab forward and the
          // Inspector toggle reads off; pressing it brings the inspector back to the front
          // while the list stays docked behind its own tab. The toggles may sit folded in
          // the bar's More menu at this width, so their state is read, not their box.
          await handle.blur();
          assert.equal(await page.locator('[data-topbar="navigator"]').getAttribute('aria-pressed'), 'false');
          await page.keyboard.press('Alt+2');
          await page.waitForSelector('.edge-dock-tab[data-tab="layers"][aria-selected="true"]');
          await page.waitForSelector('[data-topbar="navigator"][aria-pressed="true"]', { state: 'attached' });
          await page.waitForSelector('[data-topbar="inspector"][aria-pressed="false"]', { state: 'attached' });
          await page.keyboard.press('Alt+3');
          await page.waitForSelector('.edge-dock-tab[data-tab="inspector"][aria-selected="true"]');
          await page.waitForSelector('[data-topbar="inspector"][aria-pressed="true"]', { state: 'attached' });
          await page.waitForSelector('[data-topbar="navigator"][aria-pressed="false"]', { state: 'attached' });
          assert.equal(await page.locator('.edge-dock-tab[data-tab="layers"]').count(), 1, `the list stays docked behind its tab at ${width}`);
        } else {
          await handle.blur();
          if (await page.locator('[data-topbar="navigator"]').getAttribute('aria-pressed') !== 'true') await page.keyboard.press('Alt+2');
          if (await page.locator('[data-topbar="inspector"]').getAttribute('aria-pressed') !== 'true') await page.keyboard.press('Alt+3');
        }
        await page.waitForSelector('.fc-insp:not([hidden])');
        await select(page);
        const inspector = (await page.locator('.fc-insp:not([hidden])').boundingBox())!;
        // A phone keeps the inspector in the tool view's drop-down panel
        // (views/design-phone-panel.ts); a wider compact window in a bottom sheet.
        const phonePanel = await page.locator('.design-phone-panel').count() > 0;
        if (compact) {
          const surface = phonePanel ? '.design-phone-panel' : '.fc-insp.is-compact-sheet';
          const painted = await page.locator(surface).evaluate(el => {
            const style = getComputedStyle(el);
            return style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.backgroundImage !== 'none';
          });
          assert.ok(painted, 'the inspector surface has a background');
          await page.getByRole('button', { name: 'Add', exact: true }).click();
          const menu = page.locator('.fc-popover');
          await menu.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
          const menuBox = (await menu.boundingBox())!;
          const actionBox = (await page.locator('.design-compact-actions').boundingBox())!;
          assert.ok(menuBox.y >= 0 && menuBox.y + menuBox.height <= actionBox.y, `Add stays above the bottom bar at ${width}`);
          const webpage = menu.getByRole('menuitem', { name: 'Web page', exact: true });
          await webpage.scrollIntoViewIfNeeded();
          const webpageBox = (await webpage.boundingBox())!;
          assert.ok(webpageBox.y >= menuBox.y && webpageBox.y + webpageBox.height <= actionBox.y, 'Web page is reachable by scrolling');
          await webpage.click();
          await menu.waitFor({ state: 'hidden' });
          await page.getByRole('button', { name: 'Inspect', exact: true }).click();
          if (phonePanel) {
            const top = await page.locator('.design-phone-panel').evaluate(el => el.getBoundingClientRect().top);
            const topbarBottom = await page.locator('.design-topbar').evaluate(el => el.getBoundingClientRect().bottom);
            assert.ok(top - topbarBottom >= 120, `a visible canvas band remains above the panel at ${width}`);
          } else assert.ok(inspector.y > 90, 'a visible preview remains above the sheet');
          assert.equal(await page.locator('.fc-nav:not(.is-collapsed):visible').count(), 0);
        } else if (width! <= 1024) {
          assert.equal(await page.locator('.fc-nav:not(.is-collapsed):visible').count(), 0);
          assert.ok(width! - inspector.width >= Math.min(480, width! / 2));
        }
        assert.deepEqual(await selection(page), ['headline']);
      } finally { await context.close(); }
    }
  } finally { await closeBrowser(); }
});

test('phone inspector preserves P3 through undo and reload, and Escape dismisses one surface at a time', { skip, timeout: 120000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    const page = await context.newPage();
    await visit(page); await select(page);
    await page.getByRole('button', { name: 'Inspect', exact: true }).click();
    const original = await readInk(page);
    const field = page.locator('[data-color-field="fc-insp-fg"]');
    await field.locator('.color-trigger').click();
    if (await field.locator('.color-fine-toggle').getAttribute('aria-expanded') === 'false') await field.locator('.color-fine-toggle').click();
    await field.locator('.color-input').fill('color(display-p3 1 0 0)');
    await field.locator('.color-input').press('Tab');
    assert.equal(await readInk(page), 'color(display-p3 1 0 0)');
    await page.keyboard.press('Escape');
    assert.equal(await field.locator('.color-popover').isVisible(), false);
    assert.equal(await page.locator('.design-phone-panel[data-snap="half"]').count(), 1, 'the panel stays open');
    // A pending inspector paint can replace the trigger after locator resolution.
    // Read the live trigger and focus together, after that paint settles.
    await page.waitForFunction(() => {
      const f = document.querySelector<HTMLElement>('[data-color-field="fc-insp-fg"]');
      return f?.dataset.colorCanon === 'color(display-p3 1 0 0)' && f.querySelector('.color-trigger') === document.activeElement;
    });
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.design-phone-panel[data-snap="peek"]').count(), 1, 'the second Escape folds the panel');
    assert.deepEqual(await selection(page), ['headline']);
    // The runtime paints before its coalesced address-bar update under load.
    // Wait for the authored colour in the actual share state, not a fixed delay.
    let saved = page.url();
    for (let attempt = 0; attempt < 100; attempt++) {
      saved = page.url();
      if (await sharedInk(saved) === 'color(display-p3 1 0 0)') break;
      await wait(50);
    }
    assert.equal(await sharedInk(saved), 'color(display-p3 1 0 0)', 'the shared URL includes the authored colour');
    await page.locator('[data-topbar="compact-undo"]').click();
    await page.waitForFunction(value => {
      const boxes = (document.getElementById('tool-canvas') as CanvasCommitEl).__lollyModel!().find(i => i.id === 'boxes')!.value as Array<Record<string, unknown>>;
      return boxes.find(b => b.id === 'headline')?.fg === value;
    }, original);
    await page.goto(saved);
    await page.waitForFunction(() => !!(window as EditorWindow).lolly?.ui);
    assert.equal(await readInk(page), 'color(display-p3 1 0 0)');
    await select(page); await page.getByRole('button', { name: 'Inspect', exact: true }).click();
    await page.locator('.fc-insp-tabs').getByRole('button', { name: 'Canvas', exact: true }).click();
    assert.deepEqual(await selection(page), ['headline']);
    await page.waitForFunction(() => document.querySelector('.emoji-style-summary')?.textContent?.includes('Fluent Emoji High Contrast'));
    await page.locator('[data-doc="editingRange"]').selectOption('sdr');
    await page.locator('.fc-insp-tabs').getByRole('button', { name: 'Selection', exact: true }).click();
    await field.locator('.color-trigger').click();
    if (await field.locator('.color-fine-toggle').getAttribute('aria-expanded') === 'false') await field.locator('.color-fine-toggle').click();
    await field.locator('.color-input').fill('color(display-p3 0 1 0)');
    await field.locator('.color-input').press('Tab');
    assert.match(String(await readInk(page)), /^#[a-f\d]{6}$/i);
  } finally { await context.close(); await closeBrowser(); }
});

test('compact editing survives rotation, enlarged text, RTL and returning from inline text', { skip, timeout: 90000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', colorScheme: 'dark' });
  try {
    const page = await context.newPage();
    await visit(page); await select(page);
    await page.getByRole('button', { name: 'Inspect', exact: true }).click();
    await page.locator('[data-act="edittext"]').click();
    await page.waitForSelector('.tool-stage.is-text-editing');
    await page.waitForSelector('.design-phone-panel[data-snap="peek"]', { state: 'attached' });
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.waitForSelector('.tool-stage.is-text-editing', { state: 'detached' });
    assert.deepEqual(await selection(page), ['headline']);
    await page.getByRole('button', { name: 'Inspect', exact: true }).click();
    // Rotate an open inspector. Its phone host releases the column on resize.
    await page.waitForSelector('.design-phone-panel[data-snap="half"] .fc-insp:not([hidden])');
    await page.setViewportSize({ width: 844, height: 390 });
    const landscape = page.locator('.fc-insp.is-compact-sheet');
    await landscape.waitFor({ state: 'visible' });
    const bounds = () => landscape.evaluate(el => {
      const { left, right } = el.getBoundingClientRect();
      return [left, right];
    });
    assert.deepEqual(await bounds(), [0, 844], 'the landscape inspector spans the viewport');
    await page.evaluate(() => document.documentElement.style.setProperty('--safe-right-fb', '85px'));
    assert.deepEqual(await bounds(), [0, 759], 'the inspector clears a late right rail');
    await page.evaluate(() => document.documentElement.style.removeProperty('--safe-right-fb'));
    assert.deepEqual(await bounds(), [0, 844], 'the inspector reclaims the space when the rail leaves');
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForSelector('.is-compact-sheet', { state: 'detached' });
    await page.waitForSelector('.fc-insp:not([hidden])');
    assert.deepEqual(await selection(page), ['headline']);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForSelector('.design-phone-panel[data-snap="half"] .fc-insp');
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
      document.documentElement.style.fontSize = '200%';
      document.documentElement.style.setProperty('--safe-bottom-fb', '24px');
      window.dispatchEvent(new Event('resize'));
    });
    const exp = (await page.locator('[data-topbar="export"]').boundingBox())!;
    assert.ok(exp.x >= 0 && exp.x + exp.width <= 360);
    assert.ok(await page.getByRole('heading', { name: 'Design', exact: true }).first().isVisible());
    assert.ok(await page.locator('[data-topbar="tool-actions"]').isVisible());
    const actions = (await page.locator('.design-compact-actions').boundingBox())!;
    const bottomSpace = 640 - actions.y - actions.height;
    const barPadding = await page.locator('.design-compact-actions').evaluate(el => parseFloat(getComputedStyle(el).paddingBottom));
    assert.ok(bottomSpace + barPadding >= 24, 'the controls clear the safe area inside or below the bar');
    const inspector = (await page.locator('.design-phone-panel').boundingBox())!;
    assert.equal(Math.round(inspector.y + inspector.height), 640, 'the inspector reaches the bottom safe area');
    // The phone panel folds to its peek from the bottom bar's own button.
    await page.getByRole('button', { name: 'Inspect', exact: true }).click();
    await page.waitForSelector('.design-phone-panel[data-snap="peek"]', { state: 'attached' });
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForSelector('.fc-popover');
    assert.match(await page.locator('.fc-popover').innerText(), /Text/);
    await page.keyboard.press('Escape');
    await page.locator('[data-topbar="more"]').click();
    await page.getByRole('menuitem', { name: 'Design outcome', exact: true }).click();
    assert.ok(await page.getByRole('menuitemcheckbox', { name: 'Video', exact: true }).count() || await page.getByRole('menuitem', { name: 'Video', exact: true }).count());
  } finally { await context.close(); await closeBrowser(); }
});

test('profile notifications retain readable scroll space with enlarged text in phone landscape', { skip, timeout: 120000 }, async () => {
  const browser = await getBrowser({ graphics: 'auto' });
  try {
    for (const [width, height] of [[320, 568], [568, 320]]) {
      const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: width!, height: height! }, hasTouch: true });
      try {
        const page = await context.newPage();
        const replies: Record<string, unknown> = {
          '/api/auth/config': { mode: 'open', provider: 'oidc', loginPath: '/login' },
          '/api/auth/session': { kind: 'member', user: { sub: 'notification-layout-test', email: 'test@example.invalid', groups: [], role: 'member' } },
          '/api/v1/org-config': { instance: { name: 'Notification layout test' }, inboxUnread: 1 },
          '/api/v1/inbox': { messages: [{ id: 'layout-notice', kind: 'notice', severity: 'info', title: 'Layout notice',
            body: 'This message and its actions stay readable when text is enlarged and the phone rotates.', dismissible: true }] },
        };
        await page.route('**/api/**', async route => {
          const body = replies[new URL(route.request().url()).pathname];
          await route.fulfill({ status: body ? 200 : 404, contentType: 'application/json', body: JSON.stringify(body ?? {}) });
        });
        await visit(page);
        await page.evaluate(() => {
          document.documentElement.dir = 'rtl';
          document.documentElement.style.fontSize = '200%';
        });
        const profile = page.locator('.design-topbar .profile-link:visible');
        const trigger = await profile.elementHandle();
        assert.ok(trigger);
        await profile.click();
        await page.locator('[data-act="notifications"]').click();
        const center = page.locator('dialog.notification-center');
        await center.getByRole('heading', { name: 'Layout notice', exact: true }).waitFor();
        const bounds = (await center.boundingBox())!;
        assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width! + 1 && bounds.y + bounds.height <= height! + 1);
        const list = center.locator('.notification-center-list');
        assert.ok(await list.evaluate(el => el.clientHeight) >= 88, 'the message viewport can show a large-text action');
        const dismiss = center.locator('article').filter({ hasText: 'Layout notice' }).getByRole('button', { name: 'Dismiss', exact: true });
        await dismiss.scrollIntoViewIfNeeded();
        const listBounds = (await list.boundingBox())!, actionBounds = (await dismiss.boundingBox())!;
        assert.ok(actionBounds.height >= 44 && actionBounds.y >= listBounds.y && actionBounds.y + actionBounds.height <= listBounds.y + listBounds.height + 1,
          'the full dismiss button is visible inside the scrolling message list');
        await page.evaluate(() => {
          window.addEventListener('popstate', () => { document.documentElement.dataset.notificationBackSettled = '1'; }, { once: true });
        });
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.documentElement.dataset.notificationBackSettled === '1');
        assert.equal(await trigger.evaluate(el => el.isConnected && el === document.activeElement), true);
        assert.ok(await trigger.isVisible(), 'focus returns to the visible profile button after the dock moves it');
      } finally { await context.close(); }
    }
  } finally { await closeBrowser(); }
});
