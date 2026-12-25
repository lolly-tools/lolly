// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { makeColorApi } from '../engine/src/color-tools.ts';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const fetchTool = (p: string) => readFile(new URL(`../community/${p}`, import.meta.url), 'utf8');
const tokenDoc = JSON.parse(
  await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'),
);

function makeHost() {
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (opts = {}) => createTokenSet(tokenDoc, opts),
      resolve: async (path: string, opts = {}) => createTokenSet(tokenDoc, opts).resolve(path),
      snapshot: async () => ({ document: tokenDoc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

const tool = await loadTool('scorecard', fetchTool);
const color = makeColorApi();

test('scorecard manifest declares 1.3.0, style/barStyle options, denseSections and curated examples', () => {
  assert.equal(tool.manifest.version, '1.3.0');
  assert.deepEqual(tool.manifest.render.denseSections, ['Scores', 'Style', 'Treatment']);

  const styleInput = tool.manifest.inputs.find(i => i.id === 'style');
  assert.ok(styleInput, 'style input exists');
  assert.equal(styleInput.default, 'classic');
  assert.equal(styleInput.section, 'Style');
  assert.deepEqual(
    styleInput.options?.map(o => o.value),
    ['classic', 'executive', 'sanctuary', 'signal', 'editorial', 'minimal'],
  );

  const barStyleInput = tool.manifest.inputs.find(i => i.id === 'barStyle');
  assert.ok(barStyleInput, 'barStyle input exists');
  assert.equal(barStyleInput.default, 'solid');
  assert.equal(barStyleInput.section, 'Scores');
  assert.deepEqual(
    barStyleInput.options?.map(o => o.value),
    ['solid', 'segmented', 'outline', 'pill'],
  );

  const sectionNames = new Set(tool.manifest.inputs.map(i => i.section).filter(Boolean));
  for (const dense of tool.manifest.render.denseSections ?? []) {
    assert.ok(sectionNames.has(dense), `denseSection "${dense}" matches a declared input section`);
  }

  assert.ok((tool.manifest.examples?.length ?? 0) >= 4, 'has at least 4 curated examples');
  assert.ok(tool.manifest.examples!.length <= 6, 'curated examples stay focused');
});

test('scorecard defaults stay backward compatible and unknown style/barStyle values fall back safely', async () => {
  const rt = await createRuntime(tool, makeHost());
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated() as string;
    assert.match(html, /data-style="classic"/);
    assert.match(html, /data-bar-style="solid"/);
    assert.match(html, /--qs-on-accent:/);
    assert.match(html, /--qs-muted:/);
    assert.match(html, /--qs-edge:/);
    assert.equal(rt.getHydratedString('{{#each rows}}{{index}},{{/each}}'), '01,02,03,04,05,06,07,08,');
    assert.equal(rt.getHydratedString('{{#each rows}}{{verdict}},{{/each}}'), 'Strong,Mixed,Strong,Mixed,Open,Strong,Strong,Mixed,');

    await rt.setInput('style', 'nonexistent' as InputValue);
    await rt.setInput('barStyle', 'nonexistent' as InputValue);
    assert.deepEqual(rt.hookErrors, []);
    assert.equal(rt.getHydratedString('{{style}}'), 'classic');
    assert.equal(rt.getHydratedString('{{barStyle}}'), 'solid');
  } finally {
    rt.destroy();
  }
});

test('scorecard renders every style and barStyle across grounds with readable contrast', async () => {
  const styles = ['classic', 'executive', 'sanctuary', 'signal', 'editorial', 'minimal'];
  const barStyles = ['solid', 'segmented', 'outline', 'pill'];
  const grounds = ['tint', 'lead', 'ink', 'surface'];
  const rt = await createRuntime(tool, makeHost());
  try {
    for (const style of styles) {
      await rt.setInput('style', style);
      for (const ground of grounds) {
        await rt.setInput('ground', ground);
        assert.deepEqual(rt.hookErrors, []);
        const html = rt.getHydrated() as string;
        assert.ok(html.includes(`data-style="${style}"`), `data-style="${style}" rendered`);
        assert.ok(!html.includes('{color.semantic.'), 'no unresolved token');
        const ink = rt.getHydratedString('{{surfaceInk}}');
        const paper = rt.getHydratedString('{{surfacePaper}}');
        const onAccent = rt.getHydratedString('{{surfaceOnAccent}}');
        const accent = rt.getHydratedString('{{surfaceAccent}}');
        assert.ok(color.contrast(ink, paper) >= 4.5, `${style}/${ground} body contrast`);
        assert.ok(color.contrast(onAccent, accent) >= 4.5, `${style}/${ground} accent contrast`);
      }
      if (style === 'signal') {
        const html = rt.getHydrated() as string;
        assert.match(html, /\.qs-page\[data-style="signal"\] \.qs-head \.qs-kicker/);
      }
    }
    for (const barStyle of barStyles) {
      await rt.setInput('barStyle', barStyle);
      assert.deepEqual(rt.hookErrors, []);
      assert.ok((rt.getHydrated() as string).includes(`data-bar-style="${barStyle}"`));
    }
  } finally {
    rt.destroy();
  }
});

test('scorecard curated examples validate against declared inputs and render cleanly', async () => {
  const inputsById = new Map(tool.manifest.inputs.map(i => [i.id, i]));
  const examples = (tool.manifest.examples ?? []) as Array<{ label?: string; values: Record<string, InputValue> }>;
  for (const example of examples) {
    for (const [id, val] of Object.entries(example.values)) {
      const def = inputsById.get(id);
      assert.ok(def, `example "${example.label}" references unknown input "${id}"`);
      if (def.type === 'select' && def.options) {
        assert.ok(
          def.options.some(o => o.value === val),
          `example "${example.label}" sets "${id}" to invalid option "${String(val)}"`,
        );
      }
    }
    const rt = await createRuntime(tool, makeHost(), example.values as Record<string, InputValue>);
    try {
      assert.deepEqual(rt.hookErrors, [], `example "${example.label}" hookErrors`);
      const html = rt.getHydrated() as string;
      assert.ok(html.length > 200, `example "${example.label}" produced markup`);
      assert.ok(!html.includes('{color.semantic.'), `example "${example.label}" has no unresolved tokens`);
      assert.ok(
        color.contrast(rt.getHydratedString('{{surfaceInk}}'), rt.getHydratedString('{{surfacePaper}}')) >= 4.5,
        `example "${example.label}" body contrast`,
      );
      assert.ok(
        color.contrast(rt.getHydratedString('{{surfaceOnAccent}}'), rt.getHydratedString('{{surfaceAccent}}')) >= 4.5,
        `example "${example.label}" accent contrast`,
      );
    } finally {
      rt.destroy();
    }
  }
});

test('scorecard hooks remain isolated and styles avoid new hardcoded hex colours', async () => {
  assert.ok(analyseIsolation(tool.hooksSource ?? '').clean);
  const css = await fetchTool('scorecard/styles.css');
  const hexMatches = css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
  const unique = new Set(hexMatches.map(h => h.toLowerCase()));
  assert.deepEqual(
    [...unique].sort(),
    ['#111827', '#2563eb', '#3d2a00', '#fff4ce', '#ffffff'],
    'only the pre-existing CSS fallback hex literals are present',
  );
  assert.doesNotMatch(css, /—|§/);
});
