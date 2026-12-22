// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - pure model logic (NO DOM, NO runtime, NO host).
 *
 * This module derives the batch grid's columns from the set of selected tools
 * and decides, per column, whether it can be "bulk written" (one value applied
 * to every row at once) or must be edited cell-by-cell.
 *
 * A Design row whose session carries rules (`__designTool`) offers its named
 * fields as its columns instead of Design's own inputs (plan 377): see
 * {@link rowInputs}. The fields are read through lib/design-session-fields.ts.
 *
 * It is deliberately free of side effects so it can be unit-tested in isolation
 * (see model.test.js) and so the whole /pro feature can be reasoned about - and
 * removed - without touching the rest of the platform.
 *
 * Vocabulary:
 *   row - one entry in the batch: a chosen template + the values for it.
 *   column - an input id that appears in one or more selected tools.
 *   member - a tool's declaration of that input (carries the constraints).
 *   bulk - every member is compatible, so the column header is actionable.
 */
import type { InputSpec, InputManifest } from '../../../../engine/src/inputs.ts';
import { constraintSignature } from '../lib/input-constraints.ts';
// The signature lives in lib/ so lib/design-session-fields.ts can group shared fields
// with it too; Batch callers keep importing it from here.
export { constraintSignature, optionValue } from '../lib/input-constraints.ts';
import { designSessionFields } from '../lib/design-session-fields.ts';
import { designFramePages } from '../../../../engine/src/size-sets.ts';

/** The union of concrete input types plus the mixed-column sentinel. */
type ColumnType = InputSpec['type'] | 'mixed';

/** One batch row: the chosen tool and the manifest whose inputs it edits. */
interface BatchRow {
  toolId: string;
  manifest: InputManifest | null;
  /** The row's values: a Design row's session, read for its named fields and pages. */
  values?: Record<string, unknown>;
}

/** A derived grid column across the selected tools. */
interface Column {
  key: string;
  label: string;
  order: number;
  type: ColumnType;
  /** Distinct tools that declare this id, keyed by toolId. */
  members: Map<string, InputSpec>;
  /** Header actionable? (one value can be applied to every row) */
  bulk: boolean;
  /** Can any cell be edited inline? */
  inline: boolean;
  /** Why not bulk (for the header tooltip). */
  reason: string;
  /** Representative decl for the bulk control, or null. */
  spec: InputSpec | null;
}

/** Options this cell honours when deciding editability. */
interface CellOpts {
  assetPicker?: boolean;
}

/** In-progress column while walking rows; finalized by finalizeColumn. */
interface DraftColumn {
  key: string;
  label: string;
  members: Map<string, InputSpec>;
  order: number;
}

/** Row value keys carrying social editorial copy, schedule windows, and Lolly Work sync metadata. */
export const SOCIAL_SCHEDULE_KEYS = [
  'publishAt',
  'scheduleDate',
  'date',
  'timezone',
  'embargoUntil',
  'expiresAt',
  'channel',
  'locale',
  'postCopy',
  'caption',
  'altText',
  'ctaLabel',
  'utmUrl',
  'hashtags',
  'firstComment',
  'aiGenerated',
  'contentWarning',
  'destinationId',
  'status',
  'assignee',
  'publishedUrl',
  'workCampaignId',
  'workCellKey',
  'deliveryState',
] as const;

export type SocialScheduleKey = (typeof SOCIAL_SCHEDULE_KEYS)[number];

export const SOCIAL_SCHEDULE_KEY_SET: ReadonlySet<string> = new Set<string>(SOCIAL_SCHEDULE_KEYS);

// Input types we can edit inline in a grid cell. `blocks` (repeating groups)
// and anything unknown are surfaced as read-only cells: they render with their
// tool defaults and are edited in the single-tool view. Keeping the supported
// set explicit means a new engine input type fails closed (read-only) rather
// than silently producing a broken control.
export const INLINE_TYPES = new Set<string>([
  'text', 'longtext', 'url', 'number', 'boolean',
  'color', 'select', 'date', 'time', 'datetime-local', 'asset', 'vector',
]);

// Types eligible for bulk column-write. `asset` is bulk-writable only when the
// host exposes an asset picker (decided at render time, not here).
const BULK_TYPES = new Set<string>([
  'text', 'longtext', 'url', 'number', 'boolean',
  'color', 'select', 'date', 'time', 'datetime-local', 'asset',
]);

// Input ids that collide with reserved URL params / fixed grid chrome. These are
// driven by the grid's own columns - Width/Height/Unit/DPI and Save-as - and by
// the export-dimension feed in render-export.js, so a tool input of the same name
// must NOT get its own column (it would duplicate, e.g., the Width/Height shown
// twice). Mirrors RESERVED in engine/src/url-mode.js.
const RESERVED_KEYS = new Set<string>([
  'format', 'export', 'copy', 'slot', 'output', 'filename', '_v',
  'width', 'height', 'w', 'h', 'unit', 'dpi', 'full', 'iframe', 'options',
  // presentation-mode addresses (plan 112) - shell-owned, never a batch column.
  // NB: the signage flag `loop` is intentionally absent - it is a real input id in
  // several tools (slides/deck-builder/3d/…) and must keep its own grid column.
  'present', 's',
  // the emoji set and its brand treatment - shell-owned state, edited in the Emoji
  // section, never a batch column.
  'emoji', 'emojifx', 'emojistyle',
]);

/**
 * Derive grid columns from rows.
 * @param {Array<{toolId:string, manifest:object|null}>} rows
 * @returns {Array<Column>} in first-seen order
 *
 * Column = {
 *   key, label, type|'mixed',
 *   members: Map<toolId, inputDecl>,   // distinct tools that declare this id
 *   bulk: boolean,                     // header actionable?
 *   inline: boolean,                   // can any cell be edited inline?
 *   reason: string,                    // why not bulk (for the header tooltip)
 *   spec: inputDecl|null,              // representative decl for the bulk control
 * }
 */
/**
 * The inputs of a tool that belong to a mode Batch cannot use. A tool may say, with
 * `render.when`, that one value of one input turns export off (QR Code's Scan mode reads
 * a code and has nothing to export). Batch only makes exports, so that switch and every
 * input shown only in that mode are left out of the table, and each row stays in the
 * mode that exports.
 */
export function inputsOutsideBatch(manifest: InputManifest | null): Set<string> {
  const when = (manifest as { render?: { when?: { input?: unknown; value?: unknown; set?: { export?: unknown } } } } | null)?.render?.when;
  const out = new Set<string>();
  if (!when || typeof when.input !== 'string' || when.set?.export !== false) return out;
  const values = (Array.isArray(when.value) ? when.value : [when.value]).map(String);
  out.add(when.input);
  for (const input of manifest?.inputs ?? []) {
    const cond = (input?.showIf as Record<string, unknown> | undefined)?.[when.input];
    if (cond === undefined) continue;
    const wanted = (Array.isArray(cond) ? cond : [cond]).map(String);
    if (wanted.length && wanted.every((v) => values.includes(v))) out.add(input.id);
  }
  return out;
}

export function deriveColumns(rows: BatchRow[]): Column[] {
  const byKey = new Map<string, DraftColumn>();
  const outside = new Map<InputManifest, Set<string>>();

  for (const row of rows) {
    if (!row || !row.manifest) continue;
    for (const input of rowInputs(row)) {
      if (!input || typeof input.id !== 'string') continue;
      // Reserved names (width/height/unit/dpi/filename/…) are owned by the grid
      // chrome and the export-dimension feed - never their own column. The page
      // column is the one reserved name a row offers itself (`s`).
      if (RESERVED_KEYS.has(input.id) && input !== PAGE_INPUT) continue;
      // An input of a mode with nothing to export has no place in a table of exports.
      let skip = outside.get(row.manifest);
      if (!skip) {
        skip = inputsOutsideBatch(row.manifest);
        outside.set(row.manifest, skip);
      }
      if (skip.has(input.id)) continue;
      let col = byKey.get(input.id);
      if (!col) {
        col = { key: input.id, label: input.label ?? input.id, members: new Map(), order: byKey.size };
        byKey.set(input.id, col);
      }
      // First non-empty label wins for display; keyed by tool so repeated
      // selections of the same template collapse to one member.
      col.members.set(row.toolId, input);
    }
  }

  return [...byKey.values()].map(finalizeColumn).sort((a, b) => a.order - b.order);
}

function finalizeColumn(col: DraftColumn): Column {
  const members = [...col.members.values()];
  const types = new Set(members.map(m => m.type));
  const uniformType: ColumnType = types.size === 1 ? members[0]!.type : 'mixed';

  const inline = uniformType !== 'mixed' && INLINE_TYPES.has(uniformType);
  const signatures = new Set(members.map(constraintSignature));
  const bulk = uniformType !== 'mixed'
    && BULK_TYPES.has(uniformType)
    && signatures.size === 1;

  let reason = '';
  if (uniformType === 'mixed') {
    reason = 'Tools share this field name but use different input types - edit each cell.';
  } else if (!inline) {
    reason = 'This input type is edited in the single-tool view; cells use defaults.';
  } else if (!BULK_TYPES.has(uniformType)) {
    reason = 'This input type cannot be bulk-filled - edit each cell.';
  } else if (signatures.size > 1) {
    reason = 'Tools constrain this field differently (e.g. min/max) - edit each cell.';
  }

  return {
    key: col.key,
    label: col.label,
    order: col.order,
    type: uniformType,
    members: col.members,
    inline,
    bulk,
    reason,
    spec: bulk ? members[0]! : null,
  };
}

/**
 * The input declaration for a given (row, column) pair, or null if this row's
 * tool does not have that input (→ the cell is greyed out / disabled). It is the
 * row's own declaration, so two Design rows from different templates each answer
 * for their own fields.
 */
export function cellInput(column: Column, row: BatchRow): InputSpec | null {
  if (!row || !row.manifest || !column.members.has(row.toolId)) return null;
  return rowInputs(row).find(input => input.id === column.key) ?? null;
}

export function rowFieldRequired(toolId: string, input: Pick<InputSpec, 'id' | 'required'>): boolean {
  return input.required === true || (toolId === 'qr-code' && input.id === 'url');
}

export function missingRowField(row: { toolId: string; values: Record<string, unknown> }, input: Pick<InputSpec, 'id' | 'required' | 'default'>): boolean {
  if (!rowFieldRequired(row.toolId, input)) return false;
  const value = Object.hasOwn(row.values, input.id) ? row.values[input.id] : input.default;
  return value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length);
}

/** Whether a specific cell can be edited inline (vs. read-only default). */
export function isCellEditable(column: Column, row: BatchRow, { assetPicker = false }: CellOpts = {}): boolean {
  const input = cellInput(column, row);
  if (!input) return false;
  if (!INLINE_TYPES.has(input.type)) return false;
  if (input.type === 'asset' && !assetPicker) return false;
  return true;
}

/**
 * Rows that a bulk write to `column` should touch: those whose tool declares
 * the column AND whose cell is inline-editable. Returns row references.
 */
export function bulkTargets<R extends BatchRow>(column: Column, rows: R[], opts: CellOpts = {}): R[] {
  return rows.filter(r => isCellEditable(column, r, opts));
}

// ── Named fields and pages (plan 377) ──────────────────────────────────────────

/** The column a row's page address (the reserved `s` parameter) is edited in. */
export const PAGE_KEY = 's';
/** The page column's input: an artboard id, or a page number counted from 1. */
export const PAGE_INPUT: InputSpec = { id: PAGE_KEY, type: 'text', label: 'Page' };

/** The prefix of a named-field column key, `field:<field id>:<constraint hash>`. */
const FIELD_PREFIX = 'field:';

/** One named field of a Design row, as a batch column. */
export interface FieldColumn {
  /** The grid key the row keeps this field's value under. */
  key: string;
  /** The field id: the rules draft's id, and the header of a terminal CSV column. */
  fieldId: string;
  /** The field's input with `id` set to {@link key} and `default` to the session's value. */
  input: InputSpec;
}

/** FNV-1a, base 36: a short stable name for a constraint signature. */
function shortHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

/**
 * The column key of a named field. Two rows share a column when their fields have
 * the same id and the same constraints (type included), so rows made from one
 * template line up, and a same-named field with other limits gets its own column.
 * The prefix keeps a field apart from every Design input of the same name.
 */
export function fieldColumnKey(fieldId: string, input: InputSpec): string {
  return `${FIELD_PREFIX}${fieldId}:${shortHash(constraintSignature(input))}`;
}

/** The field id a named-field column key holds, or null for any other key. */
export function fieldIdOfKey(key: string): string | null {
  if (!key.startsWith(FIELD_PREFIX)) return null;
  const end = key.lastIndexOf(':');
  return end > FIELD_PREFIX.length ? key.slice(FIELD_PREFIX.length, end) : null;
}

// Memoised by the draft object: the fields change only when the rules or the layers do.
const fieldMemo = new WeakMap<object, { boxes: unknown; doc: unknown; columns: FieldColumn[] }>();

/** The named fields of a Design row's session as columns, in draft order; none without rules. */
export function rowFieldColumns(values: Readonly<Record<string, unknown>> | null | undefined): FieldColumn[] {
  const draft = values?.__designTool;
  if (!values || !draft || typeof draft !== 'object') return [];
  const hit = fieldMemo.get(draft);
  if (hit && hit.boxes === values.boxes && hit.doc === values.textDocument) return hit.columns;
  const columns = designSessionFields(values).map(field => {
    const src = field.input;
    const options = Array.isArray(src.options)
      ? src.options.map(opt => (typeof opt === 'string' ? { value: opt } : { value: opt.value, ...(opt.label !== undefined ? { label: opt.label } : {}) }))
      : undefined;
    const spec: InputSpec = {
      id: src.id,
      type: src.type,
      label: src.label || field.id,
      ...(src.help !== undefined ? { help: src.help } : {}),
      ...(src.required !== undefined ? { required: src.required } : {}),
      ...(src.maxLength !== undefined ? { maxLength: src.maxLength } : {}),
      ...(src.minLength !== undefined ? { minLength: src.minLength } : {}),
      ...(src.pattern !== undefined ? { pattern: src.pattern } : {}),
      ...(src.rows !== undefined ? { rows: src.rows } : {}),
      ...(src.min !== undefined ? { min: src.min } : {}),
      ...(src.max !== undefined ? { max: src.max } : {}),
      ...(src.step !== undefined ? { step: src.step } : {}),
      ...(src.palette !== undefined ? { palette: src.palette } : {}),
      ...(src.swatchesOnly !== undefined ? { swatchesOnly: src.swatchesOnly } : {}),
      ...(src.assetType !== undefined ? { assetType: src.assetType } : {}),
      ...(src.allowUpload !== undefined ? { allowUpload: src.allowUpload } : {}),
      ...(options ? { options } : {}),
    };
    const key = fieldColumnKey(field.id, spec);
    return { key, fieldId: field.id, input: { ...spec, id: key, default: field.value as InputSpec['default'] } };
  });
  fieldMemo.set(draft, { boxes: values.boxes, doc: values.textDocument, columns });
  return columns;
}

const pageMemo = new WeakMap<object, boolean>();

/**
 * Whether a row's tool has pages to choose from: a Design session with two or more
 * artboards, or a tool that lays out pages (`render.pages`, `render.paged`).
 */
export function rowHasPages(row: BatchRow): boolean {
  if (!row?.manifest) return false;
  if (row.toolId === 'design') {
    const boxes = row.values?.boxes;
    if (boxes && typeof boxes === 'object') {
      const hit = pageMemo.get(boxes);
      if (hit !== undefined) return hit;
      const paged = designFramePages(row.values!).length > 1;
      pageMemo.set(boxes, paged);
      return paged;
    }
    return !!row.values && designFramePages(row.values).length > 1;
  }
  const render = (row.manifest as { render?: { pages?: unknown; paged?: unknown } }).render;
  return !!render?.pages || render?.paged === true;
}

/**
 * The inputs a row offers as columns. A Design row with rules offers its named
 * fields and nothing of Design's own (boxes, pages, guides, custom CSS and the
 * like); any other row offers its tool's inputs. A row whose tool has pages also
 * offers the page column.
 */
export function rowInputs(row: BatchRow): InputSpec[] {
  if (!row?.manifest) return [];
  const fields = row.toolId === 'design' ? rowFieldColumns(row.values) : [];
  const inputs = fields.length ? fields.map(field => field.input) : (row.manifest.inputs ?? []);
  return rowHasPages(row) ? [...inputs, PAGE_INPUT] : inputs;
}
