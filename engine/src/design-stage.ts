// SPDX-License-Identifier: MPL-2.0
/** Responsive authoring lowered through the existing Design layout evaluator. */
import type { LayoutAPI } from '@lolly-tools/core/host-v1';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import type { TextMeasureV1 } from '@lolly-tools/core/text-measure-v1';
import type { DesignFindingIdV1 } from '@lolly-tools/core/design-v1';
import { expandDesignAuthoringDocument } from './design-authoring.ts';
import { parseDimension, toCssPx, toPoints } from './units.ts';
import { textStylesFromBrief } from './design-text-style.ts';
import { hasDesignFlow, stageDesignFlow } from './design-flow.ts';

type Row = Record<string, unknown>;
type Lowered = ReturnType<typeof expandDesignAuthoringDocument>;
export interface DesignStageFinding { size: string; id: string; code: DesignFindingIdV1 | `layout.${string}`; message: string }
export interface DesignStageOptions extends NonNullable<Parameters<typeof expandDesignAuthoringDocument>[1]> {
  layout?: LayoutAPI;
  measure?: (row: Row) => Promise<TextMeasureV1>;
  /** Items for the document's one `$flow`, in place of the items it carries (plan 377). */
  flowItems?: readonly unknown[];
  /** Keep solved layout fields and skip export checks, for live editor staging. */
  solved?: boolean;
}
export interface DesignStageResult extends Lowered {
  findings: DesignStageFinding[];
  orientation?: 'portrait' | 'square' | 'landscape';
}
/** One staged page, with the factor its bare numbers took (1 for a document with no `$responsive`). */
export type DesignStagedPage = DesignStageResult & { scale: number };

const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const on = (value: unknown): boolean => value === true || value === 'true' || value === 1 || value === '1';
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
/** A number as a person reads it in a refusal: two decimal places at most. */
const round = (value: number): string => String(Math.round(value * 100) / 100);
const lengths = new Set([
  'x', 'y', 'w', 'h', 'fontSize', 'pad', 'radius', 'strokeW', 'strokeTop', 'strokeRight', 'strokeBottom', 'strokeLeft', 'rx', 'ry', 'shadowX', 'shadowY',
  'layoutGapX', 'layoutGapY', 'layoutPadTop', 'layoutPadRight', 'layoutPadBottom', 'layoutPadLeft',
  'layoutMarginTop', 'layoutMarginRight', 'layoutMarginBottom', 'layoutMarginLeft',
  'layoutMinW', 'layoutMinH', 'layoutMaxW', 'layoutMaxH', 'layoutX', 'layoutY',
]);
const alternateKeys = new Set([
  ...[...lengths].filter(key => key.startsWith('layout')),
  'layout', 'layoutDirection', 'layoutWrap', 'layoutAlign', 'layoutAlignContent', 'layoutJustify',
  'layoutJustifyItems', 'layoutW', 'layoutH', 'layoutOrder', 'layoutAbsolute', 'layoutSelf',
  'layoutJustifySelf', 'layoutRow', 'layoutColumn', 'layoutRowSpan', 'layoutColumnSpan', 'layoutArea',
  'layoutAngle', 'hidden', '$style', 'align', 'valign', 'chartId',
]);
const unitLength = /^(-?)(\d+(?:\.\d*)?|\.\d+)\s*(px|pt|pc|mm|cm|in)$/;

function rawResponsive(doc: unknown): { present: boolean; value: unknown } {
  if (!record(doc)) return { present: false, value: undefined };
  const holder = record(doc.values) ? doc.values : doc;
  if (Object.hasOwn(holder, '$responsive')) return { present: true, value: holder.$responsive };
  if (Object.hasOwn(doc, '$responsive')) return { present: true, value: doc.$responsive };
  const draft = record(holder.__designTool) ? holder.__designTool : record(doc.__designTool) ? doc.__designTool : undefined;
  if (draft && Object.hasOwn(draft, 'responsive') && draft.responsive !== undefined) return { present: true, value: draft.responsive };
  return { present: false, value: undefined };
}

/** Presence includes malformed declarations, so they cannot fall through as fixed artwork. */
export function hasDesignResponsive(doc: unknown): boolean {
  return rawResponsive(doc).present;
}

function held(value: string): number {
  const match = unitLength.exec(value.trim());
  if (!match) throw new Error(`Invalid held length "${value}".`);
  if (Number(match[2]) === 0) return 0;
  const dimension = parseDimension(`${match[2]}${match[3]}`)!;
  return (match[1] ? -1 : 1) * toCssPx(dimension);
}

function closed(value: Row, keys: readonly string[], path: string): void {
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw new Error(`${path}/${key}: unknown setting.`);
}

function responsive(value: unknown): { reference: [number, number]; minType: string; serves: { aspect: [number, number]; shortSide: number } } {
  if (!record(value)) throw new Error('/$responsive: expected a record.');
  closed(value, ['reference', 'minType', 'serves'], '/$responsive');
  const pair = (value: unknown): value is [number, number] => Array.isArray(value) && value.length === 2 && value.every(positive);
  if (!pair(value.reference)) throw new Error('/$responsive/reference: expected two positive lengths in px.');
  if (typeof value.minType !== 'string' || !unitLength.test(value.minType.trim()) || held(value.minType) <= 0)
    throw new Error('/$responsive/minType: expected a positive length with a unit.');
  if (!record(value.serves)) throw new Error('/$responsive/serves: expected aspect and shortSide.');
  closed(value.serves, ['aspect', 'shortSide'], '/$responsive/serves');
  if (!pair(value.serves.aspect) || value.serves.aspect[0] > value.serves.aspect[1])
    throw new Error('/$responsive/serves/aspect: expected an increasing pair of positive ratios.');
  if (!positive(value.serves.shortSide)) throw new Error('/$responsive/serves/shortSide: expected a positive length in px.');
  return { reference: value.reference, minType: value.minType, serves: { aspect: value.serves.aspect, shortSide: value.serves.shortSide } };
}

/** A document's `$responsive` record, read and checked; null when the document has none. */
export function readDesignResponsive(doc: unknown): { reference: [number, number]; minType: string; serves: { aspect: [number, number]; shortSide: number } } | null {
  const raw = rawResponsive(doc);
  if (!raw.present) return null;
  return responsive(raw.value);
}

/**
 * Staging is disposable. The caller exports only a result with no findings. A document
 * with a `$flow` grid is staged a page at a time (design-flow.ts), with or without
 * `$responsive`.
 */
export async function stageDesignDocument(doc: unknown, size?: ResolvedSizeEntryV1, opts: DesignStageOptions = {}): Promise<DesignStageResult> {
  if (hasDesignFlow(doc)) return stageDesignFlow(doc, size, opts, stagePage);
  if (opts.flowItems !== undefined) throw new Error('/boxes: flow items need a grid with $flow in the document.');
  const { scale: _scale, ...result } = await stagePage(doc, size, opts, !!opts.solved);
  return result;
}

/**
 * One page. With `solved`, the result keeps the solver's layout fields and skips the
 * checks, so page flow can read the room its grid has at this size.
 */
async function stagePage(doc: unknown, size: ResolvedSizeEntryV1 | undefined, opts: DesignStageOptions, solved = false): Promise<DesignStagedPage> {
  if (!hasDesignResponsive(doc)) return { ...expandDesignAuthoringDocument(doc, opts), findings: [], scale: 1 };
  const source = doc as Row;
  const holder = record(source.values) ? source.values : source;
  const config = responsive(rawResponsive(doc).value);
  const dpi = size?.dpi ?? (size && size.unit !== 'px' ? 300 : 96);
  if (!positive(dpi)) throw new Error('The staging DPI must be positive.');
  const dimension = (value: number, unit: string): number => {
    const dim = parseDimension(`${value}${unit}`);
    if (!dim) throw new Error('The staging size must contain positive lengths.');
    return toCssPx(dim);
  };
  const width = size ? dimension(size.width, size.unit) : config.reference[0];
  const height = size ? dimension(size.height, size.unit) : config.reference[1];
  if (!(width > 0 && height > 0 && width <= 1e7 && height <= 1e7)) throw new Error('The staging size exceeds the layout limits.');
  const aspect = width / height;
  const orientation = aspect < 0.9 ? 'portrait' : aspect > 1.1 ? 'landscape' : 'square';
  const k = Math.sqrt(width * height / (config.reference[0] * config.reference[1]));
  const label = size?.id ?? `${width}x${height}`;
  const findings: DesignStageFinding[] = [];
  const add = (id: unknown, code: DesignStageFinding['code'], message: string): void => { findings.push({ size: label, id: String(id ?? ''), code, message }); };
  const raw: unknown = typeof holder.boxes === 'string' ? JSON.parse(holder.boxes) : holder.boxes;
  if (!Array.isArray(raw) || !raw.every(record)) throw new Error('/boxes: expected rows.');
  const frames = raw.filter(row => row.$artboard === true || row.kind === 'frame');
  if (frames.length !== 1 || !['flex', 'grid'].includes(String(frames[0]!.layout)))
    throw new Error('/$responsive: expected one artboard with flex or grid layout.');
  const frame = frames[0]!;
  if (Number(frame.w) !== config.reference[0] || Number(frame.h) !== config.reference[1])
    throw new Error('/$responsive/reference: must match the authored artboard size.');
  if (aspect < config.serves.aspect[0] || aspect > config.serves.aspect[1]) add(frame.id, 'responsive.serves.aspect', `A width to height ratio of ${round(aspect)} is outside the ${config.serves.aspect.join(' to ')} this template serves.`);
  if (Math.min(width, height) < config.serves.shortSide) add(frame.id, 'responsive.serves.shortSide', `A short side of ${round(Math.min(width, height))}px is below the ${config.serves.shortSide}px this template serves.`);

  // Convert held values before style resolution; undo the later area multiplication.
  const convert = (row: Row): Row => {
    const heldMap = record(row.responsiveHeld) ? row.responsiveHeld : undefined;
    const out: Row = {};
    for (const [key, value] of Object.entries(row)) {
      if (key === 'responsiveHeld') continue;
      const rawHeld = typeof heldMap?.[key] === 'string' && unitLength.test((heldMap[key] as string).trim()) ? heldMap[key] as string : null;
      if (lengths.has(key) && rawHeld !== null) out[key] = held(rawHeld) / k;
      else if (lengths.has(key) && typeof value === 'string' && unitLength.test(value.trim())) out[key] = held(value) / k;
      else out[key] = value;
    }
    return out;
  };
  const heldBoxes = new Map<string, Set<string>>();
  const authored = new Map<string, Row>();
  const rows = raw.map((base, index) => {
    const row = { ...base };
    if (base === frame) { row.x ??= 0; row.y ??= 0; }
    if (row.$when !== undefined) {
      if (!record(row.$when)) throw new Error(`/boxes/${index}/$when: expected orientation alternates.`);
      closed(row.$when, ['portrait', 'square', 'landscape'], `/boxes/${index}/$when`);
      for (const [name, alternate] of Object.entries(row.$when)) {
        if (!record(alternate)) throw new Error(`/boxes/${index}/$when/${name}: expected a record.`);
        closed(alternate, [...alternateKeys], `/boxes/${index}/$when/${name}`);
        if (alternate.$style !== undefined && (typeof alternate.$style !== 'string' || !alternate.$style))
          throw new Error(`/boxes/${index}/$when/${name}/$style: expected a style id.`);
      }
      Object.assign(row, row.$when[orientation]);
      delete row.$when;
    }
    const heldMap = record(row.responsiveHeld) ? row.responsiveHeld : undefined;
    heldBoxes.set(String(row.id), new Set(['w', 'h'].filter(key =>
      (typeof heldMap?.[key] === 'string' && unitLength.test((heldMap[key] as string).trim()))
      || (typeof row[key] === 'string' && unitLength.test(String(row[key]).trim())),
    )));
    authored.set(String(row.id), { ...row });
    if (record(row.$style)) row.$style = convert(row.$style);
    return convert(row);
  });
  const prepared: Row = { ...source, ...holder, boxes: rows };
  delete prepared.values;
  delete prepared.$responsive;
  const styles = holder.$styles ?? source.$styles;
  if (record(styles)) prepared.$styles = Object.fromEntries(Object.entries(styles).map(([id, style]) => [id, record(style) ? convert(style) : style]));
  const defaults = textStylesFromBrief(record(opts.brief) ? opts.brief : null, {
    width: config.reference[0] * k, height: config.reference[1] * k,
    theme: opts.theme ?? (typeof prepared.$theme === 'string' ? prepared.$theme : undefined),
  });
  for (const style of Object.values(defaults)) if (style.fontSize !== undefined) style.fontSize /= k;
  const lowered = expandDesignAuthoringDocument(prepared, { ...opts, styles: { ...defaults, ...opts.styles } });
  const result = (): DesignStagedPage => ({ ...lowered, findings, orientation, scale: k });
  if (findings.length) return result();
  const original = new Map(lowered.rows.map(row => [String(row.id), row]));
  const referenceFrame = original.get(String(frame.id))!;
  const originX = Number(referenceFrame.x ?? 0), originY = Number(referenceFrame.y ?? 0);
  const scaled = lowered.rows.map(row => {
    const next = { ...row };
    for (const key of lengths) if (next[key] !== undefined && next[key] !== '') {
      const n = Number(next[key]);
      if (!Number.isFinite(n)) throw new Error(`Layer ${row.id}: ${key} must be a number or a held length.`);
      next[key] = n * k;
    }
    next.x = (Number(row.x ?? 0) - originX) * k;
    next.y = (Number(row.y ?? 0) - originY) * k;
    if (row.id === frame.id) Object.assign(next, { x: 0, y: 0, w: width, h: height, layoutW: 'fixed', layoutH: 'fixed' });
    else {
      const owner = original.get(String(row.layoutOwner || row.frame || ''));
      if (on(row.layoutAbsolute) || !owner || !['flex', 'grid', 'lockup'].includes(String(owner.layout))) {
        // The nearest artboard anchor is chosen by the member's centre.
        for (const [axis, extent, asked, origin] of [['x', 'w', width, originX], ['y', 'h', height, originY]] as const) {
          const ref = config.reference[axis === 'x' ? 0 : 1];
          const base = authored.get(String(row.id));
          const heldMap = record(base?.responsiveHeld) ? base!.responsiveHeld : undefined;
          const value = typeof heldMap?.[extent] === 'string' ? heldMap[extent] : base?.[extent];
          const referenceExtent = typeof value === 'string' && unitLength.test(value.trim()) ? held(value) : Number(row[extent] ?? 0);
          const center = Number(row[axis] ?? 0) - origin + referenceExtent / 2;
          const anchor = Math.max(0, Math.min(2, Math.round(center / ref * 2))) / 2;
          next[axis] = anchor * asked + (center - anchor * ref) * k - Number(next[extent] ?? 0) / 2;
        }
        if (on(row.layoutAbsolute)) { delete next.layoutX; delete next.layoutY; }
      }
    }
    return next;
  });
  const tracks = Array.isArray(lowered.values.layoutTracks) ? lowered.values.layoutTracks as Row[] : [];
  const stagedTracks = tracks.map(track => ({ ...track, ...(typeof track.track === 'number' ? { track: `${track.track * k}px` } :
    typeof track.track === 'string' && unitLength.test(track.track.trim()) ? { track: `${held(track.track)}px` } : {}) }));
  if (!opts.layout) throw new Error('Responsive staging needs the Design layout evaluator.');
  const evaluated = await opts.layout.evaluate({ boxes: scaled, tracks: stagedTracks });
  for (const finding of evaluated.findings) add(finding.id || frame.id, finding.code.startsWith('layout.') ? finding.code as `layout.${string}` : 'layout.evaluation', finding.message);
  if (findings.length) return result();
  if (solved) {
    lowered.rows = evaluated.boxes;
    lowered.values = { ...lowered.values, boxes: lowered.rows, layoutTracks: stagedTracks };
    return result();
  }
  // Layout pixels are 1/96 inch, independently of the export resolution.
  const points = (px: number): number => toPoints({ value: px, unit: 'px' });
  const floor = points(held(config.minType));
  for (const row of evaluated.boxes) {
    if (on(row.hidden) || row.id === frame.id) continue;
    const w = Number(row.w ?? 0), h = Number(row.h ?? 0);
    const expected = scaled.find(candidate => candidate.id === row.id)!;
    for (const [axis, extent] of [['W', w], ['H', h]] as const) {
      if (extent + 0.02 < Number(expected[`layoutMin${axis}`] ?? 0)) add(row.id, 'responsive.minimum', `${axis} is below layoutMin${axis}.`);
      const key = axis.toLowerCase();
      if (heldBoxes.get(String(row.id))?.has(key) && Math.abs(extent - Number(expected[key])) > 0.02)
        add(row.id, 'responsive.held', `The held ${key} has no room.`);
    }
    if (!on(row.bleed)) {
      const angle = Number(row.rot ?? 0) * Math.PI / 180;
      const halfW = (Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle))) / 2;
      const halfH = (Math.abs(w * Math.sin(angle)) + Math.abs(h * Math.cos(angle))) / 2;
      const cx = Number(row.x ?? 0) + w / 2, cy = Number(row.y ?? 0) + h / 2;
      if (cx - halfW < -0.02 || cy - halfH < -0.02 || cx + halfW > width + 0.02 || cy + halfH > height + 0.02) {
        add(row.id, heldBoxes.get(String(row.id))?.size ? 'responsive.held' : 'responsive.bounds', 'Content extends outside the artboard.');
        if (Number(expected.layoutMinW ?? 0) > 0 || Number(expected.layoutMinH ?? 0) > 0)
          add(row.id, 'responsive.minimum', 'The member minimum has no room inside the artboard.');
      }
    }
    if (row.kind === 'text' && String(row.text ?? '')) {
      const typePoints = points(Number(row.fontSize));
      if (typePoints + 0.001 < floor) add(row.id, 'responsive.minType', `Type at ${round(typePoints)}pt is below the template's smallest size, ${config.minType}.`);
      if (!opts.measure) throw new Error('Responsive staging needs text measurement.');
      if (!(w > 0 && h > 0)) { add(row.id, 'responsive.text', 'Text has no room.'); continue; }
      try {
        const measured = await opts.measure(row);
        if (points(measured.size) + 0.001 < floor && typePoints + 0.001 >= floor)
          add(row.id, 'responsive.minType', `Type shrunk to fit is ${round(points(measured.size))}pt, below the template's smallest size, ${config.minType}.`);
        if (measured.uncovered?.length) add(row.id, 'responsive.text', 'The font cannot draw every character.');
        if (measured.overflow?.clipped || measured.height > h + 1 || measured.lines.some(line => line.width > w - 2 * measured.pad + 1))
          add(row.id, 'responsive.text', 'Text exceeds its available lines or width.');
      } catch (error) { add(row.id, 'responsive.text', (error as Error).message); }
    }
  }
  // Materialise solved geometry so later mounts do not solve with rounded input defaults.
  lowered.rows = evaluated.boxes.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith('layout') && key !== 'bleed' && key !== 'responsiveHeld')));
  lowered.values = { ...lowered.values, boxes: lowered.rows, layoutTracks: [] };
  return result();
}
