// SPDX-License-Identifier: MPL-2.0
/**
 * lib/design-system/catalog-moved.ts and the event catalog/sync.ts fires for that module.
 *
 * An app that has just connected starts on the bundled catalog, so the first answer to
 * "is the design system locked" is the bundled one's. The sync then stores a managed one,
 * and the app must ask again without a restart. The tokens bridge and the registry are the
 * real ones over a map-backed store.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/design-system/catalog-moved.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { SwitchHost } from './switch.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://tauri.localhost/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location as unknown as Location;
globalThis.localStorage = dom.window.localStorage;
globalThis.CustomEvent = dom.window.CustomEvent as unknown as typeof CustomEvent;
globalThis.Event = dom.window.Event as unknown as typeof Event;
Object.defineProperty(dom.window.document, 'fonts', { value: { add() {}, delete() { return true; } }, configurable: true });

const { createDesignSystemRegistry } = await import('./registry.ts');
const { createTokensAPI } = await import('../../bridge/tokens.ts');
const { followCatalogDesignSystem } = await import('./catalog-moved.ts');
const { DESIGN_SYSTEM_CHANGED_EVENT } = await import('./switch.ts');
const { CATALOG_DESIGN_SYSTEM_EVENT, syncCatalog } = await import('../../catalog/sync.ts');

type Meta = { id: string; type: string; name: string; brandLock?: boolean; formats: Array<{ format: string; url: string }> };
const DEMO: Meta = { id: 'lolly/tokens/demo', type: 'tokens', name: 'Lolly Demo Tokens', formats: [{ format: 'json', url: '/catalog/demo.json' }] };
const SUSE: Meta = { id: 'suse/tokens/brand', type: 'tokens', name: 'SUSE Tokens', brandLock: true, formats: [{ format: 'json', url: 'https://work.example/catalog/suse.json' }] };

function memDb() {
  const stores = new Map<string, Map<IDBValidKey, unknown>>([['profile', new Map()], ['design-systems', new Map()]]);
  const of = (s: string) => stores.get(s)!;
  return {
    async get(s: string, k: IDBValidKey) { return of(s).get(k); },
    async put(s: string, v: unknown, k?: IDBValidKey) { const key = k ?? (v as { id: IDBValidKey }).id; of(s).set(key, v); return key; },
    async delete(s: string, k: IDBValidKey) { of(s).delete(k); },
    async getAll(s: string) { return [...of(s).values()]; },
    objectStoreNames: { contains: (n: string) => stores.has(n) },
  };
}

function rig(first: Meta) {
  let stored = first;
  let incoming = first;
  const doc = (meta: Meta) => ({ color: { $type: 'color', primary: { $value: meta === SUSE ? '#0c322c' : '#ff5fa2' } } });
  const assets = {
    _findMetaByType: async () => stored,
    _getBlob: async (id: string) => new Blob([JSON.stringify(doc(id === SUSE.id ? SUSE : DEMO))]),
    _exportUserAssets: async () => [],
    // As in the database: the outgoing tokens asset stays the answer until the prune.
    _syncFromIndex: async (rows: Meta[]) => { incoming = rows.find(r => r.type === 'tokens')!; },
    _pruneStale: async () => { stored = incoming; return { blobs: 0, meta: 0 }; },
    _hasBlob: async () => true, _cacheBlob: async () => {}, _ensureBlob: async () => null,
  };
  const host: Record<string, unknown> = { log: () => {}, assets, state: { _getAssetRefs: async () => new Set() }, profile: { get: async () => ({}) } };
  host.designSystems = createDesignSystemRegistry(memDb() as never, {
    catalogTokens: async () => ({ id: stored.id, name: stored.name, brandLock: stored.brandLock }),
    legacyHead: async () => null,
  });
  host.tokens = createTokensAPI(host as never);
  return { host: host as never as SwitchHost, become: (meta: Meta) => { stored = meta; } };
}

test('a managed design system that arrives with the sync is locked at once, and the page hears of the change', async () => {
  const { host, become } = rig(DEMO);
  assert.equal(await host.tokens!.isLocked(), false, 'the bundled system can be edited');
  become(SUSE);
  assert.equal(await host.tokens!.isLocked(), false, 'the old answer stands until something asks for the change');
  const heard: string[] = [];
  window.addEventListener(DESIGN_SYSTEM_CHANGED_EVENT, (e) => { heard.push((e as CustomEvent<{ label: string }>).detail.label); }, { once: true });
  await followCatalogDesignSystem(host, () => 'gallery');
  assert.equal(await host.tokens!.isLocked(), true);
  assert.equal(await host.tokens!.headId(), SUSE.id);
  assert.deepEqual(heard, ['SUSE']);
});

test('the sync says when the catalog holds another design system, and only then', async () => {
  const { host } = rig(DEMO);
  let told = 0;
  const count = (): void => { told++; };
  window.addEventListener(CATALOG_DESIGN_SYSTEM_EVENT, count);
  let rows = [DEMO];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string) => new Response(JSON.stringify(String(input).includes('/assets/') ? { assets: rows } : { tools: [] }), { headers: { 'content-type': 'application/json' } })) as typeof fetch;
  try {
    await syncCatalog(host as never);
    assert.equal(told, 0, 'the same system again');
    rows = [{ ...DEMO, version: '2' } as Meta];
    await syncCatalog(host as never);
    assert.equal(told, 0, 'a new version of the same system');
    rows = [SUSE];
    await syncCatalog(host as never);
    assert.equal(told, 1);
  } finally { globalThis.fetch = realFetch; window.removeEventListener(CATALOG_DESIGN_SYSTEM_EVENT, count); }
});

test('the boot listens for the event', async () => {
  const { readFileSync } = await import('node:fs');
  const main = readFileSync(new URL('../../main.ts', import.meta.url), 'utf8');
  assert.match(main, /addEventListener\(CATALOG_DESIGN_SYSTEM_EVENT, [\s\S]{0,120}catalog-moved\.ts/);
});
