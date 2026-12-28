// SPDX-License-Identifier: MPL-2.0
/** Resolve shorthand in an on-device suggestion, then validate the whole list.
 * Document, layer and asset identities must always be supplied exactly. */
import {
  type ChatAction, type ChatInput, type ChatPiece, MODEL_ACTIONS_MAX,
  nearestPaletteColour, readChatActions,
} from '../../../../../engine/src/chat-edits.ts';

const key = (text: string) => text.trim().toLowerCase().replace(/colour/g, 'color').replace(/[ _-]+/g, '');

function resolve<T>(raw: string, items: readonly T[], id: (item: T) => string, labels: (item: T) => string[]): T | undefined {
  const exact = items.find(item => id(item) === raw);
  if (exact) return exact;
  if (raw.length > 128 || !/^[\p{L}\p{N}][\p{L}\p{N} _()-]*$/u.test(raw.trim())) return;
  const name = key(raw);
  const hits = items.filter(item => [id(item), ...labels(item)].some(label => key(label) === name));
  return hits.length === 1 ? hits[0] : undefined;
}

function colour(piece: ChatPiece, raw: string, brandOnly = false): string | null {
  const text = raw.trim();
  const own = resolve(raw, piece.palette, p => p.name, p => p.spoken ? [p.spoken] : []);
  if (own) return own.name;
  if (/^#?[0-9a-f]{6}$/i.test(text) || /^#[0-9a-f]{3}$/i.test(text)) {
    const digits = text.replace(/^#/, '').toLowerCase();
    const hex = '#' + (digits.length === 3 ? digits.replace(/./g, '$&$&') : digits);
    return brandOnly ? piece.palette.find(p => p.value.toLowerCase() === hex)?.name ?? null : hex;
  }
  if (!/^[a-z]+(?:[ _-][a-z]+)*$/i.test(text)) return null;
  // A collision between palette names cannot be resolved by trying CSS instead.
  if (piece.palette.some(p => key(p.name) === key(text))) return null;
  const near = nearestPaletteColour(key(text), piece.palette);
  return near && !near.far ? near.colour.name : null;
}

function scalar(piece: ChatPiece, input: ChatInput, value: unknown): unknown {
  if (typeof value !== 'string' || value.length > 128) return value;
  const text = value.trim();
  switch (input.type) {
    case 'select':
      return resolve(value, input.options ?? [], o => o.value, o => [o.label, ...(o.aliases ?? [])])?.value;
    case 'color': return colour(piece, value, input.brandOnly);
    case 'boolean': return /^(true|false)$/i.test(text) ? text.toLowerCase() === 'true' : value;
    case 'number': return numberValue(text);
    default: return value;
  }
}

function numberValue(text: string): string | number {
  const n = Number(text);
  return /^-?\d+(\.\d+)?$/.test(text) && String(n) === text && Math.abs(n) <= Number.MAX_SAFE_INTEGER ? n : text;
}

function matchAction(piece: ChatPiece, action: unknown): unknown {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return null;
  const a = { ...action } as Record<string, unknown>;
  if (piece.kind === 'tool' && a.type === 'set_input' && typeof a.input === 'string' && Object.hasOwn(a, 'value')) {
    const field = resolve(a.input, piece.inputs, i => i.id, i => [i.label, ...(i.aliases ?? [])]);
    if (!field || field.personal || field.locked) return null;
    a.input = field.id;
    a.value = scalar(piece, field, a.value);
  } else if (piece.kind === 'design') {
    if (a.type === 'set_color') a.type = 'set_colour';
    if (a.type === 'set_colour') {
      if (Object.hasOwn(a, 'color') && !Object.hasOwn(a, 'colour')) {
        a.colour = a.color;
        delete a.color;
      }
      if (typeof a.colour === 'string') a.colour = colour(piece, a.colour, piece.brandOnly);
    }
    if (a.type === 'set_size' && typeof a.size === 'string') a.size = numberValue(a.size.trim());
    if (a.type === 'set_align' && a.align === 'centre') a.align = 'center';
    if (a.type === 'set_visible' && typeof a.visible === 'string' && /^(true|false)$/i.test(a.visible)) a.visible = a.visible.toLowerCase() === 'true';
  }
  return a;
}

export function matchSuggestion(piece: ChatPiece, raw: Record<string, unknown> | null): ChatAction[] | null {
  if (!raw || !Array.isArray(raw.actions) || raw.actions.length > MODEL_ACTIONS_MAX) return null;
  return readChatActions(piece, { ...raw, actions: raw.actions.map(a => matchAction(piece, a)) });
}
