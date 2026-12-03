// SPDX-License-Identifier: MPL-2.0
/**
 * Tests for the IndexedDB tool-index cache (catalog/tool-index-cache.ts):
 *   - full index stored in IndexedDB, never in localStorage
 *   - slim projection stored in localStorage under sbt-catalog:tool-index-slim
 *   - legacy sbt-tool-index localStorage entry migrated and deleted
 *   - graceful fallback when IndexedDB is unavailable (jsdom / private mode)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const {
  IDB_TOOL_INDEX_KEY,
  LEGACY_TOOL_INDEX_LS_KEY,
  SLIM_TOOL_INDEX_LS_KEY,
  _setToolIndexCacheForTests,
  clearToolIndexCache,
  primeToolIndexSync,
  projectSlimToolIndex,
  readFullToolIndexJson,
  writeFullToolIndexJson,
} = await import('./tool-index-cache.ts');

function makeFakeDb() {
  const store = new Map<string, unknown>();
  return {
    store,
    db: {
      async get(_s: 'profile', key: string) { return store.get(key); },
      async put(_s: 'profile', value: unknown, key: string) { store.set(key, value); },
      async delete(_s: 'profile', key: string) { store.delete(key); },
    },
  };
}

function sampleFullIndex(version = '1.0.0') {
  return {
    version,
    generatedAt: '2026-12-03T00:00:00Z',
    tools: [
      {
        id: 'poster',
        name: 'Poster',
        description: 'Make a poster',
        category: 'designer',
        tags: ['print'],
        status: 'official',
        icon: '<svg></svg>',
        formats: ['png', 'pdf'],
        templates: [{ id: 't1', name: 'Event' }],
        examples: [{ label: 'Default', values: { title: 'Hi' } }],
        i18n: { es: { name: 'Cartel', description: 'Crea un cartel' } },
      },
    ],
  };
}

test('writeFullToolIndexJson stores full JSON in IDB and only slim projection in localStorage', async () => {
  localStorage.clear();
  const fake = makeFakeDb();
  _setToolIndexCacheForTests(async () => fake.db);

  const full = sampleFullIndex();
  const json = JSON.stringify(full);
  const changedFirst = await writeFullToolIndexJson(json, full);
  assert.equal(changedFirst, true);

  // Full index is in IDB, NOT in localStorage.
  assert.equal(fake.store.get(IDB_TOOL_INDEX_KEY), json);
  assert.equal(localStorage.getItem(LEGACY_TOOL_INDEX_LS_KEY), null);

  // Slim projection is in localStorage without heavy fields.
  const slimRaw = localStorage.getItem(SLIM_TOOL_INDEX_LS_KEY);
  assert.ok(slimRaw, 'expected slim index in localStorage');
  const slim = JSON.parse(slimRaw);
  assert.equal(slim.tools.length, 1);
  assert.equal(slim.tools[0].id, 'poster');
  assert.equal(slim.tools[0].name, 'Poster');
  assert.equal(slim.tools[0].i18n, undefined);
  assert.equal(slim.tools[0].templates, undefined);
  assert.equal(slim.tools[0].examples, undefined);
  assert.equal(slim.tools[0].formats, undefined);

  // Second identical write reports unchanged.
  const changedSecond = await writeFullToolIndexJson(json, full);
  assert.equal(changedSecond, false);

  // Sync prime returns slim (not full) on repeat visits.
  const primed = primeToolIndexSync();
  assert.equal(primed.full, null);
  assert.equal(primed.slim?.tools[0]?.id, 'poster');

  // Async read returns full JSON from IDB.
  assert.equal(await readFullToolIndexJson(), json);
  await clearToolIndexCache();
  assert.equal(fake.store.has(IDB_TOOL_INDEX_KEY), false);
  assert.equal(localStorage.getItem(SLIM_TOOL_INDEX_LS_KEY), null);
});

test('writeFullToolIndexJson respects writeSlim: false for signed builds', async () => {
  localStorage.clear();
  const fake = makeFakeDb();
  _setToolIndexCacheForTests(async () => fake.db);

  const full = sampleFullIndex();
  await writeFullToolIndexJson(JSON.stringify(full), full, { writeSlim: false });
  assert.equal(localStorage.getItem(SLIM_TOOL_INDEX_LS_KEY), null);
  assert.equal(localStorage.getItem(LEGACY_TOOL_INDEX_LS_KEY), null);
  assert.ok(fake.store.has(IDB_TOOL_INDEX_KEY));
});

test('migrates and deletes legacy sbt-tool-index localStorage entry on primeToolIndexSync', async () => {
  localStorage.clear();
  const fake = makeFakeDb();
  _setToolIndexCacheForTests(async () => fake.db);

  const full = sampleFullIndex();
  const json = JSON.stringify(full);
  localStorage.setItem(LEGACY_TOOL_INDEX_LS_KEY, json);

  const primed = primeToolIndexSync();
  assert.equal(primed.full?.tools[0]?.id, 'poster');
  assert.equal(localStorage.getItem(LEGACY_TOOL_INDEX_LS_KEY), null, 'legacy key must be deleted immediately');
  assert.ok(localStorage.getItem(SLIM_TOOL_INDEX_LS_KEY), 'slim projection written during migration');

  // Allow async IDB migration write to settle.
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(fake.store.get(IDB_TOOL_INDEX_KEY), json);
});

test('falls back gracefully to in-memory cache when IndexedDB is unavailable', async () => {
  localStorage.clear();
  _setToolIndexCacheForTests(async () => { throw new Error('IDB blocked in private mode'); });

  const full = sampleFullIndex('2.0.0');
  const json = JSON.stringify(full);
  const changed = await writeFullToolIndexJson(json, full);
  assert.equal(changed, true);
  assert.equal(localStorage.getItem(LEGACY_TOOL_INDEX_LS_KEY), null);
  assert.equal(await readFullToolIndexJson(), json);

  // Also works when dbProvider is null and global indexedDB is undefined (jsdom).
  _setToolIndexCacheForTests(null);
  assert.equal(await readFullToolIndexJson(), null);
  await writeFullToolIndexJson(json, full);
  assert.equal(await readFullToolIndexJson(), json);
});

test('projectSlimToolIndex preserves top-level metadata and only slim fields', () => {
  const full = sampleFullIndex('3.0.0');
  const slim = projectSlimToolIndex(full);
  assert.equal(slim.version, '3.0.0');
  assert.equal(slim.generatedAt, full.generatedAt);
  assert.deepEqual(Object.keys(slim.tools[0]!).sort(), ['category', 'description', 'icon', 'id', 'name', 'status', 'tags']);
});
