// SPDX-License-Identifier: MPL-2.0
/**
 * Shared playful interaction primitives across web and mobile shells.
 *
 * Keeps direct manipulation, keyboard grid navigation, contextual action strips,
 * touch shortcut guards, and optional haptics on one small contract with no
 * stylesheet imports so Node/jsdom tests exercise the same code directly.
 */

import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import { nearestInDirection, type ArrowKey } from './arrow-nav.ts';
import { prefersReducedMotion } from './a11y-prefs.ts';
import { isTypingTarget } from './typing-target.ts';

// ── Semantic states ──────────────────────────────────────────────────────────

export const PLAY_STATES = [
  'pressed',
  'focused',
  'carrying',
  'valid-target',
  'busy',
  'committed',
  'returned',
] as const;

export type PlayState = (typeof PLAY_STATES)[number];

export const PLAY_STATE_ATTR = 'data-play-state';
export const PLAY_LABEL_ATTR = 'data-play-label';
export const PLAY_HINTS_HIDDEN_KEY = 'lolly-play-hints-hidden';
export const PLAY_HAPTICS_KEY = 'lolly-play-haptics';

/** Plain-language semantic labels paired with each interaction state. */
export const PLAY_STATE_LABELS: Readonly<Record<PlayState, string>> = {
  pressed: 'Pressed',
  focused: 'Focused',
  carrying: 'Carrying',
  'valid-target': 'Ready to drop',
  busy: 'Working',
  committed: 'Done',
  returned: 'Returned',
};

const activeFlashTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

/** True when short shell micro-transforms are permitted (reduced motion and perf-ui disable them). */
export function playMotionAllowed(doc: Document | undefined = typeof document !== 'undefined' ? document : undefined): boolean {
  if (!doc) return !prefersReducedMotion();
  if (doc.documentElement.dataset.a11yMotion === 'reduce') return false;
  if (doc.documentElement.hasAttribute('data-perf-ui')) return false;
  return !prefersReducedMotion();
}

/** Read the current semantic play state off an element, if any. */
export function getPlayState(el: Element | null | undefined): PlayState | null {
  const raw = el?.getAttribute(PLAY_STATE_ATTR);
  return raw && (PLAY_STATES as readonly string[]).includes(raw) ? (raw as PlayState) : null;
}

/** Clear any pending transient state timer on an element. */
function cancelFlashTimer(el: HTMLElement): void {
  const timer = activeFlashTimers.get(el);
  if (timer !== undefined) {
    clearTimeout(timer);
    activeFlashTimers.delete(el);
  }
}

function safeAnnounce(message: string, opts?: { assertive?: boolean }): void {
  if (typeof globalThis.requestAnimationFrame === 'function') announce(message, opts);
}

/**
 * Apply or clear a semantic interaction state on an element.
 * Cancels any pending flash timer so rapid user input always wins immediately.
 */
export function setPlayState(
  el: HTMLElement | null | undefined,
  state: PlayState | null,
  opts: { label?: string; announce?: boolean; assertive?: boolean } = {},
): void {
  if (!el) return;
  cancelFlashTimer(el);
  if (!state) {
    el.removeAttribute(PLAY_STATE_ATTR);
    el.removeAttribute(PLAY_LABEL_ATTR);
    if (el.getAttribute('aria-busy') === 'true') el.removeAttribute('aria-busy');
    return;
  }
  const semanticLabel = opts.label ?? t(PLAY_STATE_LABELS[state]);
  el.setAttribute(PLAY_STATE_ATTR, state);
  el.setAttribute(PLAY_LABEL_ATTR, semanticLabel);
  if (state === 'busy') el.setAttribute('aria-busy', 'true');
  else if (el.getAttribute('aria-busy') === 'true') el.removeAttribute('aria-busy');
  if (opts.announce) safeAnnounce(semanticLabel, opts.assertive ? { assertive: true } : undefined);
}

/** Remove any active semantic interaction state from an element. */
export function clearPlayState(el: HTMLElement | null | undefined): void {
  setPlayState(el, null);
}

/**
 * Show a brief, interruptible completion or return state and clear it cleanly.
 * Returns a cancel function; any later setPlayState call also interrupts the timer.
 */
export function flashPlayState(
  el: HTMLElement | null | undefined,
  state: 'committed' | 'returned',
  opts: { durationMs?: number; label?: string; announce?: boolean; assertive?: boolean } = {},
): () => void {
  if (!el) return () => {};
  setPlayState(el, state, { label: opts.label, announce: opts.announce, assertive: opts.assertive });
  const ms = opts.durationMs ?? (playMotionAllowed(el.ownerDocument) ? 420 : 280);
  const timer = setTimeout(() => {
    if (activeFlashTimers.get(el) !== timer) return;
    activeFlashTimers.delete(el);
    if (el.isConnected && getPlayState(el) === state) clearPlayState(el);
  }, ms);
  activeFlashTimers.set(el, timer);
  return () => {
    if (activeFlashTimers.get(el) === timer) {
      clearTimeout(timer);
      activeFlashTimers.delete(el);
    }
    if (el.isConnected && getPlayState(el) === state) clearPlayState(el);
  };
}

// ── Optional subtle haptics adapter ──────────────────────────────────────────

export type PlayHapticKind = 'tap' | 'lift' | 'target' | 'commit' | 'deny';

export interface NativeHapticsBridge {
  trigger(kind: PlayHapticKind): void;
}

const HAPTIC_PATTERNS: Record<PlayHapticKind, number | number[]> = {
  tap: 8,
  lift: 12,
  target: 10,
  commit: [10, 24, 14],
  deny: [16, 20, 16],
};

const HAPTIC_MIN_GAP_MS = 35;
let lastHapticAt = 0;

function readNativeHaptics(win: Window | undefined): NativeHapticsBridge | null {
  const rec = win as (Window & { __LOLLY_HAPTICS__?: NativeHapticsBridge }) | undefined;
  return rec?.__LOLLY_HAPTICS__ && typeof rec.__LOLLY_HAPTICS__.trigger === 'function'
    ? rec.__LOLLY_HAPTICS__
    : null;
}

/** True only when the running shell exposes a haptic output mechanism. */
export function hapticsSupported(win: Window | undefined = typeof window !== 'undefined' ? window : undefined): boolean {
  if (!win) return false;
  if (readNativeHaptics(win)) return true;
  return typeof win.navigator?.vibrate === 'function';
}

function safeStorage(explicit?: Storage): Storage | null {
  if (explicit) return explicit;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Opt-in preference for subtle haptics (off by default). */
export function hapticsEnabled(storage?: Storage): boolean {
  try {
    return safeStorage(storage)?.getItem(PLAY_HAPTICS_KEY) === '1';
  } catch {
    return false;
  }
}

/** Persist the user's haptics opt-in preference. */
export function setHapticsEnabled(on: boolean, storage?: Storage): void {
  try {
    const store = safeStorage(storage);
    if (!store) return;
    if (on) store.setItem(PLAY_HAPTICS_KEY, '1');
    else store.removeItem(PLAY_HAPTICS_KEY);
  } catch { /* storage blocked */ }
}

/**
 * Trigger a subtle haptic pulse when BOTH shell support and user opt-in are enabled.
 * Strictly a no-op otherwise. Returns true only when a pulse was dispatched.
 */
export function playHaptic(
  kind: PlayHapticKind,
  opts: { win?: Window; storage?: Storage; now?: number } = {},
): boolean {
  const win = opts.win ?? (typeof window !== 'undefined' ? window : undefined);
  if (!hapticsEnabled(opts.storage) || !hapticsSupported(win)) return false;
  const now = opts.now ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (now - lastHapticAt < HAPTIC_MIN_GAP_MS) return false;
  lastHapticAt = now;
  try {
    const native = readNativeHaptics(win);
    if (native) {
      native.trigger(kind);
      return true;
    }
    if (typeof win?.navigator?.vibrate === 'function') {
      return Boolean(win.navigator.vibrate(HAPTIC_PATTERNS[kind]));
    }
  } catch {
    return false;
  }
  return false;
}

/** Reset internal haptic rate-limiter state (for deterministic unit tests). */
export function resetPlayHapticsClock(): void {
  lastHapticAt = 0;
}

// ── Learned hint visibility persistence ──────────────────────────────────────

/** True once the person has chosen to hide contextual control hints. */
export function arePlayHintsHidden(storage?: Storage): boolean {
  try {
    return safeStorage(storage)?.getItem(PLAY_HINTS_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Save whether contextual control hints are hidden. */
export function setPlayHintsHidden(hidden: boolean, storage?: Storage): void {
  try {
    const store = safeStorage(storage);
    if (!store) return;
    if (hidden) store.setItem(PLAY_HINTS_HIDDEN_KEY, '1');
    else store.removeItem(PLAY_HINTS_HIDDEN_KEY);
  } catch { /* storage blocked */ }
}

// ── Return-focus memory across views ─────────────────────────────────────────

export interface GridReturnRecord {
  directTouch?: boolean;
  ref: string;
  at: number;
  state?: 'returned';
  reason?: string;
}

const DEFAULT_RETURN_TTL_MS = 15 * 60 * 1000;
const gridReturnMemory = new Map<string, GridReturnRecord>();
const GRID_RETURN_STORAGE_PREFIX = 'lolly-play-return:';

function safeSessionStorage(): Storage | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

function parseStoredReturn(raw: string | null): GridReturnRecord | null {
  if (!raw) return null;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Partial<GridReturnRecord>;
      if (typeof parsed.ref === 'string' && parsed.ref) {
        return {
          ref: parsed.ref,
          ...(parsed.directTouch === true ? { directTouch: true } : {}),
          at: typeof parsed.at === 'number' ? parsed.at : Date.now(),
          state: parsed.state === 'returned' ? 'returned' : undefined,
          reason: typeof parsed.reason === 'string' && parsed.reason ? parsed.reason : undefined,
        };
      }
    } catch {
      return null;
    }
  }
  return { ref: raw, at: Date.now() };
}

/** Remember which card reference opened an editor or started a cross-route carry so returning focuses that same card. */
export function rememberGridReturn(
  scope: string,
  ref: string,
  opts: { state?: 'returned'; reason?: string; now?: number; directTouch?: boolean } = {},
): void {
  if (!scope || !ref) return;
  const record: GridReturnRecord = {
    ref,
    at: opts.now ?? Date.now(),
    ...(opts.directTouch ? { directTouch: true } : {}),
    ...(opts.state ? { state: opts.state } : {}),
    ...(opts.reason ? { reason: opts.reason } : {}),
  };
  gridReturnMemory.set(scope, record);
  try {
    safeSessionStorage()?.setItem(`${GRID_RETURN_STORAGE_PREFIX}${scope}`, JSON.stringify(record));
  } catch { /* storage blocked */ }
}

/** Peek the stored return-focus record for a grid scope without clearing the stored record. */
export function peekGridReturnRecord(scope: string, maxAgeMs = DEFAULT_RETURN_TTL_MS, now = Date.now()): GridReturnRecord | null {
  const mem = gridReturnMemory.get(scope);
  if (mem) {
    return maxAgeMs > 0 && now - mem.at > maxAgeMs ? null : mem;
  }
  try {
    const stored = parseStoredReturn(safeSessionStorage()?.getItem(`${GRID_RETURN_STORAGE_PREFIX}${scope}`) ?? null);
    if (!stored) return null;
    return maxAgeMs > 0 && now - stored.at > maxAgeMs ? null : stored;
  } catch {
    return null;
  }
}

/** Peek the stored return-focus ref for a grid scope without clearing the stored ref. */
export function peekGridReturn(scope: string): string | null {
  return peekGridReturnRecord(scope)?.ref ?? null;
}

/** Read and clear the stored return-focus record for a grid scope. */
export function consumeGridReturnRecord(scope: string, maxAgeMs = DEFAULT_RETURN_TTL_MS, now = Date.now()): GridReturnRecord | null {
  const record = peekGridReturnRecord(scope, maxAgeMs, now);
  gridReturnMemory.delete(scope);
  try {
    safeSessionStorage()?.removeItem(`${GRID_RETURN_STORAGE_PREFIX}${scope}`);
  } catch { /* storage blocked */ }
  return record;
}

/** Read and clear the stored return-focus ref for a grid scope. */
export function consumeGridReturn(scope: string): string | null {
  return consumeGridReturnRecord(scope)?.ref ?? null;
}

// ── Opted-in keyboard grid navigation ────────────────────────────────────────

const FOCUSABLE_RAW = 'a[href], button:not([disabled]), [tabindex]';
const ARROWS = new Set<string>(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const PRESS_SLOP_PX = 10;

export interface PlayGridNavOpts {
  /** Scope name used for cross-view return focus (e.g. 'gallery-tools'). */
  scope?: string;
  /** Selector for one card/tile inside the opted-in grid. */
  items: string;
  /** Preferred focusable control inside a card; falls back to first focusable control. */
  primary?: string;
  /** Resolve a card's stable reference id for return-focus restoration. */
  refOf?(card: HTMLElement): string | null;
  /** Called when Enter activates a card whose focus is not already on a native link/button. */
  onOpen?(card: HTMLElement, ref: string | null): void;
  /** Called when Escape is pressed from a card's primary focus target. Return true if handled. */
  onEscape?(card: HTMLElement, ref: string | null): boolean;
  /** Called when focus enters or leaves a card inside the grid. */
  onFocusCard?(card: HTMLElement | null, ref: string | null, relatedTarget?: EventTarget | null, focusedEl?: HTMLElement | null): void;
}

export interface PlayGridNavHandle {
  /** Focus the card matching `ref` (or the remembered return record) and flash returned state. */
  restoreFocus(ref?: string | null): HTMLElement | null;
  /** Return the currently focused card inside this grid, if any. */
  focusedCard(): HTMLElement | null;
  /** Focus the primary control inside a specific card. */
  focusCard(card: HTMLElement, opts?: { flashReturned?: boolean; reason?: string }): boolean;
  /** Recompute roving tabindex after dynamic card renders or layout filters. */
  syncRovingTabIndex(preferredCard?: HTMLElement | null): void;
  destroy(): void;
}

function isAccessibleFocusCandidate(el: HTMLElement, managed: WeakMap<HTMLElement, string | null>): boolean {
  if (el.hidden || el.getAttribute('aria-hidden') === 'true' || el.closest('[aria-hidden="true"], [hidden], [inert]')) {
    return false;
  }
  if (el.matches('button[disabled], input[disabled], select[disabled], textarea[disabled]')) return false;
  if (el.getAttribute('tabindex') === '-1' && !managed.has(el)) return false;
  return el.matches('a[href], button:not([disabled]), [tabindex]');
}

function primaryFocusOf(
  card: HTMLElement,
  primarySelector: string | undefined,
  managed: WeakMap<HTMLElement, string | null>,
): HTMLElement | null {
  if (primarySelector) {
    for (const candidate of card.querySelectorAll<HTMLElement>(primarySelector)) {
      if (isAccessibleFocusCandidate(candidate, managed)) return candidate;
    }
  }
  if (isAccessibleFocusCandidate(card, managed)) return card;
  for (const candidate of card.querySelectorAll<HTMLElement>(FOCUSABLE_RAW)) {
    if (isAccessibleFocusCandidate(candidate, managed)) return candidate;
  }
  return null;
}

function isCardVisible(el: HTMLElement): boolean {
  if (el.hidden || el.classList.contains('is-filtered') || el.closest('[hidden], [inert], .is-filtered')) return false;
  if (typeof el.getClientRects === 'function') {
    const rects = el.getClientRects();
    // In browsers a display:none element has 0 client rects; jsdom returns 0 for all elements.
    if (rects.length > 0) return true;
    const win = el.ownerDocument.defaultView;
    const display = win?.getComputedStyle?.(el)?.display;
    return display !== 'none';
  }
  return true;
}

function hasUsableLayout(cards: readonly HTMLElement[]): boolean {
  let measured = 0;
  for (const card of cards) {
    const r = card.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) measured++;
    if (measured >= 2) return true;
  }
  return false;
}

function fallbackGridNeighbor(gridEl: HTMLElement, cards: readonly HTMLElement[], current: HTMLElement, key: ArrowKey): HTMLElement | null {
  const idx = cards.indexOf(current);
  if (idx < 0) return null;
  const explicitCols = Number(gridEl.dataset.playCols || gridEl.dataset.launcherCols);
  const cols = Number.isFinite(explicitCols) && explicitCols >= 1 ? Math.floor(explicitCols) : 1;
  const delta = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : key === 'ArrowDown' ? cols : -cols;
  const target = idx + delta;
  return target >= 0 && target < cards.length ? cards[target]! : null;
}

/**
 * Wire opted-in keyboard grid navigation with roving tabindex, pointer press
 * feedback, and cross-view focus return. Native buttons and links keep their
 * default click and Enter behavior intact.
 */
export function wirePlayGridNav(gridEl: HTMLElement, opts: PlayGridNavOpts): PlayGridNavHandle {
  const doc = gridEl.ownerDocument;
  const scope = opts.scope ?? 'play-grid';
  const refOf = opts.refOf ?? ((card: HTMLElement) => card.dataset.selectRef ?? card.dataset.toolId ?? card.dataset.viewCard ?? null);

  gridEl.setAttribute('data-play-grid', 'on');

  const savedTabIndex = new WeakMap<HTMLElement, string | null>();
  const managedEls = new Set<HTMLElement>();

  let rovingCard: HTMLElement | null = null;
  let activeCard: HTMLElement | null = null;
  let pressedCard: HTMLElement | null = null;
  // WebKit can focus the link between pointerup and click. Keep the hint strip
  // out of that sequence so the tap reaches the original link.
  let touchCard: HTMLElement | null = null;
  const clearTouch = (): void => { touchCard = null; };
  let pressStart: { x: number; y: number; pointerId: number } | null = null;

  const setRovingTabIndex = (el: HTMLElement, value: '0' | '-1'): void => {
    if (!savedTabIndex.has(el)) {
      savedTabIndex.set(el, el.getAttribute('tabindex'));
      managedEls.add(el);
      el.setAttribute('data-play-roving', '1');
    }
    if (el.getAttribute('tabindex') !== value) el.setAttribute('tabindex', value);
  };

  const visibleCards = (): HTMLElement[] =>
    [...gridEl.querySelectorAll<HTMLElement>(opts.items)].filter(
      (item) => isCardVisible(item) && Boolean(primaryFocusOf(item, opts.primary, savedTabIndex)),
    );

  const syncRovingTabIndex = (preferredCard?: HTMLElement | null): void => {
    const cards = visibleCards();
    if (!cards.length) {
      rovingCard = null;
      return;
    }
    if (preferredCard && cards.includes(preferredCard)) {
      rovingCard = preferredCard;
    } else if (!rovingCard?.isConnected || !cards.includes(rovingCard)) {
      rovingCard = cards[0]!;
    }
    const activePrimary = primaryFocusOf(rovingCard, opts.primary, savedTabIndex);
    for (const card of cards) {
      if (isAccessibleFocusCandidate(card, savedTabIndex)) {
        setRovingTabIndex(card, card === activePrimary ? '0' : '-1');
      }
      for (const el of card.querySelectorAll<HTMLElement>(FOCUSABLE_RAW)) {
        if (!isAccessibleFocusCandidate(el, savedTabIndex)) continue;
        const isActiveMotionControl =
          card === rovingCard
          && el.matches('[data-motion-play], [data-motion-action]')
          && !el.hidden
          && !el.closest('[hidden], [inert]');
        setRovingTabIndex(el, el === activePrimary || isActiveMotionControl ? '0' : '-1');
      }
    }
  };

  const focusCard = (card: HTMLElement, focusOpts: { flashReturned?: boolean; reason?: string } = {}): boolean => {
    if (!card.isConnected) return false;
    const target = primaryFocusOf(card, opts.primary, savedTabIndex);
    if (!target) return false;
    syncRovingTabIndex(card);
    target.focus({ preventScroll: true });
    card.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (focusOpts.flashReturned) {
      flashPlayState(card, 'returned', focusOpts.reason ? { label: focusOpts.reason, announce: true } : undefined);
    }
    return true;
  };

  const setFocusedCard = (
    next: HTMLElement | null,
    relatedTarget?: EventTarget | null,
    focusedEl?: HTMLElement | null,
  ): void => {
    const changedCard = activeCard !== next;
    if (changedCard && activeCard && getPlayState(activeCard) === 'focused') clearPlayState(activeCard);
    activeCard = next;
    if (next) {
      syncRovingTabIndex(next);
      const state = getPlayState(next);
      if (!state || state === 'pressed' || state === 'returned') setPlayState(next, 'focused');
    }
    opts.onFocusCard?.(next, next ? refOf(next) : null, relatedTarget, focusedEl ?? null);
  };

  const clearPressed = (): void => {
    if (pressedCard && getPlayState(pressedCard) === 'pressed') clearPlayState(pressedCard);
    pressedCard = null;
    pressStart = null;
  };

  const cancelPress = (): void => {
    clearTouch();
    clearPressed();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const target = e.target as HTMLElement | null;
    if (!target || isTypingTarget(target)) return;
    if (target.closest('[data-play-arrows="off"], [data-canvas-keys="off"]')) return;
    if (doc.querySelector('dialog[open], [role="menu"], [role="listbox"], .launcher-folder-popover')) return;

    const card = target.closest<HTMLElement>(opts.items);
    if (!card || !gridEl.contains(card)) return;

    // Preserve carousel dot horizontal navigation when focus is on a carousel control.
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && target.closest('.gcar-dots')) return;

    if (e.key === 'Enter') {
      const ref = refOf(card);
      if (ref) rememberGridReturn(scope, ref);
      const nativeControl = target.closest('a[href], button:not([disabled])');
      if (!nativeControl) {
        e.preventDefault();
        if (opts.onOpen) opts.onOpen(card, ref);
        else primaryFocusOf(card, opts.primary, savedTabIndex)?.click();
      }
      return;
    }

    if (e.key === 'Escape') {
      const primary = primaryFocusOf(card, opts.primary, savedTabIndex);
      if (primary && target !== primary) {
        e.preventDefault();
        e.stopPropagation();
        syncRovingTabIndex(card);
        primary.focus({ preventScroll: true });
        flashPlayState(card, 'returned');
        return;
      }
      if (opts.onEscape?.(card, refOf(card))) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (!ARROWS.has(e.key) && e.key !== 'Home' && e.key !== 'End') return;
    const cards = visibleCards();
    if (!cards.length) return;

    let next: HTMLElement | null = null;
    if (e.key === 'Home') next = cards[0] ?? null;
    else if (e.key === 'End') next = cards[cards.length - 1] ?? null;
    else if (hasUsableLayout(cards)) {
      const candidates = cards.filter((item) => item !== card).map((item) => ({ item, r: item.getBoundingClientRect() }));
      next = nearestInDirection(card.getBoundingClientRect(), e.key as ArrowKey, candidates);
    } else {
      next = fallbackGridNeighbor(gridEl, cards, card, e.key as ArrowKey);
    }

    if (!next || next === card) return;
    e.preventDefault();
    focusCard(next);
  };

  const onFocusIn = (e: FocusEvent): void => {
    const target = e.target as HTMLElement | null;
    const card = target?.closest?.<HTMLElement>(opts.items) ?? null;
    if (card && (card === touchCard || target?.closest('[aria-hidden="true"]'))) {
      setFocusedCard(null);
      return;
    }
    setFocusedCard(card && gridEl.contains(card) ? card : null, null, target);
  };

  const onFocusOut = (e: FocusEvent): void => {
    const related = e.relatedTarget as Node | null;
    if (related && gridEl.contains(related)) return;
    setFocusedCard(null, related, null);
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || e.isPrimary === false) return;
    const target = e.target as Element | null;
    clearTouch();
    if (!target || target.closest('[data-gallery-menu], .tile-check, .gcar-dot, [data-motion-play], [data-motion-controls], [data-motion-action]')) return;
    const card = target.closest<HTMLElement>(opts.items);
    if (!card || !gridEl.contains(card)) return;
    clearPressed();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      touchCard = card;
      if (activeCard) setFocusedCard(null);
    }
    pressedCard = card;
    pressStart = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    if (getPlayState(card) !== 'carrying' && getPlayState(card) !== 'busy') {
      setPlayState(card, 'pressed');
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!pressStart || e.pointerId !== pressStart.pointerId) return;
    if (Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > PRESS_SLOP_PX) cancelPress();
  };

  const onClick = (e: MouseEvent): void => {
    const target = e.target as Element | null;
    const card = target?.closest?.<HTMLElement>(opts.items);
    if (!card || !gridEl.contains(card)) return;
    if (target?.closest('[data-gallery-menu], .tile-check, .gcar-dot, [data-motion-play], [data-motion-controls], [data-motion-action]')) return;
    const ref = refOf(card);
    if (ref) rememberGridReturn(scope, ref, { directTouch: card === touchCard && e.detail > 0 });
    clearTouch();
  };

  const MO = (doc.defaultView as (Window & { MutationObserver?: typeof MutationObserver }) | null)?.MutationObserver;
  const mo = typeof MO === 'function' ? new MO(() => syncRovingTabIndex()) : null;
  mo?.observe(gridEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });

  syncRovingTabIndex();

  doc.addEventListener('keydown', clearTouch, true);
  gridEl.addEventListener('keydown', onKeyDown);
  gridEl.addEventListener('focusin', onFocusIn);
  gridEl.addEventListener('focusout', onFocusOut);
  gridEl.addEventListener('pointerdown', onPointerDown);
  gridEl.addEventListener('click', onClick, true);
  doc.addEventListener('pointermove', onPointerMove, { passive: true });
  doc.addEventListener('pointerup', clearPressed, { passive: true });
  doc.addEventListener('pointercancel', cancelPress, { passive: true });
  doc.addEventListener('scroll', cancelPress, { capture: true, passive: true });

  const restoreFocus = (explicitRef?: string | null): HTMLElement | null => {
    const record = explicitRef
      ? { ref: explicitRef, at: Date.now() }
      : consumeGridReturnRecord(scope);
    if (!record) return null;
    const cards = [...gridEl.querySelectorAll<HTMLElement>(opts.items)];
    const match = cards.find((card) => refOf(card) === record.ref && isCardVisible(card)) ?? null;
    if (!match) return null;
    if (record.directTouch) {
      syncRovingTabIndex(match);
      match.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      return null;
    }
    focusCard(match, { flashReturned: true, reason: record.reason });
    return match;
  };

  return {
    restoreFocus,
    focusedCard: () => (activeCard?.isConnected ? activeCard : null),
    focusCard,
    syncRovingTabIndex,
    destroy() {
      mo?.disconnect();
      clearPressed();
      if (activeCard && getPlayState(activeCard) === 'focused') clearPlayState(activeCard);
      activeCard = null;
      rovingCard = null;
      for (const el of managedEls) {
        const orig = savedTabIndex.get(el);
        if (orig === null || orig === undefined) el.removeAttribute('tabindex');
        else el.setAttribute('tabindex', orig);
        el.removeAttribute('data-play-roving');
        savedTabIndex.delete(el);
      }
      managedEls.clear();
      gridEl.removeAttribute('data-play-grid');
      doc.removeEventListener('keydown', clearTouch, true);
      gridEl.removeEventListener('keydown', onKeyDown);
      gridEl.removeEventListener('focusin', onFocusIn);
      gridEl.removeEventListener('focusout', onFocusOut);
      gridEl.removeEventListener('pointerdown', onPointerDown);
      gridEl.removeEventListener('click', onClick, true);
      doc.removeEventListener('pointermove', onPointerMove);
      doc.removeEventListener('pointerup', clearPressed);
      doc.removeEventListener('pointercancel', cancelPress);
      doc.removeEventListener('scroll', cancelPress, true);
    },
  };
}

// ── Conflict-safe touch long-press shortcut ──────────────────────────────────

export interface TouchShortcutOpts {
  /** Selector for target items (e.g. '.gtile'). */
  itemSelector: string;
  /** Hold duration before firing the shortcut (default 450ms). */
  holdMs?: number;
  /** Movement slop in CSS px before cancelling as a scroll or drag (default 10px). */
  slopPx?: number;
  /** Maximum window (ms) to swallow the single trailing synthetic click after activation (default 400ms). */
  swallowWindowMs?: number;
  /** Optional dynamic guard (e.g. suppress when launcher drag owns long-press). */
  isSuppressed?(item: HTMLElement): boolean;
  /** Invoked when a stationary touch hold completes without scrolling or rotating. */
  onActivate(item: HTMLElement, coords: { x: number; y: number }): void;
}

const TOUCH_CONTROL_EXCLUSIONS = 'button, input, textarea, select, [data-gallery-menu], .tile-check, .gcar-dot, [data-motion-play], [data-motion-controls], [data-motion-action]';
const OVERLAY_EXCLUSIONS = '[role="menu"], [role="dialog"], .ctx-menu, .ctx-sheet-host, [data-play-strip]';

/**
 * Optional touch long-press shortcut that never fights scrolling, carousel swipes,
 * multi-touch, or device rotation. Always paired with a visible options button.
 */
export function wireTouchShortcut(hostEl: HTMLElement, opts: TouchShortcutOpts): () => void {
  const doc = hostEl.ownerDocument;
  const win = doc.defaultView;
  const holdMs = opts.holdMs ?? 450;
  const slopPx = opts.slopPx ?? 10;
  const swallowWindowMs = opts.swallowWindowMs ?? 400;

  let timer: ReturnType<typeof setTimeout> | null = null;
  let pointerId: number | null = null;
  let origin: { x: number; y: number } | null = null;
  let heldItem: HTMLElement | null = null;
  let swallowTargetItem: HTMLElement | null = null;
  let swallowTimer: ReturnType<typeof setTimeout> | null = null;

  const clearSwallow = (): void => {
    if (swallowTimer !== null) {
      clearTimeout(swallowTimer);
      swallowTimer = null;
    }
    swallowTargetItem = null;
  };

  const armSwallow = (item: HTMLElement): void => {
    clearSwallow();
    swallowTargetItem = item;
    swallowTimer = setTimeout(clearSwallow, swallowWindowMs);
  };

  const cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (heldItem && getPlayState(heldItem) === 'pressed') clearPlayState(heldItem);
    pointerId = null;
    origin = null;
    heldItem = null;
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (pointerId !== null) {
      // Second touch cancels any pending hold cleanly.
      cancel();
      return;
    }
    if (e.button > 0 || e.isPrimary === false) return;
    const target = e.target as Element | null;
    if (!target || target.closest(TOUCH_CONTROL_EXCLUSIONS)) return;
    const item = target.closest<HTMLElement>(opts.itemSelector);
    if (!item || !hostEl.contains(item) || opts.isSuppressed?.(item)) return;

    clearSwallow();
    pointerId = e.pointerId;
    origin = { x: e.clientX, y: e.clientY };
    heldItem = item;
    setPlayState(item, 'pressed');

    timer = setTimeout(() => {
      const targetItem = heldItem;
      const pos = origin;
      timer = null;
      pointerId = null;
      origin = null;
      heldItem = null;
      if (!targetItem?.isConnected || !pos || opts.isSuppressed?.(targetItem)) return;
      if (getPlayState(targetItem) === 'pressed') clearPlayState(targetItem);
      armSwallow(targetItem);
      playHaptic('tap', { win: win ?? undefined });
      opts.onActivate(targetItem, pos);
    }, holdMs);
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (pointerId === null || e.pointerId !== pointerId || !origin) return;
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > slopPx) cancel();
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (pointerId !== null && e.pointerId === pointerId) cancel();
  };

  const onClickCapture = (e: MouseEvent): void => {
    if (!swallowTargetItem) return;
    // Never swallow keyboard activation (detail === 0) or clicks inside menus/sheets/buttons.
    if (e.detail === 0) return;
    const target = e.target as Element | null;
    if (!target || target.closest(OVERLAY_EXCLUSIONS) || target.closest(TOUCH_CONTROL_EXCLUSIONS)) {
      clearSwallow();
      return;
    }
    const clickedItem = target.closest<HTMLElement>(opts.itemSelector);
    const matchesHeld = clickedItem === swallowTargetItem;
    clearSwallow();
    if (!matchesHeld) return;
    e.preventDefault();
    e.stopPropagation();
  };

  hostEl.addEventListener('pointerdown', onPointerDown);
  hostEl.addEventListener('click', onClickCapture, true);
  doc.addEventListener('pointermove', onPointerMove, { passive: true });
  doc.addEventListener('pointerup', onPointerUp, { passive: true });
  doc.addEventListener('pointercancel', cancel, { passive: true });
  doc.addEventListener('scroll', cancel, { capture: true, passive: true });
  win?.addEventListener('orientationchange', cancel);
  win?.addEventListener('resize', cancel);

  return () => {
    cancel();
    clearSwallow();
    hostEl.removeEventListener('pointerdown', onPointerDown);
    hostEl.removeEventListener('click', onClickCapture, true);
    doc.removeEventListener('pointermove', onPointerMove);
    doc.removeEventListener('pointerup', onPointerUp);
    doc.removeEventListener('pointercancel', cancel);
    doc.removeEventListener('scroll', cancel, true);
    win?.removeEventListener('orientationchange', cancel);
    win?.removeEventListener('resize', cancel);
  };
}

// ── Compact contextual action strip ──────────────────────────────────────────

export interface PlayStripAction {
  label: string;
  keyHint?: string;
  disabled?: boolean;
  run(): void;
}

export interface PlayStripContent {
  name: string;
  status?: string;
  state?: PlayState | null;
  primary: PlayStripAction;
  secondary?: PlayStripAction | null;
}

export interface PlayStripOpts {
  /** Accessible name for the contextual strip region. */
  ariaLabel: string;
  /** 'fixed' docks above the browse footer; 'stage' docks inside a positioned stage. */
  placement?: 'fixed' | 'stage';
  /** Optional storage override for hint visibility persistence (default localStorage). */
  storage?: Storage;
  /** Called when Escape is pressed inside the strip to hand focus back to the item. */
  onEscape?(): void;
  /** Called when Hide hints is pressed so focus does not fall to body. */
  returnFocus?(): void;
  /** Called immediately after Show controls unhides the strip (e.g. to re-check dock obstruction). */
  onShow?(): void;
}

export interface PlayStripHandle {
  readonly el: HTMLElement;
  readonly restoreEl: HTMLButtonElement;
  update(content: PlayStripContent | null): void;
  isHintsHidden(): boolean;
  setHintsHidden(hidden: boolean): void;
  destroy(): void;
}

/**
 * Mount a compact contextual action strip over unused chrome space.
 * Shows item name, primary verb, one secondary action, and Hide hints / Show controls.
 */
export function mountPlayStrip(container: HTMLElement, opts: PlayStripOpts): PlayStripHandle {
  const doc = container.ownerDocument;
  const stageMode = opts.placement === 'stage';

  const strip = doc.createElement('div');
  strip.className = stageMode ? 'play-strip play-strip--stage' : 'play-strip';
  strip.setAttribute('role', 'region');
  strip.setAttribute('aria-label', opts.ariaLabel);
  strip.setAttribute('data-play-strip', '');
  strip.setAttribute('data-export-hide', '');
  strip.setAttribute('data-live-hide', '');
  strip.setAttribute('data-canvas-keys', 'off');
  strip.hidden = true;

  const identity = doc.createElement('span');
  identity.className = 'play-strip__identity';

  const nameEl = doc.createElement('span');
  nameEl.className = 'play-strip__name';
  nameEl.setAttribute('data-play-strip-name', '');

  const statusEl = doc.createElement('span');
  statusEl.className = 'play-strip__status';
  statusEl.setAttribute('data-play-strip-status', '');
  statusEl.hidden = true;

  identity.append(nameEl, statusEl);

  const actionsEl = doc.createElement('div');
  actionsEl.className = 'play-strip__actions';

  const primaryBtn = doc.createElement('button');
  primaryBtn.type = 'button';
  primaryBtn.className = 'play-strip__btn play-strip__btn--primary';
  primaryBtn.setAttribute('data-play-action', 'primary');

  const secondaryBtn = doc.createElement('button');
  secondaryBtn.type = 'button';
  secondaryBtn.className = 'play-strip__btn';
  secondaryBtn.setAttribute('data-play-action', 'secondary');
  secondaryBtn.hidden = true;

  const hideBtn = doc.createElement('button');
  hideBtn.type = 'button';
  hideBtn.className = 'play-strip__btn play-strip__btn--ghost';
  hideBtn.setAttribute('data-play-hide-hints', '');
  hideBtn.textContent = t('Hide hints');

  actionsEl.append(primaryBtn, secondaryBtn, hideBtn);
  strip.append(identity, actionsEl);

  const restoreBtn = doc.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = stageMode ? 'play-strip-restore play-strip-restore--stage' : 'play-strip-restore';
  restoreBtn.setAttribute('data-play-restore-hints', '');
  restoreBtn.setAttribute('data-export-hide', '');
  restoreBtn.setAttribute('data-live-hide', '');
  restoreBtn.setAttribute('data-canvas-keys', 'off');
  restoreBtn.textContent = t('Show controls');
  restoreBtn.hidden = true;

  container.append(strip, restoreBtn);

  let current: PlayStripContent | null = null;
  let hintsHidden = arePlayHintsHidden(opts.storage);

  const renderBtn = (btn: HTMLButtonElement, action: PlayStripAction | null | undefined): void => {
    if (!action) {
      btn.hidden = true;
      btn.disabled = false;
      btn.replaceChildren();
      return;
    }
    btn.hidden = false;
    btn.disabled = Boolean(action.disabled);
    const labelSpan = doc.createElement('span');
    labelSpan.textContent = action.label;
    if (action.keyHint) {
      const cap = doc.createElement('kbd');
      cap.className = 'play-strip__key';
      cap.setAttribute('aria-hidden', 'true');
      cap.textContent = action.keyHint;
      btn.replaceChildren(labelSpan, cap);
    } else {
      btn.replaceChildren(labelSpan);
    }
  };

  const syncVisibility = (): void => {
    const hasContent = current !== null;
    strip.hidden = !hasContent || hintsHidden;
    restoreBtn.hidden = !hasContent || !hintsHidden;
  };

  const update = (content: PlayStripContent | null): void => {
    current = content;
    if (!content) {
      clearPlayState(strip);
      syncVisibility();
      return;
    }
    nameEl.textContent = content.name;
    if (content.status) {
      statusEl.textContent = content.status;
      statusEl.hidden = false;
    } else {
      statusEl.textContent = '';
      statusEl.hidden = true;
    }
    renderBtn(primaryBtn, content.primary);
    renderBtn(secondaryBtn, content.secondary);
    setPlayState(strip, content.state ?? null);
    syncVisibility();
  };

  const setHiddenState = (hidden: boolean): void => {
    hintsHidden = hidden;
    setPlayHintsHidden(hidden, opts.storage);
    syncVisibility();
  };

  const onPrimaryClick = (): void => {
    if (!current || current.primary.disabled) return;
    playHaptic('tap', { win: doc.defaultView ?? undefined });
    current.primary.run();
  };

  const onSecondaryClick = (): void => {
    if (!current?.secondary || current.secondary.disabled) return;
    playHaptic('tap', { win: doc.defaultView ?? undefined });
    current.secondary.run();
  };

  const onHideClick = (): void => {
    // Move focus back before hiding the strip so focusout never drops to body and clears active state.
    opts.returnFocus?.();
    setHiddenState(true);
    safeAnnounce(t('Controls hidden. Choose Show controls to bring them back.'));
  };

  const onRestoreClick = (): void => {
    setHiddenState(false);
    opts.onShow?.();
    if (!strip.hidden) {
      safeAnnounce(t('Controls shown'));
      primaryBtn.focus({ preventScroll: true });
    }
  };

  const onStripKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      opts.onEscape?.();
      return;
    }
    if (!e.metaKey && !e.ctrlKey) e.stopPropagation();
  };

  primaryBtn.addEventListener('click', onPrimaryClick);
  secondaryBtn.addEventListener('click', onSecondaryClick);
  hideBtn.addEventListener('click', onHideClick);
  restoreBtn.addEventListener('click', onRestoreClick);
  strip.addEventListener('keydown', onStripKeyDown);

  return {
    el: strip,
    restoreEl: restoreBtn,
    update,
    isHintsHidden: () => hintsHidden,
    setHintsHidden: setHiddenState,
    destroy() {
      primaryBtn.removeEventListener('click', onPrimaryClick);
      secondaryBtn.removeEventListener('click', onSecondaryClick);
      hideBtn.removeEventListener('click', onHideClick);
      restoreBtn.removeEventListener('click', onRestoreClick);
      strip.removeEventListener('keydown', onStripKeyDown);
      clearPlayState(strip);
      strip.remove();
      restoreBtn.remove();
    },
  };
}
