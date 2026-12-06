// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly bom`: Campaign Bill of Materials (BOM) preview, calendar export, tabular
 * connector ingestion, snapshot diffing, and incremental multi-step execution.
 *
 *   lolly bom preview <bom.json|-> [--rows=<file>] [--diff-rows=<file>] [--out-dir=<dir>] [--json]
 *   lolly bom ics <bom.json|-> [--rows=<file>] [--sheet=<name|index>] [--output=<file.ics>]
 *   lolly bom run <bom.json|-> [--rows=<file>] [--out-dir=<dir>] [--changed-only]
 *                              [--keep-going] [--writeback] [--c2pa=<off|days>] [--json]
 */

import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, resolve } from 'node:path';
import {
  TABULAR_SNAPSHOT_FORMAT,
  applyBomFallbacks,
  applyColumnMappingToRows,
  applyWritebackToSnapshot,
  buildTabularSnapshotFromCsv,
  buildTabularSnapshotFromXlsx,
  deriveReleasePacket,
  diffTabularSnapshots,
  expandCampaignBom,
  extractC2paStore,
  formatCampaignIcs,
  synthesizeAltText,
  type BomCheckFinding,
  type BomStepInputLink,
  type CampaignIcsEntry,
  type ExpandedCampaignBomPlan,
  type PlannedBomCell,
  type PlannedBomIngredient,
  type TabularSnapshotDiffV1,
  type TabularSnapshotV1,
  type TabularWritebackUpdate,
} from '@lolly/engine';
import {
  parseCampaignBomV1,
  topologicalBomSteps,
  type BomFormatV1,
  type CampaignBomV1,
  type DataSourceDescriptorV1,
  type ReleasePacketV1,
} from '@lolly-tools/core/campaign-bom-v1';
import {
  fetchTabularSnapshotNode,
  writebackTabularStatusNode,
  type TabularConnectorCredentials,
  type TabularHttpTransport,
  type TabularWritebackResult,
} from '@lolly-tools/node-shell/tabular-connector';
import { assertContentRoot } from './content-root.ts';
import { emitResult } from './envelope.ts';
import { CliError, EXIT, usageError } from './exit-codes.ts';
import { note, writeOut } from './output.ts';
import { readStdin, runToolCli } from './run.ts';

export const BOM_STAGES = ['preview', 'run', 'ics'] as const;
export type BomStage = (typeof BOM_STAGES)[number];

export interface BomRenderRequest {
  kind: 'ingredient' | 'deliverable';
  id: string;
  toolId: string;
  format: BomFormatV1;
  values: Record<string, unknown>;
  outputPath: string;
  width?: number;
  height?: number;
  unit?: string;
  dpi?: number;
  communication?: string;
  c2pa?: string;
}

export type BomRenderRunner = (req: BomRenderRequest) => Promise<void>;

export interface BomCliFlags {
  rows?: string;
  sheet?: string;
  diffRows?: string;
  outDir?: string;
  output?: string;
  changedOnly?: boolean;
  keepGoing?: boolean;
  writeback?: boolean;
  c2pa?: string;
  json?: boolean;
  env?: NodeJS.ProcessEnv;
  transport?: TabularHttpTransport;
  /** Test seam for deterministic render verification without browser startup. */
  renderRunner?: BomRenderRunner;
}

export interface BomReceiptIngredientRecord {
  fingerprint: string;
  path: string;
  format: BomFormatV1;
  sha256: string;
}

export interface BomReceiptCellRecord {
  fingerprint: string;
  outputPath: string;
  packetPath: string;
  format: BomFormatV1;
  sha256: string;
  ingredientStepDigests: Record<string, string>;
}

export interface BomReceiptV1 {
  schema: 'lolly/bom-receipt-v1';
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  sourceSnapshot?: TabularSnapshotV1;
  ingredients: Record<string, BomReceiptIngredientRecord>;
  cells: Record<string, BomReceiptCellRecord>;
}

export interface BomDeliverableRunRecord {
  cellCoordinate: string;
  stepId: string;
  toolId: string;
  format: BomFormatV1;
  status: 'rendered' | 'skipped' | 'failed';
  outputPath?: string;
  packetPath?: string;
  sha256?: string;
  autoRepairs?: Array<{ input: string; chosen: string | number }>;
  error?: string;
}

function sha256HexBytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function extensionForFormat(format: string): string {
  if (format === 'pdf-cmyk') return 'pdf';
  if (format.startsWith('cmyk-')) return format.slice('cmyk-'.length);
  const dash = format.indexOf('-');
  return dash > 0 ? format.slice(0, dash) : format;
}

function mimeForFormat(format: string): string {
  const ext = extensionForFormat(format).toLowerCase();
  switch (ext) {
    case 'svg': return 'image/svg+xml';
    case 'png': return 'image/png';
    case 'jpg':
    case 'jpeg': return 'image/jpeg';
    case 'webp': return 'image/webp';
    case 'gif': return 'image/gif';
    case 'apng': return 'image/apng';
    case 'pdf': return 'application/pdf';
    case 'mp4': return 'video/mp4';
    case 'webm': return 'video/webm';
    case 'html': return 'text/html';
    case 'zip': return 'application/zip';
    case 'pptx': return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'ics': return 'text/calendar';
    default: return 'application/octet-stream';
  }
}

function connectorCredsFromEnv(env: NodeJS.ProcessEnv = process.env): TabularConnectorCredentials {
  return {
    ...(env.LOLLY_GOOGLE_SHEETS_TOKEN ? { googleAccessToken: env.LOLLY_GOOGLE_SHEETS_TOKEN } : {}),
    ...(env.LOLLY_GOOGLE_API_KEY ? { googleApiKey: env.LOLLY_GOOGLE_API_KEY } : {}),
    ...(env.LOLLY_AIRTABLE_TOKEN ? { airtableToken: env.LOLLY_AIRTABLE_TOKEN } : {}),
  };
}

async function readBomDocument(pathArg: string): Promise<{ bom: CampaignBomV1; bomDir: string }> {
  let rawText: string;
  let bomDir = process.cwd();
  if (pathArg === '-') {
    rawText = (await readStdin()).toString('utf8');
  } else {
    const resolvedPath = resolve(process.cwd(), pathArg);
    bomDir = dirname(resolvedPath);
    try {
      rawText = await readFile(resolvedPath, 'utf8');
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT') throw usageError(`No BOM file at ${pathArg}.`, 'FILE_NOT_FOUND');
      if (code === 'EISDIR') throw usageError(`${pathArg} is a directory; lolly bom expects a JSON file.`, 'BAD_FLAG_VALUE');
      throw err;
    }
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    throw usageError(`The BOM file is not valid JSON (${(err as Error).message}).`, 'BAD_INPUT');
  }
  try {
    return { bom: parseCampaignBomV1(parsedJson), bomDir };
  } catch (err) {
    throw new CliError((err as Error).message, EXIT.REFUSED, 'BOM_INVALID');
  }
}

async function snapshotFromRowsFile(
  rowsPath: string,
  sheetFlag?: string,
  baseDesc?: DataSourceDescriptorV1,
): Promise<{ rows: Array<Record<string, unknown>>; snapshot?: TabularSnapshotV1 }> {
  const fullPath = resolve(process.cwd(), rowsPath);
  let bytes: Buffer;
  try {
    bytes = await readFile(fullPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') throw usageError(`No rows file at ${rowsPath}.`, 'FILE_NOT_FOUND');
    throw err;
  }
  const ext = extname(fullPath).toLowerCase();
  const parsedSheet = sheetFlag === undefined ? undefined : /^\d+$/.test(sheetFlag) ? Number(sheetFlag) : sheetFlag;

  if (ext === '.xlsx') {
    const snapshot = buildTabularSnapshotFromXlsx(new Uint8Array(bytes), {
      ...(baseDesc?.mapping ? { mapping: baseDesc.mapping } : {}),
      ...(baseDesc?.keyColumn ? { keyColumn: baseDesc.keyColumn } : {}),
      kind: 'xlsx',
      path: rowsPath,
      ...(parsedSheet !== undefined ? { sheet: parsedSheet } : baseDesc?.sheet !== undefined ? { sheet: baseDesc.sheet } : {}),
    });
    return { rows: applyColumnMappingToRows(snapshot), snapshot };
  }

  const text = bytes.toString('utf8');
  if (ext === '.json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw usageError(`Rows file ${rowsPath} is not valid JSON (${(err as Error).message}).`, 'BAD_INPUT');
    }
    if (parsed && typeof parsed === 'object' && (parsed as { schema?: unknown }).schema === TABULAR_SNAPSHOT_FORMAT) {
      const snap = parsed as TabularSnapshotV1;
      return { rows: applyColumnMappingToRows(snap), snapshot: snap };
    }
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { rows?: unknown }).rows)
        ? (parsed as { rows: unknown[] }).rows
        : null;
    if (!arr || arr.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
      throw usageError(`Rows JSON at ${rowsPath} must be an array of row objects or { "rows": [...] }.`, 'BAD_INPUT');
    }
    return { rows: arr as Array<Record<string, unknown>> };
  }

  const snapshot = buildTabularSnapshotFromCsv(text, {
    ...(baseDesc?.mapping ? { mapping: baseDesc.mapping } : {}),
    ...(baseDesc?.keyColumn ? { keyColumn: baseDesc.keyColumn } : {}),
    kind: 'csv',
    path: rowsPath,
    ...(ext === '.tsv' ? { delimiter: '\t' } : {}),
  });
  return { rows: applyColumnMappingToRows(snapshot), snapshot };
}

export async function readExternalBomRows(
  rowsPath: string | undefined,
  sheet?: string,
): Promise<Array<Record<string, unknown>> | undefined> {
  if (!rowsPath) return undefined;
  const loaded = await snapshotFromRowsFile(rowsPath, sheet);
  return loaded.rows;
}

async function resolveBomSourceInput(
  bom: CampaignBomV1,
  bomDir: string,
  flags: BomCliFlags,
): Promise<{ rows?: Array<Record<string, unknown>>; snapshot?: TabularSnapshotV1 }> {
  if (flags.rows) {
    return snapshotFromRowsFile(flags.rows, flags.sheet, bom.dataSource);
  }
  if (!bom.dataSource) return {};

  const desc: DataSourceDescriptorV1 = structuredClone(bom.dataSource);
  if (flags.sheet !== undefined && (desc.kind === 'xlsx' || desc.kind === 'google-sheets')) {
    desc.sheet = /^\d+$/.test(flags.sheet) ? Number(flags.sheet) : flags.sheet;
  }
  let cwd = bomDir;
  if (desc.path && !isAbsolute(desc.path)) {
    const inBomDir = resolve(bomDir, desc.path);
    const inProcCwd = resolve(process.cwd(), desc.path);
    if (!(await pathIsFile(inBomDir)) && (await pathIsFile(inProcCwd))) {
      cwd = process.cwd();
    }
  }
  try {
    const snapshot = await fetchTabularSnapshotNode(
      desc,
      connectorCredsFromEnv(flags.env),
      {
        allowLocalFiles: true,
        cwd,
        ...(flags.transport ? { transport: flags.transport } : {}),
      },
    );
    return { rows: applyColumnMappingToRows(snapshot), snapshot };
  } catch (err) {
    throw new CliError((err as Error).message, EXIT.FAILED, 'BOM_SOURCE_FAILED');
  }
}

async function readComparisonSnapshot(
  bom: CampaignBomV1,
  flags: BomCliFlags,
): Promise<TabularSnapshotV1 | undefined> {
  if (flags.diffRows) {
    const fullPath = resolve(process.cwd(), flags.diffRows);
    let rawBytes: Buffer;
    try {
      rawBytes = await readFile(fullPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw usageError(`No diff-rows file at ${flags.diffRows}.`, 'FILE_NOT_FOUND');
      }
      throw err;
    }
    const ext = extname(fullPath).toLowerCase();
    if (ext === '.json') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawBytes.toString('utf8'));
      } catch (err) {
        throw usageError(`Diff file ${flags.diffRows} is not valid JSON (${(err as Error).message}).`, 'BAD_INPUT');
      }
      if (parsed && typeof parsed === 'object') {
        const rec = parsed as Record<string, unknown>;
        if (rec.schema === 'lolly/bom-receipt-v1' && rec.sourceSnapshot && typeof rec.sourceSnapshot === 'object') {
          return rec.sourceSnapshot as TabularSnapshotV1;
        }
        if (rec.schema === TABULAR_SNAPSHOT_FORMAT) {
          return parsed as TabularSnapshotV1;
        }
      }
      throw usageError(
        `Diff JSON at ${flags.diffRows} must be a bom-receipt.json with sourceSnapshot or a lolly/tabular-snapshot-v1 file.`,
        'BAD_INPUT',
      );
    }
    const loaded = await snapshotFromRowsFile(flags.diffRows, flags.sheet, bom.dataSource);
    return loaded.snapshot;
  }

  if (flags.outDir) {
    const prev = await readPreviousReceipt(resolve(process.cwd(), flags.outDir), bom.id);
    return prev?.sourceSnapshot;
  }
  return undefined;
}

export function buildIcsEntriesFromPlan(plan: ExpandedCampaignBomPlan): CampaignIcsEntry[] {
  const entries: CampaignIcsEntry[] = [];
  for (const cell of plan.cells) {
    const publishAt = cell.schedule?.publishAt;
    if (!publishAt) continue;
    const titleRaw = cell.values.title ?? cell.values.headline ?? cell.fieldContext.title ?? cell.fieldContext.headline;
    const title = typeof titleRaw === 'string' && titleRaw.trim()
      ? `${titleRaw.trim()} (${cell.stepName})`
      : `${cell.stepName} [${cell.cellCoordinate}]`;
    const alt = synthesizeAltText(cell.values, cell.fieldContext, cell.stepName);
    const utm = cell.utmUrl;
    entries.push({
      uid: `${plan.bomId}-${cell.cellCoordinate}`,
      title,
      publishAt,
      ...(cell.channel ? { channel: cell.channel } : {}),
      ...(cell.locale ? { locale: cell.locale } : {}),
      ...(cell.schedule?.status ? { status: cell.schedule.status } : {}),
      ...(alt ? { description: alt } : {}),
      ...(utm ? { url: utm } : {}),
    });
  }
  return entries;
}

function applyStepLinksToValues(
  baseValues: Record<string, unknown>,
  links: readonly BomStepInputLink[],
  resolvedDataUrls: ReadonlyMap<string, string>,
): Record<string, unknown> {
  if (!links.length) return structuredClone(baseValues);
  const next = structuredClone(baseValues);
  for (const link of links) {
    const dataUrl = resolvedDataUrls.get(link.ingredientKey);
    if (!dataUrl) {
      throw new Error(`Missing rendered upstream ingredient "${link.ingredientKey}" for step "${link.stepId}".`);
    }
    if (link.box && link.property) {
      const boxes = Array.isArray(next[link.input]) ? (next[link.input] as Array<Record<string, unknown>>) : [];
      const target = boxes.find((b) => b && typeof b === 'object' && b.id === link.box);
      if (target) target[link.property] = dataUrl;
      else {
        boxes.push({ id: link.box, [link.property]: dataUrl });
        next[link.input] = boxes;
      }
    } else {
      next[link.input] = dataUrl;
    }
  }
  return next;
}

const defaultCliRenderRunner: BomRenderRunner = async (req) => {
  const params: Record<string, string> = {};
  if (req.communication) params._comm = req.communication;
  if (req.width !== undefined) params.width = String(req.width);
  if (req.height !== undefined) params.height = String(req.height);
  if (req.unit) params.unit = req.unit;
  if (req.dpi !== undefined) params.dpi = String(req.dpi);
  if (req.c2pa !== undefined) params.c2pa = req.c2pa;
  await runToolCli({
    toolId: req.toolId,
    inputValues: req.values,
    params,
    outputPath: req.outputPath,
    format: req.format,
    rejectUnknown: true,
  });
};

async function fileExistsWithHash(path: string, expectedSha256: string): Promise<Uint8Array | null> {
  try {
    const bytes = new Uint8Array(await readFile(path));
    return sha256HexBytes(bytes) === expectedSha256 ? bytes : null;
  } catch {
    return null;
  }
}

async function pathIsFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function readPreviousReceipt(outDir: string, bomId: string): Promise<BomReceiptV1 | null> {
  try {
    const raw = JSON.parse(await readFile(join(outDir, 'bom-receipt.json'), 'utf8')) as BomReceiptV1;
    if (raw?.schema === 'lolly/bom-receipt-v1' && raw.bomId === bomId) return raw;
    return null;
  } catch {
    return null;
  }
}

function previewHumanText(
  bom: CampaignBomV1,
  plan: ExpandedCampaignBomPlan,
  snapshotDiff?: TabularSnapshotDiffV1,
): string {
  const topo = topologicalBomSteps(bom.steps);
  const scheduledCount = plan.cells.filter((c) => Boolean(c.schedule?.publishAt)).length;
  const lines: string[] = [
    `Campaign BOM: ${bom.name} (${plan.bomId} v${plan.bomVersion})`,
    `Edition digest: ${plan.editionDigest}`,
    `Steps (${topo.length}): ${topo.map((t) => `${t.step.id}[${t.step.role}@d${t.depth}]`).join(' -> ')}`,
    `Ingredients: ${plan.ingredients.length} deduplicated upstream job${plan.ingredients.length === 1 ? '' : 's'}`,
    `Deliverables: ${plan.cells.length} expanded cell${plan.cells.length === 1 ? '' : 's'} (${scheduledCount} scheduled)`,
  ];
  if (snapshotDiff) {
    lines.push(
      `Snapshot diff (${snapshotDiff.matchedBy}): +${snapshotDiff.addedRows.length} added, -${snapshotDiff.removedRows.length} removed, ~${snapshotDiff.modifiedRows.length} modified (${snapshotDiff.staleCellCoordinates.length} stale cell${snapshotDiff.staleCellCoordinates.length === 1 ? '' : 's'})`,
    );
  }
  if (plan.scheduleFindings.length > 0) {
    lines.push('', `Schedule & rights findings (${plan.scheduleFindings.length}):`);
    for (const f of plan.scheduleFindings) {
      lines.push(`  [${f.tone.toUpperCase()}] ${f.cellCoordinate} (${f.code}): ${f.message}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

async function computePreviewSnapshotDiff(
  bom: CampaignBomV1,
  plan: ExpandedCampaignBomPlan,
  currentSnapshot: TabularSnapshotV1 | undefined,
  flags: BomCliFlags,
): Promise<TabularSnapshotDiffV1 | undefined> {
  if (!currentSnapshot) return undefined;
  const prevSnapshot = await readComparisonSnapshot(bom, flags);
  if (!prevSnapshot) return undefined;
  let prevPlan: ExpandedCampaignBomPlan | undefined;
  try {
    prevPlan = await expandCampaignBom(bom, { rows: applyColumnMappingToRows(prevSnapshot) });
  } catch {
    prevPlan = undefined;
  }
  return diffTabularSnapshots(
    prevSnapshot,
    currentSnapshot,
    prevPlan ? { prev: prevPlan, next: plan } : { next: plan },
  );
}

function buildWritebackUpdatesFromRun(
  snapshot: TabularSnapshotV1,
  plan: ExpandedCampaignBomPlan,
  deliverables: readonly BomDeliverableRunRecord[],
): TabularWritebackUpdate[] {
  const byCoord = new Map(deliverables.map((d) => [d.cellCoordinate, d]));
  const updates: TabularWritebackUpdate[] = [];
  for (const row of snapshot.rows) {
    const rowCells = plan.cells.filter((c) => c.rowIndex === row.rowIndex);
    if (rowCells.length === 0) continue;
    const records = rowCells.map((c) => byCoord.get(c.cellCoordinate)).filter((d): d is BomDeliverableRunRecord => Boolean(d));
    if (records.length === 0) continue;
    const hasFailed = records.some((d) => d.status === 'failed');
    const status = hasFailed ? 'failed' : 'rendered';
    const firstUrl = rowCells.find((c) => Boolean(c.utmUrl))?.utmUrl
      ?? records.find((d) => Boolean(d.outputPath))?.outputPath;
    updates.push({
      rowKey: row.key,
      rowIndex: row.rowIndex,
      sourceRef: row.sourceRef,
      status,
      ...(firstUrl ? { url: firstUrl } : {}),
    });
  }
  return updates;
}

async function renderIngredientsStage(
  plan: ExpandedCampaignBomPlan,
  ingredientsDir: string,
  previous: BomReceiptV1 | null,
  runner: BomRenderRunner,
  c2pa?: string,
): Promise<{
  ingredientDataUrls: Map<string, string>;
  ingredientHashes: Map<string, string>;
  nextReceiptIngredients: Record<string, BomReceiptIngredientRecord>;
  rendered: number;
  skipped: number;
}> {
  const ingredientDataUrls = new Map<string, string>();
  const ingredientHashes = new Map<string, string>();
  const nextReceiptIngredients: Record<string, BomReceiptIngredientRecord> = {};
  let rendered = 0;
  let skipped = 0;

  const sorted: PlannedBomIngredient[] = [...plan.ingredients].sort((a, b) => a.depth - b.depth);
  for (const ing of sorted) {
    const ext = extensionForFormat(ing.format);
    const outPath = join(ingredientsDir, `${ing.ingredientKey.replace(/[^a-zA-Z0-9._-]+/g, '_')}.${ext}`);
    const prevIng = previous?.ingredients[ing.ingredientKey];
    let bytes: Uint8Array | null = null;
    if (prevIng && prevIng.fingerprint === ing.fingerprint) {
      bytes = await fileExistsWithHash(outPath, prevIng.sha256);
    }
    if (bytes) {
      skipped++;
    } else {
      const resolvedValues = applyStepLinksToValues(ing.values, ing.stepLinks, ingredientDataUrls);
      await runner({
        kind: 'ingredient',
        id: ing.ingredientKey,
        toolId: ing.toolId,
        format: ing.format,
        values: resolvedValues,
        outputPath: outPath,
        ...(ing.width !== undefined ? { width: ing.width } : {}),
        ...(ing.height !== undefined ? { height: ing.height } : {}),
        ...(ing.unit ? { unit: ing.unit } : {}),
        ...(ing.dpi !== undefined ? { dpi: ing.dpi } : {}),
        ...(c2pa !== undefined ? { c2pa } : {}),
      });
      bytes = new Uint8Array(await readFile(outPath));
      rendered++;
    }
    const digest = sha256HexBytes(bytes);
    const mime = mimeForFormat(ing.format);
    ingredientHashes.set(ing.ingredientKey, digest);
    ingredientDataUrls.set(ing.ingredientKey, `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`);
    nextReceiptIngredients[ing.ingredientKey] = {
      fingerprint: ing.fingerprint,
      path: outPath,
      format: ing.format,
      sha256: digest,
    };
  }
  return { ingredientDataUrls, ingredientHashes, nextReceiptIngredients, rendered, skipped };
}

async function renderDeliverablesStage(
  bom: CampaignBomV1,
  plan: ExpandedCampaignBomPlan,
  outDir: string,
  previous: BomReceiptV1 | null,
  ingredientDataUrls: ReadonlyMap<string, string>,
  ingredientHashes: ReadonlyMap<string, string>,
  runner: BomRenderRunner,
  flags: BomCliFlags,
): Promise<{
  deliverables: BomDeliverableRunRecord[];
  nextReceiptCells: Record<string, BomReceiptCellRecord>;
  packets: ReleasePacketV1[];
}> {
  const deliverables: BomDeliverableRunRecord[] = [];
  const nextReceiptCells: Record<string, BomReceiptCellRecord> = {};
  const packets: ReleasePacketV1[] = [];

  for (const cell of plan.cells) {
    const ext = extensionForFormat(cell.format);
    const outputPath = join(outDir, `${cell.filenameStem}.${ext}`);
    const packetPath = join(outDir, `${cell.filenameStem}.packet.json`);

    const stepDigests: Record<string, string> = {};
    for (const link of cell.stepLinks) {
      const d = ingredientHashes.get(link.ingredientKey);
      if (d) stepDigests[link.stepId] = d;
    }

    const prevCell = previous?.cells[cell.cellCoordinate];
    const sameIngredients = prevCell
      ? Object.entries(stepDigests).every(([stepId, d]) => prevCell.ingredientStepDigests[stepId] === d)
      : false;

    if (
      prevCell
      && prevCell.fingerprint === cell.fingerprint
      && sameIngredients
      && await fileExistsWithHash(outputPath, prevCell.sha256)
      && await pathIsFile(packetPath)
    ) {
      nextReceiptCells[cell.cellCoordinate] = prevCell;
      deliverables.push({
        cellCoordinate: cell.cellCoordinate,
        stepId: cell.stepId,
        toolId: cell.toolId,
        format: cell.format,
        status: 'skipped',
        outputPath,
        packetPath,
        sha256: prevCell.sha256,
      });
      continue;
    }

    try {
      const linkedValues = applyStepLinksToValues(cell.values, cell.stepLinks, ingredientDataUrls);
      const cellWithLinks: PlannedBomCell = { ...cell, values: linkedValues };
      const cellScheduleFindings: BomCheckFinding[] = plan.scheduleFindings
        .filter((f) => f.cellCoordinate === cell.cellCoordinate)
        .map((f) => ({ code: f.code, tone: f.tone, message: f.message }));

      const repaired = cellWithLinks.fallbacks.length > 0 && cellScheduleFindings.length > 0
        ? await applyBomFallbacks(cellWithLinks, cellScheduleFindings, () => cellScheduleFindings)
        : { values: linkedValues, findings: cellScheduleFindings, autoRepairs: [] };

      await runner({
        kind: 'deliverable',
        id: cell.cellCoordinate,
        toolId: cell.toolId,
        format: cell.format,
        values: repaired.values,
        outputPath,
        ...(cell.width !== undefined ? { width: cell.width } : {}),
        ...(cell.height !== undefined ? { height: cell.height } : {}),
        ...(cell.unit ? { unit: cell.unit } : {}),
        ...(cell.dpi !== undefined ? { dpi: cell.dpi } : {}),
        ...(cell.communication ? { communication: cell.communication } : {}),
        ...(flags.c2pa !== undefined ? { c2pa: flags.c2pa } : {}),
      });

      const outBytes = new Uint8Array(await readFile(outputPath));
      const outDigest = sha256HexBytes(outBytes);
      let c2paSigned = false;
      try {
        c2paSigned = extractC2paStore(outBytes) !== null;
      } catch {
        c2paSigned = false;
      }
      const preflightStatus = repaired.findings.some((f) => f.tone === 'error')
        ? 'error'
        : repaired.findings.some((f) => f.tone === 'warn')
          ? 'warn'
          : 'clean';

      const packet = deriveReleasePacket(
        plan,
        { ...cellWithLinks, values: repaired.values },
        {
          filename: `${cell.filenameStem}.${ext}`,
          format: cell.format,
          mime: mimeForFormat(cell.format),
          sha256: outDigest,
          sizeBytes: outBytes.byteLength,
          c2paSigned,
          ...(cell.width !== undefined ? { width: cell.width } : {}),
          ...(cell.height !== undefined ? { height: cell.height } : {}),
          ...(cell.unit ? { unit: cell.unit } : {}),
        },
        {
          ...(bom.designSystem?.revision ? { designSystemRevision: bom.designSystem.revision } : {}),
          ...(Object.keys(stepDigests).length ? { ingredientStepDigests: stepDigests } : {}),
          ...(repaired.autoRepairs.length ? { autoRepairs: repaired.autoRepairs } : {}),
          preflightStatus,
        },
      );
      await writeFile(packetPath, `${JSON.stringify(packet, null, 2)}\n`, 'utf8');
      packets.push(packet);

      nextReceiptCells[cell.cellCoordinate] = {
        fingerprint: cell.fingerprint,
        outputPath,
        packetPath,
        format: cell.format,
        sha256: outDigest,
        ingredientStepDigests: stepDigests,
      };
      deliverables.push({
        cellCoordinate: cell.cellCoordinate,
        stepId: cell.stepId,
        toolId: cell.toolId,
        format: cell.format,
        status: 'rendered',
        outputPath,
        packetPath,
        sha256: outDigest,
        ...(repaired.autoRepairs.length ? { autoRepairs: repaired.autoRepairs } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      note(`${cell.cellCoordinate}: ${msg}`);
      deliverables.push({
        cellCoordinate: cell.cellCoordinate,
        stepId: cell.stepId,
        toolId: cell.toolId,
        format: cell.format,
        status: 'failed',
        error: msg,
      });
      if (!flags.keepGoing) break;
    }
  }
  return { deliverables, nextReceiptCells, packets };
}

export async function bomCli(positionals: readonly string[], flags: BomCliFlags): Promise<number> {
  const stage = positionals[0] as BomStage | undefined;
  const bomPath = positionals[1];
  if (!stage || !(BOM_STAGES as readonly string[]).includes(stage) || !bomPath) {
    throw usageError(
      'usage: lolly bom <preview|run|ics> <bom.json|-> [--rows=<file>] [--diff-rows=<file>] [--out-dir=<dir>] [--output=<file.ics>] [--changed-only] [--writeback] [--json]',
      'MISSING_ARGUMENT',
    );
  }
  if (stage !== 'ics' && flags.output !== undefined) {
    throw usageError('--output applies to `lolly bom ics`; use --out-dir=<dir> for `lolly bom run`.', 'CONFLICTING_FLAGS');
  }
  if (stage === 'ics' && flags.outDir !== undefined) {
    throw usageError('--out-dir applies to `lolly bom preview` and `lolly bom run`; use --output=<file.ics> for `lolly bom ics`.', 'CONFLICTING_FLAGS');
  }
  if (stage !== 'run' && (flags.changedOnly || flags.keepGoing || flags.writeback || flags.c2pa !== undefined)) {
    throw usageError('--changed-only, --keep-going, --writeback and --c2pa only apply to `lolly bom run`.', 'CONFLICTING_FLAGS');
  }
  if (stage === 'ics' && flags.diffRows !== undefined) {
    throw usageError('--diff-rows applies to `lolly bom preview` and `lolly bom run`.', 'CONFLICTING_FLAGS');
  }

  const { bom, bomDir } = await readBomDocument(bomPath);
  const { rows: externalRows, snapshot: sourceSnapshot } = await resolveBomSourceInput(bom, bomDir, flags);
  let plan: ExpandedCampaignBomPlan;
  try {
    plan = await expandCampaignBom(bom, {
      ...(externalRows ? { rows: externalRows } : {}),
    });
  } catch (err) {
    throw new CliError((err as Error).message, EXIT.REFUSED, 'BOM_EXPANSION_FAILED');
  }

  if (stage === 'preview') {
    const snapshotDiff = await computePreviewSnapshotDiff(bom, plan, sourceSnapshot, flags);
    const hasErrors = plan.scheduleFindings.some((f) => f.tone === 'error');
    const exit = hasErrors ? EXIT.REFUSED : EXIT.OK;
    const summary = {
      bomId: plan.bomId,
      bomVersion: plan.bomVersion,
      name: bom.name,
      editionDigest: plan.editionDigest,
      ingredientCount: plan.ingredients.length,
      deliverableCount: plan.cells.length,
      scheduledCount: plan.cells.filter((c) => Boolean(c.schedule?.publishAt)).length,
      findingCount: plan.scheduleFindings.length,
      ...(sourceSnapshot ? { sourceSha256: sourceSnapshot.sha256 } : {}),
      ...(snapshotDiff ? { staleCellCount: snapshotDiff.staleCellCoordinates.length } : {}),
    };
    if (flags.json) {
      await emitResult(
        {
          summary,
          plan,
          ...(sourceSnapshot ? { sourceSnapshot } : {}),
          ...(snapshotDiff ? { snapshotDiff } : {}),
        },
        exit,
      );
    } else {
      await writeOut(previewHumanText(bom, plan, snapshotDiff));
    }
    return exit;
  }

  if (stage === 'ics') {
    const entries = buildIcsEntriesFromPlan(plan);
    const ics = formatCampaignIcs(entries, { calendarName: bom.name });
    if (flags.output) {
      await writeFile(resolve(process.cwd(), flags.output), ics, 'utf8');
    }
    if (flags.json) {
      await emitResult({
        bomId: plan.bomId,
        editionDigest: plan.editionDigest,
        events: entries.length,
        ...(flags.output ? { output: resolve(process.cwd(), flags.output) } : { ics }),
      });
    } else if (!flags.output) {
      await writeOut(ics);
    } else {
      await writeOut(`Wrote ${entries.length} calendar event${entries.length === 1 ? '' : 's'} to ${flags.output}\n`);
    }
    return EXIT.OK;
  }

  // stage === 'run'
  const runner = flags.renderRunner ?? defaultCliRenderRunner;
  if (!flags.renderRunner) assertContentRoot();

  const outDir = resolve(process.cwd(), flags.outDir || './out');
  const ingredientsDir = join(outDir, '.ingredients');
  await mkdir(ingredientsDir, { recursive: true });

  const previous = flags.changedOnly ? await readPreviousReceipt(outDir, plan.bomId) : null;
  const ingRes = await renderIngredientsStage(plan, ingredientsDir, previous, runner, flags.c2pa);
  const delivRes = await renderDeliverablesStage(
    bom,
    plan,
    outDir,
    previous,
    ingRes.ingredientDataUrls,
    ingRes.ingredientHashes,
    runner,
    flags,
  );

  const icsEntries = buildIcsEntriesFromPlan(plan);
  let schedulePath: string | undefined;
  if (icsEntries.length > 0) {
    schedulePath = join(outDir, 'schedule.ics');
    await writeFile(schedulePath, formatCampaignIcs(icsEntries, { calendarName: bom.name }), 'utf8');
  }

  let receiptSnapshot = sourceSnapshot;
  let writeback: TabularWritebackResult | undefined;
  if (flags.writeback) {
    if (!bom.dataSource || !sourceSnapshot) {
      throw usageError('--writeback requires a remote bom.dataSource (google-sheets or airtable).', 'CONFLICTING_FLAGS');
    }
    const updates = buildWritebackUpdatesFromRun(sourceSnapshot, plan, delivRes.deliverables);
    try {
      writeback = await writebackTabularStatusNode(
        bom.dataSource,
        sourceSnapshot,
        updates,
        connectorCredsFromEnv(flags.env),
        { ...(flags.transport ? { transport: flags.transport } : {}) },
      );
      receiptSnapshot = applyWritebackToSnapshot(sourceSnapshot, bom.dataSource, updates);
    } catch (err) {
      throw new CliError((err as Error).message, EXIT.FAILED, 'BOM_WRITEBACK_FAILED');
    }
  }

  const receiptPath = join(outDir, 'bom-receipt.json');
  const receipt: BomReceiptV1 = {
    schema: 'lolly/bom-receipt-v1',
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    ...(receiptSnapshot ? { sourceSnapshot: receiptSnapshot } : {}),
    ingredients: ingRes.nextReceiptIngredients,
    cells: delivRes.nextReceiptCells,
  };
  await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, 'utf8');

  const renderedCount = delivRes.deliverables.filter((d) => d.status === 'rendered').length;
  const skippedCount = delivRes.deliverables.filter((d) => d.status === 'skipped').length;
  const failedCount = delivRes.deliverables.filter((d) => d.status === 'failed').length;
  const exit = failedCount > 0
    ? EXIT.FAILED
    : plan.scheduleFindings.some((f) => f.tone === 'error')
      ? EXIT.REFUSED
      : EXIT.OK;

  if (flags.json) {
    await emitResult({
      bomId: plan.bomId,
      editionDigest: plan.editionDigest,
      outDir,
      receiptPath,
      ...(schedulePath ? { schedulePath } : {}),
      ...(sourceSnapshot ? { sourceSnapshot } : {}),
      ...(writeback ? { writeback } : {}),
      ingredients: { rendered: ingRes.rendered, skipped: ingRes.skipped, total: plan.ingredients.length },
      deliverables: delivRes.deliverables,
      packetsWritten: delivRes.packets.length,
      scheduleFindings: plan.scheduleFindings,
    }, exit);
  } else {
    const lines = [
      `Campaign BOM ${plan.bomId} (${plan.editionDigest}):`,
      `  Ingredients: ${ingRes.rendered} rendered, ${ingRes.skipped} reused`,
      `  Deliverables: ${renderedCount} rendered, ${skippedCount} unchanged, ${failedCount} failed`,
      ...(writeback ? [`  Writeback (${writeback.kind}): ${writeback.updatedCount} row${writeback.updatedCount === 1 ? '' : 's'} updated`] : []),
      ...(schedulePath ? [`  Calendar: ${schedulePath} (${icsEntries.length} event${icsEntries.length === 1 ? '' : 's'})`] : []),
      `  Receipt: ${receiptPath}`,
    ];
    await writeOut(`${lines.join('\n')}\n`);
  }
  return exit;
}
