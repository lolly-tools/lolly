// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const fetchTool = (path: string) => readFile(new URL(`../community/${path}`, import.meta.url), 'utf8');
const startDoc = JSON.parse(
  await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;
const demoDoc = JSON.parse(
  await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;

const PUB_THEMES = ['sanctuary', 'editorial', 'swiss', 'technical'] as const;
const LEGACY_THEMES = ['system', 'light', 'dark'] as const;
const SUSE_GREENS = ['#30ba78', '#0c322c', '#90ebcd'];

function hostWithTokens(doc: Record<string, unknown>) {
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

function parseStyleVars(docStyle: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of docStyle.split(';')) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key.startsWith('--')) out[key] = val;
  }
  return out;
}

const tool: any = await loadTool('multi-page-pdf', fetchTool);

test('manifest declares 1.4.0, denseSections, all 7 theme options and 4 curated examples', () => {
  const m = tool.manifest;
  assert.equal(m.version, '1.4.0');
  assert.ok(Array.isArray(m.render?.denseSections) && m.render.denseSections.length >= 3);
  for (const sec of ['Typography', 'Cover', 'Back page', 'Treatment']) {
    assert.ok(m.render.denseSections.includes(sec), `missing denseSection: ${sec}`);
  }

  const themeInput = m.inputs.find((i: { id: string }) => i.id === 'theme');
  assert.ok(themeInput);
  assert.equal(themeInput.default, 'system');
  const values = themeInput.options.map((o: { value: string }) => o.value);
  assert.deepEqual(values, [...LEGACY_THEMES, ...PUB_THEMES]);

  assert.ok(Array.isArray(m.examples) && m.examples.length === 4);
  const exThemes = m.examples.map((e: { values: { theme?: string } }) => e.values.theme);
  assert.deepEqual(exThemes, [...PUB_THEMES]);

  const inputIds = new Set(m.inputs.map((i: { id: string }) => i.id));
  for (const ex of m.examples) {
    assert.ok(!('theme' in ex) || ex.theme === 'light' || ex.theme === 'dark');
    for (const key of Object.keys(ex.values)) {
      assert.ok(inputIds.has(key), `example references unknown input: ${key}`);
    }
  }
});

test('legacy themes keep publication chrome off while new themes enable editorial structure', async () => {
  for (const theme of LEGACY_THEMES) {
    const rt = await createRuntime(tool, hostWithTokens(startDoc), { theme, brandLogo: false });
    try {
      assert.deepEqual(rt.hookErrors, []);
      const html = rt.getHydrated() as string;
      const dom = new JSDOM(html);
      const doc = dom.window.document;
      assert.ok(doc.querySelector(`.mpdf-theme-${theme}`));
      assert.equal(doc.querySelector('.mpdf-cover-kicker'), null, `${theme} omits cover kicker`);
      assert.equal(doc.querySelector('.mpdf-running-head'), null, `${theme} omits running header`);
      assert.equal(doc.querySelector('.mpdf-cell-num'), null, `${theme} omits cell indices`);
    } finally {
      rt.destroy();
    }
  }

  const margins: Record<string, number> = {};
  for (const theme of PUB_THEMES) {
    const rt = await createRuntime(tool, hostWithTokens(startDoc), { theme, brandLogo: false });
    try {
      assert.deepEqual(rt.hookErrors, []);
      const html = rt.getHydrated() as string;
      const dom = new JSDOM(html);
      const doc = dom.window.document;
      assert.ok(doc.querySelector(`.mpdf-theme-${theme}`));
      assert.ok(doc.querySelector('.mpdf-cover-kicker'), `${theme} renders cover kicker`);
      assert.ok(doc.querySelector('.mpdf-running-head'), `${theme} renders running header`);
      assert.ok(doc.querySelector('.mpdf-cell-num'), `${theme} renders cell indices`);
      assert.ok(!html.includes('{color.semantic.'), `${theme} leaves no unresolved tokens`);
      const vars = parseStyleVars(rt.getHydratedString('{{docStyle}}'));
      margins[theme] = parseFloat(vars['--margin-x'] ?? '0');
    } finally {
      rt.destroy();
    }
  }
  assert.ok(margins.sanctuary! > margins.swiss!, 'sanctuary uses wider margins than swiss');
});

test('all 4 publication examples render cleanly with valid PDF page boxes', async () => {
  for (const ex of tool.manifest.examples!) {
    const rt = await createRuntime(tool, hostWithTokens(demoDoc), { ...ex.values, brandLogo: false });
    try {
      assert.deepEqual(rt.hookErrors, [], ex.label);
      const html = rt.getHydrated() as string;
      const dom = new JSDOM(html);
      const pages = dom.window.document.querySelectorAll('[data-pdf-page]');
      assert.ok(pages.length >= 3, `${ex.label}: cover + content + back pages`);
      assert.ok(dom.window.document.querySelector(`.mpdf-theme-${ex.values.theme}`));
      assert.ok(!html.includes('{color.semantic.'));
    } finally {
      rt.destroy();
    }
  }
});

test('publication themes guarantee >= 4.5:1 ink contrast across grounds and custom backgrounds', async () => {
  const colorApi = makeColorApi();
  const grounds = ['tint', 'surface', 'lead', 'ink'];
  const customBgs = ['', '#121820', '#faf6f0'];

  for (const theme of PUB_THEMES) {
    for (const ground of grounds) {
      for (const bg of customBgs) {
        const rt = await createRuntime(tool, hostWithTokens(demoDoc), {
          theme,
          ground,
          coverBg: bg,
          backBg: bg,
          brandLogo: false,
        });
        try {
          assert.deepEqual(rt.hookErrors, []);
          const vars = parseStyleVars(rt.getHydratedString('{{docStyle}}'));
          const coverC = colorApi.contrast(vars['--cover-ink']!, vars['--cover-bg']!);
          const bodyC = colorApi.contrast(vars['--ink']!, vars['--paper']!);
          const backC = colorApi.contrast(vars['--back-ink']!, vars['--back-bg']!);
          assert.ok(coverC >= 4.5, `${theme}/${ground}/${bg || 'default'} cover contrast ${coverC}`);
          assert.ok(bodyC >= 4.5, `${theme}/${ground}/${bg || 'default'} body contrast ${bodyC}`);
          assert.ok(backC >= 4.5, `${theme}/${ground}/${bg || 'default'} back contrast ${backC}`);
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('hooks stay isolation-clean, free of hardcoded SUSE greens, and vernacular-clean', async () => {
  assert.equal(analyseIsolation(tool.hooksSource!).clean, true);
  const sources = [
    await fetchTool('multi-page-pdf/tool.json'),
    await fetchTool('multi-page-pdf/hooks.js'),
    await fetchTool('multi-page-pdf/template.html'),
  ];
  for (const src of sources) {
    for (const green of SUSE_GREENS) {
      assert.ok(!src.toLowerCase().includes(green), `found hardcoded SUSE green ${green}`);
    }
  }

  const themeInput = tool.manifest.inputs.find((i: { id: string }) => i.id === 'theme');
  const strings = [
    themeInput.help ?? '',
    ...tool.manifest.examples!.map((e: { label?: string }) => e.label ?? ''),
  ];
  for (const s of strings) {
    assert.ok(!/[\u2014\u00a7\u200b\ufeff]/.test(s), `forbidden char in: ${s}`);
    assert.ok(!/\bit\.(?:\s|$)/.test(s), `sentence ends in "it." in: ${s}`);
  }
});
