// SPDX-License-Identifier: MPL-2.0
/**
 * Multi-sheet workbook state, live formula recalculation, and `.xlsx` export for `#/data`.
 *
 * Pure and DOM-free so both the browser `#/data` view and Node unit tests exercise the
 * exact multi-sheet + `CalcEngine` + `writeXlsxWorkbook` pipeline.
 */

import type { CalcValueV1 } from '@lolly-tools/core/host-v1';
import {
  readXlsx,
  writeXlsxWorkbook,
  type TableValue,
  type XlsxCellFormatter,
  type XlsxRecalculator,
  type XlsxSheet,
} from '@lolly/engine';
import {
  CALC_TABLE_MAX_CELLS,
  isFormulaText,
  valueText,
  type CalcEngine,
} from '../../../../engine/src/calc.ts';

export interface WorkbookSheetState {
  name: string;
  value: TableValue;
  /** Parallel to `value.rows`: formula expression without leading `=`, or `null`. */
  formulas: (string | null)[][];
  note?: string;
}

const PLAIN_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function cellConstant(text: string): CalcValueV1 {
  if (PLAIN_NUMBER.test(text)) {
    const n = Number(text);
    if (Number.isFinite(n)) return n;
  }
  const upper = text.trim().toUpperCase();
  if (upper === 'TRUE') return true;
  if (upper === 'FALSE') return false;
  return text;
}

function gridFromRows(rows: string[][]): TableValue {
  const [header = [], ...body] = rows;
  const width = Math.max(header.length, ...body.map((r) => r.length), 0);
  if (width === 0) return { columns: [], rows: [] };
  const columns = Array.from({ length: width }, (_, i) => header[i] ?? '');
  const padded = body.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ''));
  return { columns, rows: padded };
}

function extractFormulasFromBody(body: readonly (readonly string[])[], width: number): (string | null)[][] {
  return body.map((row) =>
    Array.from({ length: width }, (_, c) => {
      const cell = row[c] ?? '';
      return isFormulaText(cell) ? cell.slice(1) : null;
    }),
  );
}

/** Build a single-sheet `WorkbookSheetState` from parsed CSV/TSV/JSON rows. */
export function createSingleSheetState(
  name: string,
  rows: string[][],
  calc?: CalcEngine,
): WorkbookSheetState {
  const value = gridFromRows(rows);
  const formulas = extractFormulasFromBody(value.rows, value.columns.length);
  const state: WorkbookSheetState = { name, value, formulas };
  if (calc && sheetHasFormula(state)) {
    const map = new Map<number, WorkbookSheetState>([[0, state]]);
    recalculateWorkbook(map, [name], calc);
  }
  return state;
}

/** Read one worksheet of an `.xlsx` buffer, capturing both formatted values and formulas. */
export function readWorkbookSheetFromXlsx(
  bytes: Uint8Array,
  sheetIndex: number,
  sheetName: string,
  opts: {
    limit: number;
    formatCell?: XlsxCellFormatter;
    recalc?: XlsxRecalculator;
    truncatedLabel?: (limit: number) => string;
  },
): WorkbookSheetState {
  const cached = readXlsx(bytes, {
    sheet: sheetIndex,
    limit: opts.limit,
    ...(opts.formatCell ? { formatCell: opts.formatCell } : {}),
    ...(opts.recalc ? { recalc: opts.recalc, recalcWhen: 'missing' as const } : {}),
  });
  const formulaRead = readXlsx(bytes, {
    sheet: sheetIndex,
    limit: opts.limit,
    cells: 'formulas',
  });
  const value = gridFromRows(cached.rows);
  const formulaBody = formulaRead.rows.slice(1);
  const formulas = Array.from({ length: value.rows.length }, (_, r) =>
    Array.from({ length: value.columns.length }, (_, c) => {
      const raw = formulaBody[r]?.[c] ?? '';
      return isFormulaText(raw) ? raw.slice(1) : null;
    }),
  );
  const note = cached.truncated && opts.truncatedLabel
    ? opts.truncatedLabel(opts.limit)
    : undefined;
  return {
    name: sheetName,
    value,
    formulas,
    ...(note ? { note } : {}),
  };
}

export function sheetHasFormula(sheet: WorkbookSheetState): boolean {
  return sheet.formulas.some((row) => row.some((f) => f !== null && f.length > 0));
}

/** Evaluate all formulas across the loaded sheets of the workbook in place. */
export function recalculateWorkbook(
  sheets: Map<number, WorkbookSheetState>,
  sheetNames: readonly string[],
  calc: CalcEngine,
): boolean {
  const orderedIndices = sheetNames.length
    ? sheetNames.map((_, i) => i).filter((i) => sheets.has(i))
    : [...sheets.keys()].sort((a, b) => a - b);
  let totalCells = 0;
  let formulaCount = 0;
  for (const idx of orderedIndices) {
    const s = sheets.get(idx)!;
    totalCells += (s.value.rows.length + 1) * Math.max(1, s.value.columns.length);
    if (sheetHasFormula(s)) formulaCount++;
  }
  if (formulaCount === 0 || totalCells > CALC_TABLE_MAX_CELLS) return false;

  const reqSheets = orderedIndices.map((idx) => {
    const s = sheets.get(idx)!;
    const cells: Array<{ r: number; c: number; v?: CalcValueV1; f?: string }> = [];
    for (let c = 0; c < s.value.columns.length; c++) {
      const col = s.value.columns[c] ?? '';
      if (col !== '') cells.push({ r: 0, c, v: col });
    }
    for (let r = 0; r < s.value.rows.length; r++) {
      const row = s.value.rows[r]!;
      const fRow = s.formulas[r] ?? [];
      for (let c = 0; c < s.value.columns.length; c++) {
        const f = fRow[c];
        const text = row[c] ?? '';
        if (f !== null && f !== undefined && f.length > 0) {
          cells.push({ r: r + 1, c, f });
        } else if (text !== '') {
          cells.push({ r: r + 1, c, v: cellConstant(text) });
        }
      }
    }
    return { name: s.name, cells };
  });

  const result = calc.evaluate({ sheets: reqSheets });
  let changed = false;
  result.sheets.forEach((resSheet, pos) => {
    const idx = orderedIndices[pos]!;
    const target = sheets.get(idx)!;
    for (const cell of resSheet.cells) {
      const rowIdx = cell.r - 1;
      if (rowIdx < 0 || rowIdx >= target.value.rows.length) continue;
      if (cell.c < 0 || cell.c >= target.value.columns.length) continue;
      if (cell.spill && (target.value.rows[rowIdx]?.[cell.c] ?? '') !== '') continue;
      const computed = cell.bad !== undefined ? '#NAME?' : valueText(cell.v);
      if (target.value.rows[rowIdx]![cell.c] !== computed) {
        target.value.rows[rowIdx]![cell.c] = computed;
        changed = true;
      }
    }
  });
  return changed;
}

/**
 * Apply an edit committed from `mountDataGrid` onto the active sheet, tracking newly
 * typed `=...` formulas, clearing overwritten formulas, and recalculating live when a
 * `CalcEngine` is available. Returns whether the active grid's displayed cells changed
 * from `edited` (e.g. a formula resolved to its calculated value).
 */
export function applyWorkbookGridEdit(
  sheets: Map<number, WorkbookSheetState>,
  sheetNames: readonly string[],
  activeIndex: number,
  edited: TableValue,
  change?: { deletedRow?: number },
  calc?: CalcEngine,
): boolean {
  const sheet = sheets.get(activeIndex);
  if (!sheet) return false;

  const prevRows = sheet.value.rows.slice();
  const prevFormulas = sheet.formulas.map((r) => r.slice());
  if (change?.deletedRow !== undefined) {
    prevRows.splice(change.deletedRow, 1);
    prevFormulas.splice(change.deletedRow, 1);
  }

  const width = edited.columns.length;
  const nextRows = edited.rows.map((row) => Array.from({ length: width }, (_, c) => row[c] ?? ''));
  const nextFormulas = Array.from({ length: nextRows.length }, (_, r) =>
    Array.from({ length: width }, (_, c) => {
      const typed = nextRows[r]![c]!;
      const prevShown = prevRows[r]?.[c] ?? '';
      if (isFormulaText(typed)) return typed.slice(1);
      if (typed !== prevShown) return null;
      return prevFormulas[r]?.[c] ?? null;
    }),
  );

  sheet.value = { columns: edited.columns.slice(), rows: nextRows };
  sheet.formulas = nextFormulas;

  if (!calc) return false;
  recalculateWorkbook(sheets, sheetNames, calc);
  for (let r = 0; r < sheet.value.rows.length; r++) {
    for (let c = 0; c < width; c++) {
      if (sheet.value.rows[r]![c] !== (edited.rows[r]?.[c] ?? '')) return true;
    }
  }
  return false;
}

/** Return `=FORMULA` for `(row, col)` on `sheet`, or `null` if the cell is a literal. */
export function formulaAtCell(
  sheet: WorkbookSheetState | undefined,
  row: number,
  col: number,
): string | null {
  const f = sheet?.formulas[row]?.[col];
  return f ? `=${f}` : null;
}

/** Package every worksheet in the workbook into a styled, multi-sheet `.xlsx` archive. */
export function buildWorkbookXlsxBytes(
  sheetNames: readonly string[],
  ensureSheet: (index: number) => WorkbookSheetState | undefined,
  fallbackName = 'Sheet1',
): Uint8Array {
  const count = Math.max(1, sheetNames.length);
  const out: XlsxSheet[] = [];
  for (let i = 0; i < count; i++) {
    const state = ensureSheet(i);
    if (!state) continue;
    const hasFormulas = sheetHasFormula(state);
    out.push({
      name: state.name || sheetNames[i] || fallbackName,
      rows: [state.value.columns, ...state.value.rows],
      ...(hasFormulas
        ? { formulas: [state.value.columns.map(() => null), ...state.formulas] }
        : {}),
      headerRow: true,
      freezeHeader: true,
      autoFitColumns: true,
      coerceStrings: true,
    });
  }
  return writeXlsxWorkbook(
    out.length > 0 ? out : [{ name: fallbackName, rows: [['']] }],
  );
}
