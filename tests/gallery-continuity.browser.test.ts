// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';

const origin = process.env.LOLLY_GALLERY_TEST_URL;
test('a warm gallery keeps the visible example and its destination together on every frame', {
  skip: origin ? false : 'set LOLLY_GALLERY_TEST_URL to a local Vite shell', timeout: 90_000,
}, async t => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block', colorScheme: 'light' });
    const manifest = await page.request.get(origin + '/catalog/previews/covers.json');
    if (!manifest.ok() || !(await manifest.json()).covers?.growth?.dark) return t.skip('Requires the demo Growth cover fixture');
    await page.addInitScript(() => {
      const decode = HTMLImageElement.prototype.decode;
      const gate = new Promise<void>(resolve => window.addEventListener('release-cover', () => resolve(), { once: true }));
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this);
        if (this.src.endsWith('growth.dark.svg')) {
          document.documentElement.dataset.waiting = 'true';
          await gate;
        }
      };
    });
    await page.goto(origin + '/?theme=light#/?q=growth');
    const card = page.locator('.gtile[data-tool-id="growth"]');
    await card.scrollIntoViewIfNeeded();
    await card.locator('.is-loaded img').first().waitFor();
    await card.locator('.gtile-name').focus();
    await page.waitForTimeout(1100);
    const capture = async (name: string) => {
      const prefix = process.env.LOLLY_FILMSTRIP;
      if (prefix) await card.screenshot({ path: `${prefix}-${name}.png` });
    };
    await capture('warm');
    const pixels = () => card.locator('.is-loaded img').first().evaluate((element) => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;
      context.drawImage(element as HTMLImageElement, 0, 0, 300, 150);
      return canvas.toDataURL();
    });
    const light = await pixels();
    const frames = await card.evaluate(async tile => {
      const samples = [];
      const focus = document.activeElement;
      const scroll = scrollY;
      for (const theme of [...Array.from({ length: 10 }, (_, i) => i % 2 ? 'light' : 'dark'), 'brand', 'light', 'dark', ...Array<string>(12).fill('dark')]) {
        document.documentElement.dataset.theme = theme;
        await new Promise(requestAnimationFrame);
        const car = document.querySelector('.gtile[data-tool-id="growth"] .gcar')!;
        const img = car.querySelector<HTMLImageElement>('.gcar-img')!;
        const slide = img.closest<HTMLElement>('.gcar-slide')!;
        samples.push({
          index: slide.dataset.exIndex, label: img.closest('a')?.title, href: img.closest('a')?.getAttribute('href'),
          ready: img.complete && img.naturalWidth > 0 && img.getBoundingClientRect().width > 0 && Number(getComputedStyle(img).opacity) > 0,
          icon: getComputedStyle(car.querySelector('.gtile-iconfill')!).display,
          stable: tile.isConnected && document.activeElement === focus && scrollY === scroll,
        });
      }
      return samples;
    });
    await capture('pending');
    await page.waitForSelector('html[data-waiting]');
    assert.equal(await pixels(), light);
    await page.evaluate(() => window.dispatchEvent(new Event('release-cover')));
    await card.locator('.is-loaded[data-ex-index="0"] a[href$="template=brand-starter-dark"] img').waitFor();
    await capture('final');
    assert.notEqual(await pixels(), light);
    assert.equal(await card.locator('.gcar-open').first().getAttribute('title'), 'Brand contours · dark');
    assert.equal(frames.filter(f => !f.ready || !f.stable || f.icon !== 'none' || f.label !== 'Brand contours' || f.index !== '1' || !f.href?.endsWith('template=brand-starter')).length, 0, JSON.stringify(frames[0]));
    assert.match(await card.locator('.is-loaded img').first().getAttribute('src') ?? '', /growth.dark.svg/);
    // A parked card returns offline. The OS preference resolves to the
    // already displayed dark look, so no new image request is necessary.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.evaluate(async () => {
      const { openingTheme } = await import('/src/theme.ts' as string);
      const meta = document.createElement('meta');
      meta.name = 'lolly-device-appearance';
      document.head.append(meta);
      localStorage.removeItem('theme');
      document.documentElement.dataset.theme = openingTheme();
    });
    await page.context().setOffline(true);
    const retained = await card.evaluate(async tile => {
      const img = tile.querySelector<HTMLImageElement>('img.gcar-img')!;
      tile.style.marginTop = '300vh';
      await new Promise(requestAnimationFrame);
      const parked = tile.getBoundingClientRect().top > innerHeight;
      tile.scrollIntoView();
      await new Promise(requestAnimationFrame);
      return parked && tile.getBoundingClientRect().top < innerHeight && img === tile.querySelector('img.gcar-img')
        && img.naturalWidth > 0 && document.documentElement.dataset.theme === 'dark';
    });
    assert.ok(retained);
    await page.context().setOffline(false);
    await page.evaluate(async () => (await import('/src/lib/catalog-access.ts' as string)).noteCatalogRefused());
    assert.equal(await page.locator('.gcar img[src], .ftile-img[src]').count(), 0);
  } finally { await browser.close(); }
});
