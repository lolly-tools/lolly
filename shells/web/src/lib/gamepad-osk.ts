// SPDX-License-Identifier: MPL-2.0
/**
 * Minimal floating On-Screen Keyboard (OSK) for game-controller text and numeric entry.
 *
 * Opens when confirming (A) on an editable <input>, <textarea>, <jelly-input> or
 * <jelly-textarea> in gamepad mode, or when Quick Search (X) focuses a search box.
 * Dispatches live composed InputEvent('input') updates on every edit so Lolly's
 * reactive tool runtime re-renders immediately, and commits Event('change') on close
 * while keeping focus and the gliding reticle on the field.
 */

import { t } from '../i18n.ts';
import { playSfx } from './sfx.ts';

export type OskNavDir = 'up' | 'down' | 'left' | 'right';
export type OskLayer = 'alpha' | 'symbols' | 'numpad';

type KeyAction =
  | 'char'
  | 'backspace'
  | 'newline'
  | 'space'
  | 'left'
  | 'right'
  | 'shift'
  | 'layer-symbols'
  | 'layer-alpha'
  | 'layer-numpad'
  | 'clear'
  | 'done';

interface OskKeySpec {
  id: string;
  label: string;
  action: KeyAction;
  char?: string;
  span?: number;
  accent?: boolean;
  muted?: boolean;
  active?: boolean;
}

interface JellyTextElement extends HTMLElement {
  value: string;
}

const EDITABLE_INPUT_TYPES = new Set([
  '',
  'text',
  'search',
  'url',
  'email',
  'tel',
  'password',
  'number',
]);

const VALID_HTML_NUMBER_RE = /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i;

function isHtmlEl(el: unknown): el is HTMLElement {
  return Boolean(el && typeof el === 'object' && (el as Node).nodeType === 1);
}

function getShadowInnerField(el: HTMLElement): HTMLInputElement | HTMLTextAreaElement | null {
  const tag = el.tagName;
  if (tag !== 'JELLY-INPUT' && tag !== 'JELLY-TEXTAREA') return null;
  const inner = el.shadowRoot?.querySelector('input, textarea') ?? null;
  return inner as HTMLInputElement | HTMLTextAreaElement | null;
}

/** True when pressing A on `el` in gamepad mode should open the On-Screen Keyboard. */
export function isGamepadOskTarget(el: Element | null): boolean {
  if (!isHtmlEl(el)) return false;
  const tag = el.tagName;

  if (tag === 'TEXTAREA') {
    const ta = el as HTMLTextAreaElement;
    return !ta.disabled && !ta.readOnly;
  }

  if (tag === 'INPUT') {
    const inp = el as HTMLInputElement;
    if (inp.disabled || inp.readOnly) return false;
    const rawType = (inp.getAttribute('type') ?? inp.type ?? 'text').toLowerCase();
    return EDITABLE_INPUT_TYPES.has(rawType);
  }

  if (tag === 'JELLY-INPUT' || tag === 'JELLY-TEXTAREA') {
    if (el.hasAttribute('disabled') || el.hasAttribute('readonly')) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    const inner = getShadowInnerField(el);
    if (inner) {
      if (inner.disabled || inner.readOnly) return false;
      if (inner.tagName === 'INPUT') {
        const rawType = (inner.getAttribute('type') ?? (inner as HTMLInputElement).type ?? 'text').toLowerCase();
        return EDITABLE_INPUT_TYPES.has(rawType);
      }
    } else if (tag === 'JELLY-INPUT') {
      const rawType = (el.getAttribute('type') ?? 'text').toLowerCase();
      return EDITABLE_INPUT_TYPES.has(rawType);
    }
    return true;
  }

  return false;
}

export function isMultilineOskField(el: HTMLElement): boolean {
  return el.tagName === 'TEXTAREA' || el.tagName === 'JELLY-TEXTAREA';
}

export function isPasswordOskField(el: HTMLElement): boolean {
  const inner = getShadowInnerField(el);
  const src = inner ?? el;
  return (src.getAttribute('type') ?? '').toLowerCase() === 'password';
}

function isStrictHtmlNumberInput(el: HTMLElement): boolean {
  const inner = getShadowInnerField(el);
  const src = inner ?? el;
  return src.tagName === 'INPUT' && (src.getAttribute('type') ?? (src as HTMLInputElement).type ?? '').toLowerCase() === 'number';
}

export function isNumericOskField(el: HTMLElement): boolean {
  if (isStrictHtmlNumberInput(el)) return true;
  const inner = getShadowInnerField(el);
  const mode = (
    inner?.getAttribute('inputmode') ??
    (inner as HTMLElement | null)?.inputMode ??
    el.getAttribute('inputmode') ??
    el.inputMode ??
    ''
  ).toLowerCase();
  return mode === 'numeric' || mode === 'decimal';
}

function readMaxLength(el: HTMLElement): number | null {
  const inner = getShadowInnerField(el);
  const candidates = [
    el.getAttribute('data-maxlength'),
    el.getAttribute('maxlength'),
    inner?.getAttribute('maxlength'),
  ];
  for (const raw of candidates) {
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return null;
}

function cleanLabelText(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim();
}

export function resolveOskFieldLabel(el: HTMLElement): string {
  const doc = el.ownerDocument;
  const inner = getShadowInnerField(el);

  const ariaLabel = cleanLabelText(el.getAttribute('aria-label') ?? inner?.getAttribute('aria-label'));
  if (ariaLabel) return ariaLabel;

  const labelledBy = el.getAttribute('aria-labelledby') ?? inner?.getAttribute('aria-labelledby');
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map(id => cleanLabelText(doc.getElementById(id)?.textContent))
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' ');
  }

  if (el.id) {
    const explicit = [...doc.querySelectorAll<HTMLElement>('label[for]')].find(
      lbl => lbl.getAttribute('for') === el.id,
    );
    const txt = cleanLabelText(explicit?.textContent);
    if (txt) return txt;
  }

  const numField = el.closest<HTMLElement>('.num-field');
  if (numField) {
    const lbl = numField.querySelector<HTMLElement>('.num-field-lbl');
    const tip = cleanLabelText(lbl?.getAttribute('data-tip') ?? lbl?.textContent);
    if (tip) return tip;
  }

  const vecField = el.closest<HTMLElement>('.vec-field');
  if (vecField) {
    const scrub = cleanLabelText(vecField.querySelector<HTMLElement>('.vec-scrub')?.textContent);
    const rowLabel = cleanLabelText(
      vecField.closest('.input-row')?.querySelector<HTMLElement>('.input-label-text, .input-label')?.textContent,
    );
    if (rowLabel && scrub) return `${rowLabel} ${scrub}`;
    if (scrub) return scrub;
  }

  const row = el.closest<HTMLElement>('.input-row, .block-control, .fc-row');
  if (row) {
    const lbl = row.querySelector<HTMLElement>('.input-label-text, .input-label, .block-label, .fc-lbl');
    const txt = cleanLabelText(lbl?.textContent);
    if (txt) return txt;
  }

  const hostLabel = cleanLabelText(el.getAttribute('label'));
  if (hostLabel) return hostLabel;

  const placeholder = cleanLabelText(
    el.getAttribute('placeholder') ?? inner?.getAttribute('placeholder'),
  );
  if (placeholder) return placeholder;

  if (isNumericOskField(el)) return t('Number');
  const rawType = (el.getAttribute('type') ?? inner?.getAttribute('type') ?? '').toLowerCase();
  if (rawType === 'search') return t('Search');
  return t('Text');
}

function readFieldValue(el: HTMLElement): string {
  const inner = getShadowInnerField(el);
  if (inner) return inner.value ?? '';
  if ('value' in el && typeof (el as HTMLInputElement).value === 'string') {
    return (el as HTMLInputElement).value;
  }
  return el.getAttribute('value') ?? '';
}

function readInitialCaret(el: HTMLElement, len: number): number {
  const inner = getShadowInnerField(el);
  const ctrl = (inner ?? el) as HTMLInputElement | HTMLTextAreaElement;
  try {
    if (typeof ctrl.selectionStart === 'number' && typeof ctrl.selectionEnd === 'number') {
      // Newly D-pad-focused inputs default to 0,0 in DOM; start at the end so
      // typing appends and X (Backspace) deletes immediately, while preserving an
      // explicit mid-string caret position (> 0).
      if (ctrl.selectionStart === 0 && ctrl.selectionEnd === 0) return len;
      return Math.max(0, Math.min(len, ctrl.selectionEnd));
    }
  } catch {
    // HTML <input type="number"> and <input type="email"> throw on selectionEnd.
  }
  return len;
}

function trySyncSelection(el: HTMLElement, caret: number): void {
  const inner = getShadowInnerField(el);
  const ctrl = (inner ?? el) as HTMLInputElement | HTMLTextAreaElement;
  try {
    if (typeof ctrl.setSelectionRange === 'function') {
      ctrl.setSelectionRange(caret, caret);
    }
  } catch {
    // Ignore input types that do not support selection ranges.
  }
}

function normalizePendingNumber(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed === '') return '';
  let candidate = trimmed;
  if (candidate.startsWith('.')) candidate = `0${candidate}`;
  else if (candidate.startsWith('-.')) candidate = `-0.${candidate.slice(2)}`;
  if (VALID_HTML_NUMBER_RE.test(candidate)) return candidate;
  return null;
}

function finalizeNumberOnClose(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return '';
  let candidate = trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed;
  if (candidate.startsWith('.')) candidate = `0${candidate}`;
  else if (candidate.startsWith('-.')) candidate = `-0.${candidate.slice(2)}`;
  return VALID_HTML_NUMBER_RE.test(candidate) ? candidate : '';
}

function charKey(ch: string, shifted = false): OskKeySpec {
  const out = shifted && /^[a-z]$/.test(ch) ? ch.toUpperCase() : ch;
  return { id: out, label: out, action: 'char', char: out, span: 1 };
}

function buildRows(layer: OskLayer, shifted: boolean, multiline: boolean): OskKeySpec[][] {
  if (layer === 'numpad') {
    return [
      [
        charKey('7'),
        charKey('8'),
        charKey('9'),
        { id: 'backspace', label: '⌫', action: 'backspace', span: 1, muted: true },
      ],
      [
        charKey('4'),
        charKey('5'),
        charKey('6'),
        charKey('-'),
      ],
      [
        charKey('1'),
        charKey('2'),
        charKey('3'),
        charKey('.'),
      ],
      [
        charKey('0'),
        { id: 'left', label: '←', action: 'left', span: 1, muted: true },
        { id: 'right', label: '→', action: 'right', span: 1, muted: true },
        { id: 'done', label: '✓', action: 'done', span: 1, accent: true },
      ],
      [
        { id: 'layer-alpha', label: 'ABC', action: 'layer-alpha', span: 2, muted: true },
        { id: 'clear', label: t('Clear'), action: 'clear', span: 2, muted: true },
      ],
    ];
  }

  if (layer === 'symbols') {
    const row0 = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'].map(c => charKey(c));
    const row1 = ['-', '_', '=', '+', '/', '\\', '|', ':', ';', '?'].map(c => charKey(c));
    const row2 = ["'", '"', '`', '~', '<', '>', '[', ']', '{', '}'].map(c => charKey(c));
    const row3: OskKeySpec[] = [
      ...['.', ',', '€', '£', '¥', '°', '•', '&'].map(c => charKey(c)),
      multiline
        ? { id: 'newline', label: '↵', action: 'newline', span: 1, muted: true }
        : charKey('?'),
      { id: 'backspace', label: '⌫', action: 'backspace', span: 1, muted: true },
    ];
    const row4: OskKeySpec[] = [
      { id: 'layer-alpha', label: 'ABC', action: 'layer-alpha', span: 2, muted: true },
      { id: 'layer-numpad', label: '123', action: 'layer-numpad', span: 1, muted: true },
      { id: 'space', label: t('Space'), action: 'space', span: 3 },
      { id: 'left', label: '←', action: 'left', span: 1, muted: true },
      { id: 'right', label: '→', action: 'right', span: 1, muted: true },
      { id: 'done', label: t('Done'), action: 'done', span: 2, accent: true },
    ];
    return [row0, row1, row2, row3, row4];
  }

  const row0 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(c => charKey(c));
  const row1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'].map(c => charKey(c, shifted));
  const row2 = [
    ...['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'].map(c => charKey(c, shifted)),
    charKey(','),
  ];
  const row3: OskKeySpec[] = [
    ...['z', 'x', 'c', 'v', 'b', 'n', 'm'].map(c => charKey(c, shifted)),
    charKey('.'),
    multiline
      ? { id: 'newline', label: '↵', action: 'newline', span: 1, muted: true }
      : charKey('-'),
    { id: 'backspace', label: '⌫', action: 'backspace', span: 1, muted: true },
  ];
  const row4: OskKeySpec[] = [
    { id: 'shift', label: '⇧', action: 'shift', span: 2, muted: true, active: shifted },
    { id: 'layer-symbols', label: '#+=', action: 'layer-symbols', span: 1, muted: true },
    { id: 'space', label: t('Space'), action: 'space', span: 3 },
    { id: 'left', label: '←', action: 'left', span: 1, muted: true },
    { id: 'right', label: '→', action: 'right', span: 1, muted: true },
    { id: 'done', label: t('Done'), action: 'done', span: 2, accent: true },
  ];
  return [row0, row1, row2, row3, row4];
}

function keyStartCol(row: ReadonlyArray<OskKeySpec>, keyIdx: number): number {
  let col = 0;
  for (let i = 0; i < keyIdx && i < row.length; i++) {
    col += row[i]?.span ?? 1;
  }
  return col;
}

function findKeyAtVirtualCol(row: ReadonlyArray<OskKeySpec>, virtualCol: number): number {
  let col = 0;
  for (let i = 0; i < row.length; i++) {
    const span = row[i]?.span ?? 1;
    if (virtualCol < col + span) return i;
    col += span;
  }
  return Math.max(0, row.length - 1);
}

export interface GamepadOskOptions {
  doc?: Document;
  onEdit?: (target: HTMLElement) => void;
  onClose?: (target: HTMLElement | null) => void;
}

export interface GamepadOskController {
  readonly element: HTMLDivElement;
  isOpen(): boolean;
  getTarget(): HTMLElement | null;
  getLayer(): OskLayer;
  getShifted(): boolean;
  getBuffer(): string;
  getCaret(): number;
  getHighlightedKey(): string | null;
  open(target: HTMLElement): boolean;
  rebindIfReplaced(candidate: Element | null): boolean;
  close(opts?: { restoreFocus?: boolean; commitChange?: boolean }): void;
  move(dir: OskNavDir): void;
  pressHighlighted(): void;
  backspace(): boolean;
  insertSpaceOrDecimal(): boolean;
  moveCaret(delta: -1 | 1): boolean;
  toggleShift(): void;
  setHost(host: HTMLElement): void;
  reposition(): void;
  destroy(): void;
}

export function createGamepadOsk(opts: GamepadOskOptions = {}): GamepadOskController {
  const doc = opts.doc ?? document;
  const win = doc.defaultView ?? window;

  const root = doc.createElement('div');
  root.className = 'lolly-gamepad-osk';
  root.dataset.gamepadOsk = '1';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', t('On-screen keyboard'));
  root.hidden = true;

  const head = doc.createElement('div');
  head.className = 'lolly-gamepad-osk__head';

  const labelEl = doc.createElement('span');
  labelEl.className = 'lolly-gamepad-osk__label';

  const previewEl = doc.createElement('div');
  previewEl.className = 'lolly-gamepad-osk__preview';

  const legendEl = doc.createElement('div');
  legendEl.className = 'lolly-gamepad-osk__legend';
  legendEl.setAttribute('aria-hidden', 'true');

  head.append(labelEl, previewEl);

  const gridEl = doc.createElement('div');
  gridEl.className = 'lolly-gamepad-osk__grid';

  root.append(head, gridEl, legendEl);
  doc.body.appendChild(root);

  let target: HTMLElement | null = null;
  let openState = false;
  let layer: OskLayer = 'alpha';
  let shifted = false;
  let multiline = false;
  let password = false;
  let strictNumber = false;
  let maxLength: number | null = null;
  let initialValue = '';
  let buffer = '';
  let caret = 0;
  let rows: OskKeySpec[][] = [];
  let rowIdx = 0;
  let keyIdx = 0;
  let virtualCol = 0;

  const dispatchInputEvent = (el: HTMLElement, data: string | null, inputType: string): void => {
    const inner = getShadowInnerField(el);
    const eventTarget = inner ?? el;
    const EventCtor = win.InputEvent ?? win.Event;
    const evt = typeof win.InputEvent === 'function'
      ? new win.InputEvent('input', { bubbles: true, composed: true, data, inputType })
      : new EventCtor('input', { bubbles: true, composed: true });
    eventTarget.dispatchEvent(evt);
  };

  const dispatchChangeEvent = (el: HTMLElement): void => {
    const inner = getShadowInnerField(el);
    const eventTarget = inner ?? el;
    eventTarget.dispatchEvent(new win.Event('change', { bubbles: true, composed: true }));
    if (el.classList.contains('num-field-in')) {
      el.dispatchEvent(
        new win.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }),
      );
    }
  };

  const writeValueToTarget = (el: HTMLElement, nextValue: string, data: string | null, inputType: string): void => {
    const inner = getShadowInnerField(el);
    if (strictNumber) {
      const normalized = normalizePendingNumber(nextValue);
      if (normalized === null) {
        // Keep partial numeric token ("-", "12.", "-.") in the OSK buffer until next digit.
        renderPreview();
        return;
      }
      if (inner) inner.value = normalized;
      if (el.tagName === 'JELLY-INPUT') {
        (el as JellyTextElement).value = normalized;
        el.setAttribute('value', normalized);
      } else {
        (el as HTMLInputElement).value = normalized;
      }
      dispatchInputEvent(el, data, inputType);
      opts.onEdit?.(el);
      return;
    }

    if (inner) {
      inner.value = nextValue;
    }
    if (el.tagName === 'JELLY-INPUT' || el.tagName === 'JELLY-TEXTAREA') {
      (el as JellyTextElement).value = nextValue;
      el.setAttribute('value', nextValue);
    } else if ('value' in el) {
      (el as HTMLInputElement | HTMLTextAreaElement).value = nextValue;
    }
    trySyncSelection(el, caret);
    dispatchInputEvent(el, data, inputType);
    opts.onEdit?.(el);
  };

  const renderLegend = (): void => {
    const yLabel = layer === 'numpad' ? '.' : t('Space');
    const items: ReadonlyArray<readonly [string, string]> = [
      ['A', t('Type')],
      ['X', t('Del')],
      ['Y', yLabel],
      ['LB/RB', t('Cursor')],
      ['Start', t('Done')],
      ['B', t('Close')],
    ];
    legendEl.replaceChildren(
      ...items.map(([cap, text]) => {
        const pair = doc.createElement('span');
        pair.className = 'lolly-gamepad-osk__pill';
        const capEl = doc.createElement('span');
        capEl.className = 'lolly-gamepad-osk__cap';
        capEl.textContent = cap;
        const txtEl = doc.createElement('span');
        txtEl.textContent = text;
        pair.append(capEl, txtEl);
        return pair;
      }),
    );
  };

  const renderPreview = (): void => {
    previewEl.replaceChildren();

    if (multiline) {
      const beforeAll = buffer.slice(0, caret);
      const beforeLines = beforeAll.split('\n');
      const lineNo = beforeLines.length;
      const lineStart = beforeAll.lastIndexOf('\n') + 1;
      const nextNl = buffer.indexOf('\n', caret);
      const lineEnd = nextNl < 0 ? buffer.length : nextNl;

      const prefix = doc.createElement('span');
      prefix.className = 'lolly-gamepad-osk__ln';
      prefix.textContent = `Ln ${lineNo}: `;
      previewEl.appendChild(prefix);

      const beforeSpan = doc.createElement('span');
      beforeSpan.textContent = buffer.slice(lineStart, caret);
      const caretSpan = doc.createElement('span');
      caretSpan.className = 'lolly-gamepad-osk__caret';
      caretSpan.setAttribute('aria-hidden', 'true');
      const afterSpan = doc.createElement('span');
      afterSpan.textContent = buffer.slice(caret, lineEnd);
      previewEl.append(beforeSpan, caretSpan, afterSpan);
      return;
    }

    const shown = password ? '•'.repeat(buffer.length) : buffer;
    const windowRadius = 26;
    const start = Math.max(0, caret - windowRadius);
    const end = Math.min(shown.length, caret + windowRadius);

    const beforeSpan = doc.createElement('span');
    beforeSpan.textContent = (start > 0 ? '…' : '') + shown.slice(start, caret);
    const caretSpan = doc.createElement('span');
    caretSpan.className = 'lolly-gamepad-osk__caret';
    caretSpan.setAttribute('aria-hidden', 'true');
    const afterSpan = doc.createElement('span');
    afterSpan.textContent = shown.slice(caret, end) + (end < shown.length ? '…' : '');

    previewEl.append(beforeSpan, caretSpan, afterSpan);
  };

  const syncHighlightDom = (): void => {
    const buttons = gridEl.querySelectorAll<HTMLButtonElement>('.lolly-gamepad-osk__key');
    for (const btn of buttons) {
      const r = Number(btn.dataset.row);
      const k = Number(btn.dataset.col);
      const active = r === rowIdx && k === keyIdx;
      btn.classList.toggle('is-highlighted', active);
    }
  };

  const renderGrid = (): void => {
    rows = buildRows(layer, shifted, multiline);
    const cols = layer === 'numpad' ? 4 : 10;
    gridEl.dataset.layer = layer;
    gridEl.style.setProperty('--osk-cols', String(cols));

    if (rowIdx >= rows.length) rowIdx = rows.length - 1;
    const curRow = rows[rowIdx] ?? [];
    if (keyIdx >= curRow.length) keyIdx = Math.max(0, curRow.length - 1);

    const frag = doc.createDocumentFragment();
    rows.forEach((row, rIdx) => {
      row.forEach((spec, kIdx) => {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.tabIndex = -1;
        btn.className = 'lolly-gamepad-osk__key';
        if (spec.accent) btn.classList.add('is-accent');
        if (spec.muted) btn.classList.add('is-muted');
        if (spec.active) btn.classList.add('is-active');
        if (rIdx === rowIdx && kIdx === keyIdx) btn.classList.add('is-highlighted');
        btn.dataset.oskKey = spec.id;
        btn.dataset.oskAction = spec.action;
        btn.dataset.row = String(rIdx);
        btn.dataset.col = String(kIdx);
        if (spec.span && spec.span > 1) {
          btn.style.gridColumn = `span ${spec.span}`;
        }
        btn.textContent = spec.label;
        btn.addEventListener('pointerdown', e => {
          e.preventDefault();
          e.stopPropagation();
          rowIdx = rIdx;
          keyIdx = kIdx;
          virtualCol = keyStartCol(row, kIdx);
          syncHighlightDom();
          executeKey(spec);
        });
        frag.appendChild(btn);
      });
    });

    gridEl.replaceChildren(frag);
    renderLegend();
  };

  const insertString = (str: string, inputType: 'insertText' | 'insertLineBreak' = 'insertText'): boolean => {
    if (!target || !openState) return false;
    let toInsert = str;
    if (maxLength !== null) {
      const remaining = maxLength - buffer.length;
      if (remaining <= 0) return false;
      if (toInsert.length > remaining) toInsert = toInsert.slice(0, remaining);
    }
    if (strictNumber) {
      if (toInsert === '-' && (caret !== 0 || buffer.includes('-'))) return false;
      if (toInsert === '.' && buffer.includes('.')) return false;
      if (!/^[0-9.-]$/.test(toInsert)) return false;
    }
    buffer = buffer.slice(0, caret) + toInsert + buffer.slice(caret);
    caret += toInsert.length;
    writeValueToTarget(target, buffer, inputType === 'insertLineBreak' ? null : toInsert, inputType);
    renderPreview();
    return true;
  };

  const backspace = (): boolean => {
    if (!target || !openState || caret <= 0) return false;
    buffer = buffer.slice(0, caret - 1) + buffer.slice(caret);
    caret -= 1;
    writeValueToTarget(target, buffer, null, 'deleteContentBackward');
    renderPreview();
    playSfx('delete');
    return true;
  };

  const clearAll = (): boolean => {
    if (!target || !openState || buffer.length === 0) return false;
    buffer = '';
    caret = 0;
    writeValueToTarget(target, '', null, 'deleteContentBackward');
    renderPreview();
    playSfx('delete');
    return true;
  };

  const moveCaret = (delta: -1 | 1): boolean => {
    if (!target || !openState) return false;
    const next = Math.max(0, Math.min(buffer.length, caret + delta));
    if (next === caret) return false;
    caret = next;
    if (!strictNumber) trySyncSelection(target, caret);
    renderPreview();
    playSfx('tick');
    return true;
  };

  const insertSpaceOrDecimal = (): boolean => {
    if (!target || !openState) return false;
    const ch = layer === 'numpad' ? '.' : ' ';
    const ok = insertString(ch, 'insertText');
    if (ok) playSfx('key');
    return ok;
  };

  const toggleShift = (): void => {
    if (!openState) return;
    if (layer !== 'alpha') {
      layer = 'alpha';
      shifted = true;
    } else {
      shifted = !shifted;
    }
    renderGrid();
  };

  const switchLayer = (nextLayer: OskLayer): void => {
    layer = nextLayer;
    rowIdx = nextLayer === 'numpad' ? 0 : 1;
    keyIdx = 0;
    virtualCol = 0;
    renderGrid();
    reposition();
  };

  function executeKey(spec: OskKeySpec): void {
    if (!openState || !target) return;
    switch (spec.action) {
      case 'char':
        if (spec.char !== undefined && insertString(spec.char, 'insertText')) {
          playSfx('key');
        }
        break;
      case 'newline':
        if (insertString('\n', 'insertLineBreak')) {
          playSfx('key');
        }
        break;
      case 'space':
        if (insertString(' ', 'insertText')) {
          playSfx('key');
        }
        break;
      case 'backspace':
        backspace();
        break;
      case 'clear':
        clearAll();
        break;
      case 'left':
        moveCaret(-1);
        break;
      case 'right':
        moveCaret(1);
        break;
      case 'shift':
        toggleShift();
        playSfx('toggle');
        break;
      case 'layer-symbols':
        switchLayer('symbols');
        playSfx('toggle');
        break;
      case 'layer-alpha':
        switchLayer('alpha');
        playSfx('toggle');
        break;
      case 'layer-numpad':
        switchLayer('numpad');
        playSfx('toggle');
        break;
      case 'done':
        playSfx('select');
        close({ commitChange: true, restoreFocus: true });
        break;
    }
  }

  const reposition = (): void => {
    if (!openState || !target) return;
    root.classList.remove('is-top');
    root.style.removeProperty('--osk-bottom-offset');

    const vh = win.innerHeight || 800;
    const footer = doc.querySelector<HTMLElement>('.gallery-footer:not([hidden])');
    if (footer) {
      const fr = footer.getBoundingClientRect();
      if (fr.height > 0 && fr.top < vh && (footer.contains(target) || fr.top > vh - 140)) {
        const lift = Math.max(0, Math.round(vh - fr.top + 12));
        root.style.setProperty('--osk-bottom-offset', `${lift}px`);
      }
    }

    const tr = target.getBoundingClientRect();
    const or = root.getBoundingClientRect();
    const oskH = or.height > 0 ? or.height : 250;
    const oskTop = or.height > 0 ? or.top : vh - oskH - 16;

    if (tr.height > 0 && tr.bottom > oskTop - 8) {
      // If the target sits in the lower half of the viewport, flip the OSK to the top edge
      // so the edited input and its gliding focus reticle remain completely unobstructed.
      if (tr.top > vh * 0.42) {
        root.classList.add('is-top');
      }
    }
  };

  const open = (nextTarget: HTMLElement): boolean => {
    if (!isGamepadOskTarget(nextTarget)) return false;
    target = nextTarget;
    openState = true;
    multiline = isMultilineOskField(nextTarget);
    password = isPasswordOskField(nextTarget);
    strictNumber = isStrictHtmlNumberInput(nextTarget);
    maxLength = readMaxLength(nextTarget);
    initialValue = readFieldValue(nextTarget);
    buffer = initialValue;
    caret = readInitialCaret(nextTarget, buffer.length);
    shifted = false;
    layer = isNumericOskField(nextTarget) ? 'numpad' : 'alpha';
    rowIdx = layer === 'numpad' ? 0 : 1;
    keyIdx = 0;
    virtualCol = 0;

    labelEl.textContent = resolveOskFieldLabel(nextTarget);
    nextTarget.focus({ preventScroll: true });
    if (!strictNumber) trySyncSelection(nextTarget, caret);

    renderPreview();
    renderGrid();

    root.hidden = false;
    root.classList.add('is-visible');
    reposition();
    return true;
  };

  const rebindIfReplaced = (candidate: Element | null): boolean => {
    if (!openState || !target) return false;
    if (target.isConnected) return true;
    if (isHtmlEl(candidate) && candidate.isConnected && isGamepadOskTarget(candidate)) {
      const prevId = target.dataset.inputId ?? target.dataset.fieldId;
      const nextId = candidate.dataset.inputId ?? candidate.dataset.fieldId;
      if (prevId && prevId === nextId) {
        target = candidate;
        if (!strictNumber) trySyncSelection(target, caret);
        return true;
      }
    }
    return false;
  };

  const close = (closeOpts: { restoreFocus?: boolean; commitChange?: boolean } = {}): void => {
    if (!openState) return;
    const prevTarget = target;
    const shouldCommit = closeOpts.commitChange !== false;
    const shouldFocus = closeOpts.restoreFocus !== false;

    openState = false;
    target = null;
    root.classList.remove('is-visible', 'is-top');
    root.style.removeProperty('--osk-bottom-offset');
    root.hidden = true;

    if (prevTarget?.isConnected) {
      if (shouldCommit) {
        if (strictNumber) {
          const finalNum = finalizeNumberOnClose(buffer);
          const curVal = readFieldValue(prevTarget);
          if (finalNum !== curVal) {
            (prevTarget as HTMLInputElement).value = finalNum;
            dispatchInputEvent(prevTarget, finalNum || null, 'insertText');
          }
        }
        dispatchChangeEvent(prevTarget);
      }
      if (shouldFocus) {
        prevTarget.focus({ preventScroll: true });
      }
    }

    opts.onClose?.(prevTarget);
  };

  const move = (dir: OskNavDir): void => {
    if (!openState || rows.length === 0) return;
    if (dir === 'left' || dir === 'right') {
      const row = rows[rowIdx] ?? [];
      if (row.length === 0) return;
      keyIdx = (keyIdx + (dir === 'right' ? 1 : -1) + row.length) % row.length;
      virtualCol = keyStartCol(row, keyIdx);
    } else {
      rowIdx = (rowIdx + (dir === 'down' ? 1 : -1) + rows.length) % rows.length;
      const row = rows[rowIdx] ?? [];
      keyIdx = findKeyAtVirtualCol(row, virtualCol);
    }
    syncHighlightDom();
    playSfx('tick');
  };

  const pressHighlighted = (): void => {
    if (!openState) return;
    const spec = rows[rowIdx]?.[keyIdx];
    if (spec) executeKey(spec);
  };

  const setHost = (host: HTMLElement): void => {
    if (root.parentElement !== host) {
      host.appendChild(root);
    }
  };

  const destroy = (): void => {
    close({ commitChange: false, restoreFocus: false });
    root.remove();
  };

  return {
    element: root,
    isOpen: () => openState,
    getTarget: () => target,
    getLayer: () => layer,
    getShifted: () => shifted,
    getBuffer: () => buffer,
    getCaret: () => caret,
    getHighlightedKey: () => (openState ? (rows[rowIdx]?.[keyIdx]?.id ?? null) : null),
    open,
    rebindIfReplaced,
    close,
    move,
    pressHighlighted,
    backspace,
    insertSpaceOrDecimal,
    moveCaret,
    toggleShift,
    setHost,
    reposition,
    destroy,
  };
}
