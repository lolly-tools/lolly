// SPDX-License-Identifier: MPL-2.0
/**
 * Tool promises (plan 385): every widened tool's kinds are verified across
 * brand fixtures, listed sizes, and four shape classes at two scales.
 *
 * Reads computed metrics directly from the hook output, so no browser is needed.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { preflight } from '../engine/src/preflight.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { canvasSizeOf } from '../engine/src/units.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { verifyToolRules } from '../scripts/compile-tool-rules.ts';
import { createNodeHookExecutor } from '../packages/node-shell/src/hook-worker.ts';
import { baseHost } from './helpers/host.ts';

interface SignMetrics {
  kind: string;
  shapeClass: 'tall' | 'square' | 'wide' | 'banner';
  shapeLayout: string;
  medium: 'print' | 'screen';
  canvasWidthPx: number;
  canvasHeightPx: number;
  minTextPx: number;
  minTextMm: number | null;
  refused: boolean;
  refusalReason: string;
  nextSizeLabel: string;
  textSizesPx: Record<string, number>;
  textSizesMm: Record<string, number>;
}

const fetchTool = (p: string) => readFile(new URL(`../community/${p}`, import.meta.url), 'utf8');
const demoDoc = JSON.parse(await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));
const startDoc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const signSizes = JSON.parse(await readFile(new URL('../community/_shared/rules/sign-sizes.json', import.meta.url), 'utf8')) as {
  sizes: Array<{ id: string; width: number; height: number; unit: 'mm' | 'px'; medium: 'print' | 'screen' }>;
};

const harbourShireDoc = {
  color: {
    semantic: {
      primary: { $value: '#14365d', $type: 'color' },
      'on-primary': { $value: '#ffffff', $type: 'color' },
      secondary: { $value: '#b8860b', $type: 'color' },
      surface: { $value: '#f7f8fa', $type: 'color' },
      text: { $value: '#102136', $type: 'color' },
      muted: { $value: '#4a5c70', $type: 'color' },
      edge: { $value: '#cbd5e1', $type: 'color' },
    },
  },
  font: {
    brand: { $value: 'Inter, sans-serif', $type: 'fontFamily' },
  },
};

const northsideHubDoc = {
  color: {
    semantic: {
      primary: { $value: '#1d5c42', $type: 'color' },
      'on-primary': { $value: '#ffffff', $type: 'color' },
      secondary: { $value: '#d96b27', $type: 'color' },
      surface: { $value: '#fbfaf5', $type: 'color' },
      text: { $value: '#172b22', $type: 'color' },
      muted: { $value: '#4a6056', $type: 'color' },
      edge: { $value: '#d4ddd7', $type: 'color' },
    },
  },
  font: {
    brand: { $value: 'Inter, sans-serif', $type: 'fontFamily' },
  },
};

const FIXTURES: Array<{ name: string; doc: Record<string, unknown> }> = [
  { name: 'Lolly Demo', doc: demoDoc },
  { name: 'Blank starter', doc: startDoc },
  { name: 'Harbour Shire', doc: harbourShireDoc },
  { name: 'Northside Hub', doc: northsideHubDoc },
];

const KINDS = ['direction', 'notice', 'hours', 'room', 'aisle'] as const;

const SHAPE_MATRIX: Array<{
  shape: 'tall' | 'square' | 'wide' | 'banner';
  scales: Array<{ label: string; widthMm: number; heightMm: number }>;
}> = [
  { shape: 'tall', scales: [{ label: '1x', widthMm: 297, heightMm: 420 }, { label: '2x', widthMm: 594, heightMm: 840 }] },
  { shape: 'square', scales: [{ label: '1x', widthMm: 400, heightMm: 400 }, { label: '2x', widthMm: 800, heightMm: 800 }] },
  { shape: 'wide', scales: [{ label: '1x', widthMm: 420, heightMm: 297 }, { label: '2x', widthMm: 840, heightMm: 594 }] },
  { shape: 'banner', scales: [{ label: '1x', widthMm: 900, heightMm: 300 }, { label: '2x', widthMm: 1800, heightMm: 600 }] },
];

function hostFor(doc: Record<string, unknown>) {
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    export: { render: async () => new Blob(['<svg/>'], { type: 'image/svg+xml' }) },
    tokens: {
      get: async (opts = {}) => createTokenSet(doc, opts),
      resolve: async (path: string, opts = {}) => createTokenSet(doc, opts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
    },
  });
}

function readMetrics(rt: Awaited<ReturnType<typeof createRuntime>>): SignMetrics {
  const raw = rt.getHydratedText('{{signMetricsJson}}');
  assert.ok(raw?.startsWith('{'), `expected signMetricsJson, got: ${raw}`);
  return JSON.parse(raw) as SignMetrics;
}

const tool = await loadTool('wayfinding-signage', fetchTool);

test('compiled tool rules stay in sync with rules.json and shared tables', () => {
  assert.deepEqual(verifyToolRules(), []);
  assert.equal(tool.manifest.render.followsCanvasSize, true);
  assert.equal(tool.manifest.inputs[0]?.id, 'kind');
  assert.equal(tool.manifest.name, 'Signage');
  assert.equal(tool.manifest.category, 'everyone');
  assert.equal(tool.template.includes('<script'), false, 'template.html carries no script');
});

test('every Signage kind draws or gives a stated refusal across four fixtures and all listed sizes', async () => {
  for (const fixture of FIXTURES) {
    const host = hostFor(fixture.doc);
    for (const kind of KINDS) {
      for (const sz of signSizes.sizes) {
        const canvas = canvasSizeOf(sz.width, sz.height, sz.unit);
        const rt = await createRuntime(tool, host, { kind, size: sz.id }, { canvasSize: canvas });
        try {
          assert.deepEqual(rt.hookErrors, [], `${fixture.name} ${kind} ${sz.id}: hook errors`);
          const html = rt.getHydrated();
          assert.ok(html.length > 100, `${fixture.name} ${kind} ${sz.id}: rendered markup`);
          assert.equal(html.includes('<script'), false, 'hydrated markup carries no script');
          const m = readMetrics(rt);
          assert.equal(m.kind, kind);
          assert.equal(m.medium, sz.medium);
          if (sz.medium === 'screen') {
            assert.equal(m.minTextMm, null, `${sz.id}: screen size holds no physical mm`);
          } else {
            assert.equal(m.minTextMm, 12, `${sz.id}: default room distance holds 12 mm`);
          }
          if (m.refused) {
            assert.ok(m.refusalReason.length > 10, `${fixture.name} ${kind} ${sz.id}: stated refusal`);
            assert.equal(rt.getNotices().size?.tone, 'error');
          } else {
            for (const [slot, px] of Object.entries(m.textSizesPx)) {
              assert.ok(px >= m.minTextPx - 0.05, `${fixture.name} ${kind} ${sz.id} ${slot}: ${px}px < floor ${m.minTextPx}px`);
            }
          }
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('tall, square, wide and banner canvases at two scales pick the right shape and hold reading-distance mm', async () => {
  const host = hostFor(harbourShireDoc);
  for (const kind of KINDS) {
    for (const entry of SHAPE_MATRIX) {
      const floorsMm: number[] = [];
      for (const sc of entry.scales) {
        const canvas = canvasSizeOf(sc.widthMm, sc.heightMm, 'mm');
        const rt = await createRuntime(tool, host, { kind, distance: 'room' }, { canvasSize: canvas });
        try {
          assert.deepEqual(rt.hookErrors, []);
          const m = readMetrics(rt);
          assert.equal(m.shapeClass, entry.shape, `${kind} ${sc.widthMm}x${sc.heightMm}mm`);
          assert.equal(m.refused, false, `${kind} ${entry.shape} ${sc.label} should fit at defaults`);
          assert.ok(typeof m.minTextMm === 'number');
          floorsMm.push(m.minTextMm);
          for (const [slot, px] of Object.entries(m.textSizesPx)) {
            assert.ok(px >= m.minTextPx - 0.05, `${kind} ${entry.shape} ${sc.label} ${slot}: below floor`);
          }
        } finally {
          rt.destroy();
        }
      }
      assert.equal(floorsMm[0], floorsMm[1], `${kind} ${entry.shape}: held mm floor matches across scales`);
    }
  }
});

test('custom metres distance holds physical mm across print scales', async () => {
  const host = hostFor(demoDoc);
  const small = await createRuntime(tool, host, { kind: 'notice', distance: 'custom', distanceMetres: 6 }, {
    canvasSize: canvasSizeOf(420, 594, 'mm'),
  });
  const large = await createRuntime(tool, host, { kind: 'notice', distance: 'custom', distanceMetres: 6 }, {
    canvasSize: canvasSizeOf(840, 1188, 'mm'),
  });
  try {
    const mSmall = readMetrics(small);
    const mLarge = readMetrics(large);
    assert.ok(mSmall.minTextMm !== null && mSmall.minTextMm > 12);
    assert.equal(mSmall.minTextMm, mLarge.minTextMm);
    assert.equal(mSmall.minTextPx, mLarge.minTextPx);
  } finally {
    small.destroy();
    large.destroy();
  }
});

test('content that cannot fit at the reading-distance floor refuses cleanly and blocks export', async () => {
  const host = hostFor(demoDoc);
  const longNotice = Array.from({ length: 18 }, () => 'Harbour Shire main concourse is closed for essential works.').join(' ');
  const rt = await createRuntime(tool, host, {
    kind: 'notice',
    size: 'a4',
    distance: 'hall',
    body: longNotice,
  }, { canvasSize: canvasSizeOf(150, 100, 'mm') });
  try {
    const m = readMetrics(rt);
    assert.equal(m.refused, true);
    assert.match(m.refusalReason, /25 mm/);
    assert.ok(m.nextSizeLabel.length > 0, 'suggests a larger sign size');
    assert.equal(rt.getNotices().size?.tone, 'error');
    await assert.rejects(
      () => rt.export({} as Element, 'svg', { width: 567, height: 378, embedMeta: false }),
      /reading-distance floor/,
    );
  } finally {
    rt.destroy();
  }
});

test('preflight and contrast pass at defaults for every kind across fixtures', async () => {
  const colorApi = makeColorApi();
  for (const fixture of FIXTURES) {
    const host = hostFor(fixture.doc);
    for (const kind of KINDS) {
      const rt = await createRuntime(tool, host, { kind });
      try {
        assert.deepEqual(rt.hookErrors, []);
        const m = readMetrics(rt);
        assert.equal(m.refused, false, `${fixture.name} ${kind}: defaults fit`);
        assert.equal(rt.getNotices().size, undefined, `${fixture.name} ${kind}: no size error notice`);
        const ink = rt.getHydratedString('{{surfaceInk}}');
        const paper = rt.getHydratedString('{{surfacePaper}}');
        assert.ok(colorApi.contrast(ink, paper) >= 4.5, `${fixture.name} ${kind}: readable ink on paper`);
        const report = preflight({
          source: 'test',
          manifest: tool.manifest,
          model: rt.getModel(),
          palette: { known: false, why: 'not-carried' },
          stage: { known: false, why: 'needs-mount' },
          settings: {
            format: 'pdf',
            size: {
              width: { value: 297, unit: 'mm' },
              height: { value: 420, unit: 'mm' },
              dpi: 300,
              declaredBy: 'size-select',
              unitDeclared: true,
            },
            bleed: { known: true, value: null },
            marks: { known: true, value: null },
            pressProfile: { known: true, value: null },
          },
        });
        const errors = report.findings.filter((f) => f.severity === 'error');
        assert.deepEqual(errors, [], `${fixture.name} ${kind}: preflight errors`);
      } finally {
        rt.destroy();
      }
    }
  }
});

test('golden link with no kind parameter draws Direction sign as before', async () => {
  const legacyUrl = '?size=a3&heading=Level+2&eventName=Harbour+Shire+Summit';
  const parsed = parseUrlState(legacyUrl, tool.manifest);
  assert.equal(parsed.values.kind, undefined, 'legacy link carries no kind');
  const host = hostFor(demoDoc);
  const rt = await createRuntime(tool, host, parsed.values);
  try {
    assert.deepEqual(rt.hookErrors, []);
    const m = readMetrics(rt);
    assert.equal(m.kind, 'direction');
    assert.equal(m.refused, false);
    const html = rt.getHydrated();
    assert.match(html, /Level 2/);
    assert.match(html, /Harbour Shire Summit/);
    assert.match(html, /Registration/);
    assert.match(html, /Keynote Hall/);
  } finally {
    rt.destroy();
  }
});

test('Signage renders identically in-realm and in an isolated Worker thread', async () => {
  const host = hostFor(demoDoc);
  for (const kind of KINDS) {
    const inRealm = await createRuntime(tool, host, { kind, size: 'hanging' });
    const worker = await createRuntime(tool, host, { kind, size: 'hanging' }, {
      hookExecutor: createNodeHookExecutor({ allowInRealmFallback: false }),
    });
    try {
      assert.deepEqual(inRealm.hookErrors, []);
      assert.deepEqual(worker.hookErrors, []);
      assert.equal(worker.getHydrated(), inRealm.getHydrated(), `${kind}: worker output matches in-realm`);
    } finally {
      inRealm.destroy();
      worker.destroy();
    }
  }
});
