// SPDX-License-Identifier: MPL-2.0
/**
 * Pure tabular connectors (`csv`, `xlsx`, `google-sheets`, `airtable`), column mapping,
 * deterministic snapshot hashing (`lolly/tabular-snapshot-v1`), key/position snapshot
 * diffing, and Google Sheets / Airtable read and writeback request builders.
 *
 * Platform-agnostic: pure TypeScript only, with zero DOM, filesystem, or network calls.
 */

import {
  parseDataSourceDescriptorV1,
  type DataSourceDescriptorV1,
  type DataSourceKindV1,
  type TabularColumnMappingV1,
} from '@lolly-tools/core/campaign-bom-v1';
import { detectDelimiter, parseDelimited } from './batch.ts';
import type { ExpandedCampaignBomPlan, PlannedBomCell } from './campaign-bom.ts';
import { canonicalJson } from './canonical-json.ts';
import { listXlsxSheets, readXlsx } from './xlsx-import.ts';
import { colLetters } from './xlsx-write.ts';

export const TABULAR_SNAPSHOT_FORMAT = 'lolly/tabular-snapshot-v1' as const;
const MAX_WRITEBACK_COL_INDEX = 701; // Column ZZ (0-based: 26 * 26 + 25 = 701)
const te = new TextEncoder();

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

function sha256HexSync(bytes: Uint8Array): string {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const length = bytes.length;
  const padded = new Uint8Array(Math.ceil((length + 9) / 64) * 64);
  padded.set(bytes);
  padded[length] = 0x80;
  const bits = length * 8;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bits / 0x100000000));
  view.setUint32(padded.length - 4, bits >>> 0);
  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!];
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0; h[1] = (h[1]! + b) >>> 0; h[2] = (h[2]! + c) >>> 0; h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0; h[5] = (h[5]! + f) >>> 0; h[6] = (h[6]! + g) >>> 0; h[7] = (h[7]! + hh) >>> 0;
  }
  return Array.from(h, (val) => val.toString(16).padStart(8, '0')).join('');
}

export interface TabularRowRecordV1 {
  key: string;
  rowIndex: number;
  sourceRef: string;
  cells: Record<string, string>;
  mapped: Record<string, unknown>;
}

export interface TabularSnapshotV1 {
  schema: typeof TABULAR_SNAPSHOT_FORMAT;
  sourceKind: DataSourceKindV1;
  sourceId: string;
  headers: string[];
  keyColumn?: string;
  rows: TabularRowRecordV1[];
  sha256: string;
}

export interface AirtableRecordV1 {
  id: string;
  createdTime?: string;
  fields: Record<string, unknown>;
}

export interface TabularCellChangeV1 {
  before: string;
  after: string;
}

export interface TabularRowDiffV1 {
  key: string;
  prevRowIndex: number;
  nextRowIndex: number;
  sourceRef: string;
  changes: Record<string, TabularCellChangeV1>;
}

export interface TabularSnapshotDiffV1 {
  changed: boolean;
  prevSha256: string;
  nextSha256: string;
  matchedBy: 'key' | 'position';
  addedRows: TabularRowRecordV1[];
  removedRows: TabularRowRecordV1[];
  modifiedRows: TabularRowDiffV1[];
  staleCellCoordinates: string[];
}

export type SnapshotDiffBomPlans =
  | ExpandedCampaignBomPlan
  | readonly [ExpandedCampaignBomPlan | undefined, ExpandedCampaignBomPlan | undefined]
  | { prev?: ExpandedCampaignBomPlan; next?: ExpandedCampaignBomPlan };

export interface TabularHttpRequest {
  method: 'GET' | 'POST' | 'PATCH';
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface GoogleSheetsAuth {
  accessToken?: string;
  apiKey?: string;
}

export interface AirtableAuth {
  token: string;
  offset?: string;
}

export interface TabularWritebackUpdate {
  rowKey?: string;
  rowIndex?: number;
  sourceRef?: string;
  status?: string;
  url?: string;
  fields?: Record<string, string>;
}

export interface BuildGridSnapshotOptions {
  sourceKind: DataSourceKindV1;
  sourceId: string;
  desc?: Partial<DataSourceDescriptorV1>;
  sheetName?: string;
  startRow?: number;
  startCol?: number;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function sanitizeRowSlug(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

function effectiveMapping(desc?: Partial<DataSourceDescriptorV1>): TabularColumnMappingV1 {
  return {
    ...(desc?.mapping ?? {}),
    ...(desc?.keyColumn ? { keyColumn: desc.keyColumn } : {}),
    ...(desc?.statusWritebackColumn ? { statusWritebackColumn: desc.statusWritebackColumn } : {}),
    ...(desc?.urlWritebackColumn ? { urlWritebackColumn: desc.urlWritebackColumn } : {}),
  };
}

function mapCellsToBomRow(
  cells: Readonly<Record<string, string>>,
  mapping: TabularColumnMappingV1,
  fallbackId?: string,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(cells)) {
    if (v !== '') out[k] = v;
  }
  const setFrom = (targetKey: string, colName: string | undefined): void => {
    if (!colName) return;
    const rawVal = cells[colName];
    if (rawVal !== undefined && rawVal.trim() !== '') {
      out[targetKey] = rawVal.trim();
    }
  };
  setFrom('id', mapping.keyColumn);
  if (out.id === undefined && fallbackId) out.id = fallbackId;
  setFrom('locale', mapping.localeColumn);
  if (mapping.dirColumn) {
    const d = cells[mapping.dirColumn]?.trim().toLowerCase();
    if (d === 'ltr' || d === 'rtl') out.dir = d;
  }
  setFrom('colourway', mapping.colourwayColumn);
  setFrom('publishAt', mapping.publishAtColumn);
  setFrom('embargoUntil', mapping.embargoUntilColumn);
  setFrom('expiresAt', mapping.expiresAtColumn);
  setFrom('channel', mapping.channelColumn);
  if (mapping.fieldColumns) {
    for (const [fieldId, colName] of Object.entries(mapping.fieldColumns)) {
      const val = cells[colName];
      if (val !== undefined && val !== '') out[fieldId] = val;
    }
  }
  return out;
}

function finalizeSnapshot(
  sourceKind: DataSourceKindV1,
  sourceId: string,
  headers: string[],
  keyColumn: string | undefined,
  rows: TabularRowRecordV1[],
): TabularSnapshotV1 {
  const unsigned = {
    schema: TABULAR_SNAPSHOT_FORMAT,
    sourceKind,
    sourceId,
    headers,
    ...(keyColumn !== undefined ? { keyColumn } : {}),
    rows,
  };
  const sha256 = sha256HexSync(te.encode(canonicalJson(unsigned)));
  return { ...unsigned, sha256 };
}

function formatSheetPrefix(sheetName: string | undefined): string {
  if (!sheetName) return '';
  if (/^[A-Za-z0-9_]+$/.test(sheetName)) return `${sheetName}!`;
  return `'${sheetName.replace(/'/g, "''")}'!`;
}

function lettersToColIndex(letters: string): number {
  let idx = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    const code = up.charCodeAt(i);
    if (code < 65 || code > 90) throw new Error(`Invalid A1 column letters "${letters}".`);
    idx = idx * 26 + (code - 64);
  }
  return idx - 1;
}

function parseA1RangeStart(rangeStr: string | undefined, fallbackSheet?: string): {
  sheetName?: string;
  startCol: number;
  startRow: number;
} {
  const raw = (rangeStr ?? '').trim();
  if (!raw) {
    return { ...(fallbackSheet ? { sheetName: fallbackSheet } : {}), startCol: 0, startRow: 1 };
  }
  const bangIdx = raw.lastIndexOf('!');
  let sheetPart: string | undefined;
  let cellPart = raw;
  if (bangIdx >= 0) {
    const rawSheet = raw.slice(0, bangIdx).trim();
    sheetPart = rawSheet.startsWith("'") && rawSheet.endsWith("'") && rawSheet.length >= 2
      ? rawSheet.slice(1, -1).replace(/''/g, "'")
      : rawSheet;
    cellPart = raw.slice(bangIdx + 1).trim();
  } else if (!/^[A-Za-z]{1,3}\d*(?::[A-Za-z]{1,3}\d*)?$/.test(raw)) {
    return { sheetName: raw.replace(/^'|'$/g, '').replace(/''/g, "'"), startCol: 0, startRow: 1 };
  }
  const startToken = cellPart.split(':')[0]?.trim() ?? '';
  const m = /^\$?([A-Za-z]{1,3})?\$?(\d+)?$/.exec(startToken);
  const startCol = m?.[1] ? lettersToColIndex(m[1]) : 0;
  const startRow = m?.[2] ? Math.max(1, Number.parseInt(m[2], 10)) : 1;
  const sheetName = sheetPart ?? fallbackSheet;
  return { ...(sheetName ? { sheetName } : {}), startCol, startRow };
}

export function buildTabularSnapshotFromGrid(
  grid: readonly (readonly string[])[],
  opts: BuildGridSnapshotOptions,
): TabularSnapshotV1 {
  const mapping = effectiveMapping(opts.desc);
  const startRow = opts.startRow ?? 1;
  const startCol = opts.startCol ?? 0;

  let headerGridIdx = -1;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i]!.some((c) => String(c ?? '').trim().length > 0)) {
      headerGridIdx = i;
      break;
    }
  }
  if (headerGridIdx < 0) {
    return finalizeSnapshot(opts.sourceKind, opts.sourceId, [], mapping.keyColumn, []);
  }

  const rawHeaders = grid[headerGridIdx]!.map((h) => String(h ?? '').trim());
  const headers = rawHeaders.filter((h) => h.length > 0);
  const keyColumn = mapping.keyColumn ?? (headers.includes('id') ? 'id' : undefined);
  const rows: TabularRowRecordV1[] = [];

  for (let gIdx = headerGridIdx + 1; gIdx < grid.length; gIdx++) {
    const rawRow = grid[gIdx]!;
    if (!rawRow.some((c) => String(c ?? '').trim().length > 0)) continue;
    const cells: Record<string, string> = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      const colName = rawHeaders[c];
      if (!colName) continue;
      cells[colName] = String(rawRow[c] ?? '');
    }
    const rowIndex = rows.length;
    const sheetRowNum = startRow + gIdx;
    const sourceRef = opts.sourceKind === 'google-sheets'
      ? `${formatSheetPrefix(opts.sheetName)}${colLetters(startCol)}${sheetRowNum}`
      : opts.sourceKind === 'xlsx'
        ? `${opts.sheetName ?? 'Sheet1'}!${sheetRowNum}`
        : `row:${sheetRowNum}`;
    const key = keyColumn !== undefined
      ? (cells[keyColumn] ?? '').trim()
      : `row-${rowIndex + 1}`;
    const mapped = mapCellsToBomRow(cells, { ...mapping, ...(keyColumn ? { keyColumn } : {}) });
    rows.push({ key, rowIndex, sourceRef, cells, mapped });
  }

  return finalizeSnapshot(opts.sourceKind, opts.sourceId, headers, keyColumn, rows);
}

export function buildTabularSnapshotFromCsv(
  text: string,
  desc: Partial<DataSourceDescriptorV1> = { kind: 'csv' },
): TabularSnapshotV1 {
  const delim = desc.delimiter ?? detectDelimiter(text);
  const grid = parseDelimited(text, delim);
  const sourceId = desc.path ?? desc.label ?? 'csv';
  return buildTabularSnapshotFromGrid(grid, {
    sourceKind: 'csv',
    sourceId,
    desc,
  });
}

export function buildTabularSnapshotFromXlsx(
  bytes: Uint8Array,
  desc: Partial<DataSourceDescriptorV1> = { kind: 'xlsx' },
): TabularSnapshotV1 {
  const sheetNames = listXlsxSheets(bytes).map((s) => s.name);
  let resolvedSheetName = sheetNames[0] ?? 'Sheet1';
  if (typeof desc.sheet === 'number') {
    resolvedSheetName = sheetNames[desc.sheet] ?? `Sheet${desc.sheet + 1}`;
  } else if (typeof desc.sheet === 'string' && desc.sheet.trim()) {
    resolvedSheetName = desc.sheet.trim();
  }
  const sheetOpt = desc.sheet === undefined ? {} : { sheet: desc.sheet };
  const parsed = readXlsx(bytes, sheetOpt);
  const baseId = desc.path ?? desc.label ?? 'workbook.xlsx';
  return buildTabularSnapshotFromGrid(parsed.rows, {
    sourceKind: 'xlsx',
    sourceId: `${baseId}#${resolvedSheetName}`,
    desc,
    sheetName: resolvedSheetName,
  });
}

function stringifyAirtableFieldValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val.map((item) => {
      if (isPlainObject(item) && typeof item.url === 'string') return item.url;
      if (isPlainObject(item) && typeof item.name === 'string') return item.name;
      return stringifyAirtableFieldValue(item);
    }).filter((s) => s.length > 0).join(', ');
  }
  return JSON.stringify(val);
}

export function buildTabularSnapshotFromAirtableRecords(
  records: readonly AirtableRecordV1[],
  desc: DataSourceDescriptorV1,
): TabularSnapshotV1 {
  const validated = parseDataSourceDescriptorV1(desc);
  if (validated.kind !== 'airtable') {
    throw new Error(`Expected kind "airtable", got "${validated.kind}".`);
  }
  const mapping = effectiveMapping(validated);
  const headerSet = new Set<string>();
  for (const rec of records) {
    for (const k of Object.keys(rec.fields ?? {})) headerSet.add(k);
  }
  for (const col of [mapping.keyColumn, mapping.statusWritebackColumn, mapping.urlWritebackColumn]) {
    if (col) headerSet.add(col);
  }
  const headers = [...headerSet];
  const keyColumn = mapping.keyColumn ?? (headers.includes('id') ? 'id' : undefined);
  const rows: TabularRowRecordV1[] = records.map((rec, rowIndex) => {
    if (!rec.id || typeof rec.id !== 'string') {
      throw new Error(`Airtable record at index ${rowIndex} is missing a string id.`);
    }
    const cells: Record<string, string> = {};
    for (const h of headers) {
      cells[h] = stringifyAirtableFieldValue(rec.fields?.[h]);
    }
    const key = keyColumn !== undefined
      ? (cells[keyColumn] ?? '').trim()
      : rec.id;
    const mapped = mapCellsToBomRow(
      cells,
      { ...mapping, ...(keyColumn ? { keyColumn } : {}) },
      keyColumn === undefined ? rec.id : undefined,
    );
    return {
      key,
      rowIndex,
      sourceRef: rec.id,
      cells,
      mapped,
    };
  });
  const sourceId = `${validated.baseId}/${validated.table}${validated.view ? `@${validated.view}` : ''}`;
  return finalizeSnapshot('airtable', sourceId, headers, keyColumn, rows);
}

export function applyColumnMappingToRows(
  snapshot: TabularSnapshotV1,
  mappingOverride?: TabularColumnMappingV1,
): Array<Record<string, unknown>> {
  if (!mappingOverride) {
    return snapshot.rows.map((r) => structuredClone(r.mapped));
  }
  const keyColumn = mappingOverride.keyColumn ?? snapshot.keyColumn;
  return snapshot.rows.map((r) => mapCellsToBomRow(
    r.cells,
    { ...mappingOverride, ...(keyColumn ? { keyColumn } : {}) },
    snapshot.sourceKind === 'airtable' && keyColumn === undefined ? r.sourceRef : undefined,
  ));
}

function normalizeDiffPlans(bomPlans?: SnapshotDiffBomPlans): {
  prevPlan?: ExpandedCampaignBomPlan;
  nextPlan?: ExpandedCampaignBomPlan;
} {
  if (!bomPlans) return {};
  if (Array.isArray(bomPlans)) {
    return {
      ...(bomPlans[0] ? { prevPlan: bomPlans[0] } : {}),
      ...(bomPlans[1] ? { nextPlan: bomPlans[1] } : {}),
    };
  }
  if ('cells' in bomPlans && Array.isArray((bomPlans as ExpandedCampaignBomPlan).cells)) {
    return { nextPlan: bomPlans as ExpandedCampaignBomPlan };
  }
  const pair = bomPlans as { prev?: ExpandedCampaignBomPlan; next?: ExpandedCampaignBomPlan };
  return {
    ...(pair.prev ? { prevPlan: pair.prev } : {}),
    ...(pair.next ? { nextPlan: pair.next } : {}),
  };
}

function collectStaleCells(
  matchedBy: 'key' | 'position',
  addedRows: readonly TabularRowRecordV1[],
  removedRows: readonly TabularRowRecordV1[],
  modifiedRows: readonly TabularRowDiffV1[],
  plans: { prevPlan?: ExpandedCampaignBomPlan; nextPlan?: ExpandedCampaignBomPlan },
): string[] {
  const { prevPlan, nextPlan } = plans;
  if (!prevPlan && !nextPlan) return [];

  const stale = new Set<string>();
  const prevChangedIdx = new Set<number>([
    ...removedRows.map((r) => r.rowIndex),
    ...modifiedRows.map((m) => m.prevRowIndex),
  ]);
  const nextChangedIdx = new Set<number>([
    ...addedRows.map((r) => r.rowIndex),
    ...modifiedRows.map((m) => m.nextRowIndex),
  ]);
  const changedSlugs = new Set<string>();
  if (matchedBy === 'key') {
    for (const k of [
      ...addedRows.map((r) => r.key),
      ...removedRows.map((r) => r.key),
      ...modifiedRows.map((m) => m.key),
    ]) {
      if (k) changedSlugs.add(sanitizeRowSlug(k));
    }
  }

  const matchesPlanCell = (cell: PlannedBomCell, idxSet: ReadonlySet<number>): boolean =>
    idxSet.has(cell.rowIndex) || (matchedBy === 'key' && changedSlugs.has(cell.rowId));

  if (prevPlan) {
    for (const cell of prevPlan.cells) {
      if (matchesPlanCell(cell, prevChangedIdx)) stale.add(cell.cellCoordinate);
    }
  }
  if (nextPlan) {
    const fallbackIdx = !prevPlan ? new Set([...nextChangedIdx, ...prevChangedIdx]) : nextChangedIdx;
    for (const cell of nextPlan.cells) {
      if (matchesPlanCell(cell, fallbackIdx)) stale.add(cell.cellCoordinate);
    }
  }
  if (prevPlan && nextPlan) {
    const prevByCoord = new Map(prevPlan.cells.map((c) => [c.cellCoordinate, c]));
    const nextByCoord = new Map(nextPlan.cells.map((c) => [c.cellCoordinate, c]));
    for (const [coord] of prevByCoord) {
      if (!nextByCoord.has(coord)) stale.add(coord);
    }
    for (const [coord, nextCell] of nextByCoord) {
      const prevCell = prevByCoord.get(coord);
      if (!prevCell || prevCell.fingerprint !== nextCell.fingerprint) {
        stale.add(coord);
      }
    }
  }
  return [...stale];
}

function hasUniqueNonEmptyKeys(rows: readonly TabularRowRecordV1[]): boolean {
  const seen = new Set<string>();
  for (const r of rows) {
    if (!r.key || seen.has(r.key)) return false;
    seen.add(r.key);
  }
  return true;
}

function diffRowCells(
  prevRow: TabularRowRecordV1,
  nextRow: TabularRowRecordV1,
  allColumns: readonly string[],
): Record<string, TabularCellChangeV1> {
  const changes: Record<string, TabularCellChangeV1> = {};
  for (const col of allColumns) {
    const before = prevRow.cells[col] ?? '';
    const after = nextRow.cells[col] ?? '';
    if (before !== after) changes[col] = { before, after };
  }
  return changes;
}

export function diffTabularSnapshots(
  prev: TabularSnapshotV1,
  next: TabularSnapshotV1,
  bomPlans?: SnapshotDiffBomPlans,
): TabularSnapshotDiffV1 {
  const canMatchByKey =
    ((Boolean(prev.keyColumn) && prev.keyColumn === next.keyColumn)
      || (!prev.keyColumn && !next.keyColumn && prev.sourceKind === 'airtable' && next.sourceKind === 'airtable'))
    && hasUniqueNonEmptyKeys(prev.rows)
    && hasUniqueNonEmptyKeys(next.rows);

  const matchedBy: 'key' | 'position' = canMatchByKey ? 'key' : 'position';
  const allColumns = [...new Set([
    ...prev.headers,
    ...next.headers,
    ...prev.rows.flatMap((r) => Object.keys(r.cells)),
    ...next.rows.flatMap((r) => Object.keys(r.cells)),
  ])];

  const addedRows: TabularRowRecordV1[] = [];
  const removedRows: TabularRowRecordV1[] = [];
  const modifiedRows: TabularRowDiffV1[] = [];

  if (matchedBy === 'key') {
    const prevByKey = new Map(prev.rows.map((r) => [r.key, r]));
    const nextByKey = new Map(next.rows.map((r) => [r.key, r]));
    for (const pRow of prev.rows) {
      if (!nextByKey.has(pRow.key)) removedRows.push(pRow);
    }
    for (const nRow of next.rows) {
      const pRow = prevByKey.get(nRow.key);
      if (!pRow) {
        addedRows.push(nRow);
      } else {
        const changes = diffRowCells(pRow, nRow, allColumns);
        if (Object.keys(changes).length > 0) {
          modifiedRows.push({
            key: nRow.key,
            prevRowIndex: pRow.rowIndex,
            nextRowIndex: nRow.rowIndex,
            sourceRef: nRow.sourceRef,
            changes,
          });
        }
      }
    }
  } else {
    const commonLen = Math.min(prev.rows.length, next.rows.length);
    for (let i = 0; i < commonLen; i++) {
      const pRow = prev.rows[i]!;
      const nRow = next.rows[i]!;
      const changes = diffRowCells(pRow, nRow, allColumns);
      if (Object.keys(changes).length > 0) {
        modifiedRows.push({
          key: nRow.key || `row-${i + 1}`,
          prevRowIndex: i,
          nextRowIndex: i,
          sourceRef: nRow.sourceRef,
          changes,
        });
      }
    }
    for (let i = commonLen; i < prev.rows.length; i++) removedRows.push(prev.rows[i]!);
    for (let i = commonLen; i < next.rows.length; i++) addedRows.push(next.rows[i]!);
  }

  const staleCellCoordinates = collectStaleCells(
    matchedBy,
    addedRows,
    removedRows,
    modifiedRows,
    normalizeDiffPlans(bomPlans),
  );
  const changed =
    addedRows.length > 0
    || removedRows.length > 0
    || modifiedRows.length > 0
    || staleCellCoordinates.length > 0;

  return {
    changed,
    prevSha256: prev.sha256,
    nextSha256: next.sha256,
    matchedBy,
    addedRows,
    removedRows,
    modifiedRows,
    staleCellCoordinates,
  };
}

export function buildGoogleSheetsReadRequest(
  desc: DataSourceDescriptorV1,
  auth: GoogleSheetsAuth,
): TabularHttpRequest {
  const validated = parseDataSourceDescriptorV1(desc);
  if (validated.kind !== 'google-sheets' || !validated.spreadsheetId) {
    throw new Error('Google Sheets read request requires a google-sheets descriptor with spreadsheetId.');
  }
  const token = auth.accessToken?.trim();
  const apiKey = auth.apiKey?.trim();
  if (!token && !apiKey) {
    throw new Error('Google Sheets read request requires an OAuth accessToken or an apiKey.');
  }
  const range = validated.range
    ?? (typeof validated.sheet === 'string' && validated.sheet.trim() ? validated.sheet.trim() : 'A1:ZZ1000');
  const params = new URLSearchParams({
    majorDimension: 'ROWS',
    valueRenderOption: 'FORMATTED_VALUE',
  });
  if (!token && apiKey) params.set('key', apiKey);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(validated.spreadsheetId)}/values/${encodeURIComponent(range)}?${params.toString()}`;
  return {
    method: 'GET',
    url,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
}

export function parseGoogleSheetsValuesResponse(
  json: unknown,
  desc: DataSourceDescriptorV1,
): TabularSnapshotV1 {
  const validated = parseDataSourceDescriptorV1(desc);
  if (validated.kind !== 'google-sheets' || !validated.spreadsheetId) {
    throw new Error('Expected a google-sheets descriptor.');
  }
  if (!isPlainObject(json)) {
    throw new Error('Invalid Google Sheets Values API response: expected a JSON object.');
  }
  const fallbackSheet = typeof validated.sheet === 'string' ? validated.sheet : undefined;
  const rangeStr = typeof json.range === 'string' ? json.range : validated.range;
  const { sheetName, startCol, startRow } = parseA1RangeStart(rangeStr, fallbackSheet);
  const rawValues = Array.isArray(json.values) ? json.values : [];
  const grid: string[][] = rawValues.map((row) =>
    Array.isArray(row) ? row.map((c) => (c === null || c === undefined ? '' : String(c))) : [],
  );
  const rangeTag = rangeStr ?? sheetName ?? 'Sheet1';
  return buildTabularSnapshotFromGrid(grid, {
    sourceKind: 'google-sheets',
    sourceId: `${validated.spreadsheetId}:${rangeTag}`,
    desc: validated,
    ...(sheetName ? { sheetName } : {}),
    startRow,
    startCol,
  });
}

function findSnapshotRowForUpdate(
  snapshot: TabularSnapshotV1,
  update: TabularWritebackUpdate,
): TabularRowRecordV1 | undefined {
  if (update.sourceRef) {
    const byRef = snapshot.rows.find((r) => r.sourceRef === update.sourceRef);
    if (byRef) return byRef;
  }
  if (update.rowKey !== undefined) {
    const exact = snapshot.rows.find((r) => r.key === update.rowKey);
    if (exact) return exact;
    const slug = sanitizeRowSlug(update.rowKey);
    const bySlug = snapshot.rows.find((r) => sanitizeRowSlug(r.key) === slug);
    if (bySlug) return bySlug;
  }
  if (update.rowIndex !== undefined) {
    return snapshot.rows.find((r) => r.rowIndex === update.rowIndex);
  }
  return undefined;
}

function resolveSheetColLetters(
  colName: string,
  headers: readonly string[],
  startCol: number,
): string {
  const idx = headers.indexOf(colName);
  if (idx >= 0) {
    const targetIdx = startCol + idx;
    if (targetIdx > MAX_WRITEBACK_COL_INDEX) {
      throw new Error(`Writeback column "${colName}" exceeds maximum supported column ZZ.`);
    }
    return colLetters(targetIdx);
  }
  if (/^[A-Z]{1,2}$/.test(colName)) return colName;
  throw new Error(`Writeback column "${colName}" was not found in snapshot headers.`);
}

export function buildGoogleSheetsWritebackRequest(
  desc: DataSourceDescriptorV1,
  snapshot: TabularSnapshotV1,
  updates: readonly TabularWritebackUpdate[],
  auth: GoogleSheetsAuth,
): TabularHttpRequest {
  const validated = parseDataSourceDescriptorV1(desc);
  if (validated.kind !== 'google-sheets' || !validated.spreadsheetId) {
    throw new Error('Google Sheets writeback requires a google-sheets descriptor with spreadsheetId.');
  }
  const token = auth.accessToken?.trim();
  if (!token) {
    throw new Error('Google Sheets writeback requires an OAuth accessToken (API keys are read-only).');
  }
  const mapping = effectiveMapping(validated);
  const statusCol = mapping.statusWritebackColumn;
  const urlCol = mapping.urlWritebackColumn;
  if (!statusCol && !urlCol && updates.every((u) => !u.fields || Object.keys(u.fields).length === 0)) {
    throw new Error('Configure statusWritebackColumn or urlWritebackColumn before running Google Sheets writeback.');
  }

  const data: Array<{ range: string; majorDimension: 'ROWS'; values: string[][] }> = [];
  for (const upd of updates) {
    const row = findSnapshotRowForUpdate(snapshot, upd);
    if (!row) throw new Error(`Cannot match writeback update to a snapshot row (${upd.rowKey ?? upd.sourceRef ?? upd.rowIndex}).`);
    const parsedRef = parseA1RangeStart(row.sourceRef);
    const prefix = formatSheetPrefix(parsedRef.sheetName);
    const pairs: Array<[string, string]> = [];
    if (statusCol && upd.status !== undefined) pairs.push([statusCol, upd.status]);
    if (urlCol && upd.url !== undefined) pairs.push([urlCol, upd.url]);
    if (upd.fields) {
      for (const [k, v] of Object.entries(upd.fields)) pairs.push([k, v]);
    }
    for (const [colName, cellVal] of pairs) {
      const letters = resolveSheetColLetters(colName, snapshot.headers, parsedRef.startCol);
      data.push({
        range: `${prefix}${letters}${parsedRef.startRow}`,
        majorDimension: 'ROWS',
        values: [[cellVal]],
      });
    }
  }

  return {
    method: 'POST',
    url: `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(validated.spreadsheetId)}/values:batchUpdate`,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data }),
  };
}

export function buildAirtableReadRequest(
  desc: DataSourceDescriptorV1,
  auth: AirtableAuth,
  opts?: string | { offset?: string; pageSize?: number },
): TabularHttpRequest {
  const validated = parseDataSourceDescriptorV1(desc);
  if (validated.kind !== 'airtable' || !validated.baseId || !validated.table) {
    throw new Error('Airtable read request requires an airtable descriptor with baseId and table.');
  }
  const token = auth.token?.trim();
  if (!token) throw new Error('Airtable read request requires a personal access token.');
  const offset = typeof opts === 'string' ? opts : (opts?.offset ?? auth.offset);
  const pageSize = typeof opts === 'object' && opts?.pageSize !== undefined
    ? Math.max(1, Math.min(100, Math.floor(opts.pageSize)))
    : 100;
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (validated.view) params.set('view', validated.view);
  if (validated.filterByFormula) params.set('filterByFormula', validated.filterByFormula);
  if (offset) params.set('offset', offset);
  return {
    method: 'GET',
    url: `https://api.airtable.com/v0/${encodeURIComponent(validated.baseId)}/${encodeURIComponent(validated.table)}?${params.toString()}`,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  };
}

export function parseAirtableRecordsPage(json: unknown): {
  records: AirtableRecordV1[];
  nextOffset: string | undefined;
} {
  if (!isPlainObject(json) || !Array.isArray(json.records)) {
    throw new Error('Invalid Airtable records response: expected a JSON object with a records array.');
  }
  const records: AirtableRecordV1[] = json.records.map((item, i) => {
    if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id.trim()) {
      throw new Error(`Invalid Airtable record at index ${i}.`);
    }
    const fields = isPlainObject(item.fields) ? structuredClone(item.fields) : {};
    return {
      id: item.id.trim(),
      ...(typeof item.createdTime === 'string' ? { createdTime: item.createdTime } : {}),
      fields,
    };
  });
  const nextOffset = typeof json.offset === 'string' && json.offset.trim().length > 0
    ? json.offset.trim()
    : undefined;
  return { records, nextOffset };
}

export function buildAirtableWritebackRequests(
  desc: DataSourceDescriptorV1,
  snapshot: TabularSnapshotV1,
  updates: readonly TabularWritebackUpdate[],
  auth: AirtableAuth,
): TabularHttpRequest[] {
  const validated = parseDataSourceDescriptorV1(desc);
  if (validated.kind !== 'airtable' || !validated.baseId || !validated.table) {
    throw new Error('Airtable writeback requires an airtable descriptor with baseId and table.');
  }
  const token = auth.token?.trim();
  if (!token) throw new Error('Airtable writeback requires a personal access token.');

  const mapping = effectiveMapping(validated);
  const statusCol = mapping.statusWritebackColumn;
  const urlCol = mapping.urlWritebackColumn;
  if (!statusCol && !urlCol && updates.every((u) => !u.fields || Object.keys(u.fields).length === 0)) {
    throw new Error('Configure statusWritebackColumn or urlWritebackColumn before running Airtable writeback.');
  }

  const byRecordId = new Map<string, Record<string, string>>();
  for (const upd of updates) {
    const row = findSnapshotRowForUpdate(snapshot, upd);
    const recId = row?.sourceRef ?? (upd.sourceRef?.startsWith('rec') ? upd.sourceRef : undefined);
    if (!recId) {
      throw new Error(`Cannot match Airtable writeback update to a record ID (${upd.rowKey ?? upd.sourceRef ?? upd.rowIndex}).`);
    }
    const fields = byRecordId.get(recId) ?? {};
    if (statusCol && upd.status !== undefined) fields[statusCol] = upd.status;
    if (urlCol && upd.url !== undefined) fields[urlCol] = upd.url;
    if (upd.fields) Object.assign(fields, upd.fields);
    if (Object.keys(fields).length > 0) byRecordId.set(recId, fields);
  }

  const allRecords = [...byRecordId.entries()].map(([id, fields]) => ({ id, fields }));
  const url = `https://api.airtable.com/v0/${encodeURIComponent(validated.baseId)}/${encodeURIComponent(validated.table)}`;
  const requests: TabularHttpRequest[] = [];
  for (let i = 0; i < allRecords.length; i += 10) {
    const chunk = allRecords.slice(i, i + 10);
    requests.push({
      method: 'PATCH',
      url,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ typecast: true, records: chunk }),
    });
  }
  return requests;
}

export function applyWritebackToSnapshot(
  snapshot: TabularSnapshotV1,
  desc: DataSourceDescriptorV1,
  updates: readonly TabularWritebackUpdate[],
): TabularSnapshotV1 {
  const mapping = effectiveMapping(desc);
  const statusCol = mapping.statusWritebackColumn;
  const urlCol = mapping.urlWritebackColumn;
  const headerSet = new Set(snapshot.headers);
  if (statusCol) headerSet.add(statusCol);
  if (urlCol) headerSet.add(urlCol);
  const nextRows: TabularRowRecordV1[] = snapshot.rows.map((r) => ({
    ...r,
    cells: { ...r.cells },
    mapped: structuredClone(r.mapped),
  }));
  for (const upd of updates) {
    const matched = findSnapshotRowForUpdate({ ...snapshot, rows: nextRows }, upd);
    if (!matched) continue;
    if (statusCol && upd.status !== undefined) matched.cells[statusCol] = upd.status;
    if (urlCol && upd.url !== undefined) matched.cells[urlCol] = upd.url;
    if (upd.fields) {
      for (const [k, v] of Object.entries(upd.fields)) {
        headerSet.add(k);
        matched.cells[k] = v;
      }
    }
    matched.mapped = mapCellsToBomRow(
      matched.cells,
      { ...mapping, ...(snapshot.keyColumn ? { keyColumn: snapshot.keyColumn } : {}) },
      snapshot.sourceKind === 'airtable' && snapshot.keyColumn === undefined ? matched.sourceRef : undefined,
    );
  }
  return finalizeSnapshot(
    snapshot.sourceKind,
    snapshot.sourceId,
    [...headerSet],
    snapshot.keyColumn,
    nextRows,
  );
}
