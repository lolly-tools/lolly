// SPDX-License-Identifier: MPL-2.0
/** Resolve a whole suggestion, retaining the original action shapes for the
 * strict validator. Document, layer and asset identities stay exact. */
import {
  type ChatAction, type ChatPiece, type ChatTool, MODEL_ACTIONS_MAX, readChatActions,
} from '../../../../../engine/src/chat-edits.ts';
import { editScalar, resolveEditPatch } from '../../../../../engine/src/edit-rules.ts';

function colour(piece: ChatPiece, value: unknown, brandOnly?: boolean): string | null {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return null;
  const hex = value.toLowerCase();
  return brandOnly ? piece.palette.find(p => p.value.toLowerCase() === hex)?.name ?? null : hex;
}

function toolChanges(piece: ChatTool, actions: Record<string, unknown>[]) {
  const entries: [string, unknown][] = [];
  for (const a of actions) {
    if (a.type !== 'set_input' || typeof a.input !== 'string' || !Object.hasOwn(a, 'value')) return null;
    entries.push([a.input, a.value]);
  }
  const fields = [...piece.inputs, ...(piece.reserved ?? []).map(i => ({ ...i, type: 'unavailable' }))];
  const plan = resolveEditPatch(fields, entries, piece.palette);
  if (plan.kind !== 'resolved') return null;
  return plan.edits.map((e, i) => {
    const field = piece.inputs.find(f => f.id === e.id)!;
    const value = field.type === 'color' ? e.swatch?.name ?? colour(piece, e.value, field.brandOnly) : e.value;
    return { ...actions[i], input: e.id, value };
  });
}

function designChange(piece: Extract<ChatPiece, { kind: 'design' }>, action: Record<string, unknown>) {
  const a = { ...action };
  if (a.type === 'set_color') a.type = 'set_colour';
  if (a.type === 'set_colour') {
    if (Object.hasOwn(a, 'color') && !Object.hasOwn(a, 'colour')) {
      a.colour = a.color;
      delete a.color;
    }
    const hit = editScalar({ id: 'colour', type: 'color' }, a.colour, piece.palette);
    if (hit.kind !== 'matched') return null;
    a.colour = hit.swatch?.name ?? colour(piece, hit.value, piece.brandOnly);
  }
  if (a.type === 'set_size' || a.type === 'set_visible') {
    const key = a.type === 'set_size' ? 'size' : 'visible';
    const hit = editScalar({ id: key, type: key === 'size' ? 'number' : 'boolean' }, a[key], []);
    if (hit.kind !== 'matched') return null;
    a[key] = hit.value;
  }
  if (a.type === 'set_align' && a.align === 'centre') a.align = 'center';
  return a;
}

export function matchSuggestion(piece: ChatPiece, raw: Record<string, unknown> | null): ChatAction[] | null {
  if (!raw || !Array.isArray(raw.actions) || raw.actions.length > MODEL_ACTIONS_MAX) return null;
  const list: Record<string, unknown>[] = [];
  for (const a of raw.actions) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
    list.push(a);
  }
  const actions = piece.kind === 'tool' ? toolChanges(piece, list) : list.map(a => designChange(piece, a));
  return actions && readChatActions(piece, { ...raw, actions });
}
