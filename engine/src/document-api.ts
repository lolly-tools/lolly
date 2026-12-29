// SPDX-License-Identifier: MPL-2.0
/** Stable, transport-neutral document/compiler verbs. */
import { designOpacityFractionMessage } from '@lolly-tools/core/design-v1';
import type { TypedPayloadRecordV1 } from '@lolly-tools/core/outcome-v1';
import type { HostV1 } from './bridge/host-v1.ts';
import type { InputNoticeMap, InputModelItem, InputSpec, InputValue } from './inputs.ts';
import { modelToValues, resolveSelectOptionValue } from './inputs.ts';
import { inputSchema } from './input-schema.ts';
import type { LoadedTool, ToolManifest } from './loader.ts';
import { createRuntime } from './runtime.ts';
import { validateManifest, type ValidationIssue } from './validate.ts';
import { parseUrlState, RESERVED } from './url-mode.ts';
import { expandQuerySync, hasEncryptedState, hasPackedState, PACK_PARAM, unpackTokenSync } from './url-pack.ts';
import { parseDimension, toPixels } from './units.ts';
import { storeZip } from './zip.ts';
import { stripMetadata } from './strip-metadata.ts';
import { extractFileMetadata } from './file-metadata.ts';
import {
  WHAT_STAYS_BOX_FIELD,
  validateConstraints,
  type ConstrainedObject,
  type ConstraintValidationStage,
  type ProtectionConstraintV1,
} from './what-stays.ts';

export const DOCUMENT_API_VERSION = '1.0.0';
export interface CompiledDocument { apiVersion: typeof DOCUMENT_API_VERSION; toolId: string; toolVersion: string; designVersion?: string; manifest: ToolManifest; model: InputModelItem[]; values: Record<string, unknown>; tokens?: Record<string, unknown>; hydrated: string; styles: string | null }
export interface CompileResult { inputNotices?: InputNoticeMap; document: CompiledDocument; model: InputModelItem[]; warnings: string[]; designVersion?: string }

export async function compileDocument(tool: LoadedTool, inputs: Record<string, InputValue>, opts: { host: HostV1; designVersion?: string }): Promise<CompileResult> {
  const runtime = await createRuntime(tool, opts.host, inputs);
  try {
    const model = runtime.getModel();
    const warnings = [...runtime.hookErrors.map((e) => `${e.hook}: ${e.message}`), ...runtime.droppedAssets.map((a) => `asset ${a.id} for ${a.inputId} was not resolved`)];
    const tokens = tokenValuesFromModel(model);
    const document: CompiledDocument = { apiVersion: DOCUMENT_API_VERSION, toolId: tool.manifest.id, toolVersion: tool.manifest.version, ...(opts.designVersion ? { designVersion: opts.designVersion } : {}), manifest: tool.manifest, model, values: modelToValues(model), ...(Object.keys(tokens).length ? { tokens } : {}), hydrated: runtime.getHydrated(), styles: runtime.styles };
    const inputNotices = runtime.getNotices();
    return { document, model, warnings, ...(Object.keys(inputNotices).length ? { inputNotices } : {}), ...(opts.designVersion ? { designVersion: opts.designVersion } : {}) };
  } finally { runtime.destroy(); }
}

export type ValidationTarget = { kind: 'manifest'; value: unknown } | { kind: 'inputs'; manifest: ToolManifest; value: Record<string, unknown> } | { kind: 'recipe'; manifest: ToolManifest; value: string } | { kind: 'document'; value: unknown };
export interface DocumentValidationResult { ok: boolean; errors: ValidationIssue[]; warnings: ValidationIssue[] }
export function validateDocument(
  target: ValidationTarget,
  opts: {
    fontFamilies?: readonly string[];
    constraintStage?: ConstraintValidationStage;
    inheritedRequired?: readonly ProtectionConstraintV1[];
  } = {},
): DocumentValidationResult {
  if (target.kind === 'manifest') { const r = validateManifest(target.value); return { ok: r.valid, errors: r.errors, warnings: [] }; }
  if (target.kind === 'recipe') { try { parseUrlState(target.value, target.manifest); return valid(); } catch (e) { return invalid('/', e); } }
  if (target.kind === 'document') {
    const v = target.value as Partial<CompiledDocument> | null; const errors: ValidationIssue[] = [];
    if (!v || typeof v !== 'object') errors.push({ path: '/', message: 'document must be an object' });
    else { if (typeof v.toolId !== 'string') errors.push({ path: '/toolId', message: 'must be a string' }); if (!Array.isArray(v.model)) errors.push({ path: '/model', message: 'must be an array' }); if (typeof v.hydrated !== 'string') errors.push({ path: '/hydrated', message: 'must be a string' }); }
    return { ok: !errors.length, errors, warnings: [] };
  }
  const known = new Set((target.manifest.inputs ?? []).map((i) => i.id));
  const errors = Object.keys(target.value).filter((k) => !known.has(k)).map((k) => ({ path: `/${k}`, message: 'unknown input' }));
  for (const input of target.manifest.inputs ?? []) {
    const value = target.value[input.id];
    if (value === undefined) {
      if ((input as InputSpec & { required?: boolean }).required) errors.push({ path: `/${input.id}`, message: 'is required' });
      continue;
    }
    validateInputValue(input, value, `/${input.id}`, errors, opts.fontFamilies);
  }
  // Lolly Design stores opacity from 0 to 100. A fraction is in range, so only a warning can say what was probably meant.
  const warnings: ValidationIssue[] = [];
  if (target.manifest.id === 'design' && Array.isArray(target.value.boxes)) {
    target.value.boxes.forEach((row: unknown, index: number) => {
      const message = row && typeof row === 'object' ? designOpacityFractionMessage((row as Record<string, unknown>).opacity) : null;
      if (message) warnings.push({ path: `/boxes/${index}/opacity`, message });
    });
    const constraintCheck = validateConstraints(
      target.value.boxes as ConstrainedObject[],
      opts.inheritedRequired,
      {
        stage: opts.constraintStage ?? 'save',
        inheritedRequired: opts.inheritedRequired,
        textDocument: target.value.textDocument,
      },
    );
    for (const finding of constraintCheck.findings) {
      const issue = { path: `/boxes/${finding.objectId}/${WHAT_STAYS_BOX_FIELD}`, message: finding.message };
      if (finding.blocking) errors.push(issue);
      else if (finding.severity === 'warning') warnings.push(issue);
    }
  }
  return { ok: !errors.length, errors, warnings };
}
const valid = (): DocumentValidationResult => ({ ok: true, errors: [], warnings: [] });
const invalid = (path: string, e: unknown): DocumentValidationResult => ({ ok: false, errors: [{ path, message: e instanceof Error ? e.message : String(e) }], warnings: [] });

export function documentSchema(tool: LoadedTool | ToolManifest): Record<string, unknown> {
  const manifest = 'manifest' in tool ? tool.manifest : tool; const properties: Record<string, unknown> = {}; const required: string[] = [];
  for (const input of manifest.inputs ?? []) { properties[input.id] = inputSchema(input); if ((input as InputSpec & { required?: boolean }).required) required.push(input.id); }
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', title: manifest.name, type: 'object', properties, additionalProperties: false, ...(required.length ? { required } : {}) };
}

function validateInputValue(input: InputSpec, value: unknown, path: string, errors: ValidationIssue[], fontFamilies: readonly string[] | undefined): void {
  // Canvas manifests use an explicit empty-string default for optional numbers and
  // booleans (`start`, `dur`, `build`, `varispeed`): it means "not authored", not a
  // malformed scalar. Admit that sentinel only when the manifest itself declares it;
  // a random empty value on an ordinary number remains an error.
  if (value === '' && input.default === '' && (input.type === 'number' || input.type === 'boolean')) return;
  const object = Boolean(value && typeof value === 'object' && !Array.isArray(value));
  if (input.type === 'longtext' && input.default && typeof input.default === 'object' && !Array.isArray(input.default) && (object || typeof value === 'string')) return;
  const expected = input.type === 'number' ? 'number' : input.type === 'boolean' ? 'boolean' : input.type === 'blocks' ? 'array' : input.type === 'table' || input.type === 'vector' ? 'object' : input.type === 'asset' ? 'asset' : input.type === 'file' ? 'file' : input.type === 'color' ? 'color' : 'string';
  const matches = expected === 'array' ? Array.isArray(value)
    : input.type === 'select' ? ['string', 'number', 'boolean'].includes(typeof value)
    : expected === 'object' ? object
    : expected === 'asset' ? value === null || typeof value === 'string' || object
    : expected === 'file' ? value === null || object || (input.multiple === true && Array.isArray(value))
    : expected === 'color' ? typeof value === 'string' || object
    : typeof value === expected;
  if (!matches) { errors.push({ path, message: `must be ${expected}` }); return; }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) errors.push({ path, message: 'must be a finite number' });
    if (input.min !== undefined && value < input.min) errors.push({ path, message: `must be >= ${input.min}` });
    if (input.max !== undefined && value > input.max) errors.push({ path, message: `must be <= ${input.max}` });
  }
  if (typeof value === 'string') {
    if (input.minLength !== undefined && value.length < input.minLength) errors.push({ path, message: `must contain at least ${input.minLength} characters` });
    if (input.maxLength !== undefined && value.length > input.maxLength) errors.push({ path, message: `must contain at most ${input.maxLength} characters` });
    if (input.pattern) { try { if (!new RegExp(input.pattern).test(value)) errors.push({ path, message: `must match ${input.pattern}` }); } catch { errors.push({ path, message: 'manifest pattern is invalid' }); } }
  }
  // A `brandFonts` select also takes a family the design system holds. A caller that gives no
  // list cannot judge one, so the value passes. An empty list means the system holds none.
  const heldFamily = input.brandFonts === true
    && (fontFamilies === undefined || fontFamilies.some(family => family.toLowerCase() === String(value).toLowerCase()));
  if (input.type === 'select' && input.options?.length && !heldFamily
    && resolveSelectOptionValue(input.options, value) === null) {
    errors.push({ path, message: `${JSON.stringify(value)} is not an option. Options: ${input.options.map(option => String(option.value)).join(', ')}.` });
  }
  if (input.type === 'blocks' && Array.isArray(value)) {
    const fields = new Map((input.fields ?? []).map((field) => [field.id, { ...field, type: field.type ?? 'text' } as InputSpec]));
    value.forEach((row, index) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) { errors.push({ path: `${path}/${index}`, message: 'must be an object' }); return; }
      for (const [key, item] of Object.entries(row)) {
        if (key === WHAT_STAYS_BOX_FIELD) {
          if (item !== null && item !== undefined && typeof item !== 'object') {
            errors.push({ path: `${path}/${index}/${key}`, message: 'must be an object' });
          }
          continue;
        }
        const field = fields.get(key);
        if (!field) errors.push({ path: `${path}/${index}/${key}`, message: 'unknown field' });
        else validateInputValue(field, item, `${path}/${index}/${key}`, errors, fontFamilies);
      }
    });
  }
}

export interface DocumentInspection { toolId: string; toolVersion: string; inputs: string[]; assets: string[]; bytes: number; designVersion?: string }
export interface BytesInspection { bytes: number; metadata: ReturnType<typeof extractFileMetadata> }
export function inspectDocument(doc: CompiledDocument): DocumentInspection;
export function inspectDocument(doc: Uint8Array): BytesInspection;
export function inspectDocument(doc: CompiledDocument | Uint8Array): DocumentInspection | BytesInspection {
  if (doc instanceof Uint8Array) return { bytes: doc.byteLength, metadata: extractFileMetadata(doc) };
  const assets = doc.model.flatMap(collectModelAssetIds); return { toolId: doc.toolId, toolVersion: doc.toolVersion, inputs: doc.model.map((i) => i.id), assets: [...new Set(assets)].sort(), bytes: new TextEncoder().encode(doc.hydrated).byteLength, ...(doc.designVersion ? { designVersion: doc.designVersion } : {}) };
}
function assetIds(value: unknown): string[] { if (typeof value === 'string') return [value]; if (!value || typeof value !== 'object') return []; if ('id' in value && typeof (value as { id?: unknown }).id === 'string') return [(value as { id: string }).id]; return []; }
function collectModelAssetIds(input: InputModelItem): string[] {
  if (input.type === 'asset') return assetIds(input.value);
  if (input.type !== 'blocks' || !Array.isArray(input.value)) return [];
  const fields = (input.fields ?? []).filter((field) => field.type === 'asset');
  return input.value.flatMap((row) => row && typeof row === 'object' && !Array.isArray(row) ? fields.flatMap((field) => assetIds((row as Record<string, unknown>)[field.id])) : []);
}

export interface ChangeSet { added: string[]; changed: string[]; removed: string[] }
export interface DocumentDiff { inputs: ChangeSet; boxes: ChangeSet; tokens: ChangeSet; assets: ChangeSet; designVersion: ChangeSet }
export function diffDocuments(a: CompiledDocument | string, b: CompiledDocument | string): DocumentDiff {
  if (typeof a === 'string' && typeof b === 'string') return { inputs: diffRecords(params(a), params(b)), boxes: empty(), tokens: empty(), assets: empty(), designVersion: empty() };
  if (typeof a === 'string' || typeof b === 'string') throw new TypeError('diff operands must have the same kind');
  return { inputs: diffRecords(a.values, b.values), boxes: diffRecords(ids(a.hydrated), ids(b.hydrated)), tokens: diffRecords(tokenValues(a), tokenValues(b)), assets: diffRecords(asSet(inspectDocument(a).assets), asSet(inspectDocument(b).assets)), designVersion: diffRecords(a.designVersion ? { version: a.designVersion } : {}, b.designVersion ? { version: b.designVersion } : {}) };
}
const empty = (): ChangeSet => ({ added: [], changed: [], removed: [] });
const params = (s: string): Record<string, unknown> => Object.fromEntries(new URLSearchParams(s.replace(/^.*\?/, '')));
const ids = (s: string): Record<string, unknown> => Object.fromEntries([...s.matchAll(/<[^>]+\bid=["']([^"']+)["'][^>]*>/g)].map((m) => [m[1]!, m[0]!.replace(/\s+/g, ' ')]));
const asSet = (a: string[]): Record<string, unknown> => Object.fromEntries(a.map((x) => [x, true]));
const tokenValues = (doc: CompiledDocument): Record<string, unknown> => {
  const value = doc.tokens;
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
};
function tokenValuesFromModel(model: InputModelItem[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const walk = (value: unknown, path: string): void => {
    if (!value || typeof value !== 'object') return;
    if (!Array.isArray(value) && typeof (value as { ref?: unknown }).ref === 'string') {
      out[path] = { ref: (value as { ref: string }).ref, value: (value as { value?: unknown }).value };
      return;
    }
    for (const [key, item] of Object.entries(value)) walk(item, `${path}/${key}`);
  };
  for (const input of model) walk(input.value, input.id);
  return out;
}
function semanticJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(semanticJson).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().filter((key) => record[key] !== undefined).map((key) => `${JSON.stringify(key)}:${semanticJson(record[key])}`).join(',')}}`;
}
function diffRecords(a: Record<string, unknown>, b: Record<string, unknown>): ChangeSet { const ak = new Set(Object.keys(a)); const bk = new Set(Object.keys(b)); return { added: [...bk].filter((k) => !ak.has(k)).sort(), removed: [...ak].filter((k) => !bk.has(k)).sort(), changed: [...ak].filter((k) => bk.has(k) && semanticJson(a[k]) !== semanticJson(b[k])).sort() }; }

export type DocumentSourceInput =
  | string
  | CompiledDocument
  | {
      kind?: 'url';
      url: string;
      manifest?: ToolManifest;
      payloads?: Readonly<Record<string, TypedPayloadRecordV1>>;
    }
  | {
      kind?: 'values' | 'session';
      values?: Readonly<Record<string, unknown>>;
      manifest?: ToolManifest;
      payloads?: Readonly<Record<string, TypedPayloadRecordV1>>;
      [key: string]: unknown;
    };

export interface BlockRowFieldDiff {
  id: string;
  fields: ChangeSet;
}

export interface BlocksSourceDiff {
  added: string[];
  removed: string[];
  changed: BlockRowFieldDiff[];
  reordered: string[];
}

export interface DocumentSourceDiff {
  equality: 'identical-bytes' | 'equivalent-content' | 'different' | 'undetermined';
  inputs: ChangeSet;
  blocks: Record<string, BlocksSourceDiff>;
  payloads: ChangeSet;
  limitations: string[];
}

interface ExtractedSource {
  values: Record<string, unknown>;
  blocksKeys: Set<string>;
  payloads: Record<string, TypedPayloadRecordV1>;
  undetermined: boolean;
  limitations: string[];
}

const SOURCE_WRAPPER_KEYS = new Set(['kind', 'url', 'values', 'manifest', 'payloads']);

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function isCompiledDoc(v: unknown): v is CompiledDocument {
  return isPlainRecord(v) && typeof v.toolId === 'string' && Array.isArray(v.model) && typeof v.hydrated === 'string';
}

function extractPayloadsMap(
  explicitPayloads: Readonly<Record<string, TypedPayloadRecordV1>> | undefined,
  rawCharts: unknown,
): Record<string, TypedPayloadRecordV1> {
  const out: Record<string, TypedPayloadRecordV1> = {};
  if (isPlainRecord(explicitPayloads)) {
    for (const [id, rec] of Object.entries(explicitPayloads)) {
      if (isPlainRecord(rec)) out[id] = rec as unknown as TypedPayloadRecordV1;
    }
  }
  let chartsObj: Record<string, unknown> | null = null;
  if (typeof rawCharts === 'string' && rawCharts.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawCharts);
      if (isPlainRecord(parsed)) chartsObj = parsed;
    } catch {
      chartsObj = null;
    }
  } else if (isPlainRecord(rawCharts)) {
    chartsObj = rawCharts;
  }
  if (chartsObj) {
    for (const [id, entry] of Object.entries(chartsObj)) {
      if (!isPlainRecord(entry)) continue;
      if (typeof entry.id === 'string' && typeof entry.kind === 'string' && typeof entry.schemaVersion === 'number' && 'value' in entry) {
        out[id] = entry as unknown as TypedPayloadRecordV1;
      } else {
        out[id] = { id, kind: 'chart', schemaVersion: 1, value: entry };
      }
    }
  }
  return out;
}

function queryPartOfUrl(url: string): string {
  const withoutHash = url.replace(/#.*$/, '');
  const qIndex = withoutHash.indexOf('?');
  return qIndex >= 0 ? withoutHash.slice(qIndex + 1) : withoutHash.replace(/^\?/, '');
}

function extractDocumentSource(input: DocumentSourceInput, fallbackManifest?: ToolManifest): ExtractedSource {
  const limitations: string[] = [];
  if (typeof input === 'string' || (isPlainRecord(input) && typeof input.url === 'string')) {
    const url = typeof input === 'string' ? input : (input.url as string);
    const manifest = (typeof input === 'object' ? (input.manifest as ToolManifest | undefined) : undefined) ?? fallbackManifest;
    const explicitPayloads = typeof input === 'object'
      ? (input.payloads as Readonly<Record<string, TypedPayloadRecordV1>> | undefined)
      : undefined;
    const rawQuery = queryPartOfUrl(url);
    if (hasEncryptedState(rawQuery)) {
      return {
        values: {},
        blocksKeys: new Set(),
        payloads: extractPayloadsMap(explicitPayloads, undefined),
        undetermined: true,
        limitations: ['Encrypted URL state (?zx=) cannot be unpacked without its password.'],
      };
    }
    if (hasPackedState(rawQuery)) {
      const token = new URLSearchParams(rawQuery).get(PACK_PARAM);
      if (!token || unpackTokenSync(token) === null) {
        return {
          values: {},
          blocksKeys: new Set(),
          payloads: extractPayloadsMap(explicitPayloads, undefined),
          undetermined: true,
          limitations: ['Packed URL state (?z=) could not be decoded.'],
        };
      }
    }
    const expanded = expandQuerySync(rawQuery);
    if (manifest) {
      const parsed = parseUrlState(expanded, manifest);
      const values: Record<string, unknown> = { ...parsed.values };
      for (const k of Object.keys(values)) {
        if (k.startsWith('__')) delete values[k];
      }
      const blocksKeys = new Set(
        (manifest.inputs ?? []).filter((spec) => spec.type === 'blocks').map((spec) => spec.id),
      );
      const payloads = extractPayloadsMap(explicitPayloads, values.charts);
      delete values.charts;
      return { values, blocksKeys, payloads, undetermined: false, limitations };
    }
    const values: Record<string, unknown> = {};
    const sp = new URLSearchParams(expanded);
    sp.forEach((v, k) => {
      if (!RESERVED.has(k)) values[k] = v;
    });
    const payloads = extractPayloadsMap(explicitPayloads, values.charts);
    delete values.charts;
    return { values, blocksKeys: new Set(), payloads, undetermined: false, limitations };
  }

  if (isCompiledDoc(input)) {
    const manifest = input.manifest ?? fallbackManifest;
    const rawValues: Record<string, unknown> = { ...input.values };
    const blocksKeys = new Set(
      (manifest?.inputs ?? []).filter((spec) => spec.type === 'blocks').map((spec) => spec.id),
    );
    if (blocksKeys.size === 0) {
      limitations.push('Compiled template document carries no blocks source; comparing input values only.');
    }
    const payloads = extractPayloadsMap(undefined, rawValues.charts);
    delete rawValues.charts;
    return { values: rawValues, blocksKeys, payloads, undetermined: false, limitations };
  }

  const rawInputRecord = input as Record<string, unknown>;
  const manifest = (rawInputRecord.manifest as ToolManifest | undefined) ?? fallbackManifest;
  const explicitPayloads = rawInputRecord.payloads as Readonly<Record<string, TypedPayloadRecordV1>> | undefined;
  const sourceValues: Record<string, unknown> = isPlainRecord(rawInputRecord.values)
    ? { ...rawInputRecord.values }
    : Object.fromEntries(Object.entries(rawInputRecord).filter(([k]) => !SOURCE_WRAPPER_KEYS.has(k)));
  const payloads = extractPayloadsMap(explicitPayloads, sourceValues.charts);
  delete sourceValues.charts;
  for (const k of Object.keys(sourceValues)) {
    if (k.startsWith('__')) delete sourceValues[k];
  }
  const blocksKeys = new Set<string>(
    (manifest?.inputs ?? []).filter((spec) => spec.type === 'blocks').map((spec) => spec.id),
  );
  for (const [k, v] of Object.entries(sourceValues)) {
    if (Array.isArray(v) && (k === 'boxes' || k === 'pages' || (v.length > 0 && v.every((row) => isPlainRecord(row) && typeof row.id === 'string')))) {
      blocksKeys.add(k);
    }
  }
  return { values: sourceValues, blocksKeys, payloads, undetermined: false, limitations };
}

function movedIdsOfOrder(beforeIds: readonly string[], afterIds: readonly string[]): string[] {
  if (beforeIds.length <= 1 || afterIds.length <= 1) return [];
  let sameOrder = beforeIds.length === afterIds.length;
  if (sameOrder) {
    for (let i = 0; i < beforeIds.length; i++) {
      if (beforeIds[i] !== afterIds[i]) {
        sameOrder = false;
        break;
      }
    }
    if (sameOrder) return [];
  }
  const posInBefore = new Map<string, number>();
  for (let idx = 0; idx < beforeIds.length; idx++) {
    posInBefore.set(beforeIds[idx]!, idx);
  }
  const seq = afterIds.map((id) => posInBefore.get(id)!);
  const n = seq.length;
  const tails: number[] = [];
  const prev = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (seq[tails[mid]!]! < seq[i]!) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[i] = tails[lo - 1]!;
    tails[lo] = i;
  }
  const stationary = new Set<string>();
  let k = tails.length > 0 ? tails[tails.length - 1]! : -1;
  while (k >= 0) {
    stationary.add(afterIds[k]!);
    k = prev[k]!;
  }
  return afterIds.filter((id) => !stationary.has(id));
}

function diffBlocksRows(rawA: unknown, rawB: unknown): BlocksSourceDiff {
  const listA = Array.isArray(rawA) ? rawA : [];
  const listB = Array.isArray(rawB) ? rawB : [];
  const mapA = new Map<string, Record<string, unknown>>();
  const orderA: string[] = [];
  listA.forEach((row, index) => {
    if (!isPlainRecord(row)) return;
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `#${index}`;
    if (!mapA.has(id)) {
      mapA.set(id, row);
      orderA.push(id);
    }
  });
  const mapB = new Map<string, Record<string, unknown>>();
  const orderB: string[] = [];
  listB.forEach((row, index) => {
    if (!isPlainRecord(row)) return;
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `#${index}`;
    if (!mapB.has(id)) {
      mapB.set(id, row);
      orderB.push(id);
    }
  });

  const added = orderB.filter((id) => !mapA.has(id));
  const removed = orderA.filter((id) => !mapB.has(id));
  const commonA = orderA.filter((id) => mapB.has(id));
  const commonB = orderB.filter((id) => mapA.has(id));
  const reordered = movedIdsOfOrder(commonA, commonB);

  const changed: BlockRowFieldDiff[] = [];
  for (const id of commonB) {
    const rowA = mapA.get(id)!;
    const rowB = mapB.get(id)!;
    const fields = diffRecords(rowA, rowB);
    if (fields.added.length > 0 || fields.removed.length > 0 || fields.changed.length > 0) {
      changed.push({ id, fields });
    }
  }

  return { added, removed, changed, reordered };
}

/**
 * Source-aware document diff (`Step 4`, `R1`).
 * Unpacks `?z=` compressed URL queries via `expandQuerySync` + `parseUrlState` (never raw
 * `URLSearchParams` on `?z=`), diffs scalar/non-block inputs, aligns `blocks` rows by stable
 * `id` (separating `added`, `removed`, `changed` fields, and `reordered` rows), and diffs
 * `TypedPayloadRecordV1` payloads.
 */
export function diffDocumentSources(a: DocumentSourceInput, b: DocumentSourceInput): DocumentSourceDiff {
  const manifestHint =
    (typeof a === 'object' && a !== null && 'manifest' in a && a.manifest ? a.manifest : undefined)
    ?? (typeof b === 'object' && b !== null && 'manifest' in b && b.manifest ? b.manifest : undefined);

  const srcA = extractDocumentSource(a, manifestHint);
  const srcB = extractDocumentSource(b, manifestHint);
  const limitations = [...new Set([...srcA.limitations, ...srcB.limitations])];

  if (srcA.undetermined || srcB.undetermined) {
    return {
      equality: 'undetermined',
      inputs: empty(),
      blocks: {},
      payloads: empty(),
      limitations,
    };
  }

  const allBlocksKeys = new Set<string>([...srcA.blocksKeys, ...srcB.blocksKeys]);
  const nonBlockA: Record<string, unknown> = {};
  const nonBlockB: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(srcA.values)) {
    if (!allBlocksKeys.has(k)) nonBlockA[k] = v;
  }
  for (const [k, v] of Object.entries(srcB.values)) {
    if (!allBlocksKeys.has(k)) nonBlockB[k] = v;
  }

  const inputs = diffRecords(nonBlockA, nonBlockB);
  const blocks: Record<string, BlocksSourceDiff> = {};
  let hasBlockDiff = false;
  for (const key of [...allBlocksKeys].sort()) {
    const bd = diffBlocksRows(srcA.values[key], srcB.values[key]);
    blocks[key] = bd;
    if (bd.added.length > 0 || bd.removed.length > 0 || bd.changed.length > 0 || bd.reordered.length > 0) {
      hasBlockDiff = true;
    }
  }

  const payloads = diffRecords(
    srcA.payloads as unknown as Record<string, unknown>,
    srcB.payloads as unknown as Record<string, unknown>,
  );

  const hasInputsDiff = inputs.added.length > 0 || inputs.removed.length > 0 || inputs.changed.length > 0;
  const hasPayloadsDiff = payloads.added.length > 0 || payloads.removed.length > 0 || payloads.changed.length > 0;

  return {
    equality: hasInputsDiff || hasBlockDiff || hasPayloadsDiff ? 'different' : 'equivalent-content',
    inputs,
    blocks,
    payloads,
    limitations,
  };
}

export interface DocumentMeasurement { width: number; height: number; unit: string; dpi: number; boxes: number; assets: Array<{ id: string; bytes?: number }>; bytes: number; assetBytes: number; gamut?: string }
export function measureDocument(doc: CompiledDocument, opts: { width?: number | string; height?: number | string; unit?: string; dpi?: number; gamut?: string } = {}): DocumentMeasurement {
  const dpi = opts.dpi ?? 96; const unit = opts.unit ?? 'px'; const info = inspectDocument(doc);
  const pixels = (value: number | string): number => { const dim = parseDimension(value, unit); return dim ? toPixels(dim, dpi) : 0; };
  const weights = new Map<string, number>();
  for (const input of doc.model) collectModelAssetWeights(input, weights);
  const assets = info.assets.map((id) => weights.has(id) ? { id, bytes: weights.get(id)! } : { id });
  return { width: pixels(opts.width ?? doc.manifest.render.width ?? 0), height: pixels(opts.height ?? doc.manifest.render.height ?? 0), unit, dpi, boxes: Object.keys(ids(doc.hydrated)).length, assets, bytes: info.bytes, assetBytes: [...weights.values()].reduce((sum, n) => sum + n, 0), ...(opts.gamut ? { gamut: opts.gamut } : {}) };
}
function collectModelAssetWeights(input: InputModelItem, out: Map<string, number>): void {
  const weigh = (value: unknown): void => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const ref = value as { id?: unknown; url?: unknown; meta?: { bytes?: unknown } };
    if (typeof ref.id !== 'string') return;
    let bytes = typeof ref.meta?.bytes === 'number' ? ref.meta.bytes : undefined;
    if (bytes === undefined && typeof ref.url === 'string') {
      const match = /^data:[^,]*;base64,(.*)$/s.exec(ref.url);
      if (match) bytes = Math.floor(match[1]!.length * 3 / 4) - (match[1]!.endsWith('==') ? 2 : match[1]!.endsWith('=') ? 1 : 0);
    }
    if (bytes !== undefined) out.set(ref.id, bytes);
  };
  if (input.type === 'asset') weigh(input.value);
  else if (input.type === 'blocks' && Array.isArray(input.value)) {
    const fields = (input.fields ?? []).filter((field) => field.type === 'asset');
    for (const row of input.value) if (row && typeof row === 'object' && !Array.isArray(row)) for (const field of fields) weigh((row as Record<string, unknown>)[field.id]);
  }
}

export interface OptimizeStage<T> { name: string; transform(value: T): T | Promise<T> }
export async function optimizeDocument<T>(value: T, opts: { stages?: OptimizeStage<T>[]; format?: 'jpeg' | 'png' | 'svg'; strip?: boolean } = {}): Promise<{ value: T; savedBytes: number; stages: string[] }> {
  const before = byteLength(value); let current = value; const ran: string[] = [];
  const stages = [...(opts.stages ?? [])];
  if (value instanceof Uint8Array && opts.format && opts.strip !== false) stages.unshift({ name: 'strip-metadata', transform: (bytes) => stripMetadata(bytes as Uint8Array, opts.format!) as T });
  for (const stage of stages) { current = await stage.transform(current); ran.push(stage.name); }
  return { value: current, savedBytes: Math.max(0, before - byteLength(current)), stages: ran };
}
const byteLength = (v: unknown): number => v instanceof Uint8Array ? v.byteLength : new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v)).byteLength;
export async function packageDocument(input: unknown, opts: { kind?: 'lolly' | 'brand' | 'instance'; writer?: (input: unknown) => Uint8Array | Promise<Uint8Array> } = {}): Promise<{ bytes: Uint8Array; manifest: Record<string, unknown> }> {
  const kind = opts.kind ?? 'lolly';
  if (opts.writer) return { bytes: await opts.writer(input), manifest: { apiVersion: DOCUMENT_API_VERSION, kind } };
  if (kind !== 'lolly') throw new Error(`${kind} packaging requires the shell's existing pack writer`);
  const doc = input as Partial<CompiledDocument> | null;
  const manifest = {
    format: 'lolly-share', formatVersion: 1, minReader: 1, app: `Lolly engine ${DOCUMENT_API_VERSION}`,
    kind: 'session', tool: { id: doc?.toolId ?? 'document', ...(doc?.toolVersion ? { version: doc.toolVersion } : {}) },
    exportedAt: new Date().toISOString(), counts: { assets: 0, byReference: doc ? inspectDocument(doc as CompiledDocument).assets.length : 0, bytes: 0 }, creator: null, assets: [], documentApiVersion: DOCUMENT_API_VERSION,
  };
  const encode = (value: unknown) => new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
  const bytes = storeZip([{ name: 'session.json', bytes: encode(input ?? null) }, { name: 'manifest.json', bytes: encode(manifest) }, { name: 'README.txt', bytes: encode('Lolly share file. Open it with Lolly.\n') }]);
  return { bytes, manifest };
}
export async function renderDocument<T>(render: () => Promise<T>): Promise<T> { return render(); }

// Short verb spellings are the transport-neutral public vocabulary. The longer
// names remain for discoverability and backwards compatibility with the first
// plan-189 prerelease.
export { compileDocument as compile, validateDocument as validate, inspectDocument as inspect, diffDocuments as diff, measureDocument as measure, optimizeDocument as optimize, packageDocument as package, renderDocument as render };
