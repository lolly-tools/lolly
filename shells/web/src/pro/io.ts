// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - import/export bridge between the batch state and portable
 * formats, so jobs can be authored in external tools (Sheets, Excel, a script)
 * and loaded here, or exported for someone else to manage.
 *
 * CSV/TSV schema (one render per row):
 *   tool , format , <inputId> , <inputId> , …
 *   ----   ------   ---------------------------
 *   poster, png    , Hello     , #ff0000   , …
 *
 * • `tool` - the tool id (permanent contract; stable across renames).
 * • `format` - optional per-row export format; blank falls back to the global one.
 * • `_themes` - optional theme choices for the row, the same JSON the `_themes`
 *   link parameter takes (`{"":"dark","colourway":"persimmon"}`). A row keeps them
 *   among its values as `__tokenSelection`, the key a saved session stores them
 *   under. Blank or `{}` means the design system's defaults. Written only when some
 *   row has choices, so a batch without any exports the same file it always did
 *   (plans/319 A6).
 * • the remaining columns are input ids (union across all selected tools). A blank
 *   cell means "leave this tool's default". Cells for inputs a tool doesn't have
 *   are simply ignored on import.
 *
 * Values are stored in their natural string form; assets as their asset id,
 * `blocks` as JSON. This keeps the file legible and hand-editable.
 *
 * The terminal's columns are read too (plan 377): `toolId` gives the tool as `tool`
 * does, `filename` gives the row's file name, `theme` gives a design system theme for
 * a tool without a `theme` input of its own, and `s` gives the page a row draws. A
 * `filename` column is written only when some row has a file name.
 *
 * The terminal's `--document` shape: when every row is one Lolly Design template
 * with named fields, the file has no tool column and one column per field id, one
 * row a line. Export writes that shape, and import fills the grid's template from such
 * a file. A blank text cell there is an empty value, as on the terminal, so a required
 * field is caught before drawing; a blank cell of any other kind keeps the
 * template's value.
 */
import {
  deriveColumns,
  fieldIdOfKey,
  rowFieldColumns,
  rowInputs,
  PAGE_KEY,
  SOCIAL_SCHEDULE_KEYS,
  SOCIAL_SCHEDULE_KEY_SET,
  type FieldColumn,
} from './model.ts';
import { documentTemplate } from './design-fields.ts';
import { toCSV, parseDelimited, detectDelimiter, openCell } from './csv.ts';
import { savedTokenSelection } from '../lib/theme-choices.ts';
import { tRaw } from '../i18n.ts';
import { UNITS, isTokenValue, resolveTokenSelection } from '@lolly/engine';
import { flattenValue } from '../../../../engine/src/inputs.ts';
import type { InputSpec, InputValue } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';

/** A batch row read from / written into by the CSV bridge. */
export interface IoRow {
  toolId: string;
  artifactDigest?: string;
  manifest: ToolManifest | null;
  values: Record<string, InputValue>;
  filename?: string;
  format?: string;
  outWidth?: number;
  outHeight?: number;
  unit?: string;
  dpi?: number;
}

const TOOL_COL = 'tool';
const FORMAT_COL = 'format';
const WIDTH_COL = 'width';
const HEIGHT_COL = 'height';
const UNIT_COL = 'unit';
const DPI_COL = 'dpi';
// Named like the link parameter it mirrors. The leading underscore keeps it clear of
// every input id, which starts with a letter.
const THEMES_COL = '_themes';
const FILENAME_COL = 'filename';
// The terminal's name for one theme of the design system (`--theme`).
const THEME_COL = 'theme';
// 'template' and the terminal's 'toolId' are accepted as tool aliases; reserved
// columns aren't tool inputs.
const RESERVED = new Set([TOOL_COL, FORMAT_COL, WIDTH_COL, HEIGHT_COL, UNIT_COL, DPI_COL, THEMES_COL, 'template', 'toolId', FILENAME_COL]);
const isToolHeader = (h: string): boolean => h === TOOL_COL || h === 'template' || h.toLowerCase() === 'toolid';
/** A header the reader takes as something other than an input. */
const isReservedHeader = (h: string): boolean => RESERVED.has(h) || isToolHeader(h) || h === THEME_COL || h === PAGE_KEY;

/** A theme name to the choices it makes, or null when the design system has no such theme. */
export type ThemeChoice = (name: string) => Record<string, string> | null;

/**
 * Read a `theme` cell as the terminal's `--theme` reads it (shells/cli/src/themes.ts
 * `themeRuns`): every group starts on its canonical option, then the named theme
 * decides each group that declares that theme. A name the design system does not declare by
 * id, name, `group/id` or `group/name` gives null.
 */
export function themeChoiceOf(doc: unknown): ThemeChoice {
  return (name) => {
    const { groups } = resolveTokenSelection(doc);
    if (!groups.some(g => g.options.some(o => [o.id, o.name, `${g.id}/${o.id}`, `${g.id}/${o.name}`].includes(name)))) return null;
    const start = Object.fromEntries(groups.map(g => [g.id, g.canonical ?? g.options[0]?.id ?? '']));
    return resolveTokenSelection(doc, { theme: name, selection: start }).choices;
  };
}

/** A `_themes` cell: the row's choices (`__tokenSelection` among its values) as JSON,
 *  or blank for none. */
function serializeThemes(values: Readonly<Record<string, unknown>>): string {
  const choices = savedTokenSelection(values.__tokenSelection);
  return choices ? JSON.stringify(choices) : '';
}

/**
 * Read a `_themes` cell. Blank, or `{}` (which the `_themes` link parameter also takes
 * as no choice), is "no choices"; anything else that is not a JSON object of group ids
 * to theme ids is reported and dropped, so the row still imports and renders in the
 * design system's defaults.
 */
function parseThemes(raw: string | undefined): { selection?: Record<string, string>; invalid: boolean } {
  const str = (raw ?? '').trim();
  if (!str) return { invalid: false };
  let parsed: unknown;
  try { parsed = JSON.parse(str); } catch { return { invalid: true }; }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && !Object.keys(parsed).length) return { invalid: false };
  const selection = savedTokenSelection(parsed);
  return selection ? { selection, invalid: false } : { invalid: true };
}

function serializeValue(input: InputSpec | undefined, value: InputValue | undefined): string {
  if (value == null) return '';
  // A token-linked cell exports the value it shows; CSV carries plain data, not links.
  if (isTokenValue(value)) value = flattenValue(value);
  switch (input?.type) {
    case 'file':    return ''; // File inputs belong to a saved batch on this device.
    case 'boolean': return value ? 'true' : 'false';
    case 'asset':   return (value as { id?: string })?.id ?? '';
    case 'blocks':  return Array.isArray(value) && value.length ? JSON.stringify(value) : '';
    case 'vector':  return ''; // expanded into one "<id>.<field>" column each - see batchToCsv
    default:        return String(value);
  }
}

// Returns undefined to mean "no value → keep the tool default".
function parseValue(input: InputSpec | undefined, raw: string | undefined): InputValue | undefined {
  const str = (raw ?? '').trim();
  if (str === '') return undefined;
  switch (input?.type) {
    case 'boolean': return /^(true|1|yes|y|on|x|✓)$/i.test(str);
    case 'number': { const n = Number(str); return Number.isNaN(n) ? undefined : n; }
    case 'asset':   return { id: str };
    case 'blocks':  try { return JSON.parse(str); } catch { return undefined; }
    case 'vector':  return undefined; // edited via "<id>.<field>" sub-columns - see csvToBatch
    default:        return raw; // preserve original (untrimmed) string for text
  }
}

/** One materialized CSV column: a plain input, or one field of a vector. */
interface CsvCol {
  header: string;
  key: string;
  fieldId: string | null;
  /** A Design row's named field: one cell holding the value the row draws with. */
  named?: boolean;
  /** Row-level social or schedule metadata preserved outside tool manifest inputs. */
  socialMeta?: boolean;
}

function hasSocialValue(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

function serializeSocialValue(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) return val.map((item) => String(item ?? '').trim()).filter(Boolean).join(', ');
  return String(val);
}

function readSocialCell(row: IoRow, key: string, raw: string | undefined): void {
  if (!SOCIAL_SCHEDULE_KEY_SET.has(key)) return;
  const cell = raw ?? '';
  if (cell.trim() === '') return;
  if (key === 'postCopy' || key === 'caption' || key === 'altText' || key === 'firstComment') {
    row.values[key] = cell;
    return;
  }
  row.values[key] = cell.trim();
}

/**
 * Serialize the current batch rows to CSV text.
 * @param {Array} rows
 * @param {{unit?:string, dpi?:number}} [defaults]  toolbar defaults - used to
 *        resolve each row's EFFECTIVE unit/DPI so the CSV reproduces the run.
 */
export function batchToCsv(rows: IoRow[], defaults: { unit?: string; dpi?: number } = {}): string {
  const usable = rows.filter(r => r.toolId && r.manifest);
  const template = documentTemplate(usable);
  if (template) return documentCsv(usable, rowFieldColumns(template.values));
  // A vector column becomes one "<id>.<field>" column per field (flat + legible);
  // every other column passes through unchanged.
  const csvCols: CsvCol[] = [];
  // The page column is written only when a row states a page, so a file without any
  // stays the file it was before the column existed.
  const stated = usable.some(r => r.values[PAGE_KEY] !== undefined && r.values[PAGE_KEY] !== '');
  const derived = deriveColumns(usable).filter(c => c.key !== PAGE_KEY || stated);
  // A named field is written under its plain field id, the terminal's column name, unless
  // that header would be ambiguous: another column gives the same name, a reserved column
  // has it, or Lolly Design has an input of that id. Then it keeps its grid key.
  const plainCount = new Map<string, number>();
  for (const c of derived) { const plain = fieldIdOfKey(c.key) ?? c.key; plainCount.set(plain, (plainCount.get(plain) ?? 0) + 1); }
  const designInputs = new Set(usable.filter(r => rowFieldColumns(r.values).length).flatMap(r => (r.manifest?.inputs ?? []).map(i => i.id)));
  const fieldHeader = (key: string, id: string): string =>
    plainCount.get(id) === 1 && !isReservedHeader(id) && !designInputs.has(id) ? id : key;
  for (const c of derived) {
    const fieldId = fieldIdOfKey(c.key);
    if (fieldId) {
      csvCols.push({ header: fieldHeader(c.key, fieldId), key: c.key, fieldId: null, named: true });
    } else if (c.type === 'vector') {
      // Union the fields across every tool that shares this column, so a
      // same-named vector with differing fields (e.g. quotes {x,y} vs
      // dynamic-layout {zoom,x,y}) still round-trips completely.
      const seen = new Set<string>();
      for (const m of c.members.values()) {
        for (const f of m.fields ?? []) {
          if (seen.has(f.id)) continue;
          seen.add(f.id);
          csvCols.push({ header: `${c.key}.${f.id}`, key: c.key, fieldId: f.id });
        }
      }
    } else {
      csvCols.push({ header: c.key, key: c.key, fieldId: null });
    }
  }
  const existingHeaders = new Set<string>(csvCols.map((c) => c.header));
  const existingKeys = new Set<string>(csvCols.map((c) => c.key));
  for (const sKey of SOCIAL_SCHEDULE_KEYS) {
    if (isReservedHeader(sKey) || existingHeaders.has(sKey) || existingKeys.has(sKey)) continue;
    if (usable.some((r) => hasSocialValue(r.values[sKey]))) {
      csvCols.push({ header: sKey, key: sKey, fieldId: null, socialMeta: true });
    }
  }
  // The theme column appears only when a row carries choices: a file with no theme
  // choices stays byte-identical to the ones written before the column existed.
  const withThemes = usable.some(r => serializeThemes(r.values) !== '');
  // Like the theme column, written only when a row has a file name.
  const withFilename = usable.some(r => !!r.filename?.trim());
  const columns = [TOOL_COL, ...(withFilename ? [FILENAME_COL] : []), FORMAT_COL, WIDTH_COL, HEIGHT_COL, UNIT_COL, DPI_COL, ...(withThemes ? [THEMES_COL] : []), ...csvCols.map(c => c.header)];

  const records = usable.map(r => {
    const byId = new Map(rowInputs(r).map(i => [i.id, i]));
    const unit = r.unit ?? defaults.unit ?? 'px';
    const rec: Record<string, string | number> = {
      [TOOL_COL]: r.toolId,
      ...(withFilename ? { [FILENAME_COL]: r.filename?.trim() ?? '' } : {}),
      [FORMAT_COL]: r.format ?? '',
      [WIDTH_COL]: r.outWidth ?? '',
      [HEIGHT_COL]: r.outHeight ?? '',
      [UNIT_COL]: unit,
      // DPI only applies to physical units; leave blank for px.
      [DPI_COL]: unit === 'px' ? '' : (r.dpi ?? defaults.dpi ?? 300),
      ...(withThemes ? { [THEMES_COL]: serializeThemes(r.values) } : {}),
    };
    for (const c of csvCols) {
      if (c.socialMeta) {
        rec[c.header] = serializeSocialValue(r.values[c.key]);
        continue;
      }
      // A row writes only the columns it has: a Design row with named fields keeps its
      // layers among its values, and they are not its cells.
      const own = byId.get(c.key);
      if (!own) rec[c.header] = '';
      else if (c.named) rec[c.header] = serializeField(own, r.values[c.key] ?? (own.default as InputValue | undefined));
      else if (c.fieldId) {
        // vec is a heterogeneous model value; the runtime `typeof === 'object'`
        // guard below makes the record access safe.
        const vec = r.values[c.key] as unknown as Record<string, unknown> | undefined;
        rec[c.header] = (vec && typeof vec === 'object' && vec[c.fieldId] != null) ? String(vec[c.fieldId]) : '';
      } else {
        rec[c.header] = serializeValue(byId.get(c.key), r.values[c.key]);
      }
    }
    return rec;
  });

  return toCSV(columns, records);
}

/** A named field's cell in the document shape: an image as its id, a position as JSON. */
function serializeField(input: InputSpec, value: InputValue | undefined): string {
  if (value == null) return '';
  if (isTokenValue(value)) value = flattenValue(value);
  if (input.type === 'vector') return typeof value === 'object' ? JSON.stringify(value) : '';
  if (input.type === 'asset') return typeof value === 'string' ? value : String((value as { id?: string }).id ?? '');
  return String(value);
}

/**
 * The terminal's `--document` shape: one line a row, the output columns any row
 * uses, then one column per field id. Each cell is the value the row draws with:
 * its own, else its session's.
 */
function documentCsv(rows: IoRow[], fields: FieldColumn[]): string {
  const any = (read: (row: IoRow) => unknown): boolean => rows.some(row => { const v = read(row); return v !== undefined && v !== null && v !== ''; });
  const sized = any(r => r.outWidth) || any(r => r.outHeight);
  const fieldIdSet = new Set(fields.map((f) => f.fieldId));
  const socialCols = SOCIAL_SCHEDULE_KEYS.filter(
    (sKey) => !fieldIdSet.has(sKey) && !isReservedHeader(sKey) && rows.some((r) => hasSocialValue(r.values[sKey])),
  );
  const columns = [
    ...(any(r => r.filename?.trim()) ? [FILENAME_COL] : []),
    ...(any(r => r.format) ? [FORMAT_COL] : []),
    ...(sized ? [WIDTH_COL, HEIGHT_COL, UNIT_COL] : []),
    ...(sized && rows.some(r => (r.unit ?? 'px') !== 'px') ? [DPI_COL] : []),
    ...(any(r => r.values[PAGE_KEY]) ? [PAGE_KEY] : []),
    ...(rows.some(r => serializeThemes(r.values) !== '') ? [THEMES_COL] : []),
    ...fields.map(field => field.fieldId),
    ...socialCols,
  ];
  const records = rows.map(r => {
    const own = new Map(rowFieldColumns(r.values).map(field => [field.key, field.input]));
    const rec: Record<string, string | number> = {
      [FILENAME_COL]: r.filename?.trim() ?? '', [FORMAT_COL]: r.format ?? '',
      [WIDTH_COL]: r.outWidth ?? '', [HEIGHT_COL]: r.outHeight ?? '', [UNIT_COL]: r.unit ?? 'px', [DPI_COL]: (r.unit ?? 'px') === 'px' ? '' : (r.dpi ?? ''),
      [PAGE_KEY]: String(r.values[PAGE_KEY] ?? ''), [THEMES_COL]: serializeThemes(r.values),
    };
    for (const field of fields) {
      const input = own.get(field.key) ?? field.input;
      rec[field.fieldId] = serializeField(input, r.values[field.key] ?? (input.default as InputValue | undefined));
    }
    for (const sKey of socialCols) {
      rec[sKey] = serializeSocialValue(r.values[sKey]);
    }
    return rec;
  });
  return toCSV(columns, records);
}

/**
 * A document-shape cell for one named field. Text keeps a blank as an empty value, as
 * the terminal does, so a required field is caught before drawing; a blank of any
 * other kind keeps the template's value (undefined). A position that is not JSON is
 * reported by the caller.
 */
function parseField(input: InputSpec, raw: string | undefined): InputValue | undefined {
  const cell = raw ?? '';
  if (['text', 'longtext', 'url'].includes(input.type)) return cell;
  const str = cell.trim();
  if (str === '') return undefined;
  if (input.type === 'number') { const n = Number(str); return Number.isFinite(n) ? n : str; }
  if (input.type === 'asset') return { id: str };
  if (input.type === 'vector') return JSON.parse(str) as InputValue;
  return str;
}

/**
 * Parse CSV/TSV text into batch rows.
 * @param {string} text
 * @param {object} deps
 * @param {(id:string)=>Promise<{manifest:object}>} deps.getTool  loader/cache
 * @param {()=>object} deps.makeRow                               fresh-row factory
 * @returns {Promise<{rows:Array, errors:string[]}>}
 */
export async function csvToBatch<R extends IoRow>(
  text: string,
  { getTool, makeRow, template, templates = [], themeChoice }: {
    getTool: (id: string) => Promise<{ manifest: ToolManifest }>;
    makeRow: () => R;
    /** The grid's one Design template with named fields, which a file with no tool column fills. */
    template?: IoRow;
    /** The grid's Design templates with named fields: a `design` row naming their fields fills one. */
    templates?: readonly IoRow[];
    /** Resolve a `theme` cell against the design system. Without it the column is not read. */
    themeChoice?: ThemeChoice;
  },
): Promise<{ rows: R[]; errors: string[] }> {
  const grid = parseDelimited(text, detectDelimiter(text));
  if (grid.length < 1) return { rows: [], errors: ['The file is empty.'] };

  const header = grid[0]!.map(h => h.trim());
  const toolIdx = header.findIndex(isToolHeader);
  if (toolIdx < 0 && template && rowFieldColumns(template.values).length) {
    // As on the terminal, a blank line is a row whose fields are all blank, so a required
    // field on it is refused by name rather than the line vanishing.
    return documentRows(parseDelimited(text, detectDelimiter(text), { keepEmptyRows: true }), header, { template, makeRow, themeChoice });
  }
  if (toolIdx < 0) {
    return { rows: [], errors: [`No "tool" (or "template") column found. Header was: ${header.join(', ')}`] };
  }
  const formatIdx = header.findIndex(h => h === FORMAT_COL);
  const widthIdx = header.findIndex(h => h === WIDTH_COL);
  const heightIdx = header.findIndex(h => h === HEIGHT_COL);
  const unitIdx = header.findIndex(h => h === UNIT_COL);
  const dpiIdx = header.findIndex(h => h === DPI_COL);
  const themesIdx = header.indexOf(THEMES_COL);
  const filenameIdx = header.indexOf(FILENAME_COL);
  const themeIdx = header.indexOf(THEME_COL);
  const pageIdx = header.indexOf(PAGE_KEY);

  const rows: R[] = [];
  const errors: string[] = [];

  // Two columns sharing one input id would silently last-write-win on import
  // (the per-row loop writes each header in order). Warn rather than fail - the
  // data still imports, just with the rightmost column winning. Reserved/blank
  // headers and distinct vector sub-columns ("pos.x" vs "pos.y") aren't dupes.
  const seenHeaders = new Set<string>();
  for (const h of header) {
    if (h === '' || RESERVED.has(h)) continue;
    if (seenHeaders.has(h)) errors.push(`Duplicate column "${h}" - later values overwrite earlier ones.`);
    else seenHeaders.add(h);
  }

  for (let r = 1; r < grid.length; r++) {
    const cells = grid[r]!.map(openCell);
    const toolId = (cells[toolIdx] ?? '').trim();
    const row = makeRow();
    if (!toolId) { rows.push(row); continue; } // blank line → empty row

    let tool: { manifest: ToolManifest };
    try {
      tool = await getTool(toolId);
    } catch {
      // r is 0-based into the parsed grid (row 0 is the header), so the human
      // line is r + 1. Caveat: parseDelimited drops wholly-empty rows, so this
      // can under-count if the source file had blank lines above this one.
      errors.push(`Row ${r + 1}: unknown tool "${toolId}" - skipped its data.`);
      rows.push(row);
      continue;
    }
    row.toolId = toolId;
    row.manifest = tool.manifest;
    if (formatIdx >= 0 && (cells[formatIdx] ?? '').trim()) row.format = cells[formatIdx]!.trim();
    if (widthIdx >= 0) { const n = parseFloat(cells[widthIdx]!); if (n > 0) row.outWidth = n; }
    if (heightIdx >= 0) { const n = parseFloat(cells[heightIdx]!); if (n > 0) row.outHeight = n; }
    if (unitIdx >= 0) { const u = (cells[unitIdx] ?? '').trim().toLowerCase(); if ((UNITS as readonly string[]).includes(u)) row.unit = u; }
    if (dpiIdx >= 0) { const n = parseInt(cells[dpiIdx]!, 10); if (n > 0) row.dpi = n; }
    if (filenameIdx >= 0 && (cells[filenameIdx] ?? '').trim()) row.filename = cells[filenameIdx]!.trim();
    // A page address: the reserved `s` parameter, which no tool takes as an input.
    if (pageIdx >= 0 && (cells[pageIdx] ?? '').trim()) row.values[PAGE_KEY] = cells[pageIdx]!.trim();
    // A tool with a `theme` input of its own keeps the column as that input.
    if (themeIdx >= 0 && !(tool.manifest.inputs ?? []).some(i => i.id === THEME_COL)) {
      const named = readTheme(cells[themeIdx], themeChoice, r + 1, errors);
      if (named) row.values.__tokenSelection = named;
    }
    if (themesIdx >= 0) {
      const themes = parseThemes(cells[themesIdx]);
      // Kept where a saved session keeps them, so the render, the preview and a saved
      // batch read them the same way (pro/folder-rows.ts).
      if (themes.selection) row.values.__tokenSelection = { ...savedTokenSelection(row.values.__tokenSelection), ...themes.selection };
      // Escaped where it is shown (pro/index.ts importCsvFile), so tRaw here.
      else if (themes.invalid) errors.push(tRaw("Row {n}: the _themes cell is not valid theme choices, so the row uses the design system's defaults.", { n: r + 1 }));
    }

    const byId = new Map((tool.manifest.inputs ?? []).map(i => [i.id, i]));
    // A file of several tools writes a template's named fields under their ids (or their
    // grid keys where an id would be ambiguous); such a `design` row fills that template.
    const fieldTemplate = toolId === 'design' ? fieldTemplateFor(header, cells, templates, byId) : undefined;
    if (fieldTemplate) {
      const fields = rowFieldColumns(fieldTemplate.values);
      row.values = { ...templateBase(fieldTemplate.values, fields), ...row.values };
      if (fieldTemplate.artifactDigest) row.artifactDigest = fieldTemplate.artifactDigest;
      header.forEach((h, c) => {
        if (c === toolIdx) return;
        const field = fieldColumnOf(h, fields);
        if (field) readFieldCell(row, field, cells[c], r + 1, errors);
        else readSocialCell(row, h, cells[c]);
      });
      rows.push(row);
      continue;
    }
    for (let c = 0; c < header.length; c++) {
      const key = header[c]!;
      if (RESERVED.has(key) || c === toolIdx || key === PAGE_KEY) continue;

      // Vector sub-column "<inputId>.<fieldId>" → accumulate into the object.
      const dot = key.indexOf('.');
      if (dot > 0) {
        const vinput = byId.get(key.slice(0, dot));
        const fid = key.slice(dot + 1);
        if (vinput?.type === 'vector' && (vinput.fields ?? []).some(f => f.id === fid)) {
          const cell = (cells[c] ?? '').trim();
          const n = Number(cell);
          if (cell !== '' && !Number.isNaN(n)) ((row.values[vinput.id] ??= {}) as Record<string, number>)[fid] = n;
          continue;
        }
      }

      const input = byId.get(key);
      if (!input) {
        readSocialCell(row, key, cells[c]);
        continue;
      }
      if (input.type === 'vector') continue; // bare vector column has no single value
      const v = parseValue(input, cells[c]);
      if (v !== undefined) row.values[key] = v;
    }
    rows.push(row);
  }
  return { rows, errors };
}

/** A `theme` cell: its choices, or nothing (reported) when the design system has no such theme. */
function readTheme(raw: string | undefined, themeChoice: ThemeChoice | undefined, line: number, errors: string[]): Record<string, string> | undefined {
  const name = (raw ?? '').trim();
  if (!name || !themeChoice) return undefined;
  const choice = themeChoice(name);
  if (!choice) errors.push(tRaw("Row {n}: the design system has no theme called {name}, so the row uses the design system's defaults.", { n: line, name }));
  return choice ?? undefined;
}

/** A template row's layers and rules, without the values it states for its own fields or page. */
function templateBase(values: Readonly<Record<string, InputValue>>, fields: readonly FieldColumn[]): Record<string, InputValue> {
  const keys = new Set(fields.map(field => field.key));
  return Object.fromEntries(Object.entries(structuredClone(values)).filter(([key]) => !keys.has(key) && key !== PAGE_KEY)) as Record<string, InputValue>;
}

/** The field a header names: its grid key, or its plain field id. */
function fieldColumnOf(header: string, fields: readonly FieldColumn[]): FieldColumn | undefined {
  return fields.find(field => field.key === header) ?? fields.find(field => field.fieldId === header);
}

/** One named field's cell into a row; a position that is not JSON is reported by row. */
function readFieldCell(row: IoRow, field: FieldColumn, raw: string | undefined, line: number, errors: string[]): void {
  try {
    const value = parseField(field.input, raw);
    if (value !== undefined) row.values[field.key] = value;
  } catch { errors.push(tRaw('Row {n}, {name}: expected image positioning as JSON.', { n: line, name: field.input.label ?? field.fieldId })); }
}

/**
 * The grid template a `design` row of a several-tool file fills: the first whose named
 * fields cover every field the row gives a value. Undefined for a row that gives a value
 * to one of Lolly Design's own inputs (a document of its own), or to no named field.
 */
function fieldTemplateFor(header: string[], cells: string[], templates: readonly IoRow[], designInputs: ReadonlyMap<string, InputSpec>): IoRow | undefined {
  if (!templates.length) return undefined;
  const stated = header.filter((h, c) => h && !isReservedHeader(h) && (cells[c] ?? '').trim() !== '');
  if (stated.some(h => designInputs.has(h) || designInputs.has(h.split('.')[0]!))) return undefined;
  const named = stated.filter(h => templates.some(t => fieldColumnOf(h, rowFieldColumns(t.values))));
  if (!named.length) return undefined;
  return templates.find(t => { const fields = rowFieldColumns(t.values); return named.every(h => fieldColumnOf(h, fields)); });
}

/**
 * The terminal's `--document` shape: no tool column, one row a line, each filling the
 * grid's template. The template row's layers and rules are copied; the values it states
 * for its own fields are not, so a column left out of the file keeps the session's value.
 */
function documentRows<R extends IoRow>(
  grid: string[][], header: string[],
  { template, makeRow, themeChoice }: { template: IoRow; makeRow: () => R; themeChoice?: ThemeChoice },
): { rows: R[]; errors: string[] } {
  const fields = rowFieldColumns(template.values);
  const byField = new Map(fields.map(field => [field.fieldId, field]));
  const errors: string[] = [];
  const known = new Set<string>([FILENAME_COL, FORMAT_COL, WIDTH_COL, HEIGHT_COL, UNIT_COL, DPI_COL, PAGE_KEY, THEMES_COL, THEME_COL, ...SOCIAL_SCHEDULE_KEYS]);
  const seen = new Set<string>();
  for (const h of header) {
    if (seen.has(h)) errors.push(`Duplicate column "${h}" - later values overwrite earlier ones.`);
    seen.add(h);
    if (h && !fieldColumnOf(h, fields) && !known.has(h)) errors.push(tRaw('Column {name} is not a field of this template, so it was left out.', { name: h }));
  }
  const at = (name: string): number => byField.has(name) ? -1 : header.indexOf(name);
  const rows: R[] = [];
  for (let r = 1; r < grid.length; r++) {
    const cells = grid[r]!;
    const cell = (name: string): string => { const i = at(name); return i < 0 ? '' : (cells[i] ?? '').trim(); };
    const row = makeRow();
    row.toolId = template.toolId;
    row.manifest = template.manifest;
    if (template.artifactDigest) row.artifactDigest = template.artifactDigest;
    row.values = templateBase(template.values, fields);
    if (cell(FILENAME_COL)) row.filename = cell(FILENAME_COL);
    if (cell(FORMAT_COL)) row.format = cell(FORMAT_COL);
    const width = parseFloat(cell(WIDTH_COL)), height = parseFloat(cell(HEIGHT_COL)), dpi = parseInt(cell(DPI_COL), 10);
    if (width > 0) row.outWidth = width;
    if (height > 0) row.outHeight = height;
    if ((UNITS as readonly string[]).includes(cell(UNIT_COL).toLowerCase())) row.unit = cell(UNIT_COL).toLowerCase();
    if (dpi > 0) row.dpi = dpi;
    if (cell(PAGE_KEY)) row.values[PAGE_KEY] = cell(PAGE_KEY);
    const named = readTheme(cell(THEME_COL), themeChoice, r + 1, errors);
    if (named) row.values.__tokenSelection = named;
    const themes = parseThemes(cell(THEMES_COL));
    if (themes.selection) row.values.__tokenSelection = { ...savedTokenSelection(row.values.__tokenSelection), ...themes.selection };
    else if (themes.invalid) errors.push(tRaw("Row {n}: the _themes cell is not valid theme choices, so the row uses the design system's defaults.", { n: r + 1 }));
    header.forEach((h, c) => {
      const field = fieldColumnOf(h, fields);
      if (field) readFieldCell(row, field, cells[c], r + 1, errors);
      else readSocialCell(row, h, cells[c]);
    });
    rows.push(row);
  }
  return { rows, errors };
}

/**
 * Parse a clipboard blob (spreadsheet paste) into a 2D array of cells, using the
 * detected delimiter (tab for Excel/Sheets, comma for CSV). Used for paste-fill.
 */
export function parseClipboardGrid(text: string): string[][] {
  return parseDelimited(text, detectDelimiter(text));
}

/** Coerce a single pasted string into a value for the given input declaration. */
export function coerceCell(input: InputSpec | undefined, raw: string | undefined): InputValue | undefined {
  return parseValue(input, raw);
}
