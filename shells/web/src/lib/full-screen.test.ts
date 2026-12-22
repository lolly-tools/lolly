// SPDX-License-Identifier: MPL-2.0
/**
 * The iOS app never asks WebKit for full screen, because WebKit then shows the page's
 * tauri:// address over the picture (lib/full-screen.ts). Everywhere else the system's
 * full screen is used, and the hold does nothing.
 *
 * Run directly: node --import ./tests/css-stub.mjs --test shells/web/src/lib/full-screen.test.ts
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { APP_FULL_SCREEN_ATTR, holdAppFullScreen, requestSystemFullScreen } from './full-screen.ts';
import { computeNativeViewTabsState } from './native-view-tabs.ts';

const saved = Object.fromEntries(['window', 'document', 'navigator'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
afterEach(() => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else Reflect.deleteProperty(globalThis, k); } });

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16)';

function shell(userAgent: string, app: boolean) {
  const win = new JSDOM('<main></main>').window;
  const calls: unknown[] = [];
  if (app) Object.assign(win, { __TAURI_INTERNALS__: { invoke: async (cmd: string, args: unknown) => { calls.push([cmd, args]); } } });
  const set = (key: string, value: unknown) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  set('window', win); set('document', win.document); set('navigator', { userAgent, maxTouchPoints: 5 });
  const el = win.document.querySelector('main')!;
  let asked = 0;
  el.requestFullscreen = async () => { asked++; };
  return { win, el, calls, asked: () => asked };
}

test('the iOS app fills the window and never asks WebKit', async () => {
  const s = shell(IPHONE, true);
  await assert.rejects(requestSystemFullScreen(s.el));
  assert.equal(s.asked(), 0);
});

test('Android, a browser and a desktop app use the system', async () => {
  for (const [ua, app] of [[ANDROID, true], [IPHONE, false]] as const) {
    const s = shell(ua, app);
    await requestSystemFullScreen(s.el);
    assert.equal(s.asked(), 1);
    holdAppFullScreen()();
    assert.deepEqual(s.calls, []);
    assert.equal(s.win.document.documentElement.hasAttribute(APP_FULL_SCREEN_ATTR), false);
  }
});

test('two surfaces share one hold, and a second release changes nothing', () => {
  const { win, calls } = shell(IPHONE, true);
  const root = win.document.documentElement;
  const first = holdAppFullScreen(), second = holdAppFullScreen();
  first(); first();
  assert.equal(root.hasAttribute(APP_FULL_SCREEN_ATTR), true, 'the second surface still fills the window');
  second();
  assert.equal(root.hasAttribute(APP_FULL_SCREEN_ATTR), false);
  assert.deepEqual(calls, [['mobile_set_full_screen', { on: true }], ['mobile_set_full_screen', { on: false }]]);
});

test('the native bars are hidden while a surface fills the app', () => {
  const { win } = shell(IPHONE, true);
  win.document.documentElement.setAttribute(APP_FULL_SCREEN_ATTR, '');
  const computed = computeNativeViewTabsState(win.document, win as unknown as Window, 'ios');
  assert.equal(computed?.state.visible, false);
  assert.deepEqual(computed?.state.actions, []);
});

test('no view asks for full screen on its own', () => {
  const src = new URL('../', import.meta.url).pathname;
  // The portable player is the page of an exported file, never part of the app.
  const own = globSync('**/*.ts', { cwd: src }).filter(f => !f.endsWith('.test.ts') && !/(?:full-screen|portable-player)\.ts$/.test(f))
    .filter(f => /\.requestFullscreen\s*(?:\?\.)?(?:\(|\?\.bind)/.test(readFileSync(src + f, 'utf8')));
  assert.deepEqual(own, [], 'use requestSystemFullScreen from lib/full-screen.ts');
});
