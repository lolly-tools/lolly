// SPDX-License-Identifier: MPL-2.0
/**
 * What the grammar cannot read, offered to a model the operating system or browser
 * already has. Nothing is downloaded, the AI policy decides first, and the answer goes
 * through the same gate. The result is a suggestion for the person to accept.
 */
import { chatActionSchema, readChatActions } from '../../../../../engine/src/chat-edits.ts';
import type { ChatAction, ChatPiece } from '../../../../../engine/src/chat-edits.ts';
import { tryOsFastRouteIntent } from '../os-ai-fastpath.ts';

function outline(piece: ChatPiece): string {
  return piece.kind === 'design'
    ? JSON.stringify(piece.layers.map(l => ({ id: l.id, name: l.name, kind: l.kind, text: l.text?.slice(0, 120), visible: l.visible, locked: !!l.locked })))
    : JSON.stringify(piece.inputs.map(i => ({ id: i.id, label: i.label, type: i.type, value: String(i.value ?? '').slice(0, 120), options: i.options?.map(o => o.value) })));
}

export async function suggestEdit(command: string, piece: ChatPiece): Promise<ChatAction[] | null> {
  const prompt = [
    'Turn the instruction into changes to this piece. Use only the ids listed.',
    'If the instruction does not say which thing or which value, return an empty actions list.',
    `Piece: ${outline(piece)}`,
    `Instruction: ${JSON.stringify(command)}`,
  ].join('\n');
  const raw = await tryOsFastRouteIntent(prompt, chatActionSchema(piece)).catch(() => null);
  return readChatActions(piece, raw);
}
