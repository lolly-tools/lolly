// SPDX-License-Identifier: MPL-2.0
/**
 * Accessible Keep menu, selection pin indicators, pre-Try protection summary,
 * and conflict / safe-alternative presentation for Plan 426.
 *
 * Keeps personal creative pins (undoable release) visually and semantically
 * distinct from inherited or managed required policy rules (showing source and
 * who may change each rule, never offering silent release).
 */

import {
  constraintKindLabel,
  isKnownConstraintKind,
  summarizeActiveProtections,
  type ActiveProtectionsSummary,
  type ConstraintConflict,
  type ConstraintSetV1,
  type KnownConstraintKind,
  type ProtectionConstraintV1,
  type SafeAlternative,
} from '../../../../engine/src/what-stays.ts';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import type { ActionContext } from '../lib/action-registry.ts';
import { icon, type IconName } from '../lib/icons.ts';
import {
  activeConstraintsForContext,
  constraintsForObjectId,
  documentObjectsForContext,
  isWhatStaysAuthoringEnabled,
  meaningfulKindsForSelection,
} from '../lib/what-stays-controls.ts';

function safeIcon(doc: Document, name: IconName, size = 14): Element | null {
  const markup = icon(name, { size });
  const Parser = doc.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!markup || !Parser) return null;
  const parsed = new Parser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.localName === 'parsererror' || parsed.getElementsByTagName('parsererror').length) return null;
  return doc.importNode(parsed, true);
}

function safeAnnounce(message: string, assertive = false): void {
  if (typeof globalThis.requestAnimationFrame === 'function') {
    announce(message, assertive ? { assertive: true } : undefined);
  }
}

function propertyEffectCopy(kind: KnownConstraintKind): string {
  switch (kind) {
    case 'words':
      return t('Keeps the exact words unchanged.');
    case 'proportions':
      return t('Keeps aspect ratio and shape without stretching.');
    case 'position':
      return t('Keeps this item at its current spot on the page.');
    case 'focal-subject':
      return t('Keeps the main photo subject visible across crops.');
  }
}

/**
 * Render the small accessible pin indicator beside the selection identity when
 * one or more selected items carry personal pins or required rules.
 */
export function renderSelectionPinIndicator(
  container: HTMLElement,
  ctx: ActionContext,
): void {
  const doc = container.ownerDocument;
  container.textContent = '';

  if (ctx.surface !== 'design' || !ctx.selection.length) {
    container.hidden = true;
    return;
  }

  const constraintSet = activeConstraintsForContext(ctx);
  const selectedIds = new Set(ctx.selection.map((item) => item.id));
  const active = constraintSet.constraints.filter((c) => selectedIds.has(c.objectId));
  if (!active.length) {
    container.hidden = true;
    return;
  }

  const requiredList = active.filter((c) => c.tier === 'required');
  const personalList = active.filter((c) => c.tier === 'personal');
  container.hidden = false;

  if (requiredList.length > 0) {
    const chip = doc.createElement('span');
    chip.className = 'ctx-keep-pin ctx-keep-pin--required';
    chip.setAttribute('data-keep-pin-indicator', 'required');
    const shield = safeIcon(doc, 'shield', 13);
    if (shield) chip.appendChild(shield);
    const kinds = [...new Set(requiredList.map((c) => constraintKindLabel(c.kind)))].join(', ');
    const firstAuth = requiredList[0]?.authority;
    const text = doc.createElement('span');
    text.textContent = t('Required: {props}', { props: kinds });
    chip.appendChild(text);
    const sourceDetail = firstAuth
      ? t('Required by {source}. {who} may change this rule.', {
        source: firstAuth.source,
        who: firstAuth.whoMayChange,
      })
      : t('Required policy rule.');
    chip.title = sourceDetail;
    chip.setAttribute('aria-label', `${text.textContent}. ${sourceDetail}`);
    container.appendChild(chip);
  }

  if (personalList.length > 0) {
    const chip = doc.createElement('span');
    chip.className = 'ctx-keep-pin ctx-keep-pin--personal';
    chip.setAttribute('data-keep-pin-indicator', 'personal');
    const pin = safeIcon(doc, 'pin', 13);
    if (pin) chip.appendChild(pin);
    const kinds = [...new Set(personalList.map((c) => constraintKindLabel(c.kind)))].join(', ');
    const text = doc.createElement('span');
    text.textContent = t('Kept: {props}', { props: kinds });
    chip.appendChild(text);
    chip.title = t('Personal pin (undoable release).');
    chip.setAttribute('aria-label', `${text.textContent}. ${t('Personal pin, undoable release.')}`);
    container.appendChild(chip);
  }
}

/**
 * Sync small, export-hidden accessible pin markers directly onto selected
 * protected canvas boxes (`[data-box-id]`).
 */
export function syncCanvasPinBadges(
  canvasEl: HTMLElement,
  selectedIds: readonly string[],
  constraintSet: ConstraintSetV1,
): void {
  const doc = canvasEl.ownerDocument;
  for (const stale of [...canvasEl.querySelectorAll('[data-keep-pin-badge]')]) {
    stale.remove();
  }
  const selected = new Set(selectedIds);
  for (const id of selected) {
    const items = constraintsForObjectId(constraintSet, id);
    if (!items.length) continue;
    const boxEl = canvasEl.querySelector<HTMLElement>(`[data-box-id="${id}"]`);
    if (!boxEl) continue;

    const hasReq = items.some((c) => c.tier === 'required');
    const badge = doc.createElement('span');
    badge.className = hasReq ? 'ctx-canvas-pin ctx-canvas-pin--required' : 'ctx-canvas-pin ctx-canvas-pin--personal';
    badge.setAttribute('data-keep-pin-badge', id);
    badge.setAttribute('data-keep-pin-tier', hasReq ? 'required' : 'personal');
    badge.setAttribute('data-export-hide', '');
    badge.setAttribute('data-live-hide', '');
    badge.setAttribute('role', 'note');

    const glyph = safeIcon(doc, hasReq ? 'shield' : 'pin', 12);
    if (glyph) badge.appendChild(glyph);
    const kinds = [...new Set(items.map((c) => constraintKindLabel(c.kind)))].join(', ');
    const label = doc.createElement('span');
    label.textContent = hasReq ? t('Required: {props}', { props: kinds }) : t('Kept: {props}', { props: kinds });
    badge.appendChild(label);
    const req = items.find((c) => c.tier === 'required');
    badge.setAttribute(
      'aria-label',
      req?.authority
        ? t('{label}. Source: {source}. {who} may change this rule.', {
          label: label.textContent,
          source: req.authority.source,
          who: req.authority.whoMayChange,
        })
        : t('{label}. Personal pin.', { label: label.textContent }),
    );
    boxEl.appendChild(badge);
  }
}

export interface KeepMenuHandle {
  readonly el: HTMLElement;
  isOpen(): boolean;
  open(returnFocusEl?: HTMLElement | null): void;
  close(restoreFocus?: boolean): void;
  sync(ctx: ActionContext): void;
  destroy(): void;
}

/**
 * Mount the compact inline Keep menu inside the contextual bar.
 * Shows ONLY meaningful properties for the current selection, separates
 * personal undoable pins from non-releasable required rules (with source and
 * who may change each rule), and preserves unknown future constraints read-only.
 */
export function mountKeepMenu(opts: {
  parentEl: HTMLElement;
  getContext(): ActionContext;
  storage?: Storage;
  onChanged?(): void;
}): KeepMenuHandle {
  const doc = opts.parentEl.ownerDocument;
  let openState = false;
  let returnFocusEl: HTMLElement | null = null;

  const panel = doc.createElement('div');
  panel.className = 'ctx-keep-menu';
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', t('Keep while exploring'));
  panel.setAttribute('data-keep-menu', '');

  const head = doc.createElement('div');
  head.className = 'ctx-keep-menu__head';
  const heading = doc.createElement('strong');
  heading.className = 'ctx-keep-menu__title';
  heading.textContent = t('Keep on selected item');
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ctx-btn ctx-btn--ghost';
  closeBtn.setAttribute('data-keep-menu-close', '');
  closeBtn.textContent = t('Done');
  head.append(heading, closeBtn);

  const listEl = doc.createElement('div');
  listEl.className = 'ctx-keep-menu__list';
  listEl.setAttribute('data-keep-menu-list', '');

  const noteEl = doc.createElement('p');
  noteEl.className = 'ctx-keep-menu__note';
  noteEl.setAttribute('data-keep-menu-note', '');
  noteEl.hidden = true;

  panel.append(head, listEl, noteEl);
  opts.parentEl.appendChild(panel);

  const close = (restoreFocus = true): void => {
    if (!openState) return;
    openState = false;
    panel.hidden = true;
    if (restoreFocus && returnFocusEl?.isConnected) {
      returnFocusEl.focus({ preventScroll: true });
    }
    returnFocusEl = null;
  };

  const render = (ctx: ActionContext): void => {
    const activeEl = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
    const focusedKind = activeEl && listEl.contains(activeEl)
      ? activeEl.getAttribute('data-keep-kind') ?? activeEl.getAttribute('data-keep-toggle')
      : null;

    listEl.textContent = '';
    noteEl.textContent = '';
    noteEl.hidden = true;

    if (!ctx.selection.length || ctx.surface !== 'design') {
      close(false);
      return;
    }

    const authoringOn = ctx.whatStaysAuthoringEnabled ?? isWhatStaysAuthoringEnabled(opts.storage);
    const meaningful = meaningfulKindsForSelection(ctx.selection);
    const constraintSet = activeConstraintsForContext(ctx);
    const selectedIds = ctx.selection.map((item) => item.id);
    const firstLabel = ctx.selection.length === 1
      ? (ctx.selection[0]?.name?.trim() || ctx.selection[0]?.id || t('Selection'))
      : t('{count} selected items', { count: String(ctx.selection.length) });
    heading.textContent = t('Keep on {name}', { name: firstLabel });

    if (!authoringOn) {
      noteEl.textContent = t('Adding new Keep pins is currently turned off. Saved rules are still checked.');
      noteEl.hidden = false;
    }

    for (const kind of meaningful) {
      const reqRules = selectedIds
        .map((id) => constraintSet.constraints.find((c) => c.objectId === id && c.kind === kind && c.tier === 'required'))
        .filter((c): c is ProtectionConstraintV1 => Boolean(c));
      const personalActive = selectedIds.every((id) =>
        constraintSet.constraints.some((c) => c.objectId === id && c.kind === kind && c.tier === 'personal'),
      );

      const row = doc.createElement('div');
      row.className = 'ctx-keep-menu__row';
      row.setAttribute('data-keep-option', kind);

      const info = doc.createElement('div');
      info.className = 'ctx-keep-menu__info';
      const labelRow = doc.createElement('div');
      labelRow.className = 'ctx-keep-menu__label-row';
      const title = doc.createElement('span');
      title.className = 'ctx-keep-menu__prop';
      title.textContent = constraintKindLabel(kind);
      labelRow.appendChild(title);

      if (reqRules.length > 0) {
        const badge = doc.createElement('span');
        badge.className = 'ctx-keep-badge ctx-keep-badge--required';
        badge.textContent = t('Required');
        labelRow.appendChild(badge);
      } else if (personalActive) {
        const badge = doc.createElement('span');
        badge.className = 'ctx-keep-badge ctx-keep-badge--personal';
        badge.textContent = t('Pinned');
        labelRow.appendChild(badge);
      }

      const desc = doc.createElement('p');
      desc.className = 'ctx-keep-menu__desc';
      if (reqRules.length > 0 && reqRules[0]?.authority) {
        desc.textContent = t('{effect} Source: {source}. {who} may change this rule.', {
          effect: propertyEffectCopy(kind),
          source: reqRules[0].authority.source,
          who: reqRules[0].authority.whoMayChange,
        });
      } else {
        desc.textContent = propertyEffectCopy(kind);
      }

      info.append(labelRow, desc);

      const propName = constraintKindLabel(kind);
      const toggleBtn = doc.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'ctx-btn';
      toggleBtn.setAttribute('data-keep-toggle', kind);
      toggleBtn.setAttribute('data-keep-kind', kind);
      toggleBtn.setAttribute('aria-pressed', String(reqRules.length > 0 || personalActive));

      if (reqRules.length > 0) {
        toggleBtn.disabled = true;
        toggleBtn.setAttribute('aria-disabled', 'true');
        toggleBtn.textContent = t('Required');
        toggleBtn.setAttribute('aria-label', t('{prop} (Required)', { prop: propName }));
        const auth = reqRules[0]?.authority;
        toggleBtn.title = auth
          ? t('Required by {source}. {who} may change this rule.', { source: auth.source, who: auth.whoMayChange })
          : t('Required policy rule cannot be released here.');
      } else if (!authoringOn) {
        toggleBtn.disabled = true;
        toggleBtn.setAttribute('aria-disabled', 'true');
        toggleBtn.textContent = personalActive ? t('Pinned') : t('Off');
        toggleBtn.setAttribute(
          'aria-label',
          personalActive
            ? t('{prop} pinned (authoring turned off)', { prop: propName })
            : t('{prop} off (authoring turned off)', { prop: propName }),
        );
      } else {
        toggleBtn.textContent = personalActive ? t('Release') : t('Keep');
        toggleBtn.setAttribute(
          'aria-label',
          personalActive
            ? t('Release {prop}', { prop: propName })
            : t('Keep {prop}', { prop: propName }),
        );
        toggleBtn.addEventListener('click', () => {
          ctx.commands.toggleKeepConstraint?.(selectedIds, kind);
          safeAnnounce(
            personalActive
              ? t('Released personal {prop} pin on {name}. Undo to restore.', {
                prop: propName.toLowerCase(),
                name: firstLabel,
              })
              : t('Kept {prop} on {name}.', {
                prop: propName.toLowerCase(),
                name: firstLabel,
              }),
          );
          opts.onChanged?.();
          render(opts.getContext());
        });
      }

      row.append(info, toggleBtn);
      listEl.appendChild(row);
    }

    // Surface preserved unknown future constraints read-only so nothing vanishes silently.
    const unknowns = constraintSet.constraints.filter(
      (c) => selectedIds.includes(c.objectId) && !isKnownConstraintKind(c.kind),
    );
    for (const unk of unknowns) {
      const row = doc.createElement('div');
      row.className = 'ctx-keep-menu__row ctx-keep-menu__row--unknown';
      row.setAttribute('data-keep-unknown', unk.kind);
      const text = doc.createElement('p');
      text.className = 'ctx-keep-menu__desc';
      text.textContent = t('Preserved newer constraint "{kind}" (kept untouched).', { kind: unk.kind });
      row.appendChild(text);
      listEl.appendChild(row);
    }

    if (focusedKind) {
      const restoreBtn = listEl.querySelector<HTMLButtonElement>(`[data-keep-kind="${focusedKind}"]`);
      if (restoreBtn && !restoreBtn.disabled) {
        restoreBtn.focus({ preventScroll: true });
      }
    }
  };

  const open = (originEl?: HTMLElement | null): void => {
    const ctx = opts.getContext();
    if (!ctx.selection.length || ctx.surface !== 'design') return;
    returnFocusEl = originEl ?? (doc.activeElement instanceof HTMLElement ? doc.activeElement : null);
    openState = true;
    panel.hidden = false;
    render(ctx);
    const firstBtn = panel.querySelector<HTMLButtonElement>('button:not(:disabled)');
    (firstBtn ?? closeBtn).focus({ preventScroll: true });
  };

  closeBtn.addEventListener('click', () => close(true));
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  });

  return {
    el: panel,
    isOpen: () => openState,
    open,
    close,
    sync: (ctx) => {
      if (openState) render(ctx);
    },
    destroy() {
      panel.remove();
    },
  };
}

/**
 * Render the accessible "What stays" protection summary inside the Try
 * variations panel before the 3 preview options.
 * Clearly distinguishes required rules (with source and who may change them)
 * from personal pins (with undoable Release buttons when authoring is enabled).
 */
export function renderWhatStaysSummary(
  container: HTMLElement,
  ctx: ActionContext,
  summary: ActiveProtectionsSummary,
  opts: {
    storage?: Storage;
    onReleasePersonal?(objectId: string, kind: KnownConstraintKind): void;
  } = {},
): void {
  const doc = container.ownerDocument;
  container.textContent = '';

  if (summary.totalCount === 0) {
    container.hidden = true;
    return;
  }

  const authoringOn = ctx.whatStaysAuthoringEnabled ?? isWhatStaysAuthoringEnabled(opts.storage);
  container.hidden = false;
  container.setAttribute('aria-label', t('What stays while exploring'));

  const lead = doc.createElement('p');
  lead.className = 'ctx-keep-summary__lead';
  lead.setAttribute('data-what-stays-lead', '');
  lead.textContent = summary.plainSummary;
  container.appendChild(lead);

  const list = doc.createElement('ul');
  list.className = 'ctx-keep-summary__list';

  // Required rules FIRST (matching engine precedence).
  for (const entry of summary.required) {
    const li = doc.createElement('li');
    li.className = 'ctx-keep-summary__item ctx-keep-summary__item--required';
    li.setAttribute('data-what-stays-entry', 'required');
    li.setAttribute('data-object-id', entry.objectId);
    const shield = safeIcon(doc, 'shield', 13);
    if (shield) li.appendChild(shield);
    const text = doc.createElement('span');
    text.textContent = entry.description;
    li.appendChild(text);
    list.appendChild(li);
  }

  // Personal pins SECOND (undoable release, clearly separated from required rules).
  for (const entry of summary.personal) {
    const li = doc.createElement('li');
    li.className = 'ctx-keep-summary__item ctx-keep-summary__item--personal';
    li.setAttribute('data-what-stays-entry', 'personal');
    li.setAttribute('data-object-id', entry.objectId);
    const pin = safeIcon(doc, 'pin', 13);
    if (pin) li.appendChild(pin);
    const text = doc.createElement('span');
    text.textContent = entry.description;
    li.appendChild(text);

    if (authoringOn && entry.canReleasePersonal && isKnownConstraintKind(entry.constraint.kind) && opts.onReleasePersonal) {
      const kind = entry.constraint.kind;
      const relBtn = doc.createElement('button');
      relBtn.type = 'button';
      relBtn.className = 'ctx-btn ctx-btn--ghost ctx-keep-summary__release';
      relBtn.setAttribute('data-release-personal', `${entry.objectId}:${kind}`);
      relBtn.textContent = t('Release');
      relBtn.setAttribute(
        'aria-label',
        t('Release personal {prop} pin on {name} (undoable)', {
          prop: entry.kindLabel.toLowerCase(),
          name: entry.objectName,
        }),
      );
      relBtn.addEventListener('click', () => {
        opts.onReleasePersonal?.(entry.objectId, kind);
      });
      li.appendChild(relBtn);
    }
    list.appendChild(li);
  }

  // Preserved unknown future constraints.
  for (const entry of summary.unknown) {
    const li = doc.createElement('li');
    li.className = 'ctx-keep-summary__item ctx-keep-summary__item--unknown';
    li.setAttribute('data-what-stays-entry', 'unknown');
    const text = doc.createElement('span');
    text.textContent = entry.description;
    li.appendChild(text);
    list.appendChild(li);
  }

  container.appendChild(list);
}

/**
 * Render exact conflict explanations and actionable safe alternatives when no
 * variation can satisfy all active constraints on the current page.
 */
export function renderConflictAndAlternatives(
  container: HTMLElement,
  conflicts: readonly ConstraintConflict[],
  alternatives: readonly SafeAlternative[],
  opts: {
    authoringEnabled?: boolean;
    onApplyAlternative?(alt: SafeAlternative): void;
  } = {},
): void {
  const doc = container.ownerDocument;
  container.textContent = '';

  const authoringOn = opts.authoringEnabled !== false;
  const visibleAlts = authoringOn
    ? alternatives
    : alternatives.filter((alt) => alt.kind !== 'release-personal');

  if (!conflicts.length && !visibleAlts.length) {
    container.hidden = true;
    return;
  }

  container.hidden = false;

  if (conflicts.length > 0) {
    const conflictWrap = doc.createElement('div');
    conflictWrap.className = 'ctx-keep-conflicts';
    conflictWrap.setAttribute('role', 'alert');
    conflictWrap.setAttribute('data-what-stays-conflicts', '');

    for (const conflict of conflicts) {
      const p = doc.createElement('p');
      p.className = 'ctx-keep-conflict__msg';
      p.setAttribute('data-conflict-objects', conflict.objectIds.join(','));
      const alertGlyph = safeIcon(doc, 'alert', 14);
      if (alertGlyph) p.appendChild(alertGlyph);
      const span = doc.createElement('span');
      const authText = conflict.authorities.length
        ? ` ${conflict.authorities.map((a) => t('Source: {source} ({who} may change this rule).', { source: a.source, who: a.whoMayChange })).join(' ')}`
        : '';
      span.textContent = `${conflict.message}${authText}`;
      p.appendChild(span);
      conflictWrap.appendChild(p);
    }
    container.appendChild(conflictWrap);
  }

  if (visibleAlts.length > 0) {
    const altWrap = doc.createElement('div');
    altWrap.className = 'ctx-keep-alts';
    altWrap.setAttribute('data-what-stays-alternatives', '');

    const heading = doc.createElement('p');
    heading.className = 'ctx-keep-alts__title';
    heading.textContent = t('Safe alternatives (required rules stay intact):');
    altWrap.appendChild(heading);

    const actions = doc.createElement('div');
    actions.className = 'ctx-keep-alts__actions';
    for (const alt of visibleAlts) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'ctx-btn';
      btn.setAttribute('data-safe-alternative', alt.kind);
      btn.setAttribute('data-safe-alternative-id', alt.id);
      btn.title = alt.description;
      btn.textContent = alt.label;
      btn.addEventListener('click', () => {
        opts.onApplyAlternative?.(alt);
      });
      actions.appendChild(btn);
    }
    altWrap.appendChild(actions);
    container.appendChild(altWrap);
  }
}

/** Build a summary straight from an `ActionContext`. */
export function summaryForContext(ctx: ActionContext): ActiveProtectionsSummary {
  const objects = documentObjectsForContext(ctx);
  const constraintSet = activeConstraintsForContext(ctx);
  return summarizeActiveProtections(objects, constraintSet, ctx.textDocument);
}
