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
globalThis.DOMParser = dom.window.DOMParser;
globalThis.XMLSerializer = dom.window.XMLSerializer;
globalThis.requestAnimationFrame = ((run: FrameRequestCallback) => setTimeout(() => run(0), 0)) as unknown as typeof requestAnimationFrame;
const { mountCreativeApps } = await import('./profile-creative-apps.ts');

const downloads: string[] = [];
const host = {
  tokens: { colors: async () => [{ path: 'color.a', name: 'A', group: 'Brand', value: '#112233' }], snapshot: async () => ({ system: { label: 'Demo' } }) },
  assets: { query: async () => [] },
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
  assert.deepEqual([...body.querySelectorAll<HTMLElement>('[data-creative-file]')].map(b => b.dataset.creativeFile), ['gpl', 'symbols', 'ase', 'blender']);
  body.querySelector<HTMLButtonElement>('[data-creative-file="gpl"]')!.click(); await settle();
  assert.deepEqual(downloads, ['demo.gpl']);
});

const flip = async (body: HTMLElement, id: string): Promise<void> => {
  const input = body.querySelector<HTMLInputElement>(`[data-creative-switch="${id}"]`)!;
  input.checked = !input.checked;
  input.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  await settle();
};

test('one switch adds the files and a refusal shows under its own row', async () => {
  let app = { id: 'gimp', name: 'GIMP', state: 'none', follows: false };
  const calls: Array<[string, unknown]> = [];
  const body = await mount((async (command: string, args: unknown) => {
    calls.push([command, args]);
    if (command === 'creative_apps_detect') return [app];
    if (command === 'creative_app_add') { app = { ...app, state: 'current', follows: true }; return null; }
    app = { ...app, state: 'none', follows: false }; throw 'Some files in GIMP have your own changes, so Lolly left them there.';
  }) as never);
  // Lolly found an app, so only the apps it cannot find are offered a file.
  assert.match(body.querySelector('[data-creative-file="gpl"]')!.closest('li')!.textContent!, /^\s*Scribus\s*\.gpl\s*$/);
  assert.equal(body.querySelector('[data-creative-file="symbols"]'), null);
  assert.equal(calls.some(([name]) => name === 'creative_app_add'), false, 'nothing is written before the switch');
  await flip(body, 'gimp');
  assert.match(body.querySelector('[data-creative-app="gimp"] .profile-app-note')!.textContent!, /^Added, and kept up to date/);
  assert.equal(body.querySelector<HTMLInputElement>('[data-creative-switch="gimp"]')!.checked, true);
  assert.equal((document.activeElement as HTMLElement).dataset.creativeSwitch, 'gimp');
  assert.ok(localStorage.getItem('lolly-creative-apps'));
  await flip(body, 'gimp');
  assert.match(body.querySelector('[data-creative-app="gimp"] .profile-app-note')!.textContent!, /own changes/);
  assert.equal(body.querySelector<HTMLInputElement>('[data-creative-switch="gimp"]')!.checked, false);
  assert.equal(localStorage.getItem('lolly-creative-apps'), null);
});

test('a switched-on app is brought up to date; an edited, deleted or unasked one is left', async () => {
  const added: string[] = [];
  const row = (id: string, state: string, follows: boolean) => ({ id, name: id, state, follows });
  const body = await mount((async (command: string, args: { appId: string; update: boolean }) => {
    if (command === 'creative_app_add') { added.push(args.appId); assert.equal(args.update, true); }
    return [row('gimp', 'older', true), row('krita', 'none', true), row('inkscape', 'none', false), row('libreoffice', 'edited', true), row('blender', 'gone', true)];
  }) as never);
  assert.deepEqual(added, ['gimp', 'krita']);
  const blender = body.querySelector('[data-creative-app="blender"]')!;
  assert.equal(blender.querySelector('input')!.checked, true, 'still on, so it can be switched off');
  assert.match(blender.textContent!, /Deleted by you/);
});

test('a phone shares the file with the app, and saves it where nothing can be shared', async () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, 'navigator')!;
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'iPhone', maxTouchPoints: 5 }, configurable: true });
  const shared: string[] = [];
  const phone = { ...host, export: { ...host.export, canShare: () => true, share: async (_b: Blob, o: { filename: string }) => { shared.push(o.filename); return true; } } } as unknown as HostV1;
  try {
    const body = document.createElement('div'); document.body.replaceChildren(body);
    await mountCreativeApps(body, phone, null);
    assert.deepEqual([...body.querySelectorAll<HTMLElement>('[data-creative-file]')].map(b => [b.dataset.creativeFile, b.textContent]), [['procreate', 'Share'], ['ase', 'Share']]);
    const before = downloads.length;
    body.querySelector<HTMLButtonElement>('[data-creative-file="procreate"]')!.click(); await settle();
    assert.deepEqual(shared, ['demo.swatches']);
    assert.equal(downloads.length, before);
  } finally { Object.defineProperty(globalThis, 'navigator', real); }
});

test('a failed search still leaves the files', async () => {
  const body = await mount((async () => { throw new Error('no'); }) as never);
  assert.equal(body.querySelectorAll('[data-creative-file]').length, 4);
});
