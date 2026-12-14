// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOKEN_EXT } from '@lolly/engine';
import { walkSwatches } from '../brand-doc.ts';
import { assignRole, readRoles } from './roles.ts';
import { changePaletteGroup, groupName, orderGroups, paletteGroupOrder, paletteGroups, carryPaletteGroups } from './palette-groups.ts';
import { freshGroupName, groupOntoSwatch, moveSwatches, nudgeGroup, placeKeys, reorderGroups } from './palette-moves.ts';
import { orderPalette, paletteOrder } from './palette-order.ts';

const doc = (): Record<string, unknown> => ({
  base: { color: { $type: 'color',
    spectrum: {
      apple: { $value: '#50c369', $description: 'Apple' },
      reef: { $value: '#25c2c2', $description: 'Reef' },
      honey: { $value: '#fac044', $description: 'Honey' },
    },
    custom: {
      ink: { $value: '#09141a', $description: 'Ink' },
      paper: { $value: '#ffffff', $description: 'Paper' },
    },
  } },
  light: { color: { $type: 'color', semantic: { primary: { $value: '{color.spectrum.apple}' } } } },
  dark: { color: { $type: 'color', semantic: { primary: { $value: '{color.spectrum.reef}' } } } },
});

const tiles = (d: unknown) => walkSwatches(d, 'light').filter(s => s.kind !== 'semantic');
const keys = (d: unknown): string[] => tiles(d).map(s => s.key);
/** What the palette draws: each heading with its tiles in stored order. */
const drawn = (d: unknown): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const s of orderPalette(tiles(d), paletteOrder(d))) {
    const name = groupName(s.group);
    out[name] = [...(out[name] ?? []), s.key.replace('color.', '')];
  }
  return out;
};
const values = (d: unknown): string => JSON.stringify(walkSwatches(d, 'light').map(s => [s.key, s.raw, s.path.join('.')]));
const K = (name: string): string => `color.${name}`;

test('placeKeys sets carried keys down together, in the order they had on screen', () => {
  assert.deepEqual(placeKeys(['a', 'b', 'c', 'd'], ['a'], 'd'), ['b', 'c', 'a', 'd']);
  assert.deepEqual(placeKeys(['a', 'b', 'c', 'd'], ['d', 'b'], 'a'), ['b', 'd', 'a', 'c'], 'reading order, not pick order');
  assert.deepEqual(placeKeys(['a', 'b', 'c'], ['a'], null), ['b', 'c', 'a'], 'null is the end');
  assert.deepEqual(placeKeys(['a', 'b', 'c'], ['b'], 'gone'), ['a', 'c', 'b'], 'an unknown neighbour is the end');
});

test('a reorder within a heading changes the order and nothing else', () => {
  const d = doc(), before = values(d);
  assert.ok(moveSwatches(d, tiles(d), { moved: [K('spectrum.apple')], before: null, display: keys(d).filter(k => k.includes('spectrum')).concat(keys(d).filter(k => k.includes('custom'))) }));
  assert.deepEqual(drawn(d).Spectrum, ['spectrum.reef', 'spectrum.honey', 'spectrum.apple']);
  assert.deepEqual(drawn(d).Custom, ['custom.ink', 'custom.paper']);
  assert.equal(values(d), before, 'every key, value and path is as it was');
});

test('a move to another heading files the tile there and keeps its token', () => {
  const d = doc(), before = values(d);
  moveSwatches(d, tiles(d), { moved: [K('spectrum.reef')], group: 'Custom', before: K('custom.paper'), display: keys(d) });
  assert.deepEqual(drawn(d), { Spectrum: ['spectrum.apple', 'spectrum.honey'], Custom: ['custom.ink', 'spectrum.reef', 'custom.paper'] });
  assert.equal(values(d), before, 'the token key, value and path did not move');
  assert.equal((d.dark as { color: { semantic: { primary: { $value: string } } } }).color.semantic.primary.$value, '{color.spectrum.reef}', 'a role that points at it still does');
});

test('a selection travels together and lands in reading order', () => {
  const d = doc();
  moveSwatches(d, tiles(d), { moved: [K('custom.paper'), K('spectrum.apple')], group: 'Spectrum', before: K('spectrum.honey'), display: keys(d) });
  assert.deepEqual(drawn(d), { Spectrum: ['spectrum.reef', 'spectrum.apple', 'custom.paper', 'spectrum.honey'], Custom: ['custom.ink'] });
});

test('one swatch set down on another makes a group of the two where the second stood', () => {
  const d = doc(), before = values(d);
  const name = groupOntoSwatch(d, tiles(d), { moved: [K('custom.ink')], onto: K('spectrum.reef'), display: keys(d), name: 'Group', headings: ['Spectrum', 'Custom'] });
  assert.equal(name, 'Group');
  assert.deepEqual(paletteGroups(d), ['Group']);
  assert.deepEqual(drawn(d), { Spectrum: ['spectrum.apple', 'spectrum.honey'], Group: ['spectrum.reef', 'custom.ink'], Custom: ['custom.paper'] });
  assert.equal(values(d), before);
  const again = groupOntoSwatch(d, tiles(d), { moved: [K('spectrum.apple')], onto: K('spectrum.honey'), display: keys(d), name: 'Group', headings: ['Spectrum', 'Custom', 'Group'] });
  assert.equal(again, 'Group 2', 'a second group gets a name of its own');
  assert.equal(groupOntoSwatch(d, tiles(d), { moved: [K('custom.paper')], onto: K('custom.paper'), display: keys(d), name: 'Group' }), null, 'a swatch on itself is nothing');
});

test('carried out of a group, a swatch goes back to the heading its token implies', () => {
  const d = doc();
  groupOntoSwatch(d, tiles(d), { moved: [K('custom.ink')], onto: K('spectrum.reef'), display: keys(d), name: 'Warm' });
  moveSwatches(d, tiles(d), { moved: [K('custom.ink')], group: null, before: null, display: keys(d) });
  assert.deepEqual(drawn(d).Custom?.slice().sort(), ['custom.ink', 'custom.paper']);
  assert.deepEqual(drawn(d).Warm, ['spectrum.reef']);
  assert.deepEqual(paletteGroups(d), ['Warm'], 'the group stays, with what is left in it');
});

test('role assignments travel with a swatch through every move', () => {
  const d = doc();
  assignRole(d, 'primary', K('custom.ink'), 'light');
  const roles = JSON.stringify(readRoles(d, 'light'));
  moveSwatches(d, tiles(d), { moved: [K('custom.ink')], group: 'Spectrum', before: K('spectrum.apple'), display: keys(d) });
  groupOntoSwatch(d, tiles(d), { moved: [K('custom.ink')], onto: K('spectrum.honey'), display: keys(d), name: 'Group' });
  moveSwatches(d, tiles(d), { moved: [K('custom.ink')], group: null, before: null, display: keys(d) });
  assert.equal(JSON.stringify(readRoles(d, 'light')), roles);
});

test('headings reorder, step by step or all at once, and a rename keeps the place', () => {
  const d = doc();
  groupOntoSwatch(d, tiles(d), { moved: [K('custom.ink')], onto: K('spectrum.reef'), display: keys(d), name: 'Warm' });
  const names = ['Warm', 'Spectrum', 'Custom'];
  assert.ok(nudgeGroup(d, names, 'Warm', 1));
  assert.deepEqual(paletteGroupOrder(d), ['Spectrum', 'Warm', 'Custom']);
  assert.equal(nudgeGroup(d, paletteGroupOrder(d), 'Spectrum', -1), false, 'the first heading cannot go earlier');
  reorderGroups(d, ['Custom', 'Warm', 'Spectrum']);
  assert.deepEqual(orderGroups(['Spectrum', 'New', 'Warm', 'Custom'], n => n, paletteGroupOrder(d)), ['Custom', 'Warm', 'Spectrum', 'New'], 'a heading the list does not name follows the rest');
  changePaletteGroup(d, 'Warm', 'Sunset');
  assert.deepEqual(paletteGroupOrder(d), ['Custom', 'Sunset', 'Spectrum']);
  changePaletteGroup(d, 'Sunset', null);
  assert.deepEqual(paletteGroupOrder(d), ['Custom', 'Spectrum'], 'an ungrouped heading leaves the order');
});

test('a shade rebuild carries the heading order with the groups', () => {
  const from = doc(), to = doc();
  groupOntoSwatch(from, tiles(from), { moved: [K('custom.ink')], onto: K('spectrum.reef'), display: keys(from), name: 'Warm' });
  reorderGroups(from, ['Spectrum', 'Warm', 'Custom']);
  carryPaletteGroups(from, to);
  assert.deepEqual(paletteGroupOrder(to), ['Spectrum', 'Warm', 'Custom']);
  assert.deepEqual(drawn(to).Warm, ['spectrum.reef', 'custom.ink']);
});

test('freshGroupName avoids every heading on screen, whatever its case', () => {
  assert.equal(freshGroupName([], 'Group'), 'Group');
  assert.equal(freshGroupName(['group', 'Group 2'], 'Group'), 'Group 3');
});

test('the moves write only the display keys of the vendor extension', () => {
  const d = doc();
  groupOntoSwatch(d, tiles(d), { moved: [K('custom.ink')], onto: K('spectrum.reef'), display: keys(d), name: 'Warm' });
  reorderGroups(d, ['Warm', 'Spectrum']);
  const vendor = (d.$extensions as Record<string, Record<string, unknown>>)[TOKEN_EXT]!;
  assert.deepEqual(Object.keys(vendor).sort(), ['paletteGroupOrder', 'paletteGroups', 'paletteOrder']);
});

test('a move to another heading stores the heading order on screen, so no heading changes place', () => {
  const d = doc();
  const headings = Object.keys(drawn(d));
  assert.ok(headings.length >= 2);
  const [from, to] = headings as [string, string];
  const first = tiles(d).find(s => groupName(s.group) === from)!;
  // The first colour under a heading leaves for the next heading.
  moveSwatches(d, tiles(d), { moved: [first.key], group: to, before: null, display: keys(d), headings });
  assert.deepEqual(paletteGroupOrder(d), headings);
  // A reorder inside one heading does not touch the stored heading order.
  const e = doc();
  moveSwatches(e, tiles(e), { moved: [keys(e)[0]!], before: null, display: keys(e), headings });
  assert.deepEqual(paletteGroupOrder(e), []);
});

test('a group made by one swatch set down on another goes first, ahead of the headings on screen', () => {
  const d = doc();
  const headings = Object.keys(drawn(d));
  const [a, b] = keys(d) as [string, string];
  const name = groupOntoSwatch(d, tiles(d), { moved: [a], onto: b, display: keys(d), name: 'Group', headings });
  assert.equal(name, 'Group');
  assert.deepEqual(paletteGroupOrder(d), ['Group', ...headings]);
});
