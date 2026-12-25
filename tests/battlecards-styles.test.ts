// SPDX-License-Identifier: MPL-2.0
/**
 * Battlecards (community/battlecards) style presets, progressive sections,
 * curated examples, rules.json integrity, and brand-token contrast checks.
 *
 * Run with: node --test tests/battlecards-styles.test.ts
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { verifyToolRules } from '../scripts/compile-tool-rules.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const root = new URL('../community/', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, root), 'utf8');
const tool = await loadTool('battlecards', read);
const manifest = JSON.parse(await read('battlecards/tool.json'));
const stylesCss = await read('battlecards/styles.css');
const hooksSource = await read('battlecards/hooks.js');

const EXPECTED_STYLES = ['classic', 'executive', 'sanctuary', 'tactical', 'bold', 'editorial'];
const SUSE_GREENS = ['#30ba78', '#0c322c', '#90ebcd', '#00a575'];

function hostFor(doc: unknown, selection: Record<string, string> = {}) {
  const set = createTokenSet(doc, { selection } as never);
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      resolve: async (ref: string) => set.resolve(ref),
      get: async () => set,
      colors: async () => [],
    },
  });
}

test('battlecards manifest bumps to 1.7.0, keeps kind first, and organizes progressive sections', async () => {
  assert.equal(manifest.version, '1.7.0');
  assert.equal(manifest.inputs[0]?.id, 'kind', 'kind remains the first input');
  assert.equal(manifest.render.followsCanvasSize, true);

  const styleInput = manifest.inputs.find((i: { id: string }) => i.id === 'style');
  assert.ok(styleInput, 'style input exists');
  assert.equal(styleInput.type, 'select');
  assert.equal(styleInput.default, 'classic');
  assert.equal(styleInput.section, 'Look');
  assert.deepEqual(
    styleInput.options.map((o: { value: string }) => o.value),
    EXPECTED_STYLES,
  );

  // Verify progressive sections and icons against shells/web icon registry.
  const iconsSource = await readFile(new URL('../shells/web/src/lib/icons.ts', import.meta.url), 'utf8');
  const iconNames = new Set([...iconsSource.matchAll(/^ {2}([a-zA-Z0-9_]+):/gm)].map((m) => m[1]));
  const sectionsUsed = new Set<string>(
    manifest.inputs.map((i: { section?: string }) => i.section).filter(Boolean),
  );
  for (const expected of ['Sheet', 'Look', 'Treatment', 'Layout']) {
    assert.ok(sectionsUsed.has(expected), `section ${expected} is used`);
    const icon = manifest.render.sectionIcons?.[expected];
    assert.ok(typeof icon === 'string' && iconNames.has(icon), `section ${expected} has valid icon ${icon}`);
  }
  assert.deepEqual(manifest.render.denseSections, ['Sheet', 'Treatment', 'Layout']);
  for (const dense of manifest.render.denseSections) {
    assert.ok(sectionsUsed.has(dense), `denseSection ${dense} matches an input section`);
  }

  // Compiled TOOL_RULES in hooks.js stays synced with rules.json.
  assert.deepEqual(verifyToolRules(), []);
});

test('all style presets render on single battlecards and n-up sheets with contrast-safe tokens', async () => {
  const demo = JSON.parse(await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));
  const start = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
  const colorApi = makeColorApi();

  for (const [name, doc, selection] of [
    ['Lolly Start light', start, { '': 'light' }],
    ['Lolly Start dark', start, { '': 'dark' }],
    ['Lolly Demo spearmint light', demo, { '': 'light', colourway: 'spearmint' }],
    ['Lolly Demo midnight dark', demo, { '': 'dark', colourway: 'midnight' }],
  ] as const) {
    const host = hostFor(doc, selection);
    for (const style of EXPECTED_STYLES) {
      const rt = await createRuntime(tool, host, {
        kind: 'battlecard',
        style,
        data: { columns: ['Pain', 'Answer'], rows: [['Speed', 'Runs locally with zero lag.']] },
      });
      try {
        assert.deepEqual(rt.hookErrors, [], `${name} ${style}`);
        const html = rt.getHydrated();
        assert.match(html, new RegExp(`data-style="${style}"`), `${name} ${style}: data-style attribute`);
        assert.ok(
          colorApi.contrast(rt.getHydratedString('{{surfaceInk}}'), rt.getHydratedString('{{surfacePaper}}')) >= 4.5,
          `${name} ${style}: body contrast`,
        );
        assert.ok(
          colorApi.contrast(rt.getHydratedString('{{surfaceOnAccent}}'), rt.getHydratedString('{{surfaceAccent}}')) >= 4.5,
          `${name} ${style}: header band contrast`,
        );
      } finally {
        rt.destroy();
      }

      const nup = await createRuntime(tool, host, {
        kind: 'ticket',
        style,
        cardSize: 'shelf-ticket',
        sheetSize: 'a4-nup',
      });
      try {
        assert.deepEqual(nup.hookErrors, [], `${name} n-up ${style}`);
        const nupHtml = nup.getHydrated();
        assert.match(nupHtml, new RegExp(`data-style="${style}"`));
        assert.match(nupHtml, new RegExp(`bc-style-${style}`));
      } finally {
        nup.destroy();
      }
    }
  }

  // URL round-trip keeps the chosen style.
  const parsed = parseUrlState('kind=battlecard&style=executive', tool.manifest);
  assert.equal(parsed.values.style, 'executive');
});

test('classic default preserves battlecard metrics and CSS scoping', async () => {
  const without = await createRuntime(tool, baseHost(), {});
  const explicit = await createRuntime(tool, baseHost(), { style: 'classic' });
  try {
    assert.equal(explicit.getHydrated(), without.getHydrated());
    assert.equal(
      explicit.getHydratedText('{{cardsMetricsJson}}'),
      without.getHydratedText('{{cardsMetricsJson}}'),
    );
  } finally {
    without.destroy();
    explicit.destroy();
  }
});

test('curated examples are schema-valid, cover all four kinds, and never trigger refusal', async () => {
  assert.ok(Array.isArray(manifest.examples));
  assert.ok(manifest.examples.length >= 4 && manifest.examples.length <= 5);

  const inputById = new Map<string, { type: string; options?: Array<{ value: string }> }>(
    manifest.inputs.map((i: { id: string; type: string; options?: Array<{ value: string }> }) => [i.id, i]),
  );
  const seenKinds = new Set<string>();
  const seenStyles = new Set<string>();

  for (const [idx, example] of manifest.examples.entries()) {
    assert.ok(typeof example.label === 'string' && example.label.trim().length > 0, `example[${idx}] label`);
    assert.ok(example.values && typeof example.values === 'object' && !Array.isArray(example.values));
    for (const key of Object.keys(example)) {
      assert.ok(key === 'label' || key === 'theme' || key === 'values', `example[${idx}] unexpected key ${key}`);
    }
    for (const [k, v] of Object.entries(example.values)) {
      const spec = inputById.get(k);
      assert.ok(spec, `example[${idx}] references known input ${k}`);
      if (spec.options) {
        assert.ok(
          spec.options.some((o) => o.value === v),
          `example[${idx}] value ${String(v)} is valid for ${k}`,
        );
      }
    }
    if (typeof example.values.kind === 'string') seenKinds.add(example.values.kind);
    if (typeof example.values.style === 'string') seenStyles.add(example.values.style);

    const rt = await createRuntime(tool, baseHost(), example.values);
    try {
      assert.deepEqual(rt.hookErrors, [], `example[${idx}] hook errors`);
      const metrics = JSON.parse(rt.getHydratedText('{{cardsMetricsJson}}'));
      assert.equal(metrics.refused, false, `example[${idx}] fits without refusal: ${metrics.refusalReason}`);
      assert.ok(rt.getHydrated().length > 100, `example[${idx}] rendered markup`);
    } finally {
      rt.destroy();
    }
  }

  assert.deepEqual([...seenKinds].sort(), ['battlecard', 'coupon', 'ticket', 'tile']);
  assert.ok(seenStyles.size >= 4, 'examples span at least 4 styles');
});

test('battlecards keeps zero hardcoded SUSE greens and remains Worker-safe', () => {
  const combined = `${JSON.stringify(manifest)}\n${hooksSource}\n${stylesCss}`.toLowerCase();
  for (const hex of SUSE_GREENS) {
    assert.ok(!combined.includes(hex), `no hardcoded SUSE green ${hex}`);
  }
  assert.equal(analyseIsolation(hooksSource).clean, true);
});
