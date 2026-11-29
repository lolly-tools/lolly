// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTextReport, textReportLines } from '../engine/src/export-text-report.ts';
import { recordTextEmission } from '../packages/node-shell/src/text-report-emission.ts';
import { rememberTextFaces } from '../packages/node-shell/src/text-report-facts.ts';

test('face reports count, sort and stay identical in any emission order', () => {
  const decisions = [
    { asked: 'Northwind', drawn: 'Northwind', how: 'outlined' as const },
    { asked: 'Absent', drawn: 'Northwind', how: 'stand-in' as const, why: 'no-file' as const },
    { asked: 'Northwind', drawn: 'Northwind', how: 'embedded' as const },
  ];
  const a = createTextReport('embed'), b = createTextReport('embed');
  for (const f of [...decisions, ...decisions]) a.add(f);
  for (const f of [...decisions, ...decisions].reverse()) b.add(f);
  assert.equal(JSON.stringify(a.report()), JSON.stringify(b.report()));
  assert.deepEqual(a.report(), { textReport: 1, mode: 'embed', hiddenText: false, tagged: false,
    faces: [ { ...decisions[1], runs: 2 }, { ...decisions[2], runs: 2 }, { ...decisions[0], runs: 2 } ] });
  assert.deepEqual(textReportLines(a.report()), ['Absent has no font file in this design system. 2 lines were drawn in Northwind.']);
  const snapshot = a.report(); snapshot.faces[0]!.runs = 100;
  assert.equal(a.report().faces[0]!.runs, 2);
});

test('only families used by the shaper count, with one count per family per line', () => {
  const sink = createTextReport('outline');
  const font = { face: { family: 'Northwind' }, fallbacks: [{ face: { family: 'Harbour' } }, { face: { family: 'Unused' } }] };
  recordTextEmission(sink, 'Northwind, Harbour, Unused', 'outlined', font, rememberTextFaces({}, new Set([0, 1])));
  recordTextEmission(sink, 'Northwind, Harbour, Unused', 'outlined', font, rememberTextFaces({}, new Set([0])));
  assert.deepEqual(sink.report().faces, [
    { asked: 'Northwind', drawn: 'Harbour', how: 'stand-in', why: 'no-glyph', runs: 1 },
    { asked: 'Northwind', drawn: 'Northwind', how: 'outlined', runs: 2 },
  ]);
});

test('live and pictured text keep their emitted family; an outlined later family is a stand-in', () => {
  const sink = createTextReport('live');
  recordTextEmission(sink, 'Absent, Northwind', 'live');
  recordTextEmission(sink, 'Absent, Northwind', 'pictured');
  recordTextEmission(sink, 'Absent, Northwind', 'outlined', { face: { family: 'Northwind' } });
  assert.deepEqual(sink.report().faces.map(f => f.how), ['live', 'pictured', 'stand-in']);
});

test('a face that lacks a character is reported in its own words, and only a missing file counts as missing', async () => {
  const { textReportMissingFiles } = await import('../engine/src/export-text-report.ts');
  const report = createTextReport('outline');
  report.add({ asked: 'Lolly Sans', drawn: 'Harbour Arabic', how: 'stand-in', why: 'no-glyph' });
  report.add({ asked: 'Absent', drawn: 'Lolly Sans', how: 'stand-in', why: 'no-file' }, 3);
  report.add({ asked: 'Lolly Sans', drawn: 'Lolly Sans', how: 'outlined' }, 9);
  const built = report.report();
  assert.deepEqual(textReportLines(built), [
    'Absent has no font file in this design system. 3 lines were drawn in Lolly Sans.',
    'Lolly Sans does not have every character this line uses. 1 line was drawn in Harbour Arabic.',
  ]);
  assert.deepEqual(textReportMissingFiles(built).map(face => face.asked), ['Absent'], 'a second script drawn by the next face is not a missing file');
  const plural = createTextReport('outline');
  plural.add({ asked: 'Lolly Sans', drawn: 'Harbour Arabic', how: 'stand-in', why: 'no-glyph' }, 2);
  assert.deepEqual(textReportLines(plural.report()), ['Lolly Sans does not have every character these lines use. 2 lines were drawn in Harbour Arabic.']);
  assert.deepEqual(textReportMissingFiles(plural.report()), []);
});
