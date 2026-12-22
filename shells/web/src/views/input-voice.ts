// SPDX-License-Identifier: MPL-2.0
/**
 * Writing suggestions in the sidebar (plan 440): where the design system states a voice,
 * a difference shows as a few words under the field, and pressing them makes the change.
 *
 * Like input-notices.ts this is a pass over the panel that is already on the page, and its
 * lines are its own (`.input-notice--voice`), so a tool's notice and a suggestion can stand
 * under one field. While somebody types in a field the pass waits for a pause, because half
 * a word is not a mistake. Suggestions are advice: they put no dot on a section head, are
 * not announced, and nothing reads them at export.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { VoiceFinding, VoiceInputSpec } from '../../../../engine/src/brand-voice.ts';
import { announce } from '../a11y.ts';
import { tRaw } from '../i18n.ts';
import { blockFieldSpec, loadVoiceChecker, voiceText, type VoiceChecker } from '../lib/brand-voice.ts';
import { applyInputNotices, describeControl, noticeControl, rowOf } from './input-notices.ts';

interface VoiceModelItem extends VoiceInputSpec { id: string; value?: unknown; fields?: unknown }
interface PanelState {
  checker: VoiceChecker | null;
  model: readonly VoiceModelItem[];
  timer?: ReturnType<typeof setTimeout>;
  /** The last pass drew something, so a panel that shows nothing was rebuilt since. */
  drew: boolean;
  /** The text fields the last pass read, by the key their note carries. */
  fields: Map<string, HTMLElement>;
  /** The most characters each of those fields takes. */
  room: Map<string, number>;
  /** The field whose suggestion was taken from the keyboard. Focus goes to its next one, or back to the field. */
  returnTo?: string;
}

const NOTE_CLASS = 'input-notice--voice';
/** More than this under one field reads as a wall. The rest appear as these are dealt with. */
const SHOWN = 4;
const PAUSE_MS = 600;
const TEXT_FIELD = 'input, textarea, jelly-input, jelly-textarea';
const panels = new WeakMap<HTMLElement, PanelState>();
/** What a note shows, so a pass with the same findings leaves the note, and focus in it, alone. */
const drawn = new WeakMap<HTMLElement, { control: HTMLElement; signature: string; ids: string[] }>();

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const notesIn = (panel: HTMLElement): HTMLElement[] => [...panel.querySelectorAll<HTMLElement>(`.${NOTE_CLASS}`)];

/** Every line that stands under an input: the tool's own notices, then the design system's suggestions. */
export function applyInputNotes(panel: HTMLElement, notices: Parameters<typeof applyInputNotices>[1], model: readonly VoiceModelItem[], host: Pick<HostV1, 'tokens'>): void {
  applyInputNotices(panel, notices);
  applyVoiceNotes(panel, model, host);
}

/** Show suggestions for `model` in `panel`. Safe to call on every sync. */
export function applyVoiceNotes(panel: HTMLElement, model: readonly VoiceModelItem[], host: Pick<HostV1, 'tokens'>): void {
  const known = panels.get(panel);
  if (!known) {
    const state: PanelState = { checker: null, model, drew: false, fields: new Map(), room: new Map() };
    panels.set(panel, state);
    void loadVoiceChecker(host).then((checker) => {
      state.checker = checker;
      if (checker && panel.isConnected) paint(panel, state);
    });
    return;
  }
  known.model = model;
  if (!known.checker) return;
  clearTimeout(known.timer);
  const active = panel.ownerDocument.activeElement;
  const typing = !!active && panel.contains(active) && active.matches(TEXT_FIELD);
  if (!typing || (known.drew && !notesIn(panel).length)) { paint(panel, known); return; }
  known.timer = setTimeout(() => { if (panel.isConnected) paint(panel, known); }, PAUSE_MS);
}

function paint(panel: HTMLElement, state: PanelState): void {
  const existing = new Map(notesIn(panel).map((note) => [note.dataset.voiceFor!, note]));
  const kept = new Set<HTMLElement>();
  state.fields.clear();

  const read = (key: string, control: HTMLElement, spec: VoiceInputSpec, value: unknown, put: (note: HTMLElement) => void): void => {
    if (control.closest('.input-locked, [inert]')) return;
    const room = roomIn(control, spec);
    state.fields.set(key, control);
    state.room.set(key, room);
    const findings = state.checker!.check(spec, value).map((finding) => fitting(finding, value as string, room));
    if (!findings.length) return;
    let note = existing.get(key);
    if (!note) {
      note = panel.ownerDocument.createElement('div');
      note.className = `input-notice ${NOTE_CLASS}`;
      note.dataset.voiceFor = key;
      put(note);
    }
    kept.add(note);
    fill(note, key, findings, control, panel, state);
  };

  for (const input of state.model) {
    if (input.type === 'blocks') readBlocks(panel, input, read);
    if (input.type !== 'text' && input.type !== 'longtext') continue;
    const row = rowOf(panel, input.id), control = row && noticeControl(row);
    // Beside the row, not in it: the row is the field's label, and a button would join its name.
    if (row && control?.matches(TEXT_FIELD)) read(input.id, control, input, input.value, (note) => { row.after(note); });
  }

  for (const note of existing.values()) {
    if (kept.has(note)) continue;
    const was = drawn.get(note);
    for (const id of was?.ids ?? []) describeControl(was!.control, id, false);
    note.remove();
  }
  state.drew = kept.size > 0;

  const key = state.returnTo;
  if (key === undefined) return;
  delete state.returnTo;
  const next = [...kept].find((note) => note.dataset.voiceFor === key)?.querySelector<HTMLElement>('button');
  (next ?? state.fields.get(key))?.focus();
}

/** The most characters a field takes. The engine cuts a longer value, so a longer change is not offered. */
function roomIn(control: HTMLElement, spec: VoiceInputSpec): number {
  return Math.min(...[spec.maxLength, control.getAttribute('maxlength'), control.dataset.maxlength].map(Number).filter((n) => n > 0), Infinity);
}

/** The finding, without its change where the result would not fit the field. */
function fitting(finding: VoiceFinding, text: string, room: number): VoiceFinding {
  if (finding.replacement === undefined || text.length - finding.length + finding.replacement.length <= room) return finding;
  const { replacement: _none, ...rest } = finding;
  return rest;
}

type Read = (key: string, control: HTMLElement, spec: VoiceInputSpec, value: unknown, put: (note: HTMLElement) => void) => void;

function readBlocks(panel: HTMLElement, input: VoiceModelItem, read: Read): void {
  const wrap = panel.querySelector<HTMLElement>(`.blocks-input[data-input-id="${CSS.escape(input.id)}"]`);
  if (!wrap || !Array.isArray(input.value) || !Array.isArray(input.fields)) return;
  const specs = new Map(input.fields.filter(isRecord).map((field) => [String(field.id), field]));
  for (const item of wrap.querySelectorAll<HTMLElement>('.block-item[data-block-index]')) {
    const index = item.dataset.blockIndex!, values: unknown = input.value[Number(index)];
    if (!isRecord(values)) continue;
    for (const control of item.querySelectorAll<HTMLElement>('textarea.block-field, input.block-field:not([type], [list])')) {
      // The panel writes `<input>:<row>:<field>` (tool-inputs.ts, blockField).
      const field = control.dataset.fieldId!.slice(`${input.id}:${index}:`.length), spec = specs.get(field);
      // After the fields, never among them: a row's layout counts its fields.
      if (spec) read(`${input.id}.${index}.${field}`, control, blockFieldSpec(input, Number(index), spec), values[field], (note) => { item.append(note); });
    }
  }
}

function fill(note: HTMLElement, key: string, findings: readonly VoiceFinding[], control: HTMLElement, panel: HTMLElement, state: PanelState): void {
  const signature = JSON.stringify(findings);
  const was = drawn.get(note);
  if (was?.signature === signature && was.control === control) return;
  for (const id of was?.ids ?? []) describeControl(was!.control, id, false);
  const base = `inotice-voice-${key.replace(/[^\w-]/g, '_')}`;
  const ids: string[] = [];
  const doc = note.ownerDocument;
  const items = findings.slice(0, SHOWN).map((finding, index) => {
    const item = doc.createElement(finding.replacement === undefined ? 'span' : 'button');
    item.id = `${base}-${index}`;
    item.textContent = voiceText(finding);
    if (finding.reason) item.title = finding.reason;
    ids.push(item.id);
    if (item instanceof (doc.defaultView?.HTMLButtonElement ?? HTMLButtonElement)) {
      item.type = 'button';
      item.className = 'input-voice-fix';
      // The arrow says it to the eye. The name also describes the field, through aria-describedby.
      item.setAttribute('aria-label', tRaw('Change “{found}” to “{use}”', { found: finding.found, use: finding.replacement! }));
      // detail is 0 when a key pressed the button. A pointer leaves focus alone, so a phone's keyboard stays down.
      item.addEventListener('click', (event) => { take(key, finding, event.detail === 0, panel, state); });
    }
    return item;
  });
  note.replaceChildren(...items);
  for (const id of ids) describeControl(control, id, true);
  drawn.set(note, { control, signature, ids });
}

/** Write the change into the field as typing would, so undo, unsaved state and the canvas follow. */
function take(key: string, finding: VoiceFinding, fromKeyboard: boolean, panel: HTMLElement, state: PanelState): void {
  const control = state.fields.get(key);
  const field = control && (control.shadowRoot?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea') ?? control as HTMLInputElement | HTMLTextAreaElement);
  const next = field && state.checker?.apply(field.value, finding);
  if (typeof next !== 'string' || next.length > state.room.get(key)!) { paint(panel, state); return; }
  field!.value = next;
  if (fromKeyboard) state.returnTo = key;
  const FieldEvent = panel.ownerDocument.defaultView?.Event ?? Event;
  field!.dispatchEvent(new FieldEvent('input', { bubbles: true }));
  field!.dispatchEvent(new FieldEvent('change', { bubbles: true }));
  announce(tRaw('Changed to “{use}”.', { use: finding.replacement! }));
}
