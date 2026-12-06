// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for native `kind: 'chart'` layers in Design (`Step 6`, `R14`).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { unzlibSync } from 'fflate';
import { assertBoxRowScalarBoundary } from '@lolly-tools/core/outcome-v1';
import { LOLLY_CHART_LAYER_MIN_READER, lollyFeatureReader } from '@lolly-tools/core/lolly-features';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import {
  applyAuthoredLayerOperations,
  compileDocument,
  designPageSvg,
  diffDocumentSources,
  drawDesignPagesPdf,
  expandDesignAuthoringDocument,
  loadTool,
  lowerChartToDrawOps,
  renderChartSpecSvgFragment,
  stageDesignDocument,
  type DesignPageSvgHost,
  type TextShaperV1,
} from './index.ts';

const BAR_CHART_SPEC = {
  version: 1 as const,
  datasets: [
    {
      id: 'quarterly',
      fields: [
        { id: 'quarter', label: 'Quarter', type: 'string' as const, role: 'dimension' as const },
        { id: 'revenue', label: 'Revenue', type: 'number' as const, role: 'measure' as const },
      ],
      rows: [
        { quarter: 'Q1', revenue: 120 },
        { quarter: 'Q2', revenue: 185 },
        { quarter: 'Q3', revenue: 240 },
        { quarter: 'Q4', revenue: 310 },
      ],
    },
  ],
  series: [
    {
      id: 'rev',
      name: 'Revenue ($M)',
      dataset: 'quarterly',
      mark: 'bar' as const,
      channels: {
        x: { field: 'quarter', type: 'string' as const },
        y: { field: 'revenue', type: 'number' as const },
      },
    },
  ],
  axes: [
    { id: 'x', scale: 'x', side: 'bottom' as const, grid: false },
    { id: 'y', scale: 'y', side: 'left' as const, grid: true },
  ],
  legends: [{ id: 'main', series: ['rev'], position: 'bottom' }],
  theme: {
    id: 'default',
    source: 'lolly-fallback' as const,
    font: { brand: 'sans' },
    colours: {
      surface: '#ffffff',
      ink: '#0f172a',
      muted: '#64748b',
      edge: '#cbd5e1',
      primary: '#2563eb',
      secondary: '#10b981',
      categorical: ['#2563eb', '#10b981', '#f59e0b'],
      sequential: ['#dbeafe', '#1d4ed8'],
      diverging: ['#ef4444', '#ffffff', '#2563eb'],
    },
    marks: { lineWidth: 2, cornerRadius: 4, pointShape: 'circle' as const, patterns: false },
    scene: { material: 'matte' as const, roughness: 0.8, metalness: 0, shadows: false },
    motion: { easing: 'smooth' as const, durationMs: 400, staggerMs: 40 },
  },
  presentation: {
    style: 'clean',
    dimension: 2 as const,
    rendererFamily: 'svg' as const,
    exportFidelity: 'vector' as const,
    width: 600,
    height: 380,
    transparent: false,
  },
  accessibility: {
    title: 'Quarterly Revenue',
    description: 'FY26 revenue growth across four quarters',
    readingOrder: ['title', 'rev'],
    table: {
      columns: ['Quarter', 'Revenue'],
      rows: [['Q1', 120], ['Q2', 185], ['Q3', 240], ['Q4', 310]],
    },
    colourOnly: false,
    patterns: false,
  },
};

function makeDeterministicSvgHost(): DesignPageSvgHost {
  const shaper: TextShaperV1 = async (run) => {
    const charW = run.size * 0.54 + run.tracking;
    const advances = Array.from({ length: run.text.length }, () => charW);
    return {
      advances,
      total: advances.reduce((sum, a) => sum + a, 0),
      font: {
        file: 'synthetic://inter-regular.ttf',
        metrics: { upem: 1000, ascent: 800, descent: 200 },
      },
    };
  };
  return {
    shaper,
    async toPath(req) {
      const w = Math.max(2, Math.round(req.text.length * req.fontSize * 0.54));
      const h = Math.max(2, Math.round(req.fontSize * 0.72));
      const clusters = Array.from({ length: req.text.length }, (_, i) => {
        const cx = Math.round(i * req.fontSize * 0.54);
        const cw = Math.max(1, Math.round(req.fontSize * 0.45));
        return { start: i, x: cx, d: `M${cx} ${-h}H${cx + cw}V0H${cx}Z` };
      });
      return {
        d: `M0 ${-h}H${w}V0H0Z`,
        ...(req.clusters ? { clusters } : {}),
      };
    },
    async picture() {
      return null;
    },
  };
}

function inflatePdfStreams(pdfBytes: Uint8Array): string {
  const raw = new TextDecoder('latin1').decode(pdfBytes);
  const chunks: string[] = [];
  let cursor = 0;
  for (;;) {
    const start = raw.indexOf('stream\n', cursor);
    if (start < 0) break;
    const dataStart = start + 'stream\n'.length;
    const end = raw.indexOf('\nendstream', dataStart);
    if (end < 0) break;
    const slice = pdfBytes.subarray(dataStart, end);
    try {
      chunks.push(new TextDecoder('latin1').decode(unzlibSync(slice)));
    } catch {
      chunks.push(new TextDecoder('latin1').decode(slice));
    }
    cursor = end + 10;
  }
  return chunks.join('\n');
}

test('authored chart layer hoists inline spec into values.charts and preserves scalar row boundary', () => {
  const authored = {
    boxes: [
      { $artboard: true, id: 'slide-1', x: 0, y: 0, w: 960, h: 540, bg: '#ffffff' },
      {
        id: 'chart-layer-1',
        kind: 'chart',
        $in: 'slide-1',
        x: 80,
        y: 70,
        w: 800,
        h: 400,
        chartId: 'rev-q4',
        spec: BAR_CHART_SPEC,
      },
    ],
  };

  const expanded = expandDesignAuthoringDocument(authored);
  assert.equal(expanded.expanded, true);
  assert.equal(expanded.rows.length, 2);

  const chartRow = expanded.rows[1]!;
  assert.equal(chartRow.kind, 'chart');
  assert.equal(chartRow.chartId, 'rev-q4');
  assert.equal('spec' in chartRow, false, 'inline spec must not remain on scalar boxes row');
  // Every field on the lowered row satisfies C1 scalar boundary!
  assert.doesNotThrow(() => assertBoxRowScalarBoundary(chartRow));

  const charts = expanded.values.charts as Record<string, { id: string; kind: string; schemaVersion: number; value: unknown }>;
  assert.ok(charts?.['rev-q4']);
  assert.equal(charts['rev-q4']!.id, 'rev-q4');
  assert.equal(charts['rev-q4']!.kind, 'chart');
  assert.equal(charts['rev-q4']!.schemaVersion, 1);
  assert.deepEqual(charts['rev-q4']!.value, BAR_CHART_SPEC);

  // Feature gate requires reader 9
  assert.equal(
    lollyFeatureReader({ toolId: 'design', session: expanded.values }),
    LOLLY_CHART_LAYER_MIN_READER,
  );
  assert.equal(LOLLY_CHART_LAYER_MIN_READER, 9);
});

test('chart layer exports to crisp vector SVG and vector PDF with zero raster flattening and survives diffDocumentSources', async () => {
  const expanded = expandDesignAuthoringDocument({
    boxes: [
      { $artboard: true, id: 'slide-1', x: 0, y: 0, w: 960, h: 540, bg: '#ffffff' },
      {
        id: 'chart-layer-1',
        kind: 'chart',
        $in: 'slide-1',
        x: 80,
        y: 70,
        w: 800,
        h: 400,
        chartId: 'rev-q4',
        spec: BAR_CHART_SPEC,
      },
    ],
  });

  const host = makeDeterministicSvgHost();

  // 1. Vector SVG export
  const svgPage = await designPageSvg(expanded.values, 'slide-1', host);
  assert.deepEqual(svgPage.findings, []);
  assert.match(svgPage.svg, /<svg /);
  assert.match(svgPage.svg, /<path d="M/);
  assert.equal(/<image\b/i.test(svgPage.svg), false, 'chart SVG export must contain zero raster <image> elements');

  // 2. Vector PDF export
  const pdfOut = await drawDesignPagesPdf(expanded.values, ['slide-1'], host);
  assert.deepEqual(pdfOut.findings, []);
  assert.ok(pdfOut.pdf instanceof Uint8Array && pdfOut.pdf.byteLength > 200);
  assert.equal(new TextDecoder('latin1').decode(pdfOut.pdf.subarray(0, 8)), '%PDF-1.7');
  const pdfStreams = inflatePdfStreams(pdfOut.pdf);
  // Real PDF vector path construction (m ... c ... f / S), zero /Subtype /Image XObjects
  assert.match(pdfStreams, /\bm\b[\s\S]*\bc\b/);
  const rawPdfText = new TextDecoder('latin1').decode(pdfOut.pdf);
  assert.equal(rawPdfText.includes('/Subtype /Image'), false, 'chart PDF export must not flatten to a raster image XObject');

  // 3. Duplicate & responsive staging preserve chartId and values.charts
  const duplicated = applyAuthoredLayerOperations(expanded.rows, [
    { op: 'duplicate', id: 'chart-layer-1', newId: 'chart-layer-copy' },
  ]);
  const copyRow = duplicated.rows.find((r) => r.id === 'chart-layer-copy')!;
  assert.equal(copyRow.kind, 'chart');
  assert.equal(copyRow.chartId, 'rev-q4');

  const responsiveDoc = {
    $responsive: {
      reference: [960, 540],
      minType: '8pt',
      serves: { aspect: [0.5, 2.5], shortSide: 320 },
    },
    charts: expanded.values.charts,
    boxes: [
      { id: 'slide-1', kind: 'frame', layout: 'flex', layoutDirection: 'column', x: 0, y: 0, w: 960, h: 540, bg: '#ffffff' },
      { id: 'chart-layer-1', kind: 'chart', layoutOwner: 'slide-1', x: 0, y: 0, w: 600, h: 320, chartId: 'rev-q4' },
    ],
  };
  const staged = await stageDesignDocument(
    responsiveDoc,
    { id: 'square', label: 'Square', width: 640, height: 640, unit: 'px' },
    { layout: { evaluate: async ({ boxes }) => ({ boxes, grids: [], findings: [] }) } as never },
  );
  assert.equal(staged.rows.find((r) => r.id === 'chart-layer-1')?.chartId, 'rev-q4');
  assert.ok((staged.values.charts as Record<string, unknown>)?.['rev-q4']);

  // 4. diffDocumentSources tracks chart payload edits vs layer geometry edits
  const updatedValues = structuredClone(expanded.values);
  ((updatedValues.charts as Record<string, { value: { accessibility: { title: string } } }>)['rev-q4']!).value.accessibility.title = 'Updated FY26 Revenue';
  const sourceDiff = diffDocumentSources({ values: expanded.values }, { values: updatedValues });
  assert.equal(sourceDiff.equality, 'different');
  assert.deepEqual(sourceDiff.payloads, { added: [], removed: [], changed: ['rev-q4'] });
  assert.deepEqual(sourceDiff.blocks.boxes, { added: [], removed: [], changed: [], reordered: [] });
});

test('lowerChartToDrawOps and renderChartSpecSvgFragment cover line, area, point, and donut arc marks plus Design hooks.js live SVG', async () => {
  for (const mark of ['line', 'area', 'point', 'arc'] as const) {
    const spec = {
      ...BAR_CHART_SPEC,
      series: [{ ...BAR_CHART_SPEC.series[0]!, mark }],
      presentation: { ...BAR_CHART_SPEC.presentation, style: mark === 'arc' ? 'donut' : 'clean' },
    };
    const ops = lowerChartToDrawOps(spec, { x: 20, y: 30, w: 480, h: 300 }, { idPrefix: `c-${mark}` });
    assert.ok(ops.length >= 4, `Expected vector ops for mark "${mark}"`);
    const fragment = renderChartSpecSvgFragment(spec, { x: 0, y: 0, w: 480, h: 300 }, { idPrefix: `c-${mark}`, localOrigin: true });
    assert.match(fragment, /^<g class="lolly-chart-fragment"/);
    assert.match(fragment, /<path d="M/);
  }

  // Verify live Design hooks.js renders <svg class="lolly-box-chart"> inside hydrated HTML
  const communityRoot = new URL('../../community/', import.meta.url);
  const loaded = await loadTool('design', async (rel) => readFile(new URL(rel, communityRoot), 'utf8'));
  const expanded = expandDesignAuthoringDocument({
    boxes: [
      { $artboard: true, id: 'slide-1', x: 0, y: 0, w: 960, h: 540, bg: '#ffffff' },
      { id: 'chart-1', kind: 'chart', $in: 'slide-1', x: 40, y: 40, w: 500, h: 300, chartId: 'rev-q4', spec: BAR_CHART_SPEC },
    ],
  });
  const stubHost = {
    version: '1',
    profile: { get: async () => ({}) },
    assets: { get: async () => null },
    tokens: { getAll: async () => ({}) },
    log: () => {},
  } as unknown as HostV1;
  const compiled = await compileDocument(loaded, expanded.values as never, { host: stubHost });
  assert.match(compiled.document.hydrated, /<svg class="lolly-box-chart" data-chart-id="rev-q4"/);
  assert.match(compiled.document.hydrated, /Quarterly Revenue/);
});
