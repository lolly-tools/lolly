// SPDX-License-Identifier: MPL-2.0
/** The New slide chooser with a description in its search field (plan 442). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { SlideMasterV1 } from '@lolly-tools/core';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://lolly.test/' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, DOMParser: dom.window.DOMParser });
const master = (JSON.parse(readFileSync(new URL('../../../../brands/lolly-demo/catalog/assets/lolly/slides/masters.json', import.meta.url), 'utf8')) as { masters: SlideMasterV1[] }).masters[0]!;
const { buildLayoutChooser } = await import('./slide-structures-ui.ts');
const { describedLayouts, readDescription } = await import('./described-slide.ts');

function chooser() {
  const picked: [string, string | undefined][] = [];
  const made = buildLayoutChooser({ master, draw: () => '<svg xmlns="http://www.w3.org/2000/svg"/>', onDescribed: (words, wanted) => describedLayouts(words, master, wanted), onPick: (id, words) => picked.push([id, words]) });
  document.body.replaceChildren(made.root);
  const field = made.root.querySelector('input')!;
  const type = (words: string) => { field.value = words; field.dispatchEvent(new dom.window.Event('input')); };
  const enter = () => field.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter' }));
  return { made, picked, type, enter, ids: () => made.tiles().map((tile) => tile.dataset.layout), captions: () => [...made.root.querySelectorAll('.arch-cap')].map((c) => c.textContent) };
}

test('words that match no layout are read as the slide, and Enter takes the best', () => {
  const c = chooser(), words = 'Three reasons to choose us: fair prices, local growers, no waste';
  c.type(words);
  assert.equal(c.ids()[0], 'columns-3');
  assert.deepEqual(c.captions(), []);
  c.enter();
  assert.deepEqual(c.picked, [['columns-3', words]]);
});

test("a layout's name still finds the layout, with no words to fill in", () => {
  const c = chooser();
  c.type('timeline');
  assert.ok(c.ids().includes('timeline'));
  c.made.tiles()[0]!.click();
  assert.equal(c.picked[0]![1], undefined);
});

test('what the rules leave goes to a model the system has, marked, and only for the words still typed', async () => {
  const asked: string[] = [];
  Object.assign(globalThis, { __LOLLY_OS_AI__: { routeIntent: async (prompt: string) => { asked.push(prompt); return { kind: 'text', title: 'Heat pumps', text: 'They move heat into a home.', items: [], pictures: 0 }; } } });
  const c = chooser(), words = 'Explain what a heat pump does in one short paragraph';
  c.type('Explain what a heat pump');
  c.type(words);
  assert.deepEqual(c.ids(), []);
  await new Promise((r) => setTimeout(r, 900));
  assert.equal(asked.length, 1);
  assert.equal(c.ids()[0], 'content');
  assert.ok(c.captions().every((one) => one === 'AI') && c.captions().length > 0);
  assert.equal((await readDescription(words))?.title, 'Heat pumps');
  Reflect.deleteProperty(globalThis, '__LOLLY_OS_AI__');
});

test('a picture layout is picked as itself, not as the tile it is folded into', () => {
  const c = chooser();
  c.type('Three photos of the garden in a row');
  c.enter();
  assert.equal(c.picked[0]![0], 'images-3');
});

test('clearing the field or closing the chooser asks no model', async () => {
  let asked = 0;
  Object.assign(globalThis, { __LOLLY_OS_AI__: { routeIntent: async () => { asked += 1; return null; } } });
  const c = chooser();
  c.type('Explain how a tide mill works to a child');
  c.type('');
  await new Promise((r) => setTimeout(r, 800));
  c.type('Explain why the sea is salty to a child');
  c.made.root.remove();
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(asked, 0);
  Reflect.deleteProperty(globalThis, '__LOLLY_OS_AI__');
});
