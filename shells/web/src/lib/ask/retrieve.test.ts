// SPDX-License-Identifier: MPL-2.0
/**
 * Ask retrieval (plans/103 M0). Pins the docs weight ladder (heading > title >
 * body, best first, capped) and that provider federation asks every registered
 * provider EXCEPT `ask` (which would recurse into this surface), dropping empty
 * groups.
 *
 * Run directly:  node --test shells/web/src/lib/ask/retrieve.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

// fetch stub feeding the shared docs-index loader.
let indexBody: unknown = [];
globalThis.fetch = (async () => ({ ok: true, json: async () => indexBody })) as unknown as typeof fetch;

const { rankAskLexical, retrieveDocsSections, retrieveProviderHits } = await import('./retrieve.ts');
const { _resetDocsIndexCache } = await import('../search/docs-index.ts');
const { registerProvider, resetProviders } = await import('../search/registry.ts');
const { tokenize } = await import('../search/match.ts');

const RECORDS = [
  { p: 'a', t: 'Alpha', h: 'Colour maths', a: 'colour-maths', x: 'plain prose' },   // heading hit
  { p: 'b', t: 'Colour Lab', h: 'Panels', a: 'panels', x: 'plain prose' },          // title hit
  { p: 'c', t: 'Gamma', h: 'Extras', a: 'extras', x: 'notes about colour here' },   // body hit
];

test('docs sections rank heading > title > body, best first, capped', async () => {
  indexBody = RECORDS;
  _resetDocsIndexCache();
  const hits = await retrieveDocsSections(tokenize('colour'), 5);
  assert.deepEqual(hits.map((h) => h.rec.h), ['Colour maths', 'Panels', 'Extras']);
  assert.ok(hits[0]!.score > hits[1]!.score && hits[1]!.score > hits[2]!.score);
  const capped = await retrieveDocsSections(tokenize('colour'), 2);
  assert.equal(capped.length, 2);
});

test('a whole word leads a longer word, a page is found by its keywords and a section leads its page', async () => {
  const first = async (question: string, records: unknown[]) => {
    indexBody = records;
    _resetDocsIndexCache();
    const [hit] = await retrieveDocsSections(tokenize(question), 1);
    return hit && `${hit.rec.p}#${hit.rec.a}`;
  };
  assert.equal(await first('how do I connect a library', [
    { p: 'story', t: 'How a team connected a library', h: '', a: '', x: '' },
    { p: 'setup', t: 'Library setup', h: 'Onboarding', a: 'onboarding', x: 'Connect a library with a key.' },
  ]), 'setup#onboarding');
  assert.equal(await first('make a flyer', [
    { p: 'other', t: 'Other', h: 'Something', a: 'something', x: 'make' },
    { p: 'design', t: 'Lolly Design', h: '', a: '', x: 'Make a layout.', k: 'poster, flyer' },
  ]), 'design#');
  assert.equal(await first('batch', [
    { p: 'batch', t: 'Batch', h: '', a: '', x: '' },
    { p: 'batch', t: 'Batch', h: 'Start', a: 'start', x: '' },
  ]), 'batch#start');
});

test('a match starts a word, and a maker guide leads a technical one on the same words', async () => {
  const { prepareRecords } = await import('../search/docs-index.ts');
  const entries = prepareRecords([
    { p: 'create/partners', t: 'Partners', h: '', a: '', x: 'A reseller page.' },
    { p: 'operate/export', t: 'Export', h: 'Export', a: 'export', x: 'Export a file.' },
    { p: 'create/exporting', t: 'Files', h: 'Export', a: 'export', x: 'Save a file.' },
  ]);
  assert.deepEqual(rankAskLexical(entries, tokenize('can i sell this'), 'en'), []);
  assert.deepEqual(rankAskLexical(entries, tokenize('export'), 'en').map((h) => h.rec.p), ['create/exporting', 'operate/export']);
  assert.equal(rankAskLexical(prepareRecords([{ p: 'a', t: 'ポスターの作成', h: '', a: '', x: '' }]), ['作成'], 'ja').length, 1);
});

test('question punctuation preserves technical terms', async () => {
  indexBody = [{ p: 'a', t: 'Commands', h: 'tool.json', a: 'tool-json', x: '' }];
  _resetDocsIndexCache();
  for (const question of ['¿tool.json?', '“tool.json？”', '(tool.json)']) {
    const hits = await retrieveDocsSections(tokenize(question), 1);
    assert.equal(hits[0]?.rec.a, 'tool-json', question);
  }
});

test('empty tokens retrieve nothing', async () => {
  indexBody = RECORDS;
  _resetDocsIndexCache();
  assert.deepEqual(await retrieveDocsSections([], 5), []);
});

test('natural-language questions strip stopwords and match content terms (OR, not AND)', async () => {
  // The spotlight docs provider (AND) finds nothing for a full question - no
  // section contains "how" AND "do" AND "i". Ask retrieval must still answer.
  indexBody = [
    { p: 'x', t: 'Exporting', h: 'Transparency', a: 'transparency', x: 'export a transparent png with alpha' },
    { p: 'y', t: 'Other', h: 'Colours', a: 'colours', x: 'nothing relevant here' },
  ];
  _resetDocsIndexCache();
  const hits = await retrieveDocsSections(tokenize('how do I export a transparent png'), 5);
  assert.ok(hits.length >= 1, 'a full question must still find its section');
  assert.equal(hits[0]!.rec.h, 'Transparency');
});

test('each language drops its own question words, and leads with its own pages', async () => {
  const { prepareRecords } = await import('../search/docs-index.ts');
  const entries = prepareRecords([
    { p: 'd', t: 'Ich und einen', h: 'Wie einen', a: 'wie', x: 'wie ich einen' },
    { p: 'e', t: 'QR code', h: 'QR code', a: 'qr-en', x: 'Make a QR code.', e: 1 },
    { p: 'f', t: 'Loslegen', h: 'Code', a: 'qr-de', x: 'Der QR-Code entsteht im Browser.' },
  ]);
  const ids = (lang: 'de' | 'fr') => rankAskLexical(entries, tokenize('Wie erstelle ich einen QR Code?'), lang).map((h) => h.rec.p);
  assert.deepEqual(ids('de'), ['f', 'e']);
  assert.ok(ids('fr').includes('d'), 'another language keeps the words that are not its own');
});

test('coverage wins: matching more content terms outranks a single strong-field hit', async () => {
  indexBody = [
    { p: 'a', t: 'A', h: 'export', a: 'export', x: 'plain' },                 // 1 term, in a heading (strong field)
    { p: 'b', t: 'B', h: 'Guide', a: 'guide', x: 'export transparent png' },  // 3 terms, in the body (weak field)
  ];
  _resetDocsIndexCache();
  const hits = await retrieveDocsSections(tokenize('export transparent png'), 5);
  assert.equal(hits[0]!.rec.p, 'b', 'covering all three terms beats a lone heading hit');
});

test('provider hits exclude the ask group and drop empty groups', async () => {
  resetProviders();
  registerProvider({ id: 'tools', async search() { return [{ icon: '', title: 'QR', href: '#/tool/qr-code', score: 3 }]; } });
  registerProvider({ id: 'places', async search() { return []; } }); // empty → dropped
  registerProvider({ id: 'ask', async search() { return [{ icon: '', title: 'Ask', href: '#/ask?q=x', score: 1 }]; } });

  const groups = await retrieveProviderHits(tokenize('qr'));
  assert.deepEqual(groups.map((g) => g.group), ['tools']);
  assert.ok(!groups.some((g) => g.group === 'ask'), 'the ask group must never appear in its own answer');
});

test('a throwing provider contributes nothing, never rejects the whole retrieval', async () => {
  resetProviders();
  registerProvider({ id: 'tools', async search() { throw new Error('boom'); } });
  registerProvider({ id: 'settings', async search() { return [{ icon: '', title: 'Theme', href: '#/profile?focus=appearance-section', score: 2 }]; } });
  const groups = await retrieveProviderHits(tokenize('theme'));
  assert.deepEqual(groups.map((g) => g.group), ['settings']);
});

// ── M1 hybrid (plans/103 section 5) ──────────────────────────────────────────

test('a raw query without an on-device model degrades to the exact lexical ranking', async () => {
  // This harness has no Worker, so embedAvailable() is false and the semantic
  // side must be a byte-identical no-op - Tier 0 unchanged.
  indexBody = RECORDS;
  _resetDocsIndexCache();
  const lexical = await retrieveDocsSections(tokenize('colour'), 5);
  _resetDocsIndexCache();
  const hybrid = await retrieveDocsSections(tokenize('colour'), 5, 'how do I use colour?');
  assert.deepEqual(hybrid, lexical);
});

test('blendHybrid: union of both sides, 0.5/0.5 blend, absence scores 0', async () => {
  const { blendHybrid } = await import('./retrieve.ts');
  const rec = (p: string) => ({ p, t: p, h: '', a: p, x: '' });
  const entries = [0, 1, 2, 3].map((i) => ({ rec: rec(`p${i}`) }));
  // Lexical found records 0 (score 10) and 1 (score 5); cosine found 1 and 2.
  const scored = [
    { rec: entries[0]!.rec, score: 10, matched: 1, i: 0 },
    { rec: entries[1]!.rec, score: 5, matched: 1, i: 1 },
  ];
  const sem = new Map([[1, 0.9], [2, 0.8]]);
  const out = blendHybrid(scored, sem, entries, 5);
  // rec1: 0.5*(5/10) + 0.5*(1.9/2) = 0.725 - both sides agree, it wins.
  // rec2: 0.5*0 + 0.5*(1.8/2) = 0.45 (semantic only).
  // rec0: 0.5*1 + 0.5*0 = 0.5 (lexical only - absent cosine is 0, not -1).
  assert.deepEqual(out.map((h) => h.rec.p), ['p1', 'p0', 'p2']);
  assert.ok(Math.abs(out[0]!.score - 0.725) < 1e-9);
  assert.ok(Math.abs(out[1]!.score - 0.5) < 1e-9);
  assert.ok(Math.abs(out[2]!.score - 0.45) < 1e-9);
  // The limit still caps the union.
  assert.equal(blendHybrid(scored, sem, entries, 2).length, 2);
});

test('hybrid keeps full term coverage ahead of a high-weight partial match at equal cosine', async () => {
  const { blendHybrid } = await import('./retrieve.ts');
  const entries = RECORDS.slice(0, 2).map(rec => ({ rec }));
  const scored = [
    { rec: entries[0]!.rec, score: 16, matched: 4, i: 0 },
    { rec: entries[1]!.rec, score: 48, matched: 3, i: 1 },
  ];
  const hits = blendHybrid(scored, new Map([[0, 0.5], [1, 0.5]]), entries, 2);
  assert.deepEqual(hits.map(hit => hit.rec.p), ['a', 'b']);
  assert.ok(hits.every(hit => hit.score <= 1));
});

test('blendHybrid: lexical coverage breaks blended-score ties', async () => {
  const { blendHybrid } = await import('./retrieve.ts');
  const rec = (p: string) => ({ p, t: p, h: '', a: p, x: '' });
  const entries = [0, 1].map((i) => ({ rec: rec(`p${i}`) }));
  const scored = [
    { rec: entries[0]!.rec, score: 10, matched: 1, i: 0 },
    { rec: entries[1]!.rec, score: 10, matched: 2, i: 1 },
  ];
  const out = blendHybrid(scored, new Map(), entries, 5);
  assert.deepEqual(out.map((h) => h.rec.p), ['p1', 'p0'],
    'equal blended scores fall back to how much of the question each hit covered');
});

test('a full Ask request reaches the asset provider and retains a bare title match', async () => {
  resetProviders();
  const { answerQuestion } = await import('./answer.ts');
  indexBody = [];
  _resetDocsIndexCache();
  const row = { title: 'Green logo', icon: '', score: 2, href: '#/a?asset=green' };
  registerProvider({
    id: 'catalog',
    async search() { throw new Error('Spotlight only'); },
    async searchForAsk(words) { return words.join(' ') === 'green logo' ? [row] : []; },
  });
  for (const query of ['Can you show me the green logo?', 'green logo']) {
    const answer = await answerQuestion(query);
    assert.equal(answer.intent, 'find');
    assert.deepEqual(answer.toolHits, [{ group: 'catalog', hits: [row] }]);
  }
  assert.deepEqual((await answerQuestion('show me the green logo on purple')).toolHits, []);
  resetProviders();
});
