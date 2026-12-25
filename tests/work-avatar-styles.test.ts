// SPDX-License-Identifier: MPL-2.0
/**
 * Work Avatar (community/work-avatar) ring styles & manifest contract.
 *
 * Drives the shipped manifest + hooks through the engine to verify:
 *   - manifest version, denseSections, ringStyle options, and schema validity
 *   - all 4 original ringStyle options (arc, half, full, none) remain intact
 *   - the 3 new ring styles (double, dashed, pill) emit clean vector geometry
 *   - pill preserves rounded caps without end-fade clipping
 *   - all 7 examples hydrate with no hook warning/error or NaN coordinates
 *   - zero hardcoded SUSE greens introduced in manifest/hooks/styles
 *
 * Run with: node --test tests/work-avatar-styles.test.ts
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');

const tool = await loadTool('work-avatar', fetchFile);

function makeHost() {
  return baseHost({
    color: makeColorApi(),
    tokens: {
      resolve: async (ref: string) => {
        if (ref === '{font.brand}') return 'Inter';
        if (ref === '{font.mono}') return 'JetBrains Mono';
        if (ref === '{color.semantic.primary}') return '#1f4f82';
        if (ref === '{color.semantic.secondary}') return '#d97706';
        if (ref === '{color.semantic.on-primary}') return '#ffffff';
        if (ref === '{color.semantic.surface}') return '#f8fafc';
        return '';
      },
    },
  });
}

async function mount(values: Record<string, unknown>) {
  const rt = await createRuntime(tool, makeHost() as any, values as any);
  return { rt, html: rt.getHydrated() as string };
}

describe('work-avatar manifest and schema', () => {
  test('declares version 1.3.0, denseSections, and validates against tool.schema.json', async () => {
    const manifest = tool.manifest as Record<string, any>;
    assert.equal(manifest.version, '1.3.0');
    assert.deepEqual(manifest.render.denseSections, ['Photo', 'Ring', 'Text', 'Canvas']);

    const rawManifest = JSON.parse(await readFile(join(COMMUNITY, 'work-avatar/tool.json'), 'utf8'));
    const schema = JSON.parse(await readFile(join(ROOT, 'schemas/tool.schema.json'), 'utf8'));
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const validate = ajv.compile(schema);
    assert.equal(validate(rawManifest), true, JSON.stringify(validate.errors, null, 2));
  });

  test('keeps original 4 ringStyle options and adds double, dashed, pill', () => {
    const ringStyle = (tool.manifest.inputs as Array<any>).find((i) => i.id === 'ringStyle');
    assert.ok(ringStyle, 'ringStyle input exists');
    const values = ringStyle.options.map((o: { value: string }) => o.value);
    for (const orig of ['arc', 'half', 'full', 'none']) {
      assert.ok(values.includes(orig), `missing original option ${orig}`);
    }
    for (const added of ['double', 'dashed', 'pill']) {
      assert.ok(values.includes(added), `missing new option ${added}`);
    }
    assert.equal(values.length, 7);
  });

  test('every example references valid inputs, has no broken assets, and hydrates cleanly', async () => {
    const examples = (tool.manifest.examples ?? []) as Array<{ label: string; values: Record<string, unknown> }>;
    assert.equal(examples.length, 7);
    const inputIds = new Set((tool.manifest.inputs as Array<{ id: string }>).map((i) => i.id));
    for (const ex of examples) {
      for (const key of Object.keys(ex.values)) {
        assert.ok(inputIds.has(key), `example "${ex.label}" sets unknown input "${key}"`);
      }
      assert.equal('photo' in ex.values, false, `example "${ex.label}" should not hardcode a photo asset`);
      const { rt, html } = await mount(ex.values);
      assert.doesNotMatch(html, /NaN|undefined/, `example "${ex.label}" leaked NaN/undefined`);
      assert.match(html, /class="wa-layer wa-ring"/, `example "${ex.label}" missing ring SVG`);
      assert.equal(rt.hookErrors.length, 0, `example "${ex.label}" threw hook error`);
    }
  });
});

describe('work-avatar ring styles', () => {
  test('existing styles (arc, half, full, none) keep clean vector output', async () => {
    for (const style of ['arc', 'half', 'full'] as const) {
      const { html } = await mount({ ringStyle: style, text: '#TEST' });
      assert.match(html, /class="wa-layer wa-ring"/, `${style} renders ring layer`);
      assert.doesNotMatch(html, /wa-ring-(double|dashed|pill)/, `${style} should not emit new style class`);
      assert.doesNotMatch(html, /NaN|undefined/, `${style} has no invalid numbers`);
    }
    const none = await mount({ ringStyle: 'none', text: '#TEST' });
    assert.doesNotMatch(none.html, /class="wa-layer wa-ring"/, 'none omits ring layer');
    assert.doesNotMatch(none.html, /class="wa-layer wa-text"/, 'none omits ring text layer');
  });

  test('double ring draws concentric outer and inner hairlines around the main band', async () => {
    const { html } = await mount({
      ringStyle: 'double',
      ringGradient: false,
      ringColor: '#1f4f82',
      text: '#COMMUNITY BUILDER',
      textAnchor: 'middle',
      textPosition: 50,
    });
    assert.match(html, /<g class="wa-ring-double">/);
    const hairlines = html.match(/class="wa-ring-hairline"/g) ?? [];
    assert.equal(hairlines.length, 2, 'double ring emits both outer and inner hairline rings');
    assert.doesNotMatch(html, /<mask id="wa-m-/, 'double ring is full 360 and carries no end-fade mask');
    assert.doesNotMatch(html, /NaN|undefined/);
  });

  test('dashed ring draws 24 tactile outer segments over a solid legibility band', async () => {
    const { html } = await mount({
      ringStyle: 'dashed',
      ringGradient: true,
      ringColor: '#1f4f82',
      ringColor2: '#d97706',
      text: '#OPEN SOURCE SUMMIT',
      textAnchor: 'middle',
      textPosition: 50,
    });
    assert.match(html, /<g class="wa-ring-dashed">/);
    const dashes = html.match(/class="wa-ring-dash"/g) ?? [];
    assert.equal(dashes.length, 24, 'dashed ring emits 24 segment paths');
    assert.doesNotMatch(html, /<mask id="wa-m-/, 'dashed ring is full 360 and carries no end-fade mask');
    assert.doesNotMatch(html, /NaN|undefined/);
  });

  test('pill badge arc emits rounded end caps and never clips them with fadeMask', async () => {
    const { html } = await mount({
      ringStyle: 'pill',
      ringFade: 25,
      ringGradient: false,
      ringColor: '#1f4f82',
      text: '#SPEAKER',
      textAnchor: 'middle',
      textPosition: 50,
      textSize: 66,
    });
    assert.match(html, /<g class="wa-ring-pill">/);
    const caps = html.match(/class="wa-ring-cap"/g) ?? [];
    assert.equal(caps.length, 2, 'pill arc emits two rounded end-cap circles');
    assert.doesNotMatch(html, /<mask id="wa-m-/, 'pill arc skips fadeMask so rounded caps stay crisp');
    assert.doesNotMatch(html, /NaN|undefined/);

    // Verify end-cap radius equals half the ring band thickness.
    const capMatch = /<circle class="wa-ring-cap" cx="[-0-9.]+" cy="[-0-9.]+" r="([0-9.]+)"/.exec(html);
    assert.ok(capMatch, 'cap circle attributes parse cleanly');
    const r = Number(capMatch[1]);
    // Default margin=3% -> R=485, ringWidth=20% -> Ri=388 -> thick=97 -> capR=48.5.
    assert.ok(Math.abs(r - 48.5) < 0.05, `expected pill cap radius 48.5, got ${r}`);
  });

  test('contains no hardcoded SUSE brand greens in tool files', async () => {
    for (const file of ['tool.json', 'hooks.js', 'styles.css', 'template.html']) {
      const content = await readFile(join(COMMUNITY, 'work-avatar', file), 'utf8');
      assert.doesNotMatch(content, /#(?:30ba78|0c322c|245348|90ebcd|00b2e3)/i, `${file} must not hardcode SUSE colors`);
    }
  });
});
