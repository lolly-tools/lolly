// SPDX-License-Identifier: MPL-2.0
/**
 * xlsx-write.ts - write a plain grid out as a valid SpreadsheetML .xlsx.
 *
 * The write half of `xlsx-import.ts`'s read: that module unzips an .xlsx into a
 * `string[][]`; this one takes a single sheet of cells and emits the bytes back,
 * completing the round-trip (`readXlsx(writeXlsx(sheet))` recovers the values).
 * A tool that lets a user edit a `blocks`/table input can hand the result to a
 * shell that offers "download as .xlsx".
 *
 * Pure and DOM-free. The zip framing is the shared engine primitive
 * (`storeZip` from `zip.ts`, over the engine's own deflate/crc), so there is no
 * `fflate` dependency on the write path; this module owns only the OOXML string
 * scaffolding + the value→cell mapping.
 *
 * ── STRUCTURE OF THE .xlsx WE EMIT (the minimum a spreadsheet app opens) ──────
 *   • [Content_Types].xml - declares every part's MIME type.
 *   • _rels/.rels - package → xl/workbook.xml (officeDocument).
 *   • xl/workbook.xml - one <sheet name r:id="rId1"/>.
 *   • xl/_rels/workbook.xml.rels - rId1→worksheet, rId2→styles, rId3→sharedStrings.
 *   • xl/worksheets/sheet1.xml - <row r="1"><c r="A1" …>…</c></row>.
 *   • xl/sharedStrings.xml - the deduplicated string table (t="s" refs it).
 *   • xl/styles.xml - a single default cell format (schema requires the part).
 *
 * ── CELL TYPING (mirrors what readXlsx decodes) ──────────────────────────────
 *   • string  → t="s", <v> is the shared-string index.
 *   • number  → no t (numeric is the default), <v> is the literal (finite only;
 *               a non-finite number is written as its text, as a shared string).
 *   • boolean → t="b", <v>1</v> / <v>0</v> (readXlsx surfaces "TRUE"/"FALSE").
 *   • null    → omitted entirely (a genuinely empty cell - no <c> element).
 *
 * Cell refs are true A1 addresses ("A1", "Z1", "AA1", "AB1", …) computed from the
 * 0-based column index, so the file self-describes its geometry and any reader
 * (Excel / LibreOffice / Google Sheets) places the cells correctly.
 */

import { storeZip, type ZipStoreEntry } from './zip.ts';

const encoder = new TextEncoder();

/** A cell value: text, number, boolean, or an empty (omitted) cell. */
export type XlsxCell = string | number | boolean | null;

/** One worksheet {@link writeXlsx} or {@link writeXlsxWorkbook} serialises. */
export interface XlsxSheet {
  /** Sheet tab name (default "Sheet1", "Sheet2", ...); trimmed to Excel's 31-char / char rules. */
  name?: string;
  /** Row-major grid; each inner array is one row of cells, ragged rows allowed. */
  rows: XlsxCell[][];
  /** Optional formula grid matching `rows` (with or without leading `=`). Emits `<f>` alongside cached `<v>`. */
  formulas?: ReadonlyArray<ReadonlyArray<string | null | undefined>>;
  /** Style row 1 with bold header formatting (`s="1"`). */
  headerRow?: boolean;
  /** Freeze row 1 (`<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>`). */
  freezeHeader?: boolean;
  /** Emit auto-fitted `<cols><col width="..."/></cols>` widths based on cell content. */
  autoFitColumns?: boolean;
  /** Coerce clean finite numeric strings (excluding leading-zero strings like "007") and "TRUE"/"FALSE" to typed cells. */
  coerceStrings?: boolean;
}

/** Workbook-level defaults for {@link writeXlsxWorkbook} (individual sheet flags override these). */
export interface XlsxWorkbookOptions {
  /** Style row 1 of each sheet with bold header formatting (default `true`). */
  headerRow?: boolean;
  /** Freeze row 1 of each sheet (default `false`). */
  freezeHeader?: boolean;
  /** Auto-fit `<cols>` widths on each sheet (default `true`). */
  autoFitColumns?: boolean;
  /** Coerce clean numeric/boolean strings to typed cells (default `false`). */
  coerceStrings?: boolean;
}

// Excel's sheet-name rules: max 31 chars, and these are forbidden in a tab name.
const SHEET_NAME_MAX = 31;
// Column width bounds in Excel character units.
const MIN_COL_WIDTH = 8;
const MAX_COL_WIDTH = 60;
const CLEAN_NUMERIC_STRING = /^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const EXCEL_ERRORS = new Set(['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#GETTING_DATA', '#SPILL!', '#CALC!']);
// XML 1.0 forbids the C0 control range except tab (09), LF (0A) and CR (0D); a stray one makes a reader reject the part.
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching exactly the illegal control range is the intent.
const XML_INVALID_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F]/g;

// ─── public API ──────────────────────────────────────────────────────────────

/**
 * Serialise one sheet of cells into a valid .xlsx (a zip of OOXML parts).
 *
 * @param sheet the sheet name (optional) + its row-major cell grid.
 * @returns the complete .xlsx file bytes, ready to write to disk or download.
 */
export function writeXlsx(sheet: XlsxSheet): Uint8Array {
  return writeXlsxWorkbook([sheet], {
    headerRow: sheet.headerRow ?? false,
    freezeHeader: sheet.freezeHeader ?? false,
    autoFitColumns: sheet.autoFitColumns ?? false,
    coerceStrings: sheet.coerceStrings ?? false,
  });
}

/**
 * Serialise a multi-sheet workbook into a valid .xlsx package, with optional
 * formulas, bold header styling, auto-fitted column widths and frozen headers.
 */
export function writeXlsxWorkbook(sheets: readonly XlsxSheet[], opts: XlsxWorkbookOptions = {}): Uint8Array {
  const list = sheets.length > 0 ? sheets : [{ rows: [] }];
  const names = uniqueSheetNames(list.map((s, i) => sheetName(s.name, `Sheet${i + 1}`)));

  // Build the shared-string table across all sheets, deduplicating on the way so a
  // repeated header/value is stored once and referenced by index.
  const strings: string[] = [];
  const stringIndex = new Map<string, number>();
  let stringRefs = 0; // total string-cell references, incl. repeats (the sst `count`)
  const internString = (s: string): number => {
    stringRefs++;
    const hit = stringIndex.get(s);
    if (hit !== undefined) return hit;
    const idx = strings.length;
    strings.push(s);
    stringIndex.set(s, idx);
    return idx;
  };

  const sheetXmls = list.map((sheet) =>
    worksheetXml(Array.isArray(sheet.rows) ? sheet.rows : [], internString, {
      formulas: sheet.formulas,
      headerRow: sheet.headerRow ?? opts.headerRow ?? true,
      freezeHeader: sheet.freezeHeader ?? opts.freezeHeader ?? false,
      autoFitColumns: sheet.autoFitColumns ?? opts.autoFitColumns ?? true,
      coerceStrings: sheet.coerceStrings ?? opts.coerceStrings ?? false,
    }),
  );
  const sharedXml = sharedStringsXml(strings, stringRefs);

  const parts: ZipStoreEntry[] = [
    { name: '[Content_Types].xml', bytes: encoder.encode(contentTypesXml(sheetXmls.length)) },
    { name: '_rels/.rels', bytes: encoder.encode(rootRelsXml()) },
    { name: 'xl/workbook.xml', bytes: encoder.encode(workbookXml(names)) },
    { name: 'xl/_rels/workbook.xml.rels', bytes: encoder.encode(workbookRelsXml(sheetXmls.length)) },
    ...sheetXmls.map((xml, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, bytes: encoder.encode(xml) })),
    { name: 'xl/sharedStrings.xml', bytes: encoder.encode(sharedXml) },
    { name: 'xl/styles.xml', bytes: encoder.encode(stylesXml()) },
  ];

  return storeZip(parts);
}

// ─── worksheet ───────────────────────────────────────────────────────────────

interface SheetRenderOpts {
  formulas?: ReadonlyArray<ReadonlyArray<string | null | undefined>> | undefined;
  headerRow: boolean;
  freezeHeader: boolean;
  autoFitColumns: boolean;
  coerceStrings: boolean;
}

function worksheetXml(rows: XlsxCell[][], internString: (s: string) => number, opts: SheetRenderOpts): string {
  let body = '';
  const maxWidths: number[] = [];
  for (let r = 0; r < rows.length; r++) {
    const cells = rows[r];
    if (!Array.isArray(cells)) continue;
    const rowNum = r + 1; // OOXML rows are 1-based
    const fRow = opts.formulas?.[r];
    const styleIdx = opts.headerRow && r === 0 ? 1 : 0;
    let rowBody = '';
    for (let c = 0; c < cells.length || (fRow ? c < fRow.length : false); c++) {
      const rawCell = cells[c];
      const rawFormula = fRow?.[c];
      const formula = normalizeFormula(rawFormula);
      if ((rawCell === null || rawCell === undefined) && !formula) continue; // empty cell → no <c>
      if (opts.autoFitColumns) {
        const displayLen = estimatedCellLen(rawCell, formula, r === 0 && opts.headerRow);
        if (displayLen > (maxWidths[c] ?? 0)) maxWidths[c] = displayLen;
      }
      rowBody += cellXml(colLetters(c) + rowNum, rawCell ?? null, formula, styleIdx, opts.coerceStrings, internString);
    }
    // Emit even an all-empty row so row numbering stays faithful to the grid.
    body += `<row r="${rowNum}">${rowBody}</row>`;
  }
  const viewsXml = opts.freezeHeader && rows.length > 0
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '';
  const colsXml = opts.autoFitColumns && maxWidths.length > 0 ? autoColsXml(maxWidths) : '';
  return (
    XML_DECL +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    viewsXml +
    colsXml +
    `<sheetData>${body}</sheetData>` +
    '</worksheet>'
  );
}

function normalizeFormula(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = sanitizeText(raw).trim();
  if (!trimmed) return null;
  const body = trimmed.startsWith('=') ? trimmed.slice(1).trim() : trimmed;
  return body.length > 0 ? body : null;
}

function coerceCell(value: XlsxCell, coerceStrings: boolean): XlsxCell {
  if (!coerceStrings || typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed === 'TRUE' || trimmed === 'true') return true;
  if (trimmed === 'FALSE' || trimmed === 'false') return false;
  if (CLEAN_NUMERIC_STRING.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return n;
  }
  return value;
}

/** One `<c r="A1" …>` element for a populated or formula cell. */
function cellXml(
  ref: string,
  rawValue: XlsxCell,
  formula: string | null,
  styleIdx: number,
  coerceStrings: boolean,
  internString: (s: string) => number,
): string {
  const styleAttr = styleIdx > 0 ? ` s="${styleIdx}"` : '';
  if (formula) {
    const fXml = `<f>${xmlEsc(formula)}</f>`;
    const cached = coerceCell(rawValue, true);
    if (cached === null || cached === '') {
      return `<c r="${ref}"${styleAttr}>${fXml}</c>`;
    }
    if (typeof cached === 'boolean') {
      return `<c r="${ref}"${styleAttr} t="b">${fXml}<v>${cached ? 1 : 0}</v></c>`;
    }
    if (typeof cached === 'number' && Number.isFinite(cached)) {
      return `<c r="${ref}"${styleAttr}>${fXml}<v>${numText(cached)}</v></c>`;
    }
    const text = sanitizeText(String(cached));
    if (EXCEL_ERRORS.has(text)) {
      return `<c r="${ref}"${styleAttr} t="e">${fXml}<v>${xmlEsc(text)}</v></c>`;
    }
    return `<c r="${ref}"${styleAttr} t="str">${fXml}<v>${xmlEsc(text)}</v></c>`;
  }

  const value = coerceCell(rawValue, coerceStrings);
  if (value === null) return '';
  if (typeof value === 'boolean') {
    return `<c r="${ref}"${styleAttr} t="b"><v>${value ? 1 : 0}</v></c>`;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}"${styleAttr}><v>${numText(value)}</v></c>`;
  }
  // Everything else (text, or a non-finite number) is stored as a shared string.
  const text = typeof value === 'number' ? String(value) : value;
  const idx = internString(sanitizeText(String(text)));
  return `<c r="${ref}"${styleAttr} t="s"><v>${idx}</v></c>`;
}

function estimatedCellLen(cell: XlsxCell | undefined, formula: string | null, bold: boolean): number {
  let len = 0;
  if (cell !== null && cell !== undefined) {
    const s = String(cell);
    for (const line of s.split(/\r?\n/)) if (line.length > len) len = line.length;
  } else if (formula) {
    len = Math.min(14, formula.length);
  }
  return bold ? Math.ceil(len * 1.12) : len;
}

function autoColsXml(maxWidths: readonly number[]): string {
  let cols = '';
  for (let i = 0; i < maxWidths.length; i++) {
    const chars = maxWidths[i] ?? 0;
    const width = Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, chars + 3));
    const idx = i + 1;
    cols += `<col min="${idx}" max="${idx}" width="${width}" customWidth="1"/>`;
  }
  return `<cols>${cols}</cols>`;
}

/** Render a finite number as a bare decimal (no exponent for normal magnitudes). */
function numText(n: number): string {
  // JSON's number formatting is what a spreadsheet expects; -0 collapses to 0.
  return Object.is(n, -0) ? '0' : String(n);
}

// ─── shared strings ──────────────────────────────────────────────────────────

function sharedStringsXml(strings: string[], totalRefs: number): string {
  let items = '';
  for (const s of strings) {
    // xml:space="preserve" keeps leading/trailing whitespace a reader would trim.
    const preserve = s !== s.trim() ? ' xml:space="preserve"' : '';
    items += `<si><t${preserve}>${xmlEsc(s)}</t></si>`;
  }
  // Per ECMA-376: `count` is the total number of string-cell references (repeats
  // included); `uniqueCount` is the size of this deduplicated table.
  return (
    XML_DECL +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalRefs}" uniqueCount="${strings.length}">` +
    items +
    '</sst>'
  );
}

// ─── fixed scaffolding parts ─────────────────────────────────────────────────

const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function contentTypesXml(sheetCount: number): string {
  let overrides = '';
  for (let i = 1; i <= sheetCount; i++) {
    overrides += `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  }
  return (
    XML_DECL +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    overrides +
    '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '</Types>'
  );
}

function rootRelsXml(): string {
  return (
    XML_DECL +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>'
  );
}

function workbookXml(names: readonly string[]): string {
  const sheetsXml = names
    .map((name, i) => `<sheet name="${xmlAttr(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('');
  return (
    XML_DECL +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheets>${sheetsXml}</sheets>` +
    '</workbook>'
  );
}

function workbookRelsXml(sheetCount: number): string {
  let rels = '';
  for (let i = 1; i <= sheetCount; i++) {
    rels += `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`;
  }
  return (
    XML_DECL +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    rels +
    `<Relationship Id="rId${sheetCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId${sheetCount + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>` +
    '</Relationships>'
  );
}

/** Style table: index 0 is Normal, index 1 is Bold header (`s="1"`). Two fills is the
 *  Excel-emitted convention (patternType "none" + the built-in "gray125" reserved slot). */
function stylesXml(): string {
  return (
    XML_DECL +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="2">' +
    '<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>' +
    '<font><b/><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>' +
    '</fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="2">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>'
  );
}

// ─── helpers ─────────────────────────────────────────────────────────────────

/** 0-based column index → spreadsheet column letters (0→"A", 25→"Z", 26→"AA"). */
export function colLetters(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let out = '';
  // Bijective base-26: there is no "zero" digit, so subtract 1 each step.
  for (;;) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
    if (n < 0) break;
  }
  return out;
}

/** Clamp/clean a requested sheet name to Excel's rules, defaulting to `fallback`. */
function sheetName(raw: string | undefined, fallback = 'Sheet1'): string {
  let name = (raw ?? '').replace(XML_INVALID_CHARS, '').replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim();
  if (name.length > SHEET_NAME_MAX) name = name.slice(0, SHEET_NAME_MAX).trim();
  return name || fallback;
}

/** Ensure every sheet in a workbook has a case-insensitively unique name within 31 chars. */
function uniqueSheetNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  const out: string[] = [];
  for (const base of names) {
    let candidate = base;
    let n = 2;
    while (taken.has(candidate.toLowerCase())) {
      const suffix = ` (${n++})`;
      const prefix = base.slice(0, Math.max(1, SHEET_NAME_MAX - suffix.length)).trimEnd();
      candidate = `${prefix}${suffix}`;
    }
    taken.add(candidate.toLowerCase());
    out.push(candidate);
  }
  return out;
}

/** Strip characters an XML 1.0 text node cannot carry (readers reject them). */
function sanitizeText(s: string): string {
  return s.replace(XML_INVALID_CHARS, '');
}

/** Escape the three characters that matter in element text. */
function xmlEsc(s: string): string {
  return sanitizeText(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Escape for a double-quoted attribute value. */
function xmlAttr(s: string): string {
  return xmlEsc(s).replace(/"/g, '&quot;');
}
