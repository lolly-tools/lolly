// SPDX-License-Identifier: MPL-2.0
/**
 * The pure interface room model (engine/src/interface-room.ts, plan 384 and plan 379 M7):
 * deriving a room from a design system's ground and ink, walking a failing ink in place
 * of dropping the theme, keeping every pair as structured check data and surfacing a
 * stated room's findings in `designBrief`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { apcaContrast } from '../engine/src/color-tools.ts';
import { contrastRatio, hexToOklch } from '../engine/src/brand-derive.ts';
import { designBrief } from '../engine/src/design-brief.ts';
import {
  DERIVED_PAGE_BAND_REACH, DERIVED_PAGE_MAX_CHROMA, ROOM_BANDS, ROOM_TEXT_RATIO,
  checkRoom, deriveRoom, derivedPage, interfaceRoomOf, readInterfaceRoom, roomFindings, roomRowSentence, walkInk,
} from '../engine/src/interface-room.ts';

const lc = (text: string, ground: string): number => Math.abs(apcaContrast(text, ground));
const fixture = (slug: string): unknown =>
  JSON.parse(readFileSync(new URL(`./fixtures/interface-rooms/${slug}.json`, import.meta.url), 'utf8'));

test('derivedPage keeps the surface hue, clamps lightness for derived surfaces and caps chroma at 0.02', () => {
  assert.equal(DERIVED_PAGE_MAX_CHROMA, 0.02);
  assert.equal(DERIVED_PAGE_BAND_REACH, 0.1);
  // A vivid orange in the light band loses its saturation and keeps its hue.
  const vivid = derivedPage('light', '#ffe0b2')!;
  assert.ok(vivid);
  assert.ok(hexToOklch(vivid)!.c <= 0.022);
  assert.ok(Math.abs(hexToOklch(vivid)!.h - hexToOklch('#ffe0b2')!.h) < 5);
  // A dark surface near 0.29 is clamped so its derived hover surface stays inside 0 to 0.4.
  const deep = derivedPage('dark', '#0c322c')!;
  const room = deriveRoom('dark', { page: deep })!;
  const checked = checkRoom('dark', room, { lc });
  assert.equal(checked.outcome, 'applied');
  // A surface more than 0.1 outside the band leaves the theme in Lolly's own room.
  assert.equal(derivedPage('dark', '#ffffff'), null);
  assert.equal(derivedPage('light', '#111111'), null);
  // Within 0.1 of the band edge, the surface clamps in.
  const near = derivedPage('light', '#cfcfcf');
  assert.ok(near && hexToOklch(near)!.l >= ROOM_BANDS.light[0]);
});

test('walkInk holds hue and chroma and moves lightness only until every ground clears 4.5 to 1', () => {
  const grounds = ['#fcfaf6', '#f9f7f3', '#f1efeb', '#eceae6'];
  assert.equal(walkInk('#2e2318', grounds), '#2e2318', 'an ink that reads stays as stated');
  const walked = walkInk('#8a7660', grounds)!;
  assert.ok(walked && walked !== '#8a7660');
  for (const g of grounds) assert.ok(contrastRatio(walked, g) >= ROOM_TEXT_RATIO, `${walked} on ${g}`);
  assert.ok(Math.abs(hexToOklch(walked)!.h - hexToOklch('#8a7660')!.h) < 4);
});

test('checkRoom returns every pair as data and walks a failing ink instead of dropping the room', () => {
  const room = deriveRoom('dark', { page: '#09141a', 'muted-ink': '#7d8590' })!;
  const reading = readInterfaceRoom('dark', { chrome: { page: '#09141a', 'muted-ink': '#7d8590' } }, { lc })!;
  assert.equal(reading.source, 'stated');
  assert.equal(reading.outcome, 'repaired');
  assert.ok(reading.room?.mutedInk && reading.room.mutedInk !== '#7d8590');
  const mutedRow = reading.rows.find((r) => r.ink === 'muted-ink' && r.ground === 'muted')!;
  assert.deepEqual(Object.keys(mutedRow), ['theme', 'ink', 'ground', 'stated', 'measured', 'needed', 'outcome', 'used']);
  assert.equal(mutedRow.theme, 'dark');
  assert.equal(mutedRow.stated, '#7d8590');
  assert.equal(mutedRow.needed, 4.5);
  assert.equal(mutedRow.outcome, 'repaired');
  assert.equal(mutedRow.used, reading.room!.mutedInk);
  assert.match(roomRowSentence(mutedRow), /^Dark look: the muted ink #7d8590 reads [\d.]+ to 1 on the muted surface, under 4\.5 to 1\. The app uses #[0-9a-f]{6} instead\.$/);
  assert.equal(roomFindings(reading).length, 1);
  assert.ok(room);
});

test('the four invented interface room fixtures resolve cleanly in both looks', () => {
  for (const slug of ['warm-paper', 'dark-first', 'square-flat', 'bright-lead']) {
    const report = interfaceRoomOf(fixture(slug), { lc });
    assert.deepEqual(report.issues, [], `${slug} has no stated room warnings`);
    assert.deepEqual(report.rooms.map((r) => r.theme), ['light', 'dark'], slug);
    for (const r of report.rooms) {
      assert.equal(r.source, 'derived', slug);
      assert.ok(r.room, `${slug} ${r.theme} applies`);
    }
  }
});

test('designBrief adds interface.room only when a stated room is repaired or refused', () => {
  assert.equal(Object.hasOwn(designBrief(fixture('warm-paper')), 'interface'), false, 'a derived room adds no key');
  const doc = {
    $metadata: { tokenSetOrder: ['base', 'light', 'dark'] },
    $themes: [
      { name: 'light', selectedTokenSets: { base: 'enabled', light: 'enabled' } },
      { name: 'dark', selectedTokenSets: { base: 'enabled', dark: 'enabled' } },
    ],
    base: {},
    light: { color: { $type: 'color', chrome: { page: { $value: '#fcfaf6' }, 'muted-ink': { $value: '#8a8a8a' } } } },
    dark: { color: { $type: 'color', chrome: { page: { $value: '#fcfaf6' } } } },
  };
  const brief = designBrief(doc);
  assert.ok(brief.interface?.room);
  assert.equal(brief.interface.room.issues.length, 2);
  assert.match(brief.interface.room.issues[0]!, /^Light look: the muted ink #8a8a8a reads .* The app uses #[0-9a-f]{6} instead\.$/);
  assert.match(brief.interface.room.issues[1]!, /^Dark look: the page #fcfaf6 is too light for this look .* The app keeps its own room in this look\.$/);
});

test('only plain white or black without an app page takes a colourway tint', () => {
  const light = (surface: string, colourwayAccent?: string) =>
    readInterfaceRoom('light', { chrome: {}, semantic: { surface }, colourwayAccent })?.room;
  assert.equal(light('#ffffff')?.page, '#ffffff');
  assert.equal(light('#ffffff', '#111111')?.page, '#ffffff');
  assert.equal(light('#ffffff', '#30ba78')?.page, '#eef9f2');
  assert.equal(light('#ffffff', '#30ba78')?.raised, '#ffffff');
  assert.equal(light('#ffffff', '#2453ff')?.page, '#f4f6f9');
  assert.equal(light('#ffffff', '#da1889')?.page, '#fff2f1');
  assert.deepEqual(light('#f5ecdc', '#2453ff'), light('#f5ecdc'));
  assert.equal(light('#000000', '#30ba78'), undefined);
  const semantic = { surface: '#000000' };
  const colourwayAccent = '#30ba78';
  const dark = readInterfaceRoom('dark', { chrome: {}, semantic, colourwayAccent });
  assert.ok(dark?.room && dark.room.page !== '#000000');
  assert.equal(readInterfaceRoom('dark', { chrome: { page: '#000000' }, semantic, colourwayAccent })?.room?.page, '#000000');
});
