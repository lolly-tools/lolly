// SPDX-License-Identifier: MPL-2.0
/**
 * Pure gamepad button-role mapping, raw HID Hat Switch / analog stick decoding,
 * and browse-card quick-select (R3) + context/View-Options (Y) helpers.
 */

export type NavDir = 'up' | 'down' | 'left' | 'right';

/** Corner selection dots and overflow buttons skipped by D-pad (reached via R3 or Y menu). */
export const CARD_CHROME_SKIP_SELECTOR =
  '.tile-check, .cat-check, [data-select], [data-swatch-select], .tile-menu-btn, .ftile-menu, .tmpl-chooser-tile-menu, [data-tile-menu], .app-history-menu';

export const CARD_MENU_BUTTON_SELECTOR =
  '.tile-menu-btn, .ftile-menu, .tmpl-chooser-tile-menu, [data-tile-menu], .app-history-menu';

function isHtmlEl(el: unknown): el is HTMLElement {
  return Boolean(el && typeof el === 'object' && (el as Node).nodeType === 1);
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
