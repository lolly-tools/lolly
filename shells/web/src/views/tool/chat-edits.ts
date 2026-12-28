// SPDX-License-Identifier: MPL-2.0
/** Chat edits on a tool's inputs: the controls in the sidebar, described and written as one undo step. */
import { checkChatActions } from '../../../../../engine/src/chat-edits.ts';
import type { ChatAction, ChatColour, ChatInput, ChatInputType, ChatPiece, ChatTool } from '../../../../../engine/src/chat-edits.ts';
import { matchesShowIf, type InputModelItem } from '../../../../../engine/src/inputs.ts';
import { t } from '../../i18n.ts';
import type { ChatEditSurface, UndoEdit } from '../../lib/chat-edits/surface.ts';
import { refusalText } from '../../lib/chat-edits/wording.ts';
import { documentReadOnlyNote, getInputPolicy, policyLocksControl } from '../../lib/input-policy.ts';
import type { ToolViewCtx } from './context.ts';

export interface BrandColour extends ChatColour { ref?: string }

/** The design system's colours by name, the first of each name. */
export async function brandColours(host: ToolViewCtx['host']): Promise<BrandColour[]> {
  const all = await Promise.resolve(host.tokens?.colors?.()).catch(() => []) ?? [];
  const seen = new Set<string>();
  return all.flatMap(c => {
    const key = c.name.toLowerCase();
    if (!c.name || seen.has(key) || !/^#[0-9a-f]{6}$/i.test(c.value)) return [];
    seen.add(key);
    return [{ name: c.name, value: c.value.toLowerCase(), ...(c.ref ? { ref: c.ref } : {}) }];
  });
}

/** A named colour keeps its link to the design system; any other is its value. */
export function colourValue(name: string, colours: readonly BrandColour[]): string | { ref: string; value: string } {
  const c = colours.find(x => x.name === name);
  return c?.ref ? { ref: c.ref, value: c.value } : c?.value ?? name;
}

/** Why the whole piece may not change here, or null. */
export function lockedPiece(tview: ToolViewCtx): string | null {
  return tview.collabHandle?.role === 'observer' ? t('This document is read-only.') : documentReadOnlyNote(tview.toolId);
}

const TYPES: Record<string, ChatInputType> = { text: 'text', longtext: 'longtext', url: 'url', number: 'number', boolean: 'boolean', select: 'select', color: 'color', date: 'date' };

function describeInput(tview: ToolViewCtx, item: InputModelItem, all: Record<string, unknown>, whole: string | null): ChatInput | null {
  const type = TYPES[item.type];
  const policy = getInputPolicy(tview.toolId, item.id);
  if (!type || policy?.mode === 'hidden' || !matchesShowIf(item.showIf, all)) return null;
  const allow = policy?.mode === 'choice' && policy.allow?.length ? new Set(policy.allow.map(String)) : null;
  const options = item.options?.filter(o => matchesShowIf(o.showIf, all) && (!allow || allow.has(String(o.value))))
    .map(o => ({ value: String(o.value), label: String(o.label ?? o.value), ...(o.aliases ? { aliases: o.aliases } : {}) }));
  // Colourway leads use a separate picker. Keep a restricted field there until chat can resolve its exact set.
  const pickerOnly = item.swatchesOnly && item.palette === 'colourway-leads';
  const locked = whole ?? (pickerOnly || policyLocksControl(item.control, policy) ? policy?.note || policy?.reason || true : null);
  const value: unknown = item.value;
  const aliases = item.editAliases;
  return {
    id: item.id, label: item.label || item.id, type,
    ...(aliases ? { aliases } : {}),
    ...(item.bindToProfile || item.sharePrivacy ? { personal: true } : {}),
    value: value && typeof value === 'object' && 'value' in value ? value.value : value,
    ...(options ? { options } : {}),
    ...(type === 'color' && item.swatchesOnly ? { brandOnly: true } : {}),
    ...(typeof item.min === 'number' ? { min: item.min } : {}),
    ...(typeof item.max === 'number' ? { max: item.max } : {}),
    ...(typeof item.maxLength === 'number' ? { maxLength: item.maxLength } : {}),
    ...(locked ? { locked } : {}),
  };
}

/** A mounted tool can change document, template or history without unmounting. */
export function captureTool(tview: ToolViewCtx): () => boolean {
  const { runtime, openedSession, templateParam, mountedSystemId, inputHistory } = tview;
  const step = inputHistory.peekUndo();
  return () => tview.runtime === runtime && tview.openedSession === openedSession
    && tview.templateParam === templateParam && tview.mountedSystemId === mountedSystemId
    && tview.inputHistory === inputHistory && inputHistory.peekUndo() === step;
}

/** Check actions against the piece as it is now: a lock or a change may have come since they were read. */
export function stillAllowed(piece: ChatPiece, actions: readonly ChatAction[]): void {
  const refusal = checkChatActions(piece, actions);
  if (refusal) throw new Error(refusal.code === 'not-here' ? t('Changed since') : refusalText(refusal));
}

/**
 * Make one command's write and give its Undo, which works only while that command is still
 * the newest step. The step is read before anything is awaited, so an edit made meanwhile
 * is never taken for this one. Null when the write recorded no step.
 */
export function undoOf(tview: ToolViewCtx, write: () => void): UndoEdit | null {
  const before = tview.inputHistory.peekUndo();
  write();
  const step = tview.inputHistory.peekUndo();
  if (!step || step === before) return null;
  const current = captureTool(tview);
  return Object.assign(() => {
    if (!current() || lockedPiece(tview)) return false;
    tview.history.undoHistory();
    return true;
  }, { current });
}

export function toolChatEdits(tview: ToolViewCtx): ChatEditSurface {
  let colours: BrandColour[] = [];
  const describeNow = (): ChatTool => {
    const model = tview.runtime.getModel();
    const values = Object.fromEntries(model.map(i => [i.id, i.value]));
    const whole = lockedPiece(tview);
    const inputs = model.flatMap(i => describeInput(tview, i, values, whole) ?? []);
    const visible = new Set(inputs.map(i => i.id));
    const reserved = model.filter(i => !visible.has(i.id)).map(({ id, label, editAliases }) => ({ id, label, editAliases }));
    return { kind: 'tool', palette: colours, inputs, reserved };
  };
  return {
    capture(actions = []) {
      const current = captureTool(tview);
      const ids = actions.flatMap(a => a.type === 'set_input' ? [a.input] : []);
      if (!ids.length) return current;
      const fields = () => describeNow().inputs.filter(i => ids.includes(i.id));
      const snapshot = JSON.stringify(fields());
      return () => current() && snapshot === JSON.stringify(fields());
    },
    async describe(): Promise<ChatPiece> {
      colours = await brandColours(tview.host);
      return describeNow();
    },
    async apply(actions: readonly ChatAction[], label: string, current?: () => boolean): Promise<UndoEdit | null> {
      if (current && !current()) return null;
      stillAllowed(describeNow(), actions);
      const values: Record<string, unknown> = {};
      for (const a of actions) {
        if (a.type !== 'set_input') continue;
        const type = tview.runtime.getModel().find(i => i.id === a.input)?.type;
        values[a.input] = type === 'color' ? colourValue(String(a.value), colours) : a.value;
      }
      for (const id of Object.keys(values)) tview.session.markUserDirty(id);
      let pending: Promise<void> | undefined;
      const undo = undoOf(tview, () => { pending = tview.history.commitInputs(values, label); });
      await pending;
      return undo;
    },
    canUndo: () => tview.inputHistory.canUndo(),
    undo: () => tview.history.undoHistory(),
  };
}
