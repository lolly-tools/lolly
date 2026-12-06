// SPDX-License-Identifier: MPL-2.0
/** Portable feature gates shared by the browser writer and Node reader. */
export const LOLLY_LAYOUT_MIN_READER = 6;
export const LOLLY_HIERARCHY_MIN_READER = 7;
export const LOLLY_GROUP_FEATURES_MIN_READER = 8;
export const LOLLY_CHART_LAYER_MIN_READER = 9;

export interface LollyFeatureSources {
  toolId?: string;
  session?: unknown;
  project?: unknown;
  templates?: unknown;
  toolManifest?: unknown;
}

function recordReader(row: Record<string, unknown>, design: boolean, declaration: boolean): number {
  if (
    design && (
      row.kind === 'chart'
      || (typeof row.chartId === 'string' && row.chartId.trim().length > 0)
      || (row.charts && typeof row.charts === 'object' && !Array.isArray(row.charts) && Object.keys(row.charts as Record<string, unknown>).length > 0)
    )
  ) {
    return LOLLY_CHART_LAYER_MIN_READER;
  }
  let reader = row.layout === 'flex' || row.layout === 'grid' || row.layout === 'lockup' ||
    declaration && Array.isArray(row.requires) && row.requires.includes('layout') ? LOLLY_LAYOUT_MIN_READER : 1;
  if (design && row.kind === 'group' && (
    row.opacity != null && row.opacity !== '' && (
      !['number', 'string'].includes(typeof row.opacity) || Number(row.opacity) !== 100
    ) || !!row.blend && row.blend !== 'normal' ||
    !!row.layoutW && row.layoutW !== 'fixed' || !!row.layoutH && row.layoutH !== 'fixed'
  )) return LOLLY_GROUP_FEATURES_MIN_READER;
  if (design && (row.kind === 'group' || typeof row.pageId === 'string' && !!row.pageId.trim() ||
    Array.isArray(row.pages) && row.pages.length > 0 ||
    declaration && (row.id === 'pages' && row.type === 'blocks' ||
      row.id === 'pageId' && row.type === 'text' ||
      row.id === 'kind' && Array.isArray(row.options) && row.options.some(option =>
        !!option && typeof option === 'object' && (option as Record<string, unknown>).value === 'group')))) {
    reader = Math.max(reader, LOLLY_HIERARCHY_MIN_READER);
  }
  return reader;
}

/** Inspect carried values and declarations within a single bounded budget. */
export function lollyFeatureReader(sources: LollyFeatureSources): number {
  const stack = [
    { value: sources.session, design: sources.toolId === 'design', declaration: false },
    { value: sources.project, design: false, declaration: false },
    { value: sources.templates, design: false, declaration: false },
    { value: sources.toolManifest, design: false, declaration: true },
  ];
  const seen = new WeakMap<object, number>();
  let visited = 0, pending = stack.length, reader = 1;
  while (stack.length) {
    if (++visited > 200000) return LOLLY_CHART_LAYER_MIN_READER;
    const item = stack.pop()!;
    const value = item.value;
    if (!value || typeof value !== 'object' || ArrayBuffer.isView(value) || value instanceof Blob) continue;
    const row = value as Record<string, unknown>;
    const canvas = row.canvas as Record<string, unknown> | undefined;
    const source = row.sourceTool as Record<string, unknown> | undefined;
    const design = item.design || row.__toolId === 'design' || row.toolId === 'design' ||
      item.declaration && (row.id === 'design' || source?.id === 'design' ||
        canvas?.groupField === 'group' && typeof canvas.textDocumentInput === 'string');
    const mode = 1 << (Number(design) + 2 * Number(item.declaration));
    if ((seen.get(value) || 0) & mode) continue;
    seen.set(value, (seen.get(value) || 0) | mode);
    reader = Math.max(reader, recordReader(row, design, item.declaration));
    if (reader === LOLLY_CHART_LAYER_MIN_READER) return reader;
    // Canonical layer records are flat. Their paint, text and keyframe payloads
    // cannot introduce another layer; inspect row features without walking them.
    const flatBoxes = design && !item.declaration && Array.isArray(row.boxes);
    if (flatBoxes) {
      for (const box of row.boxes as unknown[]) {
        if (++visited > 200000) return LOLLY_CHART_LAYER_MIN_READER;
        if (!box || typeof box !== 'object' || Array.isArray(box)) continue;
        reader = Math.max(reader, recordReader(box as Record<string, unknown>, true, false));
        if (reader === LOLLY_CHART_LAYER_MIN_READER) return reader;
      }
    }
    for (const [key, child] of Object.entries(row)) {
      if (flatBoxes && key === 'boxes') continue;
      if (++pending > 200000) return LOLLY_CHART_LAYER_MIN_READER;
      stack.push({ value: child, design, declaration: item.declaration });
    }
  }
  return reader;
}
