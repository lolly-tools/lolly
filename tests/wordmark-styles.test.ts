// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { createNodeTextAPI } from '../packages/node-shell/src/text.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = resolve(import.meta.dirname, '..');
const fetchTool = (path: string) => readFile(resolve(ROOT, 'community', path), 'utf8');
const textApi = createNodeTextAPI({ repoRoot: ROOT });

const loadTokens = async (file: string) => JSON.parse(await readFile(resolve(ROOT, file), 'utf8'));
const startDoc = await loadTokens('brands/lolly-start/catalog/assets/lolly/tokens/brand.json');
const demoDoc = await loadTokens('brands/lolly-demo/catalog/assets/lolly/tokens/demo.json');

const STYLES = ['clean', 'editorial-caps', 'rule-above', 'rule-below', 'framed', 'pill-badge', 'accent-dot'] as const;

function makeHost(doc: Record<string, unknown>, opts: { withText?: boolean; withColor?: boolean } = {}) {
  const { withText = true, withColor = true } = opts;
  return baseHost({
    ...(withColor ? { color: makeColorApi() } : {}),
    ...(withText ? { text: textApi } : {}),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (tOpts = {}) => createTokenSet(doc, tOpts),
      resolve: async (path: string, tOpts = {}) => createTokenSet(doc, tOpts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

function parseSvg(html: string): SVGSVGElement {
  const dom = new JSDOM(html);
  const svg = dom.window.document.querySelector('svg');
  assert.ok(svg, 'expected an <svg> element');
  return svg;
}

test('wordmark manifest exposes 7 grouped picker styles, subheading, controls, sections, and valid defaults', async () => {
  const tool = await loadTool('wordmark', fetchTool);
  assert.equal(tool.manifest.version, '1.1.0');
  assert.equal(tool.manifest.isolate, true);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'hooks stay isolation-clean');

  const byId = new Map(tool.manifest.inputs.map((i) => [i.id, i]));
  assert.equal(byId.get('style')?.default, 'clean');
  assert.equal(byId.get('style')?.display, 'picker');
  assert.equal(byId.get('textCase')?.default, 'as-typed');
  assert.equal(byId.get('align')?.default, 'center');
  assert.equal(byId.get('subheading')?.default, '');
  assert.equal(byId.get('accent')?.default, '{color.semantic.primary}');
  assert.equal(byId.get('padding')?.default, 0);

  const styleOpts = byId.get('style')?.options ?? [];
  assert.deepEqual(styleOpts.map((o) => o.value), [...STYLES]);
  const groups = new Set(styleOpts.map((o) => o.group));
  assert.deepEqual([...groups], ['Everyday', 'Editorial', 'Mark & Badge']);
  for (const opt of styleOpts) {
    assert.ok(opt.glyph && /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]+$/.test(opt.glyph), `valid glyph for ${opt.value}`);
  }

  assert.deepEqual(tool.manifest.render.denseSections, ['Type', 'Colour & layout']);
  assert.deepEqual(tool.manifest.render.sectionIcons, { Type: 'font', 'Colour & layout': 'palette' });
  assert.ok((tool.manifest.examples?.length ?? 0) >= 5, 'curated examples present');
});

for (const [brand, doc] of [['lolly-start', startDoc], ['lolly-demo', demoDoc]] as const) {
  test(`wordmark renders all 7 pure-path styles with real HarfBuzz outlines on ${brand}`, async () => {
    const tool = await loadTool('wordmark', fetchTool);
    const rt = await createRuntime(tool, makeHost(doc), { text: 'Aurora' });
    try {
      const seen = new Set<string>();
      for (const style of STYLES) {
        await rt.setInput('style', style);
        await rt.setInput('subheading', 'Design Studio');
        assert.deepEqual(rt.hookErrors, [], `${brand}/${style} has no hook errors`);
        const svgContent = rt.getHydratedString('{{{svgContent}}}');
        const warning = rt.getHydratedString('{{wmWarning}}');
        assert.equal(warning, '', `${brand}/${style} has no fallback warning`);
        const svg = parseSvg(svgContent);
        assert.equal(svg.querySelectorAll('text').length, 0, `${brand}/${style} emits pure paths, no live <text>`);
        assert.equal(svg.querySelectorAll('path').length, 2, `${brand}/${style} outlines both title and subtitle`);
        assert.ok(!svgContent.includes('{color.semantic.'), `${brand}/${style} leaks no unresolved token`);

        if (style === 'rule-above' || style === 'rule-below') {
          assert.equal(svg.querySelectorAll('rect').length, 1, `${style} draws one accent rule`);
        } else if (style === 'framed') {
          const rect = svg.querySelector('rect');
          assert.ok(rect && rect.getAttribute('fill') === 'none' && rect.getAttribute('stroke'), 'framed draws hairline box');
        } else if (style === 'pill-badge') {
          const rect = svg.querySelector('rect');
          assert.ok(rect && Number(rect.getAttribute('rx')) > 0, 'pill-badge draws rounded capsule');
          const pathFill = svg.querySelector('path')?.getAttribute('fill') ?? '';
          const bgFill = rect.getAttribute('fill') ?? '';
          const ratio = makeColorApi().contrast(pathFill, bgFill);
          assert.ok(ratio >= 4.5, `${brand}/pill-badge ink contrast ${ratio.toFixed(2)} >= 4.5 (${pathFill} on ${bgFill})`);
        } else if (style === 'accent-dot') {
          assert.equal(svg.querySelectorAll('circle').length, 1, 'accent-dot draws one geometric dot');
        }
        seen.add(svgContent);
      }
      assert.equal(seen.size, STYLES.length, `${brand}: every style produces distinct SVG geometry`);
    } finally {
      rt.destroy();
    }
  });
}

test('wordmark editorial-caps auto-uppercases, alignment shifts layout, and default clean keeps tight single-path output', async () => {
  const tool = await loadTool('wordmark', fetchTool);
  const rt = await createRuntime(tool, makeHost(demoDoc), { text: 'atelier' });
  try {
    const cleanSvg = parseSvg(rt.getHydratedString('{{{svgContent}}}'));
    assert.equal(cleanSvg.getAttribute('aria-label'), 'atelier');
    assert.equal(cleanSvg.querySelectorAll('path').length, 1);
    assert.equal(cleanSvg.querySelectorAll('g, rect, circle').length, 0, 'default clean keeps exact single-path structure');

    await rt.setInput('style', 'editorial-caps');
    const edSvg = parseSvg(rt.getHydratedString('{{{svgContent}}}'));
    assert.equal(edSvg.getAttribute('aria-label'), 'ATELIER', 'editorial-caps auto-uppercases as-typed input');

    await rt.setInput('textCase', 'lower');
    assert.equal(parseSvg(rt.getHydratedString('{{{svgContent}}}')).getAttribute('aria-label'), 'atelier', 'explicit lower overrides auto-uppercase');

    await rt.setInput('style', 'rule-below');
    await rt.setInput('subheading', 'Zurich');
    await rt.setInput('align', 'left');
    const leftX = Number(parseSvg(rt.getHydratedString('{{{svgContent}}}')).querySelector('rect')?.getAttribute('x'));
    await rt.setInput('align', 'right');
    const rightX = Number(parseSvg(rt.getHydratedString('{{{svgContent}}}')).querySelector('rect')?.getAttribute('x'));
    assert.ok(rightX > leftX, `rule shifts right (${rightX} > ${leftX})`);

    const tight = rt.getHydratedString('{{{svgContent}}}');
    await rt.setInput('padding', 40);
    const padded = rt.getHydratedString('{{{svgContent}}}');
    const vbW = (s: string) => Number(parseSvg(s).getAttribute('viewBox')!.split(' ')[2]);
    assert.ok(vbW(padded) > vbW(tight), 'padding widens the viewBox symmetrically');
  } finally {
    rt.destroy();
  }
});

test('wordmark pill-badge selects high-contrast ink even without host.color', async () => {
  const tool = await loadTool('wordmark', fetchTool);
  const colorApi = makeColorApi();
  for (const [accent, expectedInk] of [['#0c322c', '#ffffff'], ['#f5f5dc', '#111111']] as const) {
    const rt = await createRuntime(tool, makeHost(startDoc, { withColor: false }), {
      text: 'LIVE',
      style: 'pill-badge',
      accent,
    });
    try {
      const svg = parseSvg(rt.getHydratedString('{{{svgContent}}}'));
      const fill = svg.querySelector('path')?.getAttribute('fill');
      assert.equal(fill, expectedInk, `accent ${accent} picks ${expectedInk}`);
      assert.ok(colorApi.contrast(fill!, accent) >= 4.5);
    } finally {
      rt.destroy();
    }
  }
});

test('wordmark falls back honestly to live <text> with wmWarning when host.text is absent', async () => {
  const tool = await loadTool('wordmark', fetchTool);
  const rt = await createRuntime(tool, makeHost(startDoc, { withText: false }), {
    text: 'Fallback',
    style: 'framed',
    subheading: 'Offline host',
  });
  try {
    const svg = parseSvg(rt.getHydratedString('{{{svgContent}}}'));
    const warning = rt.getHydratedString('{{wmWarning}}');
    assert.ok(warning.includes('Could not outline'), `expected honest fallback warning, got: ${warning}`);
    assert.equal(svg.querySelectorAll('text').length, 2, 'renders title and subheading as live text');
    assert.equal(svg.querySelectorAll('rect').length, 1, 'preserves framed treatment in fallback mode');
  } finally {
    rt.destroy();
  }
});
