// SPDX-License-Identifier: MPL-2.0
/**
 * What the grammar cannot read, offered to a model the operating system or browser
 * already has. Nothing is downloaded, the AI policy decides first, and the answer goes
 * through the same gate. The result is a suggestion for the person to accept.
 */
import { chatActionSchema, touchedIds } from '../../../../../engine/src/chat-edits.ts';
import type { ChatAction, ChatPiece } from '../../../../../engine/src/chat-edits.ts';
import { tryOsFastRouteIntent } from '../os-ai-fastpath.ts';
import { suggestionScope } from './scope.ts';
import { matchSuggestion } from './matches.ts';

function outline(piece: ChatPiece): string {
  return piece.kind === 'design'
    ? JSON.stringify(piece.layers.map(l => ({ id: l.id, name: l.name, kind: l.kind, text: l.text?.slice(0, 120), visible: l.visible })))
    : JSON.stringify(piece.inputs.map(i => ({ id: i.id, label: i.label, type: i.type, value: String(i.value ?? '').slice(0, 120), options: i.options?.map(o => o.value) })));
}

export async function suggestEdit(command: string, piece: ChatPiece): Promise<ChatAction[] | null> {
  const scope = suggestionScope(command, piece);
  if (!scope) return null;
  const prompt = [
    'Turn the instruction into changes to this piece. Use only the ids listed.',
    'If the instruction does not say which thing or which value, return an empty actions list.',
    scope.kind === 'tool'
      ? 'Return one set_input action for each listed input. Copy URLs exactly.'
      : 'Return actions for each listed layer.',
    ...(scope.kind === 'tool' && scope.inputs.some(i => i.type === 'color') && scope.palette.length === 1
      ? [`Use this matched brand colour for the colour input: ${JSON.stringify(scope.palette[0]!.name)}`] : []),
    `Piece: ${outline(scope)}`,
    `Instruction: ${JSON.stringify(command)}`,
  ].join('\n');
  const raw = await tryOsFastRouteIntent(prompt, chatActionSchema(scope)).catch(() => null);
  const actions = matchSuggestion(scope, raw);
  if (!actions) return null;
  const count = scope.kind === 'tool' ? scope.inputs.length : scope.layers.length;
  if (touchedIds(actions).length !== count) return null;
  // Only a literal address supplied by the person can become a destination.
  if (scope.kind === 'tool') {
    const urls = command.match(/https?:\/\/[^\s"“”]+/gi) ?? [];
    for (const a of actions) {
      if (a.type !== 'set_input' || !scope.inputs.some(i => i.id === a.input && i.type === 'url')) continue;
      if (urls.length !== 1 || urls[0] !== a.value) return null;
    }
  }
  return actions;
}
