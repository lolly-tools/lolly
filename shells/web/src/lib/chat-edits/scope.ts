// SPDX-License-Identifier: MPL-2.0
/** Bound a model suggestion to the controls the person actually named. */
import { MODEL_ACTIONS_MAX, nearestPaletteColour, type ChatPiece, type ChatTool } from '../../../../../engine/src/chat-edits.ts';
import { editNames } from '../../../../../engine/src/edit-names.ts';
import { tokenise } from '../../../../../engine/src/chat-edits-words.ts';
import { NAMED_COLORS } from '../../../../../engine/src/css-color.ts';

const phrase = (s: string) => s.toLowerCase().replace(/colour/g, 'color').replace(/[ _-]+/g, ' ');

/** Match whole labels, longest first. "Eye colour" must not also name "colour".
 * Words inside quoted copy or a URL are never control names. */
function targets(text: string, piece: ChatPiece): Set<string> | null {
  const find = piece.kind === 'tool' ? editNames([...piece.inputs, ...(piece.reserved ?? [])]) : null;
  const names = new Map<string, Set<string>>();
  for (const field of piece.kind === 'design' ? piece.layers : []) {
    for (const name of [field.id, field.name, ...(field.aliases ?? [])]) {
      const key = phrase(name);
      if (!names.has(key)) names.set(key, new Set());
      names.get(key)!.add(field.id);
    }
  }
  const words = tokenise(text).map(w => w.quote !== undefined || /^https?:/.test(w.t) ? '' : phrase(w.t));
  const ids = new Set<string>();
  for (let i = 0; i < words.length; i++) {
    if (!words[i]) continue;
    for (let end = Math.min(i + 8, words.length); end > i; end--) {
      const span = words.slice(i, end);
      if (span.includes('')) continue;
      const key = span.join(' ');
      const match = find?.(key);
      if (match?.kind === 'ambiguous') return null;
      if (match?.kind === 'matched') ids.add(match.item.id);
      else {
        const found = names.get(key);
        if (!found) continue;
        if (found.size !== 1) return null;
        for (const id of found) ids.add(id);
      }
      i = end - 1;
      break;
    }
  }
  return ids;
}

/** Restrict a named colour to a close swatch before prompting. */
function toolScope(command: string, piece: ChatTool, ids: Set<string>): ChatTool | null {
  const inputs = piece.inputs.filter(i => ids.has(i.id));
  if (inputs.length !== ids.size || inputs.some(i => i.locked || i.personal)) return null;
  const inks = inputs.filter(i => i.type === 'color');
  let palette = piece.palette;
  if (inks.length) {
    const words = tokenise(command).map(w => w.t);
    if (words.some(w => w.startsWith('#'))) return null;
    const names = words.filter(w => Object.hasOwn(NAMED_COLORS, w) && !['text', 'link', 'transparent'].includes(w));
    if (names.length) {
      if (names.length !== 1 || inks.length !== 1) return null;
      const name = names[0]!;
      const own = palette.filter(p => p.name.toLowerCase() === name);
      if (own.length > 1) return null;
      if (own.length) palette = own;
      else {
        const near = nearestPaletteColour(name, palette);
        if (!near || near.far) return null;
        palette = [near.colour];
      }
    }
  }
  const reserved = [...(piece.reserved ?? []), ...piece.inputs.filter(i => !ids.has(i.id))
    .map(({ id, label, aliases }) => ({ id, label, aliases }))];
  return { kind: 'tool', reserved, inputs: inputs.map(i => i.type === 'color' ? { ...i, brandOnly: true } : i), palette };
}

export function suggestionScope(command: string, piece: ChatPiece): ChatPiece | null {
  const keep = /\s+(?:but |and )?(?:leave|keep) (.+?) (?:alone|unchanged|as is)[.!]?$/i.exec(command);
  const request = keep ? command.slice(0, keep.index) : command;
  const words = tokenise(request).map(w => w.t);
  if (words.some(w => ['no', 'not', "don't", 'never', 'without', 'except', 'less', 'avoid', 'leave', 'keep', 'unchanged'].includes(w))) return null;
  const ids = targets(request, piece);
  if (!ids || ids.size > MODEL_ACTIONS_MAX) return null;
  if (!ids.size && piece.kind === 'design' && piece.selected.length === 1 && /\b(?:it|selected|selection)\b/i.test(request)) {
    ids.add(piece.selected[0]!);
  }
  if (!ids.size) return null;
  if (keep) {
    const excluded = targets(keep[1]!, piece);
    if (!excluded?.size || [...excluded].some(id => ids.has(id))) return null;
  }
  if (piece.kind === 'tool') return toolScope(request, piece, ids);
  const layers = piece.layers.filter(l => ids.has(l.id));
  if (layers.length !== ids.size || layers.some(l => l.locked)) return null;
  return { ...piece, layers, brandOnly: true };
}
