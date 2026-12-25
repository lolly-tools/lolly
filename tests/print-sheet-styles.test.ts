// SPDX-License-Identifier: MPL-2.0
/**
 * Print Sheet (community/print-sheet) mark styles, slug line & manifest contract.
 *
 * Loads the REAL tool from community/print-sheet and drives it through the engine
 * to verify:
 *   - manifest version 2.2.0, denseSections, markStyle/showSlug, and schema validity
 *   - default render (markStyle: 'corner', showSlug: false) adds zero extra SVG marks
 *   - crosshair adds 4 corner registration targets clear of cells and ticks
 *   - frame draws subtle inner trim hairlines around every cell (respecting rx)
 *   - dashed draws kiss-cut/tear-off dashed guides around every cell (respecting rx)
 *   - showSlug prints sheet size, rows x cols, cell count, gap and margin in the bottom margin
 *   - tight margins skip crosshair targets / slug line gracefully with a note
 *
 * Run with: node --test tests/print-sheet-styles.test.ts
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');

const tool = await loadTool('print-sheet', fetchFile);

async function mount(values: Record<string, unknown> = {}) {
  const rt = await createRuntime(tool, baseHost() as any, values as any);
  return { rt, html: rt.getHydrated() as string };
}

describe('print-sheet manifest and schema', () => {
  test('declares version 2.2.0, denseSections, and validates against tool.schema.json', async () => {
    const manifest = tool.manifest as Record<string, any>;
    assert.equal(manifest.version, '2.2.0');
    assert.deepEqual(manifest.render.denseSections, ['Sheet', 'Layout', 'Output']);

    const rawManifest = JSON.parse(await readFile(join(COMMUNITY, 'print-sheet/tool.json'), 'utf8'));
    const schema = JSON.parse(await readFile(join(ROOT, 'schemas/tool.schema.json'), 'utf8'));
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const validate = ajv.compile(schema);
    assert.equal(validate(rawManifest), true, JSON.stringify(validate.errors, null, 2));
  });

  test('declares markStyle options and showSlug defaulting to false', () => {
    const inputs = tool.manifest.inputs as Array<any>;
    const markStyle = inputs.find((i) => i.id === 'markStyle');
    assert.ok(markStyle, 'markStyle input exists');
    assert.equal(markStyle.default, 'corner');
    assert.deepEqual(
      markStyle.options.map((o: { value: string }) => o.value),
      ['corner', 'crosshair', 'frame', 'dashed'],
    );

    const showSlug = inputs.find((i) => i.id === 'showSlug');
    assert.ok(showSlug, 'showSlug input exists');
    assert.equal(showSlug.type, 'boolean');
    assert.equal(showSlug.default, false);
  });
});

describe('print-sheet mark styles and press slug', () => {
  test('default render matches corner ticks with zero extra marks or slug markup', async () => {
    const def = await mount({});
    const explicit = await mount({ markStyle: 'corner', showSlug: false });
    assert.equal(def.html, explicit.html, 'implicit defaults equal explicit corner + showSlug:false');
    assert.equal((def.html.match(/class="ps-tick"/g) ?? []).length, 16);
    assert.doesNotMatch(def.html, /ps-reg|ps-frame|ps-dash|ps-slug/);
  });

  test('crosshair adds 4 registration targets inside the corner margins, clear of cells', async () => {
    const { html } = await mount({ sheet: 'a4', rows: 2, cols: 2, gap: 6, margin: 12, ticks: true, markStyle: 'crosshair' });
    const regs = [...html.matchAll(/<g class="ps-reg"[\s\S]*?<circle cx="([0-9.]+)" cy="([0-9.]+)" r="([0-9.]+)"/g)];
    assert.equal(regs.length, 4, 'expected 4 corner registration targets');

    const centers = regs.map((m) => [Number(m[1]), Number(m[2])]);
    assert.deepEqual(centers, [
      [6, 6],
      [204, 6],
      [6, 291],
      [204, 291],
    ]);
    for (const [cx, cy] of centers) {
      assert.ok(cx! < 12 || cx! > 198, `target cx=${cx} overlaps trim box`);
      assert.ok(cy! < 12 || cy! > 285, `target cy=${cy} overlaps trim box`);
    }
  });

  test('frame draws an inner trim hairline rect per cell and respects round-rect rx', async () => {
    const straight = await mount({ sheet: 'a4', rows: 4, cols: 2, gap: 4, margin: 12, markStyle: 'frame', tickShape: 'rect' });
    assert.equal((straight.html.match(/class="ps-frame"/g) ?? []).length, 8);
    assert.doesNotMatch(straight.html, /class="ps-dash"/);

    const rounded = await mount({ sheet: 'a4', rows: 3, cols: 3, gap: 6, margin: 12, markStyle: 'frame', tickShape: 'round-rect' });
    const frameTag = /<rect class="ps-frame"[^>]*>/.exec(rounded.html);
    assert.ok(frameTag, 'frame rect emitted');
    const rxMatch = /rx="([0-9.]+)"/.exec(frameTag[0]);
    assert.ok(rxMatch && Number(rxMatch[1]) > 0, 'frame inherits rounded corner radius');
  });

  test('dashed draws a kiss-cut dashed guide per cell even when margin ticks are off', async () => {
    const { html } = await mount({
      sheet: 'a4', rows: 3, cols: 3, gap: 6, margin: 12, ticks: false, tickShape: 'round-rect', markStyle: 'dashed',
    });
    assert.equal((html.match(/class="ps-tick"/g) ?? []).length, 0);
    assert.equal((html.match(/class="ps-dash"/g) ?? []).length, 9);
    assert.match(html, /class="ps-dash"[^>]*stroke-dasharray="/);
  });

  test('unknown markStyle falls back cleanly to corner', async () => {
    const bad = await mount({ markStyle: 'constructor' });
    const good = await mount({ markStyle: 'corner' });
    assert.equal(bad.html, good.html);
  });

  test('showSlug prints sheet size, grid, cell count, gap, margin outside the trim area', async () => {
    const { html } = await mount({
      sheet: 'a4', rows: 2, cols: 3, gap: 6, margin: 12, ticks: true, markStyle: 'crosshair', showSlug: true,
    });
    const slugMatch = /<text class="ps-text ps-slug" x="([0-9.]+)" y="([0-9.]+)"[^>]*>([^<]+)<\/text>/.exec(html);
    assert.ok(slugMatch, 'slug line rendered');
    const x = Number(slugMatch[1]);
    const y = Number(slugMatch[2]);
    const text = slugMatch[3]!;
    assert.ok(x >= 12, `slug x=${x} clears left corner target`);
    assert.ok(y > 285 && y < 297, `slug y=${y} sits in bottom margin outside trim area`);
    assert.match(text, /A4 portrait/);
    assert.match(text, /210 x 297 mm/);
    assert.match(text, /2 x 3/);
    assert.match(text, /6 cells/);
    assert.match(text, /gap 6 mm/);
    assert.match(text, /margin 12 mm/);
  });

  test('tight margins suppress crosshair targets and slug line with notes instead of clipping', async () => {
    const { rt, html } = await mount({ sheet: 'a4', rows: 2, cols: 2, margin: 2, ticks: true, markStyle: 'crosshair', showSlug: true });
    assert.doesNotMatch(html, /class="ps-reg"/);
    assert.doesNotMatch(html, /class="ps-slug"/);
    const note = rt.getHydratedString('{{note}}') as string;
    assert.match(note, /Crosshair registration targets need a margin/i);
    assert.match(note, /Press slug line needs a margin/i);
  });
});
