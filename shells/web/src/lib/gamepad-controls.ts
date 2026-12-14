// SPDX-License-Identifier: MPL-2.0
/**
 * Pure gamepad button-role mapping, raw HID Hat Switch / analog stick decoding,
 * plain-arrow keyboard spatial eligibility, and browse-card quick-select (R3) +
 * context/View-Options (Y) helpers.
 */

import { deepestFocus } from './typing-target.ts';

export type NavDir = 'up' | 'down' | 'left' | 'right';

export const ARROW_KEY_TO_DIR: Readonly<Record<string, NavDir>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Corner selection dots and overflow buttons skipped by D-pad (reached via R3 or Y menu). */
export const CARD_CHROME_SKIP_SELECTOR =
  '.tile-check, .cat-check, [data-select], [data-swatch-select], .tile-menu-btn, .ftile-menu, .tmpl-chooser-tile-menu, [data-tile-menu], .app-history-menu';

export const CARD_MENU_BUTTON_SELECTOR =
  '.tile-menu-btn, .ftile-menu, .tmpl-chooser-tile-menu, [data-tile-menu], .app-history-menu';

function isHtmlEl(el: unknown): el is HTMLElement {
  return Boolean(el && typeof el === 'object' && (el as Node).nodeType === 1);
}

export function isValueLockableControl(el: Element | null): boolean {
  if (!isHtmlEl(el)) return false;
  if (el.tagName === 'SELECT') return !(el as HTMLSelectElement).disabled;
  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'range') {
    return !(el as HTMLInputElement).disabled;
  }
  return el.getAttribute('role') === 'slider' && el.getAttribute('aria-disabled') !== 'true';
}

export function stepLockedControl(el: HTMLElement, dir: NavDir, fast = false): boolean {
  const doc = el.ownerDocument;
  const view = doc.defaultView ?? window;

  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'range') {
    const input = el as HTMLInputElement;
    const before = input.value;
    const count = fast ? 10 : 1;
    for (let i = 0; i < count; i++) {
      if (dir === 'right' || dir === 'up') input.stepUp();
      else input.stepDown();
    }
    if (input.value === before) return false;
    input.dispatchEvent(new view.Event('input', { bubbles: true }));
    input.dispatchEvent(new view.Event('change', { bubbles: true }));
    return true;
  }

  if (el.getAttribute('role') === 'slider') {
    const before = el.getAttribute('aria-valuenow');
    const key = fast
      ? (dir === 'right' || dir === 'up' ? 'PageUp' : 'PageDown')
      : (dir === 'right' || dir === 'up' ? 'ArrowRight' : 'ArrowLeft');
    el.dispatchEvent(new view.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    return el.getAttribute('aria-valuenow') !== before;
  }

  if (el.tagName === 'SELECT') {
    const sel = el as HTMLSelectElement;
    const delta = dir === 'right' || dir === 'down' ? 1 : -1;
    let idx = sel.selectedIndex + delta;
    while (idx >= 0 && idx < sel.options.length && sel.options[idx]?.disabled) {
      idx += delta;
    }
    if (idx < 0 || idx >= sel.options.length || idx === sel.selectedIndex) return false;
    sel.selectedIndex = idx;
    sel.dispatchEvent(new view.Event('input', { bubbles: true }));
    sel.dispatchEvent(new view.Event('change', { bubbles: true }));
    return true;
  }

  return false;
}

/**
 * Gamepad R3 quick-select action: toggle multi-selection on the currently focused browse
 * card without requiring D-pad traversal onto the corner `.tile-check` / `.cat-check` circle.
 */
export function triggerQuickSelect(doc: Document, win: Window): boolean {
  const active = isHtmlEl(doc.activeElement) ? doc.activeElement : null;
  const card = active?.closest<HTMLElement>('.gtile, .folder-tile, .cat-tile, .app-history-row') ?? null;
  if (!card) return false;
  const toggle = card.querySelector<HTMLButtonElement>(
    '.tile-check, .cat-check, [data-select], [data-swatch-select]',
  );
  if (!toggle || toggle.hidden || toggle.disabled || win.getComputedStyle(toggle).display === 'none') {
    return false;
  }
  toggle.click();
  return true;
}

/**
 * Decode an 8-way HID Hat Switch axis value ([-1..+1] in 2/7 increments, > 1.05
 * when neutral/released) into a cardinal direction. Required for Bluetooth HID
 * controllers such as Nintendo Switch Pro Controller / 8BitDo (057e:2009) when
 * Chrome exposes raw HID report 0x3F (`mapping === ""`) instead of buttons[12..15].
 */
export function decodeHatSwitchAxis(value: number): NavDir | null {
  if (!Number.isFinite(value) || Math.abs(value) > 1.05) return null;
  const step = Math.round(((value + 1) * 7) / 2);
  switch (step) {
    case 0:
    case 7:
      return 'up';
    case 1:
    case 2:
      return 'right';
    case 3:
    case 4:
      return 'down';
    case 5:
    case 6:
      return 'left';
    default:
      return null;
  }
}

/** True for Nintendo Switch Pro Controller / Joy-Con / 8BitDo Switch-mode gamepads. */
export function isNintendoGamepadLayout(pad: Pick<Gamepad, 'id'>): boolean {
  return /\b(057e|2009|2006|2007|Pro Controller|Joy-Con|Nintendo)\b/i.test(pad.id ?? '');
}

export interface GamepadRoleButtons {
  confirm: number;
  back: number;
  search: number;
  options: number;
}

/**
 * Map physical engraved A / B / X / Y roles so pressing engraved A on a Switch
 * Pro Controller (button 1) confirms and engraved B (button 0) goes back, while
 * Xbox / DualSense / standard controllers keep 0=Confirm, 1=Back, 2=Search, 3=Options.
 */
export function resolveGamepadRoleButtons(pad: Pick<Gamepad, 'id'>): GamepadRoleButtons {
  if (isNintendoGamepadLayout(pad)) {
    return { confirm: 1, back: 0, search: 3, options: 2 };
  }
  return { confirm: 0, back: 1, search: 2, options: 3 };
}

export interface ResolvedGamepadAxes {
  dpad: NavDir | null;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
}

function clampAnalogStickAxis(v: number | undefined): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1.05) return 0;
  return v;
}

/**
 * Resolve D-pad (buttons[12..15] or raw HID Hat Switch on axes[9] / axes[0] / axes[4])
 * and Left/Right analog stick axes without ever mistaking a resting Hat Switch
 * (+1.28571) for an analog stick deflection.
 */
export function resolveGamepadSticksAndDpad(
  pad: Pick<Gamepad, 'axes' | 'buttons' | 'mapping' | 'index'>,
  hatAxisByPad?: Map<number, number>,
): ResolvedGamepadAxes {
  const b = pad.buttons ?? [];
  const axes = pad.axes ?? [];
  const isStandard = pad.mapping === 'standard';

  if (isStandard) {
    let dpad: NavDir | null = null;
    if (b[12]?.pressed) dpad = 'up';
    else if (b[13]?.pressed) dpad = 'down';
    else if (b[14]?.pressed) dpad = 'left';
    else if (b[15]?.pressed) dpad = 'right';
    return {
      dpad,
      lx: clampAnalogStickAxis(axes[0]),
      ly: clampAnalogStickAxis(axes[1]),
      rx: clampAnalogStickAxis(axes[2]),
      ry: clampAnalogStickAxis(axes[3]),
    };
  }

  let hatIdx = hatAxisByPad?.get(pad.index);
  for (const candidate of [9, 0, 4]) {
    const v = axes[candidate];
    if (typeof v === 'number' && Math.abs(v) > 1.05) {
      hatIdx = candidate;
      hatAxisByPad?.set(pad.index, candidate);
      break;
    }
  }
  if (hatIdx === undefined && axes.length >= 10) {
    hatIdx = 9;
    hatAxisByPad?.set(pad.index, 9);
  }

  const hatDir = hatIdx !== undefined && hatIdx < axes.length
    ? decodeHatSwitchAxis(axes[hatIdx] ?? Number.NaN)
    : null;

  if (hatIdx === 0) {
    return {
      dpad: hatDir,
      lx: clampAnalogStickAxis(axes[1]),
      ly: clampAnalogStickAxis(axes[2]),
      rx: clampAnalogStickAxis(axes[3]),
      ry: clampAnalogStickAxis(axes[4]),
    };
  }

  const ryIdx = axes.length >= 6 && hatIdx === 9 ? 5 : 3;
  return {
    dpad: hatDir,
    lx: clampAnalogStickAxis(axes[0]),
    ly: clampAnalogStickAxis(axes[1]),
    rx: clampAnalogStickAxis(axes[2]),
    ry: clampAnalogStickAxis(axes[ryIdx]),
  };
}

const COMPOSITE_CARD_FRAME_SELECTOR =
  '.gtile, .folder-tile, .cat-tile, .ftile, .published-card, .tmpl-chooser-tile, .app-history-row';

const IGNORED_TEXT_ANCESTOR_SELECTOR =
  '.visually-hidden, .sr-only, [aria-hidden="true"], [hidden], svg, style, script, template, .history-fab-count, .ct, .badge, .notif-dot';

function collectVisibleControlText(root: HTMLElement, win: Window): string {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      const val = node.nodeValue?.trim();
      if (val) parts.push(val);
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    if (el.hidden || el.matches(IGNORED_TEXT_ANCESTOR_SELECTOR)) return;
    const st = win.getComputedStyle(el);
    if (
      st.display === 'none' ||
      st.visibility === 'hidden' ||
      parseFloat(st.opacity) === 0 ||
      parseFloat(st.fontSize) === 0
    ) {
      return;
    }
    for (const child of el.childNodes) walk(child);
  };
  for (const child of root.childNodes) walk(child);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Resolve a custom floating tooltip string when a game controller focuses an icon-only
 * button or compact glyph control that has no self-explanatory visible word label.
 * Returns `null` when the control already displays a visible text label, is a full
 * browse card or text/value input, or already has an active `lib/tooltips.ts` popover.
 */
export function resolveGamepadIconButtonTip(
  control: HTMLElement,
  frame: HTMLElement = control,
  win: Window = control.ownerDocument.defaultView ?? window,
): string | null {
  if (
    control.dataset.tooltipManaged !== undefined ||
    control.closest('[data-tooltip-managed], [data-tooltip="off"]')
  ) {
    return null;
  }
  if (frame.matches(COMPOSITE_CARD_FRAME_SELECTOR)) return null;

  const tag = control.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT' || control.isContentEditable) return null;
  if (tag === 'INPUT') {
    const type = (control as HTMLInputElement).type;
    if (type !== 'button' && type !== 'reset' && type !== 'submit' && type !== 'color') {
      return null;
    }
  }
  if (control.getAttribute('role') === 'slider') return null;

  const parentLabel = tag === 'INPUT' ? control.closest<HTMLElement>('label') : null;
  const rawTip =
    control.dataset.gpTip?.trim() ||
    control.dataset.tip?.trim() ||
    control.getAttribute('title')?.trim() ||
    control.getAttribute('aria-label')?.trim() ||
    (frame !== control
      ? frame.dataset.gpTip?.trim() ||
        frame.getAttribute('title')?.trim() ||
        frame.getAttribute('aria-label')?.trim()
      : '') ||
    parentLabel?.getAttribute('title')?.trim() ||
    parentLabel?.getAttribute('aria-label')?.trim() ||
    '';

  if (!rawTip) return null;

  const visibleText = collectVisibleControlText(frame, win);
  // Strip pure counts, digits, and punctuation/symbol glyphs (e.g. "+", "×", "3").
  const lettersOnly = visibleText.replace(/[^\p{L}]/gu, '');
  if (lettersOnly.length === 0) {
    return rawTip;
  }
  // Single/two-letter formatting glyphs (e.g. "B" -> "Bold", "Aa" -> "Text style")
  // still benefit from a tooltip when the accessible label explains more.
  if (lettersOnly.length <= 2 && rawTip.toLowerCase() !== visibleText.toLowerCase() && rawTip.length > visibleText.length + 1) {
    return rawTip;
  }
  return null;
}

/** Position the floating game-controller tooltip bubble above or below `rect` within the viewport. */
export function positionGamepadTooltipBubble(
  gpTip: HTMLElement,
  label: string | null,
  rect: DOMRect,
  offsetX: number,
  offsetY: number,
  win: Window,
): void {
  if (!label) {
    gpTip.hidden = true;
    gpTip.textContent = '';
    return;
  }
  if (gpTip.textContent !== label) gpTip.textContent = label;
  gpTip.hidden = false;
  gpTip.style.left = '0px';
  gpTip.style.top = '0px';
  const tipRect = gpTip.getBoundingClientRect();
  const clampedViewportX = Math.max(
    8,
    Math.min(rect.left + (rect.width - tipRect.width) / 2, win.innerWidth - tipRect.width - 8),
  );
  const aboveY = rect.top - tipRect.height - 12;
  const belowY = rect.bottom + 12;
  const chosenViewportY =
    aboveY >= 8 ? aboveY : Math.min(belowY, Math.max(8, win.innerHeight - tipRect.height - 8));
  gpTip.dataset.placement = aboveY >= 8 ? 'above' : 'below';
  gpTip.style.left = `${Math.round(clampedViewportX - offsetX)}px`;
  gpTip.style.top = `${Math.round(chosenViewportY - offsetY)}px`;
}

const NON_ARROW_INPUT_TYPES = new Set([
  'checkbox',
  'button',
  'submit',
  'reset',
  'color',
  'file',
  'image',
]);

const JELLY_ARROW_OWNED_TAGS = new Set([
  'JELLY-INPUT',
  'JELLY-TEXTAREA',
  'JELLY-SELECT',
  'JELLY-SLIDER',
  'JELLY-RANGE',
  'JELLY-OTP',
  'JELLY-RADIO',
  'JELLY-RADIO-GROUP',
  'JELLY-SEGMENT',
  'JELLY-SEGMENTED',
  'JELLY-TABS',
  'JELLY-MENU',
  'JELLY-RESIZABLE',
]);

const ARROW_OWNED_COMPOSITE_SELECTOR = [
  'textarea',
  'select',
  'option',
  'audio',
  'video',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[contenteditable="plaintext-only"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="tree"]',
  '[role="treegrid"]',
  '[role="grid"]',
  '[role="radiogroup"]',
  '[role="tablist"]',
  '[role="combobox"]',
  '#fc-stage',
  '.fc-canvas',
  '.fc-chrome',
  '[data-stage-interactive]',
  '.studio3d-canvas',
  '.rondo-editor',
  '.cm-editor',
  '.ProseMirror',
  'canvas[tabindex]',
  '#tool-canvas-outer',
  '#tool-canvas',
  '#tool-content',
  '.tool-canvas',
  '.pro-export-canvas',
  '.me-canvas',
  '.me-scale',
].join(', ');

const INTERACTIVE_CONTROL_OR_CARD_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'jelly-button',
  'jelly-icon-button',
  'jelly-switch',
  'jelly-checkbox',
  '[role="button"]',
  '[role="link"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="option"]',
  '[role="radio"]',
  COMPOSITE_CARD_FRAME_SELECTOR,
].join(', ');

function isArrowOwnedFieldOrMedia(el: Element | null): boolean {
  if (!el) return false;
  if ((el as HTMLElement).isContentEditable) return true;
  const tag = el.tagName;
  if (JELLY_ARROW_OWNED_TAGS.has(tag)) return true;
  if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION' || tag === 'AUDIO' || tag === 'VIDEO') {
    return true;
  }
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !NON_ARROW_INPUT_TYPES.has(type);
  }
  return Boolean(el.closest(ARROW_OWNED_COMPOSITE_SELECTOR));
}

function hasCanvasKeysOptOut(el: Element | null): boolean {
  return el?.closest('[data-canvas-keys]')?.getAttribute('data-canvas-keys') === 'off';
}

function isScrollableNonInteractiveContainer(
  el: HTMLElement | null,
  doc: Document,
  win: Window,
): boolean {
  if (
    !el ||
    el === doc.body ||
    el === doc.documentElement ||
    el.tabIndex < 0 ||
    el.classList.contains('app-view') ||
    el.tagName === 'MAIN' ||
    el.tagName === 'DIALOG'
  ) {
    return false;
  }
  const role = el.getAttribute('role');
  if (role === 'dialog' || role === 'alertdialog') return false;
  if (el.matches(INTERACTIVE_CONTROL_OR_CARD_SELECTOR)) return false;
  if (el.tagName === 'PRE') return true;
  const st = win.getComputedStyle(el);
  const scrollableStyle = /(auto|scroll|overlay)/.test(st.overflowY) || /(auto|scroll|overlay)/.test(st.overflowX);
  if (!scrollableStyle) return false;
  if (el.clientHeight === 0 && el.clientWidth === 0) return true;
  return el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2;
}

/**
 * Decide whether an unmodified `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight`
 * event that bubbled to `window` should drive 2D spatial chrome focus (`NavDir`) or
 * yield (`null`) to a component handler, typing/value control, ARIA composite widget,
 * creative stage, or scrollable prose container.
 */
export function resolvePlainArrowSpatialDir(
  e: KeyboardEvent,
  doc: Document,
  win: Window,
  isOverlayScoped = false,
): NavDir | null {
  const dir = ARROW_KEY_TO_DIR[e.key];
  if (!dir) return null;
  if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
    return null;
  }

  const rawTarget = isHtmlEl(e.target) ? e.target : null;
  const rawActive = isHtmlEl(doc.activeElement) ? doc.activeElement : null;
  const deepActive = deepestFocus(doc.activeElement);

  if (
    isArrowOwnedFieldOrMedia(deepActive) ||
    isArrowOwnedFieldOrMedia(rawActive) ||
    isArrowOwnedFieldOrMedia(rawTarget)
  ) {
    return null;
  }

  if (!isOverlayScoped && !doc.querySelector('dialog[open]:not(.view-loading)')) {
    if (doc.querySelector('.launcher-carry-hud')) return null;

    if (
      doc.querySelector('.fc-chrome .fc-outline, .fc-chrome .is-selected') &&
      !hasCanvasKeysOptOut(rawTarget) &&
      !hasCanvasKeysOptOut(deepActive)
    ) {
      return null;
    }

    const stage = doc.getElementById('tool-stage');
    if (stage?.querySelector('.pagestrip .pagestrip-thumb')) {
      let stageHovered = false;
      try {
        stageHovered = stage.matches(':hover');
      } catch {
        stageHovered = false;
      }
      if (stageHovered || (rawActive && stage.contains(rawActive))) {
        return null;
      }
    }

    if (
      doc.querySelector('#view.docs-view, #view.dm-view') &&
      (!rawActive ||
        rawActive === doc.body ||
        rawActive === doc.documentElement ||
        rawActive.classList.contains('app-view'))
    ) {
      return null;
    }
  }

  if (isScrollableNonInteractiveContainer(rawActive, doc, win)) {
    return null;
  }

  return dir;
}
