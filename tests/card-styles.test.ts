// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { addColourway, liftToColourways } from '../engine/src/colourway.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { hasIcon } from '../shells/web/src/lib/icons.ts';
import { baseHost } from './helpers/host.ts';

const BASELINE_DEFAULT_SHA256 = '9bfb3459bb0537e894a7be4bf97ee188a3d6833c04e653accf782c2a5bba95e7';
const CARD_STYLES = ['classic', 'sanctuary', 'editorial', 'contrast', 'framed', 'tinted'] as const;

const fetchTool = (p: string): Promise<string> => readFile(new URL(`../community/${p}`, import.meta.url), 'utf8');
const startDoc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const sectionVocab = JSON.parse(await readFile(new URL('../schemas/section-vocabulary.json', import.meta.url), 'utf8')) as {
  sections: Record<string, { band: string; glyph: string }>;
};

const lifted = liftToColourways(startDoc, { id: 'main', name: 'Main' });
assert.ok(lifted.ok);
const added = addColourway(lifted.doc, {
  id: 'harbour',
  name: 'Harbour',
  values: {
    light: { primary: '#14365d', 'on-primary': '#ffffff', secondary: '#b8860b' },
    dark: { primary: '#93c5fd', 'on-primary': '#0f172a', secondary: '#fcd34d' },
  },
});
assert.ok(added.ok);
const colourwayDoc = added.doc;

function makeHost(doc: Record<string, unknown> = colourwayDoc) {
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (opts: Record<string, unknown> = {}) => createTokenSet(doc, opts),
      resolve: async (path: string, opts: Record<string, unknown> = {}) => createTokenSet(doc, opts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

test('card 1.1.0 manifest fixes sectionIcons, sets denseSections, adds style presets and preserves examples', async () => {
  const tool: any = await loadTool('card', fetchTool);
  assert.equal(tool.manifest.version, '1.1.0');
  assert.equal(tool.manifest.isolate, true);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'hooks remain isolate-clean');
  assert.equal(tool.manifest.inputs[0]?.id, 'kind');

  assert.equal(tool.manifest.render.sectionIcons?.Look, 'palette');
  assert.equal(tool.manifest.render.sectionIcons?.Treatment, 'palette');
  assert.deepEqual(tool.manifest.render.denseSections, ['Look', 'Treatment']);

  const sections = new Set<string>(
    tool.manifest.inputs.flatMap((i: any) => (typeof i.section === 'string' ? [i.section] : [])),
  );
  for (const sec of sections) {
    const icon = tool.manifest.render.sectionIcons?.[sec];
    assert.ok(icon && hasIcon(icon), `section "${sec}" maps to a valid shell icon`);
    const vocab = sectionVocab.sections[sec];
    assert.ok(vocab, `section "${sec}" exists in section-vocabulary.json`);
    assert.equal(icon, vocab.glyph, `section "${sec}" icon matches vocabulary glyph`);
  }

  const styleInput = tool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.ok(styleInput, 'style input exists');
  assert.equal(styleInput.section, 'Look');
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(styleInput.options.map((o: any) => o.value), [...CARD_STYLES]);

  const examples: any[] = tool.manifest.examples ?? [];
  assert.equal(examples.length, 7, 'keeps four existing examples and adds three curated style examples');
  for (const label of ['Message card', 'Link preview', 'Speaker highlight', 'Video title card']) {
    assert.ok(examples.some((ex: any) => ex.label === label), `preserves existing example "${label}"`);
  }
  for (const style of ['sanctuary', 'editorial', 'contrast']) {
    assert.ok(examples.some((ex: any) => ex.values?.style === style), `example showcases style "${style}"`);
  }
});

test('card default classic output stays byte-identical to 1.0.1', async () => {
  const tool: any = await loadTool('card', fetchTool);
  const rt = await createRuntime(tool, baseHost());
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    const sha = createHash('sha256').update(html).digest('hex');
    assert.equal(sha, BASELINE_DEFAULT_SHA256);
    assert.equal(html.includes('data-style='), false);
  } finally {
    rt.destroy();
  }
});

test('card style presets render cleanly across grounds with >= 4.5:1 ink contrast and zero hardcoded SUSE greens', async () => {
  const tool: any = await loadTool('card', fetchTool);
  const color = makeColorApi();
  assert.ok(!/30ba78|0c322c|90ebcd/i.test(tool.styles ?? ''), 'styles.css has no hardcoded SUSE greens');

  for (const style of CARD_STYLES) {
    assert.ok(style === 'classic' || (tool.styles ?? '').includes(`[data-style="${style}"]`), `styles.css defines "${style}"`);
    for (const ground of ['surface', 'tint', 'lead', 'ink']) {
      const rt = await createRuntime(tool, makeHost(), { style, ground, kind: 'message' });
      try {
        assert.deepEqual(rt.hookErrors, [], `${style}/${ground}: hook errors`);
        const html = rt.getHydrated();
        if (style === 'classic') assert.equal(html.includes('data-style='), false);
        else assert.ok(html.includes(`data-style="${style}"`), `${style}/${ground}: sets data-style`);

        const metrics = JSON.parse(rt.getHydratedText('{{cardMetricsJson}}'));
        assert.equal(metrics.style, style);
        assert.equal(metrics.refused, false);

        const paper = rt.getHydratedString('{{surfacePaper}}');
        const ink = rt.getHydratedString('{{surfaceInk}}');
        assert.ok(color.contrast(ink, paper) >= 4.5, `${style}/${ground}: ink contrast below 4.5:1`);
        if (style === 'contrast') {
          const accent = rt.getHydratedString('{{surfaceAccent}}');
          const accentInk = rt.getHydratedString('{{surfaceOnAccent}}');
          assert.ok(color.contrast(accentInk, accent) >= 4.5, `contrast/${ground}: accent band ink contrast below 4.5:1`);
        }
        assert.ok(!/30ba78|0c322c|90ebcd/i.test(html), `${style}/${ground}: no hardcoded SUSE greens`);
      } finally {
        rt.destroy();
      }
    }
  }
});

test('card examples all render without hook errors or overflow refusal', async () => {
  const tool: any = await loadTool('card', fetchTool);
  for (const ex of tool.manifest.examples ?? []) {
    const rt = await createRuntime(tool, makeHost(), ex.values);
    try {
      assert.deepEqual(rt.hookErrors, [], `${ex.label}: hook errors`);
      const metrics = JSON.parse(rt.getHydratedText('{{cardMetricsJson}}'));
      assert.equal(metrics.refused, false, `${ex.label}: fits canvas`);
      if (ex.values.style) assert.equal(metrics.style, ex.values.style);
    } finally {
      rt.destroy();
    }
  }
});
