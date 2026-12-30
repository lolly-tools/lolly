// SPDX-License-Identifier: MPL-2.0
/**
 * lib/web-links.ts: in the apps a web, mail or phone link opens outside the app, and a
 * new-tab link to the app itself opens in place. In a browser nothing is touched.
 *
 * Run directly:  node --test shells/web/src/lib/web-links.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// iOS serves the app from tauri://localhost; jsdom keeps the host form, as on Android.
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tauri.localhost/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location as unknown as Location;
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'iPhone', maxTouchPoints: 5 }, configurable: true });
const opened: string[] = [];
dom.window.open = ((href: string) => { opened.push(href); return null; }) as typeof dom.window.open;

const { installWebLinks, openInNewTab } = await import('./web-links.ts');
const calls: Array<{ cmd: string; url: unknown }> = [];
const native = (on: boolean): void => {
  const w = window as unknown as { __TAURI_INTERNALS__?: unknown };
  if (on) w.__TAURI_INTERNALS__ = { invoke: async (cmd: string, args: { url: unknown }) => { calls.push({ cmd, url: args.url }); } };
  else delete w.__TAURI_INTERNALS__;
};

function press(html: string): boolean {
  document.body.innerHTML = html;
  const event = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, button: 0 });
  // jsdom would log "not implemented: navigation" for a press nobody handled.
  const stop = (e: Event): void => { handled = e.defaultPrevented; e.preventDefault(); };
  let handled = false;
  window.addEventListener('click', stop, { once: true });
  (document.querySelector('[data-press]') ?? document.querySelector('a'))!.dispatchEvent(event);
  return handled;
}

test('a browser keeps its own tabs', () => {
  native(false);
  installWebLinks();
  assert.equal(press('<a target="_blank" href="https://work.example/admin">Admin</a>'), false);
  openInNewTab('https://work.example/');
  assert.deepEqual(opened, ['https://work.example/']);
  assert.deepEqual(calls, []);
});

test('in the apps the link is handed to the system', () => {
  native(true);
  installWebLinks();
  for (const [html, url] of [
    ['<a target="_blank" rel="noopener" href="https://work.example/admin"><span data-press>Admin</span></a>', 'https://work.example/admin'],
    ['<a href="https://work.example/#/team/s1">Open in browser</a>', 'https://work.example/#/team/s1'],
    ['<a href="mailto:someone@example.com">Mail</a>', 'mailto:someone@example.com'],
    ['<a href="tel:+61400000000">Call</a>', 'tel:+61400000000'],
  ] as const) {
    calls.length = 0;
    assert.equal(press(html), true, html);
    assert.deepEqual(calls, [{ cmd: 'plugin:lolly-auth|open_page', url }]);
  }
  calls.length = 0;
  openInNewTab('https://work.example/x');
  assert.deepEqual(calls, [{ cmd: 'plugin:lolly-auth|open_page', url: 'https://work.example/x' }]);
});

test('a new-tab link to the app opens in place, and other links are left to the app', () => {
  calls.length = 0;
  press('<a target="_blank" href="#/docs/create/using">Guide</a>');
  assert.equal(location.hash, '#/docs/create/using');
  press('<a target="_blank" href="/info/trust/privacy.html#storage">Privacy</a>');
  assert.equal(location.hash, '#/docs/trust/privacy?h=storage');
  assert.equal(press('<a href="#/tools">Tools</a>'), false, 'the web view follows an in-app link itself');
  assert.equal(press('<a target="_blank" href="blob:https://tauri.localhost/1">File</a>'), false);
  assert.equal(press('<a download="a.png" href="https://work.example/a.png">Save</a>'), false);
  assert.deepEqual(calls, []);
});

test('a surface that handles its own press is not followed twice', () => {
  calls.length = 0;
  document.body.innerHTML = '<div id="menu"><a href="https://work.example/admin">Admin</a></div>';
  document.getElementById('menu')!.addEventListener('click', (e) => e.preventDefault());
  document.querySelector('a')!.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  assert.deepEqual(calls, []);
});

test('the apps carry the command this module calls, and grant it', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
  assert.match(read('tauri-mobile/plugins/lolly-auth/build.rs'), /"open_page"/);
  assert.match(read('tauri-mobile/plugins/lolly-auth/permissions/default.toml'), /"allow-open-page"/);
  assert.match(read('tauri-mobile/plugins/lolly-auth/ios/Sources/LollyAuthPlugin.swift'), /@objc public func openPage/);
  assert.match(read('tauri-mobile/plugins/lolly-auth/android/src/main/java/tools/lolly/auth/LollyAuthPlugin.kt'), /fun openPage/);
  assert.match(read('tauri-desktop/src-tauri/src/lib.rs'), /oauth::open_page/);
  assert.match(read('web/src/main.ts'), /installWebLinks\(\)/);
});
