// SPDX-License-Identifier: MPL-2.0
/** Read one instruction against the open piece, and apply it when asked to. Loaded on the first use. */
import { followUpEdit, planChatEdit } from '../../../../../engine/src/chat-edits.ts';
import type { ChatAction, ChatEditContext, ChatPiece, ChatPlan } from '../../../../../engine/src/chat-edits.ts';
import { t } from '../../i18n.ts';
import { chatEditSource, type ChatEditSource, type ChatEditSurface, type UndoEdit } from './surface.ts';
import { doneText, stepName } from './wording.ts';

export interface EditContinuation extends ChatEditContext {
  current(): boolean;
  undo: UndoEdit;
}

export interface ReadEdit {
  current(): boolean;
  command: string;
  answers: Readonly<Record<string, string>>;
  piece: ChatPiece;
  plan: ChatPlan;
  surface: ChatEditSurface;
  source: ChatEditSource;
  refined?: boolean;
}

export async function readEdit(command: string, answers: Readonly<Record<string, string>> = {}, context?: EditContinuation | null): Promise<ReadEdit | null> {
  const source = chatEditSource();
  if (!source) return null;
  const surface = await source.load();
  const captured = surface.capture();
  const current = () => chatEditSource() === source && captured();
  const piece = await surface.describe();
  if (!current()) return null;
  const direct = planChatEdit(command, piece, answers);
  if (direct.kind !== 'none' || !context?.current() || Object.keys(answers).length) {
    return { command, answers, piece, plan: direct, surface, source, current };
  }
  const follow = followUpEdit(command, piece, context);
  if (follow) return { command, answers, piece, plan: follow, surface, source, current: () => current() && context.current(), refined: true };
  return { command, answers, piece, plan: direct, surface, source, current };
}

/** Whether two descriptions are of the same artboard or page: a layer of one is still in the other. */
function samePlace(before: ChatPiece, now: ChatPiece): boolean {
  if (before.kind !== 'design' || now.kind !== 'design') return before.kind === now.kind;
  const here = new Set(now.layers.map(l => l.id));
  return before.layers.some(l => (!l.ground || before.layers.length === 1) && here.has(l.id));
}

/**
 * The same instruction with one more answer. The piece is described again, because it may
 * have changed; "it" stays what was selected when the question was asked. Null when the
 * question was about another piece.
 */
export async function answerEdit(edit: ReadEdit, slot: string, option: string): Promise<ReadEdit | null> {
  if (!edit.current()) return null;
  let piece = await edit.surface.describe();
  if (!edit.current() || !samePlace(edit.piece, piece)) return null;
  if (piece.kind === 'tool' && edit.plan.kind === 'question' && edit.plan.question.code === 'which-colour'
    && JSON.stringify(piece) !== JSON.stringify(edit.piece)) return null;
  if (piece.kind === 'design' && edit.piece.kind === 'design') piece = { ...piece, selected: edit.piece.selected };
  const answers = { ...edit.answers, [slot]: option };
  return { ...edit, answers, piece, plan: planChatEdit(edit.command, piece, answers) };
}

export interface AppliedEdit {
  text: string;
  undo: UndoEdit | null;
  /** The piece has already shown and announced this itself. */
  shown?: boolean;
}

/** Apply actions that passed the gate. Undo steps back once and gives no second Undo. */
export async function applyEdit(edit: ReadEdit, actions: readonly ChatAction[]): Promise<AppliedEdit> {
  if (!edit.current()) return { text: t('Nothing changed'), undo: null };
  if (actions[0]?.type === 'undo') {
    if (!edit.surface.canUndo()) return { text: t('Nothing to undo'), undo: null };
    edit.surface.undo();
    return { text: t('Undone'), undo: null, shown: true };
  }
  const text = doneText(edit.piece, actions);
  try {
    const undo = await edit.surface.apply(actions, stepName(edit.piece, actions), edit.current);
    if (!undo) return { text: t('Nothing changed'), undo: null };
    if (actions.every(a => a.type === 'select')) return { text, undo: null };
    const captured = edit.surface.capture(actions);
    const current = () => chatEditSource() === edit.source && captured() && (undo.current?.() ?? true);
    return { text, undo: Object.assign(() => current() && undo(), { current }) };
  } catch (error) {
    return { text: error instanceof Error && error.message ? error.message : t('Nothing changed'), undo: null };
  }
}
