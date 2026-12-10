// SPDX-License-Identifier: MPL-2.0
/**
 * Cards sent to Projects: how the sessions are named and stored, which folder an
 * element stands for, and that Undo takes back exactly what was added.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/projects-tab-drop.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/tools', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'ShadowRoot', 'Element', 'Node', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame'] as const) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
}

const {
  addAssetLinks, addToolSessions, draggedAssetIds, folderOfTarget, freeNames, openFolderOfHash, planToolSessions,
} = await import('./projects-tab-drop.ts');

/** A host that keeps sessions and the profile in memory. */
function fakeHost(labels: string[] = []) {
  const sessions = new Map<string, Record<string, unknown>>(labels.map((label, i) => [`old:${i}`, { __label: label }]));
  let profile: Record<string, unknown> = {};
  return {
    sessions,
    profile: { get: async () => profile, set: async (next: Record<string, unknown>) => { profile = next; } },
    state: {
      list: async () => [...sessions].map(([slot, data]) => ({ slot, label: data.__label as string })),
      save: async (slot: string, data: Record<string, unknown>) => { sessions.set(slot, data); },
      delete: async (slot: string) => { sessions.delete(slot); },
    },
    assets: { _listUserAssets: async () => [], _listCatalogAssetIds: async () => ['demo/logo', 'demo/photo'] },
  };
}

/** Presses Undo on the newest notice. */
const pressUndo = async (): Promise<void> => {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.undo-toast .undo-toast-btn')];
  buttons.filter((button) => button.textContent === 'Undo').at(-1)!.click();
  await new Promise((resolve) => setTimeout(resolve, 20));
};

test('a taken name gets the next free number, and two cards of one tool do not collide', () => {
  assert.deepEqual(freeNames(['Chart', 'Chart', 'Poster'], ['Chart', 'Chart 2']), ['Chart 3', 'Chart 4', 'Poster']);
  assert.deepEqual(freeNames(['Poster'], []), ['Poster']);
});

test('each card becomes one session that carries the tool, a name and the inputs the card showed', () => {
  const plan = planToolSessions([{ id: 'chart', name: 'Chart' }, { id: 'qr-code', name: 'QR Code', seed: { url: 'https://example.org' } }, { id: 'chart', name: 'Chart' }], ['Chart'], 1000);
  assert.deepEqual(plan.map((item) => item.data), [
    { __toolId: 'chart', __label: 'Chart 2' },
    { url: 'https://example.org', __toolId: 'qr-code', __label: 'QR Code' },
    { __toolId: 'chart', __label: 'Chart 3' },
  ]);
  assert.equal(new Set(plan.map((item) => item.slot)).size, 3, 'every session has a slot of its own');
  assert.ok(plan.every((item) => item.slot.startsWith(`${item.data.__toolId}:`)));
});

test('a seed cannot replace the tool or the name', () => {
  const [item] = planToolSessions([{ id: 'chart', name: 'Chart', seed: { __toolId: 'other', __label: 'x' } }], [], 1);
  assert.deepEqual(item!.data, { __toolId: 'chart', __label: 'Chart' });
});

test('a Projects element stands for a folder, the top or nothing', () => {
  document.body.innerHTML = `
    <div class="folder-tile" data-kind="folder" data-ref="f1"><span id="in"></span></div>
    <div class="folder-tile" data-kind="folder" data-ref="__templates__" id="tpl"></div>
    <nav class="projects-crumbs"><a data-open-folder-nav="" id="root"></a><a data-open-folder-nav="f2" id="crumb"></a></nav>
    <div data-drop-folder="__uncat__" id="uncat"></div><p id="none"></p>`;
  const at = (id: string) => folderOfTarget(document.getElementById(id));
  assert.equal(at('in'), 'f1');
  assert.equal(at('tpl'), undefined);
  assert.equal(at('root'), null);
  assert.equal(at('crumb'), 'f2');
  assert.equal(at('uncat'), null);
  assert.equal(at('none'), undefined);
  assert.equal(folderOfTarget(null), undefined);
  document.body.innerHTML = '';
});

test('the open folder is read from the route, and a shared project is not a device folder', () => {
  assert.equal(openFolderOfHash('#/p'), null);
  assert.equal(openFolderOfHash('#/p/abc'), 'abc');
  assert.equal(openFolderOfHash('#/p/abc?team=t1'), null);
  assert.equal(openFolderOfHash('#/p/__templates__'), null);
  assert.equal(openFolderOfHash('#/tools'), null);
});

test('two tool cards make two sessions, and Undo removes only those', async () => {
  const host = fakeHost(['Chart']);
  const slots = await addToolSessions(host, [{ id: 'chart', name: 'Chart' }, { id: 'poster', name: 'Poster' }]);
  assert.equal(slots.length, 2);
  assert.deepEqual(slots.map((slot) => host.sessions.get(slot)), [{ __toolId: 'chart', __label: 'Chart 2' }, { __toolId: 'poster', __label: 'Poster' }]);
  assert.match(document.querySelector('.undo-toast')!.textContent!, /2 sessions added to Projects/);
  await pressUndo();
  assert.deepEqual([...host.sessions.keys()], ['old:0']);
});

test('sessions dropped on a folder are filed there, and Undo takes them out again', async () => {
  const host = fakeHost();
  const { createFolderStore } = await import('../folders.ts');
  const store = createFolderStore(host);
  const folder = await store.create('Launch', null);
  const [slot] = await addToolSessions(host, [{ id: 'chart', name: 'Chart' }], folder.id);
  assert.deepEqual((await store.get(folder.id))!.items.map((item) => item.ref), [slot]);
  await pressUndo();
  assert.deepEqual((await store.get(folder.id))!.items, []);
  assert.equal(host.sessions.size, 0);
});

test('assets are filed as references, once each, and Undo leaves earlier ones alone', async () => {
  const host = fakeHost();
  const { createFolderStore } = await import('../folders.ts');
  const store = createFolderStore(host);
  const folder = await store.create('Launch', null);
  assert.equal(await addAssetLinks(host, ['demo/logo'], folder.id), 1);
  assert.equal(await addAssetLinks(host, ['demo/logo', 'demo/photo', 'demo/photo'], folder.id), 1);
  assert.deepEqual((await store.get(folder.id))!.items, [{ type: 'image', ref: 'demo/logo' }, { type: 'image', ref: 'demo/photo' }]);
  await pressUndo();
  assert.deepEqual((await store.get(folder.id))!.items.map((item) => item.ref), ['demo/logo']);
  assert.equal(await addAssetLinks(host, ['demo/logo'], folder.id), 0);
});

test('a drag carries the whole selection when it has one', () => {
  const transfer = (data: Record<string, string>) => ({ types: Object.keys(data), getData: (type: string) => data[type] ?? '' }) as unknown as DataTransfer;
  assert.deepEqual(draggedAssetIds(transfer({ 'text/lolly-asset': 'a' })), ['a']);
  assert.deepEqual(draggedAssetIds(transfer({ 'text/lolly-asset': 'a', 'text/lolly-assets': '["a","b"]' })), ['a', 'b']);
  assert.deepEqual(draggedAssetIds(transfer({ 'text/lolly-asset': 'a', 'text/lolly-assets': 'not json' })), ['a']);
  assert.deepEqual(draggedAssetIds(transfer({ 'text/plain': 'a' })), []);
  assert.deepEqual(draggedAssetIds(null), []);
});
