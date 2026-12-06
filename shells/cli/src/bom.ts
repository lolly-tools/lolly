// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly bom`: Campaign Bill of Materials (BOM) preview, calendar export, and
 * incremental multi-step execution with Release Packet sidecars.
 *
 *   lolly bom preview <bom.json|-> [--rows=<file>] [--sheet=<name|index>] [--json]
 *   lolly bom ics <bom.json|-> [--rows=<file>] [--sheet=<name|index>] [--output=<file.ics>]
 *   lolly bom run <bom.json|-> [--rows=<file>] [--sheet=<name|index>] [--out-dir=<dir>]
 *                              [--changed-only] [--keep-going] [--c2pa=<off|days>] [--json]
 */

import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import {
  applyBomFallbacks,
  deriveReleasePacket,
  detectDelimiter,
  expandCampaignBom,
  extractC2paStore,
  formatCampaignIcs,
  parseDelimited,
  readXlsx,
  synthesizeAltText,
  type BomCheckFinding,
  type BomStepInputLink,
  type CampaignIcsEntry,
  type ExpandedCampaignBomPlan,
  type PlannedBomCell,
  type PlannedBomIngredient,
} from '@lolly/engine';
import {
  parseCampaignBomV1,
  topologicalBomSteps,
  type BomFormatV1,
  type CampaignBomV1,
  type ReleasePacketV1,
} from '@lolly-tools/core/campaign-bom-v1';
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
  outDir?: string;
  output?: string;
  changedOnly?: boolean;
  keepGoing?: boolean;
  c2pa?: string;
  json?: boolean;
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

async function readBomDocument(pathArg: string): Promise<CampaignBomV1> {
  let rawText: string;
  if (pathArg === '-') {
    rawText = (await readStdin()).toString('utf8');
  } else {
    try {
      rawText = await readFile(resolve(process.cwd(), pathArg), 'utf8');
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
    return parseCampaignBomV1(parsedJson);
  } catch (err) {
    throw new CliError((err as Error).message, EXIT.REFUSED, 'BOM_INVALID');
  }
}

function gridToRecordRows(grid: string[][]): Array<Record<string, unknown>> {
  const nonEmpty = grid.filter((r) => r.some((cell) => cell.trim().length > 0));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0]!.map((h) => h.trim());
  const out: Array<Record<string, unknown>> = [];
  for (let i = 1; i < nonEmpty.length; i++) {
    const row = nonEmpty[i]!;
    const rec: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      const val = row[c] ?? '';
      if (val !== '') rec[key] = val;
    }
    if (Object.keys(rec).length > 0) out.push(rec);
  }
  return out;
}

export async function readExternalBomRows(
  rowsPath: string | undefined,
  sheet?: string,
): Promise<Array<Record<string, unknown>> | undefined> {
  if (!rowsPath) return undefined;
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
  if (ext === '.xlsx') {
    const sheetOpt = sheet === undefined ? {} : /^\d+$/.test(sheet) ? { sheet: Number(sheet) } : { sheet };
    const result = readXlsx(new Uint8Array(bytes), sheetOpt);
    return gridToRecordRows(result.rows);
  }
  const text = bytes.toString('utf8');
  if (ext === '.json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw usageError(`Rows file ${rowsPath} is not valid JSON (${(err as Error).message}).`, 'BAD_INPUT');
    }
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { rows?: unknown }).rows)
        ? (parsed as { rows: unknown[] }).rows
        : null;
    if (!arr || arr.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
      throw usageError(`Rows JSON at ${rowsPath} must be an array of row objects or { "rows": [...] }.`, 'BAD_INPUT');
    }
    return arr as Array<Record<string, unknown>>;
  }
  const delim = ext === '.tsv' ? '\t' : detectDelimiter(text);
  return gridToRecordRows(parseDelimited(text, delim));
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

function previewHumanText(bom: CampaignBomV1, plan: ExpandedCampaignBomPlan): string {
  const topo = topologicalBomSteps(bom.steps);
  const scheduledCount = plan.cells.filter((c) => Boolean(c.schedule?.publishAt)).length;
  const lines: string[] = [
    `Campaign BOM: ${bom.name} (${plan.bomId} v${plan.bomVersion})`,
    `Edition digest: ${plan.editionDigest}`,
    `Steps (${topo.length}): ${topo.map((t) => `${t.step.id}[${t.step.role}@d${t.depth}]`).join(' -> ')}`,
    `Ingredients: ${plan.ingredients.length} deduplicated upstream job${plan.ingredients.length === 1 ? '' : 's'}`,
    `Deliverables: ${plan.cells.length} expanded cell${plan.cells.length === 1 ? '' : 's'} (${scheduledCount} scheduled)`,
  ];
  if (plan.scheduleFindings.length > 0) {
    lines.push('', `Schedule & rights findings (${plan.scheduleFindings.length}):`);
    for (const f of plan.scheduleFindings) {
      lines.push(`  [${f.tone.toUpperCase()}] ${f.cellCoordinate} (${f.code}): ${f.message}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export async function bomCli(positionals: readonly string[], flags: BomCliFlags): Promise<number> {
  const stage = positionals[0] as BomStage | undefined;
  const bomPath = positionals[1];
  if (!stage || !(BOM_STAGES as readonly string[]).includes(stage) || !bomPath) {
    throw usageError(
      'usage: lolly bom <preview|run|ics> <bom.json|-> [--rows=<file>] [--out-dir=<dir>] [--output=<file.ics>] [--changed-only] [--json]',
      'MISSING_ARGUMENT',
    );
  }
  if (stage !== 'ics' && flags.output !== undefined) {
    throw usageError('--output applies to `lolly bom ics`; use --out-dir=<dir> for `lolly bom run`.', 'CONFLICTING_FLAGS');
  }
  if (stage !== 'run' && (flags.outDir !== undefined || flags.changedOnly || flags.keepGoing || flags.c2pa !== undefined)) {
    throw usageError('--out-dir, --changed-only, --keep-going and --c2pa only apply to `lolly bom run`.', 'CONFLICTING_FLAGS');
  }

  const bom = await readBomDocument(bomPath);
  const externalRows = await readExternalBomRows(flags.rows, flags.sheet);
  let plan: ExpandedCampaignBomPlan;
  try {
    plan = await expandCampaignBom(bom, {
      ...(externalRows ? { rows: externalRows } : {}),
    });
  } catch (err) {
    throw new CliError((err as Error).message, EXIT.REFUSED, 'BOM_EXPANSION_FAILED');
  }

  if (stage === 'preview') {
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
    };
    if (flags.json) {
      await emitResult({ summary, plan }, exit);
    } else {
      await writeOut(previewHumanText(bom, plan));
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
  const ingredientDataUrls = new Map<string, string>();
  const ingredientHashes = new Map<string, string>();
  const nextReceiptIngredients: Record<string, BomReceiptIngredientRecord> = {};
  let ingredientsRendered = 0;
  let ingredientsSkipped = 0;

  const sortedIngredients: PlannedBomIngredient[] = [...plan.ingredients].sort((a, b) => a.depth - b.depth);
  for (const ing of sortedIngredients) {
    const ext = extensionForFormat(ing.format);
    const outPath = join(ingredientsDir, `${ing.ingredientKey.replace(/[^a-zA-Z0-9._-]+/g, '_')}.${ext}`);
    const prevIng = previous?.ingredients[ing.ingredientKey];
    let bytes: Uint8Array | null = null;
    if (prevIng && prevIng.fingerprint === ing.fingerprint) {
      bytes = await fileExistsWithHash(outPath, prevIng.sha256);
    }
    if (bytes) {
      ingredientsSkipped++;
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
        ...(flags.c2pa !== undefined ? { c2pa: flags.c2pa } : {}),
      });
      bytes = new Uint8Array(await readFile(outPath));
      ingredientsRendered++;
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

  const icsEntries = buildIcsEntriesFromPlan(plan);
  let schedulePath: string | undefined;
  if (icsEntries.length > 0) {
    schedulePath = join(outDir, 'schedule.ics');
    await writeFile(schedulePath, formatCampaignIcs(icsEntries, { calendarName: bom.name }), 'utf8');
  }

  const receiptPath = join(outDir, 'bom-receipt.json');
  const receipt: BomReceiptV1 = {
    schema: 'lolly/bom-receipt-v1',
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    ingredients: nextReceiptIngredients,
    cells: nextReceiptCells,
  };
  await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, 'utf8');

  const renderedCount = deliverables.filter((d) => d.status === 'rendered').length;
  const skippedCount = deliverables.filter((d) => d.status === 'skipped').length;
  const failedCount = deliverables.filter((d) => d.status === 'failed').length;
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
      ingredients: { rendered: ingredientsRendered, skipped: ingredientsSkipped, total: plan.ingredients.length },
      deliverables,
      packetsWritten: packets.length,
      scheduleFindings: plan.scheduleFindings,
    }, exit);
  } else {
    const lines = [
      `Campaign BOM ${plan.bomId} (${plan.editionDigest}):`,
      `  Ingredients: ${ingredientsRendered} rendered, ${ingredientsSkipped} reused`,
      `  Deliverables: ${renderedCount} rendered, ${skippedCount} unchanged, ${failedCount} failed`,
      ...(schedulePath ? [`  Calendar: ${schedulePath} (${icsEntries.length} event${icsEntries.length === 1 ? '' : 's'})`] : []),
      `  Receipt: ${receiptPath}`,
    ];
    await writeOut(`${lines.join('\n')}\n`);
  }
  return exit;
}
