// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;
const options = { skip: origin ? false : 'set LOLLY_ASSETS_TEST_URL to a local Vite server', timeout: 90_000 };
const phone = { viewport: { width: 466, height: 678 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' as const };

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
        root.style.setProperty('--safe-left-fb', edge === 'left' ? '84px' : '0px');
        root.style.setProperty('--safe-right-fb', edge === 'right' ? '84px' : '0px');
        // Measured on the Duo. The rail itself is 678 points tall.
        root.dataset.projectsDropRect = (edge === 'right' ? 397 : 0) + ',534,69,58';
      }, side);
      assert.ok(await bar.evaluate((el, edge) => [el, ...el.querySelectorAll('button')].every(node => {
        const r = node.getBoundingClientRect();
        return !r.width || (r.left >= (edge === 'left' ? 84 : 0) && r.right <= innerWidth - (edge === 'right' ? 84 : 0));
      }), side), side);
    }
    assert.ok(await page.locator('.cat-tile').evaluateAll(tiles => tiles.every(t => t.getBoundingClientRect().right <= 382)));
    const action = bar.locator('[data-bulk=clear]');
    await action.evaluate(el => el.querySelector('svg')!.dispatchEvent(new PointerEvent('pointerdown', {
      pointerType: 'touch', pointerId: 5, isPrimary: true, bubbles: true,
    })));
    const tip = page.getByRole('tooltip', { name: 'Clear selection' });
    await tip.waitFor();
    const box = (await tip.boundingBox())!;
    assert.ok(box.y + box.height < (await action.boundingBox())!.y && box.x + box.width <= 382);
    await action.evaluate(el => {
      el.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', pointerId: 5, bubbles: true }));
      (el as HTMLElement).click();
    });
    assert.ok(await bar.isVisible());
    assert.equal(await tip.count(), 0);
    await tile.evaluate(el => {
      const touch = new Touch({ identifier: 1, target: el, clientX: 125, clientY: 390 });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch], changedTouches: [touch] }));
    });
    await page.locator('.cat-tile.is-touch-held').first().waitFor();
    await tile.evaluate(el => {
      const move = (type: string, y: number) => {
        const touch = new Touch({ identifier: 1, target: el, clientX: 418, clientY: y });
        el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true,
          touches: type === 'touchend' ? [] : [touch], changedTouches: [touch] }));
      };
      move('touchmove', 513);
      if (document.querySelector('[data-vt=projects][data-drop-over]')) throw new Error('Assets is not Projects');
      move('touchmove', 563);
      move('touchend', 563);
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

test('Projects and both galleries clear the rail, with Music generator only in Tools', options, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const page = await browser.newPage(phone);
    for (const [route, selector] of [['p', '.projects-roothead'], ['u', '.tool-masonry--utility'], ['tools', '.tool-masonry:not(.tool-masonry--utility)']] as const) {
      await page.goto(origin + '/#/' + route, { waitUntil: 'domcontentloaded' });
      const grid = page.locator(selector).first();
      await grid.waitFor();
      await page.evaluate(() => {
        document.documentElement.dataset.nativeViewTabs = 'ios';
        document.documentElement.style.setProperty('--safe-right-fb', '84px');
        document.documentElement.dataset.projectsDropRect = '397,534,69,58';
      });
      assert.ok(await grid.evaluate(el => el.getBoundingClientRect().right <= 382), route);
      if (route === 'u') {
        const cover = page.locator('.featured--coverflow .ftile.is-centred').first();
        await cover.waitFor();
        const size = await cover.evaluate(el => ({
          strip: el.closest('.featured-viewport')!.clientWidth, card: el.clientWidth,
        }));
        assert.equal(size.strip, phone.viewport.width);
        assert.ok(size.card > size.strip * 0.5 && size.card < size.strip * 0.56, 'leave room for both neighbours');
      }
      const music = grid.locator('[data-view-card=music]');
      if (route === 'tools') {
        await music.waitFor();
        assert.equal(await music.getAttribute('data-select-ref'), 'view:music');
        assert.equal(await music.locator('.gtile-name').getAttribute('href'), '#/music');
        assert.equal(await music.locator('.gtile-music-cover svg').count(), 1);
        assert.equal(await music.locator('.music-cover-head').count(), 1);
        assert.equal(await music.locator('.gtile-music-cover audio, .gtile-music-cover img').count(), 0);
        assert.equal(await music.locator('.gtile-music-cover svg').evaluate(el => el.getAnimations({ subtree: true }).length), 0);
      } else assert.equal(await music.count(), 0);
    }
  } finally { await closeBrowser(); }
});

test('the first tap on Music generator opens the tool without showing the keyboard strip', options, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const page = await browser.newPage(phone);
    await page.addInitScript(() => {
      for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
      document.addEventListener('click', e => {
        if (!(e.target instanceof Element) || !e.target.closest('.gtile-music-cover')) return;
        const visible = document.querySelector('.play-strip:not([hidden]), .play-strip-restore:not([hidden])');
        sessionStorage.setItem('test-music-tap', visible ? 'hints' : 'direct');
      }, true);
    });
    await page.goto(origin + '/#/tools', { waitUntil: 'domcontentloaded' });
    await page.locator('.gtile-music-cover').tap();
    await page.waitForURL(/#\/music(?:\?|$)/);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('test-music-tap')), 'direct');
    await page.goBack();
    await page.locator('.gtile-music-cover').waitFor();
    assert.equal(await page.locator('.play-strip:visible').count(), 0);
  } finally { await closeBrowser(); }
});

test('a song in Projects uses the waveform, shape and ink chosen in Assets', options, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    const page = await browser.newPage({ ...phone, serviceWorkers: 'block', colorScheme: 'light' });
    await page.goto(origin + '/#/music?style=botanica&seed=439730&bars=8', { waitUntil: 'domcontentloaded' });
    for (const target of ['assets', 'projects']) {
      await page.locator('.ms-save').tap();
      await page.getByText('Save to ' + target, { exact: true }).last().tap();
      await page.getByText('Saved to ' + target, { exact: true }).first().waitFor({ state: 'attached' });
    }
    const id = await page.evaluate(async () => {
      const { createBridge } = await import('/src/bridge/index.ts' as string);
      const { saveAudioCover } = await import('/src/lib/audio-covers.ts' as string);
      const host = await createBridge();
      const [asset] = await host.assets._listUserAssets('user/tune/');
      await saveAudioCover(host, await host.profile.get() ?? {}, asset.id, { shape: 'ring', colour: 1 });
      return asset.id;
    });
    async function readCover(selector: string) {
      const art = page.locator(selector).locator('svg[data-audio-shape="ring"]').first();
      await art.waitFor();
      return art.evaluate(svg => ({
        ink: getComputedStyle(svg).color,
        drawing: Array.from(svg.children).filter(el => el.localName !== 'title').map(el => el.outerHTML),
      }));
    }
    await page.goto(origin + '/#/p');
    const song = page.locator('.folder-tile .song-cover').first();
    const project = await readCover('.folder-tile .song-cover');
    assert.equal(await song.getAttribute('data-audio-thumb'), id);
    assert.ok(project.drawing.length);
    const expected = await page.evaluate(async id => {
      const { applyTheme } = await import('/src/theme.ts' as string);
      const { createBridge } = await import('/src/bridge/index.ts' as string);
      const { audioThumbPool, audioThumbLeads } = await import('/src/lib/audio-thumb-colour.ts' as string);
      const { livePalette } = await import('/src/lib/live-palette.ts' as string);
      const { resolveAudioLook, loadAudioCovers } = await import('/src/lib/audio-covers.ts' as string);
      applyTheme('dark', false);
      const host = await createBridge();
      const pool = audioThumbPool(await livePalette(host), host, 'dark', await audioThumbLeads(host, 'dark'));
      return resolveAudioLook(id, pool, loadAudioCovers(await host.profile.get())).ink?.hex ?? '';
    }, id);
    await page.waitForFunction(ink => document.querySelector<HTMLElement>('.folder-tile .song-cover')
      ?.style.getPropertyValue('--audio-thumb-ink') === ink, expected);
    const dark = await readCover('.folder-tile .song-cover');
    assert.deepEqual(dark.drawing, project.drawing);
    await page.goto(origin + '/#/a');
    assert.deepEqual(await readCover('[data-audio-thumb^="user/tune/"]'), dark);
  } finally { await closeBrowser(); }
});

test('Music generator offers a sound check only on the first iOS playback', options, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser();
  try {
    for (const device of ['iPhone', 'Android']) {
      const page = await browser.newPage({ ...phone, userAgent: 'Mozilla/5.0 (' + device + ') AppleWebKit/605.1.15' });
      await page.addInitScript(() => {
        for (const key of ['lolly-welcome-dismissed', 'lolly-tips-dismissed', 'lolly-privacy-ack']) localStorage.setItem(key, '1');
      });
      await page.goto(origin + '/#/music?seed=73&bars=16', { waitUntil: 'domcontentloaded' });
      const play = page.locator('.ms-page [data-play]');
      const hint = page.locator('.lolly-tooltip-toast').filter({ hasText: 'Silent Mode' });
      await play.waitFor();
      assert.equal(await hint.count(), 0);
      await play.tap();
      await page.locator('.ms-page.is-playing').waitFor();
      assert.equal(await hint.count(), device === 'iPhone' ? 1 : 0, device);
      if (device === 'iPhone') assert.equal(await hint.getAttribute('role'), 'status');
      await play.tap();
      assert.equal(await hint.count(), 0);
      await play.tap();
      await page.locator('.ms-page.is-playing').waitFor();
      assert.equal(await hint.count(), 0);
      await page.close();
    }
  } finally { await closeBrowser(); }
});
