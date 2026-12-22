// SPDX-License-Identifier: MPL-2.0
/** Chat edits in Ask Lolly: one line in the transcript, with Undo or the choices on the same line. */
import type { ChatAction } from '../../../../../engine/src/chat-edits.ts';
import { tRaw } from '../../i18n.ts';
import { suggestEdit } from './model.ts';
import { answerEdit, applyEdit, readEdit, type ReadEdit } from './run.ts';
import { chatEditSource } from './surface.ts';
import { offerText, optionText, questionText, refusalText } from './wording.ts';

export interface EditTurn {
  text: string;
  /** What can be pressed: the answers to a question, Undo, or Apply for a suggestion. */
  buttons: { label: string; press(): Promise<EditTurn> }[];
  /** Text to finish typing, for a question that has no fixed answers. */
  prefill?: string;
  /** Set when nothing was changed and the docs may still help: their answer follows. */
  docs?: true;
  /** False once another piece is open; the buttons are then left out. */
  live(): boolean;
}

const line = (edit: ReadEdit, text: string, buttons: EditTurn['buttons'] = []): EditTurn =>
  ({ text, buttons, live: () => chatEditSource() === edit.source });

async function applied(edit: ReadEdit, actions: readonly ChatAction[]): Promise<EditTurn> {
  const done = await applyEdit(edit, actions);
  const { undo } = done;
  return line(edit, done.text, undo ? [{ label: tRaw('Undo'), press: async () => line(edit, undo() ? tRaw('Undone') : tRaw('Changed since')) }] : []);
}

async function turnOf(edit: ReadEdit): Promise<EditTurn | null> {
  const { plan, piece } = edit;
  switch (plan.kind) {
    case 'actions': return plan.direct ? applied(edit, plan.actions) : null;
    case 'question': {
      const q = plan.question;
      return {
        ...line(edit, questionText(q), q.options.map(o => ({
          label: optionText(q, o),
          press: async () => {
            const next = await answerEdit(edit, q.slot, o.id);
            return (next && await turnOf(next)) ?? line(edit, tRaw('Nothing changed'));
          },
        }))),
        ...(q.prefill ? { prefill: q.prefill } : {}),
      };
    }
    // "export this" is as much a question for the docs.
    case 'refusal': return { ...line(edit, refusalText(plan.refusal)), ...(plan.refusal.code === 'cannot' ? { docs: true as const } : {}) };
    case 'none': {
      if (!plan.about) return null;
      const actions = await suggestEdit(edit.command, piece);
      if (!actions) return { ...line(edit, tRaw('Nothing changed')), docs: true };
      return line(edit, tRaw('AI suggestion. {change}', { change: offerText(piece, actions) }), [{ label: tRaw('Apply'), press: () => applied(edit, actions) }]);
    }
  }
}

/** The turn for an instruction, or null when the docs should answer as they always do. */
export async function editTurn(command: string): Promise<EditTurn | null> {
  const edit = await readEdit(command);
  return edit ? turnOf(edit) : null;
}
