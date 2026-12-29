// SPDX-License-Identifier: MPL-2.0
/**
 * Transport-injected HTTP and MCP client, HMAC-SHA256 webhook verifier, delivery
 * deduplication ring buffer, and offline Campaign BOM helpers for n8n-nodes-lolly.
 */

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  parseCampaignBomV1,
  validateReleasePacketV1,
  type CampaignBomV1,
  type ReleasePacketV1,
} from '@lolly-tools/core/campaign-bom-v1';
import {
  applyBomFallbacks,
  checkScheduleWindows,
  expandCampaignBom,
  formatCampaignIcs,
  synthesizeAltText,
  type AssetRightsWindow,
  type BomCheckFinding,
  type CampaignColourwayWindow,
  type CampaignIcsEntry,
  type CheckScheduleWindowsOptions,
  type ExpandedCampaignBomPlan,
  type PlannedBomCell,
} from '@lolly/engine';
import type { IBinaryData, IDataObject, JsonObject, JsonValue } from './n8n-types.ts';

export const DEFAULT_WEBHOOK_TOLERANCE_SECONDS = 300;
export const DEFAULT_DEDUP_CAPACITY = 1024;

export const MATRIX_PIVOT_AXES = [
  'locale',
  'channel',
  'surface',
  'format',
  'tool',
  'colourway',
] as const;
export type MatrixPivotAxis = (typeof MATRIX_PIVOT_AXES)[number] | (string & {});

export type LollyWebhookEventKind =
  | 'render'
  | 'render-batch'
  | 'automation-job'
  | 'campaign'
  | 'unknown';

export interface LollyCredentialsConfig {
  mcpUrl: string;
  mcpToken: string;
  workBaseUrl: string;
  workApiToken: string;
  webhookSecret: string;
}

export interface LollyClientOptions {
  credentials: Partial<LollyCredentialsConfig>;
  fetchImpl?: typeof fetch;
}

export interface McpExtractedResource {
  uri: string;
  fileName: string;
  mimeType: string;
  base64: string;
}

export interface McpExtractedTextResource {
  uri: string;
  fileName: string;
  mimeType: string;
  text: string;
}

export interface McpToolCallOutput {
  text?: string;
  structured: Record<string, unknown>;
  resources: McpExtractedResource[];
  textResources: McpExtractedTextResource[];
  isError: boolean;
}

export interface BomRunDeliverableOutput {
  cellCoordinate: string;
  filename: string;
  packet: ReleasePacketV1;
  resource?: McpExtractedResource;
}

export interface BomRunResult {
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  ingredientsRendered: number;
  deliverables: BomRunDeliverableOutput[];
  ics?: string;
  events?: number;
}

export interface MatrixPivotCellSummary {
  rowValue: string;
  colValue: string;
  count: number;
  cellCoordinates: string[];
  formats: string[];
  statuses: string[];
  findingCount: number;
}

export interface MatrixPreviewResult {
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  rowAxis: string;
  colAxis: string;
  rowKeys: string[];
  colKeys: string[];
  totals: {
    deliverableCount: number;
    ingredientCount: number;
    cleanCells: number;
    exceptionCells: number;
  };
  pivotTable: Record<string, Record<string, number>>;
  grid: MatrixPivotCellSummary[];
}

export interface TriagedCellFinding {
  code: string;
  tone: 'error' | 'warn';
  message: string;
  assetId?: string;
}

export interface TriagedBomCell {
  cellCoordinate: string;
  filenameStem: string;
  rowIndex: number;
  rowId: string;
  stepId: string;
  stepName: string;
  toolId: string;
  format: string;
  channel?: string;
  locale?: string;
  surface?: string;
  colourway?: string;
  suggestedColourway?: string;
  schedule?: Record<string, unknown>;
  status: 'clean' | 'warn' | 'error';
  requiresHumanReview: boolean;
  findings: TriagedCellFinding[];
  autoRepairs: Array<{ input: string; chosen: string | number }>;
}

export interface ExceptionTriageOptions {
  rows?: ReadonlyArray<Record<string, unknown>>;
  assetRights?: Readonly<Record<string, AssetRightsWindow>>;
  partnerAccessEndsAt?: string;
  campaignWindows?: readonly CampaignColourwayWindow[];
  embargoUntil?: string;
  runMcpCheck?: boolean;
  mcpClient?: LollyClient;
}

export interface ExceptionTriageResult {
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  totalCells: number;
  cleanCount: number;
  exceptionCount: number;
  exceptions: TriagedBomCell[];
  cleanCells: TriagedBomCell[];
  cells: TriagedBomCell[];
}

export interface CalendarIcsResult {
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  calendarName: string;
  events: number;
  entries: CampaignIcsEntry[];
  ics: string;
}

export interface BinaryFetchResult {
  bytes: Uint8Array;
  mimeType: string;
  sha256: string;
  fileName: string;
}

export interface VerifyWebhookInput {
  rawBody: string | Uint8Array;
  headers: Record<string, string | string[] | undefined>;
  secret: string;
  toleranceSeconds?: number;
  nowMs?: number;
}

export type WebhookFailureReason =
  | 'missing-secret'
  | 'missing-headers'
  | 'invalid-timestamp'
  | 'timestamp-expired'
  | 'invalid-signature-format'
  | 'signature-mismatch';

export type VerifyWebhookResult =
  | {
      valid: true;
      timestampMs: number;
      deliveryId?: string;
    }
  | {
      valid: false;
      reason: WebhookFailureReason;
      deliveryId?: string;
    };

export interface LollyWebhookClassification {
  kind: LollyWebhookEventKind;
  eventName: string;
  subjectId?: string;
  state?: string;
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function toJsonValue(value: unknown): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (Array.isArray(value)) return value.map((item) => toJsonValue(item));
  if (isPlainRecord(value)) {
    const out: JsonObject = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) out[k] = toJsonValue(v);
    }
    return out;
  }
  return null;
}

export function toDataObject(value: unknown): IDataObject {
  if (!isPlainRecord(value)) return { value: toJsonValue(value) };
  const out: IDataObject = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) out[k] = toJsonValue(v);
  }
  return out;
}

export function parseJsonInput(raw: unknown, label: string): unknown {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) throw new Error(`${label} cannot be empty.`);
    try {
      return JSON.parse(trimmed) as unknown;
    } catch (err) {
      throw new Error(`Invalid JSON in ${label}: ${(err as Error).message}`);
    }
  }
  return raw;
}

export function parseRecordInput(raw: unknown, label: string): Record<string, unknown> {
  const parsed = parseJsonInput(raw, label);
  if (!isPlainRecord(parsed)) {
    throw new Error(`Expected ${label} to be a JSON object.`);
  }
  return parsed;
}

export function parseRowsInput(raw: unknown): Array<Record<string, unknown>> | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parsed = parseJsonInput(raw, 'rows');
  if (!Array.isArray(parsed)) {
    throw new Error('Expected rows to be a JSON array of row objects.');
  }
  if (parsed.length === 0) return undefined;
  return parsed.map((entry, idx) => {
    if (!isPlainRecord(entry)) {
      throw new Error(`Row at index ${idx} must be a JSON object.`);
    }
    return entry;
  });
}

export function readCredentials(raw: IDataObject | undefined): LollyCredentialsConfig {
  const str = (key: string, fallback = ''): string => {
    const val = raw?.[key];
    return typeof val === 'string' ? val.trim() : fallback;
  };
  return {
    mcpUrl: str('mcpUrl', 'https://lolly.tools/api/mcp'),
    mcpToken: str('mcpToken'),
    workBaseUrl: str('workBaseUrl'),
    workApiToken: str('workApiToken'),
    webhookSecret: str('webhookSecret'),
  };
}

function normalizeBaseUrl(rawUrl: string, label: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) throw new Error(`Missing ${label} in Lolly API credentials.`);
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL in ${label}: "${trimmed}".`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Unsupported URL protocol "${parsed.protocol}" in ${label}.`);
  }
  return trimmed;
}

function encodeSegment(segment: string, label: string): string {
  const clean = segment.trim();
  if (!clean || clean === '.' || clean === '..' || clean.includes('/') || clean.includes('\\')) {
    throw new Error(`Invalid ${label}: "${segment}".`);
  }
  return encodeURIComponent(clean);
}

export function sha256HexBytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function buildBinaryData(
  bytes: Uint8Array,
  mimeType: string,
  fileName: string,
): IBinaryData {
  const dot = fileName.lastIndexOf('.');
  const fileExtension = dot > 0 && dot < fileName.length - 1 ? fileName.slice(dot + 1) : undefined;
  return {
    data: Buffer.from(bytes).toString('base64'),
    mimeType,
    fileName,
    ...(fileExtension ? { fileExtension } : {}),
    fileSize: `${bytes.byteLength} B`,
  };
}

function headerLookup(
  headers: Record<string, string | string[] | undefined>,
  targetName: string,
): string | undefined {
  const needle = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() !== needle) continue;
    if (typeof v === 'string') return v.trim();
    if (Array.isArray(v) && typeof v[0] === 'string') return v[0].trim();
  }
  return undefined;
}

function parseWebhookTimestampMs(rawTimestamp: string): number | null {
  if (/^\d+$/.test(rawTimestamp)) {
    const numeric = Number(rawTimestamp);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;
    return numeric >= 1_000_000_000_000 ? numeric : numeric * 1000;
  }
  const parsed = Date.parse(rawTimestamp);
  return Number.isNaN(parsed) ? null : parsed;
}

export function signLollyWebhookPayload(
  rawBody: string | Uint8Array,
  secret: string,
  timestamp: string,
): string {
  if (!secret.trim()) throw new Error('Webhook signing secret cannot be empty.');
  const hmac = createHmac('sha256', secret);
  hmac.update(`${timestamp}.`, 'utf8');
  if (typeof rawBody === 'string') {
    hmac.update(rawBody, 'utf8');
  } else {
    hmac.update(rawBody);
  }
  return `sha256=${hmac.digest('hex')}`;
}

export function verifyLollyWebhookSignature(input: VerifyWebhookInput): VerifyWebhookResult {
  const deliveryId = headerLookup(input.headers, 'x-lolly-delivery-id');
  const secret = input.secret.trim();
  if (!secret) {
    return { valid: false, reason: 'missing-secret', ...(deliveryId ? { deliveryId } : {}) };
  }

  const timestampHeader = headerLookup(input.headers, 'x-lolly-timestamp');
  const signatureHeader = headerLookup(input.headers, 'x-lolly-signature');
  if (!timestampHeader || !signatureHeader) {
    return { valid: false, reason: 'missing-headers', ...(deliveryId ? { deliveryId } : {}) };
  }

  const timestampMs = parseWebhookTimestampMs(timestampHeader);
  if (timestampMs === null) {
    return { valid: false, reason: 'invalid-timestamp', ...(deliveryId ? { deliveryId } : {}) };
  }

  const toleranceSeconds = input.toleranceSeconds ?? DEFAULT_WEBHOOK_TOLERANCE_SECONDS;
  const nowMs = input.nowMs ?? Date.now();
  if (Math.abs(nowMs - timestampMs) > Math.max(0, toleranceSeconds) * 1000) {
    return { valid: false, reason: 'timestamp-expired', ...(deliveryId ? { deliveryId } : {}) };
  }

  const sigMatch = /^sha256=([0-9a-fA-F]{64})$/.exec(signatureHeader);
  if (!sigMatch?.[1]) {
    return {
      valid: false,
      reason: 'invalid-signature-format',
      ...(deliveryId ? { deliveryId } : {}),
    };
  }

  const hmac = createHmac('sha256', secret);
  hmac.update(`${timestampHeader}.`, 'utf8');
  if (typeof input.rawBody === 'string') {
    hmac.update(input.rawBody, 'utf8');
  } else {
    hmac.update(input.rawBody);
  }
  const expectedDigest = hmac.digest();
  const providedDigest = Buffer.from(sigMatch[1], 'hex');

  if (
    expectedDigest.byteLength !== providedDigest.byteLength ||
    !timingSafeEqual(expectedDigest, providedDigest)
  ) {
    return { valid: false, reason: 'signature-mismatch', ...(deliveryId ? { deliveryId } : {}) };
  }

  return {
    valid: true,
    timestampMs,
    ...(deliveryId ? { deliveryId } : {}),
  };
}

/**
 * Bounded FIFO ring buffer of recently processed x-lolly-delivery-id values.
 * Prevents duplicate downstream execution when Lolly Work retries an uncertain callback.
 */
export class DeliveryDeduplicator {
  private readonly capacity: number;
  private readonly ring: Array<string | undefined>;
  private readonly active = new Set<string>();
  private writeIndex = 0;

  constructor(capacity = DEFAULT_DEDUP_CAPACITY) {
    this.capacity = Math.max(1, Math.min(16_384, Math.trunc(capacity)));
    this.ring = new Array<string | undefined>(this.capacity);
  }

  has(deliveryId: string): boolean {
    return this.active.has(deliveryId);
  }

  seenOrRecord(deliveryId: string): boolean {
    const normalized = deliveryId.trim();
    if (!normalized) return false;
    if (this.active.has(normalized)) return true;

    const evicted = this.ring[this.writeIndex];
    if (evicted !== undefined) {
      this.active.delete(evicted);
    }
    this.ring[this.writeIndex] = normalized;
    this.active.add(normalized);
    this.writeIndex = (this.writeIndex + 1) % this.capacity;
    return false;
  }

  clear(): void {
    this.active.clear();
    this.ring.fill(undefined);
    this.writeIndex = 0;
  }
}

export function classifyLollyWebhookEvent(
  payload: Record<string, unknown>,
): LollyWebhookClassification {
  const nestedData = isPlainRecord(payload.data) ? payload.data : undefined;
  const rawEvent = typeof payload.event === 'string' ? payload.event.trim() : undefined;
  const state =
    typeof payload.state === 'string'
      ? payload.state
      : typeof nestedData?.state === 'string'
        ? nestedData.state
        : undefined;

  if (typeof payload.renderId === 'string' || typeof nestedData?.renderId === 'string') {
    const subjectId =
      typeof payload.renderId === 'string'
        ? payload.renderId
        : (nestedData?.renderId as string | undefined);
    return {
      kind: 'render',
      eventName: rawEvent ?? (state ? `render.${state}` : 'render.callback'),
      ...(subjectId ? { subjectId } : {}),
      ...(state ? { state } : {}),
    };
  }

  if (typeof payload.batchId === 'string' || typeof nestedData?.batchId === 'string') {
    const subjectId =
      typeof payload.batchId === 'string'
        ? payload.batchId
        : (nestedData?.batchId as string | undefined);
    return {
      kind: 'render-batch',
      eventName: rawEvent ?? (state ? `render-batch.${state}` : 'render-batch.callback'),
      ...(subjectId ? { subjectId } : {}),
      ...(state ? { state } : {}),
    };
  }

  if (typeof payload.jobId === 'string' || typeof nestedData?.jobId === 'string') {
    const subjectId =
      typeof payload.jobId === 'string' ? payload.jobId : (nestedData?.jobId as string | undefined);
    return {
      kind: 'automation-job',
      eventName: rawEvent ?? (state ? `automation-job.${state}` : 'automation-job.callback'),
      ...(subjectId ? { subjectId } : {}),
      ...(state ? { state } : {}),
    };
  }

  if (
    typeof payload.campaignId === 'string' ||
    typeof nestedData?.campaignId === 'string' ||
    typeof payload.bomId === 'string' ||
    rawEvent?.startsWith('campaign.')
  ) {
    const subjectId =
      typeof payload.campaignId === 'string'
        ? payload.campaignId
        : typeof nestedData?.campaignId === 'string'
          ? nestedData.campaignId
          : typeof payload.bomId === 'string'
            ? payload.bomId
            : undefined;
    return {
      kind: 'campaign',
      eventName: rawEvent ?? (state ? `campaign.${state}` : 'campaign.event'),
      ...(subjectId ? { subjectId } : {}),
      ...(state ? { state } : {}),
    };
  }

  if (rawEvent) {
    if (rawEvent.startsWith('render.batch.') || rawEvent.startsWith('render-batch.')) {
      return { kind: 'render-batch', eventName: rawEvent, ...(state ? { state } : {}) };
    }
    if (rawEvent.startsWith('render.')) {
      return { kind: 'render', eventName: rawEvent, ...(state ? { state } : {}) };
    }
    if (rawEvent.startsWith('automation.') || rawEvent.startsWith('job.')) {
      return { kind: 'automation-job', eventName: rawEvent, ...(state ? { state } : {}) };
    }
  }

  return {
    kind: 'unknown',
    eventName: rawEvent ?? 'unknown',
    ...(state ? { state } : {}),
  };
}

function fileNameFromUri(uri: string, fallback: string): string {
  const stripped = uri.split('?')[0]?.split('#')[0] ?? '';
  const slash = stripped.lastIndexOf('/');
  const last = slash >= 0 ? stripped.slice(slash + 1) : stripped;
  return last.trim() || fallback;
}

function resolveAxisDimensionValue(cell: PlannedBomCell, axis: string): string {
  switch (axis) {
    case 'locale':
      return cell.locale ?? cell.axisCoordinates.locale ?? 'default';
    case 'channel':
      return cell.channel ?? cell.axisCoordinates.channel ?? 'unspecified';
    case 'surface':
      return cell.surface ?? cell.axisCoordinates.surface ?? 'default';
    case 'format':
      return cell.format;
    case 'tool':
    case 'toolId':
      return cell.toolId;
    case 'colourway':
      return cell.colourway ?? cell.axisCoordinates.colourway ?? 'default';
    case 'step':
    case 'stepId':
      return cell.stepId;
    case 'row':
    case 'rowId':
      return cell.rowId;
    default:
      return cell.axisCoordinates[axis] ?? 'unspecified';
  }
}

export async function previewBomOffline(
  rawBom: unknown,
  rows?: ReadonlyArray<Record<string, unknown>>,
  scheduleCheck?: Omit<CheckScheduleWindowsOptions, 'referencedAssets'>,
): Promise<{
  mode: 'preview';
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  summary: {
    name: string;
    ingredientCount: number;
    deliverableCount: number;
    scheduledCount: number;
    findingCount: number;
  };
  plan: ExpandedCampaignBomPlan;
}> {
  const bom = parseCampaignBomV1(rawBom);
  const plan = await expandCampaignBom(bom, {
    ...(rows ? { rows } : {}),
    ...(scheduleCheck ? { scheduleCheck } : {}),
  });
  return {
    mode: 'preview',
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    summary: {
      name: bom.name,
      ingredientCount: plan.ingredients.length,
      deliverableCount: plan.cells.length,
      scheduledCount: plan.cells.filter((c) => Boolean(c.schedule?.publishAt)).length,
      findingCount: plan.scheduleFindings.length,
    },
    plan,
  };
}

export async function buildBomMatrixPreview(
  rawBom: unknown,
  opts: {
    rows?: ReadonlyArray<Record<string, unknown>>;
    rowAxis: MatrixPivotAxis;
    colAxis: MatrixPivotAxis;
    scheduleCheck?: Omit<CheckScheduleWindowsOptions, 'referencedAssets'>;
  },
): Promise<MatrixPreviewResult> {
  const bom = parseCampaignBomV1(rawBom);
  const plan = await expandCampaignBom(bom, {
    ...(opts.rows ? { rows: opts.rows } : {}),
    ...(opts.scheduleCheck ? { scheduleCheck: opts.scheduleCheck } : {}),
  });

  const findingsByCoord = new Map<string, number>();
  for (const f of plan.scheduleFindings) {
    findingsByCoord.set(f.cellCoordinate, (findingsByCoord.get(f.cellCoordinate) ?? 0) + 1);
  }

  const rowKeySet = new Set<string>();
  const colKeySet = new Set<string>();
  const buckets = new Map<
    string,
    {
      rowValue: string;
      colValue: string;
      cellCoordinates: string[];
      formats: Set<string>;
      statuses: Set<string>;
      findingCount: number;
    }
  >();

  let exceptionCells = 0;
  for (const cell of plan.cells) {
    const rVal = resolveAxisDimensionValue(cell, opts.rowAxis);
    const cVal = resolveAxisDimensionValue(cell, opts.colAxis);
    rowKeySet.add(rVal);
    colKeySet.add(cVal);

    const cellFindingCount = findingsByCoord.get(cell.cellCoordinate) ?? 0;
    if (cellFindingCount > 0) exceptionCells += 1;

    const bucketKey = `${rVal}\0${cVal}`;
    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = {
        rowValue: rVal,
        colValue: cVal,
        cellCoordinates: [],
        formats: new Set<string>(),
        statuses: new Set<string>(),
        findingCount: 0,
      };
      buckets.set(bucketKey, bucket);
    }
    bucket.cellCoordinates.push(cell.cellCoordinate);
    bucket.formats.add(cell.format);
    bucket.statuses.add(cell.schedule?.status ?? 'planned');
    bucket.findingCount += cellFindingCount;
  }

  const rowKeys = [...rowKeySet];
  const colKeys = [...colKeySet];
  const pivotTable: Record<string, Record<string, number>> = {};
  for (const rKey of rowKeys) {
    const rowObj: Record<string, number> = {};
    for (const cKey of colKeys) {
      const b = buckets.get(`${rKey}\0${cKey}`);
      rowObj[cKey] = b ? b.cellCoordinates.length : 0;
    }
    pivotTable[rKey] = rowObj;
  }

  const grid: MatrixPivotCellSummary[] = [];
  for (const rKey of rowKeys) {
    for (const cKey of colKeys) {
      const b = buckets.get(`${rKey}\0${cKey}`);
      if (!b) continue;
      grid.push({
        rowValue: b.rowValue,
        colValue: b.colValue,
        count: b.cellCoordinates.length,
        cellCoordinates: b.cellCoordinates,
        formats: [...b.formats],
        statuses: [...b.statuses],
        findingCount: b.findingCount,
      });
    }
  }

  return {
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    rowAxis: opts.rowAxis,
    colAxis: opts.colAxis,
    rowKeys,
    colKeys,
    totals: {
      deliverableCount: plan.cells.length,
      ingredientCount: plan.ingredients.length,
      cleanCells: plan.cells.length - exceptionCells,
      exceptionCells,
    },
    pivotTable,
    grid,
  };
}

function evaluateCellOverflowFindings(
  cell: Pick<PlannedBomCell, 'values' | 'fieldContext' | 'stepId'>,
  bom: CampaignBomV1,
): TriagedCellFinding[] {
  const step = bom.steps.find((s) => s.id === cell.stepId);
  const findings: TriagedCellFinding[] = [];
  const checkedPairs = new Set<string>();

  for (const field of bom.fields) {
    if (field.maxLength === undefined) continue;
    const boundInputs: string[] = [];
    for (const binding of step?.bindings ?? []) {
      if ('$field' in binding.from && binding.from.$field === field.id && !binding.box) {
        boundInputs.push(binding.input);
      }
    }

    if (boundInputs.length > 0) {
      for (const inputId of boundInputs) {
        const current = cell.values[inputId];
        if (typeof current === 'string' && current.length > field.maxLength) {
          const key = `input:${inputId}`;
          if (!checkedPairs.has(key)) {
            checkedPairs.add(key);
            findings.push({
              code: 'copy.max-length-overflow',
              tone: 'error',
              message: `Input "${inputId}" (${field.label}) has ${current.length} characters, exceeding maxLength ${field.maxLength}.`,
            });
          }
        }
      }
    } else {
      const rawVal = cell.fieldContext[field.id];
      if (typeof rawVal === 'string' && rawVal.length > field.maxLength) {
        const key = `field:${field.id}`;
        if (!checkedPairs.has(key)) {
          checkedPairs.add(key);
          findings.push({
            code: 'copy.max-length-overflow',
            tone: 'error',
            message: `Field "${field.id}" (${field.label}) has ${rawVal.length} characters, exceeding maxLength ${field.maxLength}.`,
          });
        }
      }
    }
  }
  return findings;
}

function extractMcpCheckFindings(structured: Record<string, unknown>): TriagedCellFinding[] {
  const out: TriagedCellFinding[] = [];
  const rawList = Array.isArray(structured.findings) ? structured.findings : [];
  for (const item of rawList) {
    if (!isPlainRecord(item)) continue;
    const rawTone = item.tone ?? item.severity;
    const tone: 'error' | 'warn' | null =
      rawTone === 'error' ? 'error' : rawTone === 'warn' || rawTone === 'warning' ? 'warn' : null;
    if (!tone) continue;
    const code = typeof item.code === 'string' && item.code ? item.code : 'check.finding';
    const message =
      typeof item.message === 'string' && item.message
        ? item.message
        : `Preflight check reported ${code}.`;
    out.push({ code, tone, message });
  }
  return out;
}

export async function triageBomExceptions(
  rawBom: unknown,
  opts: ExceptionTriageOptions = {},
): Promise<ExceptionTriageResult> {
  const bom = parseCampaignBomV1(rawBom);

  // Extract per-row embargo overrides that precede row publishAt so expandCampaignBom
  // does not abort the entire batch on a single embargo-violating row during triage.
  const rowEmbargoOverrides = new Map<number, string>();
  const sanitizedRows = opts.rows?.map((row, idx) => {
    const copy: Record<string, unknown> = { ...row };
    const rowSched = isPlainRecord(copy.schedule) ? { ...copy.schedule } : undefined;
    const pub =
      typeof rowSched?.publishAt === 'string'
        ? rowSched.publishAt
        : typeof copy.publishAt === 'string'
          ? copy.publishAt
          : undefined;
    const emb =
      typeof rowSched?.embargoUntil === 'string'
        ? rowSched.embargoUntil
        : typeof copy.embargoUntil === 'string'
          ? copy.embargoUntil
          : undefined;
    if (pub && emb && Date.parse(pub) < Date.parse(emb)) {
      rowEmbargoOverrides.set(idx, emb);
      if (rowSched) {
        delete rowSched.embargoUntil;
        copy.schedule = rowSched;
      }
      delete copy.embargoUntil;
    }
    return copy;
  });

  const scheduleCheck: Omit<CheckScheduleWindowsOptions, 'referencedAssets'> = {
    ...(opts.assetRights ? { assetRights: opts.assetRights } : {}),
    ...(opts.partnerAccessEndsAt ? { partnerAccessEndsAt: opts.partnerAccessEndsAt } : {}),
    ...(opts.campaignWindows ? { campaignWindows: opts.campaignWindows } : {}),
  };

  const plan = await expandCampaignBom(bom, {
    ...(sanitizedRows ? { rows: sanitizedRows } : {}),
    scheduleCheck,
  });

  const cells: TriagedBomCell[] = [];
  for (const cell of plan.cells) {
    const effectiveEmbargo =
      rowEmbargoOverrides.get(cell.rowIndex) ?? cell.schedule?.embargoUntil ?? opts.embargoUntil;
    const cellSchedule = cell.schedule
      ? {
          ...cell.schedule,
          ...(effectiveEmbargo ? { embargoUntil: effectiveEmbargo } : {}),
        }
      : undefined;

    const scheduleResult = checkScheduleWindows(
      { ...cell, ...(cellSchedule ? { schedule: cellSchedule } : {}) },
      bom.fields,
      scheduleCheck,
    );

    const baseScheduleFindings: TriagedCellFinding[] = scheduleResult.findings.map((f) => ({
      code: f.code,
      tone: f.tone,
      message: f.message,
      ...(f.assetId ? { assetId: f.assetId } : {}),
    }));

    const initialOverflow = evaluateCellOverflowFindings(cell, bom);
    const combinedInitial: BomCheckFinding[] = [
      ...baseScheduleFindings,
      ...initialOverflow,
    ];

    const repaired =
      cell.fallbacks.length > 0 && initialOverflow.length > 0
        ? await applyBomFallbacks(cell, combinedInitial, (candidateValues) => [
            ...baseScheduleFindings,
            ...evaluateCellOverflowFindings({ ...cell, values: candidateValues }, bom),
          ])
        : { values: cell.values, findings: combinedInitial, autoRepairs: [] };

    const finalFindings: TriagedCellFinding[] = repaired.findings
      .filter((f): f is BomCheckFinding & { tone: 'error' | 'warn' } => f.tone === 'error' || f.tone === 'warn')
      .map((f) => ({
        code: f.code,
        tone: f.tone,
        message: f.message ?? f.code,
      }));

    // Preserve assetId metadata on schedule findings
    for (const sf of baseScheduleFindings) {
      if (!sf.assetId) continue;
      const match = finalFindings.find((ff) => ff.code === sf.code && ff.message === sf.message);
      if (match) match.assetId = sf.assetId;
    }

    if (opts.runMcpCheck && opts.mcpClient) {
      const mcpRes = await opts.mcpClient.callMcpTool('lolly_check', {
        toolId: cell.toolId,
        inputs: repaired.values,
      });
      finalFindings.push(...extractMcpCheckFindings(mcpRes.structured));
    }

    const hasError = finalFindings.some((f) => f.tone === 'error');
    const hasWarn = finalFindings.some((f) => f.tone === 'warn');
    const status: 'clean' | 'warn' | 'error' = hasError ? 'error' : hasWarn ? 'warn' : 'clean';
    const suggestedColourway =
      scheduleResult.suggestedColourway ?? plan.suggestedColourways[cell.cellCoordinate];

    cells.push({
      cellCoordinate: cell.cellCoordinate,
      filenameStem: cell.filenameStem,
      rowIndex: cell.rowIndex,
      rowId: cell.rowId,
      stepId: cell.stepId,
      stepName: cell.stepName,
      toolId: cell.toolId,
      format: cell.format,
      ...(cell.channel ? { channel: cell.channel } : {}),
      ...(cell.locale ? { locale: cell.locale } : {}),
      ...(cell.surface ? { surface: cell.surface } : {}),
      ...(cell.colourway ? { colourway: cell.colourway } : {}),
      ...(suggestedColourway ? { suggestedColourway } : {}),
      ...(cellSchedule ? { schedule: { ...cellSchedule } } : {}),
      status,
      requiresHumanReview: status !== 'clean',
      findings: finalFindings,
      autoRepairs: repaired.autoRepairs,
    });
  }

  const exceptions = cells.filter((c) => c.requiresHumanReview);
  const cleanCells = cells.filter((c) => !c.requiresHumanReview);

  return {
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    totalCells: cells.length,
    cleanCount: cleanCells.length,
    exceptionCount: exceptions.length,
    exceptions,
    cleanCells,
    cells,
  };
}

export async function buildBomCalendarIcs(
  rawBom: unknown,
  opts: {
    rows?: ReadonlyArray<Record<string, unknown>>;
    calendarName?: string;
    nowIso?: string;
  } = {},
): Promise<CalendarIcsResult> {
  const bom = parseCampaignBomV1(rawBom);
  const plan = await expandCampaignBom(bom, {
    ...(opts.rows ? { rows: opts.rows } : {}),
  });

  const entries: CampaignIcsEntry[] = [];
  for (const cell of plan.cells) {
    const publishAt = cell.schedule?.publishAt;
    if (!publishAt) continue;
    const rawTitle =
      cell.values.title ??
      cell.values.headline ??
      cell.fieldContext.title ??
      cell.fieldContext.headline;
    const title =
      typeof rawTitle === 'string' && rawTitle.trim()
        ? `${rawTitle.trim()} (${cell.stepName})`
        : `${cell.stepName} [${cell.cellCoordinate}]`;
    const alt = synthesizeAltText(cell.values, cell.fieldContext, cell.stepName);
    entries.push({
      uid: `${plan.bomId}-${cell.cellCoordinate}`,
      title,
      publishAt,
      ...(cell.channel ? { channel: cell.channel } : {}),
      ...(cell.locale ? { locale: cell.locale } : {}),
      ...(cell.schedule?.status ? { status: cell.schedule.status } : {}),
      ...(alt ? { description: alt } : {}),
      ...(cell.utmUrl ? { url: cell.utmUrl } : {}),
    });
  }

  const calendarName = opts.calendarName?.trim() || bom.name;
  const ics = formatCampaignIcs(entries, {
    calendarName,
    ...(opts.nowIso ? { nowIso: opts.nowIso } : {}),
  });

  return {
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    calendarName,
    events: entries.length,
    entries,
    ics,
  };
}

export async function downloadVerifiedWebhookOutput(
  payload: Record<string, unknown>,
  opts: {
    fetchImpl?: typeof fetch;
    workBaseUrl?: string;
    workApiToken?: string;
  } = {},
): Promise<BinaryFetchResult | null> {
  const fetchFn = opts.fetchImpl ?? fetch;
  const rawUrl =
    typeof payload.outputUrl === 'string' && payload.outputUrl
      ? payload.outputUrl
      : typeof payload.archiveUrl === 'string' && payload.archiveUrl
        ? payload.archiveUrl
        : typeof payload.resultUrl === 'string' && payload.resultUrl
          ? payload.resultUrl
          : null;
  if (!rawUrl) return null;

  let resolvedUrl: string;
  // The Work API token goes to the Work server alone. An address on another host, such as
  // a storage bucket, is fetched without the token.
  let onWork = true;
  if (/^https?:\/\//i.test(rawUrl)) {
    resolvedUrl = rawUrl;
    const work = opts.workBaseUrl?.trim();
    onWork = Boolean(work) && new URL(normalizeBaseUrl(work!, 'workBaseUrl')).origin === new URL(rawUrl).origin;
  } else {
    const base = normalizeBaseUrl(opts.workBaseUrl ?? '', 'workBaseUrl');
    resolvedUrl = `${base}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
  }

  const headers: Record<string, string> = {};
  if (typeof payload.outputToken === 'string' && payload.outputToken.trim()) {
    headers['x-lw-render-token'] = payload.outputToken.trim();
  } else if (typeof payload.resultToken === 'string' && payload.resultToken.trim()) {
    headers['x-lw-job-token'] = payload.resultToken.trim();
  } else if (onWork && opts.workApiToken?.trim()) {
    headers.authorization = `Bearer ${opts.workApiToken.trim()}`;
  }

  const response = await fetchFn(resolvedUrl, { method: 'GET', headers });
  if (!response.ok) {
    throw new Error(`Failed to download callback output (${response.status}).`);
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  const actualSha256 = sha256HexBytes(bytes);

  const expectedSha =
    typeof payload.outputSha256 === 'string' && payload.outputSha256.trim()
      ? payload.outputSha256.trim().toLowerCase()
      : null;
  if (expectedSha && actualSha256 !== expectedSha) {
    throw new Error(
      `Downloaded output SHA-256 mismatch: expected ${expectedSha}, received ${actualSha256}.`,
    );
  }

  const mimeType =
    response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream';
  const subjectId =
    typeof payload.renderId === 'string'
      ? payload.renderId
      : typeof payload.batchId === 'string'
        ? payload.batchId
        : typeof payload.jobId === 'string'
          ? payload.jobId
          : 'output';
  const extFromMime = mimeType === 'image/png'
    ? 'png'
    : mimeType === 'image/jpeg'
      ? 'jpg'
      : mimeType === 'image/svg+xml'
        ? 'svg'
        : mimeType === 'application/pdf'
          ? 'pdf'
          : mimeType === 'application/zip'
            ? 'zip'
            : 'bin';

  return {
    bytes,
    mimeType,
    sha256: actualSha256,
    fileName: `${subjectId}.${extFromMime}`,
  };
}

export class LollyClient {
  private readonly creds: LollyCredentialsConfig;
  private readonly fetchImpl: typeof fetch;
  private rpcSeq = 0;

  constructor(options: LollyClientOptions) {
    this.creds = {
      mcpUrl: options.credentials.mcpUrl?.trim() ?? 'https://lolly.tools/api/mcp',
      mcpToken: options.credentials.mcpToken?.trim() ?? '',
      workBaseUrl: options.credentials.workBaseUrl?.trim() ?? '',
      workApiToken: options.credentials.workApiToken?.trim() ?? '',
      webhookSecret: options.credentials.webhookSecret?.trim() ?? '',
    };
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async callMcpTool(toolName: string, args: Record<string, unknown>): Promise<McpToolCallOutput> {
    const endpoint = normalizeBaseUrl(this.creds.mcpUrl, 'mcpUrl');
    this.rpcSeq += 1;
    const rpcId = `lolly-n8n-${this.rpcSeq}`;

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
    };
    if (this.creds.mcpToken) {
      headers.authorization = `Bearer ${this.creds.mcpToken}`;
    }

    const response = await this.fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: rpcId,
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(
        `MCP HTTP ${response.status} calling ${toolName}${errText ? `: ${errText.slice(0, 240)}` : ''}`,
      );
    }

    const envelope: unknown = await response.json();
    if (!isPlainRecord(envelope)) {
      throw new Error(`Invalid JSON-RPC response from ${toolName}.`);
    }
    if (isPlainRecord(envelope.error)) {
      const msg =
        typeof envelope.error.message === 'string'
          ? envelope.error.message
          : 'Unknown MCP JSON-RPC error';
      throw new Error(`MCP error in ${toolName}: ${msg}`);
    }

    const result = envelope.result;
    if (!isPlainRecord(result)) {
      throw new Error(`Missing result block in MCP response from ${toolName}.`);
    }

    const isError = result.isError === true;
    const contentBlocks = Array.isArray(result.content) ? result.content : [];
    const resources: McpExtractedResource[] = [];
    const textResources: McpExtractedTextResource[] = [];
    let firstText: string | undefined;

    for (let i = 0; i < contentBlocks.length; i += 1) {
      const block = contentBlocks[i];
      if (!isPlainRecord(block)) continue;
      if (block.type === 'text' && typeof block.text === 'string' && firstText === undefined) {
        firstText = block.text;
      } else if (block.type === 'resource' && isPlainRecord(block.resource)) {
        const res = block.resource;
        const uri = typeof res.uri === 'string' ? res.uri : `lolly://resource/${i + 1}`;
        const mimeType =
          typeof res.mimeType === 'string' && res.mimeType
            ? res.mimeType
            : 'application/octet-stream';
        if (typeof res.blob === 'string' && res.blob) {
          const fileName = fileNameFromUri(uri, `asset-${i + 1}.bin`);
          if (fileName.endsWith('packet.json') || mimeType === 'application/json') {
            const decoded = Buffer.from(res.blob, 'base64').toString('utf8');
            textResources.push({ uri, fileName, mimeType: 'application/json', text: decoded });
          } else {
            resources.push({
              uri,
              fileName,
              mimeType,
              base64: res.blob,
            });
          }
        } else if (typeof res.text === 'string') {
          textResources.push({
            uri,
            fileName: fileNameFromUri(uri, `resource-${i + 1}.txt`),
            mimeType,
            text: res.text,
          });
        }
      } else if (block.type === 'image' && typeof block.data === 'string' && block.data) {
        const mimeType =
          typeof block.mimeType === 'string' && block.mimeType ? block.mimeType : 'image/png';
        const ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';
        resources.push({
          uri: `lolly://image/${i + 1}.${ext}`,
          fileName: `image-${i + 1}.${ext}`,
          mimeType,
          base64: block.data,
        });
      }
    }

    let structured: Record<string, unknown> = {};
    if (isPlainRecord(result.structuredContent)) {
      structured = result.structuredContent;
    } else if (firstText) {
      try {
        const parsed: unknown = JSON.parse(firstText);
        if (isPlainRecord(parsed)) structured = parsed;
      } catch {
        structured = { message: firstText };
      }
    }

    if (isError) {
      const errMsg =
        typeof structured.message === 'string'
          ? structured.message
          : firstText ?? `MCP tool ${toolName} reported an error.`;
      throw new Error(errMsg);
    }

    return {
      ...(firstText !== undefined ? { text: firstText } : {}),
      structured,
      resources,
      textResources,
      isError: false,
    };
  }

  async bomRemotePreview(
    rawBom: unknown,
    rows?: ReadonlyArray<Record<string, unknown>>,
  ): Promise<Record<string, unknown>> {
    const bom = parseCampaignBomV1(rawBom);
    const out = await this.callMcpTool('lolly_bom', {
      mode: 'preview',
      bom,
      ...(rows ? { rows } : {}),
    });
    return out.structured;
  }

  async bomRemoteRun(
    rawBom: unknown,
    rows?: ReadonlyArray<Record<string, unknown>>,
  ): Promise<BomRunResult> {
    const bom = parseCampaignBomV1(rawBom);
    const out = await this.callMcpTool('lolly_bom', {
      mode: 'run',
      bom,
      ...(rows ? { rows } : {}),
    });

    const structured = out.structured;
    const rawDeliverables = Array.isArray(structured.deliverables) ? structured.deliverables : [];
    const deliverables: BomRunDeliverableOutput[] = [];

    if (rawDeliverables.length > 0) {
      for (let i = 0; i < rawDeliverables.length; i += 1) {
        const entry = rawDeliverables[i];
        if (!isPlainRecord(entry)) {
          throw new Error(`Invalid deliverable entry at index ${i} in lolly_bom run output.`);
        }
        const rawPacket = entry.packet ?? entry;
        const packet = validateReleasePacketV1(rawPacket);
        const filename =
          typeof entry.filename === 'string' && entry.filename
            ? entry.filename
            : packet.media.filename;
        const cellCoordinate =
          typeof entry.cellCoordinate === 'string' && entry.cellCoordinate
            ? entry.cellCoordinate
            : packet.cellCoordinate;

        const matchedResource =
          out.resources.find((r) => r.fileName === filename || r.uri.endsWith(`/${filename}`)) ??
          out.resources[i];

        deliverables.push({
          cellCoordinate,
          filename,
          packet,
          ...(matchedResource ? { resource: matchedResource } : {}),
        });
      }
    } else {
      const packetResources = out.textResources.filter((r) => r.fileName.endsWith('packet.json'));
      for (let i = 0; i < packetResources.length; i += 1) {
        const pktRes = packetResources[i]!;
        const parsed: unknown = JSON.parse(pktRes.text);
        const packet = validateReleasePacketV1(parsed);
        const filename = packet.media.filename;
        const matchedResource =
          out.resources.find((r) => r.fileName === filename || r.uri.endsWith(`/${filename}`)) ??
          out.resources[i];
        deliverables.push({
          cellCoordinate: packet.cellCoordinate,
          filename,
          packet,
          ...(matchedResource ? { resource: matchedResource } : {}),
        });
      }
    }

    return {
      bomId: typeof structured.bomId === 'string' ? structured.bomId : bom.id,
      bomVersion: typeof structured.bomVersion === 'number' ? structured.bomVersion : bom.version,
      editionDigest:
        typeof structured.editionDigest === 'string'
          ? structured.editionDigest
          : deliverables[0]?.packet.editionDigest ?? '',
      ingredientsRendered:
        typeof structured.ingredientsRendered === 'number' ? structured.ingredientsRendered : 0,
      deliverables,
      ...(typeof structured.ics === 'string' ? { ics: structured.ics } : {}),
      ...(typeof structured.events === 'number' ? { events: structured.events } : {}),
    };
  }

  private async workRequestJson(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: Record<string, unknown>,
    extraHeaders?: Record<string, string>,
  ): Promise<Record<string, unknown>> {
    const base = normalizeBaseUrl(this.creds.workBaseUrl, 'workBaseUrl');
    const headers: Record<string, string> = {
      accept: 'application/json',
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(this.creds.workApiToken ? { authorization: `Bearer ${this.creds.workApiToken}` } : {}),
      ...extraHeaders,
    };

    const response = await this.fetchImpl(`${base}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `Lolly Work ${method} ${path} failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ''}`,
      );
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('text/calendar')) {
      const ics = await response.text();
      return { ics };
    }

    const payload: unknown = await response.json();
    if (isPlainRecord(payload)) return payload;
    return { data: toJsonValue(payload) };
  }

  async createCampaign(
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    return this.workRequestJson(
      'POST',
      '/api/v1/campaigns',
      body,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }

  async getCampaign(campaignId: string): Promise<Record<string, unknown>> {
    const id = encodeSegment(campaignId, 'campaignId');
    return this.workRequestJson('GET', `/api/v1/campaigns/${id}`);
  }

  async approveCampaignSlice(
    campaignId: string,
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    const id = encodeSegment(campaignId, 'campaignId');
    return this.workRequestJson(
      'POST',
      `/api/v1/campaigns/${id}/approvals`,
      body,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }

  async getCampaignCalendarIcs(campaignId: string): Promise<{ campaignId: string; ics: string }> {
    const id = encodeSegment(campaignId, 'campaignId');
    const base = normalizeBaseUrl(this.creds.workBaseUrl, 'workBaseUrl');
    const headers: Record<string, string> = {
      accept: 'text/calendar, application/json',
      ...(this.creds.workApiToken ? { authorization: `Bearer ${this.creds.workApiToken}` } : {}),
    };
    const response = await this.fetchImpl(`${base}/api/v1/campaigns/${id}/calendar.ics`, {
      method: 'GET',
      headers,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `Lolly Work GET /api/v1/campaigns/${id}/calendar.ics failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ''}`,
      );
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const parsed: unknown = await response.json();
      if (isPlainRecord(parsed) && typeof parsed.ics === 'string') {
        return { campaignId, ics: parsed.ics };
      }
    }
    const ics = await response.text();
    return { campaignId, ics };
  }

  async createRender(
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    return this.workRequestJson(
      'POST',
      '/api/v1/renders',
      body,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }

  async getRender(renderId: string): Promise<Record<string, unknown>> {
    const id = encodeSegment(renderId, 'renderId');
    return this.workRequestJson('GET', `/api/v1/renders/${id}`);
  }

  async downloadRenderOutput(
    renderId: string,
    outputName = 'default',
    renderToken?: string,
  ): Promise<BinaryFetchResult> {
    const id = encodeSegment(renderId, 'renderId');
    const outName = encodeSegment(outputName, 'outputName');
    const base = normalizeBaseUrl(this.creds.workBaseUrl, 'workBaseUrl');
    const headers: Record<string, string> = {};
    if (renderToken?.trim()) {
      headers['x-lw-render-token'] = renderToken.trim();
    } else if (this.creds.workApiToken) {
      headers.authorization = `Bearer ${this.creds.workApiToken}`;
    }

    const response = await this.fetchImpl(`${base}/api/v1/renders/${id}/output/${outName}`, {
      method: 'GET',
      headers,
    });
    if (!response.ok) {
      throw new Error(
        `Lolly Work GET /api/v1/renders/${id}/output/${outName} failed (${response.status}).`,
      );
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const mimeType =
      response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream';
    const ext = mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/jpeg'
        ? 'jpg'
        : mimeType === 'image/svg+xml'
          ? 'svg'
          : mimeType === 'application/pdf'
            ? 'pdf'
            : 'bin';

    return {
      bytes,
      mimeType,
      sha256: sha256HexBytes(bytes),
      fileName: `${renderId}.${ext}`,
    };
  }

  async createBatch(
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    return this.workRequestJson(
      'POST',
      '/api/v1/render-batches',
      body,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }

  async getBatch(batchId: string): Promise<Record<string, unknown>> {
    const id = encodeSegment(batchId, 'batchId');
    return this.workRequestJson('GET', `/api/v1/render-batches/${id}`);
  }

  async deliverRender(
    renderId: string,
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    const id = encodeSegment(renderId, 'renderId');
    return this.workRequestJson(
      'POST',
      `/api/v1/renders/${id}/deliveries`,
      body,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }

  async deliverCampaign(
    campaignId: string,
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    const id = encodeSegment(campaignId, 'campaignId');
    return this.workRequestJson(
      'POST',
      `/api/v1/campaigns/${id}/deliveries`,
      body,
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }

  async getDelivery(deliveryId: string): Promise<Record<string, unknown>> {
    const id = encodeSegment(deliveryId, 'deliveryId');
    return this.workRequestJson('GET', `/api/v1/deliveries/${id}`);
  }

  async retryDelivery(
    deliveryId: string,
    idempotencyKey?: string,
  ): Promise<Record<string, unknown>> {
    const id = encodeSegment(deliveryId, 'deliveryId');
    return this.workRequestJson(
      'POST',
      `/api/v1/deliveries/${id}/retry`,
      {},
      idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
  }
}
