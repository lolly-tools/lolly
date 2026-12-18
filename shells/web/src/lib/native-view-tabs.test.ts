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
globalThis.localStorage = dom.window.localStorage;
globalThis.MutationObserver = dom.window.MutationObserver;
(globalThis as { Element?: unknown }).Element = dom.window.Element;

const {
  applyNativeSearchQuery,
  computeNativeViewTabsState,
  initNativeViewTabs,
  isSlotOccluded,
  parseCssColorToRgb01,
  selectNativeViewTab,
  setNativeLiquidGlassEnabled,
  triggerNativeTopAction,
} = await import('./native-view-tabs.ts');
const {
  isLiquidGlassCapable,
  isLiquidGlassEnabled,
  LIQUID_GLASS_STORAGE_KEY,
} = await import('./liquid-glass-pref.ts');
const { isAppleGlassPlatform } = await import('./ui-manner.ts');
const { liquidGlassRow } = await import('../views/profile/prefs.ts');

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

    // On macOS narrow windows (<= 640px), AppKit yields cleanly at rest and during
    // search so WebKit's Mobile Liquid Glass bottom capsule + search orb take over.
    document.documentElement.dataset.nativeViewTabs = 'mac';
    const macNarrowSearch = computeNativeViewTabsState(document, window);
    assert.equal(macNarrowSearch?.state.visible, false);
    footer.classList.remove('is-search-open');
    const macNarrowRest = computeNativeViewTabsState(document, window);
    assert.equal(macNarrowRest?.state.visible, false);
    assert.deepEqual(macNarrowRest?.state.actions, []);
    footer.classList.add('is-search-open');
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

test('measures top-right Liquid Glass action cluster, checks occlusion independently, and forwards taps', () => {
  document.documentElement.dataset.nativeViewTabs = 'mac';
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
  const topbar = document.querySelector<HTMLElement>('.gallery-topbar')!;
  const wrap = topbar.querySelector<HTMLElement>('.view-toggle-wrap')!;
  stubRect(wrap, { left: 160, top: 8, width: 640, height: 42 });

  const cluster = document.createElement('div');
  cluster.className = 'gallery-topright';
  cluster.innerHTML = `
    <button type="button" class="search-fab" data-spotlight-open aria-label="Search"></button>
    <button type="button" class="filter-fab has-active" aria-label="View options" aria-expanded="false"></button>
    <button type="button" class="history-fab" aria-label="Saved sessions"><span class="history-fab-count">4</span></button>
    <div class="workspace-pill" data-idle="1"><button type="button" class="workspace-pill-btn" data-workspace-trigger="1" aria-label="Workspace"></button></div>
    <a href="#/settings" class="profile-link" aria-label="Open settings" aria-expanded="false"><span class="profile-link-name">Andy</span><span class="notification-badge">2</span></a>
    <div class="filter-popover view-options" hidden></div>
  `;
  topbar.appendChild(cluster);
  stubRect(cluster, { left: 960, top: 8, width: 300, height: 40 });
  const searchBtn = cluster.querySelector<HTMLButtonElement>('.search-fab')!;
  const sortBtn = cluster.querySelector<HTMLButtonElement>('.filter-fab')!;
  const historyBtn = cluster.querySelector<HTMLButtonElement>('.history-fab')!;
  const historyCount = cluster.querySelector<HTMLElement>('.history-fab-count')!;
  const wsBtn = cluster.querySelector<HTMLButtonElement>('[data-workspace-trigger]')!;
  const profileLink = cluster.querySelector<HTMLAnchorElement>('.profile-link')!;
  const profileName = cluster.querySelector<HTMLElement>('.profile-link-name')!;
  const notifBadge = cluster.querySelector<HTMLElement>('.notification-badge')!;
  const filterPop = cluster.querySelector<HTMLElement>('.filter-popover')!;

  stubRect(searchBtn, { left: 960, top: 8, width: 40, height: 40 });
  stubRect(sortBtn, { left: 1008, top: 8, width: 40, height: 40 });
  stubRect(historyBtn, { left: 1056, top: 8, width: 40, height: 40 });
  stubRect(historyCount, { left: 1084, top: 4, width: 16, height: 16 });
  stubRect(wsBtn, { left: 1104, top: 8, width: 40, height: 40 });
  stubRect(profileLink, { left: 1152, top: 8, width: 96, height: 40 });
  stubRect(profileName, { left: 1190, top: 14, width: 44, height: 20 });
  stubRect(notifBadge, { left: 1236, top: 4, width: 16, height: 16 });

  let sortClicks = 0;
  sortBtn.addEventListener('click', () => {
    sortClicks++;
    sortBtn.setAttribute('aria-expanded', 'true');
  });

  try {
    const res = computeNativeViewTabsState(document, window);
    assert.ok(res);
    assert.deepEqual(
      res.state.actions?.map((a) => a.key),
      ['search', 'sort', 'history', 'workspace', 'profile'],
    );
    const sortAct = res.state.actions?.find((a) => a.key === 'sort');
    assert.equal(sortAct?.dot, true);
    const histAct = res.state.actions?.find((a) => a.key === 'history');
    assert.equal(histAct?.badge, '4');
    const profAct = res.state.actions?.find((a) => a.key === 'profile');
    assert.equal(profAct?.title, 'Andy');
    assert.equal(profAct?.badge, '2');

    // Triggering 'sort' clicks the real DOM button and updates expanded state.
    assert.equal(triggerNativeTopAction('sort', document, window), true);
    assert.equal(sortClicks, 1);

    // Dropdown opening BELOW .gallery-topright (y=56) keeps both top tabs and top actions visible!
    filterPop.hidden = false;
    stubRect(filterPop, { left: 980, top: 56, width: 280, height: 320 });
    const dropdownBelow = computeNativeViewTabsState(document, window);
    assert.equal(dropdownBelow?.state.visible, true);
    assert.equal(dropdownBelow?.state.actions?.length, 5);
    assert.equal(dropdownBelow?.state.actions?.find((a) => a.key === 'sort')?.expanded, true);

    // If a sheet overlaps an action button (e.g. mobile filter-backdrop scrim), it occludes cleanly.
    stubRect(filterPop, { left: 950, top: 0, width: 330, height: 400 });
    assert.equal(isSlotOccluded(document, { x: 1008, y: 8, width: 40, height: 40 }, window), true);
    const overlapped = computeNativeViewTabsState(document, window);
    assert.equal(overlapped?.state.actions?.length, 0);
    assert.equal(overlapped?.state.visible, true, 'non-overlapped centered tab capsule stays visible');

    // On iOS a covered button keeps its place, hidden, so the tab bar does not resize.
    document.documentElement.dataset.nativeViewTabs = 'ios';
    const iosOverlapped = computeNativeViewTabsState(document, window);
    const hiddenKeys = iosOverlapped?.state.actions?.filter((a) => a.hidden).map((a) => a.key);
    assert.ok(hiddenKeys && hiddenKeys.length > 0, 'covered buttons are listed as hidden');
    assert.equal(iosOverlapped?.coveredActions.length, 0, 'a hidden button is not covered by a native capsule');

    // An open sheet (the asset details dialog) hides every native button, so none is drawn over its close button.
    filterPop.hidden = true;
    const sheet = document.createElement('dialog');
    sheet.className = 'cat-details';
    sheet.setAttribute('open', '');
    document.body.appendChild(sheet);
    try {
      const underSheet = computeNativeViewTabsState(document, window);
      assert.ok((underSheet?.state.actions?.length ?? 0) > 0, 'the buttons keep their places');
      assert.ok(underSheet?.state.actions?.every((a) => a.hidden === true), 'every button under an open sheet is hidden');
      assert.equal(underSheet?.state.visible, false, 'the tab bar leaves too');
    } finally {
      sheet.remove();
    }
  } finally {
    cluster.remove();
    delete document.documentElement.dataset.nativeViewTabs;
  }
});

test('initNativeViewTabs updates active tab during browseSwap once incoming nav is visible and reconciles when data-browse-swap clears on <html>', async () => {
  document.documentElement.dataset.nativeViewTabs = 'ios';
  Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
  const wrap = document.querySelector<HTMLElement>('.gallery-topbar .view-toggle-wrap')!;
  stubRect(wrap, { left: 84, top: 8, width: 420, height: 42 });

  const calls: Array<{ cmd: string; active: string | null; visible: boolean }> = [];
  const tauriWin = window as unknown as {
    __TAURI_INTERNALS__?: {
      invoke: (cmd: string, args?: { state?: { active: string | null; visible: boolean } }) => Promise<void>;
    };
  };
  tauriWin.__TAURI_INTERNALS__ = {
    invoke: async (cmd, args) => {
      calls.push({
        cmd,
        active: args?.state?.active ?? null,
        visible: args?.state?.visible ?? false,
      });
    },
  };

  const dispose = initNativeViewTabs();
  const waitTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 25));

  try {
    assert.equal(calls.at(-1)?.active, 'tools');

    // Simulate navigateBrowseTabs setting data-browse-swap on <html>, briefly hiding/clearing
    // the outgoing topbar slot, mounting Utilities, and then deleting data-browse-swap on <html>.
    document.documentElement.dataset.browseSwap = '1';
    stubRect(wrap, { left: 0, top: 0, width: 0, height: 0 });
    wrap.setAttribute('data-test-mid-swap', '1');
    await waitTurn();
    assert.equal(calls.at(-1)?.active, 'tools', 'mid-swap empty slot does not flicker visible:false to native UIKit');

    // Incoming view mounts with Utilities active while browseSwap transition is still animating.
    stubRect(wrap, { left: 84, top: 8, width: 420, height: 42 });
    const toolsOpt = wrap.querySelector<HTMLElement>('[data-vt="tools"]')!;
    const utilOpt = wrap.querySelector<HTMLElement>('[data-vt="utilities"]')!;
    toolsOpt.classList.remove('is-active');
    toolsOpt.removeAttribute('aria-current');
    utilOpt.classList.add('is-active');
    utilOpt.setAttribute('aria-current', 'page');
    await waitTurn();
    assert.equal(calls.at(-1)?.active, 'utilities', 'active indicator advances immediately once incoming topbar mounts');

    // Also verify clearing data-browse-swap on <html> triggers reconciliation if a transition hid tabs.
    stubRect(wrap, { left: 0, top: 0, width: 0, height: 0 });
    utilOpt.classList.remove('is-active');
    await waitTurn();
    assert.equal(calls.at(-1)?.visible, true, 'still suppressed while browseSwap holds and slot is empty');

    delete document.documentElement.dataset.browseSwap;
    await waitTurn();
    assert.equal(calls.at(-1)?.visible, false, 'removing data-browse-swap from <html> triggers MutationObserver flush');
  } finally {
    const toolsOpt = wrap.querySelector<HTMLElement>('[data-vt="tools"]')!;
    const utilOpt = wrap.querySelector<HTMLElement>('[data-vt="utilities"]')!;
    utilOpt.classList.remove('is-active');
    utilOpt.removeAttribute('aria-current');
    toolsOpt.classList.add('is-active');
    toolsOpt.setAttribute('aria-current', 'page');
    dispose();
    delete tauriWin.__TAURI_INTERNALS__;
    delete document.documentElement.dataset.browseSwap;
    delete document.documentElement.dataset.nativeViewTabs;
  }
});

test('Liquid Glass setting renders only on capable native iOS/iPadOS/macOS shells, never from browser UA or older Mac titlebars', () => {
  const fakePv = { jellyOn: false, liquidGlassState: true } as unknown as Parameters<typeof liquidGlassRow>[0];
  try {
    // Web browsers (including Safari on iPhone/iPad/Mac), Windows, Linux, Android:
    assert.equal(isLiquidGlassCapable(document), false);
    assert.equal(liquidGlassRow(fakePv, true), '');

    // Older macOS with unified titlebar (data-native-titlebar="mac") but no NSGlassEffectView capability:
    document.documentElement.setAttribute('data-native-titlebar', 'mac');
    assert.equal(isLiquidGlassCapable(document), false);
    assert.equal(liquidGlassRow(fakePv, true), '');
    assert.equal(
      isAppleGlassPlatform(document, {
        platform: 'MacIntel',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15',
        maxTouchPoints: 0,
      }),
      false,
      'older Mac native build without capability attribute does not enable glass when titlebar alone is set',
    );

    // Capable native iOS 26+ and macOS 26+ shells:
    document.documentElement.setAttribute('data-liquid-glass-capable', 'ios');
    assert.equal(isLiquidGlassCapable(document), true);
    assert.match(liquidGlassRow(fakePv, true), /id="liquid-glass-pref"[^>]*checked/);

    document.documentElement.setAttribute('data-liquid-glass-capable', 'mac');
    assert.equal(isLiquidGlassCapable(document), true);
    assert.match(liquidGlassRow(fakePv, false), /id="liquid-glass-pref"/);
    assert.doesNotMatch(liquidGlassRow(fakePv, false), /checked/);
  } finally {
    document.documentElement.removeAttribute('data-native-titlebar');
    document.documentElement.removeAttribute('data-liquid-glass-capable');
  }
});

test('setNativeLiquidGlassEnabled atomically switches input ownership, cancels stale frames, and preserves active tab, search text, focus, and Mac titlebar', async () => {
  localStorage.removeItem(LIQUID_GLASS_STORAGE_KEY);
  document.documentElement.setAttribute('data-liquid-glass-capable', 'ios');
  document.documentElement.setAttribute('data-native-view-tabs', 'ios');
  document.documentElement.setAttribute('data-apple-glass', '1');
  document.documentElement.setAttribute('data-native-titlebar', 'mac');
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });

  const footer = document.querySelector<HTMLElement>('footer.gallery-footer')!;
  footer.hidden = false;
  const footerNav = footer.querySelector<HTMLElement>('.gallery-footer-views')!;
  const searchWrap = footer.querySelector<HTMLElement>('.gallery-search-wrap')!;
  const searchInput = footer.querySelector<HTMLInputElement>('.gallery-search')!;
  stubRect(footerNav, { left: 10, top: 780, width: 314, height: 62 });

  const invokeCalls: Array<{ visible: boolean; searchQuery: string; liquidGlassEnabled?: boolean }> = [];
  const holdBox: { resolve: (() => void) | null } = { resolve: null };
  let holdNextInvoke = false;

  const tauriWin = window as unknown as {
    __TAURI_INTERNALS__?: {
      invoke: (cmd: string, args?: { state?: { visible?: boolean; searchQuery?: string; liquidGlassEnabled?: boolean } }) => Promise<void>;
    };
    __lollyNativeTabs?: { sync: () => void };
  };
  tauriWin.__TAURI_INTERNALS__ = {
    invoke: (cmd, args) => {
      assert.equal(cmd, 'mobile_sync_view_tabs');
      invokeCalls.push({
        visible: Boolean(args?.state?.visible),
        searchQuery: args?.state?.searchQuery ?? '',
        liquidGlassEnabled: args?.state?.liquidGlassEnabled,
      });
      if (holdNextInvoke) {
        holdNextInvoke = false;
        return new Promise<void>((resolve) => {
          holdBox.resolve = resolve;
        });
      }
      return Promise.resolve();
    },
  };

  let pendingRaf: FrameRequestCallback | null = null;
  const origRaf = window.requestAnimationFrame;
  const origCaf = window.cancelAnimationFrame;
  window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    pendingRaf = cb;
    return 77;
  }) as typeof window.requestAnimationFrame;
  window.cancelAnimationFrame = ((id: number) => {
    if (id === 77) pendingRaf = null;
  }) as typeof window.cancelAnimationFrame;

  const dispose = initNativeViewTabs();
  try {
    // Fresh install defaults to On; native controls own input and HTML nav/search are inert.
    assert.equal(isLiquidGlassEnabled(document), true);
    assert.equal(footerNav.hasAttribute('inert'), true);
    assert.equal(searchWrap.hasAttribute('inert'), true);

    // Type a search query in progress and queue a sync frame right before turning Off.
    applyNativeSearchQuery('poster', document);
    searchInput.focus();
    tauriWin.__lollyNativeTabs?.sync();
    assert.ok(pendingRaf, 'sync frame is queued');

    // Turn Off: hold native hide completion to prove HTML controls stay inert until native hides!
    holdNextInvoke = true;
    const offPromise = setNativeLiquidGlassEnabled(false, window, document);
    assert.equal(pendingRaf, null, 'queued rAF update was invalidated so an old frame cannot resurrect the native overlay');
    assert.equal(invokeCalls.at(-1)?.visible, false);
    assert.equal(invokeCalls.at(-1)?.liquidGlassEnabled, false);
    assert.equal(footerNav.hasAttribute('inert'), true, 'HTML controls remain inert while awaiting native hide');

    holdBox.resolve?.();
    await offPromise;

    // Now solid HTML controls own input with zero duplicate targets, search & active tab preserved.
    assert.equal(localStorage.getItem(LIQUID_GLASS_STORAGE_KEY), '0');
    assert.equal(isLiquidGlassEnabled(document), false);
    assert.equal(document.documentElement.getAttribute('data-liquid-glass'), 'off');
    assert.equal(document.documentElement.hasAttribute('data-native-view-tabs'), false);
    assert.equal(document.documentElement.hasAttribute('data-apple-glass'), false);
    assert.equal(document.documentElement.getAttribute('data-native-titlebar'), 'mac', 'Mac titlebar marker stays intact');
    assert.equal(isAppleGlassPlatform(document, window.navigator), false);
    assert.equal(footerNav.hasAttribute('inert'), false);
    assert.equal(searchWrap.hasAttribute('inert'), false);
    assert.equal(searchInput.value, 'poster', 'search text preserved when turning Off');
    assert.equal(document.activeElement, searchInput, 'search focus preserved on solid search field');
    assert.equal(footerNav.querySelector('.is-active')?.getAttribute('data-vt'), 'catalog', 'active tab preserved');

    // Simulate app relaunch while Off: initNativeViewTabs keeps solid controls active and sends hidden native state.
    const countBeforeRelaunch = invokeCalls.length;
    const relaunchDispose = initNativeViewTabs();
    assert.equal(invokeCalls.length, countBeforeRelaunch + 1);
    assert.equal(invokeCalls.at(-1)?.visible, false);
    assert.equal(invokeCalls.at(-1)?.liquidGlassEnabled, false);
    assert.equal(footerNav.hasAttribute('inert'), false);
    relaunchDispose();

    // Turn back On with an updated search in progress: hold native mount to prove HTML controls keep input until native is ready!
    applyNativeSearchQuery('brand guidelines', document);
    holdNextInvoke = true;
    const onPromise = setNativeLiquidGlassEnabled(true, window, document);
    assert.equal(invokeCalls.at(-1)?.visible, true);
    assert.equal(invokeCalls.at(-1)?.liquidGlassEnabled, true);
    assert.equal(invokeCalls.at(-1)?.searchQuery, 'brand guidelines');
    assert.equal(footerNav.hasAttribute('inert'), false, 'solid HTML controls stay active until native controls finish mounting');

    holdBox.resolve?.();
    await onPromise;

    assert.equal(localStorage.getItem(LIQUID_GLASS_STORAGE_KEY), null);
    assert.equal(isLiquidGlassEnabled(document), true);
    assert.equal(document.documentElement.hasAttribute('data-liquid-glass'), false);
    assert.equal(document.documentElement.getAttribute('data-native-view-tabs'), 'ios');
    assert.equal(document.documentElement.getAttribute('data-apple-glass'), '1');
    assert.equal(footerNav.hasAttribute('inert'), true, 'HTML controls become inert once native controls are ready');
    assert.equal(searchWrap.hasAttribute('inert'), true);
    assert.equal(searchInput.value, 'brand guidelines', 'search text preserved when turning back On');
  } finally {
    dispose();
    window.requestAnimationFrame = origRaf;
    window.cancelAnimationFrame = origCaf;
    localStorage.removeItem(LIQUID_GLASS_STORAGE_KEY);
    applyNativeSearchQuery('', document);
    delete tauriWin.__TAURI_INTERNALS__;
    document.documentElement.removeAttribute('data-liquid-glass');
    document.documentElement.removeAttribute('data-liquid-glass-capable');
    document.documentElement.removeAttribute('data-native-view-tabs');
    document.documentElement.removeAttribute('data-apple-glass');
    document.documentElement.removeAttribute('data-native-titlebar');
  }
});
