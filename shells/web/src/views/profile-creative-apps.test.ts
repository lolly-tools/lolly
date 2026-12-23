// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/profile' });
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.location = dom.window.location;
globalThis.requestAnimationFrame = ((run: FrameRequestCallback) => setTimeout(() => run(0), 0)) as unknown as typeof requestAnimationFrame;
const { mountCreativeApps } = await import('./profile-creative-apps.ts');

const downloads: string[] = [];
const host = {
  tokens: { colors: async () => [{ path: 'color.a', name: 'A', group: 'Brand', value: '#112233' }], snapshot: async () => ({ system: { label: 'Demo' } }) },
  export: { download: async (_blob: Blob, name: string) => { downloads.push(name); } },
} as unknown as HostV1;
const settle = () => new Promise(resolve => { setTimeout(resolve, 20); });
const mount = async (invoke: Parameters<typeof mountCreativeApps>[2]) => {
  const body = document.createElement('div'); document.body.replaceChildren(body);
  await mountCreativeApps(body, host, invoke);
  return body;
};

test('without the desktop app only files are offered', async () => {
  const body = await mount(null);
  assert.equal(body.querySelectorAll('[data-creative-app]').length, 0);
  assert.deepEqual([...body.querySelectorAll<HTMLElement>('[data-creative-file]')].map(b => b.dataset.creativeFile), ['gpl', 'ase', 'blender']);
  body.querySelector<HTMLButtonElement>('[data-creative-file="gpl"]')!.click(); await settle();
  assert.deepEqual(downloads, ['demo.gpl']);
});

test('adding, then a refusal: each shows under its own row with the row as it is now', async () => {
  let state = 'none';
  const body = await mount((async (command: string) => {
    if (command === 'creative_apps_detect') return [{ id: 'gimp', name: 'GIMP', state }];
    if (command === 'creative_app_add') { state = 'current'; return null; }
    state = 'edited'; throw 'You changed this palette.';
  }) as never);
  // GIMP has its own row, so the file row leaves it out.
  assert.doesNotMatch(body.querySelector('[data-creative-file="gpl"]')!.closest('li')!.textContent!, /GIMP/);
  body.querySelector<HTMLButtonElement>('[data-creative-add="gimp"]')!.click(); await settle();
  assert.match(body.querySelector('[data-creative-app="gimp"] .profile-app-note')!.textContent!, /^Added\. If GIMP/);
  assert.equal((document.activeElement as HTMLElement).dataset.creativeRemove, 'gimp');
  body.querySelector<HTMLButtonElement>('[data-creative-remove="gimp"]')!.click(); await settle();
  assert.equal(body.querySelector('[data-creative-app="gimp"] .profile-app-note')!.textContent, 'You changed this palette.');
  assert.equal(body.querySelector('[data-creative-remove]'), null);
});

test('a failed search still leaves the files', async () => {
  const body = await mount((async () => { throw new Error('no'); }) as never);
  assert.equal(body.querySelectorAll('[data-creative-file]').length, 3);
});
