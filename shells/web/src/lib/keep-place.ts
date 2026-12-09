// SPDX-License-Identifier: MPL-2.0
/**
 * Keep a person's place across a DOM move or an in-place panel rebuild.
 *
 * Moving a live element to a new parent (the edge dock taking a panel, Design's
 * layers list joining the control pane on a fold) keeps its nodes, listeners and
 * state, but the browser drops two things on the way: the focus, and the scroll
 * offsets of everything inside the moved subtree. A half-typed field loses its
 * caret, and a long inspector jumps back to its top.
 *
 * `keepPlace(roots, move)` records both before `move` runs and puts them back
 * after: the focused element (if inside one of the roots) with its text
 * selection, and every scrolled element in the roots.
 *
 * `keepRebuildPlace(container, opts, rebuild)` covers the destructive twin:
 * panels that replace `innerHTML` and remount child controls on an option pick
 * or an asynchronous audit pass (`design-inspector.ts`, `tool-inputs.ts`). On
 * touch browsers a button or pill tap often leaves `document.activeElement` on
 * `<body>`, and intermediate height collapse during `innerHTML` replacement
 * clamps `scrollTop` to zero. Delegated capture listeners remember the last
 * operated control key, restore every ancestor scroller after all synchronous
 * sub-mounts finish, and adjust `scrollTop` by any vertical shift of that
 * control so the row under the user's pointer or thumb stays put.
 */

interface ScrollMark { el: Element; top: number; left: number }

export interface RebuildPlaceOptions {
  /** Primary scroller when already known; otherwise discovered from ancestors. */
  scrollContainer?: Element | null;
  /** Clear remembered anchor and skip scroll restoration on a fresh mount or scope switch. */
  resetScroll?: boolean;
  /** Set false to keep scroll offsets without pinning a previous control across targets. */
  anchor?: boolean;
}

interface RebuildTracker {
  selectors: string[];
  at: number;
  rebuilding: number;
  seq: number;
}

const INTERACTION_TTL_MS = 3000;
const KNOWN_SCROLLERS = '.fc-insp-scroll, .lp-scroll, .sidebar-body, .embed-editor-form';
const DIRECT_ATTRS = [
  'data-toggle-id',
  'data-input-id',
  'data-doc',
  'data-doc-voice',
  'data-fld',
  'data-nf',
  'data-head',
  'data-act',
  'data-arr',
  'data-dm',
  'data-mp',
  'data-emoji-set',
  'data-emoji-protect',
  'data-token-section',
] as const;
const SINGLETON_SLOTS = [
  '[data-emoji-fx-group]',
  '[data-emoji-slot]',
  '[data-token-context]',
  '[data-partner-kit-row]',
  '[data-composed-inspector]',
  '[data-tool-settings]',
] as const;
const CHILD_CONTROL_QUERY = [
  '.fc-seg[data-seg]',
  '[data-badge-select]',
  '[data-color-field]',
  '[data-toggle-id]',
  '[data-input-id]',
  '[data-doc]',
  '[data-doc-voice]',
  '[data-fld]',
  '[data-nf]',
  '[data-act]',
].join(', ');

const trackers = new WeakMap<Element, RebuildTracker>();

const cssEsc = (s: string): string =>
  typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(s)
    : s.replace(/["\\]/g, '\\$&');

function asElement(target: EventTarget | null): Element | null {
  if (!target || typeof target !== 'object' || !('nodeType' in target)) return null;
  const node = target as Node;
  return node.nodeType === 1 ? (node as Element) : node.parentElement;
}

function querySafe(root: ParentNode, selector: string): Element | null {
  try { return root.querySelector(selector); } catch { return null; }
}

/** Stable selectors inside `container` identifying the control or group around `node`. */
export function anchorSelectorsOf(container: Element, node: Element | null): string[] {
  if (!node || node === container || !container.contains(node)) return [];
  const out: string[] = [];
  const push = (sel: string): void => { if (!out.includes(sel)) out.push(sel); };

  const seg = node.closest<HTMLElement>('.fc-seg[data-seg]');
  if (seg && container.contains(seg) && seg.dataset.seg) {
    push(`.fc-seg[data-seg="${cssEsc(seg.dataset.seg)}"]`);
  }

  const badge = node.closest<HTMLElement>('[data-badge-select]');
  if (badge && container.contains(badge) && badge.dataset.badgeSelect) {
    const id = cssEsc(badge.dataset.badgeSelect);
    const bv = node.closest<HTMLElement>('[data-badge-value]');
    if (bv && badge.contains(bv) && bv.dataset.badgeValue != null) {
      push(`[data-badge-select="${id}"] [data-badge-value="${cssEsc(bv.dataset.badgeValue)}"]`);
    }
    push(`[data-badge-select="${id}"]`);
  }

  const vecNum = node.closest<HTMLElement>('.vec-num[data-vec-field]');
  const vecWrap = vecNum?.closest<HTMLElement>('.vector-input[data-input-id]');
  if (vecNum && vecWrap && container.contains(vecWrap) && vecWrap.dataset.inputId && vecNum.dataset.vecField) {
    push(`.vector-input[data-input-id="${cssEsc(vecWrap.dataset.inputId)}"] .vec-num[data-vec-field="${cssEsc(vecNum.dataset.vecField)}"]`);
  }

  const bf = node.closest<HTMLElement>('[data-field-id]');
  if (bf && container.contains(bf) && bf.dataset.fieldId) {
    push(`[data-field-id="${cssEsc(bf.dataset.fieldId)}"]`);
  }

  const bItem = node.closest<HTMLElement>('.block-item');
  const bWrap = bItem?.closest<HTMLElement>('.blocks-input[data-input-id]');
  if (bItem && bWrap && container.contains(bWrap) && bWrap.dataset.inputId) {
    const bid = cssEsc(bWrap.dataset.inputId);
    if (bItem.dataset.blockKey) push(`.blocks-input[data-input-id="${bid}"] .block-item[data-block-key="${cssEsc(bItem.dataset.blockKey)}"]`);
    if (bItem.dataset.blockIndex) push(`.blocks-input[data-input-id="${bid}"] .block-item[data-block-index="${cssEsc(bItem.dataset.blockIndex)}"]`);
  }

  const cf = node.closest<HTMLElement>('[data-color-field]');
  if (cf && container.contains(cf) && cf.dataset.colorField) {
    push(`[data-color-field="${cssEsc(cf.dataset.colorField)}"]`);
  }

  for (const attr of DIRECT_ATTRS) {
    const hit = node.closest<HTMLElement>(`[${attr}]`);
    if (hit && container.contains(hit)) {
      const val = hit.getAttribute(attr);
      if (val) push(`[${attr}="${cssEsc(val)}"]`);
    }
  }

  for (const slotSel of SINGLETON_SLOTS) {
    const slot = node.closest(slotSel);
    if (slot && container.contains(slot)) push(slotSel);
  }

  if (!out.length) {
    const row = node.closest<HTMLElement>('.input-row, .fc-row, .lp-row');
    if (row && container.contains(row)) {
      const child = row.querySelector<HTMLElement>(CHILD_CONTROL_QUERY);
      if (child) return anchorSelectorsOf(container, child);
    }
  }
  return out;
}

function ensureTracker(container: Element): RebuildTracker {
  let state = trackers.get(container);
  if (state) return state;
  state = { selectors: [], at: 0, rebuilding: 0, seq: 0 };
  trackers.set(container, state);
  const onInteract = (ev: Event): void => {
    if (state!.rebuilding > 0) return;
    noteRebuildInteraction(container, ev.target);
  };
  for (const evt of ['pointerdown', 'touchstart', 'click', 'change', 'input', 'keydown', 'focusin'] as const) {
    container.addEventListener(evt, onInteract, true);
  }
  return state;
}

/** Record an interaction target inside `container` so an upcoming rebuild pins that control. */
export function noteRebuildInteraction(container: Element, target: EventTarget | null): void {
  const state = ensureTracker(container);
  const el = asElement(target);
  if (!el || el === container || !container.contains(el)) return;
  const found = anchorSelectorsOf(container, el);
  if (found.length) {
    state.selectors = found;
    state.at = Date.now();
  }
}

function isScrollCandidate(el: Element): boolean {
  if (el.scrollTop !== 0 || el.scrollLeft !== 0) return true;
  if (typeof el.matches === 'function' && el.matches(KNOWN_SCROLLERS)) return true;
  const view = el.ownerDocument?.defaultView;
  if (view && typeof view.getComputedStyle === 'function') {
    const oy = view.getComputedStyle(el).overflowY;
    return oy === 'auto' || oy === 'scroll' || oy === 'overlay';
  }
  return el.clientHeight > 0 && el.scrollHeight > el.clientHeight;
}

function collectScrollers(container: Element, explicit?: Element | null): { marks: ScrollMark[]; primary: Element | null } {
  const marks: ScrollMark[] = [];
  const seen = new Set<Element>();
  const add = (el: Element): void => {
    if (seen.has(el)) return;
    seen.add(el);
    marks.push({ el, top: el.scrollTop, left: el.scrollLeft });
  };
  if (explicit) add(explicit);
  let primary: Element | null = explicit ?? null;
  let cur: Element | null = container;
  while (cur && cur.tagName !== 'BODY' && cur.tagName !== 'HTML') {
    if (cur === explicit || isScrollCandidate(cur)) {
      add(cur);
      if (!primary) primary = cur;
    }
    cur = cur.parentElement;
  }
  if (!primary) {
    primary = container.parentElement && container.parentElement.tagName !== 'BODY'
      ? container.parentElement
      : container;
    add(primary);
  }
  return { marks, primary };
}

function measureAnchorTop(el: Element | null, container: Element): number | null {
  let cur: Element | null = el;
  while (cur && cur !== container && container.contains(cur)) {
    if (typeof cur.getClientRects === 'function' && cur.getClientRects().length > 0) {
      return cur.getBoundingClientRect().top;
    }
    cur = cur.parentElement;
  }
  return null;
}

function activeSelectors(container: Element, state: RebuildTracker): string[] {
  const out: string[] = [];
  if (state.selectors.length && Date.now() - state.at <= INTERACTION_TTL_MS) {
    out.push(...state.selectors);
  }
  const active = container.ownerDocument?.activeElement ?? null;
  if (active && active !== container && container.contains(active)) {
    for (const sel of anchorSelectorsOf(container, active)) {
      if (!out.includes(sel)) out.push(sel);
    }
  }
  return out;
}

/**
 * Run `rebuild` (an `innerHTML` rewrite plus its synchronous child mounts) while
 * preserving ancestor scroll positions and keeping the operated control at the
 * same vertical screen coordinate when rows above open or close.
 */
export function keepRebuildPlace<T>(
  container: Element,
  opts: RebuildPlaceOptions,
  rebuild: () => T,
): T {
  const state = ensureTracker(container);
  const seq = ++state.seq;
  if (opts.resetScroll) {
    state.selectors = [];
    state.at = 0;
    state.rebuilding++;
    try { return rebuild(); } finally { state.rebuilding--; }
  }
  if (opts.anchor === false) {
    state.selectors = [];
    state.at = 0;
  }
  const { marks, primary } = collectScrollers(container, opts.scrollContainer);
  const candidates = opts.anchor === false ? [] : activeSelectors(container, state);
  const snapshots: Array<{ sel: string; top: number }> = [];
  for (const sel of candidates) {
    const top = measureAnchorTop(querySafe(container, sel), container);
    if (top !== null) snapshots.push({ sel, top });
  }
  state.rebuilding++;
  let result: T;
  try {
    result = rebuild();
  } finally {
    state.rebuilding--;
  }
  const restore = (): void => {
    for (const m of marks) {
      if (m.el !== container && !m.el.contains(container)) continue;
      m.el.scrollTop = m.top;
      m.el.scrollLeft = m.left;
    }
    if (primary && (primary === container || primary.contains(container))) {
      for (const snap of snapshots) {
        const afterTop = measureAnchorTop(querySafe(container, snap.sel), container);
        if (afterTop === null) continue;
        const delta = afterTop - snap.top;
        if (Math.abs(delta) > 0.5) primary.scrollTop = Math.max(0, primary.scrollTop + delta);
        break;
      }
    }
  };
  restore();
  // Post-rebuild enhancers (input notices and MutationObserver label action buttons)
  // populate row chrome in the same turn and in the end-of-task microtask checkpoint,
  // before the browser paints. Re-apply once they settle unless caller code scrolled.
  if (typeof queueMicrotask === 'function' && (marks.length || snapshots.length)) {
    const settled = marks.map((m) => ({ el: m.el, top: m.el.scrollTop, left: m.el.scrollLeft }));
    queueMicrotask(() => {
      if (state.seq !== seq || state.rebuilding > 0 || !container.isConnected) return;
      if (settled.some((s) => s.el.scrollTop !== s.top || s.el.scrollLeft !== s.left)) return;
      restore();
    });
  }
  return result;
}

/** A text control whose caret can be read and set. */
function selectable(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  // Read by tag name rather than instanceof, so a test realm without the DOM
  // constructors on its globals reads the same.
  if (!el) return false;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT') return false;
  // Only these input types have a readable selection; the others throw on access.
  return /^(?:text|search|url|tel|password|email|)$/.test((el as HTMLInputElement).type);
}

/** Every element under `root` (and `root` itself) that is scrolled away from the origin. */
function scrolled(root: Element, out: ScrollMark[]): void {
  if (root.scrollTop || root.scrollLeft) out.push({ el: root, top: root.scrollTop, left: root.scrollLeft });
  for (const el of root.querySelectorAll('*')) {
    if (el.scrollTop || el.scrollLeft) out.push({ el, top: el.scrollTop, left: el.scrollLeft });
  }
}

/**
 * Run `move`, then restore the focus, the caret and the scroll offsets that would
 * otherwise be lost inside `roots`. Returns whatever `move` returns.
 */
export function keepPlace<T>(roots: Iterable<Element | null | undefined>, move: () => T): T {
  const list = [...roots].filter((r): r is Element => !!r);
  if (!list.length || typeof document === 'undefined') return move();
  const active = document.activeElement;
  const focusInside = active && active !== document.body && list.some((r) => r === active || r.contains(active)) ? active as HTMLElement : null;
  let selection: { start: number | null; end: number | null; dir: 'forward' | 'backward' | 'none' | null } | null = null;
  if (selectable(focusInside)) {
    try { selection = { start: focusInside.selectionStart, end: focusInside.selectionEnd, dir: focusInside.selectionDirection }; } catch { selection = null; }
  }
  const marks: ScrollMark[] = [];
  for (const root of list) scrolled(root, marks);
  const result = move();
  for (const m of marks) {
    if (!m.el.isConnected) continue;
    m.el.scrollTop = m.top;
    m.el.scrollLeft = m.left;
  }
  if (focusInside?.isConnected && document.activeElement !== focusInside) {
    focusInside.focus({ preventScroll: true });
    if (selection && selectable(focusInside) && selection.start !== null && selection.end !== null) {
      try { focusInside.setSelectionRange(selection.start, selection.end, selection.dir ?? undefined); } catch { /* a type with no selection */ }
    }
  }
  return result;
}
