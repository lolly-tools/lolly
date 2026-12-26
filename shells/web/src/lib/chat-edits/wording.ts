// SPDX-License-Identifier: MPL-2.0
/** The few words chat edits say: the change on offer, what happened, a question, a refusal. */
import type { ChatAction, ChatOption, ChatPiece, ChatQuestion, ChatRefusal } from '../../../../../engine/src/chat-edits.ts';
import { touchedIds } from '../../../../../engine/src/chat-edits.ts';
import { t, tRaw } from '../../i18n.ts';

const SNIPPET = 48;
const snip = (s: string): string => (s.length > SNIPPET ? `${s.slice(0, SNIPPET - 1).trimEnd()}…` : s);
const SIDES: Record<string, () => string> = { left: () => tRaw('Left'), center: () => tRaw('Centre'), right: () => tRaw('Right') };
const PLACES = { front: () => tRaw('To front'), back: () => tRaw('To back'), forward: () => tRaw('Forward one'), backward: () => tRaw('Back one') };

function nameOf(piece: ChatPiece, id: string): string {
  return piece.kind === 'design' ? piece.layers.find(l => l.id === id)?.name ?? id : piece.inputs.find(i => i.id === id)?.label ?? id;
}
const colourOf = (piece: ChatPiece, name: string): string => piece.palette.find(p => p.name === name)?.name ?? name;

/** What one action sets, in as few words as it takes. */
function shownValue(piece: ChatPiece, a: ChatAction): string {
  switch (a.type) {
    case 'undo': return tRaw('Undo');
    case 'select': return tRaw('Select');
    case 'set_colour': return colourOf(piece, a.colour);
    case 'set_text': return `“${snip(a.text)}”`;
    case 'set_size': return String(a.size);
    case 'scale': return a.direction === 'bigger' ? tRaw('Bigger') : tRaw('Smaller');
    case 'set_align': return SIDES[a.align]!();
    case 'set_visible': return a.visible ? tRaw('Show') : tRaw('Hide');
    case 'reorder': return PLACES[a.to]();
    case 'set_asset': return (piece.kind === 'design' ? piece.assets?.find(x => x.id === a.asset)?.name : undefined) ?? a.asset;
    case 'set_input': {
      const input = piece.kind === 'tool' ? piece.inputs.find(i => i.id === a.input) : undefined;
      if (typeof a.value === 'boolean') return a.value ? tRaw('On') : tRaw('Off');
      const label = input?.options?.find(o => o.value === a.value)?.label;
      if (label) return label;
      if (input?.type === 'color') return colourOf(piece, String(a.value));
      return typeof a.value === 'string' ? `“${snip(a.value)}”` : String(a.value);
    }
  }
}

/** The change on offer, in one line: "Heading: Honey · Photo: Hide". */
export function offerText(piece: ChatPiece, actions: readonly ChatAction[]): string {
  if (actions[0]?.type === 'undo') return tRaw('Undo');
  return touchedIds(actions).map(id => `${nameOf(piece, id)}: ${actions.filter(a => touchedIds([a])[0] === id).map(a => shownValue(piece, a)).join(', ')}`).join(' · ');
}

/** What the undo step is called: "Undid Heading, Photo". */
export const stepName = (piece: ChatPiece, actions: readonly ChatAction[]): string => snip(touchedIds(actions).map(id => nameOf(piece, id)).join(', '));

/** What happened, for the notice and the transcript. */
export function doneText(piece: ChatPiece, actions: readonly ChatAction[]): string {
  const ids = touchedIds(actions);
  const [a, b] = ids.map(id => nameOf(piece, id));
  const first = actions[0]!;
  if (ids.length === 1) {
    if (actions.length === 1 && first.type === 'set_visible') return first.visible ? tRaw('{name} shown', { name: a! }) : tRaw('{name} hidden', { name: a! });
    if (actions.length === 1 && first.type === 'select') return tRaw('{name} selected', { name: a! });
    return tRaw('{name} changed', { name: a! });
  }
  return ids.length === 2 ? tRaw('{a} and {b} changed', { a: a!, b: b! }) : tRaw('{n} changed', { n: ids.length });
}

export function questionText(q: ChatQuestion): string {
  const name = q.subject ?? '';
  switch (q.code) {
    case 'which-one': return q.missing ? tRaw('No “{name}”. Which one?', { name }) : tRaw('Which one?');
    case 'which-colour': return tRaw('{name}: which colour?', { name });
    case 'which-align': return tRaw('{name}: which side?', { name });
    case 'which-words': return tRaw('{name}: what words?', { name });
    case 'which-number': return tRaw('{name}: what number?', { name });
    case 'part-of-text': return tRaw('“{words}”: words or another change?', { words: snip(name) });
    default: return tRaw('{name}: which one?', { name });
  }
}

export function optionText(q: ChatQuestion, o: ChatOption): string {
  if (q.code === 'which-align') return SIDES[o.id]?.() ?? o.label;
  if (q.code === 'part-of-text') return o.id === 'text' ? tRaw('Words') : tRaw('Another change');
  if (q.code === 'which-meaning') {
    switch (o.id) {
      case 'colour': return tRaw('Colour');
      case 'words': return tRaw('Words');
      case 'size': return tRaw('Size');
      case 'back': return PLACES.back();
      case 'backward': return PLACES.backward();
    }
  }
  return snip(o.label);
}

export function refusalText(r: ChatRefusal): string {
  const name = r.subject ?? '';
  switch (r.code) {
    case 'locked': return r.reason ? tRaw('{name}: {reason}', { name, reason: r.reason }) : tRaw('{name} is locked', { name });
    case 'not-here': return tRaw('No “{name}” here', { name });
    case 'already': return tRaw('{name}: already so', { name });
    case 'range':
      if (r.translate?.length && r.max !== undefined && r.min !== undefined) {
        return r.translate[0]!.label.endsWith(String(r.max)) ? tRaw('Max {max}.', { max: r.max }) : tRaw('Min {min}.', { min: r.min });
      }
      return r.min !== undefined && r.max !== undefined ? tRaw('{name}: {min} to {max}', { name, min: r.min, max: r.max }) : tRaw('{name}: out of range', { name });
    case 'nothing': return t('Nothing to change');
    case 'everything': return t('Not everything at once');
    case 'negative': return t('Nothing changed');
    case 'too-long': return t('Too long');
    default:
      if (r.translate?.length) {
        return r.translate[0]!.far ? t('Not in brand. Closest option is far.') : t('Not in brand.');
      }
      return name ? tRaw('{name} can’t do that', { name }) : t('Can’t do that here');
  }
}
