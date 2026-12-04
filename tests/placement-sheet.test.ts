// SPDX-License-Identifier: MPL-2.0
/** Plan 388 M8: Garment and object placement sheet templates. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import { stageDesignDocument } from '../engine/src/design-stage.ts';
import type { DesignStageOptions } from '../engine/src/design-stage.ts';
import { createDesignLayoutEvaluator } from '../engine/src/design-layout.ts';
import { createDesignLayoutMeasurer } from '../engine/src/design-layout-resources.ts';
import { measureDesignText, textMeasureSpecOfRow } from '../engine/src/design-text-measure.ts';
import { designBrief } from '../engine/src/design-brief.ts';
import { createNodeTextShaper, measureFontsFromBrief } from '../packages/node-shell/src/text-measure.ts';
import { loadLayoutKernel } from '../packages/node-shell/src/layout-kernel-node.ts';
import { readProfileBriefCatalog, readProfileTokenDocument } from '../packages/node-shell/src/design-brief.ts';
import { checkFile } from '../packages/node-shell/src/check.ts';

type Row = Record<string, unknown>;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TEMPLATES = join(ROOT, 'community', 'design', 'templates');

const shaper = createNodeTextShaper();
const demoProfile = { profile: 'lolly-demo', root: ROOT };
const demoBrief = designBrief(readProfileTokenDocument(demoProfile)!.doc, readProfileBriefCatalog(demoProfile));
const demoFonts = measureFontsFromBrief(demoBrief);
const demoEvaluate = createDesignLayoutEvaluator(
  await loadLayoutKernel(),
  createDesignLayoutMeasurer(shaper, demoFonts, 'placement-sheet-test', undefined, true),
);
const stageOptions: DesignStageOptions = {
  brief: demoBrief,
  layout: { evaluate: request => demoEvaluate(request.boxes, request.tracks) },
  measure: row => measureDesignText(textMeasureSpecOfRow(row, demoFonts), shaper),
};

const MM_PER_PX = 25.4 / 96;
const readTemplate = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(TEMPLATES, name), 'utf8'));
const rowOf = (rows: Row[], id: string): Row => {
  const hit = rows.find(r => r.id === id);
  assert.ok(hit, `missing layer "${id}"`);
  return hit;
};
const assertMm = (px: unknown, expectedMm: number, label: string): void => {
  const actualMm = Number(px) * MM_PER_PX;
  assert.ok(
    Math.abs(actualMm - expectedMm) < 0.05,
    `${label}: expected ${expectedMm} mm, got ${actualMm.toFixed(3)} mm (${px} px)`,
  );
};

const SHEETS: ResolvedSizeEntryV1[] = [
  { id: 'a4-landscape', width: 297, height: 210, unit: 'mm', dpi: 300 },
  { id: 'a4-portrait', width: 210, height: 297, unit: 'mm', dpi: 300 },
  { id: 'a3-landscape', width: 420, height: 297, unit: 'mm', dpi: 300 },
  { id: 'a3-portrait', width: 297, height: 420, unit: 'mm', dpi: 300 },
];

test('garment placement sheet holds exact millimetre zones across A4 and A3 and reflows views', async () => {
  const doc = readTemplate('placement-garment.json');
  const outlineWidths: Record<string, number> = {};

  for (const sheet of SHEETS) {
    const result = await stageDesignDocument(doc, sheet, stageOptions);
    assert.deepEqual(result.findings, [], `${sheet.id}: unexpected findings ${JSON.stringify(result.findings)}`);

    const frame = rowOf(result.rows, 'frame');
    assertMm(frame.w, sheet.width, `${sheet.id} frame width`);
    assertMm(frame.h, sheet.height, `${sheet.id} frame height`);

    // Held physical zone dimensions stay exact in millimetres at A4 and A3.
    const z1 = rowOf(result.rows, 'zone-z1');
    const z2 = rowOf(result.rows, 'zone-z2');
    const z3 = rowOf(result.rows, 'zone-z3');
    assertMm(z1.w, 40, `${sheet.id} Z1 width`);
    assertMm(z1.h, 20, `${sheet.id} Z1 height`);
    assertMm(z2.w, 60, `${sheet.id} Z2 width`);
    assertMm(z2.h, 22, `${sheet.id} Z2 height`);
    assertMm(z3.w, 64, `${sheet.id} Z3 width`);
    assertMm(z3.h, 24, `${sheet.id} Z3 height`);

    // Views sit side by side in landscape and stack vertically in portrait.
    const front = rowOf(result.rows, 'view-front');
    const back = rowOf(result.rows, 'view-back');
    if (sheet.width > sheet.height) {
      assert.equal(result.orientation, 'landscape');
      assert.ok(Number(back.x) >= Number(front.x) + Number(front.w) - 0.1, `${sheet.id}: back view sits beside front`);
    } else {
      assert.equal(result.orientation, 'portrait');
      assert.ok(Number(back.y) >= Number(front.y) + Number(front.h) - 0.1, `${sheet.id}: back view stacks below front`);
    }

    const outline = rowOf(result.rows, 'front-outline');
    assert.equal(outline.kind, 'path');
    outlineWidths[sheet.id] = Number(outline.w);
  }

  // Outline scales up proportionally from A4 to A3 while zones stay fixed in mm.
  assert.ok(
    outlineWidths['a3-landscape']! > outlineWidths['a4-landscape']! * 1.35,
    `expected A3 outline (${outlineWidths['a3-landscape']}) to scale above A4 (${outlineWidths['a4-landscape']})`,
  );
});

test('object placement sheet holds exact millimetre zones across A4 and A3 and reflows views', async () => {
  const doc = readTemplate('placement-object.json');
  const outlineWidths: Record<string, number> = {};

  for (const sheet of SHEETS) {
    const result = await stageDesignDocument(doc, sheet, stageOptions);
    assert.deepEqual(result.findings, [], `${sheet.id}: unexpected findings ${JSON.stringify(result.findings)}`);

    const t1 = rowOf(result.rows, 'zone-t1');
    const v1 = rowOf(result.rows, 'zone-v1');
    assertMm(t1.w, 65, `${sheet.id} T1 width`);
    assertMm(t1.h, 28, `${sheet.id} T1 height`);
    assertMm(v1.w, 42, `${sheet.id} V1 width`);
    assertMm(v1.h, 22, `${sheet.id} V1 height`);

    const tote = rowOf(result.rows, 'view-tote');
    const vessel = rowOf(result.rows, 'view-vessel');
    if (sheet.width > sheet.height) {
      assert.ok(Number(vessel.x) >= Number(tote.x) + Number(tote.w) - 0.1, `${sheet.id}: vessel sits beside tote`);
    } else {
      assert.ok(Number(vessel.y) >= Number(tote.y) + Number(tote.h) - 0.1, `${sheet.id}: vessel stacks below tote`);
    }

    outlineWidths[sheet.id] = Number(rowOf(result.rows, 'tote-outline').w);
  }

  assert.ok(outlineWidths['a3-landscape']! > outlineWidths['a4-landscape']! * 1.35);
});

test('guest slots and print method populate zones and table, and lolly check passes', async () => {
  const doc = readTemplate('placement-garment.json');
  const a4: ResolvedSizeEntryV1 = { id: 'a4-landscape', width: 297, height: 210, unit: 'mm', dpi: 300 };
  const staged = await stageDesignDocument(doc, a4, {
    ...stageOptions,
    fields: {
      sheetTitle: 'Training top placement sheet',
      printMethod: 'Single-colour screen print (mono mark)',
      chestGuest: { name: 'Lolly Demo', mark: 'lolly/logo/horizontal' },
      frontGuest: { name: 'Harbour Shire Council', mark: '/tools/logo-wall/assets/partner-name.svg' },
      backGuest: { name: 'Kelp Bay Football Club', mark: '/tools/logo-wall/assets/company.svg' },
    },
  });
  assert.deepEqual(staged.findings, []);
  assert.equal(rowOf(staged.rows, 'title').text, 'Training top placement sheet');
  assert.equal(rowOf(staged.rows, 'method-label').text, 'Single-colour screen print (mono mark)');
  assert.equal(rowOf(staged.rows, 'r2-guest').text, 'Harbour Shire Council');
  assert.equal(rowOf(staged.rows, 'r3-guest').text, 'Kelp Bay Football Club');
  assert.equal(rowOf(staged.rows, 'zone-z1-mark').image, 'lolly/logo/horizontal');

  const bytes = new TextEncoder().encode(JSON.stringify(doc));
  const tokens = readProfileTokenDocument(demoProfile)!.doc;
  const report = await checkFile(bytes, 'placement-garment.json', {
    designSystem: { doc: tokens, origin: 'profile', profile: 'lolly-demo' },
    browser: 'off',
    sizes: [
      { id: 'a4-landscape', width: 297, height: 210, unit: 'mm', dpi: 300 },
      { id: 'a3-landscape', width: 420, height: 297, unit: 'mm', dpi: 300 },
    ],
  });
  const errors = report.findings.filter(f => f.severity === 'error');
  assert.deepEqual(errors, [], `unexpected check errors: ${JSON.stringify(errors)}`);
  assert.notEqual(report.outcome, 'fail');
});
