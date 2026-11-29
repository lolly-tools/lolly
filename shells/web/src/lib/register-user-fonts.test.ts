// SPDX-License-Identifier: MPL-2.0
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
import type { RegisterFontsHost } from './register-user-fonts.ts';

const catalog = { rows: [] as unknown[], reads: 0 };
const dbKey = '__fontRegistrationTestDb';
Object.defineProperty(globalThis, dbKey, { configurable: true, value: {
  async getAll(store: string) { assert.equal(store, 'asset-meta'); catalog.reads++; return catalog.rows; },
  async get() { return undefined; },
} });
const hooks = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/bridge/db.ts')) return { format: 'module', shortCircuit: true,
      source: `export async function openDB() { return globalThis.${dbKey}; }` };
    return next(url, context);
  },
});
const { registerUserFonts, refreshFontsAfterCatalog, REGISTERED, setBrandFontFamilyCache } = await import('./register-user-fonts.ts');
const { registerPackFonts, packFontFamilies } = await import('./register-pack-fonts.ts');
test.after(() => { hooks.deregister(); Reflect.deleteProperty(globalThis, dbKey); });
const bytes = readFileSync(new URL('../../public/fonts/Outfit[wght].ttf', import.meta.url));
const row = (family: string) => ({ id: `demo/font/${family.toLowerCase()}`, type: 'font',
  meta: { family, weight: '100 900', style: 'normal' },
  formats: [{ format: 'ttf', url: '/catalog/fonts/face.ttf', checksum: 'sha256-test' }],
});
function setup(t: TestContext, locked: boolean) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://example.invalid/' });
  const fonts = new Set<{ family: string }>();
  const values: Record<string, unknown> = {
    window: dom.window, document: Object.assign(dom.window.document, { fonts }), location: dom.window.location, Event: dom.window.Event,
    FontFace: class { family: string; constructor(family: string) { this.family = family; } async load() { return this; } },
  };
  const previous = Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, value });
  catalog.rows = []; catalog.reads = 0;
  let userReads = 0;
  const host: RegisterFontsHost = {
    tokens: { isLocked: async () => locked },
    assets: { async _exportUserAssets() {
      userReads++;
      return ['Outfit', 'Northwind'].map(family => ({ id: `user/fonts/${family.toLowerCase()}/0`, type: 'font',
        blob: new Blob([bytes]), meta: { family, weight: '100 900', style: 'normal' } }));
    } },
  };
  t.after(() => {
    REGISTERED.clear(); registerPackFonts([]); setBrandFontFamilyCache([]); dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key);
    }
  });
  return { host, fonts, userReads: () => userReads };
}

test('a lock suppresses only personal families also held by the pack and unloads an earlier registration', async t => {
  const env = setup(t, true);
  await registerUserFonts(env.host);
  assert.deepEqual([...env.fonts].map(face => face.family).sort(), ['Northwind', 'Outfit']);
  catalog.rows = [row('Outfit')];
  await registerUserFonts(env.host);
  assert.deepEqual([...env.fonts].map(face => face.family), ['Northwind']);
  assert.deepEqual([...REGISTERED.keys()], ['user/fonts/northwind/0']);
  assert.deepEqual(packFontFamilies(), ['Outfit']);
});

for (const locked of [false, true]) for (const overlaps of [false, true]) {
  test(`catalog refresh rereads rows; locked=${locked}, overlapping family=${overlaps}`, async t => {
    const env = setup(t, locked);
    await registerUserFonts(env.host);
    const before = catalog.reads;
    catalog.rows = [row(overlaps ? 'Outfit' : 'Harbour')];
    await refreshFontsAfterCatalog(env.host);
    assert.ok(catalog.reads > before);
    assert.deepEqual(packFontFamilies(), [overlaps ? 'Outfit' : 'Harbour']);
    assert.equal(env.userReads(), locked && overlaps ? 2 : 1);
    assert.equal(REGISTERED.has('user/fonts/outfit/0'), !(locked && overlaps));
    assert.equal(REGISTERED.has('user/fonts/northwind/0'), true);
    const reads = env.userReads();
    await refreshFontsAfterCatalog(env.host);
    assert.equal(env.userReads(), reads, 'an unchanged table does not register user fonts again');
  });
}
