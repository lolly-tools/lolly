// SPDX-License-Identifier: MPL-2.0
/**
 * lib/default-view.ts: user-selectable default browse view on cold bare-root entry,
 * never bouncing explicit `#/tools` clicks, deep links, or subsequent visits.
 */
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VIEW_HASHES, DEFAULT_VIEW_KEY,
  currentDefaultView, initialDefaultViewHash, isBareRootLocation,
  parseDefaultView, resetDefaultViewGateForTests, setDefaultView,
} from './default-view.ts';

const store = new Map<string, string>();
const prevStorage = globalThis.localStorage;

beforeEach(() => {
  store.clear();
  resetDefaultViewGateForTests();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    },
    configurable: true,
  });
});

afterEach(() => {
  Object.defineProperty(globalThis, 'localStorage', { value: prevStorage, configurable: true });
});

test('default view defaults to tools, persists valid choices, and clears on tools', () => {
  assert.equal(currentDefaultView(), 'tools');
  assert.equal(parseDefaultView('unknown'), 'tools');

  setDefaultView('projects');
  assert.equal(store.get(DEFAULT_VIEW_KEY), 'projects');
  assert.equal(currentDefaultView(), 'projects');

  setDefaultView('assets');
  assert.equal(currentDefaultView(), 'assets');

  setDefaultView('tools');
  assert.equal(store.has(DEFAULT_VIEW_KEY), false);
  assert.equal(currentDefaultView(), 'tools');
});

test('isBareRootLocation matches only bare / or #/ with no query or deep path', () => {
  assert.equal(isBareRootLocation({ pathname: '/', search: '', hash: '' }), true);
  assert.equal(isBareRootLocation({ pathname: '/', search: '', hash: '#' }), true);
  assert.equal(isBareRootLocation({ pathname: '/', search: '', hash: '#/' }), true);
  assert.equal(isBareRootLocation({ pathname: '/index.html', search: '', hash: '#/' }), true);

  assert.equal(isBareRootLocation({ pathname: '/', search: '', hash: '#/tools' }), false);
  assert.equal(isBareRootLocation({ pathname: '/', search: '', hash: '#/?q=logo' }), false);
  assert.equal(isBareRootLocation({ pathname: '/', search: '?open=1', hash: '#/' }), false);
  assert.equal(isBareRootLocation({ pathname: '/t/quote-card', search: '', hash: '' }), false);
});

test('initialDefaultViewHash redirects bare root once per session and never bounces #/tools', () => {
  setDefaultView('projects');
  assert.equal(initialDefaultViewHash({ pathname: '/', search: '', hash: '#/' }), DEFAULT_VIEW_HASHES.projects);
  // Second call in the same session does not redirect again.
  assert.equal(initialDefaultViewHash({ pathname: '/', search: '', hash: '#/' }), null);

  resetDefaultViewGateForTests();
  // Explicit Tools tab click (#/tools) never bounces back to Projects.
  assert.equal(initialDefaultViewHash({ pathname: '/', search: '', hash: '#/tools' }), null);

  resetDefaultViewGateForTests();
  setDefaultView('assets');
  assert.equal(initialDefaultViewHash({ pathname: '/', search: '', hash: '' }), '#/a');

  resetDefaultViewGateForTests();
  setDefaultView('tools');
  assert.equal(initialDefaultViewHash({ pathname: '/', search: '', hash: '#/' }), null);
});
