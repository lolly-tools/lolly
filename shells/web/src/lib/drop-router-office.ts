// SPDX-License-Identifier: MPL-2.0
/**
 * Office document (.docx / .xlsx / .csv / .tsv) drop, handoff, and table-tool routing.
 *
 * Kept in its own small module so `drop-router.ts` stays light and within its
 * maintainability budget while sharing the exact handoffs across the front-door drop
 * chooser, `#/assets`, `#/data`, and Doc Studio.
 */

import { openXlsx, readDataGrid, rowsToCsv } from '@lolly/engine';
import { choiceDialog, type DialogChoice } from '../components/confirm-dialog.ts';
import { t, tRaw } from '../i18n.ts';

export const DOCX_UPLOAD_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const XLSX_UPLOAD_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

let pendingDocxFile: File | null = null;

/** Stage a Word (.docx) file for Doc Studio to import on mount. */
export function setPendingDocxFile(file: File): void {
  pendingDocxFile = file;
}

/** True while a dropped or opened Word (.docx) file is waiting for Doc Studio. */
export function hasPendingDocxFile(): boolean {
  return pendingDocxFile !== null;
}

/** Consume the staged Word (.docx) file once when Doc Studio mounts. */
export function takePendingDocxFile(): File | null {
  const file = pendingDocxFile;
  pendingDocxFile = null;
  return file;
}

/** Derive a clean human title from an office filename. */
export function docxTitleFromFilename(filename: string): string {
  const stem = filename.replace(/\.docx$/i, '').trim();
  return stem || 'Untitled document';
}

/**
 * The drop-chooser routes offered for a single Word (.docx) file:
 *   1. Edit in Doc Studio (primary when Doc Studio is in the catalog)
 *   2. Open in Write
 *   3. Convert document…
 *   4. Add to your library
 */
export function docxDropChoices(has: (toolId: string) => boolean): DialogChoice[] {
  const hasDocStudio = has('doc-studio');
  const hasWrite = has('write');
  const choices: DialogChoice[] = [];
  if (hasDocStudio) {
    choices.push({ id: 'doc-studio', label: t('Edit in Doc Studio'), primary: true });
  }
  if (hasWrite) {
    choices.push({ id: 'write', label: t('Open in Write'), primary: !hasDocStudio });
  }
  choices.push({
    id: 'convert',
    label: t('Convert document…'),
    primary: !hasDocStudio && !hasWrite,
  });
  choices.push({ id: 'library', label: t('Add to your asset library') });
  return choices;
}

/** Hand a `.docx` file straight to Doc Studio with its filename seeded as the title. */
export function openDocxInDocStudio(
  file: File,
  seedTool: (toolId: string, values: Record<string, unknown>) => void,
  route: (hash: string) => void,
): void {
  setPendingDocxFile(file);
  seedTool('doc-studio', { docTitle: docxTitleFromFilename(file.name) });
  route('#/tool/doc-studio');
}

/** Extract Markdown from a `.docx` file and open Write seeded with the title and body. */
export async function openDocxInWrite(file: File, origin = 'Drop'): Promise<void> {
  const [{ docxToMarkdown }, { openTextHandoff }] = await Promise.all([
    import('./office-text.ts'),
    import('./text-handoff.ts'),
  ]);
  const { markdown } = await docxToMarkdown(new Uint8Array(await file.arrayBuffer()));
  const stem = docxTitleFromFilename(file.name);
  openTextHandoff(
    {
      text: markdown,
      language: 'markdown',
      source: { name: `${stem}.md`, format: 'md', origin },
    },
    'write',
  );
}

// ── Tabular data (.xlsx / .csv / .tsv) → table & chart tools ─────────────────

export interface OfficeGrid {
  columns: string[];
  rows: string[][];
  sheetName?: string;
}

export interface TableToolDestination {
  id: string;
  label: string;
  inputId: string;
  kind: 'table' | 'csv';
}

export const TABLE_TOOL_DESTINATIONS: readonly TableToolDestination[] = [
  { id: 'pricing-table', label: 'Pricing', inputId: 'data', kind: 'table' },
  { id: 'scorecard', label: 'Scorecard', inputId: 'criteria', kind: 'table' },
  { id: 'quote', label: 'Sales Quote', inputId: 'lines', kind: 'table' },
  { id: 'agenda', label: 'Agenda', inputId: 'sessions', kind: 'table' },
  { id: 'chart', label: 'Chart', inputId: 'data', kind: 'csv' },
];

/** Filter table/chart tool destinations down to those present in the active catalog. */
export function availableTableTools(
  has: (toolId: string) => boolean,
): TableToolDestination[] {
  return TABLE_TOOL_DESTINATIONS.filter((dest) => has(dest.id));
}

/** Build the `setPendingToolSeed` payload for a table or chart tool from a parsed grid. */
export function seedForTableTool(
  toolId: string,
  grid: OfficeGrid,
): Record<string, unknown> | null {
  const dest = TABLE_TOOL_DESTINATIONS.find((entry) => entry.id === toolId);
  if (!dest) return null;
  if (dest.kind === 'csv') {
    return { [dest.inputId]: rowsToCsv([grid.columns, ...grid.rows]) };
  }
  return { [dest.inputId]: { columns: grid.columns, rows: grid.rows } };
}

/** Normalise a raw 2-D string array (row 0 = headings) into `{ columns, rows }`. */
export function gridRowsToOfficeGrid(rawRows: readonly (readonly string[])[], sheetName?: string): OfficeGrid {
  const width = rawRows.reduce((max, row) => Math.max(max, row.length), 0);
  if (width === 0 || rawRows.length === 0) {
    return { columns: ['Column 1'], rows: [['']], ...(sheetName ? { sheetName } : {}) };
  }
  const head = rawRows[0] ?? [];
  const columns = Array.from({ length: width }, (_, i) => {
    const cell = (head[i] ?? '').trim();
    return cell || `Column ${i + 1}`;
  });
  const body = rawRows.slice(1).map((row) =>
    Array.from({ length: width }, (_, i) => String(row[i] ?? '')),
  );
  return {
    columns,
    rows: body.length > 0 ? body : [Array.from({ length: width }, () => '')],
    ...(sheetName ? { sheetName } : {}),
  };
}

/**
 * Decode an `.xlsx`, `.csv`, or `.tsv` byte buffer into `{ columns, rows }`.
 * When an `.xlsx` workbook has multiple worksheets, asks the user which sheet to import
 * (returning `null` if cancelled), or uses `explicitSheet` without prompting when given.
 */
export async function readOfficeTableInteractive(
  bytes: Uint8Array,
  filename: string,
  explicitSheet?: number | string,
): Promise<OfficeGrid | null> {
  const isXlsx =
    /\.xlsx$/i.test(filename) ||
    (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04);
  if (isXlsx) {
    const book = openXlsx(bytes);
    const sheets = book.sheets();
    let chosen: number | string | undefined = explicitSheet;
    if (chosen === undefined && sheets.length > 1) {
      const picked = await choiceDialog({
        title: t('Which sheet?'),
        message: tRaw('“{name}” has {n} worksheets. Pick one to import.', {
          name: filename,
          n: sheets.length,
        }),
        choices: sheets.map((s, idx) => ({
          id: String(s.index),
          label: s.name,
          primary: idx === 0,
        })),
      });
      if (picked == null) return null;
      chosen = Number(picked);
    }
    const [{ xlsxFormatter }, { xlsxRecalc }] = await Promise.all([
      import('../bridge/xlsx-numfmt.ts'),
      import('../bridge/gridcraft-calc.ts'),
    ]);
    const [formatCell, recalc] = await Promise.all([xlsxFormatter(), xlsxRecalc()]);
    const read = book.read({
      ...(chosen !== undefined ? { sheet: chosen } : {}),
      ...(formatCell ? { formatCell } : {}),
      ...(recalc ? { recalc, recalcWhen: 'missing' as const } : {}),
    });
    return gridRowsToOfficeGrid(read.rows, read.sheetName);
  }
  const kind = /\.tsv$/i.test(filename) ? 'tsv' : 'csv';
  const { grid } = readDataGrid(kind, bytes, {
    delimiter: kind === 'tsv' ? 'tab' : 'auto',
  });
  return gridRowsToOfficeGrid(grid);
}

/** Escape text for safe insertion into HTML table cells. */
function escapeCellHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Render an `OfficeGrid` as clean semantic HTML `<table>` markup for Doc Studio (TipTap). */
export function officeGridToHtmlTable(grid: OfficeGrid): string {
  const ths = grid.columns.map((col) => `<th><p>${escapeCellHtml(col)}</p></th>`).join('');
  const trs = grid.rows
    .map((row) => {
      const tds = grid.columns
        .map((_, idx) => `<td><p>${escapeCellHtml(row[idx] ?? '')}</p></td>`)
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');
  return `<table data-border="grid" data-pad="normal"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}
