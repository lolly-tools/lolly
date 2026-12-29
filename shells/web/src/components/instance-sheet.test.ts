// SPDX-License-Identifier: MPL-2.0
/**
 * The instance sheet's two ways in. Settings in a browser opens it at the address
 * step (plan 320 D1: the welcome no longer offers a workspace door), where Back
 * becomes Cancel and closes the sheet; the app's Change opens the full choice.
 *
 * Run directly (the module imports its stylesheet, so the CSS stub is required):
 *   node --import ./tests/css-stub.mjs --test shells/web/src/components/instance-sheet.test.ts
 *
 * jsdom with a real origin and showModal/close stubbed on the prototype, as in
 * welcome-dialog.test.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/profile' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.history = dom.window.history as unknown as typeof globalThis.history;
globalThis.location = dom.window.location as unknown as typeof globalThis.location;
globalThis.localStorage = dom.window.localStorage;
globalThis.Element = dom.window.Element;
globalThis.HTMLInputElement = dom.window.HTMLInputElement;

const dialogProto = dom.window.HTMLDialogElement.prototype as unknown as Record<string, unknown>;
dialogProto.showModal = function showModal(this: { open: boolean }): void { this.open = true; };
dialogProto.close = function close(this: { open: boolean }): void { this.open = false; };

const { openInstanceSheet } = await import('./instance-sheet.ts');
type Host = Parameters<typeof openInstanceSheet>[0];

const sheet = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>('.instance-sheet');
  assert.ok(el, 'the instance sheet should be mounted');
  return el;
};

test('a browser opens straight at the address step, and Cancel closes the sheet', async () => {
  const closed = openInstanceSheet({} as Host, { start: 'connect' });
  const el = sheet();
  assert.ok(el.querySelector('#instance-url'), 'the address field is the first thing shown');
  assert.equal(el.querySelector('[data-act="choose-bundled"]'), null, 'no bundled choice in a browser');
  const back = el.querySelector<HTMLButtonElement>('[data-act="connect-back"]')!;
  assert.equal(back.textContent?.trim(), 'Cancel');
  back.click();
  await closed;
  assert.equal(document.querySelector('.instance-sheet'), null);
});

test('without a start step the sheet opens at the choice, and Back returns to it', async () => {
  const closed = openInstanceSheet({} as Host);
  const el = sheet();
  el.querySelector<HTMLButtonElement>('[data-act="choose-connect"]')!.click();
  const back = el.querySelector<HTMLButtonElement>('[data-act="connect-back"]')!;
  assert.equal(back.textContent?.trim(), 'Back');
  back.click();
  assert.ok(el.querySelector('[data-act="choose-bundled"]'), 'Back returns to the choice');
  el.dispatchEvent(new dom.window.Event('cancel'));
  await closed;
});

test('a refused address is explained in the sheet, not in the parser\'s English', async () => {
  const closed = openInstanceSheet({} as Host, { start: 'connect' });
  const el = sheet();
  el.querySelector<HTMLInputElement>('#instance-url')!.value = 'http://work.example.com';
  el.querySelector<HTMLButtonElement>('[data-act="connect-probe"]')!.click();
  const error = el.querySelector('.instance-probe--err')?.textContent ?? '';
  assert.equal(error, 'Use an address that starts with https://');
  assert.doesNotMatch(error, /Instance URL/);
  el.querySelector<HTMLButtonElement>('[data-act="connect-back"]')!.click();
  await closed;
});

test('in an app, a checked address offers sign-in, and editing the address asks for a new check', async () => {
  const w = dom.window as unknown as Record<string, unknown>;
  w.__TAURI_INTERNALS__ = { invoke: async (_cmd: string, args: { request: { url: string } }) => ({
    status: 200, statusText: 'OK', url: args.request.url, headers: [['content-type', 'application/json']],
    body: [...new TextEncoder().encode(JSON.stringify({ name: 'Acme', accessMode: 'gated' }))],
  }) };
  try {
    const closed = openInstanceSheet({} as Host, { start: 'connect', url: 'Work.example.com', check: true });
    const el = sheet();
    const confirm = (): HTMLButtonElement | null => el.querySelector('[data-act="connect-confirm"]:not([disabled])');
    for (let i = 0; i < 100 && !confirm(); i++) await new Promise(r => setTimeout(r, 5));
    assert.equal(confirm()?.textContent, 'Continue to sign in');
    assert.match(el.textContent!, /Acme/);
    const field = el.querySelector<HTMLInputElement>('#instance-url')!;
    field.value = 'other.example.com';
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(confirm(), null, 'the server checked before is not the one in the field');
    assert.equal(el.querySelector<HTMLInputElement>('#instance-url')!.value, 'other.example.com');
    assert.doesNotMatch(el.textContent!, /Acme/);
    el.querySelector<HTMLButtonElement>('[data-act="connect-back"]')!.click();
    await closed;
  } finally { delete w.__TAURI_INTERNALS__; }
});

test('choosing the bundled tools forgets an instance that was set aside for this page load', async () => {
  const instance = await import('../lib/instance.ts');
  const rows = new Map<string, unknown>([['instance-base', 'https://work.example'], ['instance-session', { origin: 'https://work.example', cookiePair: 'lw_session=one' }]]);
  instance._setProfileDbForTests(async () => ({
    get: async (_store: string, key: string) => rows.get(key),
    put: async (_store: string, value: unknown, key: string) => { rows.set(key, value); return key; },
    delete: async (_store: string, key: string) => { rows.delete(key); },
  }) as never);
  try {
    await instance.initInstanceBase();
    // The catalog did not verify, so the app is showing its own tools.
    assert.equal(instance.suspendInstanceBase(), 'https://work.example');
    void openInstanceSheet({} as Host);
    const el = sheet();
    el.querySelector<HTMLButtonElement>('[data-act="choose-bundled"]')!.click();
    for (let i = 0; i < 50 && !el.querySelector('[data-act="import-done"]'); i++) await new Promise(r => setTimeout(r, 5));
    assert.ok(el.querySelector('[data-act="import-done"]'), 'the sheet moved on');
    assert.equal(rows.has('instance-base'), false, 'the saved choice is gone, so the next start does not ask that instance again');
    assert.equal(rows.has('instance-session'), false);
  } finally {
    instance._setProfileDbForTests(null);
  }
});
