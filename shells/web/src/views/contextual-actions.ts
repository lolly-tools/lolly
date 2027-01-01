// SPDX-License-Identifier: MPL-2.0
/**
 * Progressive contextual controls bar (Plan 424).
 *
 * Follows the explicit feature-context pattern (`ca: ContextualActionsCtx`):
 *   - Nothing selected shows the piece and its primary action.
 *   - Selecting text shows Words, Size, and Colour.
 *   - Selecting a photo shows Replace, Crop, and Fit.
 *   - Selecting mixed items shows only valid whole-selection actions plus an
 *     honest notice explaining why single-kind controls do not apply.
 *   - Detailed production controls stay one predictable expansion away, saved
 *     per user preference, restoring focus and canvas position on close, and
 *     NEVER hiding required warnings or bypassing locks.
 *   - Safe play ("Try") and local "How do I" share the same ActionRegistry.
 */

import type { KnownConstraintKind, SafeAlternative } from '../../../../engine/src/what-stays.ts';
import { projectHistoryPanel } from '../components/creative-history.ts';
import { automationEdge } from '../lib/creative-history-feeds.ts';
import { summaryForContext } from './what-stays-ui.ts';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import {
  collectContextWarnings,
  createActionRegistry,
  isMixedSelection,
  matchesShortcutEvent,
  resolveActionScope,
  type ActionContext,
  type ActionRecord,
  type ActionRegistry,
  type CanvasPositionSnapshot,
  type EvaluatedAction,
} from '../lib/action-registry.ts';
import { icon, type IconName, type IconOpts } from '../lib/icons.ts';
import { flashPlayState } from '../lib/shell-play.ts';
import { isTypingTarget } from '../lib/typing-target.ts';
import { registerWhatStaysActions } from '../lib/what-stays-controls.ts';
import { attachCtxBarDrag, type CtxBarDragHandle } from './contextual-actions-drag.ts';
import { mountHowDoI, type HowDoIHandle } from './how-do-i.ts';
import {
  mountTryVariations,
  type TryVariationsHandle,
  type VariationCandidate,
  type VariationPreviewAdapter,
} from './try-variations.ts';
import {
  mountKeepMenu,
  renderSelectionPinIndicator,
  type KeepMenuHandle,
} from './what-stays-ui.ts';

export const CTX_DETAILS_EXPANDED_KEY = 'lolly-ctx-details-expanded';
export const CTX_BAR_COLLAPSED_KEY = 'lolly-ctx-bar-collapsed';
export const CTX_BAR_DISMISSED_KEY = 'lolly-ctx-bar-dismissed';

export interface ContextualActionsOpts {
  stageEl: HTMLElement;
  /** Optional shared registry (defaults to a fresh canonical ActionRegistry). */
  registry?: ActionRegistry;
  /** Live read of the current surface, selection, revision, and command ports. */
  guidedShare?(ctx: ActionContext): Promise<void>;
  getContext(): ActionContext;
  /** Live revision id used by Try variations to detect concurrent/remote updates. */
  getRevision?(): string;
  /** Disposable preview adapter for Try variations (zero writes during preview). */
  preview?: VariationPreviewAdapter;
  /** Snapshot base revision state when Try opens or refreshes. */
  onCaptureVariationBase?(ctx: ActionContext, revision: string): void;
  /** Check whether any target of `candidate` is locked (including inherited group locks). */
  isVariationLocked?(candidate: VariationCandidate, ctx: ActionContext): boolean;
  /** Single-step commit callback for Try variations Apply. Returns true iff mutated. */
  onCommitVariation?(candidate: VariationCandidate, ctx: ActionContext): boolean | Promise<boolean>;
  /** Named sibling callback for Try variations Keep both. Returns true iff created. */
  onKeepBothVariation?(candidate: VariationCandidate, siblingName: string, ctx: ActionContext): boolean | Promise<boolean>;
  /** Restore selection ids when Try variations cancels. */
  onRestoreSelection?(ids: readonly string[]): void;
  /** Undoable release of a personal pin directly from the pre-Try summary (Plan 426). */
  onReleasePersonalConstraint?(objectId: string, kind: KnownConstraintKind): void;
  /** Apply a validated safe alternative when constraints conflict (Plan 426). */
  onApplySafeAlternative?(alt: SafeAlternative, ctx: ActionContext): boolean | Promise<boolean>;
  /** Optional custom generator for deterministic Try variations. */
  generateVariations?: Parameters<typeof mountTryVariations>[0]['generate'];
  /** Optional storage override for the expanded-controls preference in tests. */
  storage?: Storage;
  /** Enable the shared local How do I shortcut (Alt+/, default true). */
  enableHelpShortcut?: boolean;
}

export interface ContextualActionsHandle {
  readonly el: HTMLElement;
  readonly restoreEl: HTMLButtonElement;
  readonly registry: ActionRegistry;
  readonly tryVariations: TryVariationsHandle;
  readonly howDoI: HowDoIHandle;
  readonly keepMenu: KeepMenuHandle;
  sync(): void;
  isDetailsExpanded(): boolean;
  setDetailsExpanded(expanded: boolean, opts?: { restoreFocus?: boolean; persist?: boolean }): void;
  isCollapsed(): boolean;
  setCollapsed(collapsed: boolean, opts?: { persist?: boolean }): void;
  isDismissed(): boolean;
  setDismissed(dismissed: boolean, opts?: { persist?: boolean; restoreFocus?: boolean }): void;
  resetPosition(): void;
  destroy(): void;
}

interface ContextualActionsCtx {
  opts: ContextualActionsOpts;
  doc: Document;
  registry: ActionRegistry;
  root: HTMLElement;
  restoreBtn: HTMLButtonElement;
  dragBtn: HTMLButtonElement;
  collapseBtn: HTMLButtonElement;
  dismissBtn: HTMLButtonElement;
  sepEl: HTMLElement;
  utilityGroupEl: HTMLElement;
  identityEl: HTMLElement;
  scopeBadgeEl: HTMLElement;
  pinSlotEl: HTMLElement;
  warningsEl: HTMLElement;
  primaryRowEl: HTMLElement;
  detailsRowEl: HTMLElement;
  detailsBodyEl: HTMLElement;
  expandBtn: HTMLButtonElement;
  tryBtn: HTMLButtonElement;
  helpBtn: HTMLButtonElement;
  noticeEl: HTMLElement;
  drag: CtxBarDragHandle;
  tryVariations: TryVariationsHandle;
  howDoI: HowDoIHandle;
  keepMenu: KeepMenuHandle;
  dismissedWarnings: Set<string>;
  detailsExpanded: boolean;
  barCollapsed: boolean;
  barDismissed: boolean;
  detailsCanvasPos: CanvasPositionSnapshot | null;
  detailsReturnFocus: HTMLElement | null;
  destroyed: boolean;
}

function safeStorage(explicit?: Storage): Storage | null {
  if (explicit) return explicit;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function safeSessionStorage(explicit?: Storage): Storage | null {
  if (explicit) return explicit;
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

function readSessionFlag(key: string, storage?: Storage): boolean {
  try {
    return safeSessionStorage(storage)?.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSessionFlag(key: string, enabled: boolean, storage?: Storage): void {
  try {
    const store = safeSessionStorage(storage);
    if (!store) return;
    if (enabled) store.setItem(key, '1');
    else store.removeItem(key);
  } catch {
    /* storage blocked */
  }
}

/** Read the saved preference for whether detailed production controls start expanded. */
export function readDetailsExpandedPref(storage?: Storage): boolean {
  try {
    return safeStorage(storage)?.getItem(CTX_DETAILS_EXPANDED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Persist the user's expanded-controls preference. */
export function writeDetailsExpandedPref(expanded: boolean, storage?: Storage): void {
  try {
    const store = safeStorage(storage);
    if (!store) return;
    if (expanded) store.setItem(CTX_DETAILS_EXPANDED_KEY, '1');
    else store.removeItem(CTX_DETAILS_EXPANDED_KEY);
  } catch {
    /* storage blocked */
  }
}

function safeAnnounce(message: string): void {
  if (typeof globalThis.requestAnimationFrame === 'function') announce(message);
}

function iconNode(doc: Document, name: IconName, opts: IconOpts = { size: 15 }): Element | null {
  const markup = icon(name, { size: 15, ...opts });
  const Parser = doc.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!markup || !Parser) return null;
  const parsed = new Parser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.localName === 'parsererror' || parsed.getElementsByTagName('parsererror').length) return null;
  return doc.importNode(parsed, true);
}

function buildContext(ca: ContextualActionsCtx): ActionContext {
  const raw = ca.opts.getContext();
  return {
    ...raw,
    detailsExpanded: ca.detailsExpanded,
    commands: {
      ...raw.commands,
      openTryVariations: raw.commands.openTryVariations ?? (() => {
        ca.howDoI.close(false);
        ca.keepMenu.close(false);
        ca.tryVariations.open(ca.tryBtn);
      }),
      openHowDoI: raw.commands.openHowDoI ?? (() => {
        ca.tryVariations.close('cancelled');
        ca.keepMenu.close(false);
        ca.howDoI.open(ca.helpBtn);
      }),
      openKeepMenu: raw.commands.openKeepMenu ?? (() => {
        ca.howDoI.close(false);
        const keepBtn = ca.root.querySelector<HTMLElement>('[data-ctx-action="keep-manage"]');
        if (ca.keepMenu.isOpen()) ca.keepMenu.close(true);
        else ca.keepMenu.open(keepBtn);
      }),
      toggleDetails: (next?: boolean) => {
        setDetailsExpanded(ca, next ?? !ca.detailsExpanded, { restoreFocus: true, persist: true });
      },
      revealControl: (actionId: string) => revealActionControl(ca, actionId),
    },
  };
}

function revealActionControl(ca: ContextualActionsCtx, actionId: string): boolean {
  const record = ca.registry.get(actionId);
  if (!record) return false;
  if (ca.barDismissed) setBarDismissed(ca, false, { persist: false, restoreFocus: false });
  if (ca.barCollapsed) setBarCollapsed(ca, false, { persist: false });
  if (record.group === 'detail' && !ca.detailsExpanded) {
    setDetailsExpanded(ca, true, { restoreFocus: false, persist: false });
  }
  const el = ca.root.querySelector<HTMLElement>(`[data-ctx-action="${actionId}"]`)
    ?? (actionId === 'more-controls' ? ca.expandBtn : null);
  if (!el) return false;
  el.setAttribute('data-ctx-highlight', '1');
  el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  flashPlayState(el, 'returned', { durationMs: 1600 });
  return true;
}

function makeActionButton(ca: ContextualActionsCtx, item: EvaluatedAction, primary = false): HTMLButtonElement {
  const { record, availability } = item;
  const btn = ca.doc.createElement('button');
  btn.type = 'button';
  btn.className = primary ? 'ctx-btn ctx-btn--primary' : 'ctx-btn';
  btn.setAttribute('data-ctx-action', record.id);
  btn.setAttribute('aria-label', record.label);
  btn.title = availability.available ? record.effect : availability.reason;

  if (record.icon) {
    const glyph = iconNode(ca.doc, record.icon);
    if (glyph) btn.appendChild(glyph);
  }
  const textSpan = ca.doc.createElement('span');
  textSpan.className = 'ctx-btn__label';
  const shortLabel = record.id === 'piece-export' ? t('Export')
    : record.id === 'piece-fit' || record.id === 'selection-fit' ? t('Fit')
    : record.label;
  textSpan.textContent = shortLabel;
  btn.dataset.holdLabel = shortLabel;
  btn.appendChild(textSpan);

  if (!availability.available) {
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('data-ctx-disabled-reason', availability.reason);
    btn.setAttribute('aria-description', availability.reason);
  }

  btn.addEventListener('click', () => {
    const liveCtx = buildContext(ca);
    void ca.registry.execute(record.id, liveCtx).then((exec) => {
      if (!exec.executed) {
        const reason = !exec.availability.available ? exec.availability.reason : t('Action unavailable.');
        ca.noticeEl.textContent = reason;
        ca.noticeEl.hidden = false;
        safeAnnounce(reason);
        return;
      }
      ca.noticeEl.hidden = true;
      flashPlayState(btn, 'committed', { durationMs: 260 });
      syncSurface(ca);
    });
  });

  return btn;
}

function selectionWarningScope(ctx: ActionContext): string {
  if (!ctx.selection.length) return `scope:${resolveActionScope(ctx)}`;
  return `sel:${ctx.selection.map((item) => item.id).join(',')}`;
}

function syncPanelAnchor(ca: ContextualActionsCtx): void {
  const isInline = ca.root.getAttribute('data-ctx-dock') === 'inline';
  const panels = [ca.tryVariations.el, ca.howDoI.el];
  if (isInline || !ca.drag.isMoved() || ca.barDismissed) {
    for (const panel of panels) panel.removeAttribute('data-ctx-anchor');
    return;
  }
  const stageRect = ca.opts.stageEl.getBoundingClientRect();
  const barRect = ca.root.getBoundingClientRect();
  if (stageRect.height <= 0) {
    const offset = ca.drag.getOffset();
    const anchor = offset.y < -80 ? 'bottom' : 'top';
    for (const panel of panels) panel.setAttribute('data-ctx-anchor', anchor);
    return;
  }
  const barCenterY = barRect.top + barRect.height / 2;
  const stageCenterY = stageRect.top + stageRect.height / 2;
  const anchor = barCenterY < stageCenterY ? 'bottom' : 'top';
  for (const panel of panels) panel.setAttribute('data-ctx-anchor', anchor);
}

function renderWarnings(ca: ContextualActionsCtx, ctx: ActionContext): void {
  ca.warningsEl.textContent = '';
  const allWarnings = collectContextWarnings(ctx);
  const scopePrefix = `${selectionWarningScope(ctx)}::`;
  const activeIds = new Set(allWarnings.map((w) => w.id));
  // Prune dismissed keys for this selection whose warning is no longer active.
  for (const key of ca.dismissedWarnings) {
    if (key.startsWith(scopePrefix) && !activeIds.has(key.slice(scopePrefix.length))) {
      ca.dismissedWarnings.delete(key);
    }
  }
  const visibleWarnings = allWarnings.filter((w) => {
    if (w.required === true) return true;
    if (ca.barCollapsed) return false;
    return !ca.dismissedWarnings.has(`${scopePrefix}${w.id}`);
  });
  if (!visibleWarnings.length) {
    ca.warningsEl.hidden = true;
    return;
  }
  ca.warningsEl.hidden = false;
  for (const w of visibleWarnings) {
    const item = ca.doc.createElement('div');
    item.className = `ctx-warning ctx-warning--${w.tone}`;
    item.setAttribute('data-ctx-warning-id', w.id);
    if (w.required === true) item.setAttribute('data-ctx-warning-required', '1');
    const glyph = iconNode(ca.doc, w.tone === 'lock' ? 'lock' : 'alert', { size: 14 });
    if (glyph) item.appendChild(glyph);
    const text = ca.doc.createElement('span');
    text.className = 'ctx-warning__text';
    text.textContent = w.text;
    item.appendChild(text);

    // Required warnings (locks, missing fonts, remote changes) cannot be silenced.
    if (w.required !== true) {
      const closeBtn = ca.doc.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'close-btn close-btn--sm ctx-warning__dismiss';
      closeBtn.setAttribute('data-ctx-warning-dismiss', w.id);
      closeBtn.setAttribute('aria-label', t('Dismiss notice'));
      closeBtn.title = t('Dismiss notice');
      const closeGlyph = iconNode(ca.doc, 'close', { size: 13 });
      if (closeGlyph) closeBtn.appendChild(closeGlyph);
      closeBtn.addEventListener('click', () => {
        const liveCtx = buildContext(ca);
        ca.dismissedWarnings.add(`${selectionWarningScope(liveCtx)}::${w.id}`);
        renderWarnings(ca, liveCtx);
        const nextDismiss = ca.warningsEl.querySelector<HTMLButtonElement>('[data-ctx-warning-dismiss]');
        const fallbackTarget = nextDismiss ?? ca.collapseBtn;
        if (fallbackTarget.isConnected && !fallbackTarget.closest('[hidden]')) {
          fallbackTarget.focus({ preventScroll: true });
        }
        ca.drag.clamp();
        safeAnnounce(t('Notice dismissed.'));
      });
      item.appendChild(closeBtn);
    }
    ca.warningsEl.appendChild(item);
  }
}

function describeSelection(ctx: ActionContext): { title: string; badge: string; mixedNote?: string } {
  const scope = resolveActionScope(ctx);
  if (scope === 'utility') {
    return { title: ctx.toolName, badge: t('Utility') };
  }
  if (scope === 'none') {
    return { title: ctx.toolName, badge: t('Piece') };
  }
  if (scope === 'text') {
    const first = ctx.selection[0];
    const label = ctx.selection.length === 1
      ? (first?.name?.trim() || first?.text?.trim() || t('Text'))
      : t('{count} text items', { count: String(ctx.selection.length) });
    return { title: label, badge: t('Text') };
  }
  if (scope === 'photo') {
    const first = ctx.selection[0];
    const label = ctx.selection.length === 1
      ? (first?.name?.trim() || t('Photo'))
      : t('{count} photos', { count: String(ctx.selection.length) });
    return { title: label, badge: t('Photo') };
  }
  if (isMixedSelection(ctx)) {
    return {
      title: t('{count} items selected', { count: String(ctx.selection.length) }),
      badge: t('Mixed selection'),
      mixedNote: t('Mixed selection: select only text or only a photo to see single-type controls.'),
    };
  }
  const first = ctx.selection[0];
  return {
    title: ctx.selection.length === 1
      ? (first?.name?.trim() || t('Selection'))
      : t('{count} items selected', { count: String(ctx.selection.length) }),
    badge: t('Selection'),
  };
}

function syncSurface(ca: ContextualActionsCtx): void {
  if (ca.destroyed) return;
  const ctx = buildContext(ca);
  const scope = resolveActionScope(ctx);
  ca.root.setAttribute('data-ctx-scope', scope);

  const summary = describeSelection(ctx);
  ca.identityEl.textContent = summary.title;
  ca.identityEl.title = summary.title;
  ca.scopeBadgeEl.textContent = summary.badge;
  ca.scopeBadgeEl.title = summary.title;
  renderSelectionPinIndicator(ca.pinSlotEl, ctx);
  ca.keepMenu.sync(ctx);

  // Warnings are rendered independently of detailsExpanded so required warnings are never hidden.
  renderWarnings(ca, ctx);

  // Primary & contextual controls for the active scope.
  ca.primaryRowEl.textContent = '';
  const evaluated = ca.registry.forScope(ctx, { includeDetails: true });
  const direct = evaluated.filter((item) => item.record.group === 'primary' || item.record.group === 'contextual');
  for (const item of direct) {
    ca.primaryRowEl.appendChild(makeActionButton(ca, item, item.record.group === 'primary'));
  }

  // Conflicting mixed-selection hint (honest, non-intrusive)
  if (ca.barCollapsed) {
    ca.noticeEl.hidden = true;
  } else if (summary.mixedNote) {
    ca.noticeEl.textContent = summary.mixedNote;
    ca.noticeEl.hidden = false;
  } else if (ca.noticeEl.getAttribute('data-sticky-error') !== '1') {
    ca.noticeEl.hidden = true;
    ca.noticeEl.textContent = '';
  }

  // Detail-tier production controls (one predictable expansion away, all from shared registry).
  ca.detailsBodyEl.textContent = '';
  const detailItems = evaluated.filter(
    (item) => item.record.group === 'detail' && item.record.id !== 'more-controls',
  );
  for (const item of detailItems) {
    ca.detailsBodyEl.appendChild(makeActionButton(ca, item, false));
  }

  ca.primaryRowEl.hidden = ca.barCollapsed;
  ca.sepEl.hidden = ca.barCollapsed;
  ca.utilityGroupEl.hidden = ca.barCollapsed;
  ca.detailsRowEl.hidden = ca.barCollapsed || !ca.detailsExpanded;

  const expandLabel = ca.detailsExpanded ? t('Fewer controls') : t('More controls');
  ca.expandBtn.setAttribute('aria-expanded', String(ca.detailsExpanded));
  ca.expandBtn.setAttribute('aria-label', expandLabel);
  ca.expandBtn.title = `${expandLabel} (Alt+.)`;

  const collapseLabel = ca.barCollapsed ? t('Expand quick bar') : t('Collapse quick bar');
  ca.collapseBtn.setAttribute('aria-expanded', String(!ca.barCollapsed));
  ca.collapseBtn.setAttribute('aria-label', collapseLabel);
  ca.collapseBtn.title = collapseLabel;
  if (ca.barCollapsed) ca.root.setAttribute('data-ctx-collapsed', '1');
  else ca.root.removeAttribute('data-ctx-collapsed');

  ca.root.hidden = ca.barDismissed;
  ca.restoreBtn.hidden = !ca.barDismissed;
  const dockMode = ca.root.getAttribute('data-ctx-dock');
  if (dockMode) ca.restoreBtn.setAttribute('data-ctx-dock', dockMode);
  else ca.restoreBtn.removeAttribute('data-ctx-dock');
  if (ca.barDismissed) ca.root.setAttribute('data-ctx-dismissed', '1');
  else ca.root.removeAttribute('data-ctx-dismissed');

  ca.drag.clamp();
  syncPanelAnchor(ca);
}

function setBarCollapsed(
  ca: ContextualActionsCtx,
  collapsed: boolean,
  opts: { persist?: boolean } = {},
): void {
  ca.barCollapsed = collapsed;
  if (collapsed) {
    ca.keepMenu.close(false);
    ca.tryVariations.close('cancelled');
    ca.howDoI.close(false);
  }
  if (opts.persist !== false) {
    writeSessionFlag(CTX_BAR_COLLAPSED_KEY, collapsed, ca.opts.storage);
  }
  syncSurface(ca);
  if (collapsed && !ca.barDismissed) {
    const active = ca.doc.activeElement;
    if (!(active instanceof HTMLElement) || active.closest('[hidden]') || !ca.root.contains(active)) {
      ca.collapseBtn.focus({ preventScroll: true });
    }
  }
  safeAnnounce(collapsed ? t('Quick bar collapsed.') : t('Quick bar expanded.'));
}

function setBarDismissed(
  ca: ContextualActionsCtx,
  dismissed: boolean,
  opts: { persist?: boolean; restoreFocus?: boolean } = {},
): void {
  ca.barDismissed = dismissed;
  if (dismissed) {
    ca.keepMenu.close(false);
    ca.tryVariations.close('cancelled');
    ca.howDoI.close(false);
  }
  if (opts.persist !== false) {
    writeSessionFlag(CTX_BAR_DISMISSED_KEY, dismissed, ca.opts.storage);
  }
  syncSurface(ca);
  if (dismissed) {
    if (opts.restoreFocus !== false) ca.restoreBtn.focus({ preventScroll: true });
    safeAnnounce(t('Quick bar dismissed. Use Show quick bar to bring it back.'));
  } else {
    if (opts.restoreFocus !== false) {
      const target = ca.doc.defaultView?.getComputedStyle(ca.collapseBtn).display === 'none'
        ? ca.dismissBtn : ca.collapseBtn;
      target.focus({ preventScroll: true });
    }
    safeAnnounce(t('Quick bar restored.'));
  }
}

function setDetailsExpanded(
  ca: ContextualActionsCtx,
  expanded: boolean,
  opts: { restoreFocus?: boolean; persist?: boolean } = {},
): void {
  const changed = ca.detailsExpanded !== expanded;
  if (expanded) {
    if (ca.barDismissed) setBarDismissed(ca, false, { persist: false, restoreFocus: false });
    if (ca.barCollapsed) setBarCollapsed(ca, false, { persist: false });
  }
  if (expanded && !ca.detailsExpanded) {
    const ctx = ca.opts.getContext();
    ca.detailsCanvasPos = ctx.getCanvasPosition ? ctx.getCanvasPosition() : null;
    ca.detailsReturnFocus = ca.doc.activeElement instanceof HTMLElement ? ca.doc.activeElement : ca.expandBtn;
  }
  ca.detailsExpanded = expanded;
  if (opts.persist !== false) {
    writeDetailsExpandedPref(expanded, ca.opts.storage);
  }
  syncSurface(ca);
  if (!expanded && changed) {
    const ctx = ca.opts.getContext();
    if (ca.detailsCanvasPos && ctx.restoreCanvasPosition) {
      ctx.restoreCanvasPosition(ca.detailsCanvasPos);
    }
    ca.detailsCanvasPos = null;
    if (opts.restoreFocus !== false) {
      const target = ca.detailsReturnFocus?.isConnected ? ca.detailsReturnFocus : ca.expandBtn;
      target.focus({ preventScroll: true });
      flashPlayState(target, 'returned');
    }
    ca.detailsReturnFocus = null;
  }
}

/**
 * Mount the progressive contextual controls bar, safe-play Try variations
 * surface, and local "How do I" finder over a tool or Design stage.
 */
export function mountContextualActions(opts: ContextualActionsOpts): ContextualActionsHandle {
  const doc = opts.stageEl.ownerDocument;
  const registry = opts.registry ?? createActionRegistry();
  const unregisterWhatStays = registry.get('keep-manage')
    ? null
    : registerWhatStaysActions(registry, { storage: opts.storage });
  const guided = opts.guidedShare;
  const unregisterGuided = guided && !registry.get('guided-share') ? registry.register({
    id: 'guided-share', scope: 'selection', alsoScopes: ['text', 'photo'], group: 'contextual',
    label: t('Let someone change this'), effect: t('Choose fields for a guest to edit.'),
    keywords: ['share', 'guest', 'headline', 'photo'], phrases: ['request edits', 'let someone change this'],
    undoSemantics: 'non-mutating', icon: 'share',
    availability: ctx => ctx.surface === 'design' && ctx.canEdit !== false &&
      ctx.selection.some(item => !item.hidden && !item.locked && ['text', 'image'].includes(item.kind))
      ? { available: true } : { available: false, reason: t('Select unlocked text or a photo in Design.') },
    async run(ctx) { await guided(ctx); return { applied: true, mutated: false }; },
  }) : undefined;
  const initialExpanded = readDetailsExpandedPref(opts.storage);
  const initialCollapsed = readSessionFlag(CTX_BAR_COLLAPSED_KEY, opts.storage);
  const initialDismissed = readSessionFlag(CTX_BAR_DISMISSED_KEY, opts.storage);

  const root = doc.createElement('section');
  root.className = 'ctx-bar surface--frosted';
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', t('Contextual actions'));
  root.setAttribute('data-contextual-actions', '');
  root.setAttribute('data-export-hide', '');
  root.setAttribute('data-live-hide', '');
  root.setAttribute('data-canvas-keys', 'off');

  const warningsEl = doc.createElement('div');
  warningsEl.className = 'ctx-bar__warnings';
  warningsEl.setAttribute('data-ctx-warnings', '');
  warningsEl.setAttribute('role', 'status');
  warningsEl.setAttribute('aria-live', 'polite');
  warningsEl.hidden = true;

  const mainRow = doc.createElement('div');
  mainRow.className = 'ctx-bar__main';

  const dragBtn = doc.createElement('button');
  dragBtn.type = 'button';
  dragBtn.className = 'btn--icon ctx-bar__drag';
  dragBtn.setAttribute('data-ctx-drag', '');
  dragBtn.setAttribute('aria-label', t('Move quick bar (drag or use arrow keys; press Home to reset)'));
  dragBtn.dataset.holdLabel = t('Move');
  dragBtn.title = t('Drag or use arrow keys to move. Double-click or press Home to reset.');
  const gripGlyph = iconNode(doc, 'grip', { size: 14, filled: true });
  if (gripGlyph) dragBtn.appendChild(gripGlyph);

  const identityGroup = doc.createElement('div');
  identityGroup.className = 'ctx-bar__identity';
  const scopeBadgeEl = doc.createElement('span');
  scopeBadgeEl.className = 'ctx-bar__badge';
  scopeBadgeEl.setAttribute('data-ctx-scope-badge', '');
  const identityEl = doc.createElement('span');
  identityEl.className = 'ctx-bar__title';
  identityEl.setAttribute('data-ctx-title', '');
  const pinSlotEl = doc.createElement('span');
  pinSlotEl.className = 'ctx-bar__pins';
  pinSlotEl.setAttribute('data-keep-pin-slot', '');
  pinSlotEl.hidden = true;
  identityGroup.append(scopeBadgeEl, identityEl, pinSlotEl);

  const primaryRowEl = doc.createElement('div');
  primaryRowEl.className = 'ctx-bar__actions';
  primaryRowEl.setAttribute('data-ctx-primary-row', '');

  const sepEl = doc.createElement('span');
  sepEl.className = 'ctx-bar__sep';
  sepEl.setAttribute('aria-hidden', 'true');

  const utilityGroup = doc.createElement('div');
  utilityGroup.className = 'ctx-bar__utility';

  const tryBtn = doc.createElement('button');
  tryBtn.type = 'button';
  tryBtn.className = 'ctx-btn ctx-btn--tonal';
  tryBtn.setAttribute('data-ctx-action', 'safe-play-try');
  tryBtn.setAttribute('aria-label', t('Try'));
  tryBtn.title = t('Preview layout and style ideas without changing saved work.');
  const sparkle = iconNode(doc, 'sparkle');
  if (sparkle) tryBtn.appendChild(sparkle);
  const tryLabel = doc.createElement('span');
  tryLabel.className = 'ctx-btn__label';
  tryLabel.textContent = t('Try');
  tryBtn.appendChild(tryLabel);

  const helpBtn = doc.createElement('button');
  helpBtn.type = 'button';
  helpBtn.className = 'btn--icon ctx-bar__icon-btn';
  helpBtn.setAttribute('data-ctx-action', 'how-do-i');
  helpBtn.setAttribute('aria-haspopup', 'dialog');
  helpBtn.setAttribute('aria-label', t('How do I'));
  helpBtn.title = `${t('How do I')} (Alt+/)`;
  const helpIcon = iconNode(doc, 'help');
  if (helpIcon) helpBtn.appendChild(helpIcon);

  const expandBtn = doc.createElement('button');
  expandBtn.type = 'button';
  expandBtn.className = 'btn--icon ctx-bar__icon-btn';
  expandBtn.setAttribute('data-ctx-expand', '');
  expandBtn.setAttribute('aria-expanded', String(initialExpanded));
  expandBtn.setAttribute('aria-label', initialExpanded ? t('Fewer controls') : t('More controls'));
  expandBtn.title = `${initialExpanded ? t('Fewer controls') : t('More controls')} (Alt+.)`;
  const expandIcon = iconNode(doc, 'sliders');
  if (expandIcon) expandBtn.appendChild(expandIcon);

  utilityGroup.append(tryBtn, helpBtn, expandBtn);

  const chromeGroup = doc.createElement('div');
  chromeGroup.className = 'ctx-bar__chrome';

  const collapseBtn = doc.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'btn--icon ctx-bar__collapse';
  collapseBtn.setAttribute('data-ctx-collapse', '');
  collapseBtn.setAttribute('aria-expanded', String(!initialCollapsed));
  collapseBtn.setAttribute('aria-label', initialCollapsed ? t('Expand quick bar') : t('Collapse quick bar'));
  collapseBtn.title = initialCollapsed ? t('Expand quick bar') : t('Collapse quick bar');
  const collapseIcon = iconNode(doc, 'chevronDown', { size: 15 });
  if (collapseIcon) collapseBtn.appendChild(collapseIcon);

  const dismissBtn = doc.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'btn--icon ctx-bar__dismiss';
  dismissBtn.setAttribute('data-ctx-dismiss', '');
  dismissBtn.setAttribute('aria-label', t('Dismiss quick bar'));
  dismissBtn.dataset.holdLabel = t('Close');
  dismissBtn.title = t('Dismiss quick bar');
  const dismissIcon = iconNode(doc, 'close', { size: 14 });
  if (dismissIcon) dismissBtn.appendChild(dismissIcon);

  chromeGroup.append(collapseBtn, dismissBtn);
  // Only the actions scroll. Keep the grip and the way out in reach at both ends.
  const strip = doc.createElement('div');
  strip.className = 'ctx-bar__strip';
  strip.append(identityGroup, primaryRowEl, sepEl, utilityGroup);
  mainRow.append(dragBtn, strip, chromeGroup);

  const noticeEl = doc.createElement('p');
  noticeEl.className = 'ctx-bar__notice';
  noticeEl.setAttribute('data-ctx-notice', '');
  noticeEl.setAttribute('aria-live', 'polite');
  noticeEl.hidden = true;

  const detailsRowEl = doc.createElement('div');
  detailsRowEl.className = 'ctx-bar__details';
  detailsRowEl.setAttribute('data-ctx-details', '');
  detailsRowEl.hidden = !initialExpanded;

  const detailsHead = doc.createElement('span');
  detailsHead.className = 'ctx-bar__details-label';
  detailsHead.textContent = t('Production controls');

  const detailsBodyEl = doc.createElement('div');
  detailsBodyEl.className = 'ctx-bar__details-actions';
  detailsBodyEl.setAttribute('data-ctx-details-actions', '');

  detailsRowEl.append(detailsHead, detailsBodyEl);
  root.append(warningsEl, mainRow, noticeEl, detailsRowEl);

  const restoreBtn = doc.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = 'ctx-restore surface--frosted';
  restoreBtn.setAttribute('data-ctx-restore', '');
  restoreBtn.setAttribute('data-export-hide', '');
  restoreBtn.setAttribute('data-live-hide', '');
  restoreBtn.setAttribute('data-canvas-keys', 'off');
  restoreBtn.setAttribute('aria-label', t('Show quick bar'));
  restoreBtn.title = t('Show quick bar');
  const restoreIcon = iconNode(doc, 'grip', { size: 18, filled: true });
  if (restoreIcon) restoreBtn.appendChild(restoreIcon);
  restoreBtn.hidden = !initialDismissed;

  opts.stageEl.append(root, restoreBtn);

  const drag = attachCtxBarDrag({
    stageEl: opts.stageEl,
    barEl: root,
    gripEl: dragBtn,
    onMove: () => {
      if (caRef) syncPanelAnchor(caRef);
    },
    onReset: () => {
      if (caRef) syncPanelAnchor(caRef);
      safeAnnounce(t('Quick bar position reset.'));
    },
  });

  const noopPreview: VariationPreviewAdapter = {
    show() {},
    restore() {},
  };

  let caRef: ContextualActionsCtx | null = null;

  let lastVariation: HTMLElement | undefined;
  const tryVariations = mountTryVariations({
    stageEl: opts.stageEl,
    getContext: () => (caRef ? buildContext(caRef) : opts.getContext()),
    getRevision: () => opts.getRevision?.() ?? opts.getContext().revision,
    generate: opts.generateVariations,
    preview: opts.preview ?? noopPreview,
    onCaptureBase: opts.onCaptureVariationBase,
    isCandidateLocked: opts.isVariationLocked,
    onCommit: (cand, ctx) => (opts.onCommitVariation ? opts.onCommitVariation(cand, ctx) : false),
    onApplied(cand, ctx) {
      const project = ctx.toolId;
      const revision = opts.getRevision?.() ?? opts.getContext().revision;
      const summary = summaryForContext(ctx);
      const edit = automationEdge({ project, revision }, { project, revision: ctx.revision }, {
        recipe: cand.label, evidence: cand.id, changed: [cand.patch.summary],
        kept: [...summary.required, ...summary.personal].map(entry => entry.kindLabel),
      });
      lastVariation?.remove();
      lastVariation = projectHistoryPanel({
        project, records: () => [edit],
        access: () => (opts.getRevision?.() ?? opts.getContext().revision) === revision && opts.getContext().toolId === project
          ? { actor: true, evidence: true } : false,
      }).panel;
      detailsRowEl.append(lastVariation);
    },
    onKeepBoth: opts.onKeepBothVariation,
    onRestoreSelection: opts.onRestoreSelection,
    onReleasePersonalConstraint: opts.onReleasePersonalConstraint,
    onApplySafeAlternative: opts.onApplySafeAlternative,
    storage: opts.storage,
    onClose: () => {
      if (caRef) syncSurface(caRef);
    },
    fallbackFocus: () => {
      const visible = (el: HTMLElement | null): el is HTMLElement =>
        Boolean(el?.isConnected && !el.hidden && !el.closest('[hidden]'));
      if (visible(tryBtn)) return tryBtn;
      if (visible(collapseBtn)) return collapseBtn;
      return visible(restoreBtn) ? restoreBtn : null;
    },
  });

  const keepMenu = mountKeepMenu({
    parentEl: root,
    getContext: () => (caRef ? buildContext(caRef) : opts.getContext()),
    storage: opts.storage,
    onChanged: () => {
      if (caRef) syncSurface(caRef);
    },
  });

  const howDoI = mountHowDoI({
    stageEl: opts.stageEl,
    registry,
    getContext: () => (caRef ? buildContext(caRef) : opts.getContext()),
    locateControl: (record: ActionRecord) => {
      if (!record.controlSelector) return null;
      const inRoot = root.querySelector<HTMLElement>(record.controlSelector);
      if (caRef && (inRoot || record.group === 'detail' || record.group === 'primary' || record.group === 'contextual')) {
        if (caRef.barDismissed) setBarDismissed(caRef, false, { persist: false, restoreFocus: false });
        if (caRef.barCollapsed) setBarCollapsed(caRef, false, { persist: false });
      }
      if (caRef && record.group === 'detail' && !caRef.detailsExpanded) {
        setDetailsExpanded(caRef, true, { restoreFocus: false, persist: false });
      }
      return root.querySelector<HTMLElement>(record.controlSelector)
        ?? opts.stageEl.querySelector<HTMLElement>(record.controlSelector);
    },
    enableShortcut: opts.enableHelpShortcut !== false,
    onOpen: () => {
      tryVariations.close('cancelled');
      keepMenu.close(false);
      if (caRef) syncPanelAnchor(caRef);
    },
    onExecuted: () => {
      if (caRef) syncSurface(caRef);
    },
    fallbackFocus: () => {
      const visible = (el: HTMLElement | null): el is HTMLElement =>
        Boolean(el?.isConnected && !el.hidden && !el.closest('[hidden]'));
      if (visible(helpBtn)) return helpBtn;
      if (visible(collapseBtn)) return collapseBtn;
      return visible(restoreBtn) ? restoreBtn : null;
    },
  });

  const ca: ContextualActionsCtx = {
    opts,
    doc,
    registry,
    root,
    restoreBtn,
    dragBtn,
    collapseBtn,
    dismissBtn,
    sepEl,
    utilityGroupEl: utilityGroup,
    identityEl,
    scopeBadgeEl,
    pinSlotEl,
    warningsEl,
    primaryRowEl,
    detailsRowEl,
    detailsBodyEl,
    expandBtn,
    tryBtn,
    helpBtn,
    noticeEl,
    drag,
    tryVariations,
    howDoI,
    keepMenu,
    dismissedWarnings: new Set(),
    detailsExpanded: initialExpanded,
    barCollapsed: initialCollapsed,
    barDismissed: initialDismissed,
    detailsCanvasPos: null,
    detailsReturnFocus: null,
    destroyed: false,
  };
  caRef = ca;

  tryBtn.addEventListener('click', () => {
    howDoI.close(false);
    syncPanelAnchor(ca);
    if (tryVariations.isOpen()) tryVariations.close('cancelled');
    else tryVariations.open(tryBtn);
  });

  helpBtn.addEventListener('click', () => {
    tryVariations.close('cancelled');
    syncPanelAnchor(ca);
    if (howDoI.isOpen()) howDoI.close(true);
    else howDoI.open(helpBtn);
  });

  expandBtn.addEventListener('click', () => {
    setDetailsExpanded(ca, !ca.detailsExpanded, { restoreFocus: true, persist: true });
  });

  collapseBtn.addEventListener('click', () => {
    setBarCollapsed(ca, !ca.barCollapsed, { persist: true });
  });

  dismissBtn.addEventListener('click', () => {
    setBarDismissed(ca, true, { persist: true, restoreFocus: true });
  });

  restoreBtn.addEventListener('click', () => {
    setBarDismissed(ca, false, { persist: true, restoreFocus: true });
  });

  const onRootKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as Element | null;
    if (isTypingTarget(target)) return;
    // Allow app-wide modifier shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+E, Cmd/Ctrl+K, Alt+1/2/3) to travel.
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (ca.detailsExpanded || !ca.barCollapsed) {
        e.preventDefault();
        e.stopPropagation();
        if (ca.detailsExpanded) setDetailsExpanded(ca, false, { restoreFocus: true, persist: true });
        else if (root.dataset.ctxDock === 'inline') setBarCollapsed(ca, true, { persist: true });
        else setBarDismissed(ca, true, { persist: true });
      }
      return;
    }
    e.stopPropagation();
  };
  root.addEventListener('keydown', onRootKeyDown);

  // Shared keyboard binding for More controls (Alt+.) read from the same ActionRegistry record.
  const onDocKeyDown = (e: KeyboardEvent): void => {
    if (ca.destroyed || e.defaultPrevented) return;
    const spec = registry.get('more-controls')?.shortcutKey;
    if (!spec || !matchesShortcutEvent(spec, e)) return;
    const target = e.target as Element | null;
    if (
      isTypingTarget(target) ||
      isTypingTarget(doc.activeElement) ||
      target?.closest?.('[contenteditable]:not([contenteditable="false"])') ||
      doc.activeElement?.closest?.('[contenteditable]:not([contenteditable="false"])')
    ) return;
    if (doc.querySelector('dialog[open], [role="menu"]')) return;
    e.preventDefault();
    e.stopPropagation();
    void registry.execute('more-controls', buildContext(ca));
  };
  doc.addEventListener('keydown', onDocKeyDown);

  syncSurface(ca);

  return {
    el: root,
    restoreEl: restoreBtn,
    registry,
    tryVariations,
    howDoI,
    keepMenu,
    sync: () => syncSurface(ca),
    isDetailsExpanded: () => ca.detailsExpanded,
    setDetailsExpanded: (expanded, setOpts) => setDetailsExpanded(ca, expanded, setOpts),
    isCollapsed: () => ca.barCollapsed,
    setCollapsed: (collapsed, setOpts) => setBarCollapsed(ca, collapsed, setOpts),
    isDismissed: () => ca.barDismissed,
    setDismissed: (dismissed, setOpts) => setBarDismissed(ca, dismissed, setOpts),
    resetPosition: () => ca.drag.reset(),
    destroy() {
      ca.destroyed = true;
      doc.removeEventListener('keydown', onDocKeyDown);
      root.removeEventListener('keydown', onRootKeyDown);
      drag.destroy();
      unregisterGuided?.();
      unregisterWhatStays?.();
      keepMenu.destroy();
      tryVariations.destroy();
      howDoI.destroy();
      restoreBtn.remove();
      root.remove();
    },
  };
}
