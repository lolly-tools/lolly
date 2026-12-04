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
import { tokenRulesOf } from '../engine/src/brand-rules.ts';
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
  ruleBlocked?: boolean;
  ruleBlockReason?: string;
  nextSizeLabel: string;
  textSizesPx: Record<string, number>;
  textSizesMm: Record<string, number>;
  cofunders?: Array<{ name: string; share: number; display: 'logo' | 'name' }>;
  safetyClass?: { id: string; shape: string; fill: string } | null;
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

const KINDS = ['direction', 'notice', 'hours', 'room', 'aisle', 'price', 'promotion', 'funded-project', 'safety-notice'] as const;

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
      rules: async (filter = {}) => tokenRulesOf(doc, filter),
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

test('host.tokens.rules returns only approved matching rules and drives Signage price & funded-project kinds', async () => {
  const docWithRules: Record<string, unknown> = {
    ...harbourShireDoc,
    $extensions: {
      'com.suse.lolly': {
        brandSystem: {
          schemaVersion: 1,
          id: 'harbour-shire',
          label: 'Harbour Shire',
          roles: [],
          bindings: [],
          rules: [
            {
              id: 'funded-cofunder-table',
              label: 'A co-funder logo needs a tenth of the cost',
              kind: 'tool-table',
              roleIds: [],
              parameters: {
                table: 'partner-presence',
                rows: [{ when: { shareAtLeast: 0.1 }, show: 'logo' }, { show: 'name' }],
              },
              scope: { tools: ['wayfinding-signage'], modes: ['funded-project'] },
              requirement: 'required',
              origin: { kind: 'source', reference: 'Harbour Shire capital works signage guide', locator: 'page 6' },
              review: { state: 'approved', authority: 'Brand team' },
            },
            {
              id: 'draft-table-ignored',
              label: 'Draft threshold should not apply',
              kind: 'tool-table',
              roleIds: [],
              parameters: {
                table: 'partner-presence',
                rows: [{ when: { shareAtLeast: 0.9 }, show: 'logo' }, { show: 'name' }],
              },
              scope: { tools: ['wayfinding-signage'], modes: ['funded-project'] },
              requirement: 'required',
              origin: { kind: 'manual', author: 'Draft author' },
              review: { state: 'draft' },
            },
            {
              id: 'price-dates-required',
              label: 'A price sign requires valid dates',
              kind: 'companion',
              roleIds: [],
              parameters: { communications: ['price'], if: 'priceDollars', needs: ['validFrom', 'validTo'] },
              scope: { tools: ['wayfinding-signage'], modes: ['price'] },
              requirement: 'required',
              origin: { kind: 'source', reference: 'Harbour Shire retail guide', locator: 'page 3' },
              review: { state: 'approved', authority: 'Brand team' },
            },
          ],
        },
      },
    },
  };

  // Direct filter check: draft is excluded, approved matching rules are returned.
  const approvedTables = tokenRulesOf(docWithRules, { kind: 'tool-table', toolId: 'wayfinding-signage', mode: 'funded-project' });
  assert.equal(approvedTables.length, 1);
  assert.equal(approvedTables[0]?.id, 'funded-cofunder-table');

  // Funded-project co-funder threshold in-realm AND in Worker thread.
  const host = hostFor(docWithRules);
  const funded = await createRuntime(tool, host, {
    kind: 'funded-project',
    cofunders: [
      { name: 'Harbour Shire Council', share: 0.25 },
      { name: 'Coastal Trails Trust', share: 0.05 },
    ],
  });
  const fundedWorker = await createRuntime(tool, host, {
    kind: 'funded-project',
    cofunders: [
      { name: 'Harbour Shire Council', share: 0.25 },
      { name: 'Coastal Trails Trust', share: 0.05 },
    ],
  }, { hookExecutor: createNodeHookExecutor({ allowInRealmFallback: false }) });
  try {
    const m = readMetrics(funded);
    assert.deepEqual(m.cofunders, [
      { name: 'Harbour Shire Council', share: 0.25, display: 'logo' },
      { name: 'Coastal Trails Trust', share: 0.05, display: 'name' },
    ]);
    assert.equal(fundedWorker.getHydrated(), funded.getHydrated());
  } finally {
    funded.destroy();
    fundedWorker.destroy();
  }

  // Price companion rule: warning only without required rule, blocks export when required+approved.
  const plainRt = await createRuntime(tool, hostFor(harbourShireDoc), { kind: 'price', priceDollars: '$19.90', validFrom: '', validTo: '' });
  const reqRt = await createRuntime(tool, host, { kind: 'price', priceDollars: '$19.90', validFrom: '', validTo: '' });
  try {
    assert.equal(plainRt.getNotices().validFrom?.tone, 'warning');
    assert.equal(readMetrics(plainRt).ruleBlocked, false);
    assert.equal(reqRt.getNotices().validFrom?.tone, 'error');
    assert.equal(readMetrics(reqRt).ruleBlocked, true);
    await assert.rejects(() => reqRt.export({} as Element, 'svg', { width: 800, height: 1000, embedMeta: false }), /valid-from and valid-to/);
  } finally {
    plainRt.destroy();
    reqRt.destroy();
  }
});

test('Signage safety-notice uses cited ISO 3864-1 classes and disclaims safety-standard checks', async () => {
  const safetyInput = tool.manifest.inputs.find((i) => i.id === 'safetyClass');
  assert.ok(safetyInput?.help?.includes('checks no safety standard'));
  const host = hostFor(demoDoc);
  for (const [safetyClass, expectedShape] of [
    ['warning', 'triangle'],
    ['mandatory', 'circle'],
    ['prohibition', 'ring-slash'],
    ['safe-condition', 'square'],
    ['fire', 'square'],
  ] as const) {
    const rt = await createRuntime(tool, host, { kind: 'safety-notice', safetyClass });
    try {
      const m = readMetrics(rt);
      assert.equal(m.safetyClass?.id, safetyClass);
      assert.equal(m.safetyClass?.shape, expectedShape);
      assert.equal(m.refused, false);
    } finally {
      rt.destroy();
    }
  }
});

test('M4 battlecards: ticket/coupon/tile kinds, n-up arithmetic at 96 px/in, and overflow refusal', async () => {
  const bcTool = await loadTool('battlecards', fetchTool);
  assert.equal(bcTool.manifest.inputs[0]?.id, 'kind');
  assert.equal(bcTool.manifest.render.followsCanvasSize, true);
  const host = hostFor(harbourShireDoc);

  // Default battlecard keeps existing behavior.
  const defRt = await createRuntime(bcTool, host, {});
  try {
    assert.deepEqual(defRt.hookErrors, []);
    const m = JSON.parse(defRt.getHydratedText('{{cardsMetricsJson}}'));
    assert.equal(m.kind, 'battlecard');
    assert.equal(m.refused, false);
  } finally {
    defRt.destroy();
  }

  // N-up shelf tickets (85x55 mm) on A4 portrait (210x297 mm) with 6 mm gutter and crop marks: 2x4 = 8 per sheet.
  const nupRt = await createRuntime(bcTool, host, {
    kind: 'ticket',
    cardSize: 'shelf-ticket',
    sheetSize: 'a4-nup',
    gutterMm: 6,
    cropMarks: true,
  });
  try {
    assert.deepEqual(nupRt.hookErrors, []);
    const m = JSON.parse(nupRt.getHydratedText('{{cardsMetricsJson}}'));
    assert.equal(m.isNupSheet, true);
    assert.equal(m.cols, 2);
    assert.equal(m.rows, 4);
    assert.equal(m.cardsPerSheet, 8);
    assert.equal(m.refused, false);
  } finally {
    nupRt.destroy();
  }

  // Refuses when card trim exceeds printable sheet area (254 mm wristband on 210 mm A4 portrait).
  const refRt = await createRuntime(bcTool, host, {
    kind: 'ticket',
    cardSize: 'wristband',
    sheetSize: 'a4-nup',
  });
  try {
    const m = JSON.parse(refRt.getHydratedText('{{cardsMetricsJson}}'));
    assert.equal(m.refused, true);
    assert.match(m.refusalReason, /larger than the printable area/);
    assert.equal(refRt.getNotices().cardSize?.tone, 'error');
  } finally {
    refRt.destroy();
  }
});

test('M5 pricing-table: comparison kind, footnote slot, tall card stacking, and narrow-column refusal', async () => {
  const ptTool = await loadTool('pricing-table', fetchTool);
  assert.equal(ptTool.manifest.inputs[0]?.id, 'kind');
  assert.equal(ptTool.manifest.render.followsCanvasSize, true);
  const host = hostFor(demoDoc);

  // Comparison kind treats row 0 as a normal feature row rather than a price.
  const compRt = await createRuntime(ptTool, host, {
    kind: 'comparison',
    footnote: 'Harbour Shire Demo rates shown for comparison.',
    data: {
      columns: ['Metric', 'Option A', 'Option B'],
      rows: [
        ['Turnaround', '2 days', '5 days'],
        ['Print PDF', 'yes', 'no'],
      ],
    },
  }, { canvasSize: canvasSizeOf(1200, 800, 'px') });
  try {
    assert.deepEqual(compRt.hookErrors, []);
    const m = JSON.parse(compRt.getHydratedText('{{tableMetricsJson}}'));
    assert.equal(m.kind, 'comparison');
    assert.equal(m.featureCount, 2);
    assert.equal(m.hasFootnote, true);
    assert.equal(m.isStackedCards, false);
    assert.equal(m.refused, false);
    const html = compRt.getHydrated();
    assert.match(html, /Turnaround/);
    assert.match(html, /Harbour Shire Demo rates/);
  } finally {
    compRt.destroy();
  }

  // Tall canvas stacks one card per plan.
  const tallRt = await createRuntime(ptTool, host, { kind: 'plans' }, { canvasSize: canvasSizeOf(600, 1200, 'px') });
  try {
    const m = JSON.parse(tallRt.getHydratedText('{{tableMetricsJson}}'));
    assert.equal(m.shapeClass, 'tall');
    assert.equal(m.isStackedCards, true);
    assert.equal(m.refused, false);
  } finally {
    tallRt.destroy();
  }

  // Wide narrow canvas with too many columns refuses.
  const narrowRt = await createRuntime(ptTool, host, {
    kind: 'comparison',
    data: {
      columns: ['F', 'A', 'B', 'C', 'D', 'E', 'F2'],
      rows: [['Speed', '1', '2', '3', '4', '5', '6']],
    },
  }, { canvasSize: canvasSizeOf(600, 400, 'px') });
  try {
    const m = JSON.parse(narrowRt.getHydratedText('{{tableMetricsJson}}'));
    assert.equal(m.refused, true);
    assert.match(m.refusalReason, /Too many columns/);
  } finally {
    narrowRt.destroy();
  }
});

test('M7 agenda, stationery and certificate: print sizes, paging stills, badge refusal, and participation kind', async () => {
  const host = hostFor(demoDoc);

  // Agenda: followsCanvasSize, A5 print size, footer, and paging stills (never refuses).
  const agTool = await loadTool('agenda', fetchTool);
  assert.equal(agTool.manifest.render.followsCanvasSize, true);
  const agRt = await createRuntime(agTool, host, {
    pageSize: 'a5-portrait',
    footer: 'Harbour Shire Annual Forum',
  }, { canvasSize: canvasSizeOf(148, 210, 'mm') });
  try {
    assert.deepEqual(agRt.hookErrors, []);
    const m = JSON.parse(agRt.getHydratedText('{{agendaMetricsJson}}'));
    assert.equal(m.pageSize, 'a5-portrait');
    assert.equal(m.hasFooter, true);
    assert.equal(m.refused, false);
    assert.ok(m.stillPageCount >= 1);
  } finally {
    agRt.destroy();
  }

  // Stationery: followsCanvasSize, name-badge and email-signature hold trim and refuse a name that cannot fit one line.
  const stTool = await loadTool('stationery', fetchTool);
  assert.equal(stTool.manifest.render.followsCanvasSize, true);
  const badgeOk = await createRuntime(stTool, host, { piece: 'name-badge', firstname: 'Nadia', lastname: 'Okafor' });
  const badgeTooLong = await createRuntime(stTool, host, {
    piece: 'name-badge',
    firstname: 'Alexandrina-Bartholomew-Constantine',
    lastname: 'Maximilian-Featherstonehaugh-Wellington',
  });
  const sigOk = await createRuntime(stTool, host, { piece: 'email-signature', firstname: 'Nadia', lastname: 'Okafor' });
  try {
    const mOk = JSON.parse(badgeOk.getHydratedText('{{stationeryMetricsJson}}'));
    assert.equal(mOk.trimW, 90);
    assert.equal(mOk.trimH, 60);
    assert.equal(mOk.refused, false);
    const mLong = JSON.parse(badgeTooLong.getHydratedText('{{stationeryMetricsJson}}'));
    assert.equal(mLong.refused, true);
    assert.equal(mLong.nameFitsOneLine, false);
    const mSig = JSON.parse(sigOk.getHydratedText('{{stationeryMetricsJson}}'));
    assert.equal(mSig.trimW, 600);
    assert.equal(mSig.trimH, 180);
    assert.equal(mSig.refused, false);
  } finally {
    badgeOk.destroy();
    badgeTooLong.destroy();
    sigOk.destroy();
  }

  // Certificate: participation kind renders cleanly.
  const certTool = await loadTool('certificate', fetchTool);
  const certRt = await createRuntime(certTool, host, { certKind: 'participation', firstname: 'Nadia', lastname: 'Okafor' });
  try {
    assert.deepEqual(certRt.hookErrors, []);
    assert.match(certRt.getHydrated(), /Certificate of Participation/);
  } finally {
    certRt.destroy();
  }
});

const CARD_KINDS = [
  'message',
  'release',
  'speaker',
  'quote',
  'link',
  'title-card',
  'lower-third',
  'chapter',
  'end-card',
] as const;

const CARD_SHAPE_MATRIX: Array<{
  shape: 'tall' | 'square' | 'wide' | 'banner';
  scales: Array<{ label: string; width: number; height: number }>;
}> = [
  { shape: 'tall', scales: [{ label: '1x', width: 540, height: 960 }, { label: '2x', width: 1080, height: 1920 }] },
  { shape: 'square', scales: [{ label: '1x', width: 540, height: 540 }, { label: '2x', width: 1080, height: 1080 }] },
  { shape: 'wide', scales: [{ label: '1x', width: 960, height: 540 }, { label: '2x', width: 1920, height: 1080 }] },
  { shape: 'banner', scales: [{ label: '1x', width: 750, height: 250 }, { label: '2x', width: 1500, height: 500 }] },
];

test('M6 card: all 9 kinds across listed sizes and 4 shape classes at 2 scales hold logo floor, clear space and refusal', async () => {
  const cardTool = await loadTool('card', fetchTool);
  assert.equal(cardTool.manifest.inputs[0]?.id, 'kind');
  assert.equal(cardTool.manifest.render.followsCanvasSize, true);
  assert.equal(cardTool.manifest.isolate, true);
  assert.equal(cardTool.template.includes('<script'), false);

  const sizeOptions = (cardTool.manifest.inputs.find((i) => i.id === 'size')?.options ?? []) as Array<{
    value: string; width: number; height: number; unit?: string;
  }>;
  assert.ok(sizeOptions.length >= 5, 'Card declares social and video sizes');

  // Every kind across all listed sizes on Lolly Demo and Harbour Shire.
  for (const fixture of [FIXTURES[0]!, FIXTURES[2]!]) {
    const host = hostFor(fixture.doc);
    for (const kind of CARD_KINDS) {
      for (const opt of sizeOptions) {
        const canvas = canvasSizeOf(opt.width, opt.height, (opt.unit ?? 'px') as 'px' | 'mm');
        const rt = await createRuntime(cardTool, host, { kind, size: opt.value }, { canvasSize: canvas });
        try {
          assert.deepEqual(rt.hookErrors, [], `${fixture.name} ${kind} ${opt.value}: hook errors`);
          const m = JSON.parse(rt.getHydratedText('{{cardMetricsJson}}'));
          assert.equal(m.kind, kind);
          assert.equal(m.refused, false, `${fixture.name} ${kind} ${opt.value} should fit at defaults`);
          assert.ok(m.logoHeightPx >= m.logoFloorPx, `${kind} ${opt.value}: logo height >= floor`);
          assert.ok(m.logoClearSpacePx >= 8, `${kind} ${opt.value}: logo clear space held`);
          for (const [slot, px] of Object.entries(m.textSizesPx as Record<string, number>)) {
            assert.ok(px >= m.minTextPx - 0.05, `${kind} ${opt.value} ${slot}: ${px}px < ${m.minTextPx}px`);
          }
        } finally {
          rt.destroy();
        }
      }
    }
  }

  // Every kind across 4 shape classes at 2 scales (1x and 2x).
  const host = hostFor(harbourShireDoc);
  for (const kind of CARD_KINDS) {
    for (const entry of CARD_SHAPE_MATRIX) {
      for (const sc of entry.scales) {
        const canvas = canvasSizeOf(sc.width, sc.height, 'px');
        const rt = await createRuntime(cardTool, host, { kind }, { canvasSize: canvas });
        try {
          assert.deepEqual(rt.hookErrors, []);
          const m = JSON.parse(rt.getHydratedText('{{cardMetricsJson}}'));
          assert.equal(m.shapeClass, entry.shape, `${kind} ${sc.width}x${sc.height}`);
          assert.equal(m.refused, false, `${kind} ${entry.shape} ${sc.label}: defaults fit`);
          assert.ok(m.logoHeightPx >= m.logoFloorPx, `${kind} ${entry.shape} ${sc.label}: logo floor held`);
          assert.ok(m.logoClearSpacePx >= 8, `${kind} ${entry.shape} ${sc.label}: logo clear space held`);
        } finally {
          rt.destroy();
        }
      }
    }
  }

  // Overflow refusal at smallest type step blocks export cleanly.
  const longCopy = Array.from({ length: 40 }, () => 'Harbour Shire publishes fixed layout cards with guaranteed minimum type and clear space.').join(' ');
  const refRt = await createRuntime(cardTool, host, {
    kind: 'message',
    heading: 'Long message overflow check',
    body: longCopy,
  }, { canvasSize: canvasSizeOf(420, 260, 'px') });
  try {
    const m = JSON.parse(refRt.getHydratedText('{{cardMetricsJson}}'));
    assert.equal(m.refused, true);
    assert.match(m.refusalReason, /smallest type step/);
    assert.equal(refRt.getNotices().size?.tone, 'error');
    await assert.rejects(
      () => refRt.export({} as Element, 'svg', { width: 420, height: 260, embedMeta: false }),
      /smallest type step/,
    );
  } finally {
    refRt.destroy();
  }

  // Worker isolation parity across kinds.
  const inRealm = await createRuntime(cardTool, host, { kind: 'link', size: 'og-horizontal' });
  const worker = await createRuntime(cardTool, host, { kind: 'link', size: 'og-horizontal' }, {
    hookExecutor: createNodeHookExecutor({ allowInRealmFallback: false }),
  });
  try {
    assert.deepEqual(inRealm.hookErrors, []);
    assert.deepEqual(worker.hookErrors, []);
    assert.equal(worker.getHydrated(), inRealm.getHydrated());
  } finally {
    inRealm.destroy();
    worker.destroy();
  }
});
