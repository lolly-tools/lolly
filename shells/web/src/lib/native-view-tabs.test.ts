// SPDX-License-Identifier: MPL-2.0
/**
 * native-view-tabs - web-to-native bridge and gated stylesheet contract for
 * Apple Liquid Glass main view tabs on macOS 26+ and iOS/iPadOS 26+.
 *
 * Run with: node --test shells/web/src/lib/native-view-tabs.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(
  `<!doctype html><html><body>
    <div id="view">
      <div class="gallery-topbar">
        <div class="view-toggle-wrap">
          <nav class="view-toggle">
            <a href="#/tools" class="view-toggle-opt is-active" aria-current="page" data-vt="tools"><span class="view-toggle-label">Tools</span></a>
            <a href="#/u" class="view-toggle-opt" data-vt="utilities"><span class="view-toggle-label">Utilities</span></a>
            <a href="#/a" class="view-toggle-opt" data-vt="catalog"><span class="view-toggle-label">Assets</span></a>
            <a href="#/p" class="view-toggle-opt" data-vt="projects"><span class="view-toggle-label">Projects</span></a>
          </nav>
        </div>
      </div>
    </div>
    <footer class="gallery-footer">
      <nav class="view-toggle gallery-footer-views">
        <a href="#/tools" class="view-toggle-opt" data-vt="tools"><span class="view-toggle-label">Tools</span></a>
        <a href="#/u" class="view-toggle-opt" data-vt="utilities"><span class="view-toggle-label">Utilities</span></a>
        <a href="#/a" class="view-toggle-opt is-active" aria-current="page" data-vt="catalog"><span class="view-toggle-label">Assets</span></a>
        <a href="#/p" class="view-toggle-opt" data-vt="projects"><span class="view-toggle-label">Projects</span></a>
      </nav>
      <div class="gallery-search-wrap"><input class="gallery-search" type="text"></div>
    </footer>
  </body></html>`,
  { url: 'https://lolly.tools/#/tools' },
);

globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.MutationObserver = dom.window.MutationObserver;
(globalThis as { Element?: unknown }).Element = dom.window.Element;

const {
  computeNativeViewTabsState,
  initNativeViewTabs,
  selectNativeViewTab,
} = await import('./native-view-tabs.ts');

function stubRect(el: Element | null, rect: { left: number; top: number; width: number; height: number }): void {
  if (!el) return;
  (el as HTMLElement).getBoundingClientRect = () => ({
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  });
}

test('outside macOS and iOS native-view-tabs shells it computes nothing and installs zero listeners', () => {
  delete document.documentElement.dataset.nativeViewTabs;
  assert.equal(computeNativeViewTabsState(document, window), null);

  let added = 0;
  const original = window.addEventListener.bind(window);
  window.addEventListener = ((...args: Parameters<typeof window.addEventListener>) => {
    added++;
    original(...args);
  }) as typeof window.addEventListener;
  try {
    initNativeViewTabs();
    document.documentElement.dataset.nativeViewTabs = 'mac';
    initNativeViewTabs(); // attribute set, but no __TAURI_INTERNALS__
  } finally {
    window.addEventListener = original;
    delete document.documentElement.dataset.nativeViewTabs;
  }
  assert.equal(added, 0);
});

test('macOS desktop layout reports top placement, localized labels, active tab, and compact icon threshold', () => {
  document.documentElement.dataset.nativeViewTabs = 'mac';
  document.documentElement.dataset.theme = 'dark';
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
  const wrap = document.querySelector('.gallery-topbar .view-toggle-wrap');
  stubRect(wrap, { left: 84, top: 8, width: 880, height: 42 });

  try {
    const res = computeNativeViewTabsState(document, window);
    assert.ok(res);
    assert.equal(res.platform, 'mac');
    assert.equal(res.state.visible, true);
    assert.equal(res.state.placement, 'top');
    assert.equal(res.state.active, 'tools');
    assert.equal(res.state.dark, true);
    assert.equal(res.state.compactIconsOnly, false);
    assert.deepEqual(
      res.state.tabs.map((item) => item.key),
      ['tools', 'utilities', 'catalog', 'projects'],
    );
    assert.deepEqual(res.state.slot, { x: 84, y: 8, width: 880, height: 42 });

    // Tight container (e.g. narrow window with open edge dock) flips compactIconsOnly.
    stubRect(wrap, { left: 84, top: 8, width: 320, height: 42 });
    const compact = computeNativeViewTabsState(document, window);
    assert.equal(compact?.state.compactIconsOnly, true);
  } finally {
    delete document.documentElement.dataset.nativeViewTabs;
    delete document.documentElement.dataset.theme;
  }
});

test('iOS phone layout reports bottom placement and yields cleanly when search expands or a modal opens', () => {
  document.documentElement.dataset.nativeViewTabs = 'ios';
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  const footer = document.querySelector<HTMLElement>('footer.gallery-footer')!;
  const footerNav = footer.querySelector<HTMLElement>('.gallery-footer-views')!;
  stubRect(footerNav, { left: 10, top: 780, width: 314, height: 48 });

  try {
    const atRest = computeNativeViewTabsState(document, window);
    assert.ok(atRest);
    assert.equal(atRest.platform, 'ios');
    assert.equal(atRest.state.visible, true);
    assert.equal(atRest.state.placement, 'bottom');
    assert.equal(atRest.state.active, 'catalog');
    assert.deepEqual(atRest.state.slot, { x: 10, y: 780, width: 314, height: 48 });

    // Expanding mobile search hides the native bottom tab bar so the expanded web search row owns the band.
    footer.classList.add('is-search-open');
    const duringSearch = computeNativeViewTabsState(document, window);
    assert.equal(duringSearch?.state.visible, false);
    assert.equal(duringSearch?.state.slot, null);
    footer.classList.remove('is-search-open');

    // Opening a modal dialog hides the native overlay so web dialogs are never occluded.
    const dlg = document.createElement('dialog');
    dlg.setAttribute('open', '');
    document.body.appendChild(dlg);
    const duringModal = computeNativeViewTabsState(document, window);
    assert.equal(duringModal?.state.visible, false);
    dlg.remove();
  } finally {
    footer.classList.remove('is-search-open');
    delete document.documentElement.dataset.nativeViewTabs;
  }
});

test('selectNativeViewTab updates location.hash only for known main view keys', () => {
  window.location.hash = '#/tools';
  assert.equal(selectNativeViewTab('unknown', window), false);
  assert.equal(window.location.hash, '#/tools');
  assert.equal(selectNativeViewTab('projects', window), true);
  assert.equal(window.location.hash, '#/p');
});

test('every rule in native-view-tabs.css is gated on html[data-native-view-tabs]', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const css = readFileSync(
    join(here, '..', 'styles', 'parts', 'native-view-tabs.css'),
    'utf8',
  ).replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [
    ...css.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g),
  ]
    .flatMap((m) => (m[1] ?? '').split(','))
    .map((s) => s.trim())
    .filter(Boolean);
  assert.ok(selectors.length >= 4, 'native-view-tabs.css has gated selectors');
  for (const s of selectors) {
    assert.ok(
      s.startsWith('html[data-native-view-tabs="mac"]') ||
        s.startsWith('html[data-native-view-tabs="ios"]'),
      `ungated selector in native-view-tabs.css: ${s}`,
    );
  }
});
