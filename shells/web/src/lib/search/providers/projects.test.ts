// SPDX-License-Identifier: MPL-2.0
/**
 * The Projects spotlight provider (plans/99 section 2b) over a fake state.list +
 * folder store: folder hits (name → #/p/<id>), session hits (shared haystack,
 * tool-name + folder-path subtitle, the projects tile's open href), the
 * 'batch' keyword, ranking + limit, and the short-lived load cache (one
 * profile/state read per burst).
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/search/providers/projects.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// jsdom globals BEFORE the dynamic import (the co-located suite convention).
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.sessionStorage = dom.window.sessionStorage;

// Tool display names come off the synced index.
(window as unknown as { __toolIndex?: unknown }).__toolIndex = {
  tools: [{ id: 'qr-code', name: 'QR Code' }],
};

const { createProjectsProvider } = await import('./projects.ts');
const { tokenize } = await import('../match.ts');
const { registerSessionSource, _clearSessionSourceForTests } = await import('../../session-source.ts');

const folders = [
  { id: 'f1', name: 'Événement', parentId: null, items: [{ type: 'session' as const, ref: 's1' }], createdAt: '2026-01-01', updatedAt: '2026-01-02' },
  { id: 'f2', name: 'Posters', parentId: 'f1', items: [], createdAt: '2026-01-01', updatedAt: '2026-01-02' },
];
let profileReads = 0;
let stateReads = 0;
const host = {
  profile: {
    get: async () => { profileReads++; return { folders }; },
    set: async () => ({}),
  },
  assets: { _listUserAssets: async () => [] },
  state: {
    list: async () => {
      stateReads++;
      return [
        { slot: 's1', toolId: 'qr-code', label: 'Badge run' },
        { slot: 's2', toolId: 'qr-code', label: null, filename: 'poster-a1' },
        { slot: '__batch__:Q3 assets', toolId: '', label: '' },
      ];
    },
  },
};

const provider = createProjectsProvider(host);

test('shared folders and documents are discoverable by name and project context', async () => {
  const off = registerSessionSource({ label: 'Workspace', listProjects: async () => [{ id: 'event', name: 'Team launch event' }],
    listSessions: async id => { assert.equal(id, 'event'); return [{ id: 'agenda', toolId: 'qr-code', label: 'Speaker badges' }]; }, fetchSession: async () => { throw new Error('search must not load artwork'); } });
  try {
    const folders = await provider.search(tokenize('launch event'), 8);
    assert.ok(folders.some(hit => hit.href === '#/p?team=event'));
    assert.ok(folders.some(hit => hit.href === '#/team/agenda'));
    const hits = await provider.search(tokenize('speaker badges'), 8);
    assert.equal(hits[0]?.title, 'Speaker badges');
    assert.match(hits[0]?.subtitle || '', /Shared project · Team launch event · QR Code/);
  } finally { off(); }
});

test('shared search in a subfolder includes its descendants and keeps siblings outside', async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('https://lolly.tools/#/p?team=event&folder=proofs') });
  const off = registerSessionSource({
    label: 'Workspace',
    listProjects: async () => [{ id: 'event', name: 'Campaign' }],
    listSessions: async () => ['nested', 'loose'].map(id => ({ id, toolId: 'qr-code', label: 'Registration QR' })),
    fetchSession: async () => null,
    files: {
      listFolders: async () => [
        { id: 'proofs', parentId: null, name: 'Proofs', items: [] },
        { id: 'print', parentId: 'proofs', name: 'Print', items: [{ kind: 'session', ref: 'nested' }] },
      ],
      listFiles: async () => [], copyFile: async () => '', localSession: async () => null,
    },
  });
  try {
    const hits = await provider.search(tokenize('Registration QR'), 8);
    assert.equal(hits[0]?.href, '#/team/nested');
    assert.deepEqual(hits[0]?.folderIds, ['team:event', 'team:event:print', 'team:event:proofs']);
    assert.equal(hits[0]?.folderBadge, 'Print');
    assert.deepEqual(hits[1]?.folderIds, ['team:event']);
  } finally {
    off();
    if (before) Object.defineProperty(globalThis, 'location', before);
    else Reflect.deleteProperty(globalThis, 'location');
  }
});

test('a source replaced during a shared search cannot disclose the former account’s results', async () => {
  let resolve!: (value: Array<{ id: string; name: string }>) => void;
  registerSessionSource({ label: 'Former account', listProjects: () => new Promise(r => { resolve = r; }), listSessions: async () => [], fetchSession: async () => null });
  const pending = provider.search(tokenize('confidential'), 8);
  while (!resolve) await new Promise(r => setTimeout(r, 0));
  _clearSessionSourceForTests(); resolve([{ id: 'secret', name: 'Confidential project' }]);
  assert.deepEqual(await pending, []);
});

test('folder hits: folded name match, #/p/<id> href, Project subtitle', async () => {
  const hits = await provider.search(tokenize('evenement'), 8);
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.href, '#/p/f1');
  assert.equal(hits[0]!.title, 'Événement');
  assert.equal(hits[0]!.subtitle, 'Project');
  assert.ok(hits[0]!.icon.includes('<svg'));
});

test('session hits: shared open href, tool-name + folder-path subtitle', async () => {
  const hits = await provider.search(tokenize('badge'), 8);
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.href, '#/tool/qr-code?slot=s1');
  assert.equal(hits[0]!.title, 'Badge run');
  assert.equal(hits[0]!.subtitle, 'QR Code · Événement');
});

test('a loose session (no folder) subtitles with the tool name alone; filename titles a label-less row', async () => {
  const hits = await provider.search(tokenize('poster-a1'), 8);
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.title, 'poster-a1');
  assert.equal(hits[0]!.subtitle, 'QR Code');
});

test("the 'batch' keyword surfaces batch sessions, opening in /pro", async () => {
  const hits = await provider.search(tokenize('batch'), 8);
  assert.equal(hits.length, 1);
  assert.ok(hits[0]!.href.startsWith('#/batch?session=__batch__%3A'));
  assert.equal(hits[0]!.title, 'Saved session'); // no label/filename, no tool id
});

test('token-AND spans fields; ranking is best-first; limit slices', async () => {
  // 'qr badge' - both tokens must hit (tool name + label) on s1 only.
  const both = await provider.search(tokenize('qr badge'), 8);
  assert.deepEqual(both.map((h) => h.href), ['#/tool/qr-code?slot=s1']);
  // A broad single-letter query matches several; the cap holds.
  const capped = await provider.search(tokenize('e'), 1);
  assert.equal(capped.length, 1);
});

test('the load cache holds for a burst: one profile + state read across calls', async () => {
  const p = profileReads;
  const s = stateReads;
  await provider.search(tokenize('badge'), 8);
  await provider.search(tokenize('poster'), 8);
  assert.equal(profileReads, p); // still cached from the earlier tests' first load
  assert.equal(stateReads, s);
});

test('a failing host yields empty, never a throw', async () => {
  const broken = createProjectsProvider({
    profile: { get: async () => { throw new Error('down'); }, set: async () => ({}) },
    assets: { _listUserAssets: async () => [] },
    state: { list: async () => { throw new Error('down'); } },
  });
  assert.deepEqual(await broken.search(tokenize('badge'), 8), []);
});

test('folder mosaic helpers ignore unrendered blank sessions, fall back to subfolder artwork, and show glyph when unillustrated', async () => {
  const { collectFolderMosaicPreviews, resolveVisualMemberPreview } = await import('../../../views/projects-folder-previews.ts');
  const { folderTile } = await import('../../../folder-tiles.ts');
  const entries = new Map([
    ['unrendered', { slot: 'unrendered', toolId: 'qr-code', thumb: null }],
    ['rendered', { slot: 'rendered', toolId: 'qr-code', thumb: 'data:image/png;base64,AAA' }],
  ]);
  const images = new Map<string, never>();
  const previewOf = (ref: string) => resolveVisualMemberPreview(ref, entries, images);
  assert.equal(previewOf('unrendered'), null, 'unrendered session must not emit a blank mosaic cell');
  assert.ok(previewOf('rendered'), 'rendered session emits a picture preview');

  const tree = [
    { id: 'root-camp', name: 'Campaigns', parentId: null, items: [{ type: 'session' as const, ref: 'unrendered' }], createdAt: '2026-01-01', updatedAt: '2026-01-02' },
    { id: 'child-winter', name: 'Winter', parentId: 'root-camp', items: [{ type: 'session' as const, ref: 'rendered' }], createdAt: '2026-01-01', updatedAt: '2026-01-02' },
    { id: 'empty-camp', name: 'Drafts', parentId: null, items: [{ type: 'session' as const, ref: 'unrendered' }], createdAt: '2026-01-01', updatedAt: '2026-01-02' },
  ];
  const campPreviews = collectFolderMosaicPreviews(tree[0]!, tree, previewOf);
  assert.equal(campPreviews.length, 1, 'falls back to descendant subfolder artwork');
  const campHtml = folderTile(tree[0]!, { memberPreviews: campPreviews });
  assert.match(campHtml, /folder-mosaic/);
  assert.doesNotMatch(campHtml, /folder-cell--empty/);

  // Even if a caller passes an unrendered MemberPreview directly to folderTile, 0 pictures renders .folder-cover-glyph instead of blank slabs
  const draftHtml = folderTile(tree[2]!, { memberPreviews: [{ slot: 'unrendered', thumb: null }] });
  assert.match(draftHtml, /folder-cover-glyph/);
  assert.doesNotMatch(draftHtml, /folder-mosaic/);
});
