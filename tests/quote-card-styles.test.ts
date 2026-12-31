// SPDX-License-Identifier: MPL-2.0
/**
 * Quote Card (community/quote-card) style presets, progressive sections,
 * curated examples, and brand-token contrast checks.
 *
 * Run with: node --test tests/quote-card-styles.test.ts
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const root = new URL('../community/', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, root), 'utf8');
const tool = await loadTool('quote-card', read);
const manifest = JSON.parse(await read('quote-card/tool.json'));
const stylesCss = await read('quote-card/styles.css');
const hooksSource = await read('quote-card/hooks.js');

const EXPECTED_STYLES = ['classic', 'sanctuary', 'swiss', 'editorial', 'contrast', 'tinted'];
const SUSE_GREENS = ['#30ba78', '#0c322c', '#90ebcd', '#00a575'];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function hostFor(doc: unknown, selection: Record<string, string>) {
  const set = createTokenSet(doc, { selection } as never);
  return baseHost({
    tokens: {
      resolve: async (ref: string) => set.resolve(ref),
      get: async () => set,
      colors: async () => [],
    },
  });
}

test('quote-card manifest has the style preset and progressive sections', async () => {
  assert.equal(manifest.version, '1.4.0');
  assert.equal(manifest.engineVersion, '^1.293.0');

  const styleInput = manifest.inputs.find((i: { id: string }) => i.id === 'style');
  assert.ok(styleInput, 'style input exists');
  assert.equal(styleInput.type, 'select');
  assert.equal(styleInput.default, 'classic');
  assert.equal(styleInput.section, 'Look');
  assert.deepEqual(
    styleInput.options.map((o: { value: string }) => o.value),
    EXPECTED_STYLES,
  );

  // Verify progressive sections and icons.
  const iconsSource = await readFile(new URL('../shells/web/src/lib/icons.ts', import.meta.url), 'utf8');
  const iconNames = new Set([...iconsSource.matchAll(/^ {2}([a-zA-Z0-9_]+):/gm)].map((m) => m[1]));
  const sectionsUsed = new Set<string>(
    manifest.inputs.map((i: { section?: string }) => i.section).filter(Boolean),
  );
  for (const expected of ['Attribution', 'Source', 'Look', 'Picture behind', 'Treatment', 'Motion']) {
    assert.ok(sectionsUsed.has(expected), `section ${expected} is used`);
    const icon = manifest.render.sectionIcons?.[expected];
    assert.ok(typeof icon === 'string' && iconNames.has(icon), `section ${expected} has valid icon ${icon}`);
  }
  assert.deepEqual(manifest.render.denseSections, ['Attribution', 'Source', 'Treatment']);
  for (const dense of manifest.render.denseSections) {
    assert.ok(sectionsUsed.has(dense), `denseSection ${dense} matches an input section`);
  }
});

test('classic style preserves default markup identically and omits extra class', async () => {
  const inputs = { quote: 'Say less.', name: 'Ada', role: 'Editor', layout: 'beside', ground: 'lead' };
  const without = await createRuntime(tool, baseHost(), inputs);
  const explicit = await createRuntime(tool, baseHost(), { ...inputs, style: 'classic' });
  try {
    assert.equal(explicit.getHydrated(), without.getHydrated());
    assert.doesNotMatch(explicit.getHydrated(), /qc-style-/);
  } finally {
    without.destroy();
    explicit.destroy();
  }

  const fromUrl = parseUrlState('quote=Say+less.&layout=pull&style=editorial', tool.manifest);
  assert.equal(fromUrl.values.style, 'editorial');
});

test('non-classic styles apply qc-style class and pass WCAG contrast across brand tokens', async () => {
  const demo = JSON.parse(await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));
  const start = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
  const systems: Array<[string, unknown, Record<string, string>]> = [
    ['Lolly Start light', start, { '': 'light' }],
    ['Lolly Start dark', start, { '': 'dark' }],
    ['Lolly Demo spearmint light', demo, { '': 'light', colourway: 'spearmint' }],
    ['Lolly Demo midnight dark', demo, { '': 'dark', colourway: 'midnight' }],
    ['Lolly Demo spring light', demo, { '': 'light', colourway: 'spring' }],
  ];

  for (const [name, doc, selection] of systems) {
    const host = hostFor(doc, selection);
    for (const style of EXPECTED_STYLES.filter((s) => s !== 'classic')) {
      for (const ground of ['paper', 'ink', 'lead']) {
        const rt = await createRuntime(tool, host, {
          quote: 'Quiet clarity outlasts noise.',
          phrase: 'clarity',
          layout: 'marker',
          style,
          ground,
        });
        try {
          assert.deepEqual(rt.hookErrors, [], `${name} ${style} ${ground}`);
          const html = rt.getHydrated();
          assert.match(html, new RegExp(`qc-style-${style}`), `${name} ${style} ${ground}: class applied`);
          const inlineStyle = /class="qc [^"]*" style="([^"]+)"/.exec(html)?.[1];
          assert.ok(inlineStyle, `${name} ${style} ${ground}: inline vars emitted`);
          const vars = Object.fromEntries(inlineStyle.split(';').map((p) => p.split(':')) as [string, string][]);
          assert.ok(vars['--qc-ground'] && vars['--qc-ink'], `${name} ${style} ${ground}: ground + ink vars`);
          const bodyRatio = contrast(vars['--qc-ink']!, vars['--qc-ground']!);
          assert.ok(bodyRatio >= 4.49, `${name} ${style} ${ground}: ink contrast ${bodyRatio.toFixed(2)}:1`);
          const hlRatio = contrast(vars['--qc-hl-ink']!, vars['--qc-hl-bg']!);
          assert.ok(hlRatio >= 4.49, `${name} ${style} ${ground}: marker contrast ${hlRatio.toFixed(2)}:1`);
          const emRatio = contrast(vars['--qc-em']!, vars['--qc-ground']!);
          assert.ok(emRatio >= 4.49, `${name} ${style} ${ground}: emphasis contrast ${emRatio.toFixed(2)}:1`);
          const decoRatio = contrast(vars['--qc-deco']!, vars['--qc-ground']!);
          assert.ok(decoRatio >= 2.9, `${name} ${style} ${ground}: deco contrast ${decoRatio.toFixed(2)}:1`);
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('plain ornament still strips decorative chrome on new styles', async () => {
  for (const style of EXPECTED_STYLES) {
    const rt = await createRuntime(tool, baseHost(), {
      quote: 'Plain and clear.',
      layout: 'beside',
      style,
      ornament: 'plain',
    });
    try {
      const html = rt.getHydrated();
      assert.match(html, /qc-plain/);
      assert.doesNotMatch(html, /class="qc-mark"/);
    } finally {
      rt.destroy();
    }
  }
});

test('curated examples are schema-valid and render cleanly across diverse layouts and styles', async () => {
  assert.ok(Array.isArray(manifest.examples));
  assert.ok(manifest.examples.length >= 5 && manifest.examples.length <= 6);

  const inputById = new Map<string, { type: string; options?: Array<{ value: string }> }>(
    manifest.inputs.map((i: { id: string; type: string; options?: Array<{ value: string }> }) => [i.id, i]),
  );
  const seenLayouts = new Set<string>();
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
    if (typeof example.values.layout === 'string') seenLayouts.add(example.values.layout);
    if (typeof example.values.style === 'string') seenStyles.add(example.values.style);

    const rt = await createRuntime(tool, baseHost(), example.values);
    try {
      assert.deepEqual(rt.hookErrors, [], `example[${idx}] hook errors`);
      const html = rt.getHydrated();
      assert.ok(html.length > 80, `example[${idx}] rendered markup`);
    } finally {
      rt.destroy();
    }
  }

  assert.ok(seenLayouts.size >= 4, 'examples span at least 4 layouts');
  assert.ok(seenStyles.size >= 5, 'examples showcase at least 5 styles');
});

test('quote-card keeps zero hardcoded SUSE greens and remains Worker-safe', () => {
  const combined = `${JSON.stringify(manifest)}\n${hooksSource}\n${stylesCss}`.toLowerCase();
  for (const hex of SUSE_GREENS) {
    assert.ok(!combined.includes(hex), `no hardcoded SUSE green ${hex}`);
  }
  assert.equal(analyseIsolation(hooksSource).clean, true);
});
