// SPDX-License-Identifier: MPL-2.0
/**
 * Japanese and Chinese have no spaces, so a query and a page both need splitting into
 * words before one can match the other.
 *
 * Run directly:  node --test shells/web/src/lib/search/words.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasCjk, queryTerms, splitWords } from './words.ts';
import { fold, foldIndexText, scoreHaystack, tokenize } from './match.ts';

test('a Japanese question keeps its subject and drops its particles', () => {
  assert.deepEqual(queryTerms('QRコードを作るには？'), ['QR', 'コード', '作る']);
  assert.deepEqual(queryTerms('PDFを圧縮する方法'), ['PDF', '圧縮']);
});

test('a term the dictionary lacks stays in one piece, in either Chinese script', () => {
  assert.deepEqual(queryTerms('二维码怎么做'), ['二维码']);
  assert.deepEqual(queryTerms('二維碼'), ['二維碼']);
  assert.deepEqual(queryTerms('导出PDF文件'), ['导出', 'PDF', '文件']);
});

test('a question made only of small words keeps them', () => {
  assert.deepEqual(queryTerms('怎么做'), ['怎么', '做']);
});

test('without a dictionary, a long run of Han becomes pairs and other scripts stay whole', () => {
  assert.deepEqual(splitWords('品牌颜色', null), ['品牌', '牌颜', '颜色']);
  assert.deepEqual(queryTerms('QRコードを作るには', null), ['QR', 'コード', '作', 'るには']);
});

test('tokenize splits before it folds, and leaves spaced languages alone', () => {
  assert.deepEqual(tokenize('ブランドの色'), [fold('ブランド'), fold('色')]);
  assert.deepEqual(tokenize('Größe ändern'), ['grosse', 'andern']);
  assert.equal(hasCjk('색상 변경'), false);
});

test('a word inside a sentence starts at a word boundary in the index', () => {
  const sentence = 'ブランドの色を設定します。';
  const score = (text: string) => scoreHaystack([{ text, weight: 1 }], tokenize('設定'));
  assert.equal(score(fold(sentence)), 1, 'mid-run without the words');
  assert.equal(score(foldIndexText(sentence)), 2);
  assert.equal(foldIndexText('Café'), 'cafe');
});
