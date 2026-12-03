// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - a Design row's named fields at the edges of a run (plan 377).
 *
 * The grid keeps a field's value under its column key (`field:<id>:<hash>`, see
 * model.ts `fieldColumnKey`) beside the row's session, and a cell left alone states
 * nothing, so the session's own value stands. At the edges this module turns those
 * cells into what the engine reads: the values a row states, the values it renders
 * with (written into its layers by lib/design-session-fields.ts), the problems a run
 * is refused for, and the one template a document-shaped CSV fills.
 */
import { designHasTimeline, hasDesignResponsive, resizeDesignArtboards } from '@lolly/engine';
import { flattenValue, type InputValue } from '../../../../engine/src/inputs.ts';
import { checkDesignSessionFields, fillDesignSession } from '../lib/design-session-fields.ts';
import { PAGE_KEY, rowFieldColumns } from './model.ts';

interface FieldRow { toolId: string; values?: Record<string, unknown> }

/** The field values a Design row states, keyed by field id. */
export function statedFieldValues(row: FieldRow): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (row.toolId !== 'design') return out;
  for (const column of rowFieldColumns(row.values)) {
    const value = row.values?.[column.key];
    if (value !== undefined) out[column.fieldId] = flattenValue(value as InputValue);
  }
  return out;
}

/**
 * The values a row renders with. A Design row with named fields has the values it
 * states written into its layers, and its field cells left out. Any other row's values
 * are returned as they are.
 */
export function rowRenderValues<V>(row: { toolId: string; values?: Record<string, V> }): Record<string, V> {
  const values = row.values ?? {};
  const columns = row.toolId === 'design' ? rowFieldColumns(values) : [];
  if (!columns.length) return values;
  const filled = fillDesignSession(values, statedFieldValues(row as FieldRow)) as Record<string, V>;
  for (const column of columns) delete filled[column.key];
  return filled;
}

/** The page a row states (the reserved `s` parameter), or undefined. */
export function rowPage(row: { values?: Record<string, unknown> }): string | undefined {
  const page = row.values?.[PAGE_KEY];
  return typeof page === 'string' && page.trim() ? page.trim() : typeof page === 'number' ? String(page) : undefined;
}

/**
 * The values a row's page draws with when the row states its own Width or Height
 * (plan 377). A fixed Lolly Design document reframes that artboard to the size, its
 * layers keeping their places, as the terminal's `--s` with `--width` does and the
 * tool view does for a link (engine `resizeDesignArtboards`); the unit becomes the
 * document's unit. Null where nothing is reframed: another tool, no page or no size, a
 * responsive document, layers not stored as rows, no artboards, or a document with a
 * timeline, where a size is the output's size and the picture is scaled to fit. A page
 * the document does not have throws, as the terminal refuses such a page.
 */
export function reframedPage<V>(
  row: { toolId: string; values?: Record<string, V> },
  request: { page?: string; width?: number; height?: number; unit?: string },
): Record<string, V> | null {
  const values = row.values ?? {};
  const boxes = values.boxes as unknown;
  if (row.toolId !== 'design' || !request.page || !((request.width ?? 0) > 0 || (request.height ?? 0) > 0)) return null;
  if (!Array.isArray(boxes) || hasDesignResponsive(values) || designHasTimeline(boxes)) return null;
  if (!boxes.some(box => box && typeof box === 'object' && (box as { kind?: unknown }).kind === 'frame')) return null;
  const unit = request.unit && request.unit !== 'pc' ? request.unit : undefined;
  const resized = resizeDesignArtboards(boxes, { width: request.width ?? null, height: request.height ?? null, unit: unit ?? 'px', slide: request.page });
  return { ...values, boxes: resized as V, ...(unit ? { documentUnit: unit as V } : {}) };
}

/** "Headline: needs a value." from the SDK's "Headline: add a value.", and no note about a kept value. */
function wording(message: string): string {
  return message.replace(/: add a value\.$/, ': needs a value.').replace(/ The full value has been kept\.$/, '');
}

/**
 * Each value a Design row's rules refuse, from the SDK's own check (required, length,
 * choice, number range, colour, approved values), worded `Row 4, Headline: needs a
 * value.` with the row number the grid shows.
 */
export function fieldProblems(row: FieldRow, rowNumber: number): Array<{ fieldId: string; message: string }> {
  if (row.toolId !== 'design' || !row.values || !rowFieldColumns(row.values).length) return [];
  return checkDesignSessionFields(row.values, statedFieldValues(row)).map(finding => ({
    fieldId: finding.inputId ?? '',
    message: `Row ${rowNumber}, ${wording(finding.message)}`,
  }));
}

/** Rows made from one template share the rules draft's id and the same field columns. */
export function templateKeyOf(values: Readonly<Record<string, unknown>> | undefined): string | undefined {
  const columns = rowFieldColumns(values);
  const id = (values?.__designTool as { id?: unknown } | undefined)?.id;
  if (!columns.length || typeof id !== 'string') return undefined;
  return [id, ...columns.map(column => column.key)].join('|');
}

/**
 * The template a document-shaped CSV fills and is written from: the first row, when
 * every row with a tool is a Design row made from one template with named fields.
 */
export function documentTemplate<R extends FieldRow>(rows: readonly R[]): R | undefined {
  const used = rows.filter(row => row.toolId);
  if (!used.length || used.some(row => row.toolId !== 'design')) return undefined;
  const key = templateKeyOf(used[0]!.values);
  return key && used.every(row => templateKeyOf(row.values) === key) ? used[0] : undefined;
}

/**
 * One row of each Design template with named fields in the grid, in grid order: the
 * templates a CSV of several tools can fill a `design` row from.
 */
export function fieldTemplates<R extends FieldRow>(rows: readonly R[]): R[] {
  const seen = new Set<string>();
  return rows.filter(row => {
    const key = row.toolId === 'design' ? templateKeyOf(row.values) : undefined;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
