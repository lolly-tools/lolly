// SPDX-License-Identifier: MPL-2.0
/**
 * History shortcut presence across all four top-level browse views (Tools, Projects,
 * Assets, Utilities). Keeping `.history-fab` in `.gallery-topright` on every view
 * prevents `--topright-w` from changing and nudging the desktop tab pill sideways.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/views/gallery-history-fab.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://example.test/#/u' });
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  localStorage: dom.window.localStorage,
  sessionStorage: dom.window.sessionStorage,
  HTMLElement: dom.window.HTMLElement,
});

const { projectsTopRight } = await import('./projects-topbar.ts');
const { catalogTopbarHtml } = await import('./assets/tiles.ts');
const { viewTopbarHtml, historyFabHtml, syncHistoryFab } = await import('../components/view-topbar.ts');
const { viewOptionsButtonHtml } = await import('../components/view-options.ts');

const mount = (html: string): HTMLElement => {
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  return wrap;
};

test('all four top-level views render .history-fab in .gallery-topright with zero or more saved sessions', () => {
  const toolsBar = mount(viewTopbarHtml({
    active: 'tools',
    right: `${viewOptionsButtonHtml('gallery-viewopts', { controls: 'filter-popover' })}${historyFabHtml(0)}`,
    profile: { firstname: 'Andy' },
  }));
  const utilitiesBar = mount(viewTopbarHtml({
    active: 'utilities',
    right: `${viewOptionsButtonHtml('gallery-viewopts', { controls: 'filter-popover' })}${historyFabHtml(0)}`,
    profile: { firstname: 'Andy' },
  }));
  const projectsBar = mount(viewTopbarHtml({
    active: 'projects',
    right: projectsTopRight(null, false),
    profile: { firstname: 'Andy' },
  }));
  const assetsBar = mount(catalogTopbarHtml({
    allAssets: [],
    viewOptsOpen: false,
    favView: 'gallery',
    favStripOn: true,
    catLayout: 'grid',
    cardSize: 'medium',
    catDensity: 'comfortable',
    sortBy: 'default',
    sortRev: false,
    filterType: 'all',
    showHidden: false,
    profile: { firstname: 'Andy' },
    filters: { catalogFilterHtml: () => '' },
  } as never));

  for (const [name, bar] of [
    ['tools', toolsBar],
    ['utilities', utilitiesBar],
    ['projects', projectsBar],
    ['assets', assetsBar],
  ] as const) {
    const fab = bar.querySelector<HTMLElement>('.gallery-topright .history-fab');
    assert.ok(fab, `${name} topbar renders .history-fab`);
    assert.equal(fab.hidden, false, `${name} .history-fab is visible`);
  }
});

test('syncHistoryFab hides only the count badge at zero and keeps .history-fab visible', () => {
  const wrap = mount(historyFabHtml(2));
  const fab = wrap.querySelector<HTMLButtonElement>('.history-fab')!;
  const badge = fab.querySelector<HTMLElement>('.history-fab-count')!;
  assert.equal(badge.hidden, false);
  assert.equal(badge.textContent, '2');
  assert.equal(fab.getAttribute('aria-label'), 'Saved sessions (2)');

  syncHistoryFab(fab, 0);
  assert.equal(fab.hidden, false, '.history-fab stays visible when the last session is deleted');
  assert.equal(badge.hidden, true, 'count badge hides at zero');
  assert.equal(fab.getAttribute('aria-label'), 'History');

  syncHistoryFab(fab, 1);
  assert.equal(fab.hidden, false);
  assert.equal(badge.hidden, false);
  assert.equal(badge.textContent, '1');
  assert.equal(fab.getAttribute('aria-label'), 'Saved sessions (1)');

  const topbarCss = readFileSync(new URL('../styles/parts/topbar.css', import.meta.url), 'utf8');
  assert.match(topbarCss, /\.history-fab-count\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
});
