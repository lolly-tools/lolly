// SPDX-License-Identifier: MPL-2.0
/**
 * Hosted design systems (plans/186 section 3.6): the manifest shape, the add
 * flow against a stubbed instance (pack-less, from its catalog index), the
 * refresh check, and the honest outcomes when the host is away.
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/design-system/hosted.test.ts
 *
 * The real assets bridge, registry and tokens API over an in-memory idb; the
 * network is a url → response table on global fetch (instanceFetch passes an
 * absolute URL straight through outside Tauri).
 */
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createAssetsAPI } from '../../bridge/assets.ts';
import { withRecordedBrandPage } from '../../../../../engine/src/brand-page-address.ts';
import { createTokensAPI } from '../../bridge/tokens.ts';
import { createDesignSystemRegistry, type RegistryDb } from './registry.ts';
import { InstanceSignInNeeded, addHostedDesignSystem, checkHostedDesignSystems, refreshHostedDesignSystem, shapeHostedManifest } from './hosted.ts';
import { readDesignSystemIdentity } from '../../../../../engine/src/design-system.ts';
import { assetRightsNotices } from '../../../../../engine/src/asset-rights.ts';
import { hostedPackFonts } from './hosted-fonts.ts';
import { packFontBytes, packFontFaces, registerPackFonts } from '../register-pack-fonts.ts';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function stubFetch(routes: Record<string, unknown | (() => Response)>, log: string[] = []): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input).replace(/\?.*$/, '');
    log.push(url);
    if (!(url in routes)) return new Response('not found', { status: 404 });
    const r = routes[url];
    if (typeof r === 'function') return (r as () => Response)();
    if (r instanceof Blob) return new Response(r, { status: 200 });
    return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

const BASE = 'https://brand.example.com';
const TOKENS_DOC = {
  color: { brand: { jungle: { $type: 'color', $value: '#30ba78' } } },
  asset: { logo: { 'horizontal-primary': { $type: 'asset', $value: 'acme/logo/hor-pos' } } },
};
const INDEX = {
  assets: [
    { id: 'acme/tokens/brand', type: 'tokens', name: 'Acme Brand Tokens', version: '1.0.0', checksum: 'sha256-abc', formats: [{ format: 'json', url: '/catalog/assets/acme/tokens/brand.json' }] },
    { id: 'acme/logo/hor-pos', type: 'vector', version: '1.0.0', formats: [{ format: 'svg', url: '/catalog/assets/acme/logo/hor-pos.svg' }] },
  ],
};
const manifest = (over: Record<string, unknown> = {}) => ({
  name: 'Acme', accessMode: 'open', engineVersion: '1.173.0',
  brand: { profile: null, label: 'Acme', version: null, checksum: 'sha256-abc', locked: true, packUrl: null },
  ...over,
});
function routes(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    [`${BASE}/api/v1/instance`]: manifest(),
    [`${BASE}/catalog/assets/index.json`]: INDEX,
    [`${BASE}/catalog/assets/acme/tokens/brand.json`]: TOKENS_DOC,
    [`${BASE}/catalog/assets/acme/logo/hor-pos.svg`]: new Blob(['<svg/>'], { type: 'image/svg+xml' }),
    ...over,
  };
}

function memDb() {
  const stores = new Map<string, Map<IDBValidKey, unknown>>();
  const of = (s: string) => stores.get(s) ?? (stores.set(s, new Map()), stores.get(s)!);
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
          async openCursor() {
            const values = [...of(s).values()];
            let at = 0;
            type Cursor = { value: unknown; continue(): Promise<Cursor | null> };
            const next = (): Cursor | null => at < values.length ? { value: values[at], async continue() { at++; return next(); } } : null;
            return next();
          },
        }),
        store: null as unknown, done: Promise.resolve(),
      };
      tx.store = tx.objectStore(list[0]!);
      return tx;
    },
  };
  return db;
}

async function rig() {
  const db = memDb();
  await db.put('asset-meta', { id: 'lolly/tokens/brand', type: 'tokens', name: 'Lolly Starter Tokens', version: '1.0.0', formats: [{ format: 'json', url: '/x.json' }] });
  await db.put('asset-blob', new Blob([JSON.stringify({ a: 1 })]), 'lolly/tokens/brand:json:1.0.0');
  const assets = createAssetsAPI(db as unknown as Parameters<typeof createAssetsAPI>[0]);
  const registry = createDesignSystemRegistry(db as unknown as RegistryDb, {
    catalogTokens: async () => ({ id: 'lolly/tokens/brand', name: 'Lolly Starter Tokens' }),
    legacyHead: async () => null,
  });
  const host = { assets, designSystems: registry, log() {} } as { assets: typeof assets; designSystems: typeof registry; tokens?: ReturnType<typeof createTokensAPI>; log(): void };
  host.tokens = createTokensAPI(host as unknown as Parameters<typeof createTokensAPI>[0]);
  await registry.ensure();
  return { db, assets, registry, host };
}

const sri = async (text: string): Promise<string> => `sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))))}`;

test('tokens read from a catalog have to match it, and nothing signed them whatever a pack said before', async () => {
  const r = await rig();
  const raw = JSON.stringify(TOKENS_DOC);
  const routesWith = async (bytes: string, checksum: string) => routes({
    [`${BASE}/catalog/assets/acme/tokens/brand.json`]: new Blob([bytes], { type: 'application/json' }),
    [`${BASE}/catalog/assets/index.json`]: { ...INDEX, assets: INDEX.assets.map(a => a.id === 'acme/tokens/brand' ? { ...a, checksum: undefined, formats: [{ format: 'json', url: a.formats[0]!.url, checksum }] } : a) },
    [`${BASE}/api/v1/instance`]: manifest({ brand: { ...manifest().brand, checksum: checksum } }),
  });
  const good = await sri(raw);
  stubFetch(await routesWith(raw, good));
  const record = await addHostedDesignSystem(r.host as never, BASE);
  assert.equal(record.source.kind === 'hosted' && record.source.signature, 'unsigned');
  // A record once filled from a verified pack does not keep saying so.
  await r.registry.put({ ...record, source: { ...record.source, signature: 'verified' } as typeof record.source });
  const edited = JSON.stringify({ ...TOKENS_DOC, $description: 'edited' });
  stubFetch(await routesWith(edited, await sri(edited)));
  assert.equal(await refreshHostedDesignSystem(r.host as never, record.id, { force: true }), 'updated');
  const updated = (await r.registry.get(record.id))!;
  assert.equal(updated.source.kind === 'hosted' && updated.source.signature, 'unsigned');
  // A document that does not match its catalog is not kept, and the row says an update is waiting.
  stubFetch(await routesWith(edited, await sri('something else')));
  assert.equal(await refreshHostedDesignSystem(r.host as never, record.id, { force: true }), 'stale');
  const stale = (await r.registry.get(record.id))!;
  assert.equal(stale.source.kind === 'hosted' && stale.source.stale, true);
});

test('shapeHostedManifest reads the brand block and tolerates an older manifest without one', () => {
  const m = shapeHostedManifest(manifest());
  assert.equal(m?.name, 'Acme');
  assert.equal(m?.brand?.checksum, 'sha256-abc');
  assert.equal(m?.brand?.locked, true);
  assert.equal(m?.packUrl, null);
  const old = shapeHostedManifest({ name: 'Old', connect: { packUrl: 'https://old/connect/pack.lolly' } });
  assert.equal(old?.brand, null);
  assert.equal(old?.packUrl, 'https://old/connect/pack.lolly');
  assert.equal(shapeHostedManifest({ nope: 1 }), null);
});

test('adding a pack-less instance builds the core from its catalog: tokens with identity, logos re-keyed into the namespace', async () => {
  const r = await rig();
  const log: string[] = [];
  stubFetch(routes(), log);
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], 'https://brand.example.com/');
  assert.equal(rec.id, 'acme');
  assert.equal(rec.label, 'Acme');
  assert.equal(rec.locked, true);
  assert.equal(rec.source.kind, 'hosted');
  if (rec.source.kind !== 'hosted') throw new Error('unreachable');
  assert.equal(rec.source.instance, BASE);
  assert.equal(rec.source.checksum, 'sha256-abc');
  assert.ok(rec.source.lastSyncedAt);
  // The head is in the namespace, carries the identity, and points at the LOCAL logo.
  const head = JSON.parse(await (await r.assets._getBlob('user/ds/acme/tokens/brand'))!.text());
  assert.deepEqual(readDesignSystemIdentity(head), { id: 'acme', label: 'Acme' });
  assert.equal(head.asset.logo['horizontal-primary'].$value, 'user/ds/acme/logo/hor-pos');
  assert.ok(await r.assets._getBlob('user/ds/acme/logo/hor-pos'));
  // Adding does not switch; nothing outside the namespace moved.
  assert.equal(await r.registry.activeId(), 'shipped');
  assert.ok(log.some(u => u.endsWith('/api/v1/instance')));
});

test('the iOS app reads a design system from the catalog of an instance that offers a setup pack, never the pack', async () => {
  const { _setIosAppStoreForTests } = await import('../native-shell.ts');
  const r = await rig(), log: string[] = [];
  const offered = manifest({ brand: { ...manifest().brand, packUrl: `${BASE}/connect/pack.lolly` } });
  stubFetch(routes({ [`${BASE}/api/v1/instance`]: offered }), log);
  _setIosAppStoreForTests(true);
  try {
    const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], 'brand.example.com');
    assert.equal(rec.label, 'Acme');
    assert.ok(await r.assets._getBlob('user/ds/acme/tokens/brand'));
    assert.ok(!log.some(u => u.endsWith('pack.lolly')), 'the pack holds tool code, so it is not asked for');
  } finally { _setIosAppStoreForTests(null); }
});

test('an instance already on the device is refused, and an unreachable one leaves no half record', async () => {
  const r = await rig();
  stubFetch(routes());
  await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  await assert.rejects(() => addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE), /already on this device/);
  stubFetch({});
  await assert.rejects(() => addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], 'https://gone.example.com'), /gone\.example\.com/);
  assert.deepEqual((await r.registry.list()).map(x => x.id), ['shipped', 'acme']);
});

test('refresh: unchanged within the interval, updated when the host checksum moves, unreachable when it is away', async () => {
  const r = await rig();
  stubFetch(routes());
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  assert.equal(await refreshHostedDesignSystem(r.host as unknown as Parameters<typeof refreshHostedDesignSystem>[0], rec.id), 'unchanged');
  // The host publishes a new document.
  const NEW_DOC = { ...TOKENS_DOC, color: { brand: { jungle: { $type: 'color', $value: '#123456' } } } };
  stubFetch(routes({
    [`${BASE}/api/v1/instance`]: manifest({ brand: { profile: null, label: 'Acme', version: null, checksum: 'sha256-def', locked: true, packUrl: null } }),
    [`${BASE}/catalog/assets/acme/tokens/brand.json`]: NEW_DOC,
    [`${BASE}/catalog/assets/index.json`]: { assets: INDEX.assets.map(a => a.id === 'acme/tokens/brand' ? { ...a, checksum: 'sha256-def' } : a) },
  }));
  assert.equal(await refreshHostedDesignSystem(r.host as unknown as Parameters<typeof refreshHostedDesignSystem>[0], rec.id, { force: true }), 'updated');
  const after = await r.registry.get('acme');
  assert.equal(after?.source.kind === 'hosted' ? after.source.checksum : null, 'sha256-def');
  const head = JSON.parse(await (await r.assets._getBlob('user/ds/acme/tokens/brand'))!.text());
  assert.equal(head.color.brand.jungle.$value, '#123456');
  // Away: the copy on the device stands, nothing is marked stale.
  stubFetch({});
  assert.equal(await refreshHostedDesignSystem(r.host as unknown as Parameters<typeof refreshHostedDesignSystem>[0], rec.id, { force: true }), 'unreachable');
  const away = (await r.registry.get('acme'))!.source;
  assert.equal(away.kind === 'hosted' ? away.stale : null, false);
});

test('a change that cannot be brought down marks the record stale; checkHostedDesignSystems visits every hosted record', async () => {
  const r = await rig();
  stubFetch(routes());
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  stubFetch({
    [`${BASE}/api/v1/instance`]: manifest({ brand: { profile: null, label: 'Acme', version: null, checksum: 'sha256-zzz', locked: true, packUrl: null } }),
    // the catalog is gone: the change is seen, the download fails
  });
  const outcomes = await checkHostedDesignSystems(r.host as unknown as Parameters<typeof checkHostedDesignSystems>[0], { force: true });
  assert.deepEqual(outcomes, { [rec.id]: 'stale' });
  const after = await r.registry.get('acme');
  assert.equal(after?.source.kind === 'hosted' ? after.source.stale : null, true);
  // The material on the device is untouched.
  const head = JSON.parse(await (await r.assets._getBlob('user/ds/acme/tokens/brand'))!.text());
  assert.equal(head.color.brand.jungle.$value, '#30ba78');
});

// A managed system keeps the address its manager set (plan 351 B5).
test('a managed system records the address from its manager\'s source, and a copy of the system does not', async () => {
  const r = await rig();
  stubFetch(routes({ [`${BASE}/catalog/assets/acme/tokens/brand.json`]: withRecordedBrandPage(TOKENS_DOC, 'https://acme.example/brand/') }));
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  assert.equal(rec.locked, true);
  await r.registry.setActive(rec.id);
  r.host.tokens!.bust({ lock: true });
  assert.equal((await r.host.tokens!.snapshot()).brandPage, 'https://acme.example/brand/');
  const { createDesignSystem } = await import('./manage.ts');
  const copy = await createDesignSystem(r.host as unknown as Parameters<typeof createDesignSystem>[0], { label: 'Acme copy', seedFrom: rec.id });
  await r.registry.setActive(copy.id);
  r.host.tokens!.bust({ lock: true });
  assert.equal((await r.host.tokens!.snapshot()).brandPage, undefined);
});

// Andy, 2026-11-24: "From an instance" answered "hosts no catalog (401)" for lolly.ing.
test('a sign-in gated instance is said to need sign-in, before anything is made or its catalog is asked for', async () => {
  const r = await rig();
  const log: string[] = [];
  stubFetch({ 'https://gated.example.com/api/v1/instance': manifest({ name: 'Acme Work', accessMode: 'gated' }) }, log);
  const before = (await r.registry.list()).length;
  await assert.rejects(
    () => addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], 'https://gated.example.com'),
    (e: unknown) => e instanceof InstanceSignInNeeded && e.base === 'https://gated.example.com' && /sign in/.test(e.message) && !/hosts no catalog/.test(e.message),
  );
  assert.equal((await r.registry.list()).length, before, 'no half record');
  assert.ok(!log.some(url => url.includes('/catalog/')), 'the catalog it would refuse is not asked for');
});

test('an instance that refuses its catalog with 401 needs sign-in too, whatever its manifest says, and leaves no record', async () => {
  const r = await rig();
  stubFetch({
    'https://quiet.example.com/api/v1/instance': manifest({ name: 'Quiet' }),
    'https://quiet.example.com/catalog/assets/index.json': () => new Response('{"error":{"code":"UNAUTHORIZED"}}', { status: 401, headers: { 'content-type': 'application/json' } }),
  });
  await assert.rejects(
    () => addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], 'https://quiet.example.com'),
    (e: unknown) => e instanceof InstanceSignInNeeded,
  );
  assert.deepEqual((await r.registry.list()).map(x => x.id), ['shipped'], 'the record made for the attempt is taken back out');
});

const fontBytes = readFileSync(new URL('../../../public/fonts/Outfit[wght].ttf', import.meta.url));
const fontChecksum = `sha256-${createHash('sha256').update(fontBytes).digest('base64')}`;
const fontRow = (id: string, facts: Record<string, unknown>) => ({
  id: `acme/font/${id}`, type: 'font', ...facts,
  meta: { family: 'Northwind', weight: id === 'house' ? '700' : '400', style: 'normal', licenceFile: '/catalog/fonts/NOTICE.txt' },
  formats: [{ format: 'ttf', url: `/catalog/fonts/${id}.ttf`, checksum: fontChecksum }],
});
function fontRoutes(rows: ReturnType<typeof fontRow>[], extra: Record<string, unknown> = {}) {
  return routes({
    [`${BASE}/catalog/assets/index.json`]: { ...INDEX, assets: [...INDEX.assets, ...rows] },
    [`${BASE}/catalog/fonts/NOTICE.txt`]: new Blob(['Northwind notice']),
    ...Object.fromEntries(rows.map(row => [`${BASE}${row.formats[0]!.url}`, new Blob([fontBytes])])),
    ...extra,
  });
}

test('a hosted system keeps open faces and notices offline, with restricted and unknown faces online only', async () => {
  const r = await rig();
  const rows = [fontRow('open', { license: 'OFL-1.1' }), fontRow('house', { license: 'Authorised users only' }), fontRow('missing', {}), fontRow('unreadable', { rights: {} })];
  const requests: string[] = [];
  stubFetch(fontRoutes(rows), requests);
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  const stored = (await r.assets._exportUserAssets()).filter(asset => asset.type === 'font');
  assert.equal(stored.length, 1);
  assert.equal(stored[0]!.meta?.from, 'acme/font/open');
  assert.deepEqual(Buffer.from(await stored[0]!.blob!.arrayBuffer()), fontBytes);
  assert.ok(assetRightsNotices(stored[0]!.meta?.rights).includes('Northwind notice'));
  assert.equal(requests.filter(url => /\/(house|missing|unreadable)\.ttf$/.test(url)).length, 0);
  await r.registry.setActive(rec.id);
  const hosted = (await hostedPackFonts(r.db))!;
  assert.equal(hosted.rows.length, 4);
  assert.equal(hosted.local.size, 1);
  registerPackFonts(hosted.rows, undefined, { local: hosted.local, locked: true });
  try {
    stubFetch({});
    const open = packFontFaces().find(face => face.id === 'acme/font/open')!;
    assert.deepEqual(Buffer.from(await packFontBytes(open)), fontBytes);
    const house = packFontFaces().find(face => face.id === 'acme/font/house')!;
    await assert.rejects(packFontBytes(house), /fetch failed/);
    stubFetch(fontRoutes(rows), requests);
    assert.deepEqual(Buffer.from(await packFontBytes(house)), fontBytes);
    assert.equal((await r.assets._exportUserAssets()).filter(asset => asset.type === 'font').length, 1);
    await r.registry.setActive('shipped');
    assert.equal(await hostedPackFonts(r.db), null);
  } finally { registerPackFonts([]); }
});

test('a hosted refresh removes a formerly copied face when its recorded terms change', async () => {
  const r = await rig();
  stubFetch(fontRoutes([fontRow('open', { license: 'OFL-1.1' })]));
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  stubFetch(fontRoutes([fontRow('open', { license: 'House licence' })], {
    [`${BASE}/api/v1/instance`]: manifest({ brand: { ...manifest().brand, checksum: 'sha256-new' } }),
  }));
  assert.equal(await refreshHostedDesignSystem(r.host as unknown as Parameters<typeof refreshHostedDesignSystem>[0], rec.id, { force: true }), 'updated');
  assert.equal((await r.assets._exportUserAssets()).filter(asset => asset.type === 'font').length, 0);
  await r.registry.setActive(rec.id);
  const hosted = (await hostedPackFonts(r.db))!;
  assert.equal(hosted.rows.length, 1);
  assert.equal(hosted.local.size, 0);
});

test('hosted fonts require matching checksums and a readable declared notice before a local copy is installed', async () => {
  for (const extra of [
    { [`${BASE}/catalog/fonts/open.ttf`]: new Blob(['wrong bytes']) },
    { [`${BASE}/catalog/fonts/NOTICE.txt`]: () => new Response('', { status: 404 }) },
  ]) {
    const r = await rig();
    stubFetch(fontRoutes([fontRow('open', { license: 'OFL-1.1' })], extra));
    await assert.rejects(addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE), /checksum mismatch|notice fetch failed/);
    assert.equal((await r.assets._exportUserAssets()).filter(asset => asset.type === 'font').length, 0);
    assert.deepEqual((await r.registry.list()).map(system => system.id), ['shipped']);
  }
});

test('a hosted catalog does not copy a companion system font or a font referenced as a token asset', async () => {
  const r = await rig();
  const face = fontRow('house', { license: 'Authorised users only' });
  const companion = { ...fontRow('open', { license: 'OFL-1.1' }), id: 'harbour/font/open' };
  const requests: string[] = [];
  stubFetch(fontRoutes([face, companion], {
    [`${BASE}/catalog/assets/index.json`]: { ...INDEX, assets: [...INDEX.assets, face, companion], companionDesignSystems: [{ label: 'Harbour', tokens: 'harbour/tokens/brand', assets: ['harbour/'] }] },
    [`${BASE}/catalog/assets/acme/tokens/brand.json`]: { ...TOKENS_DOC, face: { $type: 'asset', $value: face.id } },
  }), requests);
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  assert.equal((await r.assets._exportUserAssets()).filter(asset => asset.type === 'font').length, 0);
  assert.equal(requests.filter(url => /\.ttf$/.test(url)).length, 0);
  await r.registry.setActive(rec.id);
  assert.equal((await hostedPackFonts(r.db))!.rows.length, 1);
});

test('a hosted system keeps a shared root\'s stand-in faces online, fetched only on first use (plan 376)', async () => {
  const r = await rig();
  const own = fontRow('open', { license: 'OFL-1.1' });
  const standIn = { ...fontRow('arimo', { license: 'OFL-1.1' }), id: 'community/font/arimo',
    formats: [{ format: 'ttf', url: '/catalog/packs/stand-in-fonts/arimo.ttf', checksum: fontChecksum }] };
  standIn.meta = { ...standIn.meta, family: 'Arimo' };
  const requests: string[] = [];
  stubFetch(fontRoutes([own, standIn]), requests);
  const rec = await addHostedDesignSystem(r.host as unknown as Parameters<typeof addHostedDesignSystem>[0], BASE);
  assert.deepEqual((await r.assets._exportUserAssets()).filter(asset => asset.type === 'font').map(asset => asset.meta?.from), ['acme/font/open']);
  assert.equal(requests.filter(url => url.includes('/catalog/packs/')).length, 0, 'the stand-in file is not copied ahead');
  await r.registry.setActive(rec.id);
  const hosted = (await hostedPackFonts(r.db))!;
  assert.equal(hosted.rows.length, 2);
  assert.deepEqual([...hosted.local.keys()], ['acme/font/open']);
});
