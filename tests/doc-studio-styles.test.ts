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

test('doc-studio 1.7.0 manifest organises sections, icons, denseSections, themes and examples', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  assert.equal(tool.manifest.version, '1.7.0');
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

test('doc-studio markdown input renders structured blocks, infers title, strips unsafe links and exports mdSource', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  const md = [
    '# Set up the OCI registry',
    '',
    'Needed `oci_registry_url` with **bold**, *italic*, ~~old~~ and [safe](https://example.com) plus [bad](javascript:alert(1)).',
    '',
    '## Steps #',
    '',
    '- Check tooling',
    '  1. Verify Helm',
    '  2. Push image',
    '- Confirm rollout',
    '',
    '> Keep credentials out of logs.',
    '',
    '```bash',
    'helm status zot -n oci-registry',
    '```',
    '',
    '| Key | Value |',
    '| --- | --- |',
    '| host | registry.internal |',
    '',
    '---',
    '',
    '![diagram](https://example.com/diagram.png)',
    '![blocked](javascript:alert(2))',
  ].join('\n');

  const rt = await createRuntime(tool, makeHost(), { markdown: md, theme: 'technical', font: 'SUSE Mono' });
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    assert.ok(html.includes('<h1 class="doc-h doc-h1"'), 'renders h1');
    assert.ok(html.includes('<span class="doc-footer-title">Set up the OCI registry</span>'), 'infers footer docTitle from H1');
    assert.ok(html.includes('<code class="doc-code">oci_registry_url</code>'), 'preserves snake_case inside inline code');
    assert.ok(html.includes('<strong>bold</strong>') && html.includes('<em>italic</em>') && html.includes('<s>old</s>'), 'renders inline marks');
    assert.ok(html.includes('<a href="https://example.com">safe</a>'), 'keeps safe link');
    assert.ok(!html.includes('javascript:'), 'strips unsafe link and image schemes');
    assert.ok(html.includes('<ol class="doc-ol">') && html.includes('<ul class="doc-ul">'), 'renders nested lists');
    assert.ok(html.includes('<blockquote class="doc-quote">'), 'renders blockquote');
    assert.ok(html.includes('helm status zot -n oci-registry'), 'renders fenced code block');
    assert.ok(html.includes('class="doc-table doc-tb-rows'), 'renders pipe table');
    assert.ok(html.includes('<hr class="doc-hr">'), 'renders horizontal rule');
    assert.ok(html.includes('<img src="https://example.com/diagram.png" alt="diagram">'), 'keeps safe image');
    assert.ok(!html.includes('blocked'), 'drops unsafe standalone image');
    const mdOut = rt.getHydratedString('{{{mdSource}}}');
    assert.ok(mdOut.includes('# Set up the OCI registry'), 'exports markdown heading');
    assert.ok(mdOut.includes('helm status zot -n oci-registry'), 'exports markdown code block');
    assert.ok(mdOut.includes('| host | registry.internal |'), 'exports markdown table');
    assert.ok(!mdOut.includes('javascript:'), 'exported markdown omits unsafe URL');
    // Default header stays off when brandLogo=false and docDate=''
    assert.equal(html.includes('doc-header'), false);
  } finally {
    rt.destroy();
  }
});

test('doc-studio brandLogo and docDate render page-1 header only and warn when logo is missing', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  const logoDoc = structuredClone(colourwayDoc) as Record<string, any>;
  const target = logoDoc.base ?? logoDoc;
  target.asset = {
    logo: {
      'horizontal-primary': { $type: 'asset', $value: 'brand-wordmark' },
      'horizontal-primary-reverse': { $type: 'asset', $value: 'brand-wordmark-rev' },
    },
  };
  const requested: string[] = [];
  const hostWithLogo = baseHost({
    color: makeColorApi(),
    assets: {
      get: async (id: string) => {
        requested.push(id);
        if (id === 'brand-wordmark') return { id, url: 'https://cdn.example/logo-light.svg' };
        if (id === 'brand-wordmark-rev') return { id, url: 'https://cdn.example/logo-dark.svg' };
        return null;
      },
      query: async () => [],
    },
    tokens: {
      get: async (opts: Record<string, unknown> = {}) => createTokenSet(logoDoc, opts),
      resolve: async (path: string, opts: Record<string, unknown> = {}) => createTokenSet(logoDoc, opts).resolve(path),
      snapshot: async () => ({ document: logoDoc, system: null, version: null, selection: { choices: {} } }),
    },
  });

  const md = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1} with enough operational detail to span onto a second page cleanly.`).join('\n\n');
  const rt = await createRuntime(tool, hostWithLogo, { markdown: '# Runbook\n\n' + md, brandLogo: true, docDate: '2026-12-30', theme: 'technical' });
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    assert.ok(html.includes('https://cdn.example/logo-light.svg'), 'uses light-paper brand logo');
    assert.ok(html.includes('2026-12-30'), 'renders docDate');
    assert.equal((html.match(/<div class="doc-header">/g) ?? []).length, 1, 'header appears on page 1 only');
    assert.ok(Number(rt.getHydratedString('{{pageCount}}')) >= 2, 'multi-page document spans multiple pages');

    await rt.setInput('theme', 'dark');
    assert.deepEqual(rt.hookErrors, []);
    assert.ok(rt.getHydrated().includes('https://cdn.example/logo-dark.svg'), 'switches to reverse logo on dark paper');
  } finally {
    rt.destroy();
  }

  // Missing logo raises a warning notice without throwing.
  const rtMissing = await createRuntime(tool, makeHost(), { brandLogo: true, docDate: '2026-12-30' });
  try {
    assert.deepEqual(rtMissing.hookErrors, []);
    assert.equal(rtMissing.getNotices().brandLogo?.tone, 'warning');
    assert.ok(rtMissing.getHydrated().includes('2026-12-30'), 'still renders docDate when logo is missing');
  } finally {
    rtMissing.destroy();
  }
});

test('doc-studio workhorse layouts, bullet icons, callouts, task lists, placeholders and page breaks render cleanly', async () => {
  const tool: any = await loadTool('doc-studio', fetchTool);
  const assetHost = baseHost({
    color: makeColorApi(),
    assets: {
      get: async (id: string) => {
        if (id === 'brand/icons/check') return { id, url: 'https://cdn.example/check.svg' };
        if (id === 'brand/bg/strip') return { id, url: 'https://cdn.example/strip.svg' };
        if (id === 'brand/hero/shot') return { id, url: 'https://cdn.example/hero.png' };
        return null;
      },
      query: async () => [],
    },
    tokens: {
      get: async (opts: Record<string, unknown> = {}) => createTokenSet(colourwayDoc, opts),
      resolve: async (path: string, opts: Record<string, unknown> = {}) => createTokenSet(colourwayDoc, opts).resolve(path),
      snapshot: async () => ({ document: colourwayDoc, system: null, version: null, selection: { choices: {} } }),
    },
  });

  const md = [
    '# Service Blueprint',
    '',
    '> [!WARNING]',
    '> Rotate credentials before production rollout.',
    '',
    '- Standard item',
    '- Second item',
    '',
    '- [x] Check registry health',
    '- [ ] Push signed image',
    '',
    '![Cluster topology](placeholder:16x9)',
    '',
    '<!-- pagebreak -->',
    '',
    '## Rollout notes',
    '',
    'Verified across staging clusters.',
  ].join('\n');

  const rt = await createRuntime(tool, assetHost, {
    markdown: md,
    pageLayout: 'cover-page',
    headerKicker: 'OPERATIONAL RUNBOOK',
    heroSubtitle: 'Deterministic branded documentation.',
    docDate: '2026-12-30',
    docMeta: 'v1.7 · Platform',
    runningHeader: 'Service Blueprint · Internal',
    showPlaceholders: true,
    coverBackdrop: 'brand/bg/strip',
    heroImage: 'brand/hero/shot',
    heroCaption: 'Control plane overview',
    bulletStyle: 'icon',
    bulletIcon: 'brand/icons/check',
    theme: 'technical',
  });
  try {
    assert.deepEqual(rt.hookErrors, []);
    const html = rt.getHydrated();
    assert.ok(html.includes('doc-page-cover'), 'renders dedicated cover page');
    assert.ok(html.includes('OPERATIONAL RUNBOOK'), 'renders eyebrow kicker');
    assert.ok(html.includes('https://cdn.example/strip.svg'), 'renders decorative band');
    assert.ok(html.includes('https://cdn.example/hero.png'), 'renders hero image');
    assert.ok(html.includes('doc-running-header'), 'renders running header on content pages');
    assert.ok(html.includes('doc-li-icon') && html.includes('https://cdn.example/check.svg'), 'renders brand icon bullets');
    assert.ok(html.includes('doc-callout-warning'), 'renders callout block');
    assert.ok(html.includes('doc-task-checked'), 'renders task list checkboxes');
    assert.ok(html.includes('doc-slot') && html.includes('Cluster topology') && html.includes('16:9 placeholder'), 'renders image placeholder slot');
    // Cover page (1) + content before pagebreak (2) + rollout notes after pagebreak (3)
    assert.ok(Number(rt.getHydratedString('{{pageCount}}')) >= 3, 'cover page and pagebreak split cleanly');
    const mdOut = rt.getHydratedString('{{{mdSource}}}');
    assert.ok(mdOut.includes('> [!WARNING]'), 'round-trips callout in markdown');
    assert.ok(mdOut.includes('- [x] Check registry health'), 'round-trips task list in markdown');
    assert.ok(mdOut.includes('![Cluster topology](placeholder:16x9)'), 'round-trips placeholder in markdown');
    assert.ok(mdOut.includes('<!-- pagebreak -->'), 'round-trips pagebreak in markdown');
  } finally {
    rt.destroy();
  }

  // Hero-split with showPlaceholders and missing bulletIcon notice
  const rtSplit = await createRuntime(tool, assetHost, {
    markdown: '# Split Layout\n\n- Alpha\n- Beta',
    pageLayout: 'hero-split',
    showPlaceholders: true,
    bulletStyle: 'icon',
    bulletIcon: 'brand/icons/missing',
    theme: 'dark',
  });
  try {
    assert.deepEqual(rtSplit.hookErrors, []);
    const html = rtSplit.getHydrated();
    assert.ok(html.includes('doc-hero-split'), 'renders hero-split layout');
    assert.ok(html.includes('Hero image slot'), 'renders dashed hero placeholder when showPlaceholders is true');
    assert.equal(rtSplit.getNotices().bulletIcon?.tone, 'warning', 'warns when bullet icon is missing');
    assert.ok(rtSplit.getHydratedString('{{docStyle}}').includes('--callout-warn:#fbbf24'), 'uses light-contrast warning hue on dark paper');
  } finally {
    rtSplit.destroy();
  }

  // Geometric bullet shape mode
  const rtCheck = await createRuntime(tool, assetHost, {
    markdown: '- Item one\n- Item two',
    bulletStyle: 'diamond',
  });
  try {
    assert.deepEqual(rtCheck.hookErrors, []);
    assert.ok(rtCheck.getHydrated().includes('data-lolly-anno-bullet="diamond"'), 'sets custom bullet style attribute');
  } finally {
    rtCheck.destroy();
  }
});
