// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for the tokens bridge: brand-agnostic discovery order and the
 * empty-set degradation/retry semantics.
 * Run directly:  node --test shells/web/src/bridge/tokens.test.ts
 *
 * These live next to the bridge (not the repo-root tests/ suite) because they
 * cover shell-side loading, not engine token semantics. DOM-free: the bridge
 * touches only the injected host slice and global fetch - both stubbed here
 * with plain objects (Node ≥18 supplies Blob/Response natively). The user-
 * tokens tests further down compose the REAL assets bridge over an in-memory
 * idb stand-in, so the user-beats-catalog discovery order is exercised
 * end-to-end rather than restated in a stub.
 */
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTokensAPI, installUserTokens, BrandLockedError, VersionExistsError, AUTOMATION_DESIGN_SYSTEM_GLOBAL, AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL, JOURNAL_WRITER_META, USER_TOKENS_ID } from './tokens.ts';
import { createAssetsAPI } from './assets.ts';
import { applyBrandVars } from '../brand-vars.ts';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { addColourway } from '../../../../engine/src/colourway.ts';
import { TOKEN_EXT } from '../../../../engine/src/tokens.ts';
import { duringAssetSync, pendingAssetSync } from '../lib/asset-sync.ts';

// Minimal DTCG doc - one colour token, enough for a non-empty set.
const DOC  = { color: { brand: { jungle: { $type: 'color', $value: '#30ba78' } } } };
const DOC2 = { color: { brand: { jungle: { $type: 'color', $value: '#123456' } } } };

const docBlob = (doc: unknown) => new Blob([JSON.stringify(doc)], { type: 'application/json' });

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Replace global fetch with a url → JSON body table; misses 404. Records every url hit. */
function stubFetch(routes: Record<string, unknown>, log: string[] = []): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    log.push(url);
    if (url in routes) return new Response(JSON.stringify(routes[url]), { status: 200 });
    return new Response('not found', { status: 404 });
  }) as typeof fetch;
}

test('synced metadata + cached blob resolve fully offline (no fetch at all)', async () => {
  const fetchLog: string[] = [];
  stubFetch({}, fetchLog);
  const api = createTokensAPI({ assets: {
    _findMetaByType: async type => (type === 'tokens'
      ? { id: 'acme/tokens/brand', formats: [{ url: '/catalog/assets/acme/tokens/brand.json' }] }
      : null),
    _getBlob: async id => (id === 'acme/tokens/brand' ? docBlob(DOC) : null),
  } });
  assert.equal(await api.resolve('{color.brand.jungle}'), '#30ba78');
  assert.deepEqual(fetchLog, []);
});

test('falls back to the catalog index, then the asset file, when nothing is synced', async () => {
  const fetchLog: string[] = [];
  stubFetch({
    '/catalog/assets/index.json?paged=1': { assets: [
      { id: 'acme/logo', type: 'vector', formats: [{ url: '/logo.svg' }] },
      { id: 'acme/tokens/brand', type: 'tokens', formats: [{ url: '/catalog/assets/acme/tokens/brand.json' }] },
    ] },
    '/catalog/assets/acme/tokens/brand.json': DOC,
  }, fetchLog);
  const api = createTokensAPI({ assets: {
    _findMetaByType: async () => { throw new Error('idb unavailable'); }, // private mode / IDB broken
    _getBlob: async () => null,                                           // nothing cached either
  } });
  assert.equal(await api.resolve('color.brand.jungle'), '#30ba78');
  // First tokens-type asset in index order wins, then its formats[0].url is fetched.
  assert.deepEqual(fetchLog, ['/catalog/assets/index.json?paged=1', '/catalog/assets/acme/tokens/brand.json']);
});

test('fresh boot (IDB open, asset-meta empty → resolves NULL) still reaches the index fallback', async () => {
  // The true pre-sync state is _findMetaByType RESOLVING null (getAll → [] →
  // find → undefined ?? null), not throwing - a refactor that only falls back
  // on throw would silently lose tokens on every online cold boot.
  const fetchLog: string[] = [];
  stubFetch({
    '/catalog/assets/index.json?paged=1': { assets: [
      { id: 'acme/tokens/brand', type: 'tokens', formats: [{ url: '/catalog/assets/acme/tokens/brand.json' }] },
    ] },
    '/catalog/assets/acme/tokens/brand.json': DOC,
  }, fetchLog);
  const api = createTokensAPI({ assets: {
    _findMetaByType: async () => null, // pre-sync: store exists but is empty
    _getBlob: async () => null,
  } });
  assert.equal(await api.resolve('color.brand.jungle'), '#30ba78');
  assert.deepEqual(fetchLog, ['/catalog/assets/index.json?paged=1', '/catalog/assets/acme/tokens/brand.json']);
});

test('total failure yields an empty set that is never cached - the next call retries', async () => {
  stubFetch({}); // index fetch 404s too
  let blob: Blob | null = null;
  const api = createTokensAPI({ assets: {
    _findMetaByType: async () => ({ id: 'acme/tokens/brand', formats: [] }),
    _getBlob: async () => blob,
  } });
  assert.equal((await api.get()).size, 0);   // discovery ok but no bytes anywhere
  blob = docBlob(DOC);                       // …then boot sync finishes caching the blob
  assert.equal(await api.resolve('color.brand.jungle'), '#30ba78'); // retried, not stuck empty
});

test('cold token discovery joins a running asset sync instead of fetching the index twice', async () => {
  const fetchLog: string[] = [];
  stubFetch({}, fetchLog);
  let synced = false;
  let release!: () => void;
  let sawRead!: () => void;
  const readStarted = new Promise<void>(resolve => { sawRead = resolve; });
  const sync = duringAssetSync(new Promise<void>(resolve => { release = resolve; }).then(() => { synced = true; }));
  const api = createTokensAPI({ assets: {
    _findMetaByType: async () => { sawRead(); return synced ? { id: 'acme/tokens/brand', formats: [] } : null; },
    _getBlob: async () => docBlob(DOC),
  } });
  const loading = api.resolve('color.brand.jungle');
  try {
    await readStarted;
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(fetchLog, [], 'the sync already owns the index request');
  } finally { release(); await sync; }
  assert.equal(await loading, '#30ba78');
  assert.deepEqual(fetchLog, []);
  assert.equal(pendingAssetSync(), null);
});

test('failed and overlapping asset syncs settle so token fallback can retry', async () => {
  let reject!: (reason: Error) => void;
  let release!: () => void;
  const first = duringAssetSync(new Promise<void>((_resolve, fail) => { reject = fail; }));
  const second = duringAssetSync(new Promise<void>(resolve => { release = resolve; }));
  reject(new Error('offline'));
  await assert.rejects(first, /offline/);
  assert.ok(pendingAssetSync(), 'the second sync is still running');
  release();
  await second;
  await pendingAssetSync();
  assert.equal(pendingAssetSync(), null);
  const fetchLog: string[] = [];
  stubFetch({ '/catalog/assets/index.json?paged=1': { assets: [{ id: 'acme/tokens/brand', type: 'tokens', formats: [] }] } }, fetchLog);
  const api = createTokensAPI({ assets: { _findMetaByType: async () => null, _getBlob: async () => docBlob(DOC) } });
  assert.equal(await api.resolve('color.brand.jungle'), '#30ba78');
  assert.deepEqual(fetchLog, ['/catalog/assets/index.json?paged=1']);
});

test('bust() drops the memoised document and per-theme sets', async () => {
  stubFetch({});
  let blob = docBlob(DOC);
  const api = createTokensAPI({ assets: {
    _findMetaByType: async () => ({ id: 'acme/tokens/brand', formats: [] }),
    _getBlob: async () => blob,
  } });
  assert.equal(await api.resolve('color.brand.jungle'), '#30ba78');
  blob = docBlob(DOC2);                                             // e.g. a brand ingest installed new tokens
  assert.equal(await api.resolve('color.brand.jungle'), '#30ba78'); // still the cached set
  api.bust();
  assert.equal(await api.resolve('color.brand.jungle'), '#123456'); // re-discovered + reloaded
});

test('snapshot() returns the render document, its declared theme selection and the active version (plans/222)', async () => {
  stubFetch({});
  const RENDER = { ...DOC, $metadata: { activeThemes: ['dark'], activeSets: ['base'] } };
  const api = createTokensAPI({ assets: {
    _findMetaByType: async (type: string) => (type === 'tokens' ? { id: 'acme/tokens/brand', formats: [] } : null),
    _getBlob: async (id: string) => (id === 'acme/tokens/brand' ? docBlob(RENDER) : null),
  } });
  const snap = await api.snapshot();
  assert.deepEqual(snap.document, RENDER, 'the render document itself, not a resolved set');
  assert.deepEqual(snap.selection, { activeThemes: ['dark'], activeSets: ['base'] });
  assert.equal(snap.version, 'latest', 'nothing published ⇒ the head/latest');
  assert.ok(snap.system, 'the active design system is named');
});

test('an automation design system set before boot is the render document, read once and removed (plan 291 M4)', async () => {
  stubFetch({});
  const g = globalThis as Record<string, unknown>;
  g[AUTOMATION_DESIGN_SYSTEM_GLOBAL] = DOC2;
  const assets = {
    _findMetaByType: async (type: string) => (type === 'tokens' ? { id: 'acme/tokens/brand', formats: [] } : null),
    _getBlob: async (id: string) => (id === 'acme/tokens/brand' ? docBlob(DOC) : null),
  };
  const api = createTokensAPI({ assets });
  assert.equal(AUTOMATION_DESIGN_SYSTEM_GLOBAL in g, false, 'taken off the global at boot');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456', 'links resolve in the driver\'s system');
  assert.deepEqual((await api.snapshot()).document, DOC2);
  assert.deepEqual(await api.raw(), DOC, 'the edit head is untouched');
  // Set after boot, it changes nothing: only a script that runs before the app counts.
  g[AUTOMATION_DESIGN_SYSTEM_GLOBAL] = { color: { brand: { jungle: { $type: 'color', $value: '#ff0000' } } } };
  api.bust();
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456');
  delete g[AUTOMATION_DESIGN_SYSTEM_GLOBAL];
  assert.equal(await createTokensAPI({ assets }).resolve('{color.brand.jungle}'), '#30ba78', 'without one, the profile system');
});

test('an automation design system is recorded under its own name, never the profile\'s', async () => {
  stubFetch({});
  const g = globalThis as Record<string, unknown>;
  const assets = {
    _findMetaByType: async (type: string) => (type === 'tokens' ? { id: 'acme/tokens/brand', formats: [] } : null),
    _getBlob: async (id: string) => (id === 'acme/tokens/brand' ? docBlob(DOC) : null),
  };
  g[AUTOMATION_DESIGN_SYSTEM_GLOBAL] = DOC2;
  g[AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL] = { id: 'northwind', label: 'Northwind', source: 'local' };
  const named = createTokensAPI({ assets });
  assert.equal(AUTOMATION_DESIGN_SYSTEM_NAME_GLOBAL in g, false, 'taken off the global at boot');
  assert.equal((await named.snapshot()).system?.label, 'Northwind');
  assert.equal((await named.active!())?.id, 'northwind');
  g[AUTOMATION_DESIGN_SYSTEM_GLOBAL] = DOC2;
  assert.equal((await createTokensAPI({ assets }).snapshot()).system, null, 'an unnamed document records no system');
  assert.ok((await createTokensAPI({ assets }).snapshot()).system, 'without one, the profile system is named');
});

// ── User tokens (the runtime brand) - real assets bridge over an in-memory db ──

/** Minimal in-memory stand-in for the idb slice bridge/assets.ts consumes - 
 *  just the user-assets / asset-meta / asset-blob reads and writes these tests
 *  exercise (the transaction form is only needed by sync/prune, unused here). */
function memDb(seed: {
  meta?: Array<Record<string, unknown>>;
  blobs?: Record<string, Blob>;
  users?: Array<Record<string, unknown>>;
} = {}) {
  const stores: Record<string, Map<string, unknown>> = {
    'profile': new Map(),
    'user-assets': new Map((seed.users ?? []).map(r => [String(r.id), r])),
    'asset-meta':  new Map((seed.meta ?? []).map(r => [String(r.id), r])),
    'asset-blob':  new Map(Object.entries(seed.blobs ?? {})),
  };
  return {
    async get(store: string, key: string) { return stores[store]!.get(key); },
    async getAll(store: string) { return [...stores[store]!.values()]; },
    async getAllKeys(store: string) { return [...stores[store]!.keys()]; },
    async put(store: string, value: unknown, key?: string) {
      stores[store]!.set(key ?? String((value as { id: string }).id), value);
    },
    async delete(store: string, key: string) { stores[store]!.delete(key); },
  } as unknown as Parameters<typeof createAssetsAPI>[0];
}

/** A synced catalog carrying the shipped starter brand (the unbranded state). */
const CATALOG_TOKENS = () => ({
  meta: [{
    id: 'lolly/tokens/brand', type: 'tokens', version: '1.0.0', tier: 'core',
    formats: [{ format: 'json', url: '/catalog/assets/lolly/tokens/brand.json' }],
  }],
  blobs: { 'lolly/tokens/brand:json:1.0.0': docBlob(DOC) },
});

test('a user tokens asset wins discovery over the catalog brand - its doc is served', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    ...CATALOG_TOKENS(),
    users: [{ id: 'user/tokens/brand', type: 'tokens', format: 'json', blob: docBlob(DOC2), version: '1.0.0' }],
  }));
  const api = createTokensAPI({ assets });
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'user/tokens/brand');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456'); // DOC2 (user), not the catalog DOC
});

test('installUserTokens writes + busts - the very next resolve() sees the new doc', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const tokens = createTokensAPI({ assets });
  const host = { assets, tokens };
  assert.equal(await tokens.resolve('color.brand.jungle'), '#30ba78'); // shipped brand, now memoised
  await installUserTokens(host, DOC2, { label: 'Acme brand' });
  assert.equal(await tokens.resolve('color.brand.jungle'), '#123456'); // no manual bust() - install did it
});

test('installUserTokens rejects a non-object document without touching the store', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const tokens = createTokensAPI({ assets });
  for (const bad of [null, undefined, 'oklch(60% 0.1 250)', 42, ['not', 'a', 'doc']]) {
    await assert.rejects(installUserTokens({ assets, tokens }, bad), /DTCG token document/);
  }
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'lolly/tokens/brand'); // still unbranded
});

test('discovery id flips lolly/tokens/brand → user/tokens/brand after install (the branded signal)', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const tokens = createTokensAPI({ assets });
  // Unbranded detection (welcome trigger): the discovered tokens id is the shipped one…
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'lolly/tokens/brand');
  await installUserTokens({ assets, tokens }, DOC2);
  // …and installing user tokens flips it, which is exactly what "branded" means.
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'user/tokens/brand');
});

test("a head write carries Brand Studio's writer stamp only when given one, so a later write drops it", async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const tokens = createTokensAPI({ assets });
  await installUserTokens({ assets, tokens }, DOC2, { journalWriter: { writer: 'page-1', seq: 4 } });
  assert.deepEqual((await assets._getUserRecord(USER_TOKENS_ID))?.meta?.[JOURNAL_WRITER_META], { writer: 'page-1', seq: 4 });
  // An import, a sync or another room writes the head without one: the stamp goes with the old bytes.
  await installUserTokens({ assets, tokens }, DOC);
  assert.equal((await assets._getUserRecord(USER_TOKENS_ID))?.meta?.[JOURNAL_WRITER_META], undefined);
});

// ── Design-system versions (plans/97 section 6a) ─────────────────────────────────────
// The head is unchanged by any of this; what these pin down is that a VERSION
// can only be written deliberately, can never be rewritten, and can never be
// mistaken for the design system itself.

/** The version ledger, as the head document stores it. */
const withVersions = (
  doc: Record<string, unknown>, list: Array<Record<string, unknown>>, active: string | null = null,
) => ({ ...doc, $extensions: { [TOKEN_EXT]: { versions: { list, active } } } });

const V1 = { slug: 'v1', label: 'v1', date: '2026-08-01', checksum: 'a'.repeat(64) };

test('a version write is refused unless it is asked for in words', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const host = { assets, tokens: createTokensAPI({ assets }) };
  await assert.rejects(installUserTokens(host, DOC2, { versionSlug: 'v1' }), /must be explicit/);
  // A name the ladder could never resolve is refused at the mint, not stored.
  await assert.rejects(
    installUserTokens(host, DOC2, { versionSlug: 'latest', allowVersionWrite: true }), /not a usable version name/);
  await assert.rejects(
    installUserTokens(host, DOC2, { versionSlug: 'V1', allowVersionWrite: true }), /not a usable version name/);
  assert.equal(await assets._getBlob('user/tokens/brand/v1'), null);
});

test('a version write needs a readable head - an unverifiable write is refused, not guessed', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  // A host slice with no _getBlob: immutability cannot be checked, so it fails closed.
  const blind = { assets: { _uploadUserAsset: assets._uploadUserAsset } };
  await assert.rejects(
    installUserTokens(blind, DOC2, { versionSlug: 'v1', allowVersionWrite: true }), /_getBlob/);
});

test('a slug already in the ledger is refused (VersionExistsError) and the stored version stands', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    ...CATALOG_TOKENS(),
    users: [{
      id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0',
      blob: docBlob(withVersions(DOC, [V1])),
    }, {
      id: 'user/tokens/brand/v1', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC),
    }],
  }));
  const host = { assets, tokens: createTokensAPI({ assets }) };
  await assert.rejects(
    installUserTokens(host, DOC2, { versionSlug: 'v1', allowVersionWrite: true }), VersionExistsError);
  const stored = await assets._getBlob('user/tokens/brand/v1');
  assert.equal(await stored?.text(), JSON.stringify(DOC), 'the published bytes were not replaced');
});

test('an ORPHAN version asset is reclaimable - the LEDGER is what makes a version permanent', async () => {
  stubFetch({});
  // A half-finished publish: the asset landed, the ledger write did not.
  const assets = createAssetsAPI(memDb({
    ...CATALOG_TOKENS(),
    users: [{
      id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC),
    }, {
      id: 'user/tokens/brand/v1', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC),
    }],
  }));
  const host = { assets, tokens: createTokensAPI({ assets }) };
  await installUserTokens(host, DOC2, { versionSlug: 'v1', allowVersionWrite: true });
  assert.equal(await (await assets._getBlob('user/tokens/brand/v1'))?.text(), JSON.stringify(DOC2));
});

test('a version payload carrying a ledger is refused - the list belongs to the head', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const host = { assets, tokens: createTokensAPI({ assets }) };
  await assert.rejects(
    installUserTokens(host, withVersions(DOC2, [V1]), { versionSlug: 'v2', allowVersionWrite: true }),
    /must not carry a version ledger/);
});

test('a version write leaves the head alone - no bust, no new head record', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    ...CATALOG_TOKENS(),
    users: [{ id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC2) }],
  }));
  const tokens = createTokensAPI({ assets });
  assert.equal(await tokens.resolve('color.brand.jungle'), '#123456'); // memoised
  await installUserTokens({ assets, tokens }, DOC, { versionSlug: 'v1', allowVersionWrite: true });
  assert.equal(await tokens.resolve('color.brand.jungle'), '#123456', 'the app is still rendering the head');
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'user/tokens/brand');
});

test('discovery never picks a published version as the design system', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    ...CATALOG_TOKENS(),
    users: [
      // Stored version-first, so an unordered .find() would return the wrong one.
      { id: 'user/tokens/brand/v1', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC) },
      { id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC2) },
    ],
  }));
  const api = createTokensAPI({ assets });
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'user/tokens/brand');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456', 'the head doc, not the version doc');
});

test('the same exclusion applies to a PACK that ships its versions in the catalog', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    meta: [
      { id: 'acme/tokens/brand/v1', type: 'tokens', version: '1.0.0', tier: 'core', formats: [] },
      { id: 'acme/tokens/brand', type: 'tokens', version: '1.0.0', tier: 'core', formats: [] },
    ],
  }));
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'acme/tokens/brand');
  // Two UNRELATED tokens assets are not a versions case: the first still wins,
  // exactly as it did before the rule existed.
  const twoBrands = createAssetsAPI(memDb({
    meta: [
      { id: 'acme/tokens/brand', type: 'tokens', version: '1.0.0', tier: 'core', formats: [] },
      { id: 'acme/tokens/brandx', type: 'tokens', version: '1.0.0', tier: 'core', formats: [] },
    ],
  }));
  assert.equal((await twoBrands._findMetaByType('tokens'))?.id, 'acme/tokens/brand');
});

test('forVersion(latest) is the head surface, by identity, and costs no second load', async () => {
  stubFetch({});
  const api = createTokensAPI({ assets: createAssetsAPI(memDb(CATALOG_TOKENS())) });
  assert.equal(api.forVersion('latest'), api.forVersion('latest'),
    'a caller can resolve the ladder and use the answer unconditionally, with no extra load');
  assert.equal(await api.forVersion('latest').raw(), await api.raw(), 'and it IS the head document');
  assert.equal(await api.activeSlug(), 'latest', 'nothing published ⇒ the head, exactly as before section 6a');
});

test('forVersion of a version this device does not have falls back to the head, never to blank', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    ...CATALOG_TOKENS(),
    users: [{
      id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0',
      // The ledger names v1, but its asset is missing (an import that skipped it).
      blob: docBlob(withVersions(DOC2, [V1], 'v1')),
    }],
  }));
  const warnings: string[] = [];
  const api = createTokensAPI({ assets, log: (_l, msg) => { warnings.push(msg); } });
  assert.equal(await api.activeSlug(), 'v1');
  assert.equal(await api.forVersion('v1').resolve('{color.brand.jungle}'), '#123456', 'the head doc');
  assert.equal(await api.forVersion('ghost').resolve('{color.brand.jungle}'), '#123456');
  await api.forVersion('v1').resolve('{color.brand.jungle}');
  assert.equal(warnings.length, 2, 'one warning per unreadable version, not one per read');
});

test('a published version resolves its OWN document, and bust() drops the version caches too', async () => {
  stubFetch({});
  const db = memDb({
    ...CATALOG_TOKENS(),
    users: [
      { id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(withVersions(DOC2, [V1])) },
      { id: 'user/tokens/brand/v1', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC) },
    ],
  });
  const assets = createAssetsAPI(db);
  const api = createTokensAPI({ assets });
  assert.equal(await api.forVersion('v1').resolve('{color.brand.jungle}'), '#30ba78'); // the version
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456');                  // the head
  // Republishing is impossible, but an IMPORT can add a version under a new head.
  await assets._importUserAsset({
    id: 'user/tokens/brand/v1', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC2),
  } as Parameters<typeof assets._importUserAsset>[0]);
  api.bust();
  assert.equal(await api.forVersion('v1').resolve('{color.brand.jungle}'), '#123456', 'no stale version surface');
});

// ── The resolution ladder behind the DEFAULT reads (plans/97 section 6a) ─────────────
// Every render on this shell reads host.tokens: the tool canvas's brand vars, the
// picker swatches, the engine's token-bound inputs, the export palette. So the
// ladder has to be applied HERE, or the app chrome paints one design system while
// the tools it frames paint another - the drift versioning exists to remove.

/** A user head carrying one published version, and that version's own document. */
function versionedDb(active: string | null) {
  return memDb({
    ...CATALOG_TOKENS(),
    users: [
      { id: 'user/tokens/brand', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(withVersions(DOC2, [V1], active)) },
      { id: 'user/tokens/brand/v1', type: 'tokens', format: 'json', version: '1.0.0', blob: docBlob(DOC) },
    ],
  });
}

test('an ACTIVE version is what the default reads answer for - chrome and canvas cannot disagree', async () => {
  stubFetch({});
  const api = createTokensAPI({ assets: createAssetsAPI(versionedDb('v1')) });
  assert.equal(await api.activeSlug(), 'v1');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#30ba78', 'the ACTIVE version, not the head');
  assert.equal((await api.colors())[0]?.value, '#30ba78');
  assert.equal((await api.get()).resolve('{color.brand.jungle}'), '#30ba78');
  // raw() is the exception and stays the EDIT head: the studio mutates what it
  // reads and installs it back, so handing it a frozen version would erase the head.
  assert.deepEqual(await api.raw(), withVersions(DOC2, [V1], 'v1'));
});

test('nothing active ⇒ the default reads are the head, byte-identically to before section 6a', async () => {
  stubFetch({});
  const api = createTokensAPI({ assets: createAssetsAPI(versionedDb(null)) });
  assert.equal(await api.activeSlug(), 'latest');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456', 'the head doc');
});

/** Point the bridge's `?designv=` read at a route. The bridge reads the LIVE hash
 *  (it outlives any one route), so this is the whole of what a navigation means to
 *  it - and `''` is the DOM-free default every other test in this file runs under. */
function at(hash: string): void {
  if (!hash) { delete (globalThis as { location?: unknown }).location; return; }
  (globalThis as { location?: unknown }).location = { hash };
}
afterEach(() => { at(''); });

test('?designv= beats the active version, and designv=latest previews the head', async () => {
  stubFetch({});
  const api = createTokensAPI({ assets: createAssetsAPI(versionedDb('v1')) });

  at('#/t/qr-code?designv=latest');
  assert.equal(await api.activeSlug(), 'latest');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456',
    'an author previews the edit head over an active version - the accept criterion of section 6a');

  at('#/t/qr-code');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#30ba78', 'and leaving the link restores the active version');

  at('#/t/qr-code?designv=v1');
  assert.equal(await api.resolve('{color.brand.jungle}'), '#30ba78');

  // A slug this device does not have falls THROUGH the ladder rather than failing
  // the render; with nothing active that is the head.
  const plain = createTokensAPI({ assets: createAssetsAPI(versionedDb(null)) });
  at('#/t/qr-code?designv=ghost');
  assert.equal(await plain.resolve('{color.brand.jungle}'), '#123456');
  at('');
});

test('headId reports where the head was discovered, which is not always the user id', async () => {
  stubFetch({});
  const catalog = createTokensAPI({ assets: createAssetsAPI(memDb(CATALOG_TOKENS())) });
  assert.equal(await catalog.headId(), 'lolly/tokens/brand');
  const user = createTokensAPI({ assets: createAssetsAPI(versionedDb(null)) });
  assert.equal(await user.headId(), 'user/tokens/brand');
});

test('the cold-load index fallback applies the descendant rule too (a version is never the brand)', async () => {
  const fetchLog: string[] = [];
  stubFetch({
    // Version-first, exactly as a generated pack index can order them.
    '/catalog/assets/index.json?paged=1': { assets: [
      { id: 'acme/tokens/brand/v1', type: 'tokens', brandLock: true, formats: [{ url: '/v1.json' }] },
      { id: 'acme/tokens/brand', type: 'tokens', formats: [{ url: '/head.json' }] },
    ] },
    '/head.json': DOC2,
    '/v1.json': DOC,
  }, fetchLog);
  const api = createTokensAPI({ assets: {
    _findMetaByType: async () => null,   // pre-sync cold boot: only the index is reachable
    _getBlob: async () => null,
  } });
  assert.equal(await api.resolve('{color.brand.jungle}'), '#123456', 'the head, not the version');
  // …and the un-shadowable brandLock flag is read off the head, not off whichever
  // tokens entry happened to be first.
  assert.equal(await api.isLocked(), false);
  assert.ok(fetchLog.includes('/head.json'));
  assert.ok(!fetchLog.includes('/v1.json'));
});

test('an unlabelled head write keeps the name the design system already had', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(CATALOG_TOKENS()));
  const tokens = createTokensAPI({ assets });
  const host = { assets, tokens };
  // A first install with no label is named exactly as it always was.
  await installUserTokens(host, DOC);
  assert.equal((await assets._getUserRecord('user/tokens/brand'))?.meta?.name, 'Brand tokens');
  await installUserTokens(host, DOC2, { label: 'Acme' });
  assert.equal((await assets._getUserRecord('user/tokens/brand'))?.meta?.name, 'Acme');
  // The machinery writes the head for its own reasons (repointing a pin, publishing,
  // activating). None of those is a rename.
  await installUserTokens(host, DOC);
  assert.equal((await assets._getUserRecord('user/tokens/brand'))?.meta?.name, 'Acme');
});

// ── Brand lock (an authoritative, non-overridable catalog brand) ──────────────

/** A synced catalog whose tokens asset declares brandLock - the app must resolve
 *  ITS doc and ignore any user install (the SUSE profile's stance). */
const LOCKED_CATALOG_TOKENS = () => ({
  meta: [{
    id: 'suse/tokens/brand', type: 'tokens', version: '1.0.0', tier: 'core', brandLock: true,
    formats: [{ format: 'json', url: '/catalog/assets/suse/tokens/brand.json' }],
  }],
  blobs: { 'suse/tokens/brand:json:1.0.0': docBlob(DOC) },
});

test('isLocked reflects the SHIPPED catalog flag (true for a locked brand, false otherwise)', async () => {
  stubFetch({});
  const locked = createTokensAPI({ assets: createAssetsAPI(memDb(LOCKED_CATALOG_TOKENS())) });
  assert.equal(await locked.isLocked(), true);
  const open = createTokensAPI({ assets: createAssetsAPI(memDb(CATALOG_TOKENS())) });
  assert.equal(await open.isLocked(), false);
});

test('a locked brand IGNORES a pre-existing user tokens asset - the catalog doc is served', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb({
    ...LOCKED_CATALOG_TOKENS(),
    // A leftover from an earlier, unlocked profile - user-first discovery would normally serve it.
    users: [{ id: 'user/tokens/brand', type: 'tokens', format: 'json', blob: docBlob(DOC2), version: '1.0.0' }],
  }));
  const api = createTokensAPI({ assets });
  // Default (user-first) discovery still points at the user asset…
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'user/tokens/brand');
  // …but catalogOnly sees the locked shipped brand, and resolution follows it.
  assert.equal((await assets._findMetaByType('tokens', { catalogOnly: true }))?.id, 'suse/tokens/brand');
  assert.equal(await api.isLocked(), true);
  assert.equal(await api.resolve('{color.brand.jungle}'), '#30ba78'); // catalog DOC, NOT the user DOC2
});

test('installUserTokens refuses on a locked brand (BrandLockedError) and writes nothing', async () => {
  stubFetch({});
  const assets = createAssetsAPI(memDb(LOCKED_CATALOG_TOKENS()));
  const tokens = createTokensAPI({ assets });
  await assert.rejects(installUserTokens({ assets, tokens }, DOC2, { label: 'Nope' }), BrandLockedError);
  // No user asset was written - the shipped brand still stands.
  assert.equal((await assets._findMetaByType('tokens'))?.id, 'suse/tokens/brand');
  assert.equal(await tokens.resolve('{color.brand.jungle}'), '#30ba78');
});

// ── applyBrandVars (brand-vars.ts) - the contract-section 3 injection rules ───────────
// DOM-free like the rest of this file: applyBrandVars only touches
// el.style.setProperty/removeProperty, so a recording stand-in suffices.

/** Style-only HTMLElement stand-in recording custom-property writes. */
function stubEl(seed: Record<string, string> = {}) {
  const props = new Map(Object.entries(seed));
  const el = { style: {
    setProperty: (k: string, v: string) => { props.set(k, v); },
    removeProperty: (k: string) => { props.delete(k); },
  } } as unknown as HTMLElement;
  return { el, props };
}

/** A tokens host resolving `{color.semantic.<slot>}` refs from a slot table. */
const hostFor = (slots: Record<string, unknown>) => ({
  tokens: { resolve: async (ref: string) => slots[ref.slice('{color.semantic.'.length, -1)] },
});

test('applyBrandVars sets the seven slots under the --brand-* namespace, never the bare shell names', async () => {
  const { el, props } = stubEl();
  await applyBrandVars(el, hostFor({
    'primary': 'oklch(60% 0.1 250)', 'on-primary': '#ffffff', 'secondary': '#123456',
    'surface': '#fafafa', 'text': '#111111', 'muted': '#666666', 'edge': '#dddddd',
  }));
  assert.equal(props.get('--brand-primary'), 'oklch(60% 0.1 250)'); // raw oklch passes through (browser-native)
  assert.equal(props.get('--brand-on-primary'), '#ffffff');
  assert.deepEqual([...props.keys()].sort(), [
    '--brand-edge', '--brand-muted', '--brand-on-primary', '--brand-primary',
    '--brand-secondary', '--brand-surface', '--brand-text',
  ]);
  // Bare --primary/--muted/… are the SHELL's shadcn HSL-triple vocabulary
  // (styles/tokens.css) that community tools consume via hsl(var(--primary)) - 
  // injecting full colours under those names would break them (contract section 3).
  assert.equal(props.has('--primary'), false);
});

test('applyBrandVars treats alias residue as a missing slot - removed, never injected verbatim', async () => {
  const { el, props } = stubEl({ '--brand-surface': '#eeeeee' }); // stale value from a prior brand
  await applyBrandVars(el, hostFor({ primary: '#30ba78', surface: '{color.ramp.neutral.9}' }));
  assert.equal(props.get('--brand-primary'), '#30ba78');
  // An unresolvable alias would DEFINE the var, so `var(--brand-surface, #fff)`
  // would substitute garbage instead of the fallback. It must be unset.
  assert.equal(props.has('--brand-surface'), false);
});

test('applyBrandVars normalises structured DTCG colour objects via the engine (CLI parity)', async () => {
  const { el, props } = stubEl();
  await applyBrandVars(el, hostFor({
    primary: { components: [0, 1, 0] }, // modern DTCG object form → hex, matching the CLI
    secondary: { nonsense: true },      // unreadable object → missing slot
  }));
  assert.equal(props.get('--brand-primary'), '#00ff00');
  assert.equal(props.has('--brand-secondary'), false);
});

test('applyBrandVars removes every slot when tokens are absent (missing slot ⇒ var not set, never \'\')', async () => {
  const { el, props } = stubEl({ '--brand-primary': '#30ba78', '--brand-text': '#111111' });
  await applyBrandVars(el, {}); // a host without the tokens capability
  assert.equal(props.size, 0);
});

// ── `_themes` in either address form (plan 291 W4) ───────────────────────────

test('the route _themes scopes the render surface in the hash form and in a tool\'s path form', async () => {
  stubFetch({});
  const THEMED = {
    base: { color: { brand: { jungle: { $type: 'color', $value: '#30ba78' } } } },
    light: { color: { semantic: { text: { $type: 'color', $value: '#111111' } } } },
    dark: { color: { semantic: { text: { $type: 'color', $value: '#eeeeee' } } } },
    $themes: [
      { name: 'light', selectedTokenSets: { base: 'enabled', light: 'enabled' } },
      { name: 'dark', selectedTokenSets: { base: 'enabled', dark: 'enabled' } },
    ],
    $metadata: { tokenSetOrder: ['base', 'light', 'dark'] },
  };
  const api = createTokensAPI({ assets: createAssetsAPI(memDb({ ...CATALOG_TOKENS(), blobs: { 'lolly/tokens/brand:json:1.0.0': docBlob(THEMED) } })) });
  const dark = encodeURIComponent(JSON.stringify({ '': 'dark' }));
  const place = (where: { hash: string; search?: string }): void => { (globalThis as { location?: unknown }).location = { search: '', ...where }; };
  try {
    assert.equal(await api.resolve('{color.semantic.text}'), '#111111', 'no choice: the first theme');
    place({ hash: `#/tool/design?_themes=${dark}` });
    assert.equal(await api.resolve('{color.semantic.text}'), '#eeeeee', 'the hash form, as before');
    // A tool rewrites its address to `/design?…`, which has no hash at all.
    place({ hash: '', search: `?slot=design%3A1&_themes=${dark}` });
    assert.equal(await api.resolve('{color.semantic.text}'), '#eeeeee', 'the path form scopes the same reads');
    place({ hash: '', search: '?slot=design%3A1' });
    assert.equal(await api.resolve('{color.semantic.text}'), '#111111', 'and leaving the theme out restores the default');
    // A hash route's own query wins over a stray search, as routeParams reads the address.
    place({ hash: '#/tool/design', search: `?_themes=${dark}` });
    assert.equal(await api.resolve('{color.semantic.text}'), '#111111');
  } finally { at(''); }
});

// ── The family of leads (plans/319, milestone A5) ────────────────────────────

// Lolly Demo as it shipped with one lead (the shipped pack now has colourways of its own).
const DEMO_DOC = (): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL('../../../../tests/fixtures/colourway/lolly-demo-single-lead.json', import.meta.url), 'utf8'));

/** Lolly Demo with two more colourways: Main (canonical, its own lead), Persimmon and Lagoon. */
function threeLeadDoc(): Record<string, unknown> {
  let doc = DEMO_DOC();
  const values = (light: string, dark: string) => ({
    light: { primary: light, 'on-primary': '#ffffff', secondary: '#222222' },
    dark: { primary: dark, 'on-primary': '#111111', secondary: '#eeeeee' },
  });
  for (const [id, name, light, dark] of [['persimmon', 'Persimmon', '#c2410c', '#fb923c'], ['lagoon', 'Lagoon', '#0e7490', '#22d3ee']] as const) {
    const result = addColourway(doc, { id, name, values: values(light, dark) });
    assert.ok(result.ok, result.ok ? '' : result.reasons.join(' '));
    doc = result.doc;
  }
  return doc;
}

const tokensFor = (doc: unknown) =>
  createTokensAPI({ assets: createAssetsAPI(memDb({ ...CATALOG_TOKENS(), blobs: { 'lolly/tokens/brand:json:1.0.0': docBlob(doc) } })) });

test('family() lists every lead canonical first in the route\'s look, and marks the route\'s colourway', async () => {
  stubFetch({});
  const api = tokensFor(threeLeadDoc());
  const choices = (sel: Record<string, string>) => encodeURIComponent(JSON.stringify(sel));
  try {
    const plain = await api.family!('primary');
    assert.deepEqual(plain.map(m => [m.id, m.canonical, m.active]), [['main', true, true], ['persimmon', false, false], ['lagoon', false, false]]);
    assert.deepEqual(plain.slice(1).map(m => m.value), ['#c2410c', '#0e7490'], 'the light look by default');
    at(`#/tool/chart?_themes=${choices({ '': 'dark', colourway: 'lagoon' })}`);
    const routed = await api.family!('primary');
    assert.deepEqual(routed.map(m => [m.id, m.active]), [['main', false], ['persimmon', false], ['lagoon', true]]);
    assert.deepEqual(routed.slice(1).map(m => m.value), ['#fb923c', '#22d3ee'], 'the route\'s dark look');
    assert.deepEqual((await api.family!('secondary')).slice(1).map(m => m.value), ['#eeeeee', '#eeeeee']);
    assert.deepEqual((await api.axes!()).map(a => [a.group, a.kind, a.canonical]), [['', 'mode', 'light'], ['colourway', 'colourway', 'main']]);
    // A published version answers through the same surface, so it has the reads too.
    assert.equal(typeof api.forVersion('latest').family, 'function');
  } finally { at(''); }
});

test('family() is empty for a design system with one lead, and axes() for one with no theme groups', async () => {
  stubFetch({});
  assert.deepEqual(await tokensFor(DEMO_DOC()).family!('primary'), []);
  assert.deepEqual(await tokensFor(DOC).family!('primary'), []);
  assert.deepEqual(await tokensFor(DOC).axes!(), []);
});

/** A real element: the lead painter reads the style it already carries. */
const realEl = (): HTMLElement => new JSDOM('<div></div>').window.document.querySelector('div') as unknown as HTMLElement;
const leadVars = (el: HTMLElement): string[] =>
  Array.from({ length: el.style.length }, (_, i) => el.style.item(i)).filter(n => n.startsWith('--brand-lead-')).sort();

test('applyBrandVars paints the family as --brand-lead-1..n and --brand-lead-count, canonical first', async () => {
  stubFetch({});
  const el = realEl();
  await applyBrandVars(el, { tokens: tokensFor(threeLeadDoc()) });
  assert.equal(el.style.getPropertyValue('--brand-lead-2'), '#c2410c');
  assert.equal(el.style.getPropertyValue('--brand-lead-3'), '#0e7490');
  assert.equal(el.style.getPropertyValue('--brand-lead-count'), '3');
  assert.equal(el.style.getPropertyValue('--brand-lead-1'), el.style.getPropertyValue('--brand-primary'), 'the canonical lead is the canvas lead here');
});

test('a one-lead design system paints exactly the canvas a host without the family paints', async () => {
  stubFetch({});
  for (const doc of [DEMO_DOC(), DOC]) {
    const tokens = tokensFor(doc);
    const withIt = realEl();
    const without = realEl();
    await applyBrandVars(withIt, { tokens });
    const { family: _family, axes: _axes, ...older } = tokens;
    await applyBrandVars(without, { tokens: older });
    assert.equal(withIt.getAttribute('style'), without.getAttribute('style'));
    assert.deepEqual(leadVars(withIt), []);
  }
});

test('a repaint removes the lead variables the new family no longer has', async () => {
  stubFetch({});
  const el = realEl();
  await applyBrandVars(el, { tokens: tokensFor(threeLeadDoc()) });
  assert.deepEqual(leadVars(el), ['--brand-lead-1', '--brand-lead-2', '--brand-lead-3', '--brand-lead-count']);
  // Two leads now: the third goes, the count follows.
  const two = threeLeadDoc();
  (two.$themes as Array<{ id?: string }>).splice((two.$themes as Array<{ id?: string }>).findIndex(t => t.id === 'lagoon'), 1);
  await applyBrandVars(el, { tokens: tokensFor(two) });
  assert.deepEqual(leadVars(el), ['--brand-lead-1', '--brand-lead-2', '--brand-lead-count']);
  assert.equal(el.style.getPropertyValue('--brand-lead-count'), '2');
  // A design system with one lead: none are left, whatever was painted before.
  await applyBrandVars(el, { tokens: tokensFor(DEMO_DOC()) });
  assert.deepEqual(leadVars(el), []);
  // A family read that fails leaves no lead behind either.
  await applyBrandVars(el, { tokens: tokensFor(threeLeadDoc()) });
  await applyBrandVars(el, { tokens: { ...tokensFor(DEMO_DOC()), family: async () => { throw new Error('offline'); } } });
  assert.deepEqual(leadVars(el), []);
});
