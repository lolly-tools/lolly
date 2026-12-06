// SPDX-License-Identifier: MPL-2.0
/**
 * Pure vector lowering for `kind: 'chart'` layers in Design (`Step 6`, `R14`).
 *
 * Converts a `ChartSpecV1` (full `datasets` + `series` or shorthand `dataset` + `mark` + `encoding`)
 * inside a target `(x, y, w, h)` box into `DesignDraw` vector operations (`DrawShapeOp` cubic
 * contours plus `DrawWords` labels) and standalone `<g>` SVG markup with zero DOM or rasterization.
 */

import type { ChartMark, ChartSpecV1, TextMeasureFontsV1 } from '@lolly-tools/core';
import type { DrawBox, DrawShapeOp, DrawStroke } from './design-draw.ts';
import { resolveDrawColor } from './design-draw.ts';
import { svgEscape } from './design-draw-svg.ts';
import { textMeasureSpecOfRow } from './design-text-measure.ts';
import { pathFromSubPaths, toSvgPathData } from './geom/path.ts';
import { parseSvgPath } from './svg-path.ts';

export interface ChartDrawOptions {
  idPrefix?: string;
  fonts?: TextMeasureFontsV1;
  resolveColor?: (css: string) => string | null;
  includeLabels?: boolean;
  opacity?: number;
}

export interface ChartSvgFragmentOptions {
  idPrefix?: string;
  resolveColor?: (css: string) => string | null;
  localOrigin?: boolean;
}

interface NormalisedSeries {
  id: string;
  name: string;
  mark: ChartMark;
  color: string;
  points: Array<{ category: string; value: number; rawX?: number }>;
}

interface NormalisedChart {
  title: string;
  subtitle: string;
  surface: string;
  transparent: boolean;
  ink: string;
  muted: string;
  edge: string;
  lineWidth: number;
  cornerRadius: number;
  pointShape: 'circle' | 'square' | 'diamond';
  donut: boolean;
  showGrid: boolean;
  showLegend: boolean;
  categories: string[];
  series: NormalisedSeries[];
}

const DEFAULT_PALETTE = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#64748b',
];

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

/** Extracts a `ChartSpecV1` object from either a `TypedPayloadRecordV1` wrapper or a direct spec. */
export function unwrapChartPayload(raw: unknown): Record<string, unknown> | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.kind === 'string' && typeof raw.schemaVersion === 'number' && isRecord(raw.value)) {
    return raw.value;
  }
  return raw;
}

function r2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function normColor(raw: unknown, fallback: string, resolveColor?: (css: string) => string | null): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const resolved = resolveDrawColor(raw, resolveColor);
  return resolved ? resolved.color : fallback;
}

function toFiniteNumber(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function normaliseChartSpec(
  rawSpec: unknown,
  resolveColor?: (css: string) => string | null,
): NormalisedChart | null {
  const spec = unwrapChartPayload(rawSpec);
  if (!spec) return null;

  const theme = isRecord(spec.theme) ? spec.theme : {};
  const colours = isRecord(theme.colours) ? theme.colours : {};
  const marks = isRecord(theme.marks) ? theme.marks : {};
  const presentation = isRecord(spec.presentation) ? spec.presentation : {};
  const accessibility = isRecord(spec.accessibility) ? spec.accessibility : {};

  const ink = normColor(colours.ink, '#0f172a', resolveColor);
  const muted = normColor(colours.muted, '#64748b', resolveColor);
  const edge = normColor(colours.edge, '#cbd5e1', resolveColor);
  const surface = normColor(colours.surface, '#ffffff', resolveColor);
  const transparent = presentation.transparent === true;

  const rawCategorical = Array.isArray(colours.categorical) ? colours.categorical : [];
  const palette = rawCategorical.length > 0
    ? rawCategorical.map((c, idx) => normColor(c, DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]!, resolveColor))
    : DEFAULT_PALETTE;

  const lineWidth = Math.max(1, Math.min(12, toFiniteNumber(marks.lineWidth) || 2));
  const cornerRadius = Math.max(0, Math.min(24, toFiniteNumber(marks.cornerRadius) || 2));
  const pointShape = marks.pointShape === 'square' || marks.pointShape === 'diamond' ? marks.pointShape : 'circle';
  const donut = presentation.style === 'donut' || spec.innerRadius !== undefined && toFiniteNumber(spec.innerRadius) > 0;

  const title = typeof accessibility.title === 'string'
    ? accessibility.title.trim()
    : typeof spec.title === 'string'
      ? spec.title.trim()
      : '';
  const subtitle = typeof spec.subtitle === 'string'
    ? spec.subtitle.trim()
    : typeof accessibility.summary === 'string'
      ? accessibility.summary.trim()
      : typeof accessibility.description === 'string'
        ? accessibility.description.trim()
        : '';

  const datasetsById = new Map<string, Record<string, unknown>[]>();
  if (Array.isArray(spec.datasets)) {
    for (const ds of spec.datasets) {
      if (isRecord(ds) && typeof ds.id === 'string' && Array.isArray(ds.rows)) {
        datasetsById.set(ds.id, ds.rows.filter(isRecord));
      }
    }
  }
  const fallbackRows = isRecord(spec.dataset) && Array.isArray(spec.dataset.rows)
    ? spec.dataset.rows.filter(isRecord)
    : datasetsById.size > 0
      ? [...datasetsById.values()][0]!
      : [];

  const seriesOut: NormalisedSeries[] = [];
  const categoryOrder: string[] = [];
  const seenCategories = new Set<string>();
  const recordCategory = (cat: string): void => {
    if (!seenCategories.has(cat)) {
      seenCategories.add(cat);
      categoryOrder.push(cat);
    }
  };

  const validMark = (m: unknown): ChartMark => {
    if (m === 'bar' || m === 'line' || m === 'area' || m === 'point' || m === 'arc') return m;
    return 'bar';
  };

  if (Array.isArray(spec.series) && spec.series.length > 0) {
    spec.series.forEach((sRaw, idx) => {
      if (!isRecord(sRaw)) return;
      const dsRows = (typeof sRaw.dataset === 'string' ? datasetsById.get(sRaw.dataset) : undefined) ?? fallbackRows;
      const channels = isRecord(sRaw.channels) ? sRaw.channels : {};
      const xEnc = isRecord(channels.x) ? channels.x : isRecord(channels.label) ? channels.label : {};
      const yEnc = isRecord(channels.y) ? channels.y : isRecord(channels.size) ? channels.size : {};
      const xField = typeof xEnc.field === 'string' ? xEnc.field : '';
      const yField = typeof yEnc.field === 'string' ? yEnc.field : '';
      const mark = validMark(sRaw.mark);
      const pts = dsRows.map((row, rIdx) => {
        const rawCat = xField ? row[xField] : Object.values(row)[0];
        const category = rawCat !== undefined && rawCat !== null ? String(rawCat) : String(rIdx + 1);
        recordCategory(category);
        const rawY = yField ? row[yField] : Object.values(row)[1];
        const numX = typeof rawCat === 'number' && Number.isFinite(rawCat) ? rawCat : undefined;
        return { category, value: toFiniteNumber(rawY), ...(numX !== undefined ? { rawX: numX } : {}) };
      });
      seriesOut.push({
        id: typeof sRaw.id === 'string' && sRaw.id ? sRaw.id : `s${idx + 1}`,
        name: typeof sRaw.name === 'string' && sRaw.name ? sRaw.name : (yField || `Series ${idx + 1}`),
        mark,
        color: palette[idx % palette.length]!,
        points: pts,
      });
    });
  } else {
    const enc = isRecord(spec.encoding) ? spec.encoding : {};
    const xEnc = isRecord(enc.x) ? enc.x : {};
    const yEnc = isRecord(enc.y) ? enc.y : {};
    const xField = typeof xEnc.field === 'string' ? xEnc.field : typeof enc.x === 'string' ? enc.x : '';
    const yField = typeof yEnc.field === 'string' ? yEnc.field : typeof enc.y === 'string' ? enc.y : '';
    const mark = validMark(spec.mark);
    const pts = fallbackRows.map((row, rIdx) => {
      const keys = Object.keys(row);
      const rawCat = xField ? row[xField] : keys[0] ? row[keys[0]] : rIdx + 1;
      const category = rawCat !== undefined && rawCat !== null ? String(rawCat) : String(rIdx + 1);
      recordCategory(category);
      const rawY = yField ? row[yField] : keys[1] ? row[keys[1]] : 0;
      const numX = typeof rawCat === 'number' && Number.isFinite(rawCat) ? rawCat : undefined;
      return { category, value: toFiniteNumber(rawY), ...(numX !== undefined ? { rawX: numX } : {}) };
    });
    seriesOut.push({
      id: 's1',
      name: yField || title || 'Series 1',
      mark,
      color: palette[0]!,
      points: pts,
    });
  }

  const axes = Array.isArray(spec.axes) ? spec.axes.filter(isRecord) : [];
  const showGrid = axes.length === 0 ? true : axes.some((a) => a.grid !== false);
  const legends = Array.isArray(spec.legends) ? spec.legends.filter(isRecord) : [];
  const isArc = seriesOut.some((s) => s.mark === 'arc');
  const showLegend = legends.length > 0 || seriesOut.length > 1 || isArc;

  return {
    title,
    subtitle,
    surface,
    transparent,
    ink,
    muted,
    edge,
    lineWidth,
    cornerRadius,
    pointShape,
    donut,
    showGrid,
    showLegend,
    categories: categoryOrder,
    series: seriesOut,
  };
}

function roundedBarPath(x: number, y: number, w: number, h: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (r <= 0.1) {
    return `M${r2(x)} ${r2(y)}H${r2(x + w)}V${r2(y + h)}H${r2(x)}Z`;
  }
  return [
    `M${r2(x + r)} ${r2(y)}`,
    `H${r2(x + w - r)}`,
    `Q${r2(x + w)} ${r2(y)} ${r2(x + w)} ${r2(y + r)}`,
    `V${r2(y + h)}`,
    `H${r2(x)}`,
    `V${r2(y + r)}`,
    `Q${r2(x)} ${r2(y)} ${r2(x + r)} ${r2(y)}`,
    'Z',
  ].join(' ');
}

function pointMarkerPath(cx: number, cy: number, radius: number, shape: 'circle' | 'square' | 'diamond'): string {
  const r = Math.max(1.5, radius);
  if (shape === 'square') {
    return `M${r2(cx - r)} ${r2(cy - r)}H${r2(cx + r)}V${r2(cy + r)}H${r2(cx - r)}Z`;
  }
  if (shape === 'diamond') {
    return `M${r2(cx)} ${r2(cy - r * 1.2)}L${r2(cx + r * 1.2)} ${r2(cy)}L${r2(cx)} ${r2(cy + r * 1.2)}L${r2(cx - r * 1.2)} ${r2(cy)}Z`;
  }
  const k = r * 0.55228475;
  return [
    `M${r2(cx + r)} ${r2(cy)}`,
    `C${r2(cx + r)} ${r2(cy + k)} ${r2(cx + k)} ${r2(cy + r)} ${r2(cx)} ${r2(cy + r)}`,
    `C${r2(cx - k)} ${r2(cy + r)} ${r2(cx - r)} ${r2(cy + k)} ${r2(cx - r)} ${r2(cy)}`,
    `C${r2(cx - r)} ${r2(cy - k)} ${r2(cx - k)} ${r2(cy - r)} ${r2(cx)} ${r2(cy - r)}`,
    `C${r2(cx + k)} ${r2(cy - r)} ${r2(cx + r)} ${r2(cy - k)} ${r2(cx + r)} ${r2(cy)}`,
    'Z',
  ].join(' ');
}

function sectorPath(cx: number, cy: number, rOuter: number, rInner: number, a0: number, a1: number): string {
  const span = Math.max(0.001, Math.min(Math.PI * 2 - 0.0005, a1 - a0));
  const end = a0 + span;
  const large = span > Math.PI ? 1 : 0;
  const ox0 = cx + rOuter * Math.cos(a0);
  const oy0 = cy + rOuter * Math.sin(a0);
  const ox1 = cx + rOuter * Math.cos(end);
  const oy1 = cy + rOuter * Math.sin(end);

  if (rInner <= 0.5) {
    return `M${r2(cx)} ${r2(cy)}L${r2(ox0)} ${r2(oy0)}A${r2(rOuter)} ${r2(rOuter)} 0 ${large} 1 ${r2(ox1)} ${r2(oy1)}Z`;
  }
  const ix1 = cx + rInner * Math.cos(end);
  const iy1 = cy + rInner * Math.sin(end);
  const ix0 = cx + rInner * Math.cos(a0);
  const iy0 = cy + rInner * Math.sin(a0);
  return [
    `M${r2(ox0)} ${r2(oy0)}`,
    `A${r2(rOuter)} ${r2(rOuter)} 0 ${large} 1 ${r2(ox1)} ${r2(oy1)}`,
    `L${r2(ix1)} ${r2(iy1)}`,
    `A${r2(rInner)} ${r2(rInner)} 0 ${large} 0 ${r2(ix0)} ${r2(iy0)}`,
    'Z',
  ].join(' ');
}

function niceCeiling(maxVal: number): number {
  if (!(maxVal > 0)) return 10;
  const exp = Math.floor(Math.log10(maxVal));
  const pow = 10 ** exp;
  const frac = maxVal / pow;
  const step = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10;
  return step * pow;
}

function formatTickNumber(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${r2(n / 1_000_000)}M`;
  if (Math.abs(n) >= 10_000) return `${r2(n / 1_000)}k`;
  return Number.isInteger(n) ? String(n) : String(r2(n));
}

function makePathShapeOp(
  id: string,
  box: DrawBox,
  d: string,
  opts: { fill?: string; fillOpacity?: number; stroke?: DrawStroke; opacity?: number },
): DrawShapeOp | null {
  const contours = pathFromSubPaths(parseSvgPath(d));
  if (contours.length === 0) return null;
  return {
    id,
    op: 'shape',
    box,
    opacity: opts.opacity ?? 100,
    shape: { kind: 'path', contours, evenOdd: false },
    fills: opts.fill
      ? [{ kind: 'color', color: opts.fill, ...(opts.fillOpacity !== undefined ? { opacity: opts.fillOpacity } : {}) }]
      : [],
    ...(opts.stroke ? { stroke: opts.stroke } : {}),
  };
}

function makeWordsOp(
  id: string,
  box: DrawBox,
  text: string,
  opts: {
    fontSize: number;
    weight?: string;
    align?: 'left' | 'center' | 'right';
    valign?: 'top' | 'middle' | 'bottom';
    ink: string;
    fonts?: TextMeasureFontsV1;
    opacity?: number;
  },
): DrawShapeOp | null {
  const trimmed = text.trim();
  if (!trimmed || box.w < 4 || box.h < 4) return null;
  const align = opts.align ?? 'left';
  const valign = opts.valign ?? 'middle';
  const row: Record<string, unknown> = {
    id,
    kind: 'text',
    x: Math.round(box.x),
    y: Math.round(box.y),
    w: Math.max(4, Math.round(box.w)),
    h: Math.max(4, Math.round(box.h)),
    text: trimmed,
    fontSize: Math.max(8, Math.round(opts.fontSize)),
    weight: opts.weight ?? '400',
    font: 'sans',
    align,
    valign,
    lineHeight: 1.15,
    pad: 0,
    fg: opts.ink,
  };
  const roundedBox: DrawBox = {
    x: row.x as number,
    y: row.y as number,
    w: row.w as number,
    h: row.h as number,
  };
  return {
    id,
    op: 'shape',
    box: roundedBox,
    opacity: opts.opacity ?? 100,
    shape: { kind: 'rect', radius: 0 },
    fills: [],
    words: {
      spec: textMeasureSpecOfRow(row, opts.fonts),
      align,
      ink: opts.ink,
    },
  };
}

/**
 * Lowers a `ChartSpecV1` (or `TypedPayloadRecordV1<ChartSpecV1>`) inside `box` into
 * pure vector `DrawShapeOp[]` operations for `compileDesignDraw`, `designPageSvg`,
 * and `drawDesignPagesPdf` (`designPagesPdf`).
 */
export function lowerChartToDrawOps(
  rawSpec: unknown,
  box: DrawBox,
  opts: ChartDrawOptions = {},
): DrawShapeOp[] {
  const chart = normaliseChartSpec(rawSpec as ChartSpecV1, opts.resolveColor);
  if (!chart || box.w <= 2 || box.h <= 2) return [];

  const prefix = opts.idPrefix ?? 'chart';
  const opacity = opts.opacity ?? 100;
  const includeLabels = opts.includeLabels !== false;
  const ops: DrawShapeOp[] = [];
  let seq = 0;
  const nextId = (tag: string): string => `${prefix}:${tag}-${++seq}`;

  // Optional chart surface background when not transparent
  if (!chart.transparent && chart.surface) {
    const bgOp = makePathShapeOp(
      nextId('surface'),
      box,
      `M${r2(box.x)} ${r2(box.y)}H${r2(box.x + box.w)}V${r2(box.y + box.h)}H${r2(box.x)}Z`,
      { fill: chart.surface, opacity },
    );
    if (bgOp) ops.push(bgOp);
  }

  const pad = Math.max(8, Math.min(24, Math.round(Math.min(box.w, box.h) * 0.05)));
  const titleFontSize = Math.max(11, Math.min(20, Math.round(box.h * 0.055)));
  const subFontSize = Math.max(9, Math.min(14, Math.round(titleFontSize * 0.78)));
  const labelFontSize = Math.max(9, Math.min(13, Math.round(Math.min(box.w, box.h) * 0.036)));

  let headerH = 0;
  if (chart.title && includeLabels) {
    const th = Math.ceil(titleFontSize * 1.35);
    const titleOp = makeWordsOp(
      nextId('title'),
      { x: box.x + pad, y: box.y + pad, w: Math.max(8, box.w - pad * 2), h: th },
      chart.title,
      { fontSize: titleFontSize, weight: '700', align: 'left', valign: 'top', ink: chart.ink, fonts: opts.fonts, opacity },
    );
    if (titleOp) ops.push(titleOp);
    headerH += th + 2;
  }
  if (chart.subtitle && includeLabels) {
    const sh = Math.ceil(subFontSize * 1.35);
    const subOp = makeWordsOp(
      nextId('subtitle'),
      { x: box.x + pad, y: box.y + pad + headerH, w: Math.max(8, box.w - pad * 2), h: sh },
      chart.subtitle,
      { fontSize: subFontSize, weight: '400', align: 'left', valign: 'top', ink: chart.muted, fonts: opts.fonts, opacity },
    );
    if (subOp) ops.push(subOp);
    headerH += sh + 4;
  }

  const legendItems = chart.series.some((s) => s.mark === 'arc')
    ? (chart.series[0]?.points ?? []).map((pt, idx) => ({
        label: pt.category,
        color: DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]!,
      }))
    : chart.series.map((s) => ({ label: s.name, color: s.color }));
  const legendH = chart.showLegend && legendItems.length > 0 ? Math.ceil(labelFontSize * 1.8) : 0;

  // Legend swatches & labels along bottom
  if (legendH > 0) {
    const ly = box.y + box.h - pad - legendH + Math.round((legendH - labelFontSize) / 2);
    const swatchSize = Math.max(8, Math.round(labelFontSize * 0.85));
    const itemWidth = Math.max(48, Math.min(140, Math.floor((box.w - pad * 2) / Math.max(1, legendItems.length))));
    legendItems.slice(0, 6).forEach((item, idx) => {
      const ix = box.x + pad + idx * itemWidth;
      if (ix + swatchSize > box.x + box.w - pad) return;
      const swOp = makePathShapeOp(
        nextId('legend-swatch'),
        { x: ix, y: ly, w: swatchSize, h: swatchSize },
        roundedBarPath(ix, ly, swatchSize, swatchSize, 2),
        { fill: item.color, opacity },
      );
      if (swOp) ops.push(swOp);
      if (includeLabels) {
        const lblW = Math.max(12, itemWidth - swatchSize - 6);
        const lblOp = makeWordsOp(
          nextId('legend-label'),
          { x: ix + swatchSize + 4, y: ly - 2, w: lblW, h: Math.ceil(labelFontSize * 1.4) },
          item.label,
          { fontSize: labelFontSize, align: 'left', valign: 'middle', ink: chart.muted, fonts: opts.fonts, opacity },
        );
        if (lblOp) ops.push(lblOp);
      }
    });
  }

  const isArcChart = chart.series.length > 0 && chart.series.every((s) => s.mark === 'arc');
  if (isArcChart) {
    const pts = chart.series[0]!.points.filter((p) => p.value > 0);
    const total = pts.reduce((acc, p) => acc + p.value, 0);
    const availX = box.x + pad;
    const availY = box.y + pad + headerH;
    const availW = Math.max(10, box.w - pad * 2);
    const availH = Math.max(10, box.h - pad * 2 - headerH - legendH);
    const cx = availX + availW / 2;
    const cy = availY + availH / 2;
    const rOuter = Math.max(6, Math.min(availW, availH) * 0.44);
    const rInner = chart.donut ? rOuter * 0.52 : 0;

    if (total > 0) {
      let angle = -Math.PI / 2;
      pts.forEach((pt, idx) => {
        const sweep = (pt.value / total) * Math.PI * 2;
        const sliceColor = DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]!;
        const d = sectorPath(cx, cy, rOuter, rInner, angle, angle + sweep);
        const sliceOp = makePathShapeOp(
          nextId('arc'),
          { x: cx - rOuter, y: cy - rOuter, w: rOuter * 2, h: rOuter * 2 },
          d,
          {
            fill: sliceColor,
            stroke: { color: chart.surface || '#ffffff', width: 1, join: 'round' },
            opacity,
          },
        );
        if (sliceOp) ops.push(sliceOp);
        angle += sweep;
      });
    }
    return ops;
  }

  // Cartesian plot box
  const yLabelGutter = includeLabels ? Math.max(26, Math.round(labelFontSize * 3.1)) : 6;
  const xLabelGutter = includeLabels ? Math.ceil(labelFontSize * 1.8) : 6;
  const plotX = box.x + pad + yLabelGutter;
  const plotY = box.y + pad + headerH + 4;
  const plotW = Math.max(12, box.w - pad * 2 - yLabelGutter - 4);
  const plotH = Math.max(12, box.h - pad * 2 - headerH - xLabelGutter - legendH - 4);
  const plotBottom = plotY + plotH;

  let maxVal = 0;
  let minVal = 0;
  for (const s of chart.series) {
    for (const pt of s.points) {
      if (pt.value > maxVal) maxVal = pt.value;
      if (pt.value < minVal) minVal = pt.value;
    }
  }
  const yMin = minVal < 0 ? -niceCeiling(Math.abs(minVal)) : 0;
  const yMax = niceCeiling(Math.max(maxVal, 1));
  const ySpan = Math.max(1e-6, yMax - yMin);
  const yOf = (v: number): number => plotBottom - ((v - yMin) / ySpan) * plotH;
  const baselineY = yOf(0);

  // Gridlines + Y-axis ticks & labels
  const tickCount = 4;
  for (let t = 0; t <= tickCount; t++) {
    const tv = yMin + (ySpan * t) / tickCount;
    const ty = yOf(tv);
    if (chart.showGrid) {
      const gridOp = makePathShapeOp(
        nextId('grid'),
        { x: plotX, y: ty - 0.5, w: plotW, h: 1 },
        `M${r2(plotX)} ${r2(ty)}L${r2(plotX + plotW)} ${r2(ty)}`,
        {
          stroke: { color: chart.edge, width: 1, opacity: 0.65, cap: 'butt' },
          opacity,
        },
      );
      if (gridOp) ops.push(gridOp);
    }
    // Tick mark on Y axis
    const tickOp = makePathShapeOp(
      nextId('ytick'),
      { x: plotX - 4, y: ty - 0.5, w: 4, h: 1 },
      `M${r2(plotX - 4)} ${r2(ty)}L${r2(plotX)} ${r2(ty)}`,
      { stroke: { color: chart.muted, width: 1, cap: 'butt' }, opacity },
    );
    if (tickOp) ops.push(tickOp);

    if (includeLabels) {
      const th = Math.ceil(labelFontSize * 1.3);
      const yLbl = makeWordsOp(
        nextId('ylabel'),
        { x: box.x + pad, y: ty - th / 2, w: Math.max(8, yLabelGutter - 6), h: th },
        formatTickNumber(tv),
        { fontSize: labelFontSize, align: 'right', valign: 'middle', ink: chart.muted, fonts: opts.fonts, opacity },
      );
      if (yLbl) ops.push(yLbl);
    }
  }

  // X and Y axis spines
  const axesPath = `M${r2(plotX)} ${r2(plotY)}L${r2(plotX)} ${r2(plotBottom)}L${r2(plotX + plotW)} ${r2(plotBottom)}`;
  const axesOp = makePathShapeOp(
    nextId('axes'),
    { x: plotX, y: plotY, w: plotW, h: plotH },
    axesPath,
    { stroke: { color: chart.muted, width: 1.25, cap: 'square', join: 'miter' }, opacity },
  );
  if (axesOp) ops.push(axesOp);

  const cats = chart.categories.length > 0 ? chart.categories : ['1'];
  const catCount = cats.length;
  const bandStep = plotW / catCount;

  // Category X ticks & labels
  const maxXLabels = Math.max(2, Math.floor(plotW / 44));
  const labelStride = Math.max(1, Math.ceil(catCount / maxXLabels));
  cats.forEach((cat, cIdx) => {
    const cx = plotX + (cIdx + 0.5) * bandStep;
    const xTick = makePathShapeOp(
      nextId('xtick'),
      { x: cx - 0.5, y: plotBottom, w: 1, h: 4 },
      `M${r2(cx)} ${r2(plotBottom)}L${r2(cx)} ${r2(plotBottom + 4)}`,
      { stroke: { color: chart.muted, width: 1, cap: 'butt' }, opacity },
    );
    if (xTick) ops.push(xTick);

    if (includeLabels && cIdx % labelStride === 0) {
      const lw = Math.max(16, Math.min(bandStep * labelStride - 2, 96));
      const xLbl = makeWordsOp(
        nextId('xlabel'),
        { x: cx - lw / 2, y: plotBottom + 5, w: lw, h: Math.ceil(labelFontSize * 1.4) },
        cat,
        { fontSize: labelFontSize, align: 'center', valign: 'top', ink: chart.muted, fonts: opts.fonts, opacity },
      );
      if (xLbl) ops.push(xLbl);
    }
  });

  // Series marks
  const barSeries = chart.series.filter((s) => s.mark === 'bar');
  const barGroupCount = Math.max(1, barSeries.length);
  let barSeriesIdx = 0;

  for (const s of chart.series) {
    const byCat = new Map(s.points.map((p) => [p.category, p]));
    if (s.mark === 'bar') {
      const groupW = bandStep * 0.72;
      const singleBarW = Math.max(2, groupW / barGroupCount - (barGroupCount > 1 ? 2 : 0));
      cats.forEach((cat, cIdx) => {
        const pt = byCat.get(cat);
        if (!pt) return;
        const groupStart = plotX + cIdx * bandStep + (bandStep - groupW) / 2;
        const bx = groupStart + barSeriesIdx * (singleBarW + (barGroupCount > 1 ? 2 : 0));
        const vy = yOf(pt.value);
        const top = Math.min(vy, baselineY);
        const bh = Math.max(1, Math.abs(baselineY - vy));
        const d = roundedBarPath(bx, top, singleBarW, bh, pt.value >= 0 ? chart.cornerRadius : 0);
        const barOp = makePathShapeOp(
          nextId(`bar-${s.id}`),
          { x: bx, y: top, w: singleBarW, h: bh },
          d,
          { fill: s.color, opacity },
        );
        if (barOp) ops.push(barOp);
      });
      barSeriesIdx++;
    } else if (s.mark === 'line' || s.mark === 'area') {
      const coords: Array<{ x: number; y: number }> = [];
      cats.forEach((cat, cIdx) => {
        const pt = byCat.get(cat);
        if (!pt) return;
        const cx = catCount === 1
          ? plotX + plotW / 2
          : plotX + (cIdx / (catCount - 1)) * plotW;
        coords.push({ x: cx, y: yOf(pt.value) });
      });
      if (coords.length >= 2) {
        if (s.mark === 'area') {
          const first = coords[0]!;
          const last = coords[coords.length - 1]!;
          const areaD = [
            `M${r2(first.x)} ${r2(baselineY)}`,
            ...coords.map((c) => `L${r2(c.x)} ${r2(c.y)}`),
            `L${r2(last.x)} ${r2(baselineY)}`,
            'Z',
          ].join(' ');
          const areaOp = makePathShapeOp(
            nextId(`area-${s.id}`),
            { x: plotX, y: plotY, w: plotW, h: plotH },
            areaD,
            { fill: s.color, fillOpacity: 0.22, opacity },
          );
          if (areaOp) ops.push(areaOp);
        }
        const lineD = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${r2(c.x)} ${r2(c.y)}`).join(' ');
        const lineOp = makePathShapeOp(
          nextId(`line-${s.id}`),
          { x: plotX, y: plotY, w: plotW, h: plotH },
          lineD,
          {
            stroke: { color: s.color, width: chart.lineWidth, cap: 'round', join: 'round' },
            opacity,
          },
        );
        if (lineOp) ops.push(lineOp);
      }
      coords.forEach((c) => {
        const r = Math.max(2.5, chart.lineWidth * 1.4);
        const dotOp = makePathShapeOp(
          nextId(`pt-${s.id}`),
          { x: c.x - r, y: c.y - r, w: r * 2, h: r * 2 },
          pointMarkerPath(c.x, c.y, r, chart.pointShape),
          { fill: s.color, opacity },
        );
        if (dotOp) ops.push(dotOp);
      });
    } else if (s.mark === 'point') {
      const numericXs = s.points.every((p) => p.rawX !== undefined);
      const minX = numericXs ? Math.min(...s.points.map((p) => p.rawX!)) : 0;
      const maxX = numericXs ? Math.max(...s.points.map((p) => p.rawX!)) : 1;
      const spanX = Math.max(1e-6, maxX - minX);
      s.points.forEach((pt, pIdx) => {
        const cx = numericXs
          ? plotX + ((pt.rawX! - minX) / spanX) * plotW
          : plotX + ((cats.indexOf(pt.category) >= 0 ? cats.indexOf(pt.category) : pIdx) + 0.5) * bandStep;
        const cy = yOf(pt.value);
        const r = Math.max(3.5, chart.lineWidth * 1.8);
        const ptOp = makePathShapeOp(
          nextId(`scatter-${s.id}`),
          { x: cx - r, y: cy - r, w: r * 2, h: r * 2 },
          pointMarkerPath(cx, cy, r, chart.pointShape),
          { fill: s.color, opacity },
        );
        if (ptOp) ops.push(ptOp);
      });
    }
  }

  return ops;
}

/**
 * Renders a `ChartSpecV1` into a standalone `<g>` SVG fragment of `<path>` and `<text>`
 * primitives inside `box` (or `(0, 0, box.w, box.h)` when `opts.localOrigin` is true).
 */
export function renderChartSpecSvgFragment(
  rawSpec: unknown,
  box: DrawBox,
  opts: ChartSvgFragmentOptions = {},
): string {
  const targetBox: DrawBox = opts.localOrigin
    ? { x: 0, y: 0, w: box.w, h: box.h }
    : box;
  const ops = lowerChartToDrawOps(rawSpec, targetBox, {
    idPrefix: opts.idPrefix ?? 'chart',
    resolveColor: opts.resolveColor,
    includeLabels: true,
  });
  if (ops.length === 0) return '<g class="lolly-chart-fragment"></g>';

  const parts: string[] = [];
  for (const op of ops) {
    if (op.shape.kind === 'path' && op.shape.contours.length > 0) {
      const d = svgEscape(toSvgPathData(op.shape.contours, 2));
      const fillPaint = op.fills[0]?.kind === 'color' ? op.fills[0] : undefined;
      const fillAttr = fillPaint
        ? ` fill="${svgEscape(fillPaint.color)}"${fillPaint.opacity !== undefined && fillPaint.opacity < 1 ? ` fill-opacity="${r2(fillPaint.opacity)}"` : ''}`
        : ' fill="none"';
      const stroke = op.stroke;
      const strokeAttr = stroke
        ? ` stroke="${svgEscape(stroke.color)}" stroke-width="${r2(stroke.width)}"${stroke.opacity !== undefined && stroke.opacity < 1 ? ` stroke-opacity="${r2(stroke.opacity)}"` : ''}${stroke.cap ? ` stroke-linecap="${svgEscape(stroke.cap)}"` : ''}${stroke.join ? ` stroke-linejoin="${svgEscape(stroke.join)}"` : ''}`
        : '';
      parts.push(`<path d="${d}"${fillAttr}${strokeAttr}/>`);
    }
    if (op.words) {
      const spec = op.words.spec;
      const fontSize = spec.size ?? 12;
      const anchor = op.words.align === 'center' ? 'middle' : op.words.align === 'right' ? 'end' : 'start';
      const tx = op.words.align === 'center'
        ? r2(op.box.x + op.box.w / 2)
        : op.words.align === 'right'
          ? r2(op.box.x + op.box.w)
          : r2(op.box.x);
      const ty = spec.valign === 'top'
        ? r2(op.box.y + fontSize * 0.85)
        : spec.valign === 'bottom'
          ? r2(op.box.y + op.box.h - fontSize * 0.2)
          : r2(op.box.y + op.box.h / 2 + fontSize * 0.35);
      parts.push(
        `<text x="${tx}" y="${ty}" fill="${svgEscape(op.words.ink)}" font-family="sans-serif" font-size="${r2(fontSize)}" font-weight="${svgEscape(String(spec.weight ?? 400))}" text-anchor="${anchor}">${svgEscape(spec.text)}</text>`,
      );
    }
  }
  return `<g class="lolly-chart-fragment" data-chart-id="${svgEscape(opts.idPrefix ?? 'chart')}">${parts.join('')}</g>`;
}
