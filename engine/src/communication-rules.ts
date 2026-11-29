// SPDX-License-Identifier: MPL-2.0
/** Bounded parameters and text for communication rules. */
import type { BrandRuleV1 } from '@lolly-tools/core/brand-system-v1';

type Row = Record<string, unknown>;
const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === 'string' && !!value.trim() && [...value].length <= 160;
const ids = (value: unknown, empty = false): value is string[] => Array.isArray(value) && (empty || value.length > 0)
  && value.length <= 64 && value.every(id) && new Set(value).size === value.length;

export interface RequiredLineParameters {
  communications: string[];
  line: string;
  text: string;
  minSize: { px: number; pt: number };
}
export interface MarkUseParameters { marks: string[]; only: string[] }

export function requiredLineParameters(value: unknown): RequiredLineParameters | null {
  if (!record(value) || Object.keys(value).some(key => !['communications', 'line', 'text', 'minSize', 'quote'].includes(key))
    || !ids(value.communications) || !id(value.line) || typeof value.text !== 'string' || !value.text.trim()
    || [...value.text].length > 500 || !record(value.minSize)
    || Object.keys(value.minSize).some(key => !['px', 'pt'].includes(key))
    || ![value.minSize.px, value.minSize.pt].every(n => typeof n === 'number' && Number.isFinite(n) && n > 0)
    || value.quote !== undefined && typeof value.quote !== 'string') return null;
  const rest = value.text.replace(/\{[a-zA-Z][a-zA-Z0-9_-]*\}/g, '');
  if (/[{}]/.test(rest)) return null;
  return value as unknown as RequiredLineParameters;
}

export function markUseParameters(value: unknown): MarkUseParameters | null {
  if (!record(value) || Object.keys(value).some(key => !['marks', 'only', 'quote'].includes(key))
    || !ids(value.marks) || !ids(value.only, true) || value.marks.some(mark => mark === '*' || mark.slice(0, -1).includes('*'))
    || value.quote !== undefined && typeof value.quote !== 'string') return null;
  return value as unknown as MarkUseParameters;
}

export const normaliseRequiredLine = (text: string): string => text.normalize('NFC').replace(/\s+/gu, ' ').trim();

/** A slot takes a declared field value, never a wildcard over arbitrary wording. */
export function requiredLineText(text: string, fields: unknown): string | null {
  let missing = false;
  const filled = text.replace(/\{([a-zA-Z][a-zA-Z0-9_-]*)\}/g, (_slot, key: string) => {
    const value = record(fields) && Object.hasOwn(fields, key) ? fields[key] : undefined;
    if (typeof value !== 'string' || !value.trim()) { missing = true; return ''; }
    return value;
  });
  return missing ? null : normaliseRequiredLine(filled);
}

/** The rule label supplies the nouns in the missing-line sentence. */
export function requiredLineMessage(rule: BrandRuleV1): string {
  const label = rule.label.replace(/[.]$/, '');
  const sentence = /^Every (.+) carries (.+)$/.exec(label);
  return sentence ? `This ${sentence[1]} needs ${sentence[2]}.` : `${label}.`;
}
