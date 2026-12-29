// SPDX-License-Identifier: MPL-2.0
/**
 * A documentation translation filed under the wrong language.
 *
 * Two checks over docs/i18n: no two languages share more than a few long lines, and no
 * Simplified Chinese file has characters that only Traditional Chinese uses. A line that
 * is still in English is left out of the count, because every language has those until the
 * next translation run.
 *
 * Run: node --test tests/docs-locale-duplicates.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const DOCS = new URL('../docs/', import.meta.url);
const I18N = new URL('i18n/', DOCS);

/**
 * KNOWN GAP: these Simplified Chinese pages have the Traditional Chinese text of zh-hant
 * and need a new translation. When a page has one, delete it from this list. The last test
 * fails for a page that is listed and has no Traditional text.
 */
const ZH_NEEDS_TRANSLATION: ReadonlySet<string> = new Set([
  'ai-stance', 'ask', 'batch', 'brand-studio', 'compare', 'compare-adobe', 'compare-brand-portals',
  'compare-canva', 'compare-converters', 'compare-figma', 'compare-penpot', 'compare-render-apis',
  'creative-rights', 'creators', 'dashboard', 'data-transfer', 'design', 'exporting', 'extension',
  'fallback-fonts', 'faq', 'find-your-work', 'how-lolly-works', 'index', 'make-something', 'operators',
  'organisation', 'overview', 'partners', 'positioning', 'privacy', 'profile', 'quickstart', 'using',
  'verify-yourself',
].map((slug) => `${slug}.md`));

/** Common characters that Simplified Chinese writes another way. */
const TRADITIONAL_ONLY = new RegExp('['
  + '這們個來時說為對會應開關學國過還進實樣點動發從後間問題產業務該設計檔圖頁權輸選單層網絡營運資訊號碼與讓於將裡'
  + '請預覽顯載錄標簽鍵視範節編輯復製貼儲傳連結線]', 'gu');

/** A shorter line is usually a menu path, an anchor or a file name. */
const LONG_LINE = 40;
/** Indonesian and Malay, the closest pair, shared 27 when this test was written. */
const MAX_SHARED_LINES = 40;

const linesOf = (file: URL): string[] => readFileSync(file, 'utf8').split('\n').map((line) => line.trim());
const pagesOf = (dir: URL): string[] => readdirSync(dir).filter((file) => file.endsWith('.md'));
const traditional = (file: URL): string[] =>
  [...new Set(readFileSync(file, 'utf8').match(TRADITIONAL_ONLY) ?? [])];

test('no two languages share more than a few long lines', () => {
  const english = new Set(pagesOf(DOCS).flatMap((file) => linesOf(new URL(file, DOCS))));
  const langs = readdirSync(I18N, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  assert.ok(langs.length > 20, `expected the documentation languages, found ${langs.length}`);
  const lines = new Map(langs.map((lang) => {
    const dir = new URL(`${lang}/`, I18N);
    const pages = pagesOf(dir).filter((file) => lang !== 'zh' || !ZH_NEEDS_TRANSLATION.has(file));
    return [lang, new Set(pages.flatMap((file) => linesOf(new URL(file, dir)))
      .filter((line) => line.length >= LONG_LINE && !english.has(line)))] as const;
  }));
  const same: string[] = [];
  langs.forEach((a, i) => {
    for (const b of langs.slice(i + 1)) {
      const shared = [...lines.get(a)!].filter((line) => lines.get(b)!.has(line));
      if (shared.length > MAX_SHARED_LINES) same.push(`${a} and ${b} share ${shared.length} long lines, such as: ${shared[0]!.slice(0, 80)}`);
    }
  });
  assert.deepEqual(same, []);
});

test('Simplified Chinese files have no Traditional Chinese text', (t) => {
  const dir = new URL('zh/', I18N);
  const catalogs = ['site.json', 'site/formats.json', 'site/import.json'].map((file) => new URL(file, dir));
  const pages = pagesOf(dir).filter((file) => !ZH_NEEDS_TRANSLATION.has(file)).map((file) => new URL(file, dir));
  const wrong = [...catalogs, ...pages, new URL('../shells/web/src/locales/zh.json', import.meta.url)]
    .map((file) => ({ file, found: traditional(file) }))
    .filter(({ found }) => found.length)
    .map(({ file, found }) => `${file.pathname.split('/').slice(-2).join('/')}: ${found.slice(0, 12).join('')}`);
  assert.deepEqual(wrong, []);
  t.diagnostic(`${ZH_NEEDS_TRANSLATION.size} zh pages still have the Traditional Chinese text and need a new translation`);
});

test('a listed zh page is taken off the list when it has its own translation', () => {
  const dir = new URL('zh/', I18N);
  const present = new Set(pagesOf(dir));
  const done = [...ZH_NEEDS_TRANSLATION].filter((file) => !present.has(file) || !traditional(new URL(file, dir)).length);
  assert.deepEqual(done, [], 'delete these pages from ZH_NEEDS_TRANSLATION');
});
