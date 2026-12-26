// SPDX-License-Identifier: MPL-2.0
/**
 * Flat semantic response card contract (`ResponseCardV1`, plan 448).
 * Pure types, tight budgets, and a zero-dependency validator shared by Ask Lolly,
 * MCP App cards, and golden evaluations. Zero DOM, fs, or network I/O.
 */

export const RESPONSE_CARD_FORMAT = 'lolly-response-card' as const;
export const RESPONSE_CARD_VERSION = 1 as const;

/** Exact six status words from docs/ai-agents.md. */
export const RESPONSE_CARD_STATUSES = [
  'complete', 'partial', 'approximate', 'blocked', 'failed', 'unknown',
] as const;
export type ResponseCardStatus = (typeof RESPONSE_CARD_STATUSES)[number];

export const RESPONSE_CARD_SOURCE_KINDS = [
  'chat-edit', 'intent', 'check', 'verify', 'edit', 'ask',
] as const;
export type ResponseCardSourceKind = (typeof RESPONSE_CARD_SOURCE_KINDS)[number];

export const RESPONSE_CARD_LIMITS = Object.freeze({
  maxVoiceWords: 16,
  maxVoiceChars: 160,
  maxBlocks: 6,
  maxVisibleBlocks: 3,
  maxFacts: 12,
  maxVisibleFacts: 4,
  maxNotices: 24,
  maxVisibleNotices: 3,
  maxChoices: 8,
  maxControls: 4,
  maxActions: 4,
  maxVisiblePrimaryActions: 2,
  maxTextChars: 256,
  maxQuotedChars: 1024,
});

export interface ResponseCardSource {
  kind: ResponseCardSourceKind;
  id: string;
  revision?: number;
}

export interface PreviewBlockV1 {
  type: 'preview';
  alt: string;
  image?: 'inline-png' | 'inline-svg' | 'swatch';
  swatch?: string;
  swatchTo?: string;
  stale?: boolean;
  caption?: string;
  details?: boolean;
}

export interface FactRowV1 {
  key: string;
  label: string;
  value: string;
  kind?: 'text' | 'color' | 'badge' | 'data-quoted';
  tone?: 'neutral' | 'ok' | 'warn' | 'error';
  untrustedData?: boolean;
}

export interface FactsBlockV1 {
  type: 'facts';
  rows: FactRowV1[];
  details?: boolean;
}

export interface NoticeItemV1 {
  code: string;
  severity: 'info' | 'warn' | 'error';
  message: string;
  targetId?: string;
  untrustedData?: boolean;
}

export interface NoticesBlockV1 {
  type: 'notices';
  items: NoticeItemV1[];
  details?: boolean;
}

export interface ChoiceItemV1 {
  id: string;
  label: string;
  detail?: string;
  swatch?: string;
  badge?: string;
  locked?: boolean;
  actionId?: string;
}

export interface ChoicesBlockV1 {
  type: 'choices';
  mode: 'disambiguate' | 'translate' | 'surfaces' | 'options';
  prompt?: string;
  items: ChoiceItemV1[];
  details?: boolean;
}

export interface CardControlOptionV1 {
  value: string;
  label: string;
}

export interface CardControlPaletteV1 {
  name: string;
  value: string;
}

export type CardControlTypeV1 = 'text' | 'longtext' | 'url' | 'number' | 'boolean' | 'select' | 'color' | 'date';

export interface CardControlV1 {
  id: string;
  label: string;
  type: CardControlTypeV1;
  value?: string | number | boolean;
  options?: CardControlOptionV1[];
  min?: number;
  max?: number;
  step?: number;
  pattern?: string;
  required?: boolean;
  maxLength?: number;
  locked?: boolean;
  lockReason?: string;
  brandOnly?: boolean;
  palette?: CardControlPaletteV1[];
}

export interface ControlsBlockV1 {
  type: 'controls';
  items: CardControlV1[];
  details?: boolean;
}

export type CardActionKindV1 = 'open-link' | 'apply' | 'undo' | 'format' | 'preview' | 'ask-fresh' | 'select';

export interface CardActionV1 {
  id: string;
  label: string;
  kind: CardActionKindV1;
  href?: string;
  value?: string;
  primary?: boolean;
  enabled: boolean;
  disabledReason?: string;
}

export interface ActionsBlockV1 {
  type: 'actions';
  items: CardActionV1[];
  details?: boolean;
}

export type ResponseBlockV1 =
  | PreviewBlockV1
  | FactsBlockV1
  | NoticesBlockV1
  | ChoicesBlockV1
  | ControlsBlockV1
  | ActionsBlockV1;

export interface ResponseCardV1 {
  format: typeof RESPONSE_CARD_FORMAT;
  version: typeof RESPONSE_CARD_VERSION;
  status: ResponseCardStatus;
  voice: string;
  source: ResponseCardSource;
  blocks: ResponseBlockV1[];
}

const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
const STATUS_SET = new Set<string>(RESPONSE_CARD_STATUSES);
const SOURCE_SET = new Set<string>(RESPONSE_CARD_SOURCE_KINDS);
const CONTROL_TYPES = new Set<string>(['text', 'longtext', 'url', 'number', 'boolean', 'select', 'color', 'date']);
const ACTION_KINDS = new Set<string>(['open-link', 'apply', 'undo', 'format', 'preview', 'ask-fresh', 'select']);
const CHOICE_MODES = new Set<string>(['disambiguate', 'translate', 'surfaces', 'options']);
const HEX6 = /^#[0-9a-f]{6}$/i;

function hasSpaceOrControl(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code <= 32 || code === 127) return true;
  }
  return false;
}

export function isSafeCardHref(href: string): boolean {
  if (!href || hasSpaceOrControl(href)) return false;
  if (href.startsWith('#/')) return true;
  if (!/^https?:\/\//i.test(href)) return false;
  try {
    const parsed = new URL(href);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function countVoiceWords(voice: string): number {
  const trimmed = voice.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** True only when a card carries real visual, structured, or interactive content. */
export function isCardWorthy(card: Pick<ResponseCardV1, 'blocks'>): boolean {
  return card.blocks.some((b) => {
    if (b.type === 'preview') return true;
    if (b.type === 'facts') return b.rows.length > 0;
    return b.items.length > 0;
  });
}

function hasForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > 8 || !value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some((item) => hasForbiddenKey(item, depth + 1));
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN.has(k) || hasForbiddenKey(v, depth + 1)) return true;
  }
  return false;
}

const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isNonEmpty = (v: unknown, max: number): v is string => isStr(v, max) && v.trim().length > 0;

/**
 * Validates a `ResponseCardV1` payload against the flat depth-1 contract and clutter budgets.
 * Returns a list of plain error strings (empty means valid).
 */
export function validateResponseCardV1(raw: unknown): string[] {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ['Card must be an object.'];
  if (hasForbiddenKey(raw)) return ['Card contains a forbidden key.'];
  const c = raw as Record<string, unknown>;
  if (c.format !== RESPONSE_CARD_FORMAT) errors.push(`format must be "${RESPONSE_CARD_FORMAT}".`);
  if (c.version !== RESPONSE_CARD_VERSION) errors.push(`version must be ${RESPONSE_CARD_VERSION}.`);
  if (typeof c.status !== 'string' || !STATUS_SET.has(c.status)) errors.push('Invalid status.');
  if (!isNonEmpty(c.voice, RESPONSE_CARD_LIMITS.maxVoiceChars)) errors.push('voice must be a non-empty short string.');
  else if (countVoiceWords(c.voice) > RESPONSE_CARD_LIMITS.maxVoiceWords) errors.push(`voice exceeds ${RESPONSE_CARD_LIMITS.maxVoiceWords} words.`);
  const src = c.source as Record<string, unknown> | undefined;
  if (!src || typeof src !== 'object' || typeof src.kind !== 'string' || !SOURCE_SET.has(src.kind) || !isNonEmpty(src.id, RESPONSE_CARD_LIMITS.maxTextChars)) {
    errors.push('Invalid source.');
  } else if (src.revision !== undefined && (typeof src.revision !== 'number' || !Number.isSafeInteger(src.revision) || src.revision < 0)) {
    errors.push('source.revision must be a non-negative integer.');
  }
  if (!Array.isArray(c.blocks)) return [...errors, 'blocks must be an array.'];
  if (c.blocks.length > RESPONSE_CARD_LIMITS.maxBlocks) errors.push(`blocks exceeds ${RESPONSE_CARD_LIMITS.maxBlocks}.`);
  let visibleBlocks = 0;
  const actionIds = new Set<string>();
  const referencedActions: string[] = [];
  for (const [idx, entry] of c.blocks.entries()) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { errors.push(`blocks[${idx}] must be an object.`); continue; }
    const b = entry as Record<string, unknown>;
    if (b.details !== true) visibleBlocks++;
    if ('children' in b || 'blocks' in b) errors.push(`blocks[${idx}] may not nest blocks.`);
    switch (b.type) {
      case 'preview':
        if (!isNonEmpty(b.alt, RESPONSE_CARD_LIMITS.maxTextChars)) errors.push(`blocks[${idx}].alt required.`);
        if (b.swatch !== undefined && (typeof b.swatch !== 'string' || !HEX6.test(b.swatch))) errors.push(`blocks[${idx}].swatch invalid.`);
        if (b.swatchTo !== undefined && (typeof b.swatchTo !== 'string' || !HEX6.test(b.swatchTo))) errors.push(`blocks[${idx}].swatchTo invalid.`);
        if (b.caption !== undefined && !isStr(b.caption, RESPONSE_CARD_LIMITS.maxTextChars)) errors.push(`blocks[${idx}].caption invalid.`);
        break;
      case 'facts':
        if (!Array.isArray(b.rows) || b.rows.length > RESPONSE_CARD_LIMITS.maxFacts) errors.push(`blocks[${idx}].rows invalid.`);
        else for (const row of b.rows as Record<string, unknown>[]) {
          const cap = row?.untrustedData ? RESPONSE_CARD_LIMITS.maxQuotedChars : RESPONSE_CARD_LIMITS.maxTextChars;
          if (!row || !isNonEmpty(row.key, 64) || !isNonEmpty(row.label, 80) || !isStr(row.value, cap)) errors.push(`blocks[${idx}] fact row invalid.`);
        }
        break;
      case 'notices':
        if (!Array.isArray(b.items) || b.items.length > RESPONSE_CARD_LIMITS.maxNotices) errors.push(`blocks[${idx}].items invalid.`);
        else for (const item of b.items as Record<string, unknown>[]) {
          const cap = item?.untrustedData ? RESPONSE_CARD_LIMITS.maxQuotedChars : RESPONSE_CARD_LIMITS.maxTextChars;
          if (!item || !isNonEmpty(item.code, 96) || !['info', 'warn', 'error'].includes(String(item.severity)) || !isStr(item.message, cap)) {
            errors.push(`blocks[${idx}] notice invalid.`);
          }
        }
        break;
      case 'choices':
        if (typeof b.mode !== 'string' || !CHOICE_MODES.has(b.mode) || !Array.isArray(b.items) || b.items.length > RESPONSE_CARD_LIMITS.maxChoices) {
          errors.push(`blocks[${idx}] choices invalid.`);
        } else for (const item of b.items as Record<string, unknown>[]) {
          if (!item || !isNonEmpty(item.id, 96) || !isNonEmpty(item.label, 120)) errors.push(`blocks[${idx}] choice invalid.`);
          if (item?.swatch !== undefined && (typeof item.swatch !== 'string' || !HEX6.test(item.swatch))) errors.push(`blocks[${idx}] choice swatch invalid.`);
          if (typeof item?.actionId === 'string') referencedActions.push(item.actionId);
        }
        break;
      case 'controls':
        if (!Array.isArray(b.items) || b.items.length > RESPONSE_CARD_LIMITS.maxControls) errors.push(`blocks[${idx}].items invalid.`);
        else for (const item of b.items as Record<string, unknown>[]) {
          if (!item || !isNonEmpty(item.id, 64) || !isNonEmpty(item.label, 80) || typeof item.type !== 'string' || !CONTROL_TYPES.has(item.type)) {
            errors.push(`blocks[${idx}] control invalid.`);
          }
        }
        break;
      case 'actions':
        if (!Array.isArray(b.items) || b.items.length > RESPONSE_CARD_LIMITS.maxActions) errors.push(`blocks[${idx}].items invalid.`);
        else {
          let nonUndo = 0;
          for (const item of b.items as Record<string, unknown>[]) {
            if (!item || !isNonEmpty(item.id, 64) || !isNonEmpty(item.label, 64) || typeof item.kind !== 'string' || !ACTION_KINDS.has(item.kind) || typeof item.enabled !== 'boolean') {
              errors.push(`blocks[${idx}] action invalid.`);
              continue;
            }
            if (actionIds.has(item.id)) errors.push(`Duplicate action id "${item.id}".`);
            actionIds.add(item.id);
            if (item.kind !== 'undo') nonUndo++;
            if (item.href !== undefined && (typeof item.href !== 'string' || !isSafeCardHref(item.href))) errors.push(`Unsafe href on action "${item.id}".`);
            if (item.kind === 'open-link' && typeof item.href !== 'string') errors.push(`open-link action "${item.id}" requires href.`);
            if (!item.enabled && item.disabledReason !== undefined && !isStr(item.disabledReason, 120)) errors.push(`Invalid disabledReason on action "${item.id}".`);
          }
          if (nonUndo > RESPONSE_CARD_LIMITS.maxVisiblePrimaryActions + 1) errors.push(`blocks[${idx}] has too many actions.`);
        }
        break;
      default:
        errors.push(`Unknown block type "${String(b.type)}".`);
    }
  }
  if (visibleBlocks > RESPONSE_CARD_LIMITS.maxVisibleBlocks) errors.push(`Visible blocks exceed ${RESPONSE_CARD_LIMITS.maxVisibleBlocks}.`);
  for (const id of referencedActions) if (!actionIds.has(id)) errors.push(`Choice references missing action "${id}".`);
  return errors;
}
