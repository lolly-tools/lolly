// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acceptTranslation, checkTranslation, draftTranslation, readTranslationRecord, translationFieldState } from '../engine/src/index.ts';

test('a line the translator leaves whole is used as it came back', async () => {
  const asked: string[] = [];
  const out = await draftTranslation('Join Zebra Studio on 12 March', async line => { asked.push(line); return 'Am 12. März bei Zebra Studio'; }, { names: ['Zebra Studio'] });
  assert.equal(out, 'Am 12. März bei Zebra Studio');
  assert.deepEqual(asked, ['Join Zebra Studio on 12 March']);
});

test('a changed placeholder is tried again behind a mark and comes back exactly', async () => {
  // What Chrome's translator did with this line, 2026-12-22: it upper-cased the placeholder.
  const out = await draftTranslation('Join us at {{event}} now', async line => (line.includes('⟦') ? 'Jetzt bei ⟦ 0 ⟧ dabei sein' : 'Jetzt bei {{EVENT}} dabei sein'));
  assert.equal(out, 'Jetzt bei {{event}} dabei sein');
});

test('a mark that is lost or repeated is not used, and the check reports the loss', async () => {
  for (const reply of ['Komm vorbei', '⟦0⟧ und ⟦0⟧']) {
    const out = await draftTranslation('Read https://example.com/a?b=1.', async line => (line.includes('⟦') ? reply : 'Lies das.'));
    assert.equal(out, 'Lies das.');
    assert.deepEqual(checkTranslation('Read https://example.com/a?b=1.', out), [{ code: 'missing-link', text: 'https://example.com/a?b=1' }]);
  }
});

test('line breaks and outer spaces are kept, and a line with no words is not sent', async () => {
  const asked: string[] = [];
  const out = await draftTranslation('One\n\n  Two \r\n25%\n@lolly', async line => { asked.push(line); return `<${line}`; });
  assert.equal(out, '<One\n\n  <Two \r\n25%\n@lolly');
  assert.deepEqual(asked, ['One', 'Two']);
});

test('numbers are compared by their digits, whatever the script or grouping', () => {
  assert.deepEqual(checkTranslation('Save 1,250.50 by 12 March', 'Bis 12. März 1.250,50 sparen'), []);
  assert.deepEqual(checkTranslation('Save 25% on 3 items', 'وفر ٢٥٪ على ٣ منتجات'), []);
  assert.deepEqual(checkTranslation('Save 25%', 'ہر چیز پر ۲۵٪ بچت'), []);
  assert.deepEqual(checkTranslation('Save 25%', 'Spare 52%'), [{ code: 'numbers', text: '25' }]);
});

test('a name matches whole words and has to appear once', () => {
  assert.deepEqual(checkTranslation('Ada met Ada. Adage.', 'Ada traf sie.', { names: ['Ada'] }), []);
  assert.deepEqual(checkTranslation('Ada met Bo', 'Sie traf Bo', { names: ['Ada', 'Bo'] }), [{ code: 'missing-name', text: 'Ada' }]);
  assert.deepEqual(checkTranslation('Adage', 'Sprichwort', { names: ['Ada', ' ', ''] }), []);
});

test('a link is needed as often as the source has the link', () => {
  assert.deepEqual(checkTranslation('a.b@c.de or a.b@c.de', 'a.b@c.de'), [{ code: 'missing-link', text: 'a.b@c.de' }]);
});

test('an empty translation and a text over the limit are reported', () => {
  assert.deepEqual(checkTranslation('Hello', ' '), [{ code: 'empty' }]);
  assert.deepEqual(checkTranslation('Hello', 'Guten Tag', { maxLength: 6 }), [{ code: 'too-long', max: 6, length: 9 }]);
});

test('a draft stays a draft until somebody edits or accepts the text', () => {
  const record = readTranslationRecord({ v: 1, id: 'a', from: 'en', to: 'de', fields: { title: { source: 'Hello', draft: 'Hallo' }, note: { source: 'Hi' } } })!;
  assert.equal(translationFieldState(record.fields.title!, 'Hallo'), 'draft');
  assert.equal(translationFieldState(record.fields.title!, 'Guten Tag'), 'reviewed');
  assert.equal(translationFieldState(record.fields.note!, 'Hi'), 'untranslated');
  const accepted = acceptTranslation(record, new Map([['title', 'Hallo']]));
  assert.equal(translationFieldState(accepted.fields.title!, 'Hallo'), 'reviewed');
  assert.equal(translationFieldState(accepted.fields.note!, 'Hi'), 'untranslated');
  assert.equal(record.fields.title!.accepted, undefined);
});

test('a stored value that is not a record is refused whole', () => {
  for (const bad of [null, [], { v: 2 }, { v: 1, id: '', from: 'en', to: 'de', fields: {} }, { v: 1, id: 'a', from: 'en', to: 'de', fields: { x: { draft: 'y' } } }]) {
    assert.equal(readTranslationRecord(bad), null);
  }
});
