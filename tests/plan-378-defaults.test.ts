// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 378 M6, M7, M8 and M10 verification tests:
 *  - M6: Chart exact palette + low-contrast notice, Deck Studio & Diagram Builder palette fidelity
 *  - M7: Shared brand-logo-size helper, Link Card logo/chip/imageFit, Quote Card brandLogo/logoSize, compose asset.logo.*
 *  - M8: Restraint (ornament + shape.radius on link-card/quote-card/brief; sample flag in buildInputModel/createRuntime)
 *  - M10: Canvas sizing (followsCanvasSize on link-card, quote-card, quote, chart across 1:1, 4:5, 9:16, 16:9)
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { buildInputModel } from '../engine/src/inputs.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { composeDesignSlides } from '../engine/src/design-compose.ts';
import { neutralSlideMaster } from '../engine/src/index.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = new URL('../community/', import.meta.url);
const fetchCommunity = (path: string) => readFile(new URL(path, COMMUNITY), 'utf8');

const SVG_LOGO = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 30"><rect width="120" height="30" fill="#17232b"/></svg>',
);

function tokenHost(opts: {
  doc?: Record<string, unknown>;
  tokens?: Record<string, unknown>;
  logos?: boolean;
} = {}) {
  const map: Record<string, unknown> = {
    'color.semantic.primary': '#17232b',
    'color.semantic.on-primary': '#ffffff',
    'color.semantic.secondary': '#2a6f5c',
    'color.semantic.surface': '#ffffff',
    'color.semantic.text': '#17232b',
    'color.semantic.muted': '#556068',
    'color.semantic.edge': '#cbd3d8',
    'shape.radius': '10px',
    ...(opts.logos !== false ? {
      'asset.logo.horizontal-primary': 'brand/logo/horizontal-primary',
      'asset.logo.horizontal-primary-reverse': 'brand/logo/horizontal-primary-reverse',
    } : {}),
    ...(opts.tokens ?? {}),
  };
  return baseHost({
    tokens: {
      resolve: async (ref: string) => {
        const key = ref.startsWith('{') && ref.endsWith('}') ? ref.slice(1, -1) : ref;
        return Object.hasOwn(map, key) ? map[key] : undefined;
      },
      snapshot: async () => ({
        document: opts.doc ?? {},
        theme: 'light',
      }),
      colors: async () => [
        { path: 'color.semantic.primary', value: String(map['color.semantic.primary']) },
        { path: 'color.semantic.on-primary', value: String(map['color.semantic.on-primary']) },
        { path: 'color.semantic.secondary', value: String(map['color.semantic.secondary']) },
        { path: 'color.semantic.surface', value: String(map['color.semantic.surface']) },
        { path: 'color.semantic.text', value: String(map['color.semantic.text']) },
      ],
    },
    assets: {
      get: async (id: string) => ({ id, url: SVG_LOGO, width: 120, height: 30 }),
      query: async () => [],
    },
  });
}

// ── M6: Chart exact palette + low-contrast notice ─────────────────────────────

test('M6 chart: pale series colour triggers low-contrast notice and template keeps exact hex', async () => {
  const tool = await loadTool('chart', fetchCommunity);
  const rt = await createRuntime(tool, tokenHost(), {
    background: '#ffffff',
    palette1: '#f2e58f',
  });
  assert.deepEqual(rt.hookErrors, []);
  const notices = rt.getNotices();
  assert.equal(notices.palette?.tone, 'warning');
  assert.match(notices.palette?.text ?? '', /low contrast/i);

  // Template legible() returns the exact hex unchanged.
  const tpl = await fetchCommunity('chart/template.html');
  assert.match(tpl, /function legible\(hex\)\s*\{\s*return hex;\s*\}/);
});

// ── M7: Shared brand-logo-size helper, Link Card, Quote Card, compose ────────

test('M7 brand-logo-size: scales from canvas short side and enforces marks.default.minSize floor', async () => {
  const source = await fetchCommunity('_shared/brand-logo.js');
  const hostDefault = tokenHost();
  const resolveDefault = new Function('host', `${source}\nreturn resolveBrandLogoSize;`)(hostDefault);
  const small = await resolveDefault('small', 200, 'px');
  const standard = await resolveDefault('standard', 1000, 'px');
  const large = await resolveDefault('large', 1000, 'px');
  const printFloor = await resolveDefault('small', 80, 'mm');
  assert.equal(small.value, 24, 'px floor is 24 px');
  assert.equal(standard.value, 80, 'standard is 8% of 1000 px');
  assert.equal(large.value, 115, 'large is 11.5% of 1000 px');
  assert.equal(printFloor.value, 8, 'mm floor is 8 mm');

  const hostWithMarks = tokenHost({
    doc: { $extensions: { 'com.suse.lolly': { marks: { default: { minSize: { px: 42, mm: 12 } } } } } },
  });
  const resolveMarks = new Function('host', `${source}\nreturn resolveBrandLogoSize;`)(hostWithMarks);
  assert.equal((await resolveMarks('small', 300, 'px')).value, 42, 'honours marks.default.minSize.px');
  assert.equal((await resolveMarks('small', 100, 'mm')).value, 12, 'honours marks.default.minSize.mm');
});

test('M7 link-card: hides typed letter chip, scales logo via logoSize, and supports imageFit', async () => {
  const tool = await loadTool('link-card', fetchCommunity);
  const rt = await createRuntime(tool, tokenHost(), {
    logoSize: 'large',
    imageFit: 'contain',
  });
  const html = rt.getHydrated() as string;
  assert.doesNotMatch(html, /class="lc-favicon"/);
  assert.match(html, /class="lc-logo"/);
  assert.match(html, /--lc-logo-h:72\.5px/);
  assert.match(rt.getHydratedString('{{framingStyle}}'), /object-fit:contain/);
});

test('M7 quote-card: brandLogo defaults off and activates via design system toolDefaults', async () => {
  const tool = await loadTool('quote-card', fetchCommunity);
  const offRt = await createRuntime(tool, tokenHost());
  assert.doesNotMatch(offRt.getHydrated() as string, /class="qc-logo"/);

  const onHost = tokenHost({
    doc: {
      $extensions: {
        'com.suse.lolly': {
          toolDefaults: {
            schemaVersion: 1,
            all: { brandLogo: true, logoSize: 'large' },
          },
        },
      },
    },
  });
  const onRt = await createRuntime(tool, onHost);
  const html = onRt.getHydrated() as string;
  assert.match(html, /class="qc-logo"/);
  assert.match(html, /--qc-logo-h:138px/);
});

test('M7 compose: composeDesignSlides resolves asset.logo.* from tokens when ctx.logos is omitted', () => {
  const master = neutralSlideMaster();
  const tokens = createTokenSet({
    color: {
      semantic: {
        primary: { $value: '#17232b', $type: 'color' },
        'on-primary': { $value: '#ffffff', $type: 'color' },
        surface: { $value: '#ffffff', $type: 'color' },
        text: { $value: '#17232b', $type: 'color' },
      },
    },
    asset: {
      logo: {
        'horizontal-primary': { $value: 'brand/logo/light', $type: 'asset' },
        'horizontal-primary-reverse': { $value: 'brand/logo/dark', $type: 'asset' },
      },
    },
  });
  const res = composeDesignSlides(
    { slides: [{ archetype: master.archetypes[0]!.id, slots: { title: 'Hello' } }] },
    {
      master,
      masterOrigin: 'neutral',
      resolveToken: (path) => {
        const v = tokens.resolve(`{${path}}`);
        return typeof v === 'string' && !v.includes('{') ? v : undefined;
      },
      tokens,
    },
  );
  const logoUnresolved = res.report.notes.filter((n) => n.code === 'compose.logo.unresolved');
  assert.equal(logoUnresolved.length, 0, 'compose resolved asset.logo.* without reporting missing marks');
});

// ── M8: Restraint (ornament, shape.radius, sample flag) ──────────────────────

test('M8 ornament & shape.radius: link-card, quote-card and brief honour standard vs plain', async () => {
  const linkCard = await loadTool('link-card', fetchCommunity);
  const lcStd = await createRuntime(linkCard, tokenHost());
  assert.match(lcStd.getHydrated() as string, /data-ornament="standard"/);
  assert.match(lcStd.getHydrated() as string, /--lc-radius:10px/);
  const lcPlain = await createRuntime(linkCard, tokenHost(), { ornament: 'plain' });
  assert.match(lcPlain.getHydrated() as string, /data-ornament="plain"/);
  assert.match(lcPlain.getHydrated() as string, /--lc-radius:0px/);

  const quoteCard = await loadTool('quote-card', fetchCommunity);
  const qcPlain = await createRuntime(quoteCard, tokenHost(), { ornament: 'plain' });
  assert.match(qcPlain.getHydrated() as string, /qc-plain/);
  assert.doesNotMatch(qcPlain.getHydrated() as string, /class="qc-mark"/);

  const brief = await loadTool('brief', fetchCommunity);
  const brStd = await createRuntime(brief, tokenHost());
  assert.match(brStd.getHydrated() as string, /data-ornament="standard"/);
  assert.match(brStd.getHydrated() as string, /--qb-radius: 10px/);
  const brPlain = await createRuntime(brief, tokenHost(), { ornament: 'plain' });
  assert.match(brPlain.getHydrated() as string, /data-ornament="plain"/);
  assert.match(brPlain.getHydrated() as string, /--qb-radius: 0px/);
});

test('M8 sample flag: interactive mount keeps samples; explicit content clears unset sample fields', async () => {
  const manifest = {
    inputs: [
      { id: 'quote', type: 'longtext' as const, default: 'Default quote.' },
      { id: 'name', type: 'text' as const, sample: true, default: 'Maya Lindqvist' },
      { id: 'role', type: 'text' as const, sample: true, default: 'Head of Product' },
      { id: 'ground', type: 'select' as const, default: 'lead' },
    ],
  };

  // Default interactive mount: sample defaults appear.
  const interactive = Object.fromEntries(buildInputModel(manifest).map((i) => [i.id, i.value]));
  assert.equal(interactive.name, 'Maya Lindqvist');
  assert.equal(interactive.role, 'Head of Product');

  // Styling-only mount: sample defaults still appear.
  const styledOnly = Object.fromEntries(buildInputModel(manifest, { initial: { ground: 'ink' } }).map((i) => [i.id, i.value]));
  assert.equal(styledOnly.name, 'Maya Lindqvist');

  // Explicit content supplied: unset sample fields start empty.
  const headless = Object.fromEntries(buildInputModel(manifest, { initial: { quote: 'Real quote.' } }).map((i) => [i.id, i.value]));
  assert.equal(headless.quote, 'Real quote.');
  assert.equal(headless.name, '');
  assert.equal(headless.role, '');

  // End-to-end on real quote-card tool: setting quote does not print Maya Lindqvist.
  const quoteCard = await loadTool('quote-card', fetchCommunity);
  const qcRt = await createRuntime(quoteCard, tokenHost(), { quote: 'Ship fewer defaults.' });
  const qcHtml = qcRt.getHydrated() as string;
  assert.match(qcHtml, /Ship fewer defaults\./);
  assert.doesNotMatch(qcHtml, /Maya Lindqvist/);
  assert.doesNotMatch(qcHtml, /Northline Studio/);

  // End-to-end on real link-card tool: setting heading does not print Atlas Field.
  const linkCard = await loadTool('link-card', fetchCommunity);
  const lcRt = await createRuntime(linkCard, tokenHost(), { heading: 'Release notes' });
  const lcHtml = lcRt.getHydrated() as string;
  assert.match(lcHtml, /Release notes/);
  assert.doesNotMatch(lcHtml, /Atlas Field/);
});

// ── M10: Answer to the canvas ────────────────────────────────────────────────

test('M10 followsCanvasSize: link-card, quote-card, quote and chart declare it and respond to canvasSize', async () => {
  for (const id of ['link-card', 'quote-card', 'quote', 'chart']) {
    const tool = await loadTool(id, fetchCommunity);
    assert.equal(tool.manifest.render?.followsCanvasSize, true, `${id}: declares followsCanvasSize`);
  }

  // Link Card reflows across 1:1, 4:5, 9:16, 16:9.
  const linkCard = await loadTool('link-card', fetchCommunity);
  const shapes: Array<[number, number, string]> = [
    [1080, 1080, 'stack'],
    [1080, 1350, 'stack'],
    [1080, 1920, 'stack'],
    [1920, 1080, 'split'],
  ];
  for (const [width, height, expectedShape] of shapes) {
    const rt = await createRuntime(linkCard, tokenHost(), {}, { canvasSize: { width, height } });
    assert.equal(rt.getHydratedString('{{cardW}}'), String(width));
    assert.equal(rt.getHydratedString('{{cardH}}'), String(height));
    assert.equal(rt.getHydratedString('{{layoutShape}}'), expectedShape);
  }

  // Chart follows ctx.canvasSize when width/height are unset, and honours explicit width/height.
  const chart = await loadTool('chart', fetchCommunity);
  const cCanvas = await createRuntime(chart, tokenHost(), {}, { canvasSize: { width: 1080, height: 1350 } });
  const cState = JSON.parse(cCanvas.getHydratedString('{{{_state}}}'));
  assert.equal(cState.cfg.width, 1080);
  assert.equal(cState.cfg.height, 1350);

  const cExplicit = await createRuntime(chart, tokenHost(), { width: 900, height: 600 }, { canvasSize: { width: 1080, height: 1350 } });
  const cExpState = JSON.parse(cExplicit.getHydratedString('{{{_state}}}'));
  assert.equal(cExpState.cfg.width, 900);
  assert.equal(cExpState.cfg.height, 600);
});
