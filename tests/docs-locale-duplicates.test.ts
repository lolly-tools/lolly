// SPDX-License-Identifier: MPL-2.0
/**
 * A documentation translation filed under the wrong language.
 *
 * Two checks over docs/i18n: no two languages share more than a few long lines, and no
 * Simplified Chinese file has characters that only Traditional Chinese uses, except one the
 * English page shows as an example. A line that
 * is still in English is left out of the count, because every language has those until the
 * next translation run.
 *
 * Run: node --test tests/docs-locale-duplicates.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const DOCS = new URL('../docs/', import.meta.url);
const I18N = new URL('i18n/', DOCS);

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
    const pages = pagesOf(dir);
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

test('Simplified Chinese files have no Traditional Chinese text', () => {
  const dir = new URL('zh/', I18N);
  const catalogs = ['site.json', 'site/formats.json'].map((file) => new URL(file, dir));
  const pages = pagesOf(dir).map((file) => new URL(file, dir));
  const wrong = [...catalogs, ...pages, new URL('../shells/web/src/locales/zh.json', import.meta.url)]
    .map((file) => {
      const source = new URL(file.pathname.split('/').at(-1)!, DOCS);
      const shown = file.pathname.endsWith('.md') && existsSync(source) ? traditional(source) : [];
      return { file, found: traditional(file).filter((character) => !shown.includes(character)) };
    })
    .filter(({ found }) => found.length)
    .map(({ file, found }) => `${file.pathname.split('/').slice(-2).join('/')}: ${found.slice(0, 12).join('')}`);
  assert.deepEqual(wrong, []);
});
