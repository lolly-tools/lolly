// SPDX-License-Identifier: MPL-2.0
/** Two brands side by side: what a tab with its own design system reads, saves and leaves alone. */
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrandAdoptionAPI, type AdoptionDb } from '../../bridge/brand-adoption.ts';
import { ACTIVE_DESIGN_SYSTEM_KEY, DESIGN_SYSTEMS_STORE, createDesignSystemRegistry, type DesignSystemRecord, type RegistryDb } from './registry.ts';
import { switchDesignSystem, tabMayUse } from './switch.ts';
import { bootCache, setTabDesignSystem, TAB_DESIGN_SYSTEM_KEY, tabDesignSystem, tabOr } from './tab-system.ts';

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
beforeEach(() => { for (const name of ['sessionStorage', 'localStorage']) Object.defineProperty(globalThis, name, { value: store(), configurable: true, writable: true }); });

const row = (id: string, extra: Partial<DesignSystemRecord> = {}): DesignSystemRecord => ({ id, label: id, ns: `user/ds/${id}/`, headId: `user/ds/${id}/tokens/brand`, source: { kind: 'local' }, locked: false, createdAt: 1, lastUsedAt: 1, ...extra });
const hosted = (instance: string): DesignSystemRecord['source'] => ({ kind: 'hosted', instance, packUrl: null, signature: { state: 'unsigned' } as never });

/** One device: the stores every tab shares, and a registry per tab. */
function device() {
  const stores = new Map<string, Map<IDBValidKey, any>>([['profile', new Map([[ACTIVE_DESIGN_SYSTEM_KEY, 'zed']])], ['user-assets', new Map()],
    [DESIGN_SYSTEMS_STORE, new Map([row('shipped', { source: { kind: 'shipped' } as never, ns: '' }), row('zed'), row('acme'), row('work', { source: hosted('https://work.test') })].map((r) => [r.id, r]))]]);
  const db: RegistryDb = {
    get: async (s, k) => structuredClone(stores.get(s)!.get(k)), put: async (s, v, k) => { stores.get(s)!.set(k ?? (v as { id: string }).id, structuredClone(v)); return k ?? ''; },
    delete: async (s, k) => { stores.get(s)!.delete(k); }, getAll: async (s) => [...stores.get(s)!.values()], objectStoreNames: { contains: (n) => stores.has(n) },
  };
  const tab = () => createDesignSystemRegistry(db, { catalogTokens: async () => null, legacyHead: async () => null });
  return { stores, db, tab, active: () => stores.get('profile')!.get(ACTIVE_DESIGN_SYSTEM_KEY) };
}

test('a tab keeps its own system through a reload, and the device and other tabs keep theirs', async () => {
  const d = device();
  await d.tab().setActive('acme', { tab: true });
  assert.equal(await d.tab().activeId(), 'acme', 'a reloaded tab reads the same answer');
  assert.equal((await d.tab().active()).id, 'acme');
  assert.equal(await d.tab().deviceActiveId(), 'zed');
  assert.equal(d.active(), 'zed');
  const mine = globalThis.sessionStorage;
  Object.defineProperty(globalThis, 'sessionStorage', { value: store(), configurable: true, writable: true });
  assert.equal(await d.tab().activeId(), 'zed', 'another tab');
  Object.defineProperty(globalThis, 'sessionStorage', { value: mine, configurable: true, writable: true });
  // A choice for every tab ends this tab's own.
  await d.tab().setActive('acme');
  assert.equal(tabDesignSystem(), null);
  assert.equal(d.active(), 'acme');
});

test('a tab whose system was removed follows the device again', async () => {
  const d = device();
  await d.tab().setActive('acme', { tab: true });
  d.stores.get(DESIGN_SYSTEMS_STORE)!.delete('acme');
  const tab = d.tab();
  assert.equal(await tab.activeId(), 'zed');
  assert.equal(tabDesignSystem(), null);
  assert.equal(await tab.activeId(), 'zed');
});

test('only a usable id counts, and a browser without storage follows the device', () => {
  globalThis.sessionStorage.setItem(TAB_DESIGN_SYSTEM_KEY, '../<b>');
  assert.equal(tabDesignSystem(), null);
  Object.defineProperty(globalThis, 'sessionStorage', { get() { throw new Error('blocked'); }, configurable: true });
  assert.equal(tabDesignSystem(), null);
  assert.equal(tabOr('zed'), 'zed');
  assert.doesNotThrow(() => setTabDesignSystem('acme'));
});

test('a tab with its own system never writes what the next start paints', () => {
  bootCache.set('brand-chrome', 'device'); setTabDesignSystem('acme');
  bootCache.set('brand-chrome', 'tab'); bootCache.remove('brand-chrome');
  assert.equal(localStorage.getItem('brand-chrome'), 'device');
  setTabDesignSystem(null); bootCache.remove('brand-chrome');
  assert.equal(localStorage.getItem('brand-chrome'), null);
});

test('a system that brings its own connection stays a choice for every tab', async () => {
  const d = device(); const registry = d.tab();
  assert.equal(await tabMayUse(registry, 'acme'), true);
  assert.equal(await tabMayUse(registry, 'work'), false);
  assert.equal(await tabMayUse(registry, 'gone'), false);
  assert.equal(await tabMayUse(undefined, 'acme'), false);
  await assert.rejects(switchDesignSystem({ designSystems: registry } as never, 'work', { tab: true, noRemount: true }), /every tab/);
  assert.equal(await registry.activeId(), 'zed');
});

test('an edit in such a tab changes its own system, and the device keeps its choice', async () => {
  const d = device();
  for (const id of ['zed', 'acme']) d.stores.get('user-assets')!.set(`user/ds/${id}/tokens/brand`, { id: `user/ds/${id}/tokens/brand`, type: 'tokens', format: 'json', version: 'v1', blob: new Blob(['{}']) });
  const db: AdoptionDb = { transaction: () => {
    let finish!: () => void; const done = new Promise<void>((r) => { finish = r; }); setImmediate(finish);
    return { done, abort() {}, objectStore: (name: string) => ({ get: async (k: string) => d.stores.get(name)!.get(k), put: async (v: any, k?: string) => { d.stores.get(name)!.set(k ?? v.id, v); }, delete: async (k: string) => { d.stores.get(name)!.delete(k); } }) } as never;
  } };
  setTabDesignSystem('acme');
  const api = createBrandAdoptionAPI(db, () => {});
  await api.commit(await api.prepare(await api.capture(), { doc: { edited: true } }));
  const version = (id: string) => d.stores.get('user-assets')!.get(`user/ds/${id}/tokens/brand`).version;
  assert.notEqual(version('acme'), 'v1'); assert.equal(version('zed'), 'v1', 'the device\'s system is untouched');
  assert.equal(d.active(), 'zed'); assert.equal(tabDesignSystem(), 'acme');
  assert.ok(await api.recovery('acme'));
  await api.restore('acme');
  assert.equal(d.active(), 'zed'); assert.equal(tabDesignSystem(), 'acme');
});
