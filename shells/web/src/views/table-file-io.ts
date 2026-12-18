// SPDX-License-Identifier: MPL-2.0
/**
 * Excel (.xlsx) and CSV/TSV file import, drag-and-drop, and export for every `table` input.
 *
 * Extracted from `views/tool-inputs.ts` so `tool-inputs.ts` stays strictly within its
 * hotspot budget while every sidebar table, floating table, and `table-workbench` modal
 * shares one multi-sheet `.xlsx` / `.csv` pipeline.
 */

import type { HostV1 } from '@lolly-tools/core/host-v1';
import { rowsToCsv, writeXlsxWorkbook, type TableValue } from '@lolly/engine';
import type { InputModelItem } from '../../../../engine/src/inputs.ts';
import { tableMapping } from '../../../../engine/src/table-edit.ts';
import { announce } from '../a11y.ts';
import { choiceDialog } from '../components/confirm-dialog.ts';
import { t, tRaw } from '../i18n.ts';
import { isFileDrag } from '../lib/drop-early.ts';
import { XLSX_UPLOAD_MIME, readOfficeTableInteractive } from '../lib/drop-router-office.ts';
import { parseInputTable } from './block-table.ts';

export const TABLE_FILE_ACCEPT =
  '.xlsx,.csv,.tsv,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const TABLE_DROP_FILE_RE = /\.(xlsx|csv|tsv)$/i;
const TABLE_DROP_MIME_RE =
  /^(?:text\/(?:csv|tab-separated-values)|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet)$/i;

export function isSupportedTableFile(file: { name: string; type: string }): boolean {
  return TABLE_DROP_FILE_RE.test(file.name) || TABLE_DROP_MIME_RE.test(file.type);
}

function tableToTsv(table: TableValue): string {
  const cleanCell = (s: string): string => s.replace(/[\t\r\n]+/g, ' ');
  return [table.columns, ...table.rows]
    .map((row) => row.map((cell) => cleanCell(cell ?? '')).join('\t'))
    .join('\n');
}

/**
 * Parse an `.xlsx`, `.csv`, or `.tsv` `File` into a `TableValue`.
 * Prompts with a worksheet chooser when an `.xlsx` workbook has multiple sheets
 * (unless `opts.sheet` is specified). Returns `null` when the user cancels the chooser.
 */
export async function importTableFromFile(
  file: File,
  opts: { input?: InputModelItem; sheet?: number | string } = {},
): Promise<TableValue | null> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const grid = await readOfficeTableInteractive(bytes, file.name, opts.sheet);
  if (!grid) return null;
  let table: TableValue = { columns: grid.columns, rows: grid.rows };
  if (opts.input?.type === 'blocks') {
    const mapped = parseInputTable(tableToTsv(table), opts.input);
    if (!mapped) {
      throw new Error(t('The columns in that file do not match this table.'));
    }
    return mapped;
  }
  if (opts.input?.tableEditor) {
    const mapped = tableMapping(table, opts.input.tableEditor);
    if (!mapped.issues.length) {
      table = { columns: mapped.columns, rows: table.rows };
    }
  }
  return table;
}

function sanitizeExportBaseName(label: string): string {
  const cleaned = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'table';
}

/** Build a ready-to-save `.xlsx` or `.csv` `Blob` and filename from any `TableValue`. */
export function buildTableExportPayload(
  table: TableValue,
  format: 'xlsx' | 'csv',
  label = 'Table',
): { blob: Blob; filename: string } {
  const stem = sanitizeExportBaseName(label);
  const rows = [table.columns, ...table.rows];
  if (format === 'xlsx') {
    const sheetTitle = label.trim().slice(0, 31) || 'Table';
    const bytes = writeXlsxWorkbook([
      {
        name: sheetTitle,
        rows,
        headerRow: true,
        freezeHeader: true,
        autoFitColumns: true,
        coerceStrings: true,
      },
    ]);
    return {
      blob: new Blob([bytes as BlobPart], { type: XLSX_UPLOAD_MIME }),
      filename: `${stem}.xlsx`,
    };
  }
  const csv = rowsToCsv(rows);
  return {
    blob: new Blob([csv], { type: 'text/csv' }),
    filename: `${stem}.csv`,
  };
}

/** Ask whether to export as `.xlsx` or `.csv` (unless `explicitFormat` is given) and trigger download. */
export async function exportTableInteractive(
  table: TableValue,
  label: string,
  host?: Pick<HostV1, 'export'>,
  explicitFormat?: 'xlsx' | 'csv',
): Promise<boolean> {
  let format = explicitFormat;
  if (!format) {
    const picked = await choiceDialog({
      title: t('Export table'),
      message: tRaw('Choose a format for “{name}”.', { name: label || 'Table' }),
      choices: [
        { id: 'xlsx', label: t('Excel (.xlsx)'), primary: true },
        { id: 'csv', label: t('CSV (.csv)') },
      ],
    });
    if (picked !== 'xlsx' && picked !== 'csv') return false;
    format = picked;
  }
  const { blob, filename } = buildTableExportPayload(table, format, label);
  if (host?.export?.download) {
    await host.export.download(blob, filename);
  }
  announce(tRaw('Exported {name}.', { name: filename }));
  return true;
}

export interface WireTableFileIoOptions {
  host: Pick<HostV1, 'export'>;
  read: () => TableValue;
  commit: (next: TableValue) => void;
  input: () => InputModelItem;
}

/**
 * Wire clipboard replace (`[data-table-paste]`), `.xlsx`/`.csv` file import (`[data-table-import]`),
 * `.xlsx`/`.csv` export (`[data-table-export]`), and drag-and-drop onto a `.table-input` element.
 */
export function wireTableFileIo(wrap: HTMLElement, opts: WireTableFileIoOptions): void {
  wrap.querySelector('[data-table-paste]')?.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      const parsed = parseInputTable(text, opts.input());
      if (parsed) {
        opts.commit(parsed);
        announce(`Table replaced: ${parsed.rows.length} rows, ${parsed.columns.length} columns`);
      } else {
        announce('No table on the clipboard - copy cells from your spreadsheet first');
      }
    } catch {
      announce('Clipboard unavailable - click a cell and paste instead');
    }
  });

  const fileInput = wrap.querySelector<HTMLInputElement>('[data-table-file]');
  const runImport = async (file: File): Promise<void> => {
    try {
      const imported = await importTableFromFile(file, { input: opts.input() });
      if (!imported) return;
      opts.commit(imported);
      announce(
        tRaw('Table imported: {rows} rows, {cols} columns.', {
          rows: imported.rows.length,
          cols: imported.columns.length,
        }),
      );
    } catch (err) {
      announce((err as Error)?.message || t('Could not import that table file.'), { assertive: true });
    }
  };

  wrap.querySelector('[data-table-import]')?.addEventListener('click', () => {
    fileInput?.click();
  });
  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) void runImport(file);
  });

  wrap.querySelectorAll<HTMLButtonElement>('[data-table-export]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rawFmt = btn.dataset.tableExport;
      const explicit = rawFmt === 'xlsx' || rawFmt === 'csv' ? rawFmt : undefined;
      const label = opts.input().label || opts.input().id || 'Table';
      void exportTableInteractive(opts.read(), label, opts.host, explicit).catch((err: unknown) => {
        announce((err as Error)?.message || t('Could not export that table.'), { assertive: true });
      });
    });
  });

  let dragDepth = 0;
  wrap.addEventListener('dragenter', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepth++;
    wrap.classList.add('is-file-drag');
  });
  wrap.addEventListener('dragover', (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });
  wrap.addEventListener('dragleave', (e) => {
    if (!isFileDrag(e)) return;
    if (--dragDepth <= 0) {
      dragDepth = 0;
      wrap.classList.remove('is-file-drag');
    }
  });
  wrap.addEventListener('drop', (e) => {
    if (!isFileDrag(e)) return;
    const files = [...(e.dataTransfer?.files ?? [])];
    const match = files.find(isSupportedTableFile);
    dragDepth = 0;
    wrap.classList.remove('is-file-drag');
    if (!match) return;
    e.preventDefault();
    e.stopPropagation();
    void runImport(match);
  });
}
