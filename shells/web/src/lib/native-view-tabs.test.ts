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
  applyNativeSearchQuery,
  computeNativeViewTabsState,
  initNativeViewTabs,
  parseCssColorToRgb01,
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

test('iOS phone layout keeps Liquid Glass tabs + integrated search visible during search and hides on modals', () => {
  document.documentElement.dataset.nativeViewTabs = 'ios';
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  const footer = document.querySelector<HTMLElement>('footer.gallery-footer')!;
  const footerNav = footer.querySelector<HTMLElement>('.gallery-footer-views')!;
  const searchInput = footer.querySelector<HTMLInputElement>('.gallery-search')!;
  searchInput.setAttribute('placeholder', 'Search assets…');
  stubRect(footerNav, { left: 10, top: 780, width: 314, height: 62 });

  try {
    const atRest = computeNativeViewTabsState(document, window);
    assert.ok(atRest);
    assert.equal(atRest.platform, 'ios');
    assert.equal(atRest.state.visible, true);
    assert.equal(atRest.state.placement, 'bottom');
    assert.equal(atRest.state.active, 'catalog');
    assert.equal(atRest.state.searchVisible, true);
    assert.equal(atRest.state.searchPlaceholder, 'Search assets…');
    assert.deepEqual(atRest.state.slot, { x: 10, y: 780, width: 314, height: 62 });

    // On iOS, native UITabBarController + UISearchTab owns search, so active search
    // NEVER hides the native Liquid Glass bar or reverts to non-glass HTML tabs.
    footer.classList.add('is-search-open');
    applyNativeSearchQuery('logo', document);
    const duringSearch = computeNativeViewTabsState(document, window);
    assert.equal(duringSearch?.state.visible, true);
    assert.equal(duringSearch?.state.searchVisible, true);
    assert.equal(duringSearch?.state.searchQuery, 'logo');

    // On macOS narrow windows, AppKit yields to the expanded web search row.
    document.documentElement.dataset.nativeViewTabs = 'mac';
    const macNarrowSearch = computeNativeViewTabsState(document, window);
    assert.equal(macNarrowSearch?.state.visible, false);
    document.documentElement.dataset.nativeViewTabs = 'ios';

    applyNativeSearchQuery('', document);
    footer.classList.remove('is-search-open');

    // Opening a modal dialog hides the native overlay so web dialogs are never occluded.
    const dlg = document.createElement('dialog');
    dlg.setAttribute('open', '');
    document.body.appendChild(dlg);
    const duringModal = computeNativeViewTabsState(document, window);
    assert.equal(duringModal?.state.visible, false);
    dlg.remove();
  } finally {
    applyNativeSearchQuery('', document);
    footer.classList.remove('is-search-open');
    delete document.documentElement.dataset.nativeViewTabs;
  }
});

test('selectNativeViewTab updates location.hash only for known main view keys', () => {
  window.location.hash = '#/tools';
  assert.equal(selectNativeViewTab('unknown', window), false);
  assert.equal(window.location.hash, '#/tools');
  assert.deepEqual(parseCssColorToRgb01('171 62% 12%'), [0.0456, 0.1944, 0.1721]);
  assert.deepEqual(parseCssColorToRgb01('#30ba78'), [0.1882, 0.7294, 0.4706]);
  document.documentElement.style.setProperty('--primary', '18 76% 48%');
  document.documentElement.style.setProperty('--primary-text', '18 82% 34%');
  document.documentElement.style.setProperty('--foreground', '170 25% 42%');
  document.documentElement.dataset.nativeViewTabs = 'ios';
  const morningLight = computeNativeViewTabsState(document, window);
  assert.ok(morningLight && morningLight.state.colors.accent[0] > morningLight.state.colors.accent[2], 'active tab accent tracks design-system --primary-text');
  const lightInactiveLum =
    0.2126 * morningLight!.state.colors.inactive[0] +
    0.7152 * morningLight!.state.colors.inactive[1] +
    0.0722 * morningLight!.state.colors.inactive[2];
  assert.ok(lightInactiveLum <= 0.15, `light theme inactive tabs stay dark for high glass contrast: ${lightInactiveLum}`);

  document.documentElement.dataset.theme = 'dark';
  const morningDark = computeNativeViewTabsState(document, window);
  const darkInactiveLum =
    0.2126 * morningDark!.state.colors.inactive[0] +
    0.7152 * morningDark!.state.colors.inactive[1] +
    0.0722 * morningDark!.state.colors.inactive[2];
  assert.ok(darkInactiveLum >= 0.89, `dark theme inactive tabs lift light for high glass contrast: ${darkInactiveLum}`);

  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.nativeViewTabs;
  document.documentElement.style.removeProperty('--primary');
  document.documentElement.style.removeProperty('--primary-text');
  document.documentElement.style.removeProperty('--foreground');
  assert.equal(selectNativeViewTab('projects', window), true);
  assert.equal(window.location.hash, '#/p');
});

test('iOS Design tool compact layout drives native Liquid Glass mobile tabs and yields during text editing', () => {
  document.documentElement.dataset.nativeViewTabs = 'ios';
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
  const footer = document.querySelector<HTMLElement>('footer.gallery-footer')!;
  footer.hidden = true;

  const layout = document.createElement('div');
  layout.className = 'tool-layout';
  layout.innerHTML = `
    <div class="export-overlay">
      <div class="export-popup is-floating" role="dialog" aria-modal="true"></div>
    </div>
  `;
  const stage = document.createElement('div');
  stage.className = 'tool-stage';
  stage.dataset.designLayout = 'compact';
  stage.innerHTML = `
    <div class="design-compact-actions">
      <button type="button" data-design-tab="design_add"><span>Add</span></button>
      <button type="button" data-design-tab="design_layers" aria-pressed="false"><span>Layer/Page</span></button>
      <button type="button" data-design-tab="design_inspect" aria-pressed="false"><span>Inspect</span></button>
      <button type="button" data-design-tab="design_more"><span>More</span></button>
      <button type="button" class="design-text-done" data-design-tab="design_done" hidden><span>Done</span></button>
    </div>
  `;
  layout.appendChild(stage);
  document.body.appendChild(layout);
  const actionsEl = stage.querySelector<HTMLElement>('.design-compact-actions')!;
  const exportPopup = layout.querySelector<HTMLElement>('.export-popup')!;
  stubRect(actionsEl, { left: 0, top: 784, width: 390, height: 60 });
  stubRect(exportPopup, { left: 0, top: 600, width: 390, height: 300 });

  const inspectBtn = actionsEl.querySelector<HTMLButtonElement>('[data-design-tab="design_inspect"]')!;
  const addBtn = actionsEl.querySelector<HTMLButtonElement>('[data-design-tab="design_add"]')!;
  const doneBtn = actionsEl.querySelector<HTMLButtonElement>('.design-text-done')!;
  let addClicks = 0;
  addBtn.addEventListener('click', () => {
    addClicks++;
  });
  inspectBtn.addEventListener('click', () => {
    const next = inspectBtn.getAttribute('aria-pressed') !== 'true';
    inspectBtn.setAttribute('aria-pressed', String(next));
  });

  try {
    const atRest = computeNativeViewTabsState(document, window);
    assert.ok(atRest);
    assert.equal(atRest.state.visible, true);
    assert.equal(atRest.state.placement, 'bottom');
    assert.equal(atRest.state.searchVisible, false);
    assert.equal(atRest.state.active, 'design_canvas');
    assert.deepEqual(
      atRest.state.tabs.map(item => item.key),
      ['design_canvas', 'design_add', 'design_layers', 'design_inspect', 'design_more'],
    );

    // Selecting design_add triggers the Add menu button without altering active tab.
    assert.equal(selectNativeViewTab('design_add', window, document), true);
    assert.equal(addClicks, 1);

    // Selecting design_inspect toggles Inspect open and moves active to design_inspect.
    assert.equal(selectNativeViewTab('design_inspect', window, document), true);
    assert.equal(inspectBtn.getAttribute('aria-pressed'), 'true');
    const inspectOpen = computeNativeViewTabsState(document, window);
    assert.equal(inspectOpen?.state.active, 'design_inspect');

    // Selecting design_canvas collapses the open sheet back to canvas peek.
    assert.equal(selectNativeViewTab('design_canvas', window, document), true);
    assert.equal(inspectBtn.getAttribute('aria-pressed'), 'false');
    const collapsed = computeNativeViewTabsState(document, window);
    assert.equal(collapsed?.state.active, 'design_canvas');

    // Opening the mobile Export sheet (.tool-layout.export-open) hides native tabs behind the sheet.
    layout.classList.add('export-open');
    const exportOpen = computeNativeViewTabsState(document, window);
    assert.equal(exportOpen?.state.visible, false);
    layout.classList.remove('export-open');

    // Entering text editing shows the HTML Done button above the keyboard and hides native tabs.
    stage.classList.add('is-text-editing');
    doneBtn.hidden = false;
    const textEditing = computeNativeViewTabsState(document, window);
    assert.equal(textEditing?.state.visible, false);
  } finally {
    layout.remove();
    footer.hidden = false;
    delete document.documentElement.dataset.nativeViewTabs;
  }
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
