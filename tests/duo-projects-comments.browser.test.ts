// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;
const options = { skip: origin ? false : 'set LOLLY_ASSETS_TEST_URL to a local Vite server', timeout: 90_000 };
const phone = { viewport: { width: 435, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' as const };

test('a folded phone clears the glass rail and accepts an asset on Projects', options, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const page = await browser.newPage(phone);
    await page.goto(origin + '/#/a', { waitUntil: 'domcontentloaded' });
    const tile = page.locator('.cat-tile[draggable=true][data-id]').first();
    await tile.locator('.cat-check').evaluate(el => (el as HTMLElement).click());
    const bar = page.locator('.cat-bulkbar:visible').first();
    await bar.waitFor();
    for (const side of ['left', 'right']) {
      await page.evaluate(edge => {
        const root = document.documentElement;
        root.dataset.nativeViewTabs = 'ios';
        delete root.dataset.nativeTabsUncovered;
        root.style.setProperty('--safe-left-fb', edge === 'left' ? '82px' : '0px');
        root.style.setProperty('--safe-right-fb', edge === 'right' ? '82px' : '0px');
        root.dataset.projectsDropRect = (edge === 'right' ? 360 : 18) + ',472,48,48';
      }, side);
      assert.ok(await bar.evaluate((el, edge) => [el, ...el.querySelectorAll('button')].every(node => {
        const r = node.getBoundingClientRect();
        return !r.width || (r.left >= (edge === 'left' ? 82 : 0) && r.right <= innerWidth - (edge === 'right' ? 82 : 0));
      }), side), side);
    }
    await tile.evaluate(el => {
      const touch = new Touch({ identifier: 1, target: el, clientX: 125, clientY: 390 });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch], changedTouches: [touch] }));
    });
    await page.locator('.cat-tile.is-touch-held').first().waitFor();
    await tile.evaluate(el => {
      const move = (type: string, y: number) => {
        const touch = new Touch({ identifier: 1, target: el, clientX: 384, clientY: y });
        el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true,
          touches: type === 'touchend' ? [] : [touch], changedTouches: [touch] }));
      };
      move('touchmove', 496);
      move('touchend', 496);
    });
    await page.getByText('Add to project', { exact: true }).first().waitFor();
  } finally { await closeBrowser(); }
});

test('an input pin explains local notes once and a shared project keeps Send', options, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const page = await browser.newPage(phone);
    await page.goto(origin + '/#/a', { waitUntil: 'domcontentloaded' });
    await page.locator('.catalog').first().waitFor();
    const panel = '/src/components/workspace-threads-panel.ts';
    await page.evaluate(async path => {
      await import(path);
      const inputModule = '/src/views/tool-input-comments.ts';
      const inputsEl = document.createElement('div');
      inputsEl.innerHTML = '<div class="input-row" data-input-id="title"><label>Headline</label></div>';
      document.body.append(inputsEl);
      (await import(inputModule)).mountToolInputComments({ inputsEl, toolId: 'design' });
      inputsEl.querySelector<HTMLButtonElement>('.tool-input-comment-pin')!.click();
    }, panel);
    await page.locator('.ws-note-guide[open]').waitFor();
    await page.locator('.ws-composer-row textarea').fill('Check logo');
    await page.getByRole('button', { name: 'Save note', exact: true }).tap();
    await page.getByText('Check logo', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Close threads' }).tap();
    await page.evaluate(async path => (await import(path)).openWorkspaceThreadsPanel({ filter: 'general' }), panel);
    await page.locator('.ws-note-guide:not([open])').waitFor();
    assert.equal(await page.locator('.ws-thread-detail-bar').count(), 0);
    await page.locator('.ws-note-guide summary').tap();
    await page.locator('.ws-note-guide[open]').waitFor();
    await page.evaluate(async path => {
      const social = '/src/lib/workspace-social.ts';
      (await import(social)).registerWorkspaceSocialProvider({
        isConnected: () => true, workspaceName: () => 'Team', peers: () => [], currentUser: () => null,
        followingPeerId: () => null, unreadCount: () => 0, threads: { listThreads: async () => [] },
      });
      (await import(path)).openWorkspaceThreadsPanel({ projectId: 'team', filter: 'general' });
    }, panel);
    await page.getByRole('button', { name: 'Send', exact: true }).waitFor();
    assert.equal(await page.locator('.ws-note-guide').isVisible(), false);
  } finally { await closeBrowser(); }
});
