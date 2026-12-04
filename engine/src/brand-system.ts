// SPDX-License-Identifier: MPL-2.0
/** Reads portable brand vocabulary and rule records without claiming enforcement. */
import Ajv, { type ErrorObject, type ValidateFunction } from 'ajv';
import schema from '@lolly-tools/core/schema/brand-system-v1.schema.json' with { type: 'json' };
import type { BrandSystemV1 } from '@lolly-tools/core/brand-system-v1';
import { companionParameters, elementLimitParameters, markUseParameters, requiredLineParameters } from './communication-rules.ts';
import { TOKEN_EXT } from './token-ext.ts';

export interface BrandSystemProblem {
  pointer: string;
  found: unknown;
  allowed?: readonly unknown[];
  message: string;
}
export type BrandSystemReading =
  | { state: 'absent'; system: null; problems: [] }
  | { state: 'readable'; system: BrandSystemV1; problems: [] }
  | { state: 'unreadable'; system: null; problems: BrandSystemProblem[] };

type Rec = Record<string, unknown>;
const record = (value: unknown): value is Rec => !!value && typeof value === 'object' && !Array.isArray(value);
const rows = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const escapePointer = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');
const at = (value: unknown, pointer: string): unknown => pointer.split('/').slice(1).reduce<unknown>((node, key) => {
  const decoded = key.replace(/~1/g, '/').replace(/~0/g, '~');
  return record(node) || Array.isArray(node) ? (node as Rec)[decoded] : undefined;
}, value);
const field = (pointer: string): string => pointer.split('/').slice(1).reduce((path, key) => {
  const decoded = key.replace(/~1/g, '/').replace(/~0/g, '~');
  return /^\d+$/.test(decoded) ? `${path}[${decoded}]` : `${path ? `${path}.` : ''}${decoded}`;
}, '') || 'brandSystem';

/** A record can hold hundreds of rows, so a reading stops listing problems here. */
const MAX_PROBLEMS = 50;

let validator: ValidateFunction<BrandSystemV1> | undefined;
function schemaValidator(): ValidateFunction<BrandSystemV1> {
  if (!validator) validator = new Ajv({ allErrors: true }).compile<BrandSystemV1>(schema);
  return validator;
}

/** Keep errors from the selected union member, rather than an unrelated alternative. */
function selectedBranch(error: ErrorObject, value: unknown): boolean {
  const rule = /^#\/properties\/rules\/items\/properties\/(origin|review)\/oneOf\/(\d+)/.exec(error.schemaPath);
  const resource = /^#\/properties\/roles\/items\/properties\/resources\/items\/oneOf\/(\d+)/.exec(error.schemaPath);
  if (rule) {
    const base = /^\/rules\/\d+/.exec(error.instancePath)?.[0];
    const key = rule[1] === 'origin' ? 'kind' : 'state';
    const choices = rule[1] === 'origin' ? ['manual', 'source'] : ['draft', 'approved'];
    const selected = choices.indexOf(at(value, `${base}/${rule[1]}/${key}`) as string);
    return selected < 0 || selected === Number(rule[2]);
  }
  if (resource) {
    const base = /^\/roles\/\d+\/resources\/\d+/.exec(error.instancePath)?.[0];
    const selected = ['token', 'asset'].indexOf(at(value, `${base}/type`) as string);
    return selected < 0 || selected === Number(resource[1]);
  }
  return error.keyword !== 'oneOf';
}

/** Rule kind for an organisation-supplied tool lookup table (plan 385 M3). */
export const TOOL_TABLE_RULE_KIND = 'tool-table' as const;

/** Validated parameters of a `tool-table` rule: a named table and its ordered rows. */
export interface ToolTableRuleParams {
  table: string;
  rows: Array<Record<string, unknown>>;
}

/** Parse and validate `tool-table` parameters (`{ table, rows }`). Returns null when invalid. */
export function toolTableParameters(parameters: unknown): ToolTableRuleParams | null {
  if (!record(parameters)) return null;
  const table = typeof parameters.table === 'string' ? parameters.table.trim() : '';
  if (!table || !Array.isArray(parameters.rows)) return null;
  const rowsList: Array<Record<string, unknown>> = [];
  for (const row of parameters.rows) {
    if (!record(row)) return null;
    rowsList.push(row);
  }
  return { table, rows: rowsList };
}

/** Checks structure and local references only. An unreadable record is refused whole. */
export function brandSystemReading(value: unknown): BrandSystemReading {
  if (value === undefined) return { state: 'absent', system: null, problems: [] };
  const problems: BrandSystemProblem[] = [];
  const takes = (pointer: string, accepted: string, allowed?: readonly unknown[]): void => {
    const found = at(value, pointer);
    problems.push({ pointer, found, ...(allowed ? { allowed } : {}), message: `${field(pointer)} is ${JSON.stringify(found) ?? 'undefined'}. It takes ${accepted}.` });
  };
  const enumeration = (pointer: string, allowed: readonly string[]): void => {
    if (!allowed.includes(at(value, pointer) as string)) takes(pointer, allowed.join(' or '), allowed);
  };
  // A record of another version cannot be judged field by field, so only the version is reported.
  if (record(value) && value.schemaVersion !== 1) {
    takes('/schemaVersion', '1', [1]);
    return { state: 'unreadable', system: null, problems };
  }
  if (record(value)) {
    rows(value.rules).forEach((rule, i) => {
      if (!record(rule)) return;
      enumeration(`/rules/${i}/requirement`, ['advisory', 'required']);
      if (record(rule.origin)) enumeration(`/rules/${i}/origin/kind`, ['manual', 'source']);
      if (record(rule.review)) enumeration(`/rules/${i}/review/state`, ['draft', 'approved']);
    });
    rows(value.roles).forEach((role, i) => {
      if (record(role)) rows(role.resources).forEach((resource, j) => {
        if (record(resource)) enumeration(`/roles/${i}/resources/${j}/type`, ['token', 'asset']);
      });
    });
    const lineCounts = new Map<string, number>();
    const lineIds = new Set<string>();
    rows(value.rules).forEach((rule, i) => {
      if (!record(rule)) return;
      if (rule.kind === 'mark-use' && !markUseParameters(rule.parameters)) takes(`/rules/${i}/parameters`, 'mark patterns and an allowed communication list');
      if (rule.kind === 'companion' && !companionParameters(rule.parameters)) takes(`/rules/${i}/parameters`, 'communications, an if field and at least one needed field or line');
      if (rule.kind === 'element-limit' && !elementLimitParameters(rule.parameters)) takes(`/rules/${i}/parameters`, 'communications and a never list of link, phone or qr');
      if (rule.kind === TOOL_TABLE_RULE_KIND && !toolTableParameters(rule.parameters)) takes(`/rules/${i}/parameters`, 'a non-empty table name and an array of row objects');
      if (rule.kind !== 'required-line') return;
      const parameters = requiredLineParameters(rule.parameters);
      if (!parameters) { takes(`/rules/${i}/parameters`, 'communications, a line id, text up to 500 characters and positive px and pt minimum sizes'); return; }
      for (const communication of parameters.communications) {
        const count = (lineCounts.get(communication) ?? 0) + 1;
        lineCounts.set(communication, count);
        if (count > 16) takes(`/rules/${i}/parameters/communications`, 'at most 16 required lines per communication kind');
        const key = JSON.stringify([communication, parameters.line]);
        if (lineIds.has(key)) takes(`/rules/${i}/parameters/line`, 'one rule per line and communication kind');
        lineIds.add(key);
      }
    });
    const ids = (items: unknown): string[] => rows(items).flatMap(item => record(item) && typeof item.id === 'string' ? [item.id] : []);
    const roles = ids(value.roles), rules = ids(value.rules);
    const reference = (pointer: string, allowed: string[], collection: string): void => {
      if (!allowed.includes(at(value, pointer) as string)) takes(pointer, allowed.length ? allowed.join(' or ') : `an id from ${collection}`, allowed);
    };
    const references = (items: unknown, pointer: string, allowed: string[], collection: string): void => {
      rows(items).forEach((_, i) => { reference(`${pointer}/${i}`, allowed, collection); });
    };
    rows(value.bindings).forEach((binding, i) => {
      if (record(binding)) reference(`/bindings/${i}/roleId`, roles, 'roles');
    });
    rows(value.rules).forEach((rule, i) => {
      if (record(rule)) references(rule.roleIds, `/rules/${i}/roleIds`, roles, 'roles');
    });
    const groups = record(value.guide) ? value.guide.groups : undefined;
    rows(groups).forEach((group, i) => {
      if (!record(group)) return;
      references(group.roleIds, `/guide/groups/${i}/roleIds`, roles, 'roles');
      references(group.ruleIds, `/guide/groups/${i}/ruleIds`, rules, 'rules');
    });
    for (const [pointer, items] of [['/roles', value.roles], ['/bindings', value.bindings], ['/rules', value.rules], ['/guide/groups', groups]] as const) {
      const seen = new Set<string>();
      rows(items).forEach((item, i) => {
        if (!record(item) || typeof item.id !== 'string') return;
        if (seen.has(item.id)) takes(`${pointer}/${i}/id`, 'a unique id');
        seen.add(item.id);
      });
    }
  }
  if (problems.length) return { state: 'unreadable', system: null, problems: problems.slice(0, MAX_PROBLEMS) };
  const validate = schemaValidator();
  if (!validate(value)) {
    for (const error of validate.errors ?? []) {
      if (!selectedBranch(error, value)) continue;
      const key = error.keyword === 'required' ? error.params.missingProperty : error.keyword === 'additionalProperties' ? error.params.additionalProperty : undefined;
      const pointer = error.instancePath + (typeof key === 'string' ? `/${escapePointer(key)}` : '');
      if (error.keyword === 'const') takes(pointer, JSON.stringify(error.params.allowedValue), [error.params.allowedValue]);
      else {
        const message = error.keyword === 'required' ? `${field(pointer)} is missing.`
          : error.keyword === 'additionalProperties' ? `${field(pointer)} is not a field this record takes.`
          : `${field(pointer)} ${error.message}.`;
        if (!problems.some(problem => problem.pointer === pointer && problem.message === message)) problems.push({ pointer, found: at(value, pointer), message });
      }
    }
    return { state: 'unreadable', system: null, problems: problems.slice(0, MAX_PROBLEMS) };
  }
  return { state: 'readable', system: structuredClone(value), problems: [] };
}

/** The document's optional record, read through the same validation as a standalone value. */
export function brandSystemReadingOf(doc: unknown): BrandSystemReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return brandSystemReading(record(ext) ? ext.brandSystem : undefined);
}

/** Existing callers keep the nullable reader and receive no part of an invalid record. */
export function readBrandSystem(value: unknown): BrandSystemV1 | null {
  return brandSystemReading(value).system;
}

/** Additive extension: old token/context/package readers can retain the raw payload. */
export function brandSystemOf(doc: unknown): BrandSystemV1 | null {
  return brandSystemReadingOf(doc).system;
}
