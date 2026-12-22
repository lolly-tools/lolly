// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

test('the unsigned catalog badge closes and stays closed for the session', async () => {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://lolly.test/' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, sessionStorage: dom.window.sessionStorage });
  const { showUnsignedBadge } = await import('./integrity.ts');
  const badge = () => dom.window.document.getElementById('lolly-unsigned-catalog');
  showUnsignedBadge();
  assert.match(badge()?.textContent ?? '', /Unsigned/);
  for (let i = 0; i < 100 && !badge()?.querySelector('button'); i++) await new Promise((r) => setTimeout(r, 20));
  const close = badge()?.querySelector('button');
  assert.equal(close?.getAttribute('aria-label'), 'Dismiss');
  close!.click();
  assert.equal(badge(), null);
  showUnsignedBadge();
  assert.equal(badge(), null);
});
