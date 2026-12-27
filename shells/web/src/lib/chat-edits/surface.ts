// SPDX-License-Identifier: MPL-2.0
/**
 * The open piece, as seen by chat edits. A mounted tool or Design document publishes one
 * source and takes it back on unmount, so the search bar and Ask Lolly need no knowledge
 * of either. This file is in the first load; everything behind `load` is not.
 */
import type { ChatAction, ChatPiece } from '../../../../../engine/src/chat-edits.ts';

/** Reverse one applied command. False when the piece has changed since, and nothing was undone. */
export type UndoEdit = (() => boolean) & { current?: () => boolean };

export interface ChatEditSurface {
  /** Capture the current document, location and history step before doing asynchronous work. */
  capture(actions?: readonly ChatAction[]): () => boolean;
  describe(): Promise<ChatPiece>;
  /**
   * Apply actions as one undo step, checked again against the piece as it is now. Null
   * when nothing changed. Throws a readable, localised reason.
   */
  apply(actions: readonly ChatAction[], label: string, current?: () => boolean): Promise<UndoEdit | null>;
  canUndo(): boolean;
  /** Step back once, with the piece's own confirmation. */
  undo(): void;
}

export interface ChatEditSource { load(): Promise<ChatEditSurface> }

let source: ChatEditSource | null = null;

export function publishChatEdits(next: ChatEditSource): () => void {
  source = next;
  return () => { if (source === next) source = null; };
}

export const chatEditSource = (): ChatEditSource | null => source;
