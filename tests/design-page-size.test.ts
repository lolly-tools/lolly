// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { designExportSizeNote, designHasTimeline, designPageExportSize, designPaperSizeFindings } from '../engine/src/design-page-size.ts';
import { parseDimension, toPixels } from '../engine/src/units.ts';

const frame = (w: number, h: number) => [{ id: 'page', kind: 'frame', name: 'Lolly Demo', w, h }];

test('paper-size notes cover every paper, density, orientation and one-pixel tolerance', () => {
  const papers: [string, number, number][] = [['A6', 105, 148], ['A5', 148, 210], ['A4', 210, 297], ['A3', 297, 420], ['A2', 420, 594], ['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6], ['85 by 55 mm card', 85, 55]];
  for (const [name, w, h] of papers) for (const dpi of [150, 200, 300]) for (const [a, b] of [[w, h], [h, w]]) {
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      const notes = designPaperSizeFindings(frame(Math.round(a! / 25.4 * dpi) + dx, Math.round(b! / 25.4 * dpi) + dy));
      assert.equal(notes.length, 1, `${name}, ${dpi}, ${a}x${b}, ${dx}, ${dy}`);
      assert.equal(notes[0]!.severity, 'info');
      assert.match(notes[0]!.message, /For .+ set the document unit to mm\./);
      // A4 at 300 DPI and A2 at 150 DPI have the same pixels; the first matching size is reported.
    }
  }
  assert.equal(designPaperSizeFindings(frame(1240, 1754))[0]!.message, 'This page is 1240 by 1754 px, which prints 328 by 464 mm. For A4 set the document unit to mm.');
  for (const [w, h] of [[1920, 1080], [1080, 1080], [1243, 1754]]) assert.deepEqual(designPaperSizeFindings(frame(w!, h!)), []);
  for (const unit of ['mm', 'cm', 'in', 'pt']) assert.deepEqual(designPaperSizeFindings(frame(1240, 1754), unit), []);
});

test('physical stills use document DPI or the one-run override; pixels and vectors keep their dimensions', () => {
  for (const unit of ['mm', 'cm', 'in', 'pt']) for (const format of ['png', 'jpg', 'jpeg', 'webp']) {
    for (const [override, expected] of [[undefined, 300], [150, 150]] as const) {
      const out = designPageExportSize(793.7, 1122.52, { documentUnit: unit, documentDpi: 300 }, format, override);
      assert.equal(out.dpi, expected);
      assert.equal(toPixels(parseDimension(out.width)!, out.dpi), expected === 300 ? 2480 : 1240);
      assert.equal(toPixels(parseDimension(out.height)!, out.dpi), expected === 300 ? 3508 : 1754);
    }
  }
  for (const format of ['svg', 'pdf', 'pdf-cmyk']) assert.deepEqual(designPageExportSize(793.7, 1122.52, { documentUnit: 'mm' }, format), { width: 793.7, height: 1122.52 });
  assert.deepEqual(designPageExportSize(1200, 800, { documentUnit: 'px' }, 'png', 300), { width: 1200, height: 800 });
});

test('saved export size keys are compared but never become the artboard size', () => {
  const boxes = frame(793.7, 1122.52);
  assert.equal(designExportSizeNote({ documentUnit: 'mm', __export_width: 210, __export_height: 297, __export_unit: 'mm' }, boxes), null);
  for (const hints of [{ __export_width: 10 }, { __export_height: 10 }, { __export_unit: 'mm' }]) assert.match(designExportSizeNote(hints, boxes)!, /The artboard is the size;.*--width.*--s/);
  assert.equal(designExportSizeNote({}, boxes), null);
  assert.equal(designExportSizeNote({ __export_dpi: 600, __export_format: 'png' }, boxes), null);
  assert.equal(boxes[0]!.w, 793.7);
});

test('a document has a timeline when a shown layer has a start or sits on the sequence lane', () => {
  const board = { id: 'board', kind: 'frame', w: 1080, h: 1080 };
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'text', frame: 'board' }]), false, 'still layers only');
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'box', frame: 'board', lane: 'seq' }]), true, 'on the sequence lane');
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'text', frame: 'board', start: 0, dur: 5, lane: '' }]), true, 'a start of 0 is a start');
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'text', frame: 'board', start: '2.5' }]), true, 'a link carries numbers as text');
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'text', frame: 'board', start: '' }]), false, 'an empty start is no start');
  // A hidden or ignored layer does not make a timeline, as in Design's own template.
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'box', frame: 'board', lane: 'seq', hidden: true }]), false);
  assert.equal(designHasTimeline([board, { id: 'a', kind: 'box', frame: 'board', start: 1, ignored: 'true' }]), false);
  assert.equal(designHasTimeline(undefined), false);
});
