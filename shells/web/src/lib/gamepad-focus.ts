// SPDX-License-Identifier: MPL-2.0
/**
 * Gliding focus reticle and W3C Standard Gamepad spatial navigation for app chrome.
 *
 * Designed so someone can drive Lolly comfortably with a game controller (Xbox,
 * DualSense, Switch Pro, Steam Deck, 8BitDo, Backbone) or keyboard while seeing
 * an unmistakable, responsive focus target:
 *
 *  - Floating gliding focus reticle (.lolly-focus-reticle): tracks keyboard and
 *    controller focus across chrome controls, delegating stretched card links
 *    (.gtile-name, .tile-primary, .cat-tile-open, .ftile-link, .published-card-use)
 *    to their enclosing card box so the entire tile lights up cleanly.
 *  - 2D spatial navigation (D-pad, Left Stick, and Alt+Arrow): interval-overlap
 *    column/row scoring so wide banners, toolbars, masonry cards and sidebars
 *    connect naturally without zig-zagging across secondary card badges.
 *  - Value-adjust lock: pressing A (South) on a slider ([role="slider"],
 *    input[type="range"]) or <select> locks D-pad / Left Stick to step values
 *    (with LB/RB 10x fast-stepping on sliders) until A or B releases the lock.
 *  - Console shortcuts:
 *      A (0)         Activate / Confirm (or toggle value lock on sliders & selects)
 *      B (1)         Release lock / Close menu or modal / Navigate back
 *      X (2)         Focus or open Search (or primary Export inside a tool)
 *      Y (3)         Open View options or active tile context menu
 *      LB / RB (4/5) Cycle active modal tabs, view tabstrip, or main browse views
 *      LT / RT (6/7) Smooth page scroll up / down
 *      Select (8)    Toggle controller legend HUD
 *      Start (9)     Open Profile & Settings menu
 *      Right Stick   Smooth 60fps scroll of the focused panel or page
 *
 * Zero-idle-CPU contract: no requestAnimationFrame loop runs while no gamepad is
 * connected or while the document is hidden. Sacred render stages (#tool-canvas,
 * #tool-content, .tool-canvas, .pro-export-canvas, .me-canvas, .me-scale) are
 * never modified.
 */

import { t } from '../i18n.ts';
import { prefersReducedMotion } from './a11y-prefs.ts';
import { playSfx } from './sfx.ts';
import { isTypingTarget } from './typing-target.ts';
import {
  getWebHidGamepads,
  hasConnectedWebHidGamepad,
  onWebHidGamepadChange,
  requestWebHidGamepad,
  syncAuthorizedWebHidGamepads,
} from './webhid-gamepad.ts';

export type NavDir = 'up' | 'down' | 'left' | 'right';

const SACRED_STAGE_SELECTOR =
  '#tool-canvas-outer, #tool-canvas, #tool-content, .tool-canvas, .pro-export-canvas, .me-canvas, .me-scale';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[role="tab"]:not([aria-disabled="true"])',
  '[role="menuitem"]:not([aria-disabled="true"])',
  '[role="option"]:not([aria-disabled="true"])',
  '[role="slider"]:not([aria-disabled="true"])',
  '[role="switch"]:not([aria-disabled="true"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** Composite browse cards whose primary activator represents the whole tile. */
const COMPOSITE_CARDS: ReadonlyArray<{ card: string; primary: string }> = [
  { card: '.gtile', primary: 'a.gtile-name, .gtile-hero, .gtile-resume-link' },
  { card: '.folder-tile', primary: '.tile-primary' },
  { card: '.cat-tile', primary: '.cat-tile-open' },
  { card: '.ftile', primary: '.ftile-link' },
  { card: '.published-card', primary: '.published-card-use' },
];

export function isInsideSacredStage(el: Element | null): boolean {
  return Boolean(el?.closest(SACRED_STAGE_SELECTOR));
}

function isHtmlEl(el: unknown): el is HTMLElement {
  return Boolean(el && typeof el === 'object' && (el as Node).nodeType === 1);
}

function isInputEl(el: Element | null): el is HTMLInputElement {
  return el?.tagName === 'INPUT';
}

function isSelectEl(el: Element | null): el is HTMLSelectElement {
  return el?.tagName === 'SELECT';
}

function isDialogEl(el: unknown): el is HTMLDialogElement {
  return Boolean(isHtmlEl(el) && el.tagName === 'DIALOG');
}

/**
 * Resolve the visual box the focus reticle should frame for a focused control.
 * Stretched card links frame their whole card; upgraded `.field-range` inputs
 * frame their paired `.custom-slider`.
 */
export function resolveFocusFrameElement(el: HTMLElement): HTMLElement {
  if (el.classList.contains('field-range')) {
    const next = el.nextElementSibling;
    if (isHtmlEl(next) && next.classList.contains('custom-slider')) return next;
  }
  for (const { card, primary } of COMPOSITE_CARDS) {
    if (el.matches(primary)) {
      const host = el.closest<HTMLElement>(card);
      if (host) return host;
    }
  }
  return el;
}

/**
 * Score a candidate box in direction `dir` from `from`, or `null` when `cand` is
 * not ahead in that direction. Lower score is better.
 *
 * Cross-axis alignment uses interval gap (`0` whenever projections overlap, e.g.
 * jumping between a narrow grid column and a full-width search bar or hero strip)
 * plus a gentle centre-alignment tie-breaker.
 */
export function scoreSpatialCandidate(
  from: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>,
  dir: NavDir,
  cand: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>,
): number | null {
  const fCx = (from.left + from.right) / 2;
  const fCy = (from.top + from.bottom) / 2;
  const cCx = (cand.left + cand.right) / 2;
  const cCy = (cand.top + cand.bottom) / 2;

  const horizontal = dir === 'left' || dir === 'right';
  if (dir === 'right' && cCx <= fCx + 2) return null;
  if (dir === 'left' && cCx >= fCx - 2) return null;
  if (dir === 'down' && cCy <= fCy + 2) return null;
  if (dir === 'up' && cCy >= fCy - 2) return null;

  const mainEdgeGap = dir === 'right'
    ? Math.max(0, cand.left - from.right)
    : dir === 'left'
      ? Math.max(0, from.left - cand.right)
      : dir === 'down'
        ? Math.max(0, cand.top - from.bottom)
        : Math.max(0, from.top - cand.bottom);

  const mainCenterDelta = horizontal ? Math.abs(cCx - fCx) : Math.abs(cCy - fCy);
  const crossGap = horizontal
    ? Math.max(0, from.top - cand.bottom, cand.top - from.bottom)
    : Math.max(0, from.left - cand.right, cand.left - from.right);
  const crossCenterDelta = horizontal ? Math.abs(cCy - fCy) : Math.abs(cCx - fCx);

  // Reject targets far outside a generous directional cone when there is no overlap
  // along the cross axis unless main distance is also substantial.
  if (crossGap > 0 && crossGap > mainCenterDelta * 2.6 + 48) return null;

  const mainCost = mainEdgeGap * 1.0 + mainCenterDelta * 0.38;
  const crossCost = crossGap === 0
    ? crossCenterDelta * 0.24
    : crossGap * 2.85 + crossCenterDelta * 0.35;

  return mainCost + crossCost;
}

export function pickNearestSpatialTarget<T>(
  from: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>,
  dir: NavDir,
  candidates: ReadonlyArray<{ item: T; rect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'> }>,
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const { item, rect } of candidates) {
    const s = scoreSpatialCandidate(from, dir, rect);
    if (s !== null && s < bestScore) {
      bestScore = s;
      best = item;
    }
  }
  return best;
}

function isBoxVisible(el: HTMLElement, win: Window): boolean {
  if (el.hidden || el.closest('[hidden], [inert], [aria-hidden="true"], dialog:not([open])')) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  // When native AppKit / UIKit Liquid Glass renders the main view tabs, skip the
  // visually yielded HTML .view-toggle anchors in D-pad spatial sweeps (LB / RB
  // bumpers still cycle them directly).
  if (el.ownerDocument.documentElement.dataset.nativeViewTabs && el.closest('.view-toggle')) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return false;
  const style = win.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
    return false;
  }
  return true;
}

/** Find the topmost modal or open floating popover/menu that should trap spatial navigation. */
export function resolveActiveNavigationScope(doc: Document): ParentNode {
  const win = doc.defaultView ?? window;
  const dialogs = [...doc.querySelectorAll<HTMLElement>('dialog[open]:not(.view-loading), [aria-modal="true"]')].filter(
    el => !el.hidden && el.getBoundingClientRect().width > 0,
  );
  if (dialogs.length > 0) return dialogs[dialogs.length - 1]!;

  const popovers = [
    ...doc.querySelectorAll<HTMLElement>(
      '.body-popover:not([hidden]), [role="menu"]:not([hidden]), [role="listbox"]:not([hidden]), .filter-popover:not([hidden]), .spotlight-panel:not([hidden]), .ctx-sheet:not([hidden])',
    ),
  ].filter(el => {
    if (el.hidden || el.closest('[hidden], [inert]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    const st = win.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden';
  });
  if (popovers.length > 0) return popovers[popovers.length - 1]!;

  return doc.body;
}

/**
 * Collect visible chrome spatial targets in the active scope.
 * Composite cards other than the currently focused card contribute only their
 * primary activator so grid sweeps never zig-zag across corner checkboxes or menus.
 */
export function collectSpatialTargets(doc: Document, currentFocused: Element | null): HTMLElement[] {
  const win = doc.defaultView ?? window;
  const scope = resolveActiveNavigationScope(doc);
  const raw = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
  const seenCards = new Set<HTMLElement>();
  const out: HTMLElement[] = [];

  for (const el of raw) {
    if (el.classList.contains('skip-link') || el.classList.contains('app-view')) continue;
    if (isInsideSacredStage(el)) continue;
    // Skip hidden native range input when paired with custom-slider next sibling.
    if (
      el.classList.contains('field-range') &&
      el.nextElementSibling?.classList.contains('custom-slider')
    ) {
      continue;
    }

    let handledByCard = false;
    for (const { card, primary } of COMPOSITE_CARDS) {
      const cardEl = el.closest<HTMLElement>(card);
      if (!cardEl) continue;
      handledByCard = true;
      const focusedInsideThisCard = Boolean(currentFocused && cardEl.contains(currentFocused));
      if (focusedInsideThisCard) {
        if (isBoxVisible(el, win)) out.push(el);
      } else if (!seenCards.has(cardEl)) {
        seenCards.add(cardEl);
        const prim = cardEl.querySelector<HTMLElement>(primary);
        const chosen = prim?.matches(FOCUSABLE_SELECTOR) && isBoxVisible(prim, win)
          ? prim
          : isBoxVisible(el, win)
            ? el
            : null;
        if (chosen) out.push(chosen);
      }
      break;
    }

    if (!handledByCard && isBoxVisible(el, win)) {
      out.push(el);
    }
  }
  return out;
}

/** True when pressing A on `el` should enter value-adjust lock rather than click. */
export function isValueLockableControl(el: Element | null): boolean {
  if (!isHtmlEl(el)) return false;
  if (isSelectEl(el)) return !el.disabled;
  if (isInputEl(el) && el.type === 'range') return !el.disabled;
  return el.getAttribute('role') === 'slider' && el.getAttribute('aria-disabled') !== 'true';
}

/** Step a value-locked slider or `<select>`. Returns true if the value changed. */
export function stepLockedControl(el: HTMLElement, dir: NavDir, fast = false): boolean {
  const doc = el.ownerDocument;
  const view = doc.defaultView ?? window;

  if (isInputEl(el) && el.type === 'range') {
    const before = el.value;
    const count = fast ? 10 : 1;
    for (let i = 0; i < count; i++) {
      if (dir === 'right' || dir === 'up') el.stepUp();
      else el.stepDown();
    }
    if (el.value === before) return false;
    el.dispatchEvent(new view.Event('input', { bubbles: true }));
    el.dispatchEvent(new view.Event('change', { bubbles: true }));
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

  if (isSelectEl(el)) {
    const delta = dir === 'right' || dir === 'down' ? 1 : -1;
    let idx = el.selectedIndex + delta;
    while (idx >= 0 && idx < el.options.length && el.options[idx]?.disabled) {
      idx += delta;
    }
    if (idx < 0 || idx >= el.options.length || idx === el.selectedIndex) return false;
    el.selectedIndex = idx;
    el.dispatchEvent(new view.Event('input', { bubbles: true }));
    el.dispatchEvent(new view.Event('change', { bubbles: true }));
    return true;
  }

  return false;
}

/**
 * Cycle tabs by `delta` (-1 for LB, +1 for RB):
 *  1. Visible `[role="tab"]` inside an open modal dialog.
 *  2. Visible `[role="tab"]` in the active view when no main `.view-toggle` is mounted.
 *  3. Main browse `.view-toggle` tabs (`Tools | Utilities | Assets | Projects`).
 */
export function cycleActiveTabs(doc: Document, delta: -1 | 1): HTMLElement | null {
  const win = doc.defaultView ?? window;
  const dialogs = [...doc.querySelectorAll<HTMLElement>('dialog[open]:not(.view-loading), [aria-modal="true"]')].filter(
    d => !d.hidden && d.getBoundingClientRect().width > 0,
  );
  const topDialog = dialogs[dialogs.length - 1] ?? null;

  const findVisibleRoleTabs = (root: ParentNode): HTMLElement[] =>
    [...root.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled]):not([aria-disabled="true"])')].filter(
      tab => !tab.closest('.view-toggle') && !tab.hidden && !tab.closest('[hidden], [inert]') && tab.getBoundingClientRect().width > 0,
    );

  let tabs: HTMLElement[] = [];
  if (topDialog) {
    tabs = findVisibleRoleTabs(topDialog);
  }
  if (tabs.length < 2) {
    // Main browse view tabs (.view-toggle in topbar or mobile footer), including
    // when native Liquid Glass tabs own the visual paint.
    const viewToggle = [...doc.querySelectorAll<HTMLElement>('.view-toggle')].find(vt => {
      if (vt.hidden || vt.closest('[hidden], [inert]')) return false;
      const r = vt.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && win.getComputedStyle(vt).display !== 'none';
    });
    if (viewToggle) {
      tabs = [...viewToggle.querySelectorAll<HTMLElement>('[data-view], a[href], button:not([disabled])')];
    }
  }
  if (tabs.length < 2 && !topDialog) {
    tabs = findVisibleRoleTabs(doc.body);
  }
  if (tabs.length < 2) return null;

  let activeIdx = tabs.findIndex(
    tab =>
      tab.classList.contains('is-active') ||
      tab.getAttribute('aria-selected') === 'true' ||
      tab.getAttribute('aria-current') === 'page',
  );
  if (activeIdx < 0 && isHtmlEl(doc.activeElement)) {
    activeIdx = tabs.indexOf(doc.activeElement);
  }
  const nextIdx = activeIdx < 0 ? 0 : (activeIdx + delta + tabs.length) % tabs.length;
  const target = tabs[nextIdx] ?? null;
  if (!target) return null;
  target.click();
  if (!doc.documentElement.dataset.nativeViewTabs || !target.closest('.view-toggle')) {
    target.focus({ preventScroll: true });
  }
  return target;
}

// ── Runtime singleton: Gliding Focus Reticle + Gamepad Polling Loop ──────────

type Modality = 'keyboard' | 'gamepad' | 'pointer';

interface RepeatDirState {
  dir: NavDir | null;
  nextAt: number;
  steps: number;
}

const STICK_ACTIVATE = 0.48;
const STICK_RELEASE = 0.28;
const SCROLL_DEADZONE = 0.16;
const REPEAT_INITIAL_MS = 300;
const REPEAT_STEP_MS = 105;
const REPEAT_FAST_MS = 68;

let booted = false;

function pulseGamepadHaptic(pad: Gamepad | null, strong: boolean): void {
  if (!pad || prefersReducedMotion()) return;
  const actuator = (pad as Gamepad & {
    vibrationActuator?: {
      playEffect?: (
        type: string,
        params: { startDelay?: number; duration: number; weakMagnitude: number; strongMagnitude: number },
      ) => Promise<unknown>;
    };
  }).vibrationActuator;
  if (typeof actuator?.playEffect !== 'function') return;
  void actuator
    .playEffect('dual-rumble', {
      startDelay: 0,
      duration: strong ? 30 : 16,
      weakMagnitude: strong ? 0.28 : 0.14,
      strongMagnitude: strong ? 0.16 : 0,
    })
    .catch(() => {});
}

function safeMatchesFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

function findScrollableAncestor(start: Element | null, doc: Document): HTMLElement | Window {
  const win = doc.defaultView ?? window;
  let cur: HTMLElement | null = isHtmlEl(start) ? start : null;
  while (cur && cur !== doc.body && cur !== doc.documentElement) {
    const st = win.getComputedStyle(cur);
    if (/(auto|scroll|overlay)/.test(st.overflowY) && cur.scrollHeight > cur.clientHeight + 4) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return win;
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

  // Detect HID Hat Switch slot on unmapped Bluetooth HID controllers:
  //  - axes[0] when Report 0x3F places Usage 0x39 Hat Switch ahead of X, Y, Rx, Ry
  //  - axes[4] when compact 5-axis HID places Hat Switch after X, Y, Rx, Ry
  //  - axes[9] in Chromium's 10-slot sparse HID mapping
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

export function initGamepadFocus(): void {
  if (booted || typeof window === 'undefined' || typeof document === 'undefined') return;
  booted = true;

  let modality: Modality = 'pointer';
  let trackedControl: HTMLElement | null = null;
  let trackedFrame: HTMLElement | null = null;
  let lockedControl: HTMLElement | null = null;
  let reticleVisible = false;
  let syncRaf = 0;
  let pollRaf = 0;
  let pressTimer = 0;
  let hudTimer = 0;
  let hudPinned = false;

  const reticle = document.createElement('div');
  reticle.className = 'lolly-focus-reticle is-instant';
  reticle.setAttribute('aria-hidden', 'true');
  const reticleCorners = document.createElement('span');
  reticleCorners.className = 'lolly-focus-reticle__corners';
  reticle.appendChild(reticleCorners);
  document.body.appendChild(reticle);

  const hud = document.createElement('div');
  hud.className = 'lolly-gamepad-hud';
  hud.setAttribute('role', 'status');
  hud.setAttribute('aria-live', 'polite');
  hud.hidden = true;
  document.body.appendChild(hud);

  const renderHud = (mode: 'default' | 'locked'): void => {
    const dot = document.createElement('span');
    dot.className = 'lolly-gamepad-hud__dot';
    dot.setAttribute('aria-hidden', 'true');
    const makePair = (k: string, label: string): HTMLSpanElement => {
      const wrap = document.createElement('span');
      wrap.className = 'lolly-gamepad-hud__pair';
      const capEl = document.createElement('span');
      capEl.className = 'lolly-gamepad-hud__cap';
      capEl.textContent = k;
      const lblEl = document.createElement('span');
      lblEl.textContent = label;
      wrap.append(capEl, lblEl);
      return wrap;
    };
    const items: ReadonlyArray<readonly [string, string]> = mode === 'locked'
      ? [
          ['D-Pad', t('Adjust')],
          ['LB/RB', t('Fast')],
          ['A', t('Done')],
        ]
      : [
          ['A', t('Select')],
          ['B', t('Back')],
          ['LB/RB', t('Views')],
          ['X', t('Search')],
          ['Select', t('Controls')],
        ];
    hud.replaceChildren(dot, ...items.map(([k, lbl]) => makePair(k, lbl)));
  };

  const showHud = (mode: 'default' | 'locked' = lockedControl ? 'locked' : 'default', sticky = false): void => {
    if (hudTimer) {
      window.clearTimeout(hudTimer);
      hudTimer = 0;
    }
    renderHud(mode);
    hud.hidden = false;
    // Allow layout before transition class flips on.
    requestAnimationFrame(() => hud.classList.add('is-visible'));
    if (!sticky && !hudPinned && mode !== 'locked') {
      hudTimer = window.setTimeout(() => {
        hud.classList.remove('is-visible');
        hudTimer = window.setTimeout(() => {
          if (!hud.classList.contains('is-visible')) hud.hidden = true;
        }, 240);
      }, 3800);
    }
  };

  const hideHud = (): void => {
    hudPinned = false;
    if (hudTimer) {
      window.clearTimeout(hudTimer);
      hudTimer = 0;
    }
    hud.classList.remove('is-visible');
    hud.hidden = true;
  };

  const resizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => scheduleReticleSync(true))
    : null;

  const hideReticle = (): void => {
    reticleVisible = false;
    reticle.classList.remove('is-visible', 'is-pressed', 'is-locked');
    reticle.classList.add('is-instant');
    delete document.documentElement.dataset.focusReticle;
    if (trackedFrame) resizeObserver?.unobserve(trackedFrame);
    trackedControl = null;
    trackedFrame = null;
  };

  const releaseLock = (quiet = false): void => {
    if (!lockedControl) return;
    lockedControl = null;
    reticle.classList.remove('is-locked');
    if (!quiet && document.documentElement.dataset.gamepadActive === '1') {
      showHud('default', false);
    }
  };

  const syncReticleNow = (instant: boolean): void => {
    syncRaf = 0;
    const active = document.activeElement;
    if (
      !isHtmlEl(active) ||
      active === document.body ||
      active === document.documentElement ||
      active.classList.contains('app-view') ||
      active.classList.contains('skip-link') ||
      isInsideSacredStage(active) ||
      active.closest('.doc-tt-holder .ProseMirror')
    ) {
      releaseLock(true);
      hideReticle();
      return;
    }

    if (lockedControl && lockedControl !== active) {
      releaseLock(true);
    }

    const shouldShow = modality === 'gamepad' || (modality === 'keyboard' && safeMatchesFocusVisible(active));
    if (!shouldShow) {
      hideReticle();
      return;
    }

    const frame = resolveFocusFrameElement(active);
    if (!isBoxVisible(frame, window)) {
      hideReticle();
      return;
    }

    const rect = frame.getBoundingClientRect();
    // Hide if scrolled completely outside the viewport.
    if (
      rect.bottom <= 0 ||
      rect.top >= window.innerHeight ||
      rect.right <= 0 ||
      rect.left >= window.innerWidth
    ) {
      hideReticle();
      return;
    }

    const computedRadius = window.getComputedStyle(frame).borderRadius || '10px';
    const firstShow = !reticleVisible;
    const useInstant = firstShow || instant || prefersReducedMotion();

    if (trackedFrame !== frame) {
      if (trackedFrame) resizeObserver?.unobserve(trackedFrame);
      trackedFrame = frame;
      resizeObserver?.observe(frame);
    }
    trackedControl = active;

    reticle.classList.toggle('is-instant', useInstant);
    reticle.style.setProperty('--reticle-x', `${rect.left.toFixed(1)}px`);
    reticle.style.setProperty('--reticle-y', `${rect.top.toFixed(1)}px`);
    reticle.style.setProperty('--reticle-w', `${rect.width.toFixed(1)}px`);
    reticle.style.setProperty('--reticle-h', `${rect.height.toFixed(1)}px`);
    reticle.style.setProperty('--reticle-r', computedRadius);
    reticle.classList.add('is-visible');
    reticle.classList.toggle('is-locked', lockedControl === active);
    reticleVisible = true;
    document.documentElement.dataset.focusReticle = 'active';

    if (firstShow && !prefersReducedMotion()) {
      requestAnimationFrame(() => reticle.classList.remove('is-instant'));
    }
  };

  function scheduleReticleSync(instant = false): void {
    if (syncRaf) return;
    syncRaf = requestAnimationFrame(() => syncReticleNow(instant));
  }

  const triggerPressPulse = (): void => {
    if (prefersReducedMotion()) return;
    if (pressTimer) window.clearTimeout(pressTimer);
    reticle.classList.add('is-pressed');
    pressTimer = window.setTimeout(() => {
      reticle.classList.remove('is-pressed');
      pressTimer = 0;
    }, 130);
  };

  // Move focus spatially in `dir` across the active scope.
  const moveSpatial = (dir: NavDir, pad: Gamepad | null): boolean => {
    const active = isHtmlEl(document.activeElement) ? document.activeElement : null;
    const targets = collectSpatialTargets(document, active);
    if (targets.length === 0) return false;

    if (!active || active === document.body || active === document.documentElement || !targets.includes(active)) {
      // Pick the first target in reading order within the viewport, else the first target.
      const inView = targets.find(el => {
        const r = resolveFocusFrameElement(el).getBoundingClientRect();
        return r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight;
      });
      const first = inView ?? targets[0]!;
      first.focus({ preventScroll: true });
      resolveFocusFrameElement(first).scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      syncReticleNow(false);
      playSfx('tick');
      pulseGamepadHaptic(pad, false);
      return true;
    }

    const fromRect = resolveFocusFrameElement(active).getBoundingClientRect();
    const candidates = targets
      .filter(el => el !== active)
      .map(el => ({ item: el, rect: resolveFocusFrameElement(el).getBoundingClientRect() }));

    const next = pickNearestSpatialTarget(fromRect, dir, candidates);
    if (!next) {
      pulseGamepadHaptic(pad, false);
      return false;
    }

    next.focus({ preventScroll: true });
    resolveFocusFrameElement(next).scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    syncReticleNow(false);
    playSfx('tick');
    pulseGamepadHaptic(pad, false);
    return true;
  };

  // ── DOM Modality & Focus Tracking ──────────────────────────────────────────

  window.addEventListener(
    'pointerdown',
    () => {
      modality = 'pointer';
      releaseLock(true);
      if (document.documentElement.dataset.gamepadActive) {
        delete document.documentElement.dataset.gamepadActive;
        hideHud();
      }
      hideReticle();
    },
    { capture: true, passive: true },
  );

  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
      modality = 'keyboard';

      // Universal Alt + Arrow 2D spatial jump across chrome controls when not editing text.
      if (
        e.ctrlKey &&
        e.shiftKey &&
        !e.altKey &&
        !e.metaKey &&
        !isTypingTarget() &&
        (e.key === 'G' || e.key === 'g')
      ) {
        e.preventDefault();
        void requestWebHidGamepad();
        return;
      }

      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey &&
        !isTypingTarget() &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        const map: Record<string, NavDir> = {
          ArrowUp: 'up',
          ArrowDown: 'down',
          ArrowLeft: 'left',
          ArrowRight: 'right',
        };
        if (moveSpatial(map[e.key]!, null)) {
          e.preventDefault();
          return;
        }
      }

      if ((e.key === 'Enter' || e.key === ' ') && reticleVisible) {
        triggerPressPulse();
      }
      scheduleReticleSync(false);
    },
    { capture: true },
  );

  document.addEventListener('focusin', () => scheduleReticleSync(false), true);
  document.addEventListener(
    'focusout',
    () => {
      // Defer one microtask/frame so the incoming activeElement settles first.
      scheduleReticleSync(false);
    },
    true,
  );
  window.addEventListener('scroll', () => { if (reticleVisible) syncReticleNow(true); }, { capture: true, passive: true });
  window.addEventListener('resize', () => { if (reticleVisible) scheduleReticleSync(true); }, { passive: true });

  // ── Gamepad Actions ────────────────────────────────────────────────────────

  const activateFocused = (pad: Gamepad): void => {
    const active = isHtmlEl(document.activeElement) ? document.activeElement : null;
    if (!active || active === document.body || active === document.documentElement) {
      moveSpatial('down', pad);
      return;
    }

    if (isValueLockableControl(active)) {
      if (lockedControl === active) {
        releaseLock(false);
        playSfx('select');
      } else {
        lockedControl = active;
        reticle.classList.add('is-locked');
        showHud('locked', true);
        playSfx('toggle');
      }
      triggerPressPulse();
      pulseGamepadHaptic(pad, true);
      return;
    }

    triggerPressPulse();
    pulseGamepadHaptic(pad, true);
    playSfx('select');
    active.click();
    if (isInputEl(active) && (active.type === 'text' || active.type === 'search' || active.type === 'url')) {
      active.focus();
    }
    scheduleReticleSync(false);
  };

  const handleBack = (pad: Gamepad): void => {
    pulseGamepadHaptic(pad, true);
    if (lockedControl) {
      releaseLock(false);
      playSfx('toggle');
      return;
    }
    const active = document.activeElement;
    if (isHtmlEl(active) && isTypingTarget()) {
      active.blur();
      hideReticle();
      return;
    }
    // Check if an overlay, popover, menu or modal dialog is open; send Escape first.
    const scope = resolveActiveNavigationScope(document);
    if (scope !== document.body) {
      const target = isHtmlEl(active) ? active : document.body;
      const esc = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
      target.dispatchEvent(esc);
      if (isDialogEl(scope) && scope.open) {
        const closeBtn = scope.querySelector<HTMLElement>('[data-close], .modal-close, .close-btn, button[aria-label="Close"]');
        if (closeBtn) closeBtn.click();
        else scope.close();
      }
      playSfx('navigate');
      scheduleReticleSync(false);
      return;
    }
    // In a sub-view (tool, settings, batch, etc.), click a visible back pill if mounted.
    const backPill = document.querySelector<HTMLElement>('.back-pill, a.tool-back, button.tool-back, [data-action="back"]');
    if (backPill && isBoxVisible(backPill, window)) {
      playSfx('navigate');
      backPill.click();
      return;
    }
  };

  const handleQuickSearchOrExport = (pad: Gamepad): void => {
    pulseGamepadHaptic(pad, true);
    const search = document.querySelector<HTMLElement>(
      '.gallery-search, .cat-search, .proj-search, .asset-picker-search, .pro-tpl-search, input[type="search"]',
    );
    if (search && isBoxVisible(search, window)) {
      search.focus();
      playSfx('select');
      syncReticleNow(false);
      return;
    }
    const searchBtn = document.querySelector<HTMLElement>('.gallery-footer-search-btn, [data-action="search"], [data-action="export"]');
    if (searchBtn && isBoxVisible(searchBtn, window)) {
      playSfx('select');
      searchBtn.click();
      scheduleReticleSync(false);
    }
  };

  const handleContextOrViewOptions = (pad: Gamepad): void => {
    pulseGamepadHaptic(pad, true);
    const active = isHtmlEl(document.activeElement) ? document.activeElement : null;
    if (active) {
      const card = active.closest<HTMLElement>('.gtile, .folder-tile, .cat-tile, .ftile');
      const cardAction = card?.querySelector<HTMLElement>('.tile-menu-btn, .ftile-menu, .gtile-tpl:not([hidden])');
      if (cardAction && !cardAction.hidden) {
        playSfx('toggle');
        cardAction.click();
        scheduleReticleSync(false);
        return;
      }
    }
    const viewOpts = document.querySelector<HTMLElement>('#gallery-viewopts, .view-options-btn, [aria-controls="filter-popover"]');
    if (viewOpts && isBoxVisible(viewOpts, window)) {
      playSfx('toggle');
      viewOpts.click();
      scheduleReticleSync(false);
    }
  };

  const handleProfileMenu = (pad: Gamepad): void => {
    pulseGamepadHaptic(pad, true);
    const profileBtn = document.querySelector<HTMLElement>('.profile-btn, .profile-fab, [data-profile-menu], a[href="#/settings"], a[href="#/profile"]');
    if (profileBtn && isBoxVisible(profileBtn, window)) {
      playSfx('toggle');
      profileBtn.click();
      scheduleReticleSync(false);
    }
  };

  // ── Zero-Idle-CPU Gamepad Poll Loop ────────────────────────────────────────

  const prevButtons = new Map<number, boolean[]>();
  const hatAxisByPad = new Map<number, number>();
  const repeatState: RepeatDirState = { dir: null, nextAt: 0, steps: 0 };
  let stickLatchedDir: NavDir | null = null;

  const hasConnectedGamepad = (): boolean => {
    if (hasConnectedWebHidGamepad()) return true;
    if (typeof navigator.getGamepads !== 'function') return false;
    try {
      const pads = navigator.getGamepads();
      return Boolean(pads?.some(p => p?.connected));
    } catch {
      return false;
    }
  };

  const focusInitialTargetIfNeeded = (): void => {
    const active = isHtmlEl(document.activeElement) ? document.activeElement : null;
    if (
      active &&
      active !== document.body &&
      active !== document.documentElement &&
      !active.classList.contains('app-view') &&
      !active.classList.contains('skip-link')
    ) {
      return;
    }
    const targets = collectSpatialTargets(document, null);
    if (targets.length === 0) return;
    const inView = targets.find(el => {
      const r = resolveFocusFrameElement(el).getBoundingClientRect();
      return r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight;
    });
    const first = inView ?? targets[0]!;
    first.focus({ preventScroll: true });
  };

  const readDirectionalInput = (resolved: ResolvedGamepadAxes): NavDir | null => {
    if (resolved.dpad) return resolved.dpad;

    const ax = resolved.lx;
    const ay = resolved.ly;
    const mag = Math.hypot(ax, ay);
    const threshold = stickLatchedDir ? STICK_RELEASE : STICK_ACTIVATE;
    if (mag < threshold) {
      stickLatchedDir = null;
      return null;
    }
    if (Math.abs(ax) > Math.abs(ay)) {
      stickLatchedDir = ax > 0 ? 'right' : 'left';
    } else {
      stickLatchedDir = ay > 0 ? 'down' : 'up';
    }
    return stickLatchedDir;
  };

  const activateGamepadModality = (): void => {
    const wasActive = document.documentElement.dataset.gamepadActive === '1';
    modality = 'gamepad';
    document.documentElement.dataset.gamepadActive = '1';
    if (!wasActive) {
      focusInitialTargetIfNeeded();
      showHud(lockedControl ? 'locked' : 'default', false);
      scheduleReticleSync(false);
    }
  };

  const pollGamepads = (now: number): void => {
    pollRaf = 0;
    if (document.hidden || !hasConnectedGamepad()) return;

    let nativePads: (Gamepad | null)[] = [];
    try {
      if (typeof navigator.getGamepads === 'function') {
        nativePads = [...(navigator.getGamepads() ?? [])];
      }
    } catch {
      if (!hasConnectedWebHidGamepad()) return;
    }
    const pads: (Gamepad | null)[] = [...nativePads, ...getWebHidGamepads(nativePads)];

    for (const pad of pads) {
      if (!pad?.connected) continue;
      const prev = prevButtons.get(pad.index) ?? [];
      const curr = pad.buttons.map(btn => Boolean(btn?.pressed));
      const justPressed = (idx: number): boolean => Boolean(curr[idx] && !prev[idx]);
      prevButtons.set(pad.index, curr);

      const roles = resolveGamepadRoleButtons(pad);
      const resolved = resolveGamepadSticksAndDpad(pad, hatAxisByPad);

      // Face & shoulder edge-triggered actions
      if (justPressed(roles.confirm)) {
        activateGamepadModality();
        activateFocused(pad);
      } else if (justPressed(roles.back)) {
        activateGamepadModality();
        handleBack(pad);
      } else if (justPressed(roles.search)) {
        activateGamepadModality();
        handleQuickSearchOrExport(pad);
      } else if (justPressed(roles.options)) {
        activateGamepadModality();
        handleContextOrViewOptions(pad);
      } else if (justPressed(4) || justPressed(5)) {
        activateGamepadModality();
        const delta: -1 | 1 = justPressed(4) ? -1 : 1;
        if (lockedControl) {
          if (stepLockedControl(lockedControl, delta < 0 ? 'left' : 'right', true)) {
            playSfx('slider');
            pulseGamepadHaptic(pad, false);
          }
        } else if (cycleActiveTabs(document, delta)) {
          playSfx('navigate');
          pulseGamepadHaptic(pad, true);
          scheduleReticleSync(false);
        }
      } else if (justPressed(8)) {
        activateGamepadModality();
        hudPinned = !hudPinned;
        if (hudPinned) showHud(lockedControl ? 'locked' : 'default', true);
        else hideHud();
        playSfx('toggle');
        pulseGamepadHaptic(pad, false);
      } else if (justPressed(9)) {
        activateGamepadModality();
        handleProfileMenu(pad);
      } else if (justPressed(10)) {
        // L3: jump to first target in active scope
        activateGamepadModality();
        const targets = collectSpatialTargets(document, null);
        if (targets[0]) {
          targets[0].focus({ preventScroll: true });
          resolveFocusFrameElement(targets[0]).scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
          syncReticleNow(false);
          playSfx('navigate');
          pulseGamepadHaptic(pad, false);
        }
      }

      // Directional D-pad / Left Stick with arcade auto-repeat
      const dir = readDirectionalInput(resolved);
      if (dir) {
        activateGamepadModality();
        if (repeatState.dir !== dir) {
          repeatState.dir = dir;
          repeatState.steps = 1;
          repeatState.nextAt = now + REPEAT_INITIAL_MS;
          if (lockedControl) {
            if (stepLockedControl(lockedControl, dir, false)) {
              playSfx('slider');
              pulseGamepadHaptic(pad, false);
            }
          } else {
            moveSpatial(dir, pad);
          }
        } else if (now >= repeatState.nextAt) {
          repeatState.steps++;
          repeatState.nextAt = now + (repeatState.steps > 5 ? REPEAT_FAST_MS : REPEAT_STEP_MS);
          if (lockedControl) {
            if (stepLockedControl(lockedControl, dir, false)) {
              playSfx('slider');
              pulseGamepadHaptic(pad, false);
            }
          } else {
            moveSpatial(dir, pad);
          }
        }
      } else if (repeatState.dir !== null) {
        repeatState.dir = null;
        repeatState.steps = 0;
      }

      // Right Stick + Analog Triggers (buttons 6, 7 when standard) smooth panel/page scrolling
      const rx = resolved.rx;
      const ry = resolved.ry;
      const isStd = pad.mapping === 'standard';
      const lt = isStd ? (pad.buttons[6]?.value ?? 0) : 0;
      const rt = isStd ? (pad.buttons[7]?.value ?? 0) : 0;
      const triggerScroll = (rt > 0.15 ? rt : 0) - (lt > 0.15 ? lt : 0);
      const scrollY = (Math.abs(ry) > SCROLL_DEADZONE ? ry * 18 : 0) + triggerScroll * 22;
      const scrollX = Math.abs(rx) > SCROLL_DEADZONE ? rx * 16 : 0;

      if (scrollX !== 0 || scrollY !== 0) {
        activateGamepadModality();
        const scroller = findScrollableAncestor(trackedControl ?? document.activeElement, document);
        if (scroller === window) {
          window.scrollBy(scrollX, scrollY);
        } else if (isHtmlEl(scroller)) {
          scroller.scrollLeft += scrollX;
          scroller.scrollTop += scrollY;
        }
        if (reticleVisible) syncReticleNow(true);
      }
    }

    pollRaf = requestAnimationFrame(pollGamepads);
  };

  const ensurePolling = (): void => {
    if (!pollRaf && !document.hidden && hasConnectedGamepad()) {
      pollRaf = requestAnimationFrame(pollGamepads);
    }
  };

  const handleDisconnectCleanupIfNone = (): void => {
    if (!hasConnectedGamepad()) {
      if (pollRaf) {
        cancelAnimationFrame(pollRaf);
        pollRaf = 0;
      }
      prevButtons.clear();
      hatAxisByPad.clear();
      releaseLock(true);
      delete document.documentElement.dataset.gamepadActive;
      hideHud();
    }
  };

  window.addEventListener('gamepadconnected', () => {
    activateGamepadModality();
    ensurePolling();
  });

  window.addEventListener('gamepaddisconnected', handleDisconnectCleanupIfNone);

  onWebHidGamepadChange(() => {
    if (hasConnectedWebHidGamepad()) {
      activateGamepadModality();
      ensurePolling();
    } else {
      handleDisconnectCleanupIfNone();
    }
  });

  void syncAuthorizedWebHidGamepads();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && pollRaf) {
      cancelAnimationFrame(pollRaf);
      pollRaf = 0;
    } else {
      ensurePolling();
    }
  });

  // Sync immediately if boot was triggered by a Tab/Arrow press or an already-connected controller.
  if (hasConnectedGamepad()) {
    activateGamepadModality();
    ensurePolling();
  }
  if (isHtmlEl(document.activeElement) && safeMatchesFocusVisible(document.activeElement)) {
    modality = 'keyboard';
    scheduleReticleSync(true);
  }
}

/**
 * Boot the gamepad driver and prompt the browser's WebHID chooser to pair a
 * Bluetooth HID game controller (Switch Pro, Joy-Con, 8BitDo, etc.).
 */
export async function connectBluetoothGamepad(): Promise<boolean> {
  initGamepadFocus();
  return requestWebHidGamepad();
}
