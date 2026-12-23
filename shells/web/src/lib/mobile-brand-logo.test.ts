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
  assert.equal(await mobileLogoUrl(host, 'brand', facts.themeNames), DEMO_URLS['lolly/logo/horizontal-reverse']);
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
  assert.equal(img.getAttribute('src'), DEMO_URLS['lolly/logo/horizontal-reverse']);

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

function installScrollBackdropHarness(dom: JSDOM, initialColor: string) {
  const doc = dom.window.document;
  const surface = doc.createElement('div');
  surface.style.backgroundColor = initialColor;
  doc.body.append(surface);

  const logoRect: DOMRect = {
    x: 16, y: 12, left: 16, top: 12, width: 120, height: 30, right: 136, bottom: 42,
    toJSON() { return {}; },
  };

  let rafQueue: FrameRequestCallback[] = [];
  let nextId = 1;
  Object.defineProperty(dom.window, 'requestAnimationFrame', {
    configurable: true,
    value: (cb: FrameRequestCallback): number => {
      rafQueue.push(cb);
      return nextId++;
    },
  });
  Object.defineProperty(dom.window, 'cancelAnimationFrame', {
    configurable: true,
    value: () => { rafQueue = []; },
  });

  let hitCalls = 0;
  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: () => {
      hitCalls += 1;
      const topbar = doc.querySelector('.gallery-topbar');
      return topbar ? [topbar, surface, doc.body, doc.documentElement] : [surface, doc.body, doc.documentElement];
    },
  });

  const flushFrame = (): void => {
    const pending = rafQueue;
    rafQueue = [];
    for (const cb of pending) cb(16);
  };

  const attachLogoRect = (): void => {
    const baseImg = doc.querySelector<HTMLElement>('.mobile-brand-logo-img--base');
    const slot = doc.querySelector<HTMLElement>('.mobile-brand-logo');
    if (baseImg) baseImg.getBoundingClientRect = () => logoRect;
    if (slot) slot.getBoundingClientRect = () => logoRect;
  };

  return {
    surface,
    setBackdrop(color: string) {
      surface.style.backgroundColor = color;
      attachLogoRect();
      doc.dispatchEvent(new dom.window.Event('scroll'));
      flushFrame();
    },
    attachLogoRect,
    flushFrame,
    getHitCalls: () => hitCalls,
  };
}

for (const logo of [true, false]) test(`tabs over a light panel change ink ${logo ? 'even without a brand logo' : 'where the view leaves the wordmark out'}`, async () => {
  const { dom, topbar } = topbarDom('brand');
  const doc = dom.window.document;
  const harness = installScrollBackdropHarness(dom, '#fff');
  topbar.style.setProperty('--view-tab-adaptive', '1');
  const nav = doc.createElement('nav');
  nav.className = 'view-toggle';
  topbar.append(nav);
  const offsets = [10, 100];
  for (const left of offsets) {
    const tab = doc.createElement('a');
    tab.className = 'view-toggle-opt';
    nav.append(tab);
    const rect = dom.window.DOMRect.fromRect({ x: left, y: 0, width: 60, height: 40 });
    tab.getBoundingClientRect = () => rect;
  }
  const tabs = Array.from(nav.children);
  const rects = tabs.map(tab => tab.getBoundingClientRect());
  nav.getClientRects = () => Object.assign(rects, { item: (index: number) => rects[index] ?? null });
  const panel = doc.createElement('div');
  doc.body.append(panel);
  panel.style.backgroundColor = 'white';
  doc.body.style.backgroundColor = 'black';
  Object.defineProperty(doc, 'elementsFromPoint', {
    value: (x: number) => [nav, x >= 100 ? panel : doc.body],
  });
  const stop = mountMobileBrandLogo(topbar, logo ? fakeHost(DEMO_DOC, { urls: {} }) : fakeHost(DEMO_DOC), { logo });
  await settle();
  harness.flushFrame();
  if (!logo) assert.equal(topbar.querySelector('.mobile-brand-logo'), null);
  const lightTabs = () => tabs.map(tab => tab.getAttribute('data-contrast-ink') === 'dark');
  assert.deepEqual(lightTabs(), [false, true]);
  panel.style.backgroundColor = '#777';
  harness.setBackdrop('white');
  assert.deepEqual(lightTabs(), [false, true]);
  panel.style.backgroundColor = 'white';
  harness.setBackdrop('white');
  assert.deepEqual(lightTabs(), [false, true]);
  topbar.style.setProperty('--view-tab-adaptive', '0');
  harness.setBackdrop('white');
  assert.deepEqual(lightTabs(), [false, false], 'a bar with its own ground keeps the theme ink');
  topbar.style.setProperty('--view-tab-adaptive', '1');
  panel.style.backgroundColor = 'black';
  harness.setBackdrop('white');
  assert.deepEqual(lightTabs(), [false, false]);
  stop();
});

test('changing the asset ground updates the stationary wordmark in either direction', async () => {
  const { dom, topbar } = topbarDom('light');
  const catalog = dom.window.document.createElement('main');
  catalog.className = 'catalog';
  topbar.replaceWith(catalog);
  catalog.append(topbar);
  const harness = installScrollBackdropHarness(dom, '#fff');
  const stop = mountMobileBrandLogo(topbar, fakeHost(DEMO_DOC, { urls: DEMO_URLS }));
  await settle();
  harness.attachLogoRect();
  for (const flipped of [true, false]) {
    harness.surface.style.backgroundColor = flipped ? '#141414' : '#fafafa';
    catalog.toggleAttribute('data-ground-flipped', flipped);
    await settle();
    harness.flushFrame();
    assert.equal(topbar.querySelector<HTMLElement>('.mobile-brand-logo')?.dataset.backdropLook, flipped ? 'dark' : 'light');
  }
  stop();
});

test('dual-asset brand crossfades between light and dark marks on scroll with hysteresis', async () => {
  const { dom, topbar } = topbarDom('light');
  const harness = installScrollBackdropHarness(dom, '#ffffff');
  const stop = mountMobileBrandLogo(topbar, fakeHost(DEMO_DOC, { urls: DEMO_URLS }));
  await settle();
  harness.attachLogoRect();
  harness.flushFrame();

  const slot = topbar.querySelector<HTMLElement>('.mobile-brand-logo')!;
  const baseImg = slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--base')!;
  const contrastImg = slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--contrast')!;
  assert.equal(baseImg.getAttribute('src'), DEMO_URLS['lolly/logo/horizontal']);
  assert.equal(contrastImg.getAttribute('src'), DEMO_URLS['lolly/logo/horizontal-reverse']);
  assert.equal(slot.dataset.backdropLook, 'light');
  assert.equal(slot.classList.contains('is-contrast-swapped'), false);
  assert.equal(slot.classList.contains('is-smart-inverted'), false);

  // Scroll a dark card (#111827) beneath the floating logo -> crossfade to reverse mark.
  harness.setBackdrop('#111827');
  assert.equal(slot.dataset.backdropLook, 'dark');
  assert.equal(slot.classList.contains('is-contrast-swapped'), true);
  assert.equal(slot.classList.contains('is-smart-inverted'), false);

  // Mid-tone grey inside [0.42, 0.58] (sRGB #bcbcbc -> L ~ 0.50) keeps dark without flicker.
  harness.setBackdrop('#bcbcbc');
  assert.equal(slot.dataset.backdropLook, 'dark');
  assert.equal(slot.classList.contains('is-contrast-swapped'), true);

  // Scroll back over a white card (#ffffff) -> crossfade back to light-surface mark.
  harness.setBackdrop('#ffffff');
  assert.equal(slot.dataset.backdropLook, 'light');
  assert.equal(slot.classList.contains('is-contrast-swapped'), false);

  // Brand theme starts at 'brand' on dark brand ground, swaps to 'light' over white cards.
  dom.window.document.documentElement.dataset.theme = 'brand';
  harness.setBackdrop('#033633');
  await settle();
  harness.setBackdrop('#033633');
  assert.equal(slot.dataset.backdropLook, 'brand');
  assert.equal(slot.classList.contains('is-contrast-swapped'), false);
  harness.setBackdrop('#ffffff');
  assert.equal(slot.dataset.backdropLook, 'light');
  assert.equal(slot.classList.contains('is-contrast-swapped'), true);

  stop();
});

test('single-asset brand falls back to .is-smart-inverted CSS filter and cleans up listeners on detach', async () => {
  const { dom, topbar } = topbarDom('light');
  const harness = installScrollBackdropHarness(dom, '#ffffff');
  // Brand only supplies one horizontal logo file (no distinct reverse asset).
  const singleUrls: Record<string, string> = {
    'lolly/logo/horizontal': '/catalog/assets/user/single-wordmark.svg',
    'lolly/logo/horizontal-reverse': '/catalog/assets/user/single-wordmark.svg',
  };
  mountMobileBrandLogo(topbar, fakeHost(DEMO_DOC, { urls: singleUrls }));
  await settle();
  harness.attachLogoRect();
  harness.flushFrame();

  const slot = topbar.querySelector<HTMLElement>('.mobile-brand-logo')!;
  assert.equal(slot.querySelector('.mobile-brand-logo-img--contrast'), null, 'single-mark brand omits duplicate contrast img');
  assert.equal(slot.dataset.backdropLook, 'light');
  assert.equal(slot.classList.contains('is-smart-inverted'), false);

  // Scroll dark content underneath -> smart CSS invert engages.
  harness.setBackdrop('#111827');
  assert.equal(slot.dataset.backdropLook, 'dark');
  assert.equal(slot.classList.contains('is-smart-inverted'), true);
  assert.equal(slot.classList.contains('is-contrast-swapped'), false);

  // Scroll light content underneath -> smart CSS invert disengages.
  harness.setBackdrop('#ffffff');
  assert.equal(slot.dataset.backdropLook, 'light');
  assert.equal(slot.classList.contains('is-smart-inverted'), false);

  // Detach topbar (simulating SPA view swap) -> scroll/nav auto-cleans listeners without further sampling.
  topbar.remove();
  dom.window.dispatchEvent(new dom.window.Event('hashchange'));
  await settle();
  const hitsBefore = harness.getHitCalls();
  dom.window.document.dispatchEvent(new dom.window.Event('scroll'));
  harness.flushFrame();
  assert.equal(harness.getHitCalls(), hitsBefore, 'detached topbar removes scroll listener');
});

test('multi-colour brand switches to the higher-contrast mono logo over a green-on-green backdrop and restores colour when clear', async () => {
  const { dom, topbar } = topbarDom('brand');
  const harness = installScrollBackdropHarness(dom, '#0c322c');
  const multiDoc = {
    $themes: [
      { name: 'light', selectedTokenSets: { base: 'enabled' } },
      { name: 'dark', selectedTokenSets: { base: 'enabled' } },
    ],
    base: {
      color: {
        semantic: {
          primary: { $type: 'color', $value: '#30ba78' },
          secondary: { $type: 'color', $value: '#fe7c3f' },
        },
      },
      asset: {
        logo: {
          'horizontal-primary': { $type: 'asset', $value: 'acme/logo/hor-pos-green' },
          'horizontal-primary-reverse': { $type: 'asset', $value: 'acme/logo/hor-neg-green' },
          'horizontal-mono': { $type: 'asset', $value: 'acme/logo/hor-pos-black' },
          'horizontal-mono-reverse': { $type: 'asset', $value: 'acme/logo/hor-neg-white' },
        },
      },
    },
  };
  const multiUrls: Record<string, string> = {
    'acme/logo/hor-pos-green': '/catalog/assets/acme/hor-pos-green.svg',
    'acme/logo/hor-neg-green': '/catalog/assets/acme/hor-neg-green.svg',
    'acme/logo/hor-pos-black': '/catalog/assets/acme/hor-pos-black.svg',
    'acme/logo/hor-neg-white': '/catalog/assets/acme/hor-neg-white.svg',
  };
  const stop = mountMobileBrandLogo(topbar, fakeHost(multiDoc, { headId: 'acme/tokens/brand', label: 'Acme', urls: multiUrls }));
  await settle();
  harness.attachLogoRect();
  harness.setBackdrop('#0c322c');

  const slot = topbar.querySelector<HTMLElement>('.mobile-brand-logo')!;
  assert.equal(slot.classList.contains('is-mono-fallback'), false, 'dark pine keeps the full-colour reverse mark');
  assert.equal(slot.dataset.logoTreatment, undefined);

  // Scroll a Jungle Green card (#30ba78) underneath -> switches to black mono mark (8.4:1 contrast vs 2.5:1 white).
  harness.setBackdrop('#30ba78');
  assert.equal(slot.classList.contains('is-mono-fallback'), true);
  assert.equal(slot.dataset.logoTreatment, 'mono');
  assert.equal(slot.dataset.monoPolarity, 'light');
  const monoImg = slot.querySelector<HTMLImageElement>('.mobile-brand-logo-img--mono')!;
  assert.equal(monoImg.getAttribute('src'), multiUrls['acme/logo/hor-pos-black']);
  assert.equal(monoImg.getAttribute('aria-hidden'), 'true');

  // Scroll onto a contrasting white card -> restores full-colour positive mark.
  harness.setBackdrop('#ffffff');
  assert.equal(slot.classList.contains('is-mono-fallback'), false);
  assert.equal(slot.dataset.logoTreatment, undefined);
  assert.equal(slot.classList.contains('is-contrast-swapped'), true);

  // Scroll back onto dark pine -> restores full-colour reverse mark.
  harness.setBackdrop('#0c322c');
  assert.equal(slot.classList.contains('is-mono-fallback'), false);
  assert.equal(slot.classList.contains('is-contrast-swapped'), false);

  stop();
});

test('root --view-tab-adaptive fallback and scrollend update phone footer tabs in Firefox', async () => {
  const { dom, topbar } = topbarDom('brand');
  const doc = dom.window.document;
  const harness = installScrollBackdropHarness(dom, '#0c322c');
  doc.documentElement.style.setProperty('--view-tab-adaptive', '1');
  const footer = doc.createElement('footer');
  footer.className = 'gallery-footer';
  const nav = doc.createElement('nav');
  nav.className = 'view-toggle gallery-footer-views';
  footer.append(nav);
  doc.body.append(footer);
  for (const left of [10, 120]) {
    const tab = doc.createElement('a');
    tab.className = 'view-toggle-opt';
    nav.append(tab);
    const rect = dom.window.DOMRect.fromRect({ x: left, y: 710, width: 72, height: 44 });
    tab.getBoundingClientRect = () => rect;
  }
  const tabs = Array.from(nav.children);
  const rects = tabs.map(tab => tab.getBoundingClientRect());
  nav.getClientRects = () => Object.assign(rects, { item: (index: number) => rects[index] ?? null });
  const lightCard = doc.createElement('div');
  lightCard.style.backgroundColor = '#ffffff';
  doc.body.append(lightCard);
  doc.body.style.backgroundColor = '#0c322c';
  let cardUnderLeftOnly = false;
  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: (x: number, y: number) => {
      if (y >= 700 && cardUnderLeftOnly && x < 100) return [footer, nav, lightCard, doc.body];
      return [footer, nav, doc.body];
    },
  });
  const stop = mountMobileBrandLogo(topbar, fakeHost(DEMO_DOC, { urls: DEMO_URLS }));
  await settle();
  harness.attachLogoRect();
  harness.flushFrame();
  assert.deepEqual(tabs.map(t => t.getAttribute('data-contrast-ink')), [null, null]);

  cardUnderLeftOnly = true;
  doc.dispatchEvent(new dom.window.Event('scrollend'));
  harness.flushFrame();
  assert.deepEqual(tabs.map(t => t.getAttribute('data-contrast-ink')), ['dark', null]);
  assert.equal(nav.hasAttribute('data-adaptive-glass'), true);
  stop();
});

test('Mobile Safari unfolded Duo topbar tabs sample across card gutters and re-sample on visualViewport collapse', async () => {
  const { dom, topbar } = topbarDom('dark');
  const doc = dom.window.document;
  const harness = installScrollBackdropHarness(dom, '#040711');
  // Simulate WebKit display:contents topbar where nav itself carries --view-tab-adaptive.
  const nav = doc.createElement('nav');
  nav.className = 'view-toggle';
  nav.style.setProperty('--view-tab-adaptive', '1');
  topbar.querySelector('.view-toggle-wrap')!.append(nav);

  const tab = doc.createElement('a');
  tab.className = 'view-toggle-opt';
  nav.append(tab);
  const tabRect = dom.window.DOMRect.fromRect({ x: 300, y: 20, width: 100, height: 36 });
  tab.getBoundingClientRect = () => tabRect;
  nav.getClientRects = () => Object.assign([tabRect], { item: (index: number) => (index === 0 ? tabRect : null) });

  // Attach a mock visualViewport matching iOS Mobile Safari dynamic toolbar collapse.
  const visualViewport = new dom.window.EventTarget();
  Object.defineProperty(dom.window, 'visualViewport', {
    configurable: true,
    value: visualViewport,
  });

  const yellowCard = doc.createElement('div');
  yellowCard.style.backgroundColor = 'rgb(245, 224, 110)';
  doc.body.append(yellowCard);
  doc.body.style.backgroundColor = 'rgb(4, 7, 17)';

  let safariBarCollapsed = false;
  Object.defineProperty(doc, 'elementsFromPoint', {
    configurable: true,
    value: (x: number, y: number) => {
      if (y < 70 && safariBarCollapsed) {
        // Dark gutter sits right at the midpoint (x = 350), while 0.25 (325) and 0.75 (375) sit over bright yellow cards.
        if (Math.abs(x - 350) <= 6) return [nav, doc.body];
        return [nav, yellowCard, doc.body];
      }
      return [nav, doc.body];
    },
  });

  const stop = mountMobileBrandLogo(topbar, fakeHost(DEMO_DOC, { urls: DEMO_URLS }));
  await settle();
  harness.attachLogoRect();
  harness.flushFrame();
  assert.equal(tab.getAttribute('data-contrast-ink'), null);

  // Mobile Safari collapses its floating bar after touch scroll, shifting content under the fixed tabs via visualViewport.
  safariBarCollapsed = true;
  visualViewport.dispatchEvent(new dom.window.Event('resize'));
  harness.flushFrame();
  assert.equal(tab.getAttribute('data-contrast-ink'), 'dark', 'tab inverts to dark ink despite center gutter when Mobile Safari visualViewport resizes');
  assert.equal(nav.hasAttribute('data-adaptive-glass'), true);

  stop();
});

test('the phone wordmark has one place for every tab', () => {
  // Assets had an offset of its own, so the wordmark moved sideways between tabs.
  const css = readFileSync(new URL('../styles/parts/topbar.css', import.meta.url), 'utf8');
  assert.match(css, /\n {2}\.gallery-topbar > \.mobile-brand-logo \{\s*margin-inline-start: calc\(12px \+ var\(--tile-cap-pad-inline\) \+ 1px - \.75em\);/);
  assert.doesNotMatch(css, /\.catalog \.gallery-topbar/);
});
