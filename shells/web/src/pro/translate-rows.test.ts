// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { draftRow, readTranslatorSheet, rowLang, rowTexts, rowTranslation, sourceVersion, textsToReview, translatedCopy, translatorSheet } from './translate-rows.ts';

const manifest = { inputs: [
  { id: 'headline', type: 'text', label: 'Headline', maxLength: 12 },
  { id: 'body', type: 'longtext', label: 'Body', default: 'Our sample words' },
  { id: 'author', type: 'text', label: 'Author' },
  { id: 'mode', type: 'text', label: 'Mode', default: 'auto' },
  { id: 'language', type: 'select', label: 'Language', options: ['en', 'de'] },
  { id: 'size', type: 'number', label: 'Size' },
] } as never;
const row = (values: Record<string, unknown> = {}) => ({ uid: 'r1', toolId: 'poster', manifest, filename: 'card.png', kitOutputId: 'k', values: { headline: 'Hello all', postCopy: 'Come along', status: 'published', publishedUrl: 'https://example.com', ...values } });

test('the texts of a row are its own words, phrases of the template and the post wording', () => {
  assert.deepEqual(rowTexts(row()).map(text => text.key), ['headline', 'body', 'postCopy']);
});

test('a name field keeps its name, and so do the other texts of the row', async () => {
  const copy = translatedCopy(row({ author: 'Ada Rivers', headline: 'By Ada Rivers' }), 'en', 'de', 'r2', 'x1');
  await draftRow(copy, async text => (text.includes('⟦') ? 'Von ⟦0⟧' : 'Von Ada Flüsse'));
  assert.equal(copy.values.author, 'Ada Rivers');
  assert.equal(copy.values.headline, 'Von Ada Rivers');
  copy.values.headline = 'Von Ada';
  assert.deepEqual(textsToReview(copy)[0]!.issues, [{ code: 'missing-name', text: 'Ada Rivers' }]);
});

test('a copy carries its language and none of the delivery of its source', () => {
  const source = row();
  const copy = translatedCopy(source, 'en', 'de', 'r2', 'x1');
  assert.equal(copy.values.locale, 'de');
  assert.equal(copy.values.language, 'de');
  assert.equal(copy.filename, 'card-de');
  assert.equal(copy.values.publishedUrl, undefined);
  assert.equal(copy.values.status, undefined);
  assert.equal(copy.kitOutputId, undefined);
  assert.equal(rowLang(copy), 'de');
  assert.equal(source.values.publishedUrl, 'https://example.com');
  assert.equal(translatedCopy(source, 'en', 'ja', 'r3', 'x2').values.language, undefined, 'a tool that has no such language keeps its own choice');
});

test('drafts are written once for each sentence, then wait for a person', async () => {
  const memo = new Map<string, Promise<string>>();
  let asked = 0;
  const translate = async (text: string) => { asked++; return `${text} auf Deutsch`; };
  const copies = ['a', 'b'].map(id => translatedCopy(row(), 'en', 'de', id, id));
  for (const copy of copies) await draftRow(copy, translate, { memo });
  assert.equal(asked, 3);
  const review = textsToReview(copies[0]!);
  assert.deepEqual(review.map(text => [text.key, text.state]), [['headline', 'draft'], ['body', 'draft'], ['postCopy', 'draft']]);
  assert.equal(review[0]!.issues[0]!.code, 'too-long');
  copies[0]!.values.headline = 'Hallo';
  assert.deepEqual(textsToReview(copies[0]!).map(text => text.key), ['body', 'postCopy']);
  assert.equal(sourceVersion(copies[0]!).values.headline, 'Hello all');
});

test('a translator file goes out and comes back to the same rows', () => {
  const copy = translatedCopy(row({ headline: 'Hello, "all"\nof you' }), 'en', 'de', 'r2', 'x1');
  const sheet = translatorSheet([row(), copy]);
  assert.equal(sheet.trim().split('\r\n')[0], 'id,field,language,source,translation');
  const filled = 'id;field;language;source;translation\r\n'
    + 'x1;headline;de;"Hello, ""all""\r\nof you";"Hallo; ""alle"""\r\n'
    + 'x1;body;de;Older words;Alt\r\nx1;postCopy;de;Come along;\r\nx9;body;de;Our sample words;Fremd\r\nx1;__proto__;de;a;b\r\n';
  assert.deepEqual(readTranslatorSheet(filled, [copy]), { updated: 1, changedSource: 1, unknown: 2 });
  assert.equal(copy.values.headline, 'Hallo; "alle"');
  assert.equal(rowTranslation(copy)!.fields.headline!.accepted, true);
  assert.deepEqual(textsToReview(copy).map(text => text.state), ['untranslated', 'untranslated']);
  assert.equal(readTranslatorSheet('tool,format\nposter,png\n', [copy]), null);
});
