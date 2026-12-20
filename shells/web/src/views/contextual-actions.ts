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
import { icon, type IconName } from '../lib/icons.ts';
import { flashPlayState, setPlayState } from '../lib/shell-play.ts';
import { isTypingTarget } from '../lib/typing-target.ts';
import { registerWhatStaysActions } from '../lib/what-stays-controls.ts';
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
  readonly registry: ActionRegistry;
  readonly tryVariations: TryVariationsHandle;
  readonly howDoI: HowDoIHandle;
  readonly keepMenu: KeepMenuHandle;
  sync(): void;
  isDetailsExpanded(): boolean;
  setDetailsExpanded(expanded: boolean, opts?: { restoreFocus?: boolean; persist?: boolean }): void;
  destroy(): void;
}

interface ContextualActionsCtx {
  opts: ContextualActionsOpts;
  doc: Document;
  registry: ActionRegistry;
  root: HTMLElement;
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
  tryVariations: TryVariationsHandle;
  howDoI: HowDoIHandle;
  keepMenu: KeepMenuHandle;
  detailsExpanded: boolean;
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

function iconNode(doc: Document, name: IconName): Element | null {
  const markup = icon(name, { size: 15 });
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
  textSpan.textContent = record.label;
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

function renderWarnings(ca: ContextualActionsCtx, ctx: ActionContext): void {
  ca.warningsEl.textContent = '';
  const warnings = collectContextWarnings(ctx);
  if (!warnings.length) {
    ca.warningsEl.hidden = true;
    return;
  }
  ca.warningsEl.hidden = false;
  for (const w of warnings) {
    const item = ca.doc.createElement('div');
    item.className = `ctx-warning ctx-warning--${w.tone}`;
    item.setAttribute('data-ctx-warning-id', w.id);
    const glyph = iconNode(ca.doc, w.tone === 'lock' ? 'lock' : 'alert');
    if (glyph) item.appendChild(glyph);
    const text = ca.doc.createElement('span');
    text.textContent = w.text;
    item.appendChild(text);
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
  if (summary.mixedNote) {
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

  ca.detailsRowEl.hidden = !ca.detailsExpanded;
  ca.expandBtn.setAttribute('aria-expanded', String(ca.detailsExpanded));
  ca.expandBtn.textContent = ca.detailsExpanded ? t('Fewer controls') : t('More controls');
}

function setDetailsExpanded(
  ca: ContextualActionsCtx,
  expanded: boolean,
  opts: { restoreFocus?: boolean; persist?: boolean } = {},
): void {
  const changed = ca.detailsExpanded !== expanded;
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

  const root = doc.createElement('section');
  root.className = 'ctx-bar';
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

  const utilityGroup = doc.createElement('div');
  utilityGroup.className = 'ctx-bar__utility';

  const tryBtn = doc.createElement('button');
  tryBtn.type = 'button';
  tryBtn.className = 'ctx-btn';
  tryBtn.setAttribute('data-ctx-action', 'safe-play-try');
  const sparkle = iconNode(doc, 'sparkle');
  if (sparkle) tryBtn.appendChild(sparkle);
  const tryLabel = doc.createElement('span');
  tryLabel.className = 'ctx-btn__label';
  tryLabel.textContent = t('Try');
  tryBtn.appendChild(tryLabel);

  const helpBtn = doc.createElement('button');
  helpBtn.type = 'button';
  helpBtn.className = 'ctx-btn ctx-btn--ghost';
  helpBtn.setAttribute('data-ctx-action', 'how-do-i');
  helpBtn.setAttribute('aria-haspopup', 'dialog');
  const helpIcon = iconNode(doc, 'help');
  if (helpIcon) helpBtn.appendChild(helpIcon);
  const helpLabel = doc.createElement('span');
  helpLabel.className = 'ctx-btn__label';
  helpLabel.textContent = t('How do I');
  helpBtn.appendChild(helpLabel);

  const expandBtn = doc.createElement('button');
  expandBtn.type = 'button';
  expandBtn.className = 'ctx-btn ctx-btn--ghost';
  expandBtn.setAttribute('data-ctx-expand', '');
  expandBtn.setAttribute('aria-expanded', String(initialExpanded));
  expandBtn.textContent = initialExpanded ? t('Fewer controls') : t('More controls');

  utilityGroup.append(tryBtn, helpBtn, expandBtn);
  mainRow.append(identityGroup, primaryRowEl, utilityGroup);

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
  opts.stageEl.appendChild(root);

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
      if (caRef && record.group === 'detail' && !caRef.detailsExpanded) {
        setDetailsExpanded(caRef, true, { restoreFocus: false, persist: false });
      }
      if (!record.controlSelector) return null;
      return root.querySelector<HTMLElement>(record.controlSelector)
        ?? opts.stageEl.querySelector<HTMLElement>(record.controlSelector);
    },
    enableShortcut: opts.enableHelpShortcut !== false,
    onExecuted: () => {
      if (caRef) syncSurface(caRef);
    },
  });

  const ca: ContextualActionsCtx = {
    opts,
    doc,
    registry,
    root,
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
    tryVariations,
    howDoI,
    keepMenu,
    detailsExpanded: initialExpanded,
    detailsCanvasPos: null,
    detailsReturnFocus: null,
    destroyed: false,
  };
  caRef = ca;

  tryBtn.addEventListener('click', () => {
    howDoI.close(false);
    setPlayState(tryBtn, 'focused');
    tryVariations.open(tryBtn);
  });

  helpBtn.addEventListener('click', () => {
    tryVariations.close('cancelled');
    if (howDoI.isOpen()) howDoI.close(true);
    else howDoI.open(helpBtn);
  });

  expandBtn.addEventListener('click', () => {
    setDetailsExpanded(ca, !ca.detailsExpanded, { restoreFocus: true, persist: true });
  });

  const onRootKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as Element | null;
    if (isTypingTarget(target)) return;
    // Allow app-wide modifier shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+E, Cmd/Ctrl+K, Alt+1/2/3) to travel.
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (ca.detailsExpanded && target && ca.detailsRowEl.contains(target)) {
        e.preventDefault();
        e.stopPropagation();
        setDetailsExpanded(ca, false, { restoreFocus: true, persist: true });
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
    registry,
    tryVariations,
    howDoI,
    keepMenu,
    sync: () => syncSurface(ca),
    isDetailsExpanded: () => ca.detailsExpanded,
    setDetailsExpanded: (expanded, setOpts) => setDetailsExpanded(ca, expanded, setOpts),
    destroy() {
      ca.destroyed = true;
      doc.removeEventListener('keydown', onDocKeyDown);
      root.removeEventListener('keydown', onRootKeyDown);
      unregisterGuided?.();
      unregisterWhatStays?.();
      keepMenu.destroy();
      tryVariations.destroy();
      howDoI.destroy();
      root.remove();
    },
  };
}
