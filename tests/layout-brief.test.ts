// SPDX-License-Identifier: MPL-2.0
/** A page from a sentence (engine layout-brief.ts, plan 442), through the real composer. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { SlideMasterV1 } from '../packages/core/src/index.ts';
import { composeDesignSlides } from '../engine/src/design-compose.ts';
import { layoutBriefSlide, layoutsForBrief, readBriefAnswer, readBriefWords, type LayoutBrief, type LayoutSlide } from '../engine/src/layout-brief.ts';

const masterOf = (path: string) => (JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as { masters: SlideMasterV1[] }).masters[0]!;
const master = masterOf('../brands/lolly-demo/catalog/assets/lolly/slides/masters.json');
const line = (b: LayoutBrief | null) => b && [b.kind, b.title, b.text, b.items.map(i => (i.text ? `${i.label}=${i.text}` : i.label)).join('|'), b.pictures].join(' / ');

const READ: [string, string | null][] = [
  ['Three reasons to choose the co-op: fair prices, local growers, no waste', 'list / Three reasons to choose the co-op /  / Fair prices|Local growers|No waste / 0'],
  ['Compare the old bus route with the new one. Old: 42 minutes, 2 changes. New: 25 minutes, no changes.', 'compare / The old bus route with the new one /  / Old=42 minutes, 2 changes|New=25 minutes, no changes / 0'],
  ['Our history: opened 1968, moved to Leith 1990, went online 2012', 'timeline / Our history /  / 1968=opened|1990=moved to Leith|2012=went online / 0'],
  ['The numbers this month: 310 orders, 12 returns, 4.8 star rating', 'numbers / The numbers this month /  / 310=orders|12=returns|4.8=star rating / 0'],
  ['Steps for a fire drill: stop work, leave by the nearest door, meet at the gate', 'steps / Steps for a fire drill /  / Stop work|Leave by the nearest door|Meet at the gate / 0'],
  ['Plan for Tuesday: 9:00 arrivals, 9:30 talk by Asha, 11:00 workshop', 'agenda / Plan for Tuesday /  / 9:00 arrivals|9:30 talk by Asha|11:00 workshop / 0'],
  ['40% of our energy now comes from the roof', 'number / 40% / of our energy now comes from the roof /  / 0'],
  ['"Best day of the year" - Tom, age 9', 'quote / Tom, age 9 / Best day of the year /  / 0'],
  ['Flyer for Puppy School, every Thursday, 6 pm, Village Hall', 'cover / Puppy School / every Thursday, 6 pm, Village Hall /  / 0'],
  ['Photo of the harbour with the words Open again on Friday', 'statement / Open again on Friday /  /  / 1'],
  ['Three photos of the garden in a row', 'pictures / Three photos of the garden /  /  / 3'],
  // These ask for writing, or leave out what the page is about.
  ['Explain what a heat pump does in one short paragraph', null],
  ['1. Unlock the bike 2. Ride it 3. Return it to any dock', null],
  ['', null],
];

test('plain rules read a description, and leave alone what they cannot', () => {
  for (const [words, want] of READ) assert.equal(line(readBriefWords(words)), want, words);
});

test('every reading composes on a real master with its words kept', () => {
  for (const [words] of READ) {
    const brief = readBriefWords(words);
    if (!brief) continue;
    const layouts = layoutsForBrief(brief, master);
    assert.ok(layouts.length, words);
    for (const layout of layouts) {
      const made: LayoutSlide = layoutBriefSlide(brief, master, 's1', layout, 1920)!;
      const { document } = composeDesignSlides({ size: { width: 1920, height: 1080 }, slides: [made.slide] }, { master, masterOrigin: 'neutral', resolveToken: () => '#123456' });
      const said: string = [...document.boxes.map(b => String((b as Record<string, unknown>).text ?? '')), made.slide.notes ?? ''].join(' ');
      for (const word of [brief.title, brief.text, ...brief.items.flatMap(i => [i.label, i.text])]) assert.ok(said.replace(/\\/g, '').includes(word), `${words} on ${layout} keeps "${word}"`);
    }
  }
});

test('words a chosen layout has no place for go to the notes', () => {
  const made = layoutBriefSlide(readBriefWords('Three reasons to join: fair prices, local growers, no waste')!, master, 's', 'section')!;
  assert.equal(made.moved, true);
  assert.match(String(made.slide.notes ?? ''), /Local growers/);
  assert.equal(layoutBriefSlide(readBriefWords('Lock the gate tonight')!, master, 's', 'no-such-layout'), null);
});

test('a model answer states only what the brief holds', () => {
  const brief = 'We won 3 awards this year';
  const answer = (o: object) => readBriefAnswer({ kind: 'text', title: 'Our year', text: '', items: [], pictures: 0, ...o }, brief);
  assert.equal(line(answer({ text: 'We won 3 awards' })), 'text / Our year / We won 3 awards /  / 0');
  assert.equal(answer({ text: 'We won 30 awards' }), null);
  assert.equal(answer({ text: 'Write to us at hello@example.com' }), null);
  assert.equal(answer({ kind: 'poem' }), null);
  assert.equal(readBriefAnswer('text', brief), null);
  assert.equal(line(answer({ kind: 'list', items: [{ label: 'One', text: '' }, { label: 'one', text: '' }, null, { label: 'Two', text: 'Two' }] })), 'list / Our year /  / One|Two / 0');
});

test('hostile input is read in bounded time', () => {
  const start = performance.now();
  for (const s of ['a, '.repeat(200), 'a:'.repeat(300), '1 '.repeat(300), 'the '.repeat(150), 'photo '.repeat(100), 'A: b. '.repeat(100), 'x'.repeat(100_000)]) readBriefWords(s);
  assert.ok(performance.now() - start < 1000);
});

test('no figure, address or qualifier is lost or changed', () => {
  assert.equal(line(readBriefWords('Old: 4.8 hours. New: 2.5 hours.')), 'compare / Old and New /  / Old=4.8 hours|New=2.5 hours / 0');
  assert.equal(line(readBriefWords('Team: 1 coach, 2 players')), 'numbers / Team /  / 1=coach|2=players / 0');
  for (const words of ['Less than 5% of applications failed', 'Sales rose 30% last year', 'We grew thanks to 200 new members']) {
    assert.equal(readBriefWords(words)?.title, words);
  }
  const answer = (title: string, brief: string) => readBriefAnswer({ kind: 'statement', title, text: '', items: [], pictures: 0 }, brief);
  for (const [title, brief] of [['Up 15%', 'Up 1.5%'], ['5 million lost', '-5 lost'], ['Write b@example.org', 'Write a@example.com']] as const) assert.equal(answer(title, brief), null, title);
  for (const [title, brief] of [['Save .75%', 'Explain our discount'], ['The limit is 5 tonnes', 'Explain the 5 kg limit'], ['Book at fake.example.org', 'Explain how to book'], ['Book:https://fake.example', 'Explain how to book']] as const) assert.equal(answer(title, brief), null, title);
  assert.match(line(readBriefWords('Thanks https://example.com/Invite'))!, /com\/Invite/);
  assert.equal(line(readBriefWords('Title: $1.5 million raised. We did it.')), 'text / $1.5 million raised / We did it. /  / 0');
  assert.match(line(readBriefWords('Our changes -5% sales, 10% costs and 20% fees'))!, /Our changes \/ {2}\/ -5%=sales/);
  assert.equal(line(readBriefWords('Team: 1 coach; 2 players')), 'numbers / Team /  / 1=coach|2=players / 0');
  assert.equal(line(readBriefWords('Steps: 1. 2 cups flour 2. 3 cups milk 3. Mix')), 'steps / Steps /  / 2 cups flour|3 cups milk|Mix / 0');
  assert.equal(readBriefWords('Forecast: - 5 degrees overnight'), null);
  for (const words of ['Poster only for members, 7 pm', 'Chart of sales with a note that 2024 is excluded', 'Main point for 2025 only: fewer delays']) {
    const kept = line(readBriefWords(words))?.toLowerCase() ?? words.toLowerCase();
    for (const word of ['only', 'excluded', '2025']) if (words.includes(word)) assert.ok(kept.includes(word), words);
  }
  assert.ok(answer('1,200 seats', '1200 seats') && answer('Write a@example.com', 'Write a@example.com.'));
});

test('typed marks stay characters, and a run in Design\'s own format is left alone', () => {
  const made: LayoutSlide = layoutBriefSlide(readBriefWords('Area equals 5 * 3 * 2')!, master, 's', undefined, 1920)!;
  assert.match(JSON.stringify(made.slide.slots), /5 \\\\\* 3/);
  assert.equal(layoutBriefSlide(readBriefWords('We do {s|not} sell this')!, master, 's'), null);
});

test('text made to slow the reader does not', () => {
  const start = performance.now();
  for (const part of ['@', 'a@', '\u00a0', '1 ', ', ', '"', 'photo ', '\n']) for (const lead of ['', 'Thank you ', 'List: 1 a', 'Quote by x: ']) readBriefWords(`${lead}${part.repeat(600)}`.slice(0, 599) + '!');
  assert.ok(performance.now() - start < 1000);
});
