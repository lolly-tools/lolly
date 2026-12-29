// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matchQuestion, nearQuestion, prepareQuestions, type AskQuestionFile } from './question-match.ts';

const file = JSON.parse(readFileSync(new URL('../../../../../docs/ask-questions.json', import.meta.url), 'utf8')) as AskQuestionFile;
const book = prepareQuestions(file);
const ask = (text: string): string | null => matchQuestion(book, text)?.q ?? null;

test('each listed wording opens its own question', () => {
  for (const question of file.questions) {
    for (const wording of [question.q, ...question.ask, ...question.typed ?? []]) assert.equal(ask(wording), question.q, wording);
  }
});

test('small words, case, plurals and words that mean the same do not matter', () => {
  assert.equal(ask('CREATE A GRAPH, PLEASE!'), 'How do I make a chart?');
  assert.equal(ask('where are my saved projects'), 'How do I find my saved work?');
  assert.equal(ask('can I download a png with no background?'), 'How do I export a transparent PNG?');
  assert.equal(ask('set up our brand guidelines'), 'How do I add my brand?');
});

test('one word the list does not have sends the question to the ranking', () => {
  for (const text of [
    'make a qr code in rust', 'chart accessibility audit', 'poster printing in brisbane', 'export a video over the api',
    'delete my account', 'what is the weather', 'how do I bake bread', 'work', 'files', '', '???',
  ]) assert.equal(ask(text), null, text);
});

test('a longer question finds the listed one inside, and a tie finds none', () => {
  const near = (text: string): string | undefined => nearQuestion(book, text)?.q;
  assert.equal(near('how do i make a flyer for my garage sale'), 'How do I make a poster?');
  assert.equal(near('a chart and a poster'), undefined);
  assert.equal(near('what is the weather'), undefined);
});

test('two questions cannot claim one wording', () => {
  const clash: AskQuestionFile = { version: 1, ignore: ['a'], same: { make: ['create'] }, questions: [
    { q: 'Make a chart', open: 'one', ask: [] }, { q: 'Something else', open: 'two', ask: ['create chart'] },
  ] };
  assert.throws(() => prepareQuestions(clash), /belongs to both/);
});
