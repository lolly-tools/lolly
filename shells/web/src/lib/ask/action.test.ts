// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html>', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
(dom.window as unknown as { __toolIndex: unknown }).__toolIndex = { tools: [{ id: 'chart', name: 'Chart' }, { id: 'design', name: 'Design' }] };
globalThis.fetch = async () => new Response(JSON.stringify({ version: 1, tools: {} }));
const { answerAction, exampleHref } = await import('./action.ts');

const rec = { p: 'create/chart', a: '' };
const question = { q: 'q', open: 'create/chart', ask: [] };

test('a place, then the listed tool, then the section link', async () => {
  assert.deepEqual(await answerAction(rec, { ...question, place: { href: '#/p', label: 'Projects' } }, '#/tool/chart'), { href: '#/p', label: 'Open Projects' });
  assert.equal((await answerAction(rec, { ...question, tool: 'design' }, '#/tool/chart'))?.label, 'Open Design');
  assert.deepEqual(await answerAction(rec, null, '#/tool/chart?x=1'), { href: '#/tool/chart?x=1', label: 'Open Chart', tool: 'chart' });
  assert.equal(await answerAction(rec, null, ''), null);
});

test('a tool the catalogue does not have is never offered', async () => {
  assert.equal(await answerAction(rec, { ...question, tool: 'missing' }, '#/tool/missing'), null);
});

test('a listed question without a tool has no button, and a tool may open in one mode', async () => {
  assert.equal(await answerAction(rec, question, '#/tool/chart?x=1'), null);
  assert.equal((await answerAction(rec, { ...question, tool: 'chart?mode=scan' }, '', '#/tool/chart?x=1'))?.href, '#/tool/chart?mode=scan');
});

test('the button opens the example the answer shows, when it is the same tool', async () => {
  const picture = '<ul class="md-try"><li><a class="md-try-link" href="#/tool/design?z=1&amp;ds=lolly">Poster</a></li></ul>';
  const example = exampleHref(picture);
  assert.equal(example, '#/tool/design?z=1&ds=lolly');
  assert.equal((await answerAction(rec, { ...question, tool: 'design' }, '', example))?.href, example);
  assert.equal((await answerAction(rec, { ...question, tool: 'chart' }, '', example))?.href, '#/tool/chart');
  assert.equal(exampleHref('<span class="shot"><img src="/info/shots/a.svg"></span>'), '');
});
