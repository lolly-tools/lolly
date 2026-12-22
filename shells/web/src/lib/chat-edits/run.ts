// SPDX-License-Identifier: MPL-2.0
/** Read one instruction against the open piece, and apply it when asked to. Loaded on the first use. */
import { planChatEdit } from '../../../../../engine/src/chat-edits.ts';
import type { ChatAction, ChatPiece, ChatPlan } from '../../../../../engine/src/chat-edits.ts';
import { t } from '../../i18n.ts';
import { chatEditSource, type ChatEditSource, type ChatEditSurface, type UndoEdit } from './surface.ts';
import { doneText, stepName } from './wording.ts';

export interface ReadEdit {
  command: string;
  answers: Readonly<Record<string, string>>;
  piece: ChatPiece;
  plan: ChatPlan;
  surface: ChatEditSurface;
  source: ChatEditSource;
}

export async function readEdit(command: string, answers: Readonly<Record<string, string>> = {}): Promise<ReadEdit | null> {
  const source = chatEditSource();
  if (!source) return null;
  const surface = await source.load();
  const piece = await surface.describe();
  if (chatEditSource() !== source) return null;
  return { command, answers, piece, plan: planChatEdit(command, piece, answers), surface, source };
}

/** The same instruction with one more answer. The piece is described again: it may have changed. */
export const answerEdit = (edit: ReadEdit, slot: string, option: string): Promise<ReadEdit | null> =>
  readEdit(edit.command, { ...edit.answers, [slot]: option });

export interface AppliedEdit {
  text: string;
  undo: UndoEdit | null;
  /** The piece has already shown and announced this itself. */
  shown?: boolean;
}

/** Apply actions that passed the gate. Undo steps back once and gives no second Undo. */
export async function applyEdit(edit: ReadEdit, actions: readonly ChatAction[]): Promise<AppliedEdit> {
  if (chatEditSource() !== edit.source) return { text: t('Nothing changed'), undo: null };
  if (actions[0]?.type === 'undo') {
    if (!edit.surface.canUndo()) return { text: t('Nothing to undo'), undo: null };
    edit.surface.undo();
    return { text: t('Undone'), undo: null, shown: true };
  }
  const text = doneText(edit.piece, actions);
  try {
    const undo = await edit.surface.apply(actions, stepName(edit.piece, actions));
    return { text, undo: actions.every(a => a.type === 'select') ? null : undo };
  } catch (error) {
    return { text: error instanceof Error && error.message ? error.message : t('Nothing changed'), undo: null };
  }
}
