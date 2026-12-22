// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acceptTranslation } from '@lolly/engine';
import { draftRow, markSent, readTranslatorSheet, rowLang, rowTexts, rowTranslation, sourceVersion, TRANSLATION_KEY, textsToReview, translatedCopy, translatorSheet } from './translate-rows.ts';

const manifest = { inputs: [
  { id: 'headline', type: 'text', label: 'Headline', maxLength: 12 },
  { id: 'body', type: 'longtext', label: 'Body', default: 'Our sample words' },
  { id: 'author', type: 'text', label: 'Author' },
  { id: 'mode', type: 'text', label: 'Mode', default: 'auto' },
  { id: 'language', type: 'select', label: 'Language', options: ['en', 'de'] },
  { id: 'size', type: 'number', label: 'Size' },
] } as never;
const row = (values: Record<string, unknown> = {}) => ({ uid: 'r1', toolId: 'poster', manifest, filename: 'card.png', kitOutputId: 'k', values: { headline: 'Hello all', postCopy: 'Come along', status: 'published', publishedUrl: 'https://example.com', ...values } as Record<string, unknown> });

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

test('an accepted text that is edited later is checked again', async () => {
  const copy = translatedCopy(row({ body: 'See https://example.com/a now' }), 'en', 'de', 'r2', 'x1');
  await draftRow(copy, async text => `${text} jetzt`);
  copy.values[TRANSLATION_KEY] = acceptTranslation(rowTranslation(copy)!, new Map([['body', String(copy.values.body)]]));
  assert.ok(!textsToReview(copy).some(text => text.key === 'body'));
  copy.values.body = 'Jetzt ansehen';
  assert.equal(textsToReview(copy).find(text => text.key === 'body')!.issues[0]!.code, 'missing-link');
});

test('a draft written before a failure still waits for a person', async () => {
  const copy = translatedCopy(row(), 'en', 'de', 'r2', 'x1');
  let calls = 0;
  await assert.rejects(draftRow(copy, async text => { if (calls++) throw new Error('stopped'); return `${text} neu`; }));
  assert.equal(textsToReview(copy)[0]!.state, 'draft');
});

test('a translator file cannot run a formula, undo a later edit or bring in a broken line', () => {
  const copy = translatedCopy(row({ headline: '=1+1 for you' }), 'en', 'de', 'r2', 'x1');
  copy.values.body = 'Erste Fassung';
  const sheet = translatorSheet([copy]);
  assert.match(sheet, /'=1\+1 for you/);
  markSent([copy]);
  let writes = 0;
  const back = (text: string) => readTranslatorSheet(`id,field,language,source,translation\r\n${text}`, [copy], () => { writes++; });
  copy.values.body = 'Bessere Fassung';
  assert.deepEqual(back('x1,body,de,Our sample words,Erste Fassung neu\r\n'), { updated: 0, changedSource: 0, changedHere: 1, unknown: 0 });
  assert.deepEqual(back('x1,headline,de,\'=1+1 for you,Eins, zwei\r\n'), { updated: 0, changedSource: 0, changedHere: 0, unknown: 1 });
  assert.equal(back('x1,headline,de,"\'=1+1 for you,Eins\r\n'), null);
  assert.equal(writes, 0);
  assert.equal(back('x1,headline,de,\'=1+1 for you,\'=1+1 für dich\r\n')!.updated, 1);
  assert.equal(writes, 1);
  assert.equal(copy.values.headline, '=1+1 für dich');
});

test('a translator file goes out and comes back to the same rows', () => {
  const copy = translatedCopy(row({ headline: 'Hello, "all"\nof you' }), 'en', 'de', 'r2', 'x1');
  const sheet = translatorSheet([row(), copy]);
  assert.equal(sheet.trim().split('\r\n')[0], 'id,field,language,source,translation');
  const filled = 'id;field;language;source;translation\r\n'
    + 'x1;headline;de;"Hello, ""all""\r\nof you";"Hallo; ""alle"""\r\n'
    + 'x1;body;de;Older words;Alt\r\nx1;postCopy;de;Come along;\r\nx9;body;de;Our sample words;Fremd\r\nx1;__proto__;de;a;b\r\n';
  assert.deepEqual(readTranslatorSheet(filled, [copy]), { updated: 1, changedSource: 1, changedHere: 0, unknown: 2 });
  assert.equal(copy.values.headline, 'Hallo; "alle"');
  assert.equal(rowTranslation(copy)!.fields.headline!.accepted, 'Hallo; "alle"');
  assert.deepEqual(textsToReview(copy).map(text => text.state), ['untranslated', 'untranslated']);
  assert.equal(readTranslatorSheet('tool,format\nposter,png\n', [copy]), null);
});
