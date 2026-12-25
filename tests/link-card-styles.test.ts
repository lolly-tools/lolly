// SPDX-License-Identifier: MPL-2.0
/**
 * Link Card style expansion (community/link-card 1.3.0).
 *
 * Covers the style preset selector (classic default + five new looks),
 * section icon fix, denseSections, curated examples, presentation.js and
 * tool-surface contracts, and worker isolation.
 *
 * Run with: node --test tests/link-card-styles.test.ts
 */

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { exportSizeDriver } from '../shells/web/src/views/export-size.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const PKG = join(COMMUNITY, 'link-card');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const SKIP = !existsSync(join(PKG, 'tool.json')) && 'community pack not mounted';

const tool: any = SKIP ? null : await loadTool('link-card', fetchFile);

const ALL_STYLES = ['classic', 'sanctuary', 'editorial', 'contrast', 'framed', 'tinted'] as const;
const NEW_STYLES = ['sanctuary', 'editorial', 'contrast', 'framed', 'tinted'] as const;
const LAYOUTS = ['og-horizontal', 'square', 'twitter-summary'] as const;
const SUSE_GREENS = ['#30ba78', '#0c322c', '#90ebcd', '#00b27a', '#02d35f'];

async function mount(values: Record<string, any> = {}, host: any = baseHost()) {
  const rt = await createRuntime(tool, host, values);
  return { rt, html: rt.getHydrated() as string };
}

test('manifest bumps to 1.3.0 with palette Look icon, denseSections and style select', { skip: SKIP }, () => {
  assert.equal(tool.manifest.version, '1.3.0');
  assert.equal(tool.manifest.render.sectionIcons.Look, 'palette');
  assert.deepEqual(tool.manifest.render.denseSections, ['Look', 'Treatment']);

  const styleInput = tool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.ok(styleInput, 'style input declared');
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(styleInput.options.map((o: any) => o.value), [...ALL_STYLES]);
  for (const opt of styleInput.options) {
    assert.equal(opt.width, undefined, 'style must not masquerade as exportSizeDriver');
    assert.equal(opt.height, undefined);
  }
  assert.equal(exportSizeDriver(tool.manifest)?.id, 'layout');
});

test('classic omits style class and data-style while new styles emit both', { skip: SKIP }, async () => {
  const classic = await mount({ style: 'classic' });
  assert.ok(!classic.html.includes('lc-style-'), 'classic keeps default markup unchanged');
  assert.ok(!classic.html.includes('data-style='), 'classic omits data-style');

  const fallback = await mount({ style: 'does-not-exist' });
  assert.equal(fallback.rt.getHydratedString('{{style}}'), 'classic');
  assert.ok(!fallback.html.includes('lc-style-'));

  for (const style of NEW_STYLES) {
    for (const layout of LAYOUTS) {
      const { rt, html } = await mount({ style, layout });
      assert.deepEqual(rt.hookErrors, [], `${style}/${layout}: hook errors`);
      assert.equal(rt.getHydratedString('{{error}}'), '', `${style}/${layout}: no error`);
      assert.match(html, new RegExp(`lc-style-${style}`), `${style}/${layout}: style class`);
      assert.match(html, new RegExp(`data-style="${style}"`), `${style}/${layout}: data-style`);
      // Presentation script hooks stay intact for every style.
      assert.ok(html.includes('data-content-surface'), `${style}/${layout}: data-content-surface`);
      assert.ok(html.includes('data-content-fit'), `${style}/${layout}: data-content-fit`);
      assert.ok(html.includes('data-reveal'), `${style}/${layout}: data-reveal`);
      assert.ok(html.includes('data-content-clock'), `${style}/${layout}: data-content-clock`);
    }
  }
});

test('tool-surface contrast holds across all styles and grounds', { skip: SKIP }, async () => {
  const colorApi = makeColorApi();
  for (const style of ALL_STYLES) {
    for (const ground of ['tint', 'lead', 'ink', 'surface']) {
      const { rt } = await mount({ style, ground }, baseHost({ color: colorApi }));
      assert.deepEqual(rt.hookErrors, [], `${style}/${ground}: hook errors`);
      const ink = rt.getHydratedString('{{surfaceInk}}');
      const paper = rt.getHydratedString('{{surfacePaper}}');
      const accent = rt.getHydratedString('{{surfaceAccent}}');
      const onAccent = rt.getHydratedString('{{surfaceOnAccent}}');
      assert.ok(colorApi.contrast(ink, paper) >= 4.5, `${style}/${ground}: body contrast`);
      assert.ok(colorApi.contrast(onAccent, accent) >= 4.5, `${style}/${ground}: masthead/accent contrast`);
    }
  }
});

test('curated examples showcase new styles across layouts with zero hardcoded assets or SUSE greens', { skip: SKIP }, async () => {
  const examples = tool.manifest.examples;
  assert.ok(examples.length >= 8, 'examples include original and new curated styles');
  const seen = new Set(examples.filter((e: any) => e.values.style).map((e: any) => e.values.style));
  for (const s of ['sanctuary', 'editorial', 'contrast', 'framed']) {
    assert.ok(seen.has(s), `missing example for style "${s}"`);
  }

  const layoutsSeen = new Set(examples.filter((e: any) => e.values.style).map((e: any) => e.values.layout));
  for (const layout of LAYOUTS) {
    assert.ok(layoutsSeen.has(layout), `new examples cover layout "${layout}"`);
  }

  const jsonText = JSON.stringify(examples).toLowerCase();
  for (const hex of SUSE_GREENS) {
    assert.ok(!jsonText.includes(hex), `example contains hardcoded SUSE green ${hex}`);
  }
  assert.ok(!jsonText.includes('asset:'), 'examples must not hardcode asset refs');

  for (const ex of examples) {
    const { rt, html } = await mount(ex.values);
    assert.deepEqual(rt.hookErrors, [], `example "${ex.label}": hook errors`);
    assert.equal(rt.getHydratedString('{{error}}'), '', `example "${ex.label}": no error`);
    assert.ok(html.includes('lc-card'));
  }
});

test('styles.css defines all five new styles cleanly and isolate check passes', { skip: SKIP }, async () => {
  const css = await readFile(join(PKG, 'styles.css'), 'utf8');
  for (const style of NEW_STYLES) {
    assert.match(css, new RegExp(`\\.lc-style-${style}`), `styles.css defines .lc-style-${style}`);
  }
  assert.match(css, /\.lc-card\.lc-style-contrast \.lc-host[\s\S]*color:\s*var\(--lc-accent-ink/, 'contrast masthead uses auto-contrast ink');
  const lower = css.toLowerCase();
  for (const hex of SUSE_GREENS) {
    assert.ok(!lower.includes(hex), `styles.css contains hardcoded SUSE green ${hex}`);
  }

  assert.equal(tool.manifest.isolate, true);
  assert.equal(analyseIsolation(tool.hooksSource!).clean, true);
});
