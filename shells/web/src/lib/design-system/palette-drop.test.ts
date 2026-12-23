// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="row"></div></body></html>');
globalThis.document = dom.window.document;
const { COLOUR_ENTRIES_EVENT, mountAddColor } = await import('./add-color.ts');
type Entry = import('./add-color.ts').ColorEntry;

test('colours from a palette file are reviewed under their names and added with their inks', () => {
  const el = dom.window.document.querySelector<HTMLElement>('#row')!;
  const added: Entry[][] = [];
  const off = mountAddColor(el, { t: (s, p) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(p?.[k])), onAdd: list => { added.push(list); } });
  const send = (found: Entry[], filename = 'brand.ase'): void => { el.dispatchEvent(new dom.window.CustomEvent(COLOUR_ENTRIES_EVENT, { detail: { found, filename } })); };

  send([{ value: '#ff0000', hex: '#ff0000', name: 'Signal <b>', spot: 'PMS 1' }, { value: '#00ff00', hex: '#00ff00', name: 'Leaf' }]);
  assert.deepEqual([...el.querySelectorAll('.ds-addc-chip-v')].map(n => n.textContent), ['Signal <b>', 'Leaf']);
  assert.equal(added.length, 0, 'nothing is added until asked');
  el.querySelector<HTMLButtonElement>('[data-ds-addc-all]')!.click();
  assert.deepEqual(added[0]!.map(e => [e.name, e.spot]), [['Signal <b>', 'PMS 1'], ['Leaf', undefined]]);

  send([], 'empty.gpl');
  assert.equal(el.querySelector('[data-ds-addc-hint]')!.textContent, 'No colours found in empty.gpl.');
  off();
});
