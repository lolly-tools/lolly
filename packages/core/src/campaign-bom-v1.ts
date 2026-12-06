// SPDX-License-Identifier: MPL-2.0
/**
 * Campaign Bill of Materials (`lolly/campaign-bom-v1`), Variant Matrix, Schedule Envelope,
 * and Release Packet (`lolly/release-packet-v1`) contracts for Lolly 1.2.5.
 *
 * Pure data contracts and bounded validators with zero DOM, filesystem, or network calls.
 */

export const CAMPAIGN_BOM_FORMAT = 'lolly/campaign-bom-v1' as const;
export const CAMPAIGN_BOM_VERSION = 1 as const;
export const RELEASE_PACKET_FORMAT = 'lolly/release-packet-v1' as const;
export const RELEASE_PACKET_VERSION = 1 as const;

export const BOM_MAX_JSON_BYTES = 512_000;
export const BOM_MAX_FIELDS = 64;
export const BOM_MAX_STEPS = 24;
export const BOM_MAX_DAG_DEPTH = 4;
export const BOM_MAX_AXES = 4;
export const BOM_MAX_AXIS_ENTRIES = 200;
export const BOM_DEFAULT_MAX_CELLS = 500;
export const BOM_HARD_MAX_CELLS = 2000;

export const BOM_FIELD_TYPES = ['text', 'longtext', 'url', 'number', 'choice', 'asset', 'date'] as const;
export type BomFieldTypeV1 = (typeof BOM_FIELD_TYPES)[number];

export const BOM_STEP_ROLES = ['ingredient', 'deliverable'] as const;
export type BomStepRoleV1 = (typeof BOM_STEP_ROLES)[number];

export const BOM_FORMATS = [
  'svg', 'png', 'jpg', 'jpeg', 'webp', 'pdf', 'pdf-cmyk',
  'mp4', 'webm', 'gif', 'apng', 'html', 'zip', 'pptx', 'ics',
] as const;
export type BomFormatV1 = (typeof BOM_FORMATS)[number];

export const BOM_UNITS = ['px', 'mm', 'cm', 'in', 'pt'] as const;
export type BomUnitV1 = (typeof BOM_UNITS)[number];

export const SCHEDULE_STATUSES = [
  'planned', 'ready', 'needs-fix', 'in-review', 'approved',
  'scheduled', 'published', 'expired', 'withdrawn',
] as const;
export type ScheduleStatusV1 = (typeof SCHEDULE_STATUSES)[number];

export const BOM_AXIS_KINDS = ['story', 'surface', 'locale', 'colourway', 'custom'] as const;
export type BomAxisKindV1 = (typeof BOM_AXIS_KINDS)[number];

export const DATA_SOURCE_KINDS = ['csv', 'xlsx', 'google-sheets', 'airtable'] as const;
export type DataSourceKindV1 = (typeof DATA_SOURCE_KINDS)[number];

export interface TabularColumnMappingV1 {
  keyColumn?: string;
  localeColumn?: string;
  dirColumn?: string;
  colourwayColumn?: string;
  publishAtColumn?: string;
  embargoUntilColumn?: string;
  expiresAtColumn?: string;
  channelColumn?: string;
  fieldColumns?: Record<string, string>;
  statusWritebackColumn?: string;
  urlWritebackColumn?: string;
}

export interface DataSourceDescriptorV1 {
  kind: DataSourceKindV1;
  label?: string;
  path?: string;
  delimiter?: ',' | '\t' | ';' | '|';
  sheet?: string | number;
  spreadsheetId?: string;
  range?: string;
  baseId?: string;
  table?: string;
  view?: string;
  filterByFormula?: string;
  mapping?: TabularColumnMappingV1;
  keyColumn?: string;
  statusWritebackColumn?: string;
  urlWritebackColumn?: string;
}

export interface ScheduleEnvelopeV1 {
  publishAt?: string;
  timezone?: string;
  embargoUntil?: string;
  expiresAt?: string;
  channel?: string;
  destinationId?: string;
  status?: ScheduleStatusV1;
}

export interface BomFieldV1 {
  id: string;
  label: string;
  type: BomFieldTypeV1;
  required?: boolean;
  maxLength?: number;
  default?: string | number;
  options?: string[];
}

export type BomBindingSourceV1 =
  | { $field: string }
  | { $step: string }
  | { $axis: string }
  | { $utm: { field: string; source?: string; medium?: string; campaign?: string; content?: string } };

export interface BomBindingV1 {
  input: string;
  box?: string;
  property?: string;
  from: BomBindingSourceV1;
}

export interface BomFallbackRuleV1 {
  input: string;
  onFinding?: string;
  candidates: Array<string | number | { $field: string }>;
}

export interface BomStepV1 {
  id: string;
  name: string;
  role: BomStepRoleV1;
  toolId: string;
  format: BomFormatV1;
  channel?: string;
  sizeSet?: string;
  surfaces?: string[];
  width?: number;
  height?: number;
  unit?: BomUnitV1;
  dpi?: number;
  values?: Record<string, unknown>;
  bindings?: BomBindingV1[];
  fallbacks?: BomFallbackRuleV1[];
  schedule?: ScheduleEnvelopeV1;
}

export interface MatrixAxisEntryV1 {
  id: string;
  label?: string;
  locale?: string;
  dir?: 'ltr' | 'rtl';
  colourway?: string;
  surface?: string;
  width?: number;
  height?: number;
  unit?: BomUnitV1;
  dpi?: number;
  format?: BomFormatV1;
  channel?: string;
  values?: Record<string, unknown>;
  schedule?: ScheduleEnvelopeV1;
}

export interface MatrixAxisV1 {
  id: string;
  kind: BomAxisKindV1;
  label?: string;
  entries: MatrixAxisEntryV1[];
}

export type MatrixPredicateV1 = Record<string, string | readonly string[]>;

export interface VariantMatrixV1 {
  axes: MatrixAxisV1[];
  include?: MatrixPredicateV1[];
  exclude?: MatrixPredicateV1[];
  maxCells?: number;
}

export interface CampaignBomV1 {
  schema: typeof CAMPAIGN_BOM_FORMAT;
  version: number;
  id: string;
  name: string;
  description?: string;
  communication?: string;
  designSystem?: { id?: string; revision?: string };
  dataSource?: DataSourceDescriptorV1;
  fields: BomFieldV1[];
  steps: BomStepV1[];
  matrix?: VariantMatrixV1;
  schedule?: ScheduleEnvelopeV1;
  patches?: Record<string, Record<string, unknown>>;
}

export interface ReleasePacketMediaV1 {
  filename: string;
  format: BomFormatV1;
  mime: string;
  width?: number;
  height?: number;
  unit?: BomUnitV1;
  durationSec?: number;
  sha256: string;
  sizeBytes: number;
  c2paSigned: boolean;
}

export interface ReleasePacketEditorialV1 {
  title?: string;
  postCopy?: string;
  altText?: string;
  ctaLabel?: string;
  utmUrl?: string;
  hashtags?: string[];
}

export interface ReleasePacketGovernanceV1 {
  designSystemRevision?: string;
  ingredientStepDigests?: Record<string, string>;
  autoRepairs?: Array<{ input: string; chosen: string | number }>;
  rightsValidUntil?: string;
  preflightStatus: 'clean' | 'warn' | 'error';
  approvedBy?: string;
  approvalId?: string;
}

export interface ReleasePacketV1 {
  schema: typeof RELEASE_PACKET_FORMAT;
  version: typeof RELEASE_PACKET_VERSION;
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  cellCoordinate: string;
  stepId: string;
  toolId: string;
  channel?: string;
  locale?: string;
  dir?: 'ltr' | 'rtl';
  colourway?: string;
  communicationKind?: string;
  media: ReleasePacketMediaV1;
  editorial: ReleasePacketEditorialV1;
  schedule?: ScheduleEnvelopeV1;
  governance: ReleasePacketGovernanceV1;
}

const SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const INPUT_ID_RE = /^[a-zA-Z_$][a-zA-Z0-9._$-]{0,63}$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FORMAT_SET = new Set<string>(BOM_FORMATS);
const UNIT_SET = new Set<string>(BOM_UNITS);
const ROLE_SET = new Set<string>(BOM_STEP_ROLES);
const FIELD_TYPE_SET = new Set<string>(BOM_FIELD_TYPES);
const AXIS_KIND_SET = new Set<string>(BOM_AXIS_KINDS);
const STATUS_SET = new Set<string>(SCHEDULE_STATUSES);
const DATA_SOURCE_KIND_SET = new Set<string>(DATA_SOURCE_KINDS);
const SECRET_BEARING_KEYS = new Set([
  'apikey', 'token', 'accesstoken', 'refreshtoken', 'bearer',
  'pat', 'secret', 'clientsecret', 'authorization', 'password', 'credentials',
]);
const DATA_SOURCE_ALLOWED_KEYS = new Set([
  'kind', 'label', 'path', 'delimiter', 'sheet', 'spreadsheetId', 'range',
  'baseId', 'table', 'view', 'filterByFormula', 'mapping',
  'keyColumn', 'statusWritebackColumn', 'urlWritebackColumn',
]);
const COLUMN_MAPPING_ALLOWED_KEYS = new Set([
  'keyColumn', 'localeColumn', 'dirColumn', 'colourwayColumn',
  'publishAtColumn', 'embargoUntilColumn', 'expiresAtColumn', 'channelColumn',
  'fieldColumns', 'statusWritebackColumn', 'urlWritebackColumn',
]);
const SPREADSHEET_ID_RE = /^[a-zA-Z0-9-_]{10,128}$/;
const AIRTABLE_BASE_ID_RE = /^app[a-zA-Z0-9]{8,32}$/;
const UNSAFE_SEGMENT_CHARS_RE = /[?#\\/]/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

function hasAsciiControlChars(s: string, allowWhitespace = false): boolean {
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (allowWhitespace && (code === 9 || code === 10 || code === 13)) continue;
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function isSafeJson(v: unknown, depth = 0): boolean {
  if (depth > 20) return false;
  if (v === null || v === undefined || typeof v === 'boolean' || typeof v === 'string') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every((item) => isSafeJson(item, depth + 1));
  if (!isPlainRecord(v)) return false;
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_KEYS.has(k) || !isSafeJson(val, depth + 1)) return false;
  }
  return true;
}

function assertSlug(v: unknown, label: string): string {
  if (typeof v !== 'string' || !SLUG_RE.test(v) || FORBIDDEN_KEYS.has(v)) {
    throw new Error(`Invalid ${label}: expected 1..64 safe identifier characters.`);
  }
  return v;
}

function assertBoundedText(v: unknown, label: string, max = 240): string {
  if (typeof v !== 'string' || v.trim().length === 0 || v.length > max) {
    throw new Error(`Invalid ${label}: expected 1..${max} characters.`);
  }
  return v;
}

function rejectSecretBearingKeys(v: unknown, label: string): void {
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) rejectSecretBearingKeys(v[i], `${label}[${i}]`);
    return;
  }
  if (!isPlainRecord(v)) return;
  for (const [k, child] of Object.entries(v)) {
    const normalized = k.toLowerCase().replace(/[_-]/g, '');
    if (SECRET_BEARING_KEYS.has(normalized)) {
      throw new Error(`Refusing secret-bearing key "${k}" in ${label}: credentials must stay outside Campaign BOM files.`);
    }
    rejectSecretBearingKeys(child, `${label}.${k}`);
  }
}

function parseTabularColumnMapping(raw: unknown, label: string): TabularColumnMappingV1 {
  if (!isPlainRecord(raw)) throw new Error(`Invalid ${label}: expected an object.`);
  for (const k of Object.keys(raw)) {
    if (!COLUMN_MAPPING_ALLOWED_KEYS.has(k)) {
      throw new Error(`Unknown property "${k}" in ${label}.`);
    }
  }
  const out: TabularColumnMappingV1 = {};
  const colProps = [
    'keyColumn', 'localeColumn', 'dirColumn', 'colourwayColumn',
    'publishAtColumn', 'embargoUntilColumn', 'expiresAtColumn', 'channelColumn',
    'statusWritebackColumn', 'urlWritebackColumn',
  ] as const;
  for (const prop of colProps) {
    if (raw[prop] !== undefined) {
      const col = assertBoundedText(raw[prop], `${label}.${prop}`, 120);
      if (hasAsciiControlChars(col)) throw new Error(`Invalid ${label}.${prop}: control characters are not allowed.`);
      out[prop] = col;
    }
  }
  if (raw.fieldColumns !== undefined) {
    if (!isPlainRecord(raw.fieldColumns) || Object.keys(raw.fieldColumns).length > BOM_MAX_FIELDS) {
      throw new Error(`Invalid ${label}.fieldColumns: expected up to ${BOM_MAX_FIELDS} field entries.`);
    }
    const fieldColumns: Record<string, string> = {};
    for (const [fid, colName] of Object.entries(raw.fieldColumns)) {
      const safeFid = assertSlug(fid, `${label}.fieldColumns.${fid}`);
      const safeCol = assertBoundedText(colName, `${label}.fieldColumns.${safeFid}`, 120);
      if (hasAsciiControlChars(safeCol)) throw new Error(`Invalid ${label}.fieldColumns.${safeFid}.`);
      fieldColumns[safeFid] = safeCol;
    }
    out.fieldColumns = fieldColumns;
  }
  return out;
}

export function parseDataSourceDescriptorV1(raw: unknown, label = 'dataSource'): DataSourceDescriptorV1 {
  if (!isPlainRecord(raw) || !isSafeJson(raw)) {
    throw new Error(`Invalid ${label}: expected a JSON object.`);
  }
  rejectSecretBearingKeys(raw, label);
  for (const k of Object.keys(raw)) {
    if (!DATA_SOURCE_ALLOWED_KEYS.has(k)) {
      throw new Error(`Unknown property "${k}" in ${label}.`);
    }
  }
  if (typeof raw.kind !== 'string' || !DATA_SOURCE_KIND_SET.has(raw.kind)) {
    throw new Error(`Invalid ${label}.kind: expected one of ${DATA_SOURCE_KINDS.join(', ')}.`);
  }
  const kind = raw.kind as DataSourceKindV1;
  const out: DataSourceDescriptorV1 = { kind };

  if (raw.label !== undefined) out.label = assertBoundedText(raw.label, `${label}.label`, 160);
  if (raw.path !== undefined) {
    const p = assertBoundedText(raw.path, `${label}.path`, 512);
    if (hasAsciiControlChars(p)) throw new Error(`Invalid ${label}.path: control characters are not allowed.`);
    out.path = p;
  }
  if (raw.delimiter !== undefined) {
    if (raw.delimiter !== ',' && raw.delimiter !== '\t' && raw.delimiter !== ';' && raw.delimiter !== '|') {
      throw new Error(`Invalid ${label}.delimiter: expected ",", "\\t", ";" or "|".`);
    }
    out.delimiter = raw.delimiter;
  }
  if (raw.sheet !== undefined) {
    if (typeof raw.sheet === 'number') {
      if (!Number.isSafeInteger(raw.sheet) || raw.sheet < 0 || raw.sheet > 255) {
        throw new Error(`Invalid ${label}.sheet: expected 0..255 worksheet index.`);
      }
      out.sheet = raw.sheet;
    } else {
      const sh = assertBoundedText(raw.sheet, `${label}.sheet`, 100);
      if (hasAsciiControlChars(sh)) throw new Error(`Invalid ${label}.sheet.`);
      out.sheet = sh;
    }
  }
  if (raw.spreadsheetId !== undefined) {
    if (typeof raw.spreadsheetId !== 'string' || !SPREADSHEET_ID_RE.test(raw.spreadsheetId)) {
      throw new Error(`Invalid ${label}.spreadsheetId: expected 10..128 alphanumeric, "-" or "_" characters.`);
    }
    out.spreadsheetId = raw.spreadsheetId;
  }
  if (raw.range !== undefined) {
    if (
      typeof raw.range !== 'string'
      || raw.range.length > 128
      || !raw.range.trim()
      || UNSAFE_SEGMENT_CHARS_RE.test(raw.range)
      || hasAsciiControlChars(raw.range)
    ) {
      throw new Error(`Invalid ${label}.range: expected 1..128 safe A1 range characters.`);
    }
    out.range = raw.range;
  }
  if (raw.baseId !== undefined) {
    if (typeof raw.baseId !== 'string' || !AIRTABLE_BASE_ID_RE.test(raw.baseId)) {
      throw new Error(`Invalid ${label}.baseId: expected Airtable base ID matching app[a-zA-Z0-9]{8,32}.`);
    }
    out.baseId = raw.baseId;
  }
  if (raw.table !== undefined) {
    if (
      typeof raw.table !== 'string'
      || raw.table.length > 128
      || !raw.table.trim()
      || UNSAFE_SEGMENT_CHARS_RE.test(raw.table)
      || hasAsciiControlChars(raw.table)
      || raw.table === '.'
      || raw.table === '..'
    ) {
      throw new Error(`Invalid ${label}.table: expected 1..128 safe table identifier characters.`);
    }
    out.table = raw.table;
  }
  if (raw.view !== undefined) {
    const view = assertBoundedText(raw.view, `${label}.view`, 128);
    if (hasAsciiControlChars(view)) throw new Error(`Invalid ${label}.view.`);
    out.view = view;
  }
  if (raw.filterByFormula !== undefined) {
    const formula = assertBoundedText(raw.filterByFormula, `${label}.filterByFormula`, 500);
    if (hasAsciiControlChars(formula, true)) throw new Error(`Invalid ${label}.filterByFormula.`);
    out.filterByFormula = formula;
  }
  if (raw.mapping !== undefined) {
    out.mapping = parseTabularColumnMapping(raw.mapping, `${label}.mapping`);
  }
  for (const shortKey of ['keyColumn', 'statusWritebackColumn', 'urlWritebackColumn'] as const) {
    if (raw[shortKey] !== undefined) {
      const col = assertBoundedText(raw[shortKey], `${label}.${shortKey}`, 120);
      if (hasAsciiControlChars(col)) throw new Error(`Invalid ${label}.${shortKey}.`);
      out[shortKey] = col;
    }
  }
  if (kind === 'google-sheets' && !out.spreadsheetId) {
    throw new Error(`Invalid ${label}: spreadsheetId is required when kind is "google-sheets".`);
  }
  if (kind === 'airtable' && (!out.baseId || !out.table)) {
    throw new Error(`Invalid ${label}: baseId and table are required when kind is "airtable".`);
  }
  return out;
}

export function parseScheduleEnvelopeV1(raw: unknown, label = 'schedule'): ScheduleEnvelopeV1 {
  if (!isPlainRecord(raw)) throw new Error(`Invalid ${label}: expected an object.`);
  const out: ScheduleEnvelopeV1 = {};
  for (const key of ['publishAt', 'embargoUntil', 'expiresAt'] as const) {
    if (raw[key] !== undefined) {
      if (typeof raw[key] !== 'string' || !ISO_DATE_RE.test(raw[key]) || Number.isNaN(Date.parse(raw[key]))) {
        throw new Error(`Invalid ${label}.${key}: expected ISO-8601 date or timestamp.`);
      }
      out[key] = raw[key];
    }
  }
  if (out.embargoUntil && out.publishAt && Date.parse(out.publishAt) < Date.parse(out.embargoUntil)) {
    throw new Error(`Invalid ${label}: publishAt cannot precede embargoUntil.`);
  }
  if (out.publishAt && out.expiresAt && Date.parse(out.expiresAt) <= Date.parse(out.publishAt)) {
    throw new Error(`Invalid ${label}: expiresAt must be after publishAt.`);
  }
  if (raw.timezone !== undefined) out.timezone = assertBoundedText(raw.timezone, `${label}.timezone`, 64);
  if (raw.channel !== undefined) out.channel = assertSlug(raw.channel, `${label}.channel`);
  if (raw.destinationId !== undefined) out.destinationId = assertSlug(raw.destinationId, `${label}.destinationId`);
  if (raw.status !== undefined) {
    if (typeof raw.status !== 'string' || !STATUS_SET.has(raw.status)) {
      throw new Error(`Invalid ${label}.status.`);
    }
    out.status = raw.status as ScheduleStatusV1;
  }
  return out;
}

/**
 * Verify that BOM steps form a DAG with depth <= BOM_MAX_DAG_DEPTH (4), that
 * `$step` references point only to `ingredient` steps, and return steps in
 * deterministic topological order.
 */
export function topologicalBomSteps(steps: readonly BomStepV1[]): Array<{ step: BomStepV1; depth: number; dependsOn: string[] }> {
  const byId = new Map<string, BomStepV1>();
  for (const s of steps) {
    if (byId.has(s.id)) throw new Error(`Duplicate BOM step id "${s.id}".`);
    byId.set(s.id, s);
  }

  const depsOf = new Map<string, string[]>();
  for (const s of steps) {
    const deps = new Set<string>();
    for (const b of s.bindings ?? []) {
      if ('$step' in b.from) {
        const targetId = b.from.$step;
        if (targetId === s.id) throw new Error(`Step "${s.id}" cannot depend on its own output.`);
        const target = byId.get(targetId);
        if (!target) throw new Error(`Step "${s.id}" references unknown upstream step "${targetId}".`);
        if (target.role !== 'ingredient') {
          throw new Error(`Step "${s.id}" references "${targetId}", which has role "${target.role}" instead of "ingredient".`);
        }
        deps.add(targetId);
      }
    }
    depsOf.set(s.id, [...deps]);
  }

  const state = new Map<string, 'visiting' | 'done'>();
  const depthMap = new Map<string, number>();
  const ordered: Array<{ step: BomStepV1; depth: number; dependsOn: string[] }> = [];

  const visit = (id: string): number => {
    const cur = state.get(id);
    if (cur === 'visiting') throw new Error(`Cycle detected in BOM step graph at "${id}".`);
    if (cur === 'done') return depthMap.get(id)!;
    state.set(id, 'visiting');
    const deps = depsOf.get(id) ?? [];
    let maxParent = 0;
    for (const dep of deps) {
      maxParent = Math.max(maxParent, visit(dep));
    }
    const depth = maxParent + 1;
    if (depth > BOM_MAX_DAG_DEPTH) {
      throw new Error(`Step "${id}" exceeds maximum BOM graph depth (${BOM_MAX_DAG_DEPTH}).`);
    }
    state.set(id, 'done');
    depthMap.set(id, depth);
    ordered.push({ step: byId.get(id)!, depth, dependsOn: deps });
    return depth;
  };

  for (const s of steps) visit(s.id);
  return ordered;
}

export function parseCampaignBomV1(raw: unknown): CampaignBomV1 {
  const encoded = JSON.stringify(raw);
  if (!encoded || encoded.length > BOM_MAX_JSON_BYTES || !isPlainRecord(raw) || !isSafeJson(raw)) {
    throw new Error('Invalid Campaign BOM payload.');
  }
  if (raw.schema !== CAMPAIGN_BOM_FORMAT) {
    throw new Error(`Unsupported BOM schema: expected "${CAMPAIGN_BOM_FORMAT}".`);
  }
  if (typeof raw.version !== 'number' || !Number.isSafeInteger(raw.version) || raw.version < 1) {
    throw new Error('Invalid BOM version: expected a positive integer.');
  }
  const id = assertSlug(raw.id, 'id');
  const name = assertBoundedText(raw.name, 'name', 160);
  const description = raw.description !== undefined ? assertBoundedText(raw.description, 'description', 1000) : undefined;
  const communication = raw.communication !== undefined ? assertSlug(raw.communication, 'communication') : undefined;

  let designSystem: { id?: string; revision?: string } | undefined;
  if (raw.designSystem !== undefined) {
    if (!isPlainRecord(raw.designSystem)) throw new Error('Invalid designSystem block.');
    designSystem = {
      ...(raw.designSystem.id !== undefined ? { id: assertBoundedText(raw.designSystem.id, 'designSystem.id', 120) } : {}),
      ...(raw.designSystem.revision !== undefined ? { revision: assertBoundedText(raw.designSystem.revision, 'designSystem.revision', 120) } : {}),
    };
  }
  const dataSource = raw.dataSource !== undefined ? parseDataSourceDescriptorV1(raw.dataSource, 'dataSource') : undefined;

  if (!Array.isArray(raw.fields) || raw.fields.length > BOM_MAX_FIELDS) {
    throw new Error(`Invalid BOM fields: expected 0..${BOM_MAX_FIELDS} entries.`);
  }
  const fieldIds = new Set<string>();
  const fields: BomFieldV1[] = raw.fields.map((f, idx) => {
    if (!isPlainRecord(f)) throw new Error(`Invalid field at index ${idx}.`);
    const fid = assertSlug(f.id, `fields[${idx}].id`);
    if (fieldIds.has(fid)) throw new Error(`Duplicate field id "${fid}".`);
    fieldIds.add(fid);
    const label = assertBoundedText(f.label, `fields[${idx}].label`, 120);
    if (typeof f.type !== 'string' || !FIELD_TYPE_SET.has(f.type)) {
      throw new Error(`Invalid field type on "${fid}".`);
    }
    const out: BomFieldV1 = { id: fid, label, type: f.type as BomFieldTypeV1 };
    if (f.required !== undefined) {
      if (typeof f.required !== 'boolean') throw new Error(`Invalid required flag on "${fid}".`);
      out.required = f.required;
    }
    if (f.maxLength !== undefined) {
      if (typeof f.maxLength !== 'number' || !Number.isSafeInteger(f.maxLength) || f.maxLength < 1 || f.maxLength > 10_000) {
        throw new Error(`Invalid maxLength on "${fid}".`);
      }
      out.maxLength = f.maxLength;
    }
    if (f.default !== undefined) {
      if (typeof f.default !== 'string' && typeof f.default !== 'number') {
        throw new Error(`Invalid default on "${fid}".`);
      }
      out.default = f.default;
    }
    if (f.options !== undefined) {
      if (!Array.isArray(f.options) || !f.options.length || f.options.length > 100 || !f.options.every((o) => typeof o === 'string' && o.length <= 160)) {
        throw new Error(`Invalid options on "${fid}".`);
      }
      out.options = [...f.options];
    }
    return out;
  });

  let matrix: VariantMatrixV1 | undefined;
  const axisIds = new Set<string>();
  if (raw.matrix !== undefined) {
    if (!isPlainRecord(raw.matrix) || !Array.isArray(raw.matrix.axes) || raw.matrix.axes.length > BOM_MAX_AXES) {
      throw new Error(`Invalid matrix: expected 0..${BOM_MAX_AXES} axes.`);
    }
    const axes: MatrixAxisV1[] = raw.matrix.axes.map((ax, i) => {
      if (!isPlainRecord(ax)) throw new Error(`Invalid matrix axis at ${i}.`);
      const aid = assertSlug(ax.id, `matrix.axes[${i}].id`);
      if (axisIds.has(aid)) throw new Error(`Duplicate matrix axis id "${aid}".`);
      axisIds.add(aid);
      if (typeof ax.kind !== 'string' || !AXIS_KIND_SET.has(ax.kind)) {
        throw new Error(`Invalid matrix axis kind on "${aid}".`);
      }
      if (!Array.isArray(ax.entries) || !ax.entries.length || ax.entries.length > BOM_MAX_AXIS_ENTRIES) {
        throw new Error(`Axis "${aid}" must declare 1..${BOM_MAX_AXIS_ENTRIES} entries.`);
      }
      const entryIds = new Set<string>();
      const entries: MatrixAxisEntryV1[] = ax.entries.map((ent, j) => {
        if (!isPlainRecord(ent)) throw new Error(`Invalid entry ${j} in axis "${aid}".`);
        const eid = assertSlug(ent.id, `matrix.axes[${i}].entries[${j}].id`);
        if (entryIds.has(eid)) throw new Error(`Duplicate entry "${eid}" in axis "${aid}".`);
        entryIds.add(eid);
        const item: MatrixAxisEntryV1 = { id: eid };
        if (ent.label !== undefined) item.label = assertBoundedText(ent.label, `${aid}.${eid}.label`, 120);
        if (ent.locale !== undefined) item.locale = assertBoundedText(ent.locale, `${aid}.${eid}.locale`, 35);
        if (ent.dir !== undefined) {
          if (ent.dir !== 'ltr' && ent.dir !== 'rtl') throw new Error(`Invalid dir on "${aid}.${eid}".`);
          item.dir = ent.dir;
        }
        if (ent.colourway !== undefined) item.colourway = assertSlug(ent.colourway, `${aid}.${eid}.colourway`);
        if (ent.surface !== undefined) item.surface = assertSlug(ent.surface, `${aid}.${eid}.surface`);
        if (ent.width !== undefined) {
          if (typeof ent.width !== 'number' || !Number.isFinite(ent.width) || ent.width <= 0 || ent.width > 16384) throw new Error(`Invalid width on "${aid}.${eid}".`);
          item.width = ent.width;
        }
        if (ent.height !== undefined) {
          if (typeof ent.height !== 'number' || !Number.isFinite(ent.height) || ent.height <= 0 || ent.height > 16384) throw new Error(`Invalid height on "${aid}.${eid}".`);
          item.height = ent.height;
        }
        if (ent.unit !== undefined) {
          if (typeof ent.unit !== 'string' || !UNIT_SET.has(ent.unit)) throw new Error(`Invalid unit on "${aid}.${eid}".`);
          item.unit = ent.unit as BomUnitV1;
        }
        if (ent.dpi !== undefined) {
          if (typeof ent.dpi !== 'number' || !Number.isSafeInteger(ent.dpi) || ent.dpi < 36 || ent.dpi > 1200) throw new Error(`Invalid dpi on "${aid}.${eid}".`);
          item.dpi = ent.dpi;
        }
        if (ent.format !== undefined) {
          if (typeof ent.format !== 'string' || !FORMAT_SET.has(ent.format)) throw new Error(`Invalid format on "${aid}.${eid}".`);
          item.format = ent.format as BomFormatV1;
        }
        if (ent.channel !== undefined) item.channel = assertSlug(ent.channel, `${aid}.${eid}.channel`);
        if (ent.values !== undefined) {
          if (!isPlainRecord(ent.values)) throw new Error(`Invalid values on "${aid}.${eid}".`);
          item.values = structuredClone(ent.values);
        }
        if (ent.schedule !== undefined) item.schedule = parseScheduleEnvelopeV1(ent.schedule, `${aid}.${eid}.schedule`);
        return item;
      });
      return {
        id: aid,
        kind: ax.kind as BomAxisKindV1,
        ...(ax.label !== undefined ? { label: assertBoundedText(ax.label, `matrix.axes[${i}].label`, 120) } : {}),
        entries,
      };
    });
    const parsePreds = (list: unknown, label: string): MatrixPredicateV1[] | undefined => {
      if (list === undefined) return undefined;
      if (!Array.isArray(list) || list.length > 64) throw new Error(`Invalid ${label}.`);
      return list.map((p, k) => {
        if (!isPlainRecord(p) || !Object.keys(p).length) throw new Error(`Invalid ${label}[${k}].`);
        const pred: Record<string, string | readonly string[]> = {};
        for (const [pk, pv] of Object.entries(p)) {
          if (FORBIDDEN_KEYS.has(pk)) throw new Error(`Invalid key in ${label}[${k}].`);
          if (typeof pv === 'string') pred[pk] = pv;
          else if (Array.isArray(pv) && pv.length > 0 && pv.length <= 50 && pv.every((x) => typeof x === 'string')) pred[pk] = [...pv];
          else throw new Error(`Invalid value for "${pk}" in ${label}[${k}].`);
        }
        return pred;
      });
    };
    const maxCells = raw.matrix.maxCells !== undefined
      ? (() => {
          if (typeof raw.matrix.maxCells !== 'number' || !Number.isSafeInteger(raw.matrix.maxCells) || raw.matrix.maxCells < 1 || raw.matrix.maxCells > BOM_HARD_MAX_CELLS) {
            throw new Error(`Invalid matrix.maxCells: expected 1..${BOM_HARD_MAX_CELLS}.`);
          }
          return raw.matrix.maxCells;
        })()
      : undefined;
    const include = parsePreds(raw.matrix.include, 'matrix.include');
    const exclude = parsePreds(raw.matrix.exclude, 'matrix.exclude');
    matrix = {
      axes,
      ...(include ? { include } : {}),
      ...(exclude ? { exclude } : {}),
      ...(maxCells !== undefined ? { maxCells } : {}),
    };
  }

  if (!Array.isArray(raw.steps) || !raw.steps.length || raw.steps.length > BOM_MAX_STEPS) {
    throw new Error(`Invalid BOM steps: expected 1..${BOM_MAX_STEPS} steps.`);
  }
  const steps: BomStepV1[] = raw.steps.map((s, idx) => {
    if (!isPlainRecord(s)) throw new Error(`Invalid step at index ${idx}.`);
    const sid = assertSlug(s.id, `steps[${idx}].id`);
    const sname = assertBoundedText(s.name, `steps[${idx}].name`, 160);
    if (typeof s.role !== 'string' || !ROLE_SET.has(s.role)) throw new Error(`Invalid role on step "${sid}".`);
    const toolId = assertSlug(s.toolId, `steps[${idx}].toolId`);
    if (typeof s.format !== 'string' || !FORMAT_SET.has(s.format)) throw new Error(`Invalid format on step "${sid}".`);
    const step: BomStepV1 = {
      id: sid,
      name: sname,
      role: s.role as BomStepRoleV1,
      toolId,
      format: s.format as BomFormatV1,
    };
    if (s.channel !== undefined) step.channel = assertSlug(s.channel, `steps[${idx}].channel`);
    if (s.sizeSet !== undefined) step.sizeSet = assertSlug(s.sizeSet, `steps[${idx}].sizeSet`);
    if (s.surfaces !== undefined) {
      if (!Array.isArray(s.surfaces) || !s.surfaces.length || s.surfaces.length > 24) {
        throw new Error(`Invalid surfaces on step "${sid}".`);
      }
      step.surfaces = s.surfaces.map((surf, k) => assertSlug(surf, `steps[${idx}].surfaces[${k}]`));
    }
    if (s.width !== undefined) {
      if (typeof s.width !== 'number' || !Number.isFinite(s.width) || s.width <= 0 || s.width > 16384) throw new Error(`Invalid width on step "${sid}".`);
      step.width = s.width;
    }
    if (s.height !== undefined) {
      if (typeof s.height !== 'number' || !Number.isFinite(s.height) || s.height <= 0 || s.height > 16384) throw new Error(`Invalid height on step "${sid}".`);
      step.height = s.height;
    }
    if (s.unit !== undefined) {
      if (typeof s.unit !== 'string' || !UNIT_SET.has(s.unit)) throw new Error(`Invalid unit on step "${sid}".`);
      step.unit = s.unit as BomUnitV1;
    }
    if (s.dpi !== undefined) {
      if (typeof s.dpi !== 'number' || !Number.isSafeInteger(s.dpi) || s.dpi < 36 || s.dpi > 1200) throw new Error(`Invalid dpi on step "${sid}".`);
      step.dpi = s.dpi;
    }
    if (s.values !== undefined) {
      if (!isPlainRecord(s.values)) throw new Error(`Invalid values on step "${sid}".`);
      step.values = structuredClone(s.values);
    }
    if (s.bindings !== undefined) {
      if (!Array.isArray(s.bindings) || s.bindings.length > 64) throw new Error(`Invalid bindings on step "${sid}".`);
      const targets = new Set<string>();
      step.bindings = s.bindings.map((b, bIdx) => {
        if (!isPlainRecord(b) || typeof b.input !== 'string' || !INPUT_ID_RE.test(b.input) || FORBIDDEN_KEYS.has(b.input)) {
          throw new Error(`Invalid binding input at ${sid}.bindings[${bIdx}].`);
        }
        const box = b.box !== undefined ? assertSlug(b.box, `${sid}.bindings[${bIdx}].box`) : undefined;
        const property = b.property !== undefined ? assertSlug(b.property, `${sid}.bindings[${bIdx}].property`) : undefined;
        if ((box === undefined) !== (property === undefined)) {
          throw new Error(`Binding at ${sid}.bindings[${bIdx}] must set both box and property or neither.`);
        }
        const targetKey = `${b.input}/${box ?? ''}/${property ?? ''}`;
        if (targets.has(targetKey)) throw new Error(`Duplicate binding target "${targetKey}" on step "${sid}".`);
        targets.add(targetKey);
        if (!isPlainRecord(b.from)) throw new Error(`Invalid binding source on step "${sid}".`);
        let from: BomBindingSourceV1;
        if (typeof b.from.$field === 'string') {
          const ref = assertSlug(b.from.$field, `${sid}.bindings[${bIdx}].from.$field`);
          from = { $field: ref };
        } else if (typeof b.from.$step === 'string') {
          const ref = assertSlug(b.from.$step, `${sid}.bindings[${bIdx}].from.$step`);
          from = { $step: ref };
        } else if (typeof b.from.$axis === 'string') {
          const ref = assertSlug(b.from.$axis, `${sid}.bindings[${bIdx}].from.$axis`);
          if (!axisIds.has(ref)) throw new Error(`Binding on step "${sid}" references unknown matrix axis "${ref}".`);
          from = { $axis: ref };
        } else if (isPlainRecord(b.from.$utm)) {
          const u = b.from.$utm;
          const ref = assertSlug(u.field, `${sid}.bindings[${bIdx}].from.$utm.field`);
          from = {
            $utm: {
              field: ref,
              ...(u.source !== undefined ? { source: assertBoundedText(u.source, 'utm.source', 80) } : {}),
              ...(u.medium !== undefined ? { medium: assertBoundedText(u.medium, 'utm.medium', 80) } : {}),
              ...(u.campaign !== undefined ? { campaign: assertBoundedText(u.campaign, 'utm.campaign', 120) } : {}),
              ...(u.content !== undefined ? { content: assertBoundedText(u.content, 'utm.content', 120) } : {}),
            },
          };
        } else {
          throw new Error(`Unsupported binding source on step "${sid}".`);
        }
        return {
          input: b.input,
          ...(box ? { box, property } : {}),
          from,
        };
      });
    }
    if (s.fallbacks !== undefined) {
      if (!Array.isArray(s.fallbacks) || s.fallbacks.length > 16) throw new Error(`Invalid fallbacks on step "${sid}".`);
      step.fallbacks = s.fallbacks.map((fb, fIdx) => {
        if (!isPlainRecord(fb) || typeof fb.input !== 'string' || !INPUT_ID_RE.test(fb.input)) {
          throw new Error(`Invalid fallback at ${sid}.fallbacks[${fIdx}].`);
        }
        if (!Array.isArray(fb.candidates) || !fb.candidates.length || fb.candidates.length > 8) {
          throw new Error(`Fallback on "${sid}.${fb.input}" must declare 1..8 candidates.`);
        }
        const candidates = fb.candidates.map((c) => {
          if (typeof c === 'string' || (typeof c === 'number' && Number.isFinite(c))) return c;
          if (isPlainRecord(c) && typeof c.$field === 'string') return { $field: assertSlug(c.$field, 'fallback.$field') };
          throw new Error(`Invalid fallback candidate on "${sid}.${fb.input}".`);
        });
        return {
          input: fb.input,
          ...(fb.onFinding !== undefined ? { onFinding: assertBoundedText(fb.onFinding, 'fallback.onFinding', 120) } : {}),
          candidates,
        };
      });
    }
    if (s.schedule !== undefined) step.schedule = parseScheduleEnvelopeV1(s.schedule, `${sid}.schedule`);
    return step;
  });

  if (!steps.some((s) => s.role === 'deliverable')) {
    throw new Error('Campaign BOM must include at least one deliverable step.');
  }
  topologicalBomSteps(steps);

  const schedule = raw.schedule !== undefined ? parseScheduleEnvelopeV1(raw.schedule, 'schedule') : undefined;

  let patches: Record<string, Record<string, unknown>> | undefined;
  if (raw.patches !== undefined) {
    if (!isPlainRecord(raw.patches) || Object.keys(raw.patches).length > BOM_HARD_MAX_CELLS) {
      throw new Error('Invalid patches map.');
    }
    patches = {};
    for (const [coord, patchObj] of Object.entries(raw.patches)) {
      if (FORBIDDEN_KEYS.has(coord) || !coord.trim() || coord.length > 240 || !isPlainRecord(patchObj)) {
        throw new Error(`Invalid patch entry for coordinate "${coord}".`);
      }
      patches[coord] = structuredClone(patchObj);
    }
  }

  return {
    schema: CAMPAIGN_BOM_FORMAT,
    version: raw.version,
    id,
    name,
    ...(description !== undefined ? { description } : {}),
    ...(communication !== undefined ? { communication } : {}),
    ...(designSystem ? { designSystem } : {}),
    ...(dataSource ? { dataSource } : {}),
    fields,
    steps,
    ...(matrix ? { matrix } : {}),
    ...(schedule ? { schedule } : {}),
    ...(patches ? { patches } : {}),
  };
}

export function validateReleasePacketV1(raw: unknown): ReleasePacketV1 {
  if (!isPlainRecord(raw) || !isSafeJson(raw)) throw new Error('Invalid ReleasePacketV1.');
  if (raw.schema !== RELEASE_PACKET_FORMAT || raw.version !== RELEASE_PACKET_VERSION) {
    throw new Error(`Expected ${RELEASE_PACKET_FORMAT} v${RELEASE_PACKET_VERSION}.`);
  }
  assertSlug(raw.bomId, 'bomId');
  if (typeof raw.bomVersion !== 'number' || !Number.isSafeInteger(raw.bomVersion) || raw.bomVersion < 1) {
    throw new Error('Invalid bomVersion.');
  }
  if (typeof raw.editionDigest !== 'string' || !/^[0-9a-f]{64}$/.test(raw.editionDigest)) {
    throw new Error('Invalid editionDigest: expected 64-char hex SHA-256.');
  }
  assertBoundedText(raw.cellCoordinate, 'cellCoordinate', 240);
  assertSlug(raw.stepId, 'stepId');
  assertSlug(raw.toolId, 'toolId');
  if (!isPlainRecord(raw.media)) throw new Error('Missing media block.');
  const m = raw.media;
  if (typeof m.format !== 'string' || !FORMAT_SET.has(m.format)) throw new Error('Invalid media.format.');
  if (typeof m.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(m.sha256)) throw new Error('Invalid media.sha256.');
  if (typeof m.sizeBytes !== 'number' || !Number.isSafeInteger(m.sizeBytes) || m.sizeBytes < 0) throw new Error('Invalid media.sizeBytes.');
  if (typeof m.c2paSigned !== 'boolean') throw new Error('Invalid media.c2paSigned.');
  if (!isPlainRecord(raw.editorial)) throw new Error('Missing editorial block.');
  if (!isPlainRecord(raw.governance)) throw new Error('Missing governance block.');
  const g = raw.governance;
  if (g.preflightStatus !== 'clean' && g.preflightStatus !== 'warn' && g.preflightStatus !== 'error') {
    throw new Error('Invalid governance.preflightStatus.');
  }
  return structuredClone(raw) as unknown as ReleasePacketV1;
}
