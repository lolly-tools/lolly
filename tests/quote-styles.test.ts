// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import { makeColorApi } from '../engine/src/color-tools.ts';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const communityRoot = new URL('../community/', import.meta.url);
const quoteTool: any = await loadTool('quote', (p) => readFile(new URL(p, communityRoot), 'utf8'));
const toolSchema = JSON.parse(await readFile(new URL('../schemas/tool.schema.json', import.meta.url), 'utf8'));

const STYLES = ['classic', 'executive', 'sanctuary', 'editorial', 'signal', 'minimal'] as const;
const SUSE_GREENS = /#(?:0c322c|30ba78|90ebcd|00784f|158f5f)\b/i;

function makeTokenHost(primary = '#1e3a8a', surface = '#ffffff', text = '#111827', onPrimary = '#ffffff') {
  const set = createTokenSet({
    color: {
      semantic: {
        primary: { $type: 'color', $value: primary },
        'on-primary': { $type: 'color', $value: onPrimary },
        surface: { $type: 'color', $value: surface },
        text: { $type: 'color', $value: text },
        muted: { $type: 'color', $value: '#4b5563' },
        edge: { $type: 'color', $value: '#d1d5db' },
      },
    },
  });
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async () => set,
      resolve: async (path: string) => set.resolve(path),
      snapshot: async () => ({ document: {}, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

test('quote manifest v1.3.0 validates against tool.schema.json with denseSections and curated examples', async () => {
  const rawManifest = JSON.parse(await readFile(new URL('quote/tool.json', communityRoot), 'utf8'));
  assert.equal(rawManifest.version, '1.3.0');
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  const validate = ajv.compile(toolSchema);
  assert.equal(validate(rawManifest), true, JSON.stringify(validate.errors, null, 2));

  const styleInput = quoteTool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.ok(styleInput && styleInput.type === 'select');
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(
    styleInput.options?.map((o: any) => o.value),
    [...STYLES],
  );

  const sectionNames = new Set(quoteTool.manifest.inputs.map((i: any) => i.section).filter(Boolean));
  const dense = quoteTool.manifest.render.denseSections ?? [];
  assert.deepEqual([...dense].sort(), ['Style', 'Totals', 'Treatment']);
  for (const name of dense) {
    assert.ok(sectionNames.has(name), `denseSections entry "${name}" must match an input section`);
  }

  const examples = quoteTool.manifest.examples ?? [];
  assert.equal(examples.length, 4, '4 curated examples expected');
  for (const ex of examples) {
    const rt = await createRuntime(quoteTool, makeTokenHost(), ex.values as Record<string, InputValue>);
    try {
      assert.deepEqual(rt.hookErrors, [], `example "${ex.label}" hook errors`);
      const html = rt.getHydrated();
      assert.ok(html.length > 100, `example "${ex.label}" rendered output`);
      assert.match(html, new RegExp(`data-style="${String(ex.values.style)}"`));
      assert.notEqual(rt.getHydratedString('{{dueText}}'), '…', `example "${ex.label}" totals should resolve`);
    } finally {
      rt.destroy();
    }
  }
});

test('quote classic default stays free of data-style and matches omitted style identically', async () => {
  const host = makeTokenHost();
  const omitted = await createRuntime(quoteTool, host, { customer: 'Acme Ltd' });
  const explicit = await createRuntime(quoteTool, host, { customer: 'Acme Ltd', style: 'classic' });
  try {
    assert.equal(omitted.getHydrated(), explicit.getHydrated());
    assert.doesNotMatch(omitted.getHydrated(), /data-style=/);
    assert.doesNotMatch(omitted.getHydrated(), /--qt-panel:/);
  } finally {
    omitted.destroy();
    explicit.destroy();
  }
});

test('quote styles emit distinct data-style attributes and preserve auto-contrast ink', async () => {
  const color = makeColorApi();
  for (const palette of [
    ['#0f172a', '#ffffff', '#111827', '#ffffff'],
    ['#facc15', '#ffffff', '#111827', '#ffffff'],
  ] as const) {
    const host = makeTokenHost(...palette);
    for (const style of STYLES.slice(1)) {
      const rt = await createRuntime(quoteTool, host, { style, customer: `Client ${style}` });
      try {
        assert.deepEqual(rt.hookErrors, []);
        const html = rt.getHydrated();
        assert.match(html, new RegExp(`data-style="${style}"`));
        assert.match(html, /--qt-panel:/);
        const onAccent = rt.getHydratedString('{{surfaceOnAccent}}');
        const accent = rt.getHydratedString('{{surfaceAccent}}');
        const ink = rt.getHydratedString('{{surfaceInk}}');
        const paper = rt.getHydratedString('{{surfacePaper}}');
        assert.ok(color.contrast(onAccent, accent) >= 4.5, `${style}: onAccent contrast on accent`);
        assert.ok(color.contrast(ink, paper) >= 4.5, `${style}: ink contrast on paper`);
      } finally {
        rt.destroy();
      }
    }
  }
});

test('quote stays isolate-clean and introduces no hardcoded SUSE greens or forbidden vernacular', async () => {
  const hooks = await readFile(new URL('quote/hooks.js', communityRoot), 'utf8');
  const css = await readFile(new URL('quote/styles.css', communityRoot), 'utf8');
  const manifest = await readFile(new URL('quote/tool.json', communityRoot), 'utf8');
  assert.ok(analyseIsolation(hooks).clean, 'hooks.js must stay isolate:true clean');
  assert.doesNotMatch(css, SUSE_GREENS);
  assert.doesNotMatch(hooks, SUSE_GREENS);
  for (const text of [hooks, css, manifest]) {
    assert.doesNotMatch(text, /[—§\u200b\ufeff]/, 'no em dashes, section signs or hidden unicode');
  }
  for (const input of quoteTool.manifest.inputs) {
    if (input.help) {
      assert.doesNotMatch(input.help.trim(), /\bit\.$/i, `input "${input.id}" help must not end in "it."`);
    }
  }
});
