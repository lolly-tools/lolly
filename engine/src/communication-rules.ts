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
  line?: string;
  text: string;
  minSize?: { px: number; pt: number };
  relation?: string;
  markRequired?: boolean;
}
export interface MarkUseParameters { marks: string[]; only: string[] }
export interface CompanionParameters {
  communications: string[];
  if: string;
  needs?: string[];
  lines?: string[];
}
export const ELEMENT_LIMIT_KINDS = ['link', 'phone', 'qr'] as const;
export type ElementLimitKind = (typeof ELEMENT_LIMIT_KINDS)[number];
export interface ElementLimitParameters {
  communications: string[];
  never: ElementLimitKind[];
}

export function requiredLineParameters(value: unknown): RequiredLineParameters | null {
  if (!record(value) || Object.keys(value).some(key => !['communications', 'line', 'text', 'minSize', 'quote', 'relation', 'markRequired'].includes(key))
    || !ids(value.communications) || typeof value.text !== 'string' || !value.text.trim()
    || [...value.text].length > 500
    || (value.relation !== undefined && !id(value.relation))
    || (value.markRequired !== undefined && typeof value.markRequired !== 'boolean')
    || (value.markRequired === true && value.relation === undefined)
    || (value.line !== undefined ? !id(value.line) : value.relation === undefined)
    || (value.minSize !== undefined
      ? (!record(value.minSize)
        || Object.keys(value.minSize).some(key => !['px', 'pt'].includes(key))
        || ![value.minSize.px, value.minSize.pt].every(n => typeof n === 'number' && Number.isFinite(n) && n > 0))
      : value.relation === undefined)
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

export function companionParameters(value: unknown): CompanionParameters | null {
  if (!record(value) || Object.keys(value).some(key => !['communications', 'if', 'needs', 'lines', 'quote'].includes(key))
    || !ids(value.communications) || !id(value.if)
    || (value.needs !== undefined && !ids(value.needs))
    || (value.lines !== undefined && !ids(value.lines))
    || (value.needs === undefined && value.lines === undefined)
    || (value.quote !== undefined && typeof value.quote !== 'string')) return null;
  return value as unknown as CompanionParameters;
}

export function elementLimitParameters(value: unknown): ElementLimitParameters | null {
  if (!record(value) || Object.keys(value).some(key => !['communications', 'never', 'quote'].includes(key))
    || !ids(value.communications)
    || !Array.isArray(value.never) || value.never.length === 0
    || value.never.some(entry => typeof entry !== 'string' || !(ELEMENT_LIMIT_KINDS as readonly string[]).includes(entry))
    || new Set(value.never).size !== value.never.length
    || (value.quote !== undefined && typeof value.quote !== 'string')) return null;
  return value as unknown as ElementLimitParameters;
}

export function isFieldFilled(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'boolean') return value;
  if (record(value)) return Object.keys(value).length > 0;
  return false;
}

const LINK_PATTERN = /\b(?:https?:\/\/|mailto:|www\.)\S+|\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.(?:com|org|net|gov|edu|io|co|au|uk|de|eu|info|biz|app|tools|ing)(?:[/?#]\S*|\b)/i;
const PHONE_PATTERN = /(?:\+\d[\d\s().-]{6,}\d|\(\d{2,4}\)[\s.-]?\d{3,4}[\s.-]?\d{3,4}|\b(?:0\d|1[38]00|[2-9]\d{2})[\s.-]\d{3,4}[\s.-]\d{3,4}\b)/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Pure pattern check for link-like text; reads no meaning. */
export function hasLinkLikeText(text: string): boolean {
  return LINK_PATTERN.test(text);
}

/** Pure pattern check for phone-like text; avoids plain ISO dates. */
export function hasPhoneLikeText(text: string): boolean {
  for (const match of text.matchAll(new RegExp(PHONE_PATTERN.source, 'g'))) {
    const candidate = match[0].trim();
    if (ISO_DATE_PATTERN.test(candidate)) continue;
    const digits = candidate.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) return true;
  }
  return false;
}

/** Pure check for QR code embeds on a layer. */
export function isQrLayer(row: Row, resolvedImage = ''): boolean {
  if (row.kind === 'qr' || row.role === 'qr' || row.qr === true) return true;
  if (row.tool === 'qr-code' || row.sourceTool === 'qr-code') return true;
  return resolvedImage ? /(?:^|[/_-])qr(?:-?code)?(?:[/_.-]|$)/i.test(resolvedImage) : false;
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
