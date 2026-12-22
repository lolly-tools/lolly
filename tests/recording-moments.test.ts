// SPDX-License-Identifier: MPL-2.0
/**
 * Recording moments (engine/src/recording-moments.ts): the ranking, the promise that a
 * quote is the recording's own words with the recording's own times, and the refusal of
 * any other quote.
 *
 * Run directly:  node --test tests/recording-moments.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findQuote, momentSpan, momentWords, recordingMoments } from '../engine/src/recording-moments.ts';
import type { SpeechWordTiming } from '../engine/src/bridge/host-v1.ts';

/** Words at an even pace, with a pause after each sentence. */
function speak(text: string | string[], { word = 0.35, pause = 0.4 } = {}): SpeechWordTiming[] {
  const words = Array.isArray(text) ? text : text.trim().split(/\s+/);
  let at = 0;
  return words.map((t) => {
    const w = { text: t, start: at, end: at + word };
    at = w.end + (/[.!?\u3002\u061F\u0964]$/.test(t) ? pause : 0);
    return w;
  });
}

const TALK = `Hello and welcome to the show. Um, so, let me start.
  In 2019 we had three people and one broken printer in the corner of a warehouse.
  What changed? We stopped policing every poster and gave everyone a template instead.
  And it worked out fine. The weather that week was fairly ordinary for the season.
  Making a poster used to take four days, but now it takes twenty minutes.`;

/** The two promises every moment keeps, checked against the words it came from. */
function assertVerbatim(words: SpeechWordTiming[], moments: ReturnType<typeof recordingMoments>): void {
  const squash = (s: string): string => s.replace(/\s+/g, '');
  for (const m of moments) {
    const range = words.slice(m.from, m.to + 1);
    assert.equal(squash(m.quote), squash(range.map((w) => w.text).join('')));
    assert.equal(m.start, Math.min(...range.map((w) => w.start)));
    assert.equal(m.end, Math.max(...range.map((w) => w.end)));
    assert.equal(m.duration, m.end - m.start);
    const found = findQuote(words, m.quote);
    assert.ok(found, 'the verifier accepts every quote the ranking makes');
    assert.equal(squash(found.quote), squash(m.quote));
  }
}

test('no words, blank words and broken times give no moments', () => {
  assert.deepEqual(recordingMoments([]), []);
  assert.deepEqual(recordingMoments([{ text: '  ', start: 0, end: 9 }]), []);
  assert.deepEqual(recordingMoments([{ text: 'hi there everyone', start: Number.NaN, end: 9 }]), []);
  assert.equal(momentSpan([], 0, 3), null);
  assert.deepEqual(momentWords([], 0, 3), []);
});

test('one word is not a moment, however long it is held', () => {
  assert.deepEqual(recordingMoments([{ text: 'Hello.', start: 0, end: 12 }]), []);
});

test('one segment of many words is a moment', () => {
  const words = [{ text: 'The best brand system is a tool that makes the right thing easy.', start: 1, end: 7 }];
  const [m, ...rest] = recordingMoments(words);
  assert.equal(rest.length, 0);
  assert.equal(m?.quote, words[0]!.text);
  assert.deepEqual([m?.start, m?.end], [1, 7]);
});

test('a talk gives verbatim, whole-sentence moments that share no word', () => {
  const words = speak(TALK);
  const moments = recordingMoments(words, { lang: 'en' });
  assert.ok(moments.length >= 2);
  assertVerbatim(words, moments);
  const used = new Set<number>();
  for (const m of moments) {
    for (let i = m.from; i <= m.to; i++) {
      assert.ok(!used.has(i), 'two moments share a word');
      used.add(i);
    }
    assert.match(m.quote, /[.!?]$/);
  }
  assert.ok(moments.every((m, i) => i === 0 || m.score <= moments[i - 1]!.score), 'best first');
  assert.doesNotMatch(moments[0]!.quote, /welcome|Um/, 'a greeting is not the best moment');
});

test('the same words give the same moments', () => {
  const words = speak(TALK);
  assert.deepEqual(recordingMoments(words), recordingMoments(structuredClone(words)));
});

test('an opening that leans on the sentence before ranks below one that stands alone', () => {
  const tail = 'people spend their time on the idea and the work gets better.';
  const words = speak(`But ${tail} Every week ${tail.replace('idea', 'plan')}`, { pause: 2 });
  const [first] = recordingMoments(words, { lang: 'en', maxS: 6 });
  assert.match(first!.quote, /^Every week/);
});

test('limit, shortest and longest are respected', () => {
  const words = speak(TALK);
  assert.equal(recordingMoments(words, { limit: 1 }).length, 1);
  for (const m of recordingMoments(words, { minS: 4, maxS: 8 })) assert.ok(m.duration >= 4 && m.duration <= 8, m.quote);
  for (const bad of [0, -3, Number.NaN, Infinity]) assert.ok(recordingMoments(words, { limit: bad }).length > 0);
});

test('a full stop in an initial, a short form or a decimal does not end a sentence', () => {
  const words = speak('Then Dr. Chen and J. Smith wrote version 2.5 of the plan together last spring.');
  const [m] = recordingMoments(words, { lang: 'en' });
  assert.equal(m!.quote, 'Then Dr. Chen and J. Smith wrote version 2.5 of the plan together last spring.');
});

test('overlapping and out-of-order words keep their text order and cover all their time', () => {
  const words = speak('We measured the work and it took four days before the change. Now it takes minutes to finish the same job.');
  words[3] = { ...words[3]!, end: words[3]!.end + 5 };
  words[6] = { ...words[6]!, start: words[5]!.start - 0.2 };
  words[8] = { ...words[8]!, end: words[8]!.start - 1 };
  const moments = recordingMoments(words);
  assert.ok(moments.length > 0);
  for (const m of moments) assert.ok(m.end >= m.start);
  const span = momentSpan(words, 0, 5)!;
  assert.equal(span.end, words[3]!.end);
  assert.equal(span.quote, 'We measured the work and it');
});

test('Japanese and Chinese join without spaces and need no word list', () => {
  const ja = speak([...'私たちは毎週四十のチームで同じ型を使います。', ...'以前は四日かかりましたが、今は二十分です。'], { word: 0.18 });
  const moments = recordingMoments(ja, { lang: 'ja' });
  assert.ok(moments.length > 0);
  assertVerbatim(ja, moments);
  for (const m of moments) {
    assert.doesNotMatch(m.quote, /\s/);
    assert.match(m.quote, /\u3002$/);
  }
  assert.ok(findQuote(ja, '今は二十分です'));
  const mixed = momentSpan(speak(['我们', '使用', 'Lolly', '工具', '。']), 0, 4)!;
  assert.equal(mixed.quote, '我们使用 Lolly 工具。');
});

test('Arabic, Hindi and lower-case text use their own sentence ends', () => {
  for (const text of [
    '\u0647\u0644 \u062A\u063A\u064A\u0631 \u0627\u0644\u0639\u0645\u0644 \u0641\u064A \u0627\u0644\u0641\u0631\u064A\u0642 \u0647\u0630\u0627 \u0627\u0644\u0639\u0627\u0645\u061F \u0646\u0639\u0645 \u062A\u063A\u064A\u0631 \u0643\u0644 \u0634\u064A\u0621 \u0641\u064A \u0627\u0644\u0639\u0645\u0644 \u0645\u0639 \u0627\u0644\u0641\u0631\u064A\u0642.',
    '\u0939\u092E \u0939\u0930 \u0938\u092A\u094D\u0924\u093E\u0939 \u090F\u0915 \u0939\u0940 \u0928\u092E\u0942\u0928\u093E \u0907\u0938\u094D\u0924\u0947\u092E\u093E\u0932 \u0915\u0930\u0924\u0947 \u0939\u0948\u0902\u0964 \u0905\u092C \u092F\u0939 \u0915\u093E\u092E \u092C\u0940\u0938 \u092E\u093F\u0928\u091F \u092E\u0947\u0902 \u0939\u094B\u0924\u093E \u0939\u0948\u0964',
    'nobody wrote a capital in this one. every line begins small and still counts as a sentence.',
  ]) {
    const words = speak(text);
    const moments = recordingMoments(words);
    assert.ok(moments.length > 0, text);
    assertVerbatim(words, moments);
  }
});

test('words with no punctuation are cut at pauses', () => {
  const words: SpeechWordTiming[] = [];
  let at = 0;
  for (let s = 0; s < 6; s++) {
    for (let k = 0; k < 14; k++) { words.push({ text: `w${s}x${k}`, start: at, end: at + 0.3 }); at += 0.3; }
    at += 0.8;
  }
  const moments = recordingMoments(words);
  assert.ok(moments.length > 1);
  for (const m of moments) {
    assert.equal(m.from % 14, 0, 'starts after a pause');
    assert.equal((m.to + 1) % 14, 0, 'ends at a pause');
  }
});

test('one endless sentence is still cut to a length worth sharing', () => {
  const words = Array.from({ length: 900 }, (_, i) => ({ text: `word${i}`, start: i * 0.3, end: i * 0.3 + 0.3 }));
  const moments = recordingMoments(words);
  assert.ok(moments.length > 0);
  for (const m of moments) assert.ok(m.duration <= 40.001);
});

test('a four-hour recording is ranked quickly', () => {
  const topics = ['printers', 'budgets', 'colour', 'hiring', 'travel', 'launch', 'support', 'training'];
  const text: string[] = [];
  for (let i = 0; text.length < 42_000; i++) {
    text.push(...`In year ${i} the ${topics[i % 8]} team shared plan ${i * 7} with ${topics[(i * 3) % 8]} people before noon.`.split(' '));
  }
  const words = speak(text);
  assert.ok(words.at(-1)!.end > 4 * 3600);
  const began = performance.now();
  const moments = recordingMoments(words, { limit: 50 });
  const took = performance.now() - began;
  assert.equal(moments.length, 50);
  assertVerbatim(words, moments);
  assert.ok(took < 5000, `took ${Math.round(took)} ms`);
});

test('a quote the recording does not hold is refused', () => {
  const words = speak(TALK);
  assert.equal(findQuote(words, ''), null);
  assert.equal(findQuote(words, '...'), null);
  assert.equal(findQuote(words, 'We doubled our revenue.'), null);
  assert.equal(findQuote(words, 'gave everyone a new template'), null, 'an added word');
  assert.equal(findQuote(words, 'gave a template'), null, 'a dropped word');
  assert.equal(findQuote(words, 'ave everyone a templat'), null, 'part of a word');
  assert.equal(findQuote(words, 'Gave Everyone a template'), null, 'changed letters');
});

test('a quote is found by its words and answered from the recording', () => {
  const words = speak(TALK);
  const hit = findQuote(words, '\u201Cit   takes twenty minutes\u201D')!;
  assert.equal(hit.quote, 'it takes twenty minutes.');
  assert.equal(hit.start, words[hit.from]!.start);
  assert.equal(hit.end, words[hit.to]!.end);
  const twice = speak('We ship it. Then we ship it.');
  assert.equal(findQuote(twice, 'ship it')!.from, 1);
  assert.equal(findQuote(twice, 'ship it', 2)!.from, 5);
});

test('moving an edge by a word rereads the quote and times', () => {
  const words = speak(TALK);
  const [m] = recordingMoments(words);
  const wider = momentSpan(words, m!.from - 1, m!.to)!;
  assert.equal(wider.start, words[m!.from - 1]!.start);
  assert.equal(wider.quote, `${words[m!.from - 1]!.text} ${m!.quote}`);
  assert.equal(momentSpan(words, -5, 1)!.from, 0);
  assert.equal(momentSpan(words, 4, 2), null);
});

test('caption words start with the passage', () => {
  const words = speak(TALK);
  const cut = momentWords(words, 10, 14);
  assert.equal(cut.length, 5);
  assert.equal(cut[0]!.start, 0);
  assert.equal(cut[4]!.text, words[14]!.text);
  assert.ok(Math.abs(cut[4]!.end - (words[14]!.end - words[10]!.start)) < 1e-9);
});

test('a word without a usable time is never passed over', () => {
  const words = speak('We talked for a whole hour about the plan. I do not agree with the plan that they wrote. Everyone went home after that and slept well.');
  const at = words.findIndex((w) => w.text === 'not');
  words[at] = { ...words[at]!, start: -1 };
  assert.equal(findQuote(words, 'I do agree with the plan'), null);
  assert.equal(findQuote(words, 'I do not agree'), null, 'its time is unknown');
  assert.ok(findQuote(words, 'agree with the plan'));
  assert.equal(momentSpan(words, at - 1, at + 1), null);
  const moments = recordingMoments(words, { minS: 1 });
  assert.ok(moments.length > 0);
  for (const m of moments) assert.doesNotMatch(m.quote, /I do|agree/);
  const last = [...speak('We cut the week to four days and nobody'), { text: 'complained.', start: Number.NaN, end: 1 }];
  assert.deepEqual(recordingMoments(last, { minS: 1 }), []);
});

test('a sign, a unit or a decimal point belongs to its number', () => {
  for (const [said, asked] of [['\u22125', '5'], ['-5', '5'], ['50%', '50'], ['$5', '5'], ['-$5', '$5'], ['.5', '5'], ['5', '-5']] as const) {
    assert.equal(findQuote(speak(`It moved by ${said} today.`), asked), null, `${asked} is not ${said}`);
    assert.equal(findQuote(speak(`It moved by ${said} today.`), said)?.from, 3, said);
  }
  assert.equal(findQuote(speak('First -5 then 5.'), '5')!.from, 3, 'the right one is found');
  assert.equal(findQuote(speak(['about', '50', '%', 'more']), '50'), null, 'a unit timed alone');
  assert.equal(findQuote(speak(['about', '50', '%', 'more']), '50%')!.to, 2);
  assert.ok(findQuote(speak('He said "five (5), or so".'), '5'));
});

test('no moment is longer than the longest allowed, whatever its words overlap', () => {
  assert.deepEqual(recordingMoments([{ text: 'One segment that runs for a minute and a half.', start: 0, end: 90 }]), []);
  const words = speak(TALK);
  words[20] = { ...words[20]!, end: words[20]!.end + 60 };
  for (const m of recordingMoments(words)) assert.ok(m.duration <= 40, `${m.duration}`);
});

test('hostile word lists are ranked in reasonable time', () => {
  const lists: Array<[string, SpeechWordTiming[]]> = [
    ['one time for every sentence', Array.from({ length: 10_000 }, (_, i) => ({ text: `Word${i}.`, start: 0, end: 5 }))],
    ['one time for every word', Array.from({ length: 10_000 }, (_, i) => ({ text: `word${i}`, start: 0, end: 60 }))],
    ['a long run of marks', [{ text: `a${'.'.repeat(200_000)}b and some more words`, start: 0, end: 9 }]],
  ];
  for (const [name, words] of lists) {
    const began = performance.now();
    recordingMoments(words, { limit: 1 });
    findQuote(words, `b${'.'.repeat(1000)}c`);
    const took = performance.now() - began;
    assert.ok(took < 5000, `${name} took ${Math.round(took)} ms`);
  }
});
