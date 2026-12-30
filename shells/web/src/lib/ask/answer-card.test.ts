// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;
const { answerCard, focusSection } = await import('./answer-card.ts');

const text = (html: string): string => {
  const el = document.createElement('div');
  el.innerHTML = html;
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
};
const SHOT = '<span class="shot"><img src="/info/shots/a.svg" alt="A"></span>';

test('every word appears once, in the published order of each part', () => {
  const card = answerCard(`<p>The first sentence has the answer. Second <b>sentence</b>.</p><p>${SHOT}</p>
    <ol><li>a</li><li>b</li><li>c</li><li>d</li><li>e</li><li>f</li></ol><p>After the steps.</p>`);
  assert.equal(text(card.lead), 'The first sentence has the answer.');
  assert.match(card.picture, /shots\/a\.svg/);
  assert.equal(text(card.steps), 'abcd');
  assert.equal(text(card.rest), 'Second sentence. efAfter the steps.');
  assert.match(card.rest, /<ol start="5">/, 'the fifth step keeps its number');
});

test('a very short first sentence takes the next one along', () => {
  const lead = (html: string, lang = 'en'): string => text(answerCard(html, lang).lead);
  assert.equal(lead('<p>Yes. The project is free and has no paid tier. Read on.</p>'), 'Yes. The project is free and has no paid tier.');
  assert.equal(lead('<p>Open the phone. The controls are on one half. More.</p>'), 'Open the phone. The controls are on one half.');
  assert.equal(lead('<p>はい。プロジェクト全体が無料で公開されています。続き。</p>', 'ja'), 'はい。プロジェクト全体が無料で公開されています。');
});

test('one item of a section is the whole answer, and the example of the listed tool comes first', () => {
  const section = '<p>Each switch is off.</p><ul><li><strong>Reduce motion</strong> stops slides.</li><li><svg></svg><strong>Large text</strong> makes text larger. Icons grow too.</li></ul><aside class="doc-note doc-note--warning"><p>Take care.</p></aside>';
  const card = answerCard(focusSection(section, { row: 'Large text' }));
  assert.equal(text(card.lead), 'Large text makes text larger. Icons grow too.');
  assert.equal(text(card.warning), 'Take care.');
  assert.equal(card.rest + card.steps, '');
  assert.equal(focusSection(section, { row: 'Missing' }), section, 'an unknown name keeps the section');
  const strip = (id: string): string => `<li><a class="md-try-link" href="#/tool/${id}?x=1"><img src="/info/shots/${id}.svg" alt=""></a></li>`;
  const events = `<ul class="md-try">${strip('design')}${strip('ticket')}</ul><ul class="md-try">${strip('certificate')}</ul>`;
  assert.match(answerCard(focusSection(events, { tool: 'certificate' })).picture, /certificate\.svg/);
});

test('a warning stays with the lead', () => {
  const card = answerCard('<p>Clear all data removes your work.</p><p>More.</p><aside class="doc-note doc-note--warning"><p>Save a copy first.</p></aside>');
  assert.equal(text(card.warning), 'Save a copy first.');
  assert.ok(!card.rest.includes('Save a copy'));
});

test('a sentence that introduces the list stays with the list', () => {
  const card = answerCard('<p>History has every version.</p><p>To open one:</p><ol><li>Open History.</li></ol>');
  assert.equal(text(card.lead), 'History has every version.');
  assert.equal(text(card.steps), 'To open one:Open History.');
});

test('a section that is only a table shows the table', () => {
  const card = answerCard('<div class="table-wrap"><table><tr><td>PNG</td></tr></table></div>');
  assert.equal(card.lead, '');
  assert.equal(text(card.steps), 'PNG');
  assert.equal(card.rest, '');
  const drawn = answerCard(`<div class="table-wrap"><table><tr><td>PNG</td></tr></table></div><p>${SHOT}</p>`);
  assert.equal(text(drawn.steps), 'PNG', 'also beside a picture');
});

test('the link that captions a picture is the button and not a line of text', () => {
  const card = answerCard(`<p>Words.</p><p>${SHOT}<a class="shot-try" href="#/tool/chart">Try it in the app</a></p>`);
  assert.equal(card.tryHref, '#/tool/chart');
  assert.equal(card.rest, '');
});

test('an example strip gives one example as the picture', () => {
  const example = (id: string): string => `<li style="--r:0.8"><a class="md-try-link" href="#/tool/${id}?z=1"><span class="md-try-pic"><img src="/info/examples/${id}.svg" alt=""></span><span class="md-try-name">${id}</span></a></li>`;
  const card = answerCard(`<p>Words.</p><ul class="md-try">${example('chart')}${example('design')}</ul>`);
  assert.match(card.picture, /^<ul class="md-try"><li style="--r:0\.8">.*chart.*<\/ul>$/);
  assert.equal(card.tryHref, '', 'the picture is its own link');
  assert.equal(card.steps, '', 'a strip is not a list of steps');
  assert.equal(text(card.rest), 'design');
  assert.equal(answerCard(`<p>Words.</p><ul class="md-try">${example('chart')}</ul>`).rest, '');
});

test('mascots and pictures in a set are not the answer picture', () => {
  assert.equal(answerCard('<p>Words.</p><figure class="docs-figure"><img src="/info/mascots/koala.svg"></figure>').picture, '');
  assert.match(answerCard(`<p>Words.</p><div class="md-pictures">${SHOT}${SHOT}</div>`).picture, /shots\/a\.svg/);
});
