// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTextReport, textReportLines, textReportMissingFiles, textReportStandInLines, textReportWithStandIns } from '../engine/src/export-text-report.ts';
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

test('a stand-in a font row gives is said once for each pair and is never a missing file', () => {
  const sink = createTextReport('outline');
  const arial = { face: { family: 'Arial' }, standIn: 'Harbour Sans' };
  recordTextEmission(sink, 'Arial, sans-serif', 'outlined', arial);
  recordTextEmission(sink, '"Arial"', 'outlined', arial);
  recordTextEmission(sink, 'Arial', 'embedded', arial);
  // Live text gives Arial in the file, and the reader's machine draws the words.
  recordTextEmission(sink, 'Arial', 'live', arial);
  // A stand-in for a later family in the stack still means the first family had no file.
  recordTextEmission(sink, 'Absent, Arial', 'outlined', { ...arial, reportWhy: 'no-file' });
  const report = sink.report();
  assert.deepEqual(report.faces, [
    { asked: 'Absent', drawn: 'Harbour Sans', how: 'stand-in', why: 'no-file', runs: 1 },
    { asked: 'Arial', drawn: 'Arial', how: 'live', runs: 1 },
    { asked: 'Arial', drawn: 'Harbour Sans', how: 'embedded', runs: 1 },
    { asked: 'Arial', drawn: 'Harbour Sans', how: 'outlined', runs: 2 },
  ]);
  assert.deepEqual(textReportStandInLines(report), ['Arial is drawn with Harbour Sans, the stand-in this design system gives.']);
  assert.deepEqual(textReportLines(report), [
    'Arial is drawn with Harbour Sans, the stand-in this design system gives.',
    'Absent has no font file in this design system. 1 line was drawn in Harbour Sans.',
  ]);
  assert.deepEqual(textReportMissingFiles(report).map(face => face.asked), ['Absent'], 'a strict run refuses only the family with no file at all');
  // A stand-in from a shared root is one Lolly supplies, and the notice says so.
  assert.deepEqual(textReportStandInLines(report, asked => asked === 'Arial'), ['Arial is drawn with Harbour Sans, a stand-in Lolly supplies.']);
  assert.equal(textReportLines(report, () => true)[0], 'Arial is drawn with Harbour Sans, a stand-in Lolly supplies.');
});

test('a report that names the asked family as the one that drew takes the stand-in the host gives', () => {
  const sink = createTextReport('outline');
  sink.add({ asked: 'Arial', drawn: 'Arial', how: 'outlined' }, 3);
  sink.add({ asked: 'Northwind', drawn: 'Northwind', how: 'outlined' });
  sink.add({ asked: 'Arial', drawn: 'Arial', how: 'pictured' });
  sink.add({ asked: 'Arial', drawn: 'Arial', how: 'live' });
  sink.add({ asked: 'Absent', drawn: 'Northwind', how: 'stand-in', why: 'no-file' });
  const named = textReportWithStandIns(sink.report(), family => family === 'Arial' ? 'Harbour Sans' : undefined);
  assert.deepEqual(named.faces, [
    { asked: 'Absent', drawn: 'Northwind', how: 'stand-in', why: 'no-file', runs: 1 },
    { asked: 'Arial', drawn: 'Arial', how: 'live', runs: 1 },
    { asked: 'Arial', drawn: 'Arial', how: 'pictured', runs: 1 },
    { asked: 'Arial', drawn: 'Harbour Sans', how: 'outlined', runs: 3 },
    { asked: 'Northwind', drawn: 'Northwind', how: 'outlined', runs: 1 },
  ]);
  assert.deepEqual(textReportWithStandIns(sink.report(), () => undefined), sink.report(), 'a host with no stand-in changes nothing');
});
