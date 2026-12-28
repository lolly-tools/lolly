// SPDX-License-Identifier: MPL-2.0
/** Chat edits in Ask Lolly: one flat ResponseCardV1 turn with Undo, translate offers, or disambiguation cues. */
import { RESPONSE_CARD_FORMAT, RESPONSE_CARD_VERSION, validateResponseCardV1, type CardActionV1, type ResponseBlockV1, type ResponseCardV1 } from '@lolly-tools/core';
import { touchedIds, type ChatAction, type ChatPiece } from '../../../../../engine/src/chat-edits.ts';
import { tRaw } from '../../i18n.ts';
import { suggestEdit } from './model.ts';
import { answerEdit, applyEdit, readEdit, type EditContinuation, type ReadEdit } from './run.ts';
import { chatEditSource } from './surface.ts';
import { offerText, optionText, questionText, refusalText } from './wording.ts';

export interface EditTurn {
  text: string;
  /** What can be pressed: the answers to a question, Undo, translate offers, or Apply for a suggestion. */
  buttons: { label: string; press(): Promise<EditTurn> }[];
  /** Optional flat semantic card for native DOM rendering (plan 448). */
  card?: ResponseCardV1;
  /** Handlers matching button/choice actionIds in `card`. */
  pressById?: Record<string, () => Promise<EditTurn>>;
  /** Text to finish typing, for a question that has no fixed answers. */
  prefill?: string;
  /** Set when nothing was changed and the docs may still help: their answer follows. */
  docs?: true;
  /** True when this turn deterministically refined the previous edit target. */
  refined?: boolean;
  /** Context to store in session memory for the next turn. */
  context?: EditContinuation;
  /** False once another piece is open; the buttons are then left out. */
  live(): boolean;
}

const isLive = (edit: ReadEdit) => () => chatEditSource() === edit.source;

/** A peer can change a value or selection without a local Undo step. Check
 * the model's view again after inference and when accepting its proposal. */
async function stillDescribed(edit: ReadEdit, snapshot: string): Promise<boolean> {
  if (!edit.current()) return false;
  const piece = await edit.surface.describe().catch(() => null);
  return edit.current() && JSON.stringify(piece) === snapshot;
}

function swatchPair(piece: ChatPiece, actions: readonly ChatAction[]): { from?: string; to: string; label: string } | null {
  const a = actions[0];
  if (!a || actions.length !== 1) return null;
  if (a.type === 'set_colour') {
    const to = piece.palette.find(p => p.name === a.colour)?.value ?? (/^#[0-9a-f]{6}$/i.test(a.colour) ? a.colour : '');
    const from = piece.kind === 'design' ? piece.layers.find(l => l.id === a.layer)?.fill : undefined;
    return to ? { ...(from && /^#[0-9a-f]{6}$/i.test(from) ? { from } : {}), to, label: offerText(piece, actions) } : null;
  }
  if (a.type === 'set_input' && piece.kind === 'tool') {
    const input = piece.inputs.find(i => i.id === a.input);
    if (input?.type !== 'color') return null;
    const to = piece.palette.find(p => p.name === a.value)?.value ?? (/^#[0-9a-f]{6}$/i.test(String(a.value)) ? String(a.value) : '');
    const from = typeof input.value === 'string' && /^#[0-9a-f]{6}$/i.test(input.value) ? input.value : undefined;
    return to ? { ...(from ? { from } : {}), to, label: offerText(piece, actions) } : null;
  }
  return null;
}

function makeCard(
  edit: ReadEdit,
  status: ResponseCardV1['status'],
  voice: string,
  blocks: ResponseBlockV1[],
): ResponseCardV1 {
  return {
    format: RESPONSE_CARD_FORMAT,
    version: RESPONSE_CARD_VERSION,
    status,
    voice: voice.slice(0, 160),
    source: { kind: 'edit', id: edit.piece.kind },
    blocks,
  };
}

function line(
  edit: ReadEdit,
  text: string,
  buttons: EditTurn['buttons'] = [],
  opts: { card?: ResponseCardV1; pressById?: EditTurn['pressById']; context?: EditContinuation; prefill?: string; docs?: true } = {},
): EditTurn {
  return {
    text, buttons, live: isLive(edit),
    ...(opts.card && !validateResponseCardV1(opts.card).length ? { card: opts.card } : {}),
    ...(opts.pressById ? { pressById: opts.pressById } : {}),
    ...(opts.context ? { context: opts.context } : {}),
    ...(opts.prefill ? { prefill: opts.prefill } : {}),
    ...(opts.docs ? { docs: true as const } : {}),
    ...(edit.refined ? { refined: true } : {}),
  };
}

async function applied(edit: ReadEdit, actions: readonly ChatAction[]): Promise<EditTurn> {
  const done = await applyEdit(edit, actions);
  const { undo } = done;
  const ids = touchedIds(actions);
  const context: EditContinuation | undefined = undo?.current?.() && actions.length === 1 && ids.length === 1
    ? { targetIds: ids, lastAction: actions[0], undo, current: undo.current } : undefined;
  const sw = undo ? swatchPair(edit.piece, actions) : null;
  const pressById: Record<string, () => Promise<EditTurn>> = {};
  const buttons: EditTurn['buttons'] = undo ? [{ label: tRaw('Undo'), press: async () => line(edit, undo() ? tRaw('Undone') : tRaw('Changed since')) }] : [];
  if (buttons[0]) pressById.undo = buttons[0].press;
  const actionItems: CardActionV1[] = buttons[0] ? [{ id: 'undo', label: buttons[0].label, kind: 'undo', enabled: true }] : [];
  const blocks: ResponseBlockV1[] = [];
  if (sw) blocks.push({ type: 'preview', alt: sw.label, image: 'swatch', ...(sw.from ? { swatch: sw.from, swatchTo: sw.to } : { swatch: sw.to }), caption: sw.label });
  if (actionItems.length) blocks.push({ type: 'actions', items: actionItems });
  return line(edit, done.text, buttons, { ...(blocks.length ? { card: makeCard(edit, 'complete', done.text, blocks), pressById } : {}), ...(context ? { context } : {}) });
}

async function turnOf(edit: ReadEdit): Promise<EditTurn | null> {
  const { plan, piece } = edit;
  switch (plan.kind) {
    case 'actions': return plan.direct ? applied(edit, plan.actions) : null;
    case 'question': {
      const q = plan.question;
      const pressById: Record<string, () => Promise<EditTurn>> = {};
      const buttons = q.options.map((o, i) => {
        const press = async () => {
          const next = await answerEdit(edit, q.slot, o.id);
          return (next && await turnOf(next)) ?? line(edit, tRaw('Nothing changed'));
        };
        pressById[`opt-${i}`] = press;
        return { label: optionText(q, o), press };
      });
      const text = questionText(q);
      const card = q.options.length ? makeCard(edit, 'unknown', text, [{
        type: 'choices',
        mode: q.code === 'which-one' ? 'disambiguate' : 'options',
        items: q.options.slice(0, 8).map((o, i) => ({
          id: `opt-${i}`,
          label: optionText(q, o),
          ...(o.detail ? { detail: o.detail } : {}),
          ...(q.code === 'which-colour' ? (() => { const hex = piece.palette.find(p => p.name === o.id)?.value ?? o.id; return /^#[0-9a-f]{6}$/i.test(hex) ? { swatch: hex } : {}; })() : {}),
        })),
      }]) : undefined;
      return line(edit, text, buttons, { ...(card ? { card, pressById } : {}), ...(q.prefill ? { prefill: q.prefill } : {}) });
    }
    case 'refusal': {
      const text = refusalText(plan.refusal);
      const offers = (plan.refusal.translate ?? []).filter(offer => !offer.far).slice(0, 2);
      const pressById: Record<string, () => Promise<EditTurn>> = {};
      const buttons = offers.map((o, i) => {
        const press = () => applied(edit, o.actions);
        pressById[`tr-${i}`] = press;
        return { label: o.label, press };
      });
      const card = offers.length ? makeCard(edit, 'blocked', text, [{
        type: 'actions',
        items: offers.map((o, i) => ({ id: `tr-${i}`, label: o.label, kind: 'apply', primary: i === 0, enabled: true })),
      }]) : undefined;
      return line(edit, text, buttons, { ...(card ? { card, pressById } : {}), ...(plan.refusal.code === 'cannot' && !offers.length ? { docs: true as const } : {}) });
    }
    case 'none': {
      if (!plan.about) return null;
      const snapshot = JSON.stringify(piece);
      const actions = await suggestEdit(edit.command, piece);
      if (!actions) return line(edit, tRaw('Nothing changed'), [], { docs: true });
      if (!await stillDescribed(edit, snapshot)) return line(edit, tRaw('Changed since'));
      const text = tRaw('AI suggestion. {change}', { change: offerText(piece, actions) });
      const target = edit.surface.capture(actions);
      const checked = { ...edit, current: () => edit.current() && target() };
      let used = false;
      const press = async () => {
        if (used) return line(edit, tRaw('Changed since'));
        used = true;
        if (!await stillDescribed(checked, snapshot)) return line(edit, tRaw('Changed since'));
        return applied(checked, actions);
      };
      const sw = swatchPair(piece, actions);
      const blocks: ResponseBlockV1[] = [];
      if (sw) blocks.push({ type: 'preview', alt: sw.label, image: 'swatch', ...(sw.from ? { swatch: sw.from, swatchTo: sw.to } : { swatch: sw.to }), caption: sw.label });
      blocks.push({ type: 'actions', items: [{ id: 'apply', label: tRaw('Apply'), kind: 'apply', primary: true, enabled: true }] });
      const card = text.length <= 160 ? makeCard(edit, 'approximate', text, blocks) : undefined;
      return line(edit, text, [{ label: tRaw('Apply'), press }], { card, pressById: { apply: press } });
    }
  }
}

/** The turn for an instruction, or null when the docs should answer as they always do. */
export async function editTurn(command: string, context?: EditContinuation | null): Promise<EditTurn | null> {
  const edit = await readEdit(command, {}, context);
  if (!edit) return null;
  if (edit.plan.kind === 'actions' && edit.plan.actions[0]?.type === 'undo' && /\b(that|it|this)\b/i.test(command)) {
    return line(edit, context?.current() && context.undo() ? tRaw('Undone') : tRaw('Nothing to undo'));
  }
  return turnOf(edit);
}
