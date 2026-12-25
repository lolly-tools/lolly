// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { baseHost } from './helpers/host.ts';

const fetchTool = (path: string) => readFile(new URL(`../community/${path}`, import.meta.url), 'utf8');
const startDoc = JSON.parse(
  await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;
const demoDoc = JSON.parse(
  await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;

const STYLES = ['classic', 'gallery', 'sanctuary', 'editorial', 'monolith', 'minimal'] as const;

function svgLogo(name: string, w = 200, h = 100) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#222222"/></svg>`;
  return {
    logo: {
      source: 'user',
      id: name,
      type: 'vector',
      format: 'svg',
      url: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'),
      meta: { baked: true, name },
    },
  };
}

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

const tool: any = await loadTool('logo-wall', fetchTool);

test('manifest declares 1.13.0, denseSections, style presets and curated examples', () => {
  const m = tool.manifest;
  assert.equal(m.version, '1.13.0');
  for (const sec of ['Layout', 'Tiers', 'Vector ink', 'Step & repeat', 'Treatment']) {
    assert.ok(m.render.denseSections.includes(sec), `missing denseSection: ${sec}`);
  }

  const styleInput = m.inputs.find((i: { id: string }) => i.id === 'style');
  assert.ok(styleInput);
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(
    styleInput.options.map((o: { value: string }) => o.value),
    [...STYLES],
  );

  assert.ok(Array.isArray(m.examples) && m.examples.length >= 4);
  for (const ex of m.examples) {
    assert.ok(Array.isArray(ex.values.logos) && ex.values.logos.length > 0);
    for (const row of ex.values.logos) {
      assert.match(row.logo.id, /^\/tools\/logo-wall\/assets\/[a-z0-9-]+\.svg$/);
    }
  }
});

test('each visual style emits its own distinctive SVG chrome and classic stays clean', async () => {
  const logos = [svgLogo('alpha'), svgLogo('beta'), svgLogo('gamma'), svgLogo('delta')];

  const renderStyle = async (style: string, extra: Record<string, unknown> = {}) => {
    const rt = await createRuntime(tool, hostWithTokens(startDoc), { logos, style, ...extra });
    try {
      assert.deepEqual(rt.hookErrors, []);
      return new JSDOM(rt.getHydrated() as string).window.document;
    } finally {
      rt.destroy();
    }
  };

  const classic = await renderStyle('classic');
  assert.equal(classic.querySelector('.lw-cell-mat, .lw-monolith-band, .lw-editorial-rule, .lw-sanctuary-rule, .lw-minimal-rule, .lw-index'), null);

  const gallery = await renderStyle('gallery');
  assert.ok(gallery.querySelector('.lw-gallery-frame'));
  assert.equal(gallery.querySelectorAll('.lw-cell-mat').length, 4);
  assert.equal(gallery.querySelectorAll('.lw-cell-mat-inner').length, 4);

  const sanctuary = await renderStyle('sanctuary');
  assert.equal(sanctuary.querySelectorAll('.lw-sanctuary-rule').length, 2);

  const editorial = await renderStyle('editorial');
  assert.ok(editorial.querySelectorAll('.lw-editorial-rule').length >= 2);
  assert.equal(editorial.querySelectorAll('.lw-editorial-vrule').length, 3);
  const indices = [...editorial.querySelectorAll('.lw-index')].map((el) => el.textContent);
  assert.deepEqual(indices, ['01', '02', '03', '04']);

  const monolith = await renderStyle('monolith');
  assert.ok(monolith.querySelector('.lw-monolith-band'));
  assert.ok(monolith.querySelector('.lw-monolith-accent'));
  assert.ok(monolith.querySelector('.lw-monolith-frame'));

  const minimal = await renderStyle('minimal');
  assert.equal(minimal.querySelectorAll('.lw-minimal-rule').length, 2);
  assert.equal(minimal.querySelector('.lw-cell-mat, .lw-editorial-vrule, .lw-monolith-band'), null);
});

test('monolith style enforces >= 4.5:1 heading and band contrast across grounds', async () => {
  const colorApi = makeColorApi();
  const logos = [
    { ...svgLogo('alpha'), tier: 'Partners' },
    { ...svgLogo('beta'), tier: 'Partners' },
  ];
  for (const ground of ['tint', 'surface', 'lead', 'ink']) {
    const rt = await createRuntime(tool, hostWithTokens(demoDoc), {
      logos,
      style: 'monolith',
      ground,
      vectorizeAll: true,
    });
    try {
      assert.deepEqual(rt.hookErrors, []);
      const doc = new JSDOM(rt.getHydrated() as string).window.document;
      const bandFill = doc.querySelector('.lw-monolith-band')?.getAttribute('fill');
      const headingFill = doc.querySelector('.lw-heading')?.getAttribute('fill');
      assert.ok(bandFill && headingFill);
      const contrast = colorApi.contrast(headingFill, bandFill);
      assert.ok(contrast >= 4.5, `monolith/${ground}: contrast ${contrast} (${headingFill} on ${bandFill})`);
    } finally {
      rt.destroy();
    }
  }
});

test('editorial index labels meet >= 4.5:1 contrast and styles adapt to repeat and pair', async () => {
  const colorApi = makeColorApi();
  const logos = [svgLogo('alpha'), svgLogo('beta'), svgLogo('gamma')];

  const ed = await createRuntime(tool, hostWithTokens(demoDoc), {
    logos,
    style: 'editorial',
    ground: 'surface',
    transparentBg: false,
  });
  try {
    const doc = new JSDOM(ed.getHydrated() as string).window.document;
    const bg = doc.querySelector('svg > rect')?.getAttribute('fill');
    const idxFill = doc.querySelector('.lw-index')?.getAttribute('fill');
    assert.ok(bg && idxFill);
    const contrast = colorApi.contrast(idxFill, bg);
    assert.ok(contrast >= 4.5, `editorial index contrast ${contrast} (${idxFill} on ${bg})`);
  } finally {
    ed.destroy();
  }

  // Repeat mode suppresses per-cell index labels/mats to keep clipped backdrop clean.
  const rep = await createRuntime(tool, hostWithTokens(startDoc), {
    logos,
    style: 'gallery',
    repeat: 'brick',
    repeatRows: 4,
  });
  try {
    assert.deepEqual(rep.hookErrors, []);
    const doc = new JSDOM(rep.getHydrated() as string).window.document;
    assert.ok(doc.querySelector('.lw-gallery-frame'));
    assert.equal(doc.querySelectorAll('.lw-cell-mat').length, 0);
  } finally {
    rep.destroy();
  }

  // Pair lockup still renders monolith band with crisp joiner rule.
  const pair = await createRuntime(tool, hostWithTokens(startDoc), {
    logos: [svgLogo('alpha'), svgLogo('beta')],
    arrangement: 'pair',
    style: 'monolith',
  });
  try {
    assert.deepEqual(pair.hookErrors, []);
    const doc = new JSDOM(pair.getHydrated() as string).window.document;
    assert.ok(doc.querySelector('.lw-monolith-band'));
    assert.ok(doc.querySelector('.lw-rule'));
  } finally {
    pair.destroy();
  }
});

test('new style copy is free of vernacular issues and SUSE greens', async () => {
  const styleInput = tool.manifest.inputs.find((i: { id: string }) => i.id === 'style');
  const strings = [
    styleInput.help ?? '',
    ...tool.manifest.examples!.slice(1).map((e: { label?: string }) => e.label ?? ''),
  ];
  for (const s of strings) {
    assert.ok(!/[\u2014\u00a7\u200b\ufeff]/.test(s), `forbidden char in: ${s}`);
    assert.ok(!/\bit\.(?:\s|$)/.test(s), `sentence ends in "it." in: ${s}`);
  }
  const css = await fetchTool('logo-wall/styles.css');
  const tpl = await fetchTool('logo-wall/template.html');
  for (const green of ['#30ba78', '#0c322c', '#90ebcd']) {
    assert.ok(!css.toLowerCase().includes(green), `found SUSE green in styles.css`);
    assert.ok(!tpl.toLowerCase().includes(green), `found SUSE green in template.html`);
  }
});
