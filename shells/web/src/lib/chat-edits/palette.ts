// SPDX-License-Identifier: MPL-2.0
/** Chat edits in the search bar: the change on offer as the first row, a question as its choices, or one line. */
import { announce } from '../../a11y.ts';
import { t } from '../../i18n.ts';
import { escape as esc } from '../../utils.ts';
import { icon } from '../icons.ts';
import { showUndoToast, type UndoToastHandle } from '../undo-toast.ts';
import { answerEdit, applyEdit, readEdit, type AppliedEdit, type ReadEdit } from './run.ts';
import { offerText, optionText, questionText, refusalText } from './wording.ts';

/** What goes above the search results. */
export interface PaletteEdit {
  kind: 'change' | 'question' | 'note';
  /** False when the words could be a search ("pie chart"): the row then goes under the results. */
  first: boolean;
  html(firstRow: number): string;
  rows: number;
  /** For the live region, before the number of results. */
  spoken: string;
  /** Take a row. A further question comes back; null means the instruction is finished. */
  choose(row: string): Promise<PaletteEdit | null>;
}

const row = (n: number, id: string, glyph: string, name: string): string =>
  `<div class="spotlight-opt spotlight-opt--own" role="option" id="spotlight-opt-${n}" aria-selected="false" data-chat-edit="${esc(id)}" data-sfx="navigate">
    ${glyph ? `<span class="spotlight-opt-icon" aria-hidden="true">${glyph}</span>` : ''}
    <span class="spotlight-opt-text"><span class="spotlight-opt-title">${esc(name)}</span></span>
  </div>`;

let notice: UndoToastHandle | null = null;

/** One notice at a time, and only the newest change has an Undo to press. */
function report({ text, undo, shown }: AppliedEdit): void {
  notice?.withdraw();
  notice = null;
  if (!shown) announce(text);
  if (!undo) return;
  notice = showUndoToast({ message: text, undo: () => {
    if (undo()) return;
    announce(t('Changed since'));
    notice = showUndoToast({ message: t('Changed since'), actionLabel: t('Dismiss'), undo: () => {}, duration: 4000 });
  } });
}

function present(edit: ReadEdit | null): PaletteEdit | null {
  if (!edit) return null;
  const { plan, piece } = edit;
  if (plan.kind === 'actions') {
    const text = offerText(piece, plan.actions);
    return {
      kind: 'change', first: plan.direct, rows: 1, spoken: text,
      html: n => row(n, 'apply', icon(plan.actions[0]!.type === 'undo' ? 'undo' : 'check'), text),
      choose: async () => { report(await applyEdit(edit, plan.actions)); return null; },
    };
  }
  if (plan.kind === 'question') {
    const q = plan.question;
    const text = questionText(q);
    return {
      kind: 'question', first: true, rows: q.options.length, spoken: [text, ...q.options.map(o => optionText(q, o))].join(', '),
      html: n => `<div class="spotlight-group-label spotlight-group-label--own" role="presentation">${esc(text)}</div>${q.options.map((o, i) => row(n + i, o.id, '', optionText(q, o))).join('')}`,
      choose: async option => {
        const next = await answerEdit(edit, q.slot, option);
        if (!next) report({ text: t('Nothing changed'), undo: null });
        if (next?.plan.kind === 'actions') { report(await applyEdit(next, next.plan.actions)); return null; }
        return present(next);
      },
    };
  }
  if (plan.kind === 'none' && !plan.about) return null;
  const text = plan.kind === 'refusal' ? refusalText(plan.refusal) : t('Not understood');
  return { kind: 'note', first: true, rows: 0, spoken: text, html: () => `<div class="spotlight-empty">${esc(text)}</div>`, choose: async () => null };
}

export const paletteEdit = async (command: string): Promise<PaletteEdit | null> => present(await readEdit(command));
