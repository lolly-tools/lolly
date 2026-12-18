// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly run design --document=<catalogue.json> --rows=<offers.csv|offers.xlsx>` (plan 377):
 * the items of the document's `$flow` grid, one per row of an Excel (.xlsx), CSV, or TSV
 * file whose first row lists the slots. The engine reads the table (`designFlowItemsFromTable`),
 * so a column that is not a slot is refused before anything is staged.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { designFlowItemsFromTable, detectDelimiter, parseDelimited, readXlsx } from '@lolly/engine';
import { refused, usageError } from './exit-codes.ts';

export async function readFlowRows(path: string, doc: unknown): Promise<Record<string, unknown>[]> {
  if (!path || path === '1' || path === 'true') throw usageError('--rows needs a file: write --rows=<rows.csv> or --rows=<rows.xlsx>.', 'MISSING_FLAG_VALUE');
  if (path === '-') throw usageError('--rows reads an Excel (.xlsx), CSV or TSV file, not stdin.', 'BAD_FLAG_VALUE');
  const abs = resolve(process.cwd(), path);
  if (/\.xlsx$/i.test(path)) {
    let raw: Buffer;
    try { raw = await readFile(abs); }
    catch (error) { throw usageError(`--rows: cannot read "${path}" (${(error as Error).message}).`, 'INPUT_UNREADABLE'); }
    try { return designFlowItemsFromTable(doc, readXlsx(new Uint8Array(raw)).rows); }
    catch (error) { throw refused(`--rows=${path}: ${(error as Error).message}`, 'AUTHORING_INVALID'); }
  }
  let text: string;
  try { text = await readFile(abs, 'utf8'); }
  catch (error) { throw usageError(`--rows: cannot read "${path}" (${(error as Error).message}).`, 'INPUT_UNREADABLE'); }
  // A spreadsheet's CSV export may start with a byte order mark.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try { return designFlowItemsFromTable(doc, parseDelimited(text, detectDelimiter(text))); }
  catch (error) { throw refused(`--rows=${path}: ${(error as Error).message}`, 'AUTHORING_INVALID'); }
}
