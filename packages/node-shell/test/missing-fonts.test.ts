// SPDX-License-Identifier: MPL-2.0
/**
 * The missing-font rule (plan 399), read from text reports built the way every emitter
 * builds them (`recordTextEmission`), so a change in how a face is recorded shows here.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTextReport } from '@lolly/engine';
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import { recordTextEmission } from '../src/text-report-emission.ts';
import { rememberTextFaces } from '../src/text-report-facts.ts';
import {
  designLayerFamily, enforceMissingFonts, fontLocations, isGenericFontFamily, MissingFontError, missingFonts,
  missingFontWarning, parseMissingFontPolicy, PICTURE_LIVE_WORDS, probeDesignLayerFonts,
} from '../src/missing-fonts.ts';

const hint = { fallbackHint: 'pass --missing-font=fallback' };

/** A report with `rows` recorded through the emitters' own function. */
function reportOf(...rows: Array<Parameters<typeof recordTextEmission> extends [unknown, ...infer R] ? R : never>): ExportTextReport {
  const sink = createTextReport('outline');
  for (const row of rows) recordTextEmission(sink, ...row);
  return sink.report();
}

/** A named family with no file, drawn in the design system's face by a later family of the stack. */
const missing = reportOf(['"Brand Grotesk", SUSE, sans-serif', 'outlined', { face: { family: 'SUSE' } }]);

test('the policy defaults to fail, takes fallback, and refuses anything else', () => {
  assert.equal(parseMissingFontPolicy(undefined), 'fail');
  assert.equal(parseMissingFontPolicy(''), 'fail');
  assert.equal(parseMissingFontPolicy('fail'), 'fail');
  assert.equal(parseMissingFontPolicy(' FALLBACK '), 'fallback');
  assert.equal(parseMissingFontPolicy('1'), null);
  assert.equal(parseMissingFontPolicy('maybe'), null);
});

test('fail (the default) throws with the family in the message', () => {
  assert.throws(
    () => enforceMissingFonts([missing], parseMissingFontPolicy(undefined)!, hint),
    (e: unknown) => {
      assert.ok(e instanceof MissingFontError);
      assert.equal(e.code, 'MISSING_FONT');
      assert.deepEqual(e.families, ['Brand Grotesk']);
      assert.equal(e.message, '"Brand Grotesk" has no font file here, so nothing was written. '
        + 'Add the font file to the design system or the catalog, or pick a font this design system has. '
        + 'To draw the lines in another face instead, pass --missing-font=fallback.');
      return true;
    },
  );
});

test('fallback carries on and warns once, giving the family and the face that drew it', () => {
  const said: string[] = [];
  const found = enforceMissingFonts([missing], 'fallback', { ...hint, warn: (m) => said.push(m) });
  assert.deepEqual(found.map(m => m.family), ['Brand Grotesk']);
  assert.deepEqual(said, ['"Brand Grotesk" has no font file here. 1 line was drawn in SUSE.']);
});

test('the warning says what became of live text, in a file and in a picture', () => {
  const live = reportOf(['Brand Grotesk', 'live', { reportWhy: 'no-file' }]);
  const found = missingFonts(live);
  assert.match(missingFontWarning(found), /1 line was kept as live text, which each reader's machine draws in its own fonts\.$/);
  assert.match(missingFontWarning(found, { liveWords: PICTURE_LIVE_WORDS }), /1 line was drawn by the renderer in a face of that name if it has one, or in another face\.$/);
});

test('the failure gives where the render asks for the family when the caller knows', () => {
  const message = (() => {
    try { enforceMissingFonts([missing], 'fail', { ...hint, where: () => ['layer "title"'] }); } catch (e) { return (e as Error).message; }
    return '';
  })();
  assert.match(message, /^"Brand Grotesk" \(layer "title"\) has no font file here/);
});

test('generic families are never missing, even where an emitter records them as having no file', () => {
  for (const family of ['sans-serif', 'serif', 'monospace', 'system-ui', 'ui-sans-serif', '-apple-system', 'cursive', '"sans-serif"']) {
    assert.ok(isGenericFontFamily(family), family);
    // The web registry draws a generic first family in the design system's face and
    // records it as `no-file`; that is the design system's own face, not a missing one.
    assert.deepEqual(missingFonts(reportOf([`${family}`, 'outlined', { face: { family: 'SUSE' } }])), [], family);
  }
  assert.equal(isGenericFontFamily('Brand Grotesk'), false);
  assert.equal(isGenericFontFamily('Sans'), false);
});

test('the design system\'s own faces and the platform faces are never missing', () => {
  assert.deepEqual(missingFonts(reportOf(
    ['SUSE', 'outlined', { face: { family: 'SUSE' } }],
    ['Outfit, sans-serif', 'outlined', { face: { family: 'Outfit' } }],
    ['SUSE Mono', 'embedded', { face: { family: 'SUSE Mono' } }],
  )), []);
});

test('a stand-in a font row gives is not a missing font', () => {
  // Arial with no file, drawn by its stand-in (plan 376), is recorded with no `why`.
  const report = reportOf(['Arial', 'outlined', { face: { family: 'Arial' }, standIn: 'Arimo' }]);
  assert.equal(report.faces[0]?.drawn, 'Arimo');
  assert.equal(report.faces[0]?.why, undefined);
  assert.deepEqual(missingFonts(report), []);
});

test('a fallback font for another script is not a missing font', () => {
  // The face has the Latin, and Noto Sans JP draws the characters it lacks: `no-glyph`.
  const shaped = rememberTextFaces({}, new Set([0, 1]));
  const report = reportOf(['SUSE', 'outlined', { face: { family: 'SUSE' }, fallbacks: [{ face: { family: 'Noto Sans JP' } }] }, shaped]);
  assert.ok(report.faces.some(f => f.why === 'no-glyph'), JSON.stringify(report.faces));
  assert.deepEqual(missingFonts(report), []);
});

test('families are grouped without regard to case, across reports, with their lines counted', () => {
  const a = reportOf(['Brand Grotesk', 'live', { reportWhy: 'no-file' }], ['Brand Grotesk', 'live', { reportWhy: 'no-file' }]);
  const b = reportOf(['brand grotesk, SUSE', 'outlined', { face: { family: 'SUSE' } }], ['Old Face', 'live', { reportWhy: 'no-file' }]);
  const found = missingFonts(a, undefined, b);
  assert.deepEqual(found.map(m => [m.family, m.runs]), [['Brand Grotesk', 3], ['Old Face', 1]]);
  assert.match(missingFontWarning(found), /^"Brand Grotesk" and "Old Face" have no font file here\. 4 lines were drawn in SUSE; kept as live text/);
});

test('fontLocations finds the inputs and the Design layers that ask for a family', () => {
  const model = [
    { id: 'face', value: 'Brand Grotesk' },
    { id: 'stack', value: '"Brand Grotesk", sans-serif' },
    { id: 'other', value: 'SUSE' },
    { id: 'boxes', value: [{ id: 'title', font: 'Brand Grotesk' }, { id: 'body', font: 'sans' }, { font: 'brand grotesk' }] },
    { id: 'rows', value: [{ fontFamily: 'Brand Grotesk' }] },
  ];
  assert.deepEqual(fontLocations(model, 'Brand Grotesk'), ['input "face"', 'input "stack"', 'layers "title", "3"', 'rows row "1"']);
  assert.deepEqual(fontLocations(model, 'Nowhere'), []);
});

test('a Design layer asks for its role\'s family, or the family it names', () => {
  const fonts = { brand: 'SUSE', mono: 'SUSE Mono', display: 'Display Face' };
  assert.equal(designLayerFamily(undefined, fonts), 'SUSE');
  assert.equal(designLayerFamily('sans', fonts), 'SUSE');
  assert.equal(designLayerFamily('display', fonts), 'Display Face');
  assert.equal(designLayerFamily('display', { brand: 'SUSE' }), 'SUSE');
  assert.equal(designLayerFamily('mono', fonts), 'SUSE Mono');
  assert.equal(designLayerFamily('Brand Grotesk', fonts), 'Brand Grotesk');
});

test('the Design probe records each visible text layer, at its weight and then at 400', async () => {
  const have = new Map([['suse', [400, 700]], ['light only', [300]], ['regular only', [400]]]);
  const asked: string[] = [];
  const fontUrl = async (family: string, o: { weight?: number }) => {
    asked.push(`${family}@${o.weight}`);
    return have.get(family.toLowerCase())?.includes(o.weight ?? 400) ? { url: `/fonts/${family}.ttf` } : null;
  };
  const sink = createTextReport('outline');
  await probeDesignLayerFonts([
    { id: 'a', kind: 'text', text: 'Brand', font: 'sans', weight: 700 },
    { id: 'b', kind: 'text', text: 'Bold of a regular-only face', font: 'Regular Only', weight: 700 },
    { id: 'c', kind: 'text', text: 'Missing', font: 'Brand Grotesk' },
    { id: 'd', kind: 'text', text: 'Hidden', font: 'Hidden Face', hidden: true },
    { id: 'e', kind: 'text', text: '', font: 'Empty Face' },
    { id: 'f', kind: 'shape', font: 'Shape Face' },
    { id: 'g', kind: 'text', text: 'Story', font: 'Story Face', textStory: { id: 's' } },
  ], { brand: 'SUSE' }, fontUrl, sink);
  assert.deepEqual(missingFonts(sink.report()).map(m => m.family), ['Brand Grotesk']);
  assert.ok(asked.includes('Regular Only@700') && asked.includes('Regular Only@400'));
  assert.ok(!asked.some(a => /Hidden|Empty|Shape|Story/.test(a)));
});
