// SPDX-License-Identifier: MPL-2.0
/**
 * What a docs search finds.
 *
 * People type the job they have ("business card", "compress pdf") and US spellings, and the
 * guides use other words. The manifest's `keywords` close that gap, the questions on the
 * Questions & answers page have records of their own, and the ranking puts the page ahead of
 * its sections. The first two tests read the source alone; the rest read the built index and
 * rank it with the same module both searches use.
 *
 * Run directly: node --test tests/docs-search-finds.test.ts
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { indexSections, SEARCH_SNIPPET_MAX_BYTES } from '../docs/search-records.ts';
import { docsRecordAddress, prepareRecords, rankDocs, tokenize, type DocsRecord } from '../shells/web/src/lib/search/docs-rank.ts';

const INFO = resolve(fileURLToPath(new URL('..', import.meta.url)), 'shells/web/public/info');

test('a page record matches its keywords and never shows them; each question is a record', () => {
  const html = `<ol class="docs-crumbs"><li>Start</li></ol><h1>Questions</h1><p>The things people ask most.</p>
    <details class="doc-details faq-item" id="faq-why-is-it-free">
      <summary><span class="doc-details-title">Why is it free? What's the catch?</span></summary>
      <div class="doc-details-body"><p>We built Lolly for ourselves.</p></div>
    </details><h2 id="more">More</h2><p>Read on.</p>
    <details class="doc-details" id="old-files"><summary><span class="doc-details-title">Old files</span></summary><div class="doc-details-body"><p>Open one.</p></div></details>`;
  const records = indexSections(html, 'start/faq', 'Questions', { icon: 'help', keywords: 'price, cost' });
  assert.deepEqual(records, [
    { p: 'start/faq', t: 'Questions', h: '', a: '', x: 'The things people ask most.', i: 'help', k: 'price, cost' },
    { p: 'start/faq', t: 'Questions', h: "Why is it free? What's the catch?", a: 'faq-why-is-it-free', x: 'We built Lolly for ourselves.', i: 'help' },
    { p: 'start/faq', t: 'Questions', h: 'More', a: 'more', x: 'Read on.', i: 'help' },
    { p: 'start/faq', t: 'Questions', h: 'Old files', a: 'old-files', x: 'Open one.', i: 'help' },
  ]);
  assert.equal(indexSections(html, 'formats/svg', 'SVG', { pageOnly: true }).length, 1, 'a generated page has one record');
  const inGerman = indexSections(html, 'start/faq', 'Fragen', { english: true });
  assert.ok(inGerman.every(r => r.e === 1), 'English text in another language is marked');
  const found = (query: string): string[] => rankDocs(prepareRecords(records), tokenize(query)).map(r => r.rec.a);
  assert.deepEqual(found('price'), ['']);
  assert.equal(found('catch')[0], 'faq-why-is-it-free');
  assert.ok(records.every(r => !r.x.includes('cost')), 'keywords are not in the text a result shows');
});

test('a result links to the address its page is served from', () => {
  const at = (p: string, a = ''): string => docsRecordAddress({ p, a });
  assert.equal(at('create/using', 'saving'), 'create/using.html#saving');
  assert.equal(at('index'), 'index.html');
  assert.equal(at('formats/svg'), 'formats/svg/');
  assert.equal(at('convert/heic-to-jpg'), 'convert/heic-to-jpg/');
  assert.equal(at('music/jazz'), 'music/jazz/');
  assert.equal(at('formats/index'), 'formats/');
});

/** A search somebody makes, and the pages that answer the search. One must be in the first three. */
const SEARCHES: ReadonlyArray<readonly [query: string, answers: readonly string[]]> = [
  ['business card', ['create/business-cards']],
  ['compress pdf', ['create/pdf-tools']],
  ['merge pdf', ['create/pdf-tools']],
  ['sign pdf', ['create/pdf-tools']],
  ['favicon', ['create/exporting']],
  ['barcode', ['create/utilities', 'create/qr-codes']],
  ['qr code generator', ['create/qr-codes']],
  ['changelog', ['start/whats-new']],
  ['inspiration', ['start/examples']],
  ['canva alternative', ['create/compare-canva']],
  ['open source canva', ['create/compare-canva']],
  ['canva bulk create', ['create/compare-canva']],
  ['figma buzz', ['create/compare-figma']],
  ['penpot print pdf', ['create/compare-penpot']],
  ['penpot cmyk', ['create/compare-penpot']],
  ['brand colors', ['create/brand-studio', 'create/colourways', 'build/design-tokens']],
  ['gdpr', ['trust/privacy']],
  ['azure', ['operate/deployment', 'operate/build-kubernetes']],
  ['remove metadata', ['create/photo-metadata']],
  ['image from url', ['build/render-from-url']],
  ['docker', ['operate/deployment', 'operate/build-kubernetes', 'operate/run-your-own-server']],
  ['poster', ['create/creators', 'create/design', 'create/templates']],
  ['certificate', ['create/batch', 'create/marketing']],
  ['name badge', ['create/batch', 'create/marketing', 'create/profile']],
  ['slides', ['create/design', 'create/rebrand', 'create/presenting']],
  ['social media image', ['create/marketing', 'create/exporting']],
  ['heic to jpg', ['convert/heic-to-jpg']],
  ['price', ['start/faq']],
  // US spellings.
  ['colorways', ['create/colourways']],
  ['color palette', ['create/brand-studio']],
  ['license', ['trust/creative-rights', 'start/faq']],
  ['favorites', ['create/favourites']],
  ['organization', ['start/organisation']],
  ['color grading', ['create/darkroom', 'create/hdr-editing']],
  ['partner program', ['manage/partner-programmes', 'manage/run-a-partner-programme']],
];

const built = existsSync(resolve(INFO, 'search-index.json')) && existsSync(resolve(INFO, 'index.html'));

describe('the built search index', { skip: built ? false : 'run `pnpm run build:info` first' }, () => {
  const records = built ? JSON.parse(readFileSync(resolve(INFO, 'search-index.json'), 'utf8')) as DocsRecord[] : [];
  const prepared = prepareRecords(records);

  for (const [query, answers] of SEARCHES) {
    test(`"${query}" finds a page that answers`, () => {
      const top = rankDocs(prepared, tokenize(query)).slice(0, 3).map(r => r.rec.p);
      assert.ok(top.some(p => answers.includes(p)), `first three results: ${top.join(', ') || 'none'}`);
    });
  }

  test('every result opens a file the site has', () => {
    const missing = new Set(records.map(r => docsRecordAddress({ p: r.p, a: '' }))
      .filter(path => !existsSync(resolve(INFO, path.endsWith('/') ? `${path}index.html` : path))));
    assert.deepEqual([...missing], []);
  });

  test('each question on the Questions & answers page has a record', () => {
    const page = readFileSync(resolve(INFO, 'start/faq.html'), 'utf8');
    const questions = [...page.matchAll(/<details class="[^"]*\bfaq-item\b[^"]*" id="([^"]+)"/g)].map(m => m[1]);
    assert.ok(questions.length > 10);
    assert.deepEqual(records.filter(r => r.p === 'start/faq' && r.a).map(r => r.a), questions);
  });

  test('the entrance is described in a result, not listed as menu text', () => {
    const home = records.find(r => r.p === 'index' && !r.a)!;
    const page = readFileSync(resolve(INFO, 'index.html'), 'utf8');
    assert.equal(home.x, /<meta name="description" content="([^"]*)"/.exec(page)![1]);
  });

  test('keywords are on page records alone, and add little to the file every reader fetches', () => {
    const withWords = records.filter(r => r.k);
    assert.ok(withWords.length > 50);
    assert.deepEqual(withWords.filter(r => r.a), []);
    const bytes = withWords.reduce((n, r) => n + Buffer.byteLength(JSON.stringify(r.k)), 0);
    assert.ok(bytes < 12_000, `${bytes} bytes of keywords`);
    assert.ok(records.every(r => r.p === 'index' || Buffer.byteLength(r.x) <= SEARCH_SNIPPET_MAX_BYTES));
  });
});
