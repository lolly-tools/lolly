// SPDX-License-Identifier: MPL-2.0
/** Resolve a proposed edit against current control names and choices. This
 * stage never writes, reads stored values, runs hooks or authorizes an edit.
 * The host validates the whole result again at the point of application. */
import { nearestBrandColor } from './brand-map.ts';
import { NAMED_COLORS } from './css-color.ts';
import { editNameKey, editNames, type EditName, type NameRule } from './edit-names.ts';

interface EditField extends EditName {
  type: string;
  options?: readonly { value: string; label?: string; aliases?: readonly string[] }[];
  locked?: boolean | string;
  personal?: boolean;
  sharePrivacy?: string;
  bindToProfile?: string;
  visible?: boolean;
}
export interface EditSwatch { name: string; value: string; spoken?: string }
type Palette = readonly EditSwatch[] | (() => readonly EditSwatch[]);
type ValueRule = 'literal' | 'number' | 'boolean' | 'option' | 'hex' | 'swatch' | 'nearest';
type Failure = { kind: 'unavailable' | 'unknown' | 'ambiguous-input' | 'ambiguous-option' | 'ambiguous-swatch' | 'duplicate' | 'no-palette' }
  | { kind: 'review'; hex: string };
type Scalar = { kind: 'matched'; value: unknown; via: ValueRule; swatch?: EditSwatch };
export type EditDecision = Scalar & { id: string; key: string; rule: NameRule };
type EditResult = { kind: 'resolved'; edits: EditDecision[] } | Failure;

const scalars = new Set(['text', 'longtext', 'url', 'color', 'select', 'boolean', 'number', 'date', 'time', 'datetime-local']);
export function editableScalar(field: EditField): boolean {
  return scalars.has(field.type) && !field.bindToProfile && !field.sharePrivacy
    && !field.personal && !field.locked && field.visible !== false;
}

export function editOption(field: EditField, raw: string) {
  return editNames((field.options ?? []).map(o => ({ id: o.value, label: o.label, aliases: o.aliases })),
    { initials: false, synonyms: false })(raw);
}

function colour(text: string, palette: Palette): Scalar | Failure {
  if (/^#?[0-9a-f]{6}$/i.test(text)) return { kind: 'matched', value: text.startsWith('#') ? text : '#' + text, via: 'hex' };
  if (/^#[0-9a-f]{3}$/i.test(text)) return { kind: 'matched', value: '#' + text.slice(1).replace(/./g, '$&$&'), via: 'hex' };
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _()&-]*$/u.test(text)) return { kind: 'unknown' };
  const all = (typeof palette === 'function' ? palette() : palette).filter(p => /^#[0-9a-f]{6}$/i.test(p.value));
  const name = editNameKey(text);
  const own = all.filter(p => editNameKey(p.name) === name || (p.spoken && editNameKey(p.spoken) === name));
  const first = own[0];
  if (first) {
    if (own.some(p => p.value.toLowerCase() !== first.value.toLowerCase())) return { kind: 'ambiguous-swatch' };
    return { kind: 'matched', value: first.value, via: 'swatch', swatch: first };
  }
  if (!Object.hasOwn(NAMED_COLORS, name) || ['transparent', 'text', 'link'].includes(name)) return { kind: 'unknown' };
  const hex = '#' + NAMED_COLORS[name]!.toString(16).padStart(6, '0');
  const near = nearestBrandColor(hex, all.map(p => ({ name: p.name, hex: p.value })));
  if (!near) return { kind: 'no-palette' };
  if (near.review) return { kind: 'review', hex: near.hex };
  const swatch = all.find(p => p.name === near.name && p.value.toLowerCase() === near.hex.toLowerCase());
  if (!swatch || all.some(p => p.name === swatch.name && p.value.toLowerCase() !== swatch.value.toLowerCase())) return { kind: 'ambiguous-swatch' };
  return { kind: 'matched', value: swatch.value, via: 'nearest', swatch };
}

/** Literal values belong to the existing strict validator. In particular
 * never trim copy, build a destination, convert units or repair a token. */
export function editScalar(field: EditField, raw: unknown, palette: Palette): Scalar | Failure {
  const literal: Scalar = { kind: 'matched', value: raw, via: 'literal' };
  if (typeof raw !== 'string' || raw.length > 128 || !raw.trim()) return literal;
  const text = raw.trim();
  if (field.type === 'boolean' && /^(true|false|yes|no|on|off)$/i.test(text)) {
    return { kind: 'matched', value: /^(true|yes|on)$/i.test(text), via: 'boolean' };
  }
  if (field.type === 'number' && /^-?\d+(\.\d+)?$/.test(text) && String(Number(text)) === text && Math.abs(Number(text)) <= Number.MAX_SAFE_INTEGER) {
    return { kind: 'matched', value: Number(text), via: 'number' };
  }
  if (field.type === 'color') {
    const hit = colour(text, palette);
    return hit.kind === 'unknown' ? literal : hit;
  }
  if (field.type === 'select') {
    const hit = editOption(field, raw);
    if (hit.kind === 'ambiguous') return { kind: 'ambiguous-option' };
    if (hit.kind === 'matched') return { kind: 'matched', value: hit.item.id, via: 'option' };
  }
  return literal;
}

/** Match against the complete namespace, then apply the host's scope.
 * An unavailable name cannot fall through to a less specific match.
 * Stateless validators may keep unknown and exact opaque keys verbatim
 * for their normal diagnostics. An interactive edit never gets that mode. */
export function resolveEditPatch<T extends EditField>(
  fields: readonly T[], entries: readonly (readonly [string, unknown])[], palette: Palette,
  options: { allowed?: (field: T) => boolean; validation?: boolean } = {},
): EditResult {
  const find = editNames(fields);
  const edits: EditDecision[] = [];
  const seen = new Set<string>();
  for (const [key, raw] of entries) {
    const hit = find(key);
    if (hit.kind === 'ambiguous') return { kind: 'ambiguous-input' };
    const field = hit.kind === 'matched' ? hit.item : undefined;
    if (!field || !editableScalar(field) || (options.allowed && !options.allowed(field))) {
      if (!options.validation || options.allowed) return { kind: field ? 'unavailable' : 'unknown' };
      edits.push({ kind: 'matched', key, id: key, rule: 'id', value: raw, via: 'literal' });
      continue;
    }
    if (seen.has(field.id)) return { kind: 'duplicate' };
    seen.add(field.id);
    const decision = editScalar(field, raw, palette);
    if (decision.kind !== 'matched') return decision;
    edits.push({ ...decision, key, id: field.id, rule: hit.kind === 'matched' ? hit.rule : 'id' });
  }
  return { kind: 'resolved', edits };
}
