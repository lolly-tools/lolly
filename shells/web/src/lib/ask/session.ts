// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask transcript store (plans/103 M0).
 *
 * Session memory only - a module-level array, deliberately not persisted. The
 * conversation survives a spotlight → #/ask re-ask round-trip and a Back into the
 * view (the view re-reads it on mount and appends), but dies on a page reload.
 * That is the v1 contract: no history, no storage, nothing to clear.
 */
import type { AskAnswer } from './answer.ts';
import type { EditTurn } from '../chat-edits/turn.ts';
import type { ChatAction } from '../../../../../engine/src/chat-edits.ts';

/** Session-only pointer enabling narrow deterministic follow-ups (plan 448). */
export type AskContext =
  | { kind: 'edit'; targetIds: string[]; lastAction?: ChatAction }
  | { kind: 'docs'; q: string; tokens: string[] };

/** A question the user asked (raw text, as typed). */
export interface AskUserTurn { role: 'user'; q: string }
/** The answer assembled for the preceding question. */
export interface AskAnswerTurn { role: 'answer'; answer: AskAnswer }
/** A change made to the open piece, or one short question about it (lib/chat-edits/turn.ts). */
export interface AskEditTurn { role: 'edit'; edit: EditTurn }
export type AskTurn = AskUserTurn | AskAnswerTurn | AskEditTurn;

let turns: AskTurn[] = [];
let context: AskContext | null = null;

/** The transcript so far (newest last). */
export function askSession(): readonly AskTurn[] {
  return turns;
}

/** Current session-only follow-up context, or null. */
export function askContext(): AskContext | null {
  return context;
}

/** Update the session-only follow-up context. */
export function setAskContext(next: AskContext | null): void {
  context = next;
}

/** Append one turn. */
export function pushTurn(turn: AskTurn): void {
  turns.push(turn);
}

/** The raw text of the last question asked, or null if none. */
export function lastAskedQuestion(): string | null {
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i]!.role === 'user') return (turns[i] as AskUserTurn).q;
  }
  return null;
}

/** Test seam / hard reset - drop the whole transcript and follow-up context. */
export function resetAskSession(): void {
  turns = [];
  context = null;
}
