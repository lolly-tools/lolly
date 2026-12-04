// SPDX-License-Identifier: MPL-2.0
/**
 * lib/mobile-brand-logo.ts: active brand horizontal logo in the mobile browse
 * topbar (<= 640px). Covers token resolution per look (light, dark, brand),
 * sizing bounds, Lolly Demo inclusion, live theme updates, design-system
 * switches and teardown.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createTokenSet } from '../../../../engine/src/tokens.ts';
import {
  DESKTOP_LOGO_MAX_PX, MOBILE_LOGO_DEFAULT_PX, MOBILE_LOGO_MAX_PX,
  forgetLastMobileBrandLogo, mobileLogoHeight, mobileLogoRefs, mobileLogoTokenTheme,
  mobileLogoUrl, mobileMarkMinHeightPx, mountMobileBrandLogo, readMobileLogoFacts,
  type MobileBrandLogoHost,
} from './mobile-brand-logo.ts';

const DEMO_DOC = JSON.parse(
  readFileSync(new URL('../../../../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;

function fakeHost(
  doc: unknown,
  opts: { headId?: string; label?: string; urls?: Record<string, string> } = {},
): MobileBrandLogoHost {
  const headId = opts.headId ?? 'lolly/tokens/demo';
  return {
    tokens: {
      async resolve(ref, o = {}) { return createTokenSet(doc, o.theme ? { theme: o.theme } : {}).resolve(ref); },
      async themes() { return createTokenSet(doc, {}).themes(); },
      async snapshot() { return { document: doc, system: { label: opts.label ?? 'Lolly Demo', headId } }; },
      async activeRecord() {
        return { id: 'shipped', label: opts.label ?? 'Lolly Demo', headId, locked: false, source: { kind: 'shipped' } };
      },
    },
    assets: {
      async get(id) {
        const url = opts.urls?.[id];
        return url ? { url } : null;
      },
    },
  };
}

const DEMO_URLS: Record<string, string> = {
  'lolly/logo/horizontal': '/catalog/assets/lolly/logo/horizontal.svg',
  'lolly/logo/horizontal-reverse': '/catalog/assets/lolly/logo/horizontal-reverse.svg',
  'lolly/logo/horizontal-on-brand': '/catalog/assets/lolly/logo/horizontal-on-brand.svg',
};

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

function topbarDom(theme = 'light') {
  const dom = new JSDOM(
    `<!doctype html><html data-theme="${theme}"><body><div class="gallery-topbar"><div class="view-toggle-wrap"></div><div class="gallery-topright"></div></div></body></html>`,
    { url: 'http://localhost/' },
  );
  return { dom, topbar: dom.window.document.querySelector<HTMLElement>('.gallery-topbar')! };
}

afterEach(() => forgetLastMobileBrandLogo());

test('each look requests the horizontal logo refs in theme order', () => {
  assert.deepEqual(mobileLogoRefs('light'), ['{asset.logo.horizontal-primary}']);
  assert.deepEqual(mobileLogoRefs('dark'), ['{asset.logo.horizontal-primary-reverse}', '{asset.logo.horizontal-primary}']);
  assert.deepEqual(mobileLogoRefs('brand'), [
    '{asset.logo.horizontal-on-brand}', '{asset.logo.horizontal-primary-reverse}', '{asset.logo.horizontal-primary}',
  ]);
  assert.equal(mobileLogoTokenTheme('light', ['light', 'dark']), 'light');
  assert.equal(mobileLogoTokenTheme('dark', ['light', 'dark']), 'dark');
  assert.equal(mobileLogoTokenTheme('brand', ['light', 'dark']), 'light');
  assert.equal(mobileLogoTokenTheme('brand', ['light', 'dark', 'brand']), 'brand');
});

test('drawn height defaults to 30px, honours minSize up to 36px, and caps taller minimums', () => {
  assert.equal(mobileLogoHeight(null), MOBILE_LOGO_DEFAULT_PX);
  assert.equal(mobileLogoHeight(24), 30);
  assert.equal(mobileLogoHeight(32), 32);
  assert.equal(mobileLogoHeight(35.2), 36);
  assert.equal(mobileLogoHeight(60), MOBILE_LOGO_MAX_PX);
  assert.equal(mobileLogoHeight(40, DESKTOP_LOGO_MAX_PX), 40);
  assert.equal(mobileLogoHeight(60, DESKTOP_LOGO_MAX_PX), DESKTOP_LOGO_MAX_PX);
  assert.equal(mobileMarkMinHeightPx({ marks: { default: { minSize: { px: 32 } } } }), 32);
  assert.equal(
    mobileMarkMinHeightPx({ marks: { default: { minSize: { px: 28 }, forms: { horizontal: { minSize: { px: 34 } } } } } }),
    34,
  );
  assert.equal(mobileMarkMinHeightPx({ marks: {} }), null);
});

test('Lolly Demo resolves its horizontal wordmark for light, dark and brand looks', async () => {
  const host = fakeHost(DEMO_DOC, { urls: DEMO_URLS });
  const facts = await readMobileLogoFacts(host);
  assert.deepEqual(facts, {
    height: 30,
    desktopHeight: 30,
    label: 'Lolly Demo',
    themeNames: ['light', 'dark', 'Spearmint', 'Morning', 'Spring', 'Beach', 'Afternoon', 'Midnight'],
  });
  assert.equal(await mobileLogoUrl(host, 'light', facts.themeNames), DEMO_URLS['lolly/logo/horizontal']);
  assert.equal(await mobileLogoUrl(host, 'dark', facts.themeNames), DEMO_URLS['lolly/logo/horizontal-reverse']);
  assert.equal(await mobileLogoUrl(host, 'brand', facts.themeNames), DEMO_URLS['lolly/logo/horizontal-on-brand']);
});

test('mountMobileBrandLogo prepends the logo in .gallery-topbar and tracks light, dark and brand switches', async () => {
  const { dom, topbar } = topbarDom('light');
  const stop = mountMobileBrandLogo(topbar, fakeHost(DEMO_DOC, { urls: DEMO_URLS }));
  await settle();

  const slot = topbar.firstElementChild as HTMLElement;
  assert.equal(slot.className, 'mobile-brand-logo');
  assert.equal(topbar.classList.contains('has-brand-logo'), true);
  assert.equal(slot.textContent, '', 'no caption text above or beside the mark');
  const img = slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img')!;
  assert.equal(img.getAttribute('src'), DEMO_URLS['lolly/logo/horizontal']);
  assert.equal(img.alt, 'Lolly Demo');
  assert.equal(img.getAttribute('height'), '30');

  dom.window.document.documentElement.dataset.theme = 'dark';
  await settle();
  assert.equal(img.getAttribute('src'), DEMO_URLS['lolly/logo/horizontal-reverse']);

  dom.window.document.documentElement.dataset.theme = 'brand';
  await settle();
  assert.equal(img.getAttribute('src'), DEMO_URLS['lolly/logo/horizontal-on-brand']);

  stop();
  assert.equal(topbar.querySelector('.mobile-brand-logo'), null);
});

test('mountMobileBrandLogo updates on design-system change and omits slot when no logo file exists', async () => {
  const { dom, topbar } = topbarDom('light');
  let urls: Record<string, string> = DEMO_URLS;
  let label = 'Lolly Demo';
  const host: MobileBrandLogoHost = {
    tokens: {
      async resolve(ref, o = {}) { return createTokenSet(DEMO_DOC, o.theme ? { theme: o.theme } : {}).resolve(ref); },
      async themes() { return createTokenSet(DEMO_DOC, {}).themes(); },
      async snapshot() { return { document: DEMO_DOC, system: { label, headId: 'user/tokens/brand' } }; },
      async activeRecord() { return { id: 'u1', label, headId: 'user/tokens/brand', locked: false, source: { kind: 'local' } }; },
    },
    assets: {
      async get(id) { return urls[id] ? { url: urls[id] } : null; },
    },
  };
  const stop = mountMobileBrandLogo(topbar, host);
  await settle();
  assert.ok(topbar.querySelector('.mobile-brand-logo-img'));

  label = 'Empty System';
  urls = {};
  dom.window.dispatchEvent(new dom.window.Event('lolly:design-system-changed'));
  await settle();
  assert.equal(topbar.querySelector('.mobile-brand-logo'), null);
  stop();
});
