// SPDX-License-Identifier: MPL-2.0
/*
 * The top-level view switcher's shell boundary. The animated Jelly form is a
 * progressive web enhancement; Tauri must retain the native icon+label links
 * because real WKWebView builds can mis-composite Jelly's overflow canvas and
 * hidden sizing clone.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;

const {
  catalogHasNoUtilities,
  jellyNavSupportedInCurrentShell,
  viewToggle,
  VIEW_TOGGLE_HREFS,
  syncViewToggleIndicator,
  setViewToggleActive,
  _resetViewToggleIndicatorForTests,
} = await import('./view-toggle.ts');

test('Tools uses an explicit gallery route on every browse tab and in the animated switcher', () => {
  assert.equal(VIEW_TOGGLE_HREFS.tools, '#/tools');
  for (const active of ['tools', 'utilities', 'catalog', 'projects'] as const) {
    const wrapper = dom.window.document.createElement('div');
    wrapper.innerHTML = viewToggle(active);
    assert.equal(wrapper.querySelector('[data-vt="tools"]')?.getAttribute('href'), '#/tools');
  }
});

test('the animated Jelly view switcher remains available in an ordinary browser', () => {
  delete (window as typeof window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  assert.equal(jellyNavSupportedInCurrentShell(), true);
});

test('Tauri shells use the stable native icon-and-label switcher', () => {
  (window as typeof window & { __TAURI_INTERNALS__?: { invoke: () => Promise<void> } }).__TAURI_INTERNALS__ = {
    invoke: async () => undefined,
  };

  assert.equal(jellyNavSupportedInCurrentShell(), false);
  const html = viewToggle('tools');
  for (const label of ['Tools', 'Utilities', 'Assets', 'Projects']) {
    assert.match(html, new RegExp(`<span class="view-toggle-label">${label}</span>`));
  }
  assert.match(html, /aria-current="page"/);
});

test('the Utilities tab leaves when the loaded catalogue holds no utility, and only then', () => {
  assert.equal(catalogHasNoUtilities(undefined), false, 'no index yet: keep the tab, never flicker');
  assert.equal(catalogHasNoUtilities({ tools: [{ category: 'utility' }, { category: 'product' }] }), false);
  assert.equal(catalogHasNoUtilities({ tools: [{ category: 'product' }, { category: 'event' }] }), true);
  const g = globalThis as { __toolIndex?: { tools: Array<{ id: string; category: string }> } };
  try {
    g.__toolIndex = { tools: [{ id: 'pricing-table', category: 'product' }, { id: 'qr-code', category: 'everyone' }] };
    const wrapper = dom.window.document.createElement('div');
    wrapper.innerHTML = viewToggle('tools');
    assert.equal(wrapper.querySelector('[data-vt="utilities"]'), null, 'a partner given no utilities sees no empty tab');
    g.__toolIndex = { tools: [{ id: 'compress-pdf', category: 'utility' }] };
    wrapper.innerHTML = viewToggle('tools');
    assert.ok(wrapper.querySelector('[data-vt="utilities"]'), 'a catalogue with a utility keeps the tab');
  } finally { delete g.__toolIndex; }
});

function stubNavRects(nav: HTMLElement): void {
  nav.getBoundingClientRect = () => ({ left: 10, top: 20, width: 320, height: 48, right: 330, bottom: 68, x: 10, y: 20, toJSON: () => ({}) });
  const opts = [...nav.querySelectorAll<HTMLElement>('.view-toggle-opt')];
  opts.forEach((opt, i) => {
    const left = 14 + i * 78;
    opt.getBoundingClientRect = () => ({ left, top: 24, width: 76, height: 40, right: left + 76, bottom: 64, x: left, y: 24, toJSON: () => ({}) });
  });
}

test('sliding indicator pill places cleanly and runs a compositor FLIP transform across tab changes', () => {
  _resetViewToggleIndicatorForTests();
  const host = dom.window.document.createElement('div');
  host.innerHTML = viewToggle('tools', { className: 'gallery-footer-views' });
  const nav = host.querySelector<HTMLElement>('.view-toggle')!;
  const pill = nav.querySelector<HTMLElement>('.view-toggle-pill')!;
  stubNavRects(nav);

  const calls: Array<{ frames: Keyframe[]; opts: KeyframeAnimationOptions }> = [];
  pill.animate = ((frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    calls.push({ frames, opts });
    return { cancel() {} } as unknown as Animation;
  }) as unknown as typeof pill.animate;

  // Initial mount snaps without animating.
  syncViewToggleIndicator(nav, { scope: 'footer' });
  assert.equal(nav.hasAttribute('data-pill-ready'), true);
  assert.equal(pill.style.left, '4px');
  assert.equal(pill.style.width, '76px');
  assert.equal(calls.length, 0);

  // Switching in-place updates active semantics and plays FLIP transform from tools -> catalog.
  setViewToggleActive(nav, 'catalog', { scope: 'footer' });
  assert.equal(nav.querySelector('[data-vt="catalog"]')?.getAttribute('aria-current'), 'page');
  assert.equal(nav.querySelector('[data-vt="tools"]')?.getAttribute('aria-current'), null);
  assert.equal(nav.querySelector('[data-vt="tools"]')?.getAttribute('data-sfx'), 'navigate');
  assert.equal(pill.style.left, '160px');
  assert.equal(calls.length, 1);
  assert.match(String(calls[0]!.frames[0]!.transform), /translate3d\(-156px, 0px, 0\)/);
  assert.equal(calls[0]!.frames[1]!.transform, 'translate3d(0, 0, 0) scale(1, 1)');
});

test('sliding indicator respects reduced motion and keeps topbar and footer scopes independent', () => {
  _resetViewToggleIndicatorForTests();
  const topWrap = dom.window.document.createElement('div');
  topWrap.innerHTML = viewToggle('tools');
  const topNav = topWrap.querySelector<HTMLElement>('.view-toggle')!;
  stubNavRects(topNav);

  const footWrap = dom.window.document.createElement('div');
  footWrap.innerHTML = viewToggle('tools', { className: 'gallery-footer-views' });
  const footNav = footWrap.querySelector<HTMLElement>('.view-toggle')!;
  stubNavRects(footNav);

  syncViewToggleIndicator(topNav, { scope: 'topbar' });
  syncViewToggleIndicator(footNav, { scope: 'footer' });

  // Update footer first, then verify a fresh topbar still remembers its own previous tab.
  setViewToggleActive(footNav, 'projects', { scope: 'footer' });

  const nextTopWrap = dom.window.document.createElement('div');
  nextTopWrap.innerHTML = viewToggle('projects');
  const nextTopNav = nextTopWrap.querySelector<HTMLElement>('.view-toggle')!;
  const nextTopPill = nextTopNav.querySelector<HTMLElement>('.view-toggle-pill')!;
  stubNavRects(nextTopNav);
  let animated = 0;
  nextTopPill.animate = (() => { animated++; return { cancel() {} } as unknown as Animation; }) as unknown as typeof nextTopPill.animate;
  syncViewToggleIndicator(nextTopNav, { scope: 'topbar' });
  assert.equal(animated, 1, 'topbar scope animates independently of footer scope');

  // Under data-a11y-motion="reduce", pill snaps without animating.
  dom.window.document.documentElement.dataset.a11yMotion = 'reduce';
  try {
    const footPill = footNav.querySelector<HTMLElement>('.view-toggle-pill')!;
    let reducedAnimated = 0;
    footPill.animate = (() => { reducedAnimated++; return { cancel() {} } as unknown as Animation; }) as unknown as typeof footPill.animate;
    setViewToggleActive(footNav, 'tools', { scope: 'footer' });
    assert.equal(reducedAnimated, 0, 'reduced motion skips pill animation');
  } finally {
    delete dom.window.document.documentElement.dataset.a11yMotion;
  }
});
