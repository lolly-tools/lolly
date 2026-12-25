// SPDX-License-Identifier: MPL-2.0
/**
 * A design system that follows another one on this device (parent.ts).
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/design-system/parent.test.ts
 *
 * The real assets bridge and registry over a map-backed store, as in manage.test.ts, so
 * logos really move between the two systems' rows.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAssetsAPI } from '../../bridge/assets.ts';
import { createTokensAPI, installUserTokens, USER_TOKENS_ID, type InstallTokensHost } from '../../bridge/tokens.ts';
import { createDesignSystemRegistry, type RegistryDb } from './registry.ts';
import { createDesignSystem, removeDesignSystem, type ManageHost } from './manage.ts';
import { createLinkedCopy, pendingParentUpdate, stopFollowing, takeParentUpdate } from './parent.ts';
import { readDesignSystemIdentity } from '../../../../../engine/src/design-system.ts';

const CATALOG_DOC = { color: { brand: { ink: { $type: 'color', $value: '#1d1d1d' } } } };
const blobOf = (doc: unknown) => new Blob([JSON.stringify(doc)], { type: 'application/json' });

function memDb() {
  const stores = new Map<string, Map<IDBValidKey, unknown>>();
  const of = (s: string) => {
    const store = stores.get(s) ?? new Map<IDBValidKey, unknown>();
    stores.set(s, store);
    return store;
  };
  const db = {
    stores,
    async get(s: string, k: IDBValidKey) { return of(s).get(k); },
    async put(s: string, v: unknown, k?: IDBValidKey) { const key = k ?? (v as { id: IDBValidKey }).id; of(s).set(key, v); return key; },
    async delete(s: string, k: IDBValidKey) { of(s).delete(k); },
    async getAll(s: string) { return [...of(s).values()]; },
    async getAllKeys(s: string) { return [...of(s).keys()]; },
    async count(s: string) { return of(s).size; },
    async clear(s: string) { of(s).clear(); },
    objectStoreNames: { contains: (n: string) => n !== 'missing' },
    transaction(names: string | string[]) {
      const list = Array.isArray(names) ? names : [names];
      const tx = {
        objectStore: (s: string) => ({
          get: (k: IDBValidKey) => db.get(s, k), put: (v: unknown, k?: IDBValidKey) => db.put(s, v, k), add: (v: unknown, k?: IDBValidKey) => db.put(s, v, k),
          delete: (k: IDBValidKey) => db.delete(s, k), getAll: () => db.getAll(s), getAllKeys: () => db.getAllKeys(s),
          clear: () => db.clear(s), count: () => db.count(s),
          // asset-history's dependencyRoots walks the retained-history stores by cursor before a delete
          openCursor: async () => { const vals = [...of(s).values()]; let i = 0; const at = (): { value: unknown; continue: () => Promise<unknown> } | null => (i < vals.length ? { value: vals[i++], continue: async () => at() } : null); return at(); },
        }),
        store: null as unknown, done: Promise.resolve(), abort() {},
      };
      tx.store = tx.objectStore(list[0]!);
      return tx;
    },
  };
  return db;
}

async function rig(opts: { catalog?: { id: string; name: string; doc: unknown }; logos?: string[] } = {}) {
  const db = memDb();
  const catalog = opts.catalog ?? { id: 'lolly/tokens/brand', name: 'Lolly Starter Tokens', doc: CATALOG_DOC };
  await db.put('asset-meta', { id: catalog.id, type: 'tokens', name: catalog.name, version: '1.0.0', formats: [{ format: 'json', url: '/x.json' }] });
  await db.put('asset-blob', blobOf(catalog.doc), `${catalog.id}:json:1.0.0`);
  for (const id of opts.logos ?? []) {
    await db.put('asset-meta', { id, type: 'vector', name: id, version: '1.0.0', formats: [{ format: 'svg', url: '/logo.svg' }] });
  }
  const assets = createAssetsAPI(db as unknown as Parameters<typeof createAssetsAPI>[0]);
  const registry = createDesignSystemRegistry(db as unknown as RegistryDb, {
    catalogTokens: async () => ({ id: catalog.id, name: catalog.name }),
    legacyHead: async () => assets._getUserRecord?.(USER_TOKENS_ID) ?? null,
  });
  const host = { assets, designSystems: registry } as { assets: typeof assets; designSystems: typeof registry; tokens?: ReturnType<typeof createTokensAPI> };
  host.tokens = createTokensAPI(host as unknown as Parameters<typeof createTokensAPI>[0]);
  await registry.ensure();
  return { db, assets, registry, host };
}


type Rec = Record<string, any>;
const LOGO = 'user/ds/group/logo/primary';
const svg = (fill: string) => new Blob([`<svg xmlns="http://www.w3.org/2000/svg"><path fill="${fill}"/></svg>`], { type: 'image/svg+xml' });

async function family() {
  const r = await rig();
  const host = r.host as unknown as ManageHost & InstallTokensHost;
  await createDesignSystem(host, { label: 'Group', seedDoc: {
    color: { brand: { ink: { $type: 'color', $value: '#111111' } } },
    font: { brand: { $type: 'fontFamily', $value: 'Inter' } },
    asset: { logo: { primary: { $type: 'asset', $value: LOGO } } },
  } });
  const upload = (fill: string) => r.assets._uploadUserAsset({ id: LOGO, type: 'vector', format: 'svg', blob: svg(fill), version: '1.0.0' });
  await upload('red');
  const read = async (id: string): Promise<Rec> => JSON.parse(await (await r.assets._getBlob(`user/ds/${id}/tokens/brand`))!.text());
  const write = async (id: string, edit: (doc: Rec) => void): Promise<void> => {
    const doc = await read(id); edit(doc);
    await installUserTokens(host as never, doc, { system: id });
  };
  const logoOf = async (id: string): Promise<string> => (await (await r.assets._getBlob((await read(id)).asset.logo.primary.$value))!.text());
  const pending = async (id: string) => pendingParentUpdate(host, (await r.registry.get(id))!);
  return { ...r, host, upload, read, write, logoOf, pending };
}

test('a linked copy starts up to date, with its own name and its own logo row', async () => {
  const f = await family();
  const copy = await createLinkedCopy(f.host, 'group', { label: 'Retail' });
  assert.equal(copy.parent?.id, 'group');
  assert.equal(readDesignSystemIdentity(await f.read('retail'))?.id, 'retail');
  assert.match((await f.read('retail')).asset.logo.primary.$value, /^user\/ds\/retail\//);
  assert.equal((await f.pending('retail'))?.state, 'current');
});

test('a parent change waits, is taken once, and leaves what the copy changed', async () => {
  const f = await family();
  await createLinkedCopy(f.host, 'group', { label: 'Retail' });
  await f.write('retail', (doc) => { doc.color.brand.ink.$value = '#0b6e4f'; });
  assert.equal((await f.pending('retail'))?.state, 'current', 'its own edit is not a change from the parent');
  await f.write('group', (doc) => { doc.color.brand.ink.$value = '#222222'; doc.font.brand.$value = 'Outfit'; });
  assert.equal((await f.pending('retail'))?.changes, 1);
  const taken = await takeParentUpdate(f.host, 'retail');
  assert.equal(taken?.conflicts.length, 1);
  const after = await f.read('retail');
  assert.equal(after.font.brand.$value, 'Outfit');
  assert.equal(after.color.brand.ink.$value, '#0b6e4f');
  assert.equal((await f.pending('retail'))?.state, 'current');
  assert.equal(await takeParentUpdate(f.host, 'retail'), null);
});

test('a logo replaced in the same slot of the parent reaches the copy, on a row of its own', async () => {
  const f = await family();
  await createLinkedCopy(f.host, 'group', { label: 'Retail' });
  await f.upload('blue');
  assert.match(await f.logoOf('retail'), /red/, 'nothing moves until it is taken');
  assert.equal((await f.pending('retail'))?.changes, 1);
  await takeParentUpdate(f.host, 'retail');
  assert.match(await f.logoOf('retail'), /blue/);
  assert.match((await f.read('retail')).asset.logo.primary.$value, /^user\/ds\/retail\//);
  assert.equal((await f.pending('retail'))?.state, 'current');
});

test('a copy that follows the foundations keeps its colours and logo', async () => {
  const f = await family();
  await createLinkedCopy(f.host, 'group', { label: 'Travel', follow: ['font'] });
  await f.upload('blue');
  await f.write('group', (doc) => { doc.color.brand.ink.$value = '#222222'; doc.font.brand.$value = 'Outfit'; });
  assert.equal((await takeParentUpdate(f.host, 'travel'))?.changes, 1);
  const after = await f.read('travel');
  assert.equal(after.font.brand.$value, 'Outfit');
  assert.equal(after.color.brand.ink.$value, '#111111');
  assert.match(await f.logoOf('travel'), /red/);
});

test('stopping, and removing the parent, both leave the copy whole', async () => {
  const f = await family();
  await createLinkedCopy(f.host, 'group', { label: 'Retail' });
  await createLinkedCopy(f.host, 'group', { label: 'Travel' });
  await stopFollowing(f.host, 'retail');
  assert.equal((await f.registry.get('retail'))?.parent, undefined);
  assert.equal(await f.pending('retail'), null);
  await removeDesignSystem(f.host, 'group');
  assert.equal(await f.pending('travel'), null);
  assert.match(await f.logoOf('travel'), /red/);
});

test('a copy can follow the design system that came with the app', async () => {
  const f = await family();
  await createLinkedCopy(f.host, 'shipped', { label: 'Mine' });
  assert.equal((await f.pending('mine'))?.state, 'current');
});
