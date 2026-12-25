// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { createNodeHookExecutor } from '../packages/node-shell/src/hook-worker.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { hasIcon } from '../shells/web/src/lib/icons.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = new URL('../community/', import.meta.url);
const fetchTool = (path: string) => readFile(new URL(path, COMMUNITY), 'utf8');
const doc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const sectionVocab = JSON.parse(await readFile(new URL('../schemas/section-vocabulary.json', import.meta.url), 'utf8')) as {
  sections: Record<string, { band: string; glyph: string }>;
};

const STYLES = ['classic', 'sanctuary', 'swiss', 'editorial', 'bold', 'minimal'] as const;
const GROUNDS = ['tint', 'surface', 'lead', 'ink'] as const;
const LAYOUTS = ['auto', 'agenda'] as const;

// Pre-upgrade SHA-256 baseline captured on 1.2.0 before adding style support.
const DEFAULT_WEEK_SHA = '3a54afbb5c0a65d56ee6b8eee7cc45d30e0dd98a866f48c50d31c29b461e99a9';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

function tokenHost() {
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (opts = {}) => createTokenSet(doc, opts),
      resolve: async (path: string, opts = {}) => createTokenSet(doc, opts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

const tool: any = await loadTool('week', fetchTool);

test('week 1.3.0 declares styles, dense sections, valid section icons, and curated examples', () => {
  assert.equal(tool.manifest.version, '1.3.0');
  assert.equal(tool.manifest.isolate, true);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'hooks remain isolation-clean');

  const styleInput = tool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.ok(styleInput, 'style input exists');
  assert.equal(styleInput.default, 'classic');
  assert.equal(styleInput.section, 'Style');
  assert.deepEqual(
    (styleInput.options as Array<{ value: string }>).map((o) => o.value),
    [...STYLES],
  );

  const render = tool.manifest.render as {
    portable?: boolean;
    denseSections?: string[];
    sectionIcons?: Record<string, string>;
  };
  assert.equal(render.portable, true);
  assert.deepEqual(render.denseSections, ['Week', 'Style', 'Treatment']);
  const usedSections = new Set<string>(tool.manifest.inputs.flatMap((i: any) => i.section ? [i.section] : []));
  for (const section of usedSections) {
    const glyph = render.sectionIcons?.[section];
    assert.ok(glyph && hasIcon(glyph), `section "${section}" has valid shell icon "${glyph}"`);
    if (section !== 'Week') {
      assert.ok(sectionVocab.sections[section], `section "${section}" is in section-vocabulary.json`);
    }
  }

  const examples = tool.manifest.examples ?? [];
  assert.ok(examples.length >= 4 && examples.length <= 6, 'curated examples present');
  const declared = new Set(tool.manifest.inputs.map((i: any) => i.id));
  for (const ex of examples) {
    for (const key of Object.keys(ex.values)) {
      assert.ok(declared.has(key), `example "${ex.label}" sets declared input "${key}"`);
    }
  }
  const exStyles = new Set(examples.map((ex: any) => ex.values.style));
  assert.equal(exStyles.size, 5, 'examples showcase all five non-classic styles');
});

test('default classic output stays byte-identical to 1.2.0', async () => {
  const rt = await createRuntime(tool, baseHost(), {});
  const explicit = await createRuntime(tool, baseHost(), { style: 'classic' });
  const unknown = await createRuntime(tool, baseHost(), { style: 'nonexistent' });
  try {
    assert.equal(sha256(rt.getHydrated()), DEFAULT_WEEK_SHA);
    assert.equal(sha256(explicit.getHydrated()), DEFAULT_WEEK_SHA);
    assert.equal(sha256(unknown.getHydrated()), DEFAULT_WEEK_SHA);
    assert.ok(!rt.getHydrated().includes('data-style='), 'classic omits data-style attribute');
  } finally {
    rt.destroy();
    explicit.destroy();
    unknown.destroy();
  }
});

test('every style hydrates cleanly across grounds and layouts while keeping presentation hooks', async () => {
  const colorApi = makeColorApi();
  const host = tokenHost();
  for (const style of STYLES) {
    for (const ground of GROUNDS) {
      for (const layout of LAYOUTS) {
        const rt = await createRuntime(tool, host, { style, ground, layout });
        try {
          assert.deepEqual(rt.hookErrors, [], `${style}/${ground}/${layout}`);
          const html = rt.getHydrated();
          assert.ok(html.includes('data-content-surface'), 'preserves content-surface attribute');
          assert.ok(html.includes('data-content-fit'), 'preserves content-fit attribute');
          assert.ok(html.includes('data-reveal'), 'preserves reveal attribute');
          assert.ok(html.includes(`data-layout="${layout}"`), `${style}/${ground}/${layout}: layout attribute`);
          if (style === 'classic') {
            assert.ok(!html.includes('data-style='));
          } else {
            assert.ok(html.includes(`data-style="${style}"`), `${style}/${ground}/${layout}: emits data-style`);
          }
          const ink = rt.getHydratedString('{{surfaceInk}}');
          const paper = rt.getHydratedString('{{surfacePaper}}');
          const accent = rt.getHydratedString('{{surfaceAccent}}');
          const onAccent = rt.getHydratedString('{{surfaceOnAccent}}');
          assert.ok(colorApi.contrast(ink, paper) >= 4.5, `${style}/${ground}/${layout}: ink/paper contrast`);
          assert.ok(colorApi.contrast(onAccent, accent) >= 4.5, `${style}/${ground}/${layout}: onAccent/accent contrast`);
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('new styles keep zero hardcoded SUSE greens, bold kicker stays readable, and examples match worker parity', async () => {
  const css = await readFile(new URL('week/styles.css', COMMUNITY), 'utf8');
  const styleBlock = css.slice(css.indexOf('/* ── Week visual styles'));
  assert.ok(styleBlock.length > 500, 'new style CSS block present');
  for (const style of STYLES.slice(1)) {
    assert.ok(styleBlock.includes(`.qw-page[data-style="${style}"]`), `CSS rules exist for ${style}`);
  }
  assert.ok(styleBlock.includes('.qw-page[data-style="bold"] .qw-head .qw-kicker'), 'bold kicker overrides injected rule');
  assert.ok(!/#(?:30ba78|0c322c|0c9f6a)/i.test(styleBlock), 'no hardcoded SUSE greens in new styles');

  const host = tokenHost();
  for (const ex of tool.manifest.examples ?? []) {
    const inRealm = await createRuntime(tool, host, ex.values);
    const worker = await createRuntime(tool, host, ex.values, {
      hookExecutor: createNodeHookExecutor({ allowInRealmFallback: false }),
    });
    try {
      assert.deepEqual(inRealm.hookErrors, [], ex.label);
      assert.deepEqual(worker.hookErrors, [], ex.label);
      assert.equal(worker.getHydrated(), inRealm.getHydrated(), `${ex.label}: worker parity`);
    } finally {
      inRealm.destroy();
      worker.destroy();
    }
  }
});
