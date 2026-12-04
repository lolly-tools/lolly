// SPDX-License-Identifier: MPL-2.0
/**
 * Design's inputs on a phone: a bottom-anchored sheet rising from above the compact
 * action bar, holding the inspector and the layers list as two tabs.
 *
 * Uses lib/mobile-sheet.ts with `anchor: 'bottom'` and dedicated `--dpp-*` hooks so the
 * top-anchored `.tool-layout[data-sheet]` rules in parts/tool.css never collide. When at
 * `peek` the sheet is closed (`--dpp-sheet-h: 0px`) so there is no duplicate tab strip
 * over the canvas; tapping Inspect or Layer/Page in `.design-compact-actions` opens the
 * sheet to `half`, and dragging or tapping `.dpp-sheet-grip` steps between `full`,
 * `half` and `peek`.
 *
 * The inspector's and the navigator's own live elements move in, as they move into the
 * control pane on a fold (views/design-split.ts), and move back out when the window
 * leaves the phone layout. Nothing is rebuilt, so a scrolled list, a focused field and
 * its caret survive (lib/keep-place.ts).
 */
import '../styles/parts/color-field.css';
import { t } from '../i18n.ts';
import { icon as uiIcon } from '../lib/icons.ts';
import { keepPlace } from '../lib/keep-place.ts';
import { setupMobileSheet, type MobileSheetHandle, type SheetState } from '../lib/mobile-sheet.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';

export type PhoneTab = 'inspect' | 'layers';

export interface DesignPhonePanelOptions {
  /** The view's `.tool-layout`: carries the sheet's `--dpp-*` CSS hooks. */
  layout: HTMLElement;
  /** The navigator's live `<aside>`, moved in for the panel's life. The inspector comes
   *  through `host`, from its own controller (design-inspector-float.ts `enterPhone`). */
  navigatorEl: HTMLElement;
  /** The person chose a tab, or dragged or tapped the panel open or shut. */
  onChange(state: { tab: PhoneTab; open: boolean }): void;
  /** The reserved canvas band height changed (see `bandHeight`). */
  onBand(): void;
}

export interface DesignPhonePanelHandle {
  el: HTMLElement;
  grip: HTMLButtonElement;
  /** Put the inspector's column in the panel (the first of the two tabs). */
  host(inspectorEl: HTMLElement): void;
  /** Show a tab, opening the panel to half when closed at peek. */
  show(tab: PhoneTab, opts?: { focus?: boolean }): void;
  /** Collapse back to peek (closed). */
  collapse(opts?: { focus?: boolean }): void;
  isOpen(): boolean;
  tab(): PhoneTab;
  /**
   * Height in px reserved at the bottom of the stage above `.design-compact-actions`
   * while open (0 when closed at peek). At full the band stays where half left off,
   * because the canvas sits behind the full sheet.
   */
  bandHeight(): number;
  /** Refresh the selection's name in the head strip. */
  sync(): void;
  destroy(): void;
}

const NAMES = ['inspect', 'layers'] as const;
let panels = 0;

export function mountDesignPhonePanel(opts: DesignPhonePanelOptions): DesignPhonePanelHandle {
  const { layout, navigatorEl } = opts;
  const doc = layout.ownerDocument;
  const id = `design-phone-panel-${++panels}`;

  const el = doc.createElement('section');
  el.className = 'design-phone-panel';
  el.id = id;
  el.setAttribute('aria-label', t('Editing panel'));
  el.setAttribute('data-export-hide', '');
  el.setAttribute('data-live-hide', '');
  el.setAttribute('data-canvas-keys', 'off');

  // The head strip sits at the top of the bottom sheet and acts as a wide drag handle
  // (the driver's guard lets a press on a tab or the close button through as a tap).
  const head = doc.createElement('div');
  head.className = 'dpp-head';
  const tabs = doc.createElement('div');
  tabs.className = 'lp-rail dpp-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', t('Editing panel'));
  const nameEl = doc.createElement('span');
  nameEl.className = 'dpp-name';
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'dpp-close';
  closeBtn.setAttribute('aria-label', t('Close'));
  const Parser = doc.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (Parser) {
    const svg = new Parser().parseFromString(uiIcon('chevronDown', { size: 18 }), 'image/svg+xml').documentElement;
    if (svg?.tagName.toLowerCase() === 'svg') closeBtn.append(doc.importNode(svg, true));
  }
  closeBtn.addEventListener('click', () => {
    collapse({ focus: true });
    opts.onChange({ tab: current, open: false });
  });
  head.append(tabs, nameEl, closeBtn);

  const body = doc.createElement('div');
  body.className = 'dpp-body';
  body.setAttribute('role', 'tabpanel');
  el.append(head, body);

  const tabBtn: Record<PhoneTab, HTMLButtonElement> = {} as Record<PhoneTab, HTMLButtonElement>;
  for (const name of NAMES) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.id = `${id}-${name}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', id);
    b.dataset.tab = name;
    b.textContent = name === 'inspect' ? t('Inspect') : t('Layer/Page');
    b.addEventListener('click', () => {
      if (current === name && isOpen()) return;
      opts.onChange({ tab: name, open: true });
    });
    tabBtn[name] = b;
    tabs.append(b);
  }
  tabs.addEventListener('keydown', (e) => {
    const at = NAMES.indexOf((doc.activeElement as HTMLElement | null)?.dataset.tab as PhoneTab);
    if (at < 0) return;
    const next = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (at + 1) % NAMES.length
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (at + NAMES.length - 1) % NAMES.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? NAMES.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    tabBtn[NAMES[next]!].focus();
    tabBtn[NAMES[next]!].click();
  });

  // Dedicated grip on the sheet's top free edge, outside the panel's overflow clip.
  const grip = doc.createElement('button');
  grip.type = 'button';
  grip.className = 'dpp-sheet-grip';
  grip.setAttribute('aria-label', t('Drag to resize controls, tap to expand'));
  grip.setAttribute('aria-controls', id);
  grip.setAttribute('data-export-hide', '');
  grip.setAttribute('data-live-hide', '');
  grip.setAttribute('data-canvas-keys', 'off');

  // Where the navigator came from (the stage), so the list goes back on teardown.
  const home = { parent: navigatorEl.parentElement, next: navigatorEl.nextSibling };
  keepPlace([navigatorEl], () => { body.append(navigatorEl); });
  // A still box sized to the half stop: the stylesheet's own answer to the bottom band
  // height, read without waiting for a settle animation.
  const probe = doc.createElement('div');
  probe.className = 'dpp-probe';
  probe.setAttribute('aria-hidden', 'true');
  layout.append(el, grip, probe);

  let current: PhoneTab = 'inspect';
  let snap: SheetState = 'peek';
  let band = 0;
  let bandTimer = 0;
  let invoker: HTMLElement | null = null;
  let destroyed = false;
  let quiet = false;

  const isOpen = (): boolean => snap !== 'peek';
  const bandFor = (s: SheetState): number => (s === 'peek' ? 0 : Math.round(probe.getBoundingClientRect().height));
  // Growing the bottom reserve moves now so the canvas frames above the rising sheet.
  // Shrinking waits for the sheet to slide down so the canvas never jumps beneath.
  const setBand = (next: number): void => {
    if (bandTimer) { clearTimeout(bandTimer); bandTimer = 0; }
    if (next === band) return;
    if (next > band || !band) { band = next; opts.onBand(); return; }
    bandTimer = window.setTimeout(() => { bandTimer = 0; if (!destroyed) { band = next; opts.onBand(); } }, prefersReducedMotion() ? 0 : 360);
  };

  const paintTabs = (): void => {
    for (const name of NAMES) {
      const on = name === current;
      tabBtn[name].setAttribute('aria-selected', String(on));
      tabBtn[name].tabIndex = on ? 0 : -1;
    }
    body.setAttribute('aria-labelledby', tabBtn[current].id);
    el.dataset.tab = current;
  };

  const sheet: MobileSheetHandle = setupMobileSheet(layout, el, grip, {
    anchor: 'bottom',
    initial: 'peek',
    names: {
      heightVar: '--dpp-sheet-h',
      stateAttr: 'data-dpp-sheet',
      peekVar: '--dpp-peek-h',
      draggingClass: 'is-dpp-sheet-dragging',
      headerSel: '.dpp-head',
    },
    onChange: (s) => {
      if (!s || destroyed) return;
      const was = snap;
      snap = s;
      el.dataset.snap = s;
      setBand(bandFor(s === 'full' ? 'half' : s));
      if (!quiet && (was === 'peek') !== (s === 'peek')) opts.onChange({ tab: current, open: s !== 'peek' });
    },
  });
  el.dataset.snap = snap;
  paintTabs();

  let titleEl: HTMLElement | null = null;
  const sync = (): void => {
    const name = (titleEl?.textContent ?? '').trim();
    if (nameEl.textContent !== name) nameEl.textContent = name;
    sheet.refresh();
  };
  const titleWatch = typeof MutationObserver === 'function' ? new MutationObserver(sync) : null;
  const host = (inspectorEl: HTMLElement): void => {
    if (destroyed) return;
    if (inspectorEl.parentElement !== body) keepPlace([inspectorEl], () => { body.prepend(inspectorEl); });
    const next = inspectorEl.querySelector<HTMLElement>('.fc-insp-coltitle');
    if (next !== titleEl) {
      titleWatch?.disconnect();
      titleEl = next;
      if (titleEl) titleWatch?.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
    sync();
  };

  // Escape collapses the sheet back to peek and restores focus. An inner surface
  // (dialog, colour popover, menu) closes first when open.
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented || !isOpen() || destroyed) return;
    if (doc.querySelector('dialog[open], .color-popover:not([hidden]), .fc-popover, .fc-panel, .dtb-menu')) return;
    e.preventDefault();
    e.stopPropagation();
    collapse({ focus: true });
    opts.onChange({ tab: current, open: false });
  };
  doc.addEventListener('keydown', onKey);

  function show(tab: PhoneTab, o: { focus?: boolean } = {}): void {
    if (destroyed) return;
    const opening = !isOpen();
    if (tab !== current) { current = tab; paintTabs(); }
    if (opening) {
      const active = doc.activeElement as HTMLElement | null;
      invoker = active && !el.contains(active) ? active : null;
      quiet = true;
      try { sheet.setState('half'); } finally { quiet = false; }
    }
    sync();
    if (o.focus) tabBtn[current].focus({ preventScroll: true });
  }

  function collapse(o: { focus?: boolean } = {}): void {
    if (destroyed || !isOpen()) return;
    const hadFocus = el.contains(doc.activeElement) || doc.activeElement === grip;
    quiet = true;
    try { sheet.setState('peek'); } finally { quiet = false; }
    if (!o.focus && !hadFocus) return;
    const fallback = layout.querySelector<HTMLElement>('.design-compact-actions button:not([hidden])');
    const back = invoker?.isConnected && !invoker.closest('[hidden]') ? invoker : fallback;
    invoker = null;
    back?.focus({ preventScroll: true });
  }

  return {
    el, grip, host, show, collapse, isOpen,
    tab: () => current,
    bandHeight: () => band,
    sync,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      if (bandTimer) clearTimeout(bandTimer);
      doc.removeEventListener('keydown', onKey);
      titleWatch?.disconnect();
      sheet.teardown();
      if (navigatorEl.parentElement === body && home.parent) {
        keepPlace([navigatorEl], () => {
          try { home.parent!.insertBefore(navigatorEl, home.next && home.next.parentNode === home.parent ? home.next : null); } catch { navigatorEl.remove(); }
        });
      }
      el.remove();
      grip.remove();
      probe.remove();
    },
  };
}
