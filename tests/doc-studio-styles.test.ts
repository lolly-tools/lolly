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

const BASELINE_DEFAULT_SHA256 = '943f7ecefce44b186a98a6aa66dbddc5b294200405f82ca70315cb662760ded9';
const NEW_THEMES = ['sanctuary', 'editorial', 'swiss', 'technical'] as const;
const ALL_THEMES = ['system', 'light', 'dark', ...NEW_THEMES] as const;

const fetchTool = (p: string): Promise<string> => readFile(new URL(`../community/${p}`, import.meta.url), 'utf8');
const startDoc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const sectionVocab = JSON.parse(await readFile(new URL('../schemas/section-vocabulary.json', import.meta.url), 'utf8')) as {
  sections: Record<string, { band: string; glyph: string }>;
};

const lifted = liftToColourways(startDoc, { id: 'main', name: 'Main' });
assert.ok(lifted.ok);
const added = addColourway(lifted.doc, {
  id: 'slate',
  name: 'Slate',
  values: {
    light: { primary: '#1e3a5f', 'on-primary': '#ffffff', secondary: '#b45309' },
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

function readVar(style: string, name: string): string {
  const re = new RegExp(`(?:^|;)\\s*${name}:\\s*([^;]+)`);
  const match = re.exec(style);
  return match ? match[1]!.trim() : '';
}

test('doc-studio 1.6.0 manifest organises sections, icons, denseSections, themes and examples', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  assert.equal(tool.manifest.version, '1.6.0');
  assert.equal(tool.manifest.isolate, true);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'hooks remain isolate-clean');

  const themeInput = tool.manifest.inputs.find((i: any) => i.id === 'theme');
  assert.ok(themeInput, 'theme input exists');
  assert.equal(themeInput.default, 'system');
  assert.deepEqual(
    themeInput.options.map((o: any) => o.value),
    [...ALL_THEMES],
    'existing three theme options remain first followed by four curated themes',
  );

  assert.deepEqual(tool.manifest.render.denseSections, ['Sheet', 'Typography', 'Treatment']);
  const sections = new Set<string>(
    tool.manifest.inputs.flatMap((i: any) => (typeof i.section === 'string' ? [i.section] : [])),
  );
  assert.ok(sections.size >= 4, 'secondary inputs are grouped into progressive sections');
  for (const sec of sections) {
    const icon = tool.manifest.render.sectionIcons?.[sec];
    assert.ok(icon && hasIcon(icon), `section "${sec}" maps to a valid shell icon`);
    const vocab = sectionVocab.sections[sec];
    assert.ok(vocab, `section "${sec}" exists in section-vocabulary.json`);
    assert.equal(icon, vocab.glyph, `section "${sec}" icon matches vocabulary glyph`);
  }

  const examples: any[] = tool.manifest.examples ?? [];
  assert.equal(examples.length, 4, 'four curated examples showcase the four new themes');
  for (const theme of NEW_THEMES) {
    assert.ok(examples.some((ex: any) => ex.values?.theme === theme), `example exists for theme "${theme}"`);
  }
});

test('doc-studio default output stays byte-identical to 1.5.0', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  const rt = await createRuntime(tool, baseHost());
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    const sha = createHash('sha256').update(html).digest('hex');
    assert.equal(sha, BASELINE_DEFAULT_SHA256);
    assert.equal(html.includes('data-lolly-anno-theme="sanctuary"'), false);
    assert.equal(html.includes('Curated document themes'), false);
  } finally {
    rt.destroy();
  }
});

test('doc-studio new themes emit distinct CSS, maintain >= 4.5:1 ink contrast and avoid hardcoded SUSE greens', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  const color = makeColorApi();
  const seenMarginX = new Set<string>();
  const seenLineH = new Set<string>();

  for (const theme of NEW_THEMES) {
    const rt = await createRuntime(tool, makeHost(), { theme });
    try {
      assert.deepEqual(rt.hookErrors, [], `${theme}: hook errors`);
      const html = rt.getHydrated();
      assert.ok(html.includes(`data-lolly-anno-theme="${theme}"`), `${theme}: sets theme attribute`);
      assert.ok(html.includes(`.doc[data-lolly-anno-theme="${theme}"]`), `${theme}: emits theme CSS`);
      assert.ok(!/30ba78|0c322c|90ebcd/i.test(html), `${theme}: no hardcoded SUSE greens`);
      assert.ok(!html.includes('{color.semantic.'), `${theme}: no unresolved tokens`);

      const docStyle = rt.getHydratedString('{{docStyle}}');
      const paper = readVar(docStyle, '--paper');
      const ink = readVar(docStyle, '--ink');
      assert.ok(paper && ink, `${theme}: sets --paper and --ink`);
      const ratio = color.contrast(ink, paper);
      assert.ok(ratio >= 4.5, `${theme} light: ink contrast ${ratio} < 4.5`);
      seenMarginX.add(readVar(docStyle, '--margin-x'));
      seenLineH.add(readVar(docStyle, '--line-h'));

      await rt.setTokenSelection({ colourway: 'slate', '': 'dark' });
      assert.deepEqual(rt.hookErrors, [], `${theme} dark: hook errors`);
      const darkStyle = rt.getHydratedString('{{docStyle}}');
      const darkRatio = color.contrast(readVar(darkStyle, '--ink'), readVar(darkStyle, '--paper'));
      assert.ok(darkRatio >= 4.5, `${theme} dark: ink contrast ${darkRatio} < 4.5`);
    } finally {
      rt.destroy();
    }
  }

  assert.ok(seenMarginX.size >= 3, 'themes vary page margins');
  assert.equal(seenLineH.size, 4, 'each new theme carries a distinct line height');
});

test('doc-studio examples render cleanly with valid ProseMirror JSON and zero hook errors', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  for (const ex of tool.manifest.examples ?? []) {
    const parsed = JSON.parse(ex.values.content);
    assert.equal(parsed.type, 'doc', `${ex.label}: valid ProseMirror root`);
    assert.ok(Array.isArray(parsed.content) && parsed.content.length >= 2, `${ex.label}: populated content`);
    const rt = await createRuntime(tool, makeHost(), ex.values);
    try {
      assert.deepEqual(rt.hookErrors, [], `${ex.label}: hook errors`);
      const html = rt.getHydrated();
      assert.ok(html.includes(ex.values.docTitle), `${ex.label}: renders document title`);
      assert.ok(html.includes(`data-lolly-anno-theme="${ex.values.theme}"`), `${ex.label}: renders expected theme`);
      assert.ok(!html.includes('broken'), `${ex.label}: no placeholder failures`);
    } finally {
      rt.destroy();
    }
  }
});
