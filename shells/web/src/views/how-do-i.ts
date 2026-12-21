// SPDX-License-Identifier: MPL-2.0
/**
 * "How do I" local command finder (Plan 424).
 *
 * Accepts local plain-English phrases (for example "make this fit", "change
 * colour", "replace photo") without any language model or network call. Shows
 * the matching command, its plain-language effect, a way to highlight the live
 * control on screen, and an honest reason whenever prerequisites are not met.
 * Always respects active text inputs so typing never fires command shortcuts.
 */

import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import {
  matchesShortcutEvent,
  type ActionContext,
  type ActionMatch,
  type ActionRecord,
  type ActionRegistry,
  type ActionRunResult,
  type CanvasPositionSnapshot,
} from '../lib/action-registry.ts';
import { flashPlayState } from '../lib/shell-play.ts';
import { isTypingTarget } from '../lib/typing-target.ts';

export interface HowDoIOpts {
  stageEl: HTMLElement;
  registry: ActionRegistry;
  getContext(): ActionContext;
  /** Optional custom resolver to locate a command's live control in the DOM. */
  locateControl?(record: ActionRecord): HTMLElement | null;
  /** Optional callback invoked when a control is highlighted. */
  onHighlight?(el: HTMLElement, record: ActionRecord): void;
  /** Optional callback invoked when a command runs from How do I. */
  onExecuted?(record: ActionRecord, result: ActionRunResult): void;
  onOpen?(): void;
  onClose?(): void;
  /** Fallback focus target if the original opener became hidden or disconnected. */
  fallbackFocus?(): HTMLElement | null;
  /** Listen for the shared How do I shortcut (Alt+/) when not typing in a field (default true). */
  enableShortcut?: boolean;
}

export interface HowDoIHandle {
  readonly el: HTMLElement;
  isOpen(): boolean;
  open(returnFocusEl?: HTMLElement | null, initialQuery?: string): void;
  close(restoreFocus?: boolean): void;
  search(query: string): readonly ActionMatch[];
  highlightAction(id: string): boolean;
  destroy(): void;
}

const SUGGESTION_PHRASES: readonly string[] = [
  'make this fit',
  'change colour',
  'replace photo',
  'try variations',
];

const HIGHLIGHT_MS = 1800;

function safeAnnounce(message: string): void {
  if (typeof globalThis.requestAnimationFrame === 'function') announce(message);
}

function isActiveTextInput(target: Element | null, doc: Document): boolean {
  if (isTypingTarget(target) || isTypingTarget(doc.activeElement)) return true;
  if (target?.closest?.('[contenteditable]:not([contenteditable="false"])')) return true;
  if (doc.activeElement?.closest?.('[contenteditable]:not([contenteditable="false"])')) return true;
  return false;
}

export function mountHowDoI(opts: HowDoIOpts): HowDoIHandle {
  const doc = opts.stageEl.ownerDocument;
  const enableShortcut = opts.enableShortcut !== false;

  let openState = false;
  let returnFocusEl: HTMLElement | null = null;
  let savedCanvasPos: CanvasPositionSnapshot | null = null;
  let currentMatches: readonly ActionMatch[] = [];
  let highlightTimer: ReturnType<typeof setTimeout> | null = null;
  let highlightedEl: HTMLElement | null = null;
  let destroyed = false;

  const root = doc.createElement('section');
  root.className = 'ctx-hdi surface--frosted';
  root.hidden = true;
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', t('How do I'));
  root.setAttribute('data-how-do-i', '');
  root.setAttribute('data-export-hide', '');
  root.setAttribute('data-live-hide', '');
  root.setAttribute('data-canvas-keys', 'off');

  // Header
  const head = doc.createElement('div');
  head.className = 'ctx-hdi__head';
  const heading = doc.createElement('h3');
  heading.className = 'ctx-hdi__title';
  heading.textContent = t('How do I');
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ctx-btn ctx-btn--ghost';
  closeBtn.setAttribute('data-hdi-close', '');
  closeBtn.setAttribute('aria-label', t('Close How do I'));
  closeBtn.textContent = t('Close');
  head.append(heading, closeBtn);

  // Input row
  const fieldWrap = doc.createElement('div');
  fieldWrap.className = 'ctx-hdi__field';
  const input = doc.createElement('input');
  input.type = 'search';
  input.className = 'ctx-hdi__input field-input';
  input.setAttribute('data-hdi-input', '');
  input.setAttribute('aria-label', t('Describe what you want to do'));
  input.placeholder = t('Try "make this fit", "change colour", or "replace photo"');
  input.autocomplete = 'off';
  input.spellcheck = false;
  fieldWrap.appendChild(input);

  // Quick starter phrases (shown when query is empty)
  const startersEl = doc.createElement('div');
  startersEl.className = 'ctx-hdi__starters';
  startersEl.setAttribute('data-hdi-starters', '');
  for (const phrase of SUGGESTION_PHRASES) {
    const chip = doc.createElement('button');
    chip.type = 'button';
    chip.className = 'ctx-btn ctx-hdi__chip';
    chip.setAttribute('data-hdi-suggestion', phrase);
    chip.textContent = t(phrase);
    chip.addEventListener('click', () => {
      input.value = phrase;
      renderResults(phrase);
      input.focus({ preventScroll: true });
    });
    startersEl.appendChild(chip);
  }

  // Results list
  const listEl = doc.createElement('div');
  listEl.className = 'ctx-hdi__results';
  listEl.setAttribute('role', 'list');
  listEl.setAttribute('data-hdi-results', '');

  const statusEl = doc.createElement('p');
  statusEl.className = 'ctx-hdi__status';
  statusEl.setAttribute('data-hdi-status', '');
  statusEl.setAttribute('aria-live', 'polite');

  root.append(head, fieldWrap, startersEl, listEl, statusEl);
  opts.stageEl.appendChild(root);

  const clearHighlight = (): void => {
    if (highlightTimer !== null) {
      clearTimeout(highlightTimer);
      highlightTimer = null;
    }
    if (highlightedEl) {
      highlightedEl.removeAttribute('data-ctx-highlight');
      highlightedEl = null;
    }
  };

  const isElementVisible = (el: HTMLElement | null): el is HTMLElement =>
    Boolean(el?.isConnected && !el.hidden && !el.closest('[hidden]'));

  const resolveControlEl = (record: ActionRecord): HTMLElement | null => {
    const custom = opts.locateControl?.(record);
    if (isElementVisible(custom ?? null)) return custom!;
    if (!record.controlSelector) return null;
    const inStage = opts.stageEl.querySelector<HTMLElement>(record.controlSelector);
    if (isElementVisible(inStage)) return inStage;
    const inDoc = doc.querySelector<HTMLElement>(record.controlSelector);
    return isElementVisible(inDoc) ? inDoc : null;
  };

  const highlightAction = (id: string): boolean => {
    const record = opts.registry.get(id);
    if (!record) return false;
    const ctx = opts.getContext();
    const controlEl = resolveControlEl(record);
    if (controlEl) {
      clearHighlight();
      highlightedEl = controlEl;
      controlEl.setAttribute('data-ctx-highlight', '1');
      controlEl.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      flashPlayState(controlEl, 'returned', { durationMs: HIGHLIGHT_MS });
      highlightTimer = setTimeout(() => {
        clearHighlight();
      }, HIGHLIGHT_MS);
      opts.onHighlight?.(controlEl, record);
      const label = record.label;
      statusEl.textContent = t('Highlighted "{name}".', { name: label });
      safeAnnounce(statusEl.textContent);
      return true;
    }
    if (ctx.commands.revealControl?.(id)) {
      statusEl.textContent = t('Highlighted "{name}".', { name: record.label });
      safeAnnounce(statusEl.textContent);
      return true;
    }
    const availability = record.availability(ctx);
    statusEl.textContent = availability.available
      ? t('"{name}" is in More controls.', { name: record.label })
      : availability.reason;
    safeAnnounce(statusEl.textContent);
    return false;
  };

  const search = (query: string): readonly ActionMatch[] => {
    const ctx = opts.getContext();
    return opts.registry.matchQuery(query, ctx, 6);
  };

  const renderResults = (query: string): void => {
    const trimmed = query.trim();
    listEl.textContent = '';
    startersEl.hidden = trimmed.length > 0;

    if (!trimmed) {
      currentMatches = [];
      statusEl.textContent = t('Type what you want to do. Works offline without a model.');
      return;
    }

    currentMatches = search(trimmed);
    if (!currentMatches.length) {
      statusEl.textContent = t('No matching command for "{query}". Try words like fit, colour, photo, crop, or undo.', {
        query: trimmed,
      });
      return;
    }

    statusEl.textContent = t('{count} matching command(s).', { count: String(currentMatches.length) });

    for (const match of currentMatches) {
      const { record, availability } = match;
      const row = doc.createElement('div');
      row.className = 'ctx-hdi__row';
      row.setAttribute('role', 'listitem');
      row.setAttribute('data-hdi-item', record.id);
      if (!availability.available) row.setAttribute('data-hdi-unavailable', '1');

      const info = doc.createElement('div');
      info.className = 'ctx-hdi__info';

      const titleLine = doc.createElement('div');
      titleLine.className = 'ctx-hdi__row-head';

      const nameEl = doc.createElement('span');
      nameEl.className = 'ctx-hdi__name';
      nameEl.textContent = record.label;
      titleLine.appendChild(nameEl);

      if (record.shortcut) {
        const keyEl = doc.createElement('kbd');
        keyEl.className = 'ctx-hdi__kbd';
        keyEl.textContent = record.shortcut;
        titleLine.appendChild(keyEl);
      }

      const effectEl = doc.createElement('p');
      effectEl.className = 'ctx-hdi__effect';
      effectEl.setAttribute('data-hdi-effect', record.id);
      effectEl.textContent = record.effect;

      info.append(titleLine, effectEl);

      if (!availability.available) {
        const reasonEl = doc.createElement('p');
        reasonEl.className = 'ctx-hdi__reason';
        reasonEl.setAttribute('data-hdi-reason', record.id);
        reasonEl.textContent = availability.reason;
        info.appendChild(reasonEl);
      } else if (availability.warning) {
        const warnEl = doc.createElement('p');
        warnEl.className = 'ctx-hdi__warning';
        warnEl.setAttribute('data-hdi-warning', record.id);
        warnEl.textContent = availability.warning;
        info.appendChild(warnEl);
      }

      const actions = doc.createElement('div');
      actions.className = 'ctx-hdi__actions';

      const highlightBtn = doc.createElement('button');
      highlightBtn.type = 'button';
      highlightBtn.className = 'ctx-btn ctx-btn--ghost';
      highlightBtn.setAttribute('data-hdi-highlight', record.id);
      highlightBtn.textContent = t('Highlight control');
      highlightBtn.addEventListener('click', () => {
        highlightAction(record.id);
      });

      const runBtn = doc.createElement('button');
      runBtn.type = 'button';
      runBtn.className = availability.available ? 'ctx-btn ctx-btn--primary' : 'ctx-btn';
      runBtn.setAttribute('data-hdi-run', record.id);
      runBtn.textContent = t('Run');
      if (!availability.available) {
        runBtn.setAttribute('aria-disabled', 'true');
        runBtn.setAttribute('aria-description', availability.reason);
      }
      runBtn.addEventListener('click', () => {
        const liveCtx = opts.getContext();
        void opts.registry.execute(record.id, liveCtx).then((exec) => {
          if (!exec.executed) {
            statusEl.textContent = !exec.availability.available
              ? exec.availability.reason
              : t('Command could not run right now.');
            safeAnnounce(statusEl.textContent);
            renderResults(input.value);
            return;
          }
          opts.onExecuted?.(record, exec.result ?? { applied: true });
          close(true);
        });
      });

      actions.append(highlightBtn, runBtn);
      row.append(info, actions);
      listEl.appendChild(row);
    }
  };

  const restoreFocusAndCanvas = (restoreFocus: boolean): void => {
    const ctx = opts.getContext();
    if (savedCanvasPos && ctx.restoreCanvasPosition) {
      ctx.restoreCanvasPosition(savedCanvasPos);
    }
    savedCanvasPos = null;
    if (restoreFocus) {
      const target = isElementVisible(returnFocusEl)
        ? returnFocusEl
        : (opts.fallbackFocus?.() ?? null);
      if (isElementVisible(target)) {
        target.focus({ preventScroll: true });
        flashPlayState(target, 'returned');
      }
    }
    returnFocusEl = null;
  };

  const close = (restoreFocus = true): void => {
    if (!openState) return;
    openState = false;
    root.hidden = true;
    restoreFocusAndCanvas(restoreFocus);
    opts.onClose?.();
  };

  const open = (originEl?: HTMLElement | null, initialQuery = ''): void => {
    if (destroyed) return;
    const ctx = opts.getContext();
    returnFocusEl = originEl ?? (doc.activeElement instanceof HTMLElement ? doc.activeElement : null);
    savedCanvasPos = ctx.getCanvasPosition ? ctx.getCanvasPosition() : null;
    openState = true;
    opts.onOpen?.();
    root.hidden = false;
    input.value = initialQuery;
    renderResults(initialQuery);
    input.focus({ preventScroll: true });
    safeAnnounce(t('How do I opened. Type a phrase to find a command.'));
  };

  input.addEventListener('input', () => {
    renderResults(input.value);
  });

  const onRootKeyDown = (e: KeyboardEvent): void => {
    if (!openState) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    // Never let typing inside How do I leak to bare canvas/editor shortcuts.
    if (!e.metaKey && !e.ctrlKey) {
      e.stopPropagation();
    }
  };
  root.addEventListener('keydown', onRootKeyDown);
  closeBtn.addEventListener('click', () => close(true));

  const onDocKeyDown = (e: KeyboardEvent): void => {
    if (!enableShortcut || destroyed || e.defaultPrevented) return;
    const spec = opts.registry.get('how-do-i')?.shortcutKey ?? { code: 'Slash', key: '/', alt: true, shift: false };
    if (!matchesShortcutEvent(spec, e)) return;
    const target = e.target as Element | null;
    // Typing in any text field NEVER triggers command shortcuts.
    if (isActiveTextInput(target, doc)) return;
    if (doc.querySelector('dialog[open], [role="menu"]')) return;
    e.preventDefault();
    e.stopPropagation();
    if (openState) close(true);
    else open(target instanceof HTMLElement ? target : null);
  };
  if (enableShortcut) doc.addEventListener('keydown', onDocKeyDown);

  return {
    el: root,
    isOpen: () => openState,
    open,
    close,
    search,
    highlightAction,
    destroy() {
      destroyed = true;
      clearHighlight();
      if (enableShortcut) doc.removeEventListener('keydown', onDocKeyDown);
      root.removeEventListener('keydown', onRootKeyDown);
      root.remove();
    },
  };
}
