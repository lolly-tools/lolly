// SPDX-License-Identifier: MPL-2.0
/**
 * Safe play ("Try variations") surface (Plan 424).
 *
 * Computes up to three genuine, deterministic alternatives inside a disposable
 * preview of the current revision without mutating saved work. Provides both
 * hold-to-compare and a persistent Compare toggle, Keep both (named sibling),
 * single-step Apply through normal undo history, exact Cancel restoration
 * (selection, undo state, canvas position, focus), More like this after choosing
 * a direction, and guards against locks, missing fonts, and remote changes.
 */

import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import {
  collectContextWarnings,
  lockedSelectionItems,
  resolveActionScope,
  type ActionContext,
  type CanvasPositionSnapshot,
} from '../lib/action-registry.ts';
import { icon, type IconName } from '../lib/icons.ts';
import { flashPlayState, setPlayState } from '../lib/shell-play.ts';
import { isTypingTarget } from '../lib/typing-target.ts';

export type VariationDirection = string;

export interface VariationPatch {
  /** Per-box field patches for Design canvas selections (read-only during preview). */
  boxPatches?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** Top-level input patches for utility tools (read-only during preview). */
  inputPatches?: Readonly<Record<string, unknown>>;
  /** Plain-language summary of what changed. */
  summary: string;
}

export interface VariationCandidate {
  id: string;
  label: string;
  description: string;
  direction: VariationDirection;
  round: number;
  patch: VariationPatch;
}

export interface VariationPreviewAdapter {
  /** Show a disposable preview of `candidate`, or the original when `showingOriginal` is true. */
  show(candidate: VariationCandidate | null, showingOriginal: boolean): void;
  /** Remove every temporary preview override and restore the untouched canvas view. */
  restore(): void;
}

export interface TryVariationsOpts {
  stageEl: HTMLElement;
  getContext(): ActionContext;
  getRevision(): string;
  generate?(
    ctx: ActionContext,
    opts: { direction?: VariationDirection; round: number; limit: number },
  ): readonly VariationCandidate[];
  preview: VariationPreviewAdapter;
  /** Commit the chosen variation ONCE through normal undo history. */
  onCommit(candidate: VariationCandidate, ctx: ActionContext): void | Promise<void>;
  /** Create a named sibling carrying the variation without mutating the original. */
  onKeepBoth?(candidate: VariationCandidate, siblingName: string, ctx: ActionContext): void | Promise<void>;
  /** Restore exact selection ids on Cancel. */
  onRestoreSelection?(ids: readonly string[]): void;
  /** Lifecycle notification when the Try surface closes. */
  onClose?(outcome: 'applied' | 'kept-both' | 'cancelled'): void;
}

export interface TryVariationsHandle {
  readonly el: HTMLElement;
  isOpen(): boolean;
  open(returnFocusEl?: HTMLElement | null): void;
  close(outcome?: 'cancelled' | 'applied' | 'kept-both'): void;
  candidates(): readonly VariationCandidate[];
  selectedCandidate(): VariationCandidate | null;
  isComparing(): boolean;
  hasRemoteChange(): boolean;
  notifyRevisionChange(nextRevision?: string): void;
  destroy(): void;
}

const MAX_VARIATIONS = 3;

function safeIconNode(doc: Document, name: IconName): Element | null {
  const markup = icon(name, { size: 15 });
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

/** Format a clean, plain-English sibling name when the person chooses Keep both. */
export function formatSiblingName(baseName: string, variationLabel: string): string {
  const cleanBase = baseName.trim() || t('Untitled piece');
  const cleanVar = variationLabel.trim() || t('Variation');
  return `${cleanBase} (${cleanVar})`;
}

// ── Deterministic variation generators (no randomness, zero mutation) ────────

function roundStep(round: number): number {
  return Math.max(0, Math.floor(round));
}

function textVariations(
  ctx: ActionContext,
  direction: VariationDirection | undefined,
  round: number,
): VariationCandidate[] {
  const step = roundStep(round);
  const first = ctx.selection[0];
  const baseSize = typeof first?.fontSize === 'number' && first.fontSize > 0 ? first.fontSize : 48;
  const baseColor = first?.color?.trim() || '#0c322c';
  const ids = ctx.selection.map((item) => item.id);
  const buildBoxPatches = (fields: Record<string, unknown>): Record<string, Record<string, unknown>> => {
    const out: Record<string, Record<string, unknown>> = {};
    for (const id of ids) out[id] = { ...fields };
    return out;
  };

  if (direction === 'bold-scale' && step > 0) {
    const scales = [1.22 + step * 0.06, 1.32 + step * 0.06, 1.15 + step * 0.04];
    return [
      {
        id: `text-bold-tight-r${step}`,
        label: t('Stronger headline'),
        description: t('Steps the headline size up while tightening line balance.'),
        direction: 'bold-scale',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fontSize: Math.round(baseSize * scales[0]!), weight: 700 }),
          summary: t('Headline scaled to {size}px bold.', { size: String(Math.round(baseSize * scales[0]!)) }),
        },
      },
      {
        id: `text-bold-poster-r${step}`,
        label: t('Poster display'),
        description: t('Gives the selected words dominant poster scale.'),
        direction: 'bold-scale',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fontSize: Math.round(baseSize * scales[1]!), weight: 800 }),
          summary: t('Headline scaled to {size}px display.', { size: String(Math.round(baseSize * scales[1]!)) }),
        },
      },
      {
        id: `text-bold-steady-r${step}`,
        label: t('Measured emphasis'),
        description: t('Moderate size lift that keeps longer lines comfortable.'),
        direction: 'bold-scale',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fontSize: Math.round(baseSize * scales[2]!), weight: 600 }),
          summary: t('Headline scaled to {size}px semibold.', { size: String(Math.round(baseSize * scales[2]!)) }),
        },
      },
    ];
  }

  if (direction === 'high-contrast' && step > 0) {
    const palette = step % 2 === 1
      ? ['#111827', '#0f5132', '#1d4ed8']
      : ['#0b1220', '#7c2d12', '#1e3a8a'];
    return [
      {
        id: `text-contrast-ink-r${step}`,
        label: t('Deep ink'),
        description: t('Maximum legibility against light backgrounds.'),
        direction: 'high-contrast',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ color: palette[0]! }),
          summary: t('Text colour set to {color}.', { color: palette[0]! }),
        },
      },
      {
        id: `text-contrast-brand-r${step}`,
        label: t('Rich accent'),
        description: t('High-contrast accent ink tuned for headlines.'),
        direction: 'high-contrast',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ color: palette[1]! }),
          summary: t('Text colour set to {color}.', { color: palette[1]! }),
        },
      },
      {
        id: `text-contrast-calm-r${step}`,
        label: t('Cool contrast'),
        description: t('Crisp dark blue ink that separates from warm photography.'),
        direction: 'high-contrast',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ color: palette[2]! }),
          summary: t('Text colour set to {color}.', { color: palette[2]! }),
        },
      },
    ];
  }

  if (direction === 'compact-fit' && step > 0) {
    const factors = [0.86, 0.78, 0.92];
    return [
      {
        id: `text-compact-fit-r${step}`,
        label: t('Neat two-line fit'),
        description: t('Reduces text size slightly so long headlines fit cleanly.'),
        direction: 'compact-fit',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fontSize: Math.max(14, Math.round(baseSize * factors[0]!)) }),
          summary: t('Text sized to {size}px.', { size: String(Math.max(14, Math.round(baseSize * factors[0]!))) }),
        },
      },
      {
        id: `text-compact-quiet-r${step}`,
        label: t('Quiet caption'),
        description: t('Leaves generous breathing room around the surrounding artwork.'),
        direction: 'compact-fit',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fontSize: Math.max(12, Math.round(baseSize * factors[1]!)) }),
          summary: t('Text sized to {size}px.', { size: String(Math.max(12, Math.round(baseSize * factors[1]!))) }),
        },
      },
      {
        id: `text-compact-balanced-r${step}`,
        label: t('Balanced trim'),
        description: t('Subtle tightening that keeps prominence while avoiding wrap.'),
        direction: 'compact-fit',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fontSize: Math.max(14, Math.round(baseSize * factors[2]!)) }),
          summary: t('Text sized to {size}px.', { size: String(Math.max(14, Math.round(baseSize * factors[2]!))) }),
        },
      },
    ];
  }

  const contrastColor = baseColor.toLowerCase() === '#111827' ? '#0f5132' : '#111827';
  const biggerSize = Math.round(baseSize * 1.18);
  const compactSize = Math.max(14, Math.round(baseSize * 0.88));
  return [
    {
      id: `text-bold-scale-r${step}`,
      label: t('Bolder scale'),
      description: t('Lifts the headline size for stronger visual hierarchy.'),
      direction: 'bold-scale',
      round: step,
      patch: {
        boxPatches: buildBoxPatches({ fontSize: biggerSize, weight: 700 }),
        summary: t('Increases size to {size}px and bold weight.', { size: String(biggerSize) }),
      },
    },
    {
      id: `text-high-contrast-r${step}`,
      label: t('Crisp contrast'),
      description: t('Shifts text ink to a sharper, high-contrast tone.'),
      direction: 'high-contrast',
      round: step,
      patch: {
        boxPatches: buildBoxPatches({ color: contrastColor }),
        summary: t('Updates text colour to {color}.', { color: contrastColor }),
      },
    },
    {
      id: `text-compact-fit-r${step}`,
      label: t('Compact fit'),
      description: t('Trims size slightly so longer words stay balanced in frame.'),
      direction: 'compact-fit',
      round: step,
      patch: {
        boxPatches: buildBoxPatches({ fontSize: compactSize }),
        summary: t('Adjusts size to {size}px for cleaner line breaks.', { size: String(compactSize) }),
      },
    },
  ];
}

function photoVariations(
  ctx: ActionContext,
  direction: VariationDirection | undefined,
  round: number,
): VariationCandidate[] {
  const step = roundStep(round);
  const ids = ctx.selection.map((item) => item.id);
  const buildBoxPatches = (fields: Record<string, unknown>): Record<string, Record<string, unknown>> => {
    const out: Record<string, Record<string, unknown>> = {};
    for (const id of ids) out[id] = { ...fields };
    return out;
  };

  if (direction === 'focal-crop' && step > 0) {
    const inset = Math.min(0.18, 0.06 + step * 0.03);
    const span = Number((1 - inset * 2).toFixed(2));
    return [
      {
        id: `photo-crop-centre-r${step}`,
        label: t('Closer centre'),
        description: t('Tightens equally around the middle of the photo.'),
        direction: 'focal-crop',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fit: 'cover', crop: { x: inset, y: inset, w: span, h: span } }),
          summary: t('Centred crop at {pct}% width.', { pct: String(Math.round(span * 100)) }),
        },
      },
      {
        id: `photo-crop-upper-r${step}`,
        label: t('Upper subject'),
        description: t('Favours the upper third for portraits and faces.'),
        direction: 'focal-crop',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fit: 'cover', crop: { x: inset, y: 0.02, w: span, h: span } }),
          summary: t('Upper-third focal crop.'),
        },
      },
      {
        id: `photo-crop-wide-r${step}`,
        label: t('Wide frame'),
        description: t('Trims top and bottom gently for a wider composition.'),
        direction: 'focal-crop',
        round: step,
        patch: {
          boxPatches: buildBoxPatches({ fit: 'cover', crop: { x: 0.02, y: inset, w: 0.96, h: span } }),
          summary: t('Wide horizontal framing.'),
        },
      },
    ];
  }

  return [
    {
      id: `photo-fill-frame-r${step}`,
      label: t('Fill frame'),
      description: t('Fills the frame edge to edge without letterbox bars.'),
      direction: 'fill-frame',
      round: step,
      patch: {
        boxPatches: buildBoxPatches({ fit: 'cover', crop: { x: 0, y: 0, w: 1, h: 1 } }),
        summary: t('Sets photo fit to Cover.'),
      },
    },
    {
      id: `photo-fit-whole-r${step}`,
      label: t('Show whole photo'),
      description: t('Keeps every edge of the original photo visible inside the frame.'),
      direction: 'fit-whole',
      round: step,
      patch: {
        boxPatches: buildBoxPatches({ fit: 'contain', crop: { x: 0, y: 0, w: 1, h: 1 } }),
        summary: t('Sets photo fit to Contain.'),
      },
    },
    {
      id: `photo-focal-crop-r${step}`,
      label: t('Closer crop'),
      description: t('Steps closer to the subject with a clean centred crop.'),
      direction: 'focal-crop',
      round: step,
      patch: {
        boxPatches: buildBoxPatches({ fit: 'cover', crop: { x: 0.08, y: 0.08, w: 0.84, h: 0.84 } }),
        summary: t('Applies a centred 84% crop.'),
      },
    },
  ];
}

function generalVariations(
  ctx: ActionContext,
  direction: VariationDirection | undefined,
  round: number,
): VariationCandidate[] {
  const step = roundStep(round);
  const tag = direction ? `${direction}-r${step}` : `r${step}`;
  const isUtility = ctx.surface === 'utility';
  if (isUtility) {
    return [
      {
        id: `utility-clean-${tag}`,
        label: step > 0 ? t('Crisp quiet margin ({n})', { n: String(step + 1) }) : t('Crisp quiet margin'),
        description: t('Adds clean breathing room around the generated output.'),
        direction: direction || 'clean-margin',
        round: step,
        patch: {
          inputPatches: { margin: 4 + step, contrast: 'high' },
          summary: t('Sets quiet margin to {n} modules.', { n: String(4 + step) }),
        },
      },
      {
        id: `utility-high-contrast-${tag}`,
        label: step > 0 ? t('High contrast ({n})', { n: String(step + 1) }) : t('High contrast'),
        description: t('Maximises scan and print readability.'),
        direction: direction || 'high-contrast',
        round: step,
        patch: {
          inputPatches: { fg: '#0b1220', bg: '#ffffff', level: 'H' },
          summary: t('Switches to dark ink on pure white with high error resilience.'),
        },
      },
      {
        id: `utility-compact-${tag}`,
        label: step > 0 ? t('Compact frame ({n})', { n: String(step + 1) }) : t('Compact frame'),
        description: t('Tightens padding for labels, badges, and small placements.'),
        direction: direction || 'compact-frame',
        round: step,
        patch: {
          inputPatches: { margin: Math.max(1, 2 - Math.min(1, step)), rounded: true },
          summary: t('Uses compact framing with rounded corners.'),
        },
      },
    ];
  }

  return [
    {
      id: `piece-balanced-${tag}`,
      label: step > 0 ? t('Balanced spacing ({n})', { n: String(step + 1) }) : t('Balanced spacing'),
      description: t('Opens gentle breathing room across the composition.'),
      direction: direction || 'balanced-spacing',
      round: step,
      patch: {
        inputPatches: { layoutPreset: 'balanced', spacingStep: step + 1 },
        summary: t('Applies balanced layout spacing.'),
      },
    },
    {
      id: `piece-bold-focus-${tag}`,
      label: step > 0 ? t('Bold focus ({n})', { n: String(step + 1) }) : t('Bold focus'),
      description: t('Emphasises the main subject with stronger visual contrast.'),
      direction: direction || 'bold-focus',
      round: step,
      patch: {
        inputPatches: { layoutPreset: 'bold', contrastStep: step + 1 },
        summary: t('Emphasises primary focal contrast.'),
      },
    },
    {
      id: `piece-clean-minimal-${tag}`,
      label: step > 0 ? t('Clean minimal ({n})', { n: String(step + 1) }) : t('Clean minimal'),
      description: t('Simplifies framing so the message reads at a glance.'),
      direction: direction || 'clean-minimal',
      round: step,
      patch: {
        inputPatches: { layoutPreset: 'minimal', trimStep: step + 1 },
        summary: t('Applies clean minimal framing.'),
      },
    },
  ];
}

/**
 * Pure, deterministic variation generator returning up to `limit` (max 3)
 * genuine alternatives for the current scope without mutating any state.
 */
export function generateDeterministicVariations(
  ctx: ActionContext,
  opts: { direction?: VariationDirection; round?: number; limit?: number } = {},
): readonly VariationCandidate[] {
  const limit = Math.max(1, Math.min(MAX_VARIATIONS, opts.limit ?? MAX_VARIATIONS));
  const round = roundStep(opts.round ?? 0);
  const scope = resolveActionScope(ctx);

  let list: VariationCandidate[];
  if (scope === 'text') list = textVariations(ctx, opts.direction, round);
  else if (scope === 'photo') list = photoVariations(ctx, opts.direction, round);
  else list = generalVariations(ctx, opts.direction, round);

  return list.slice(0, limit);
}

// ── UI controller ────────────────────────────────────────────────────────────

export function mountTryVariations(opts: TryVariationsOpts): TryVariationsHandle {
  const doc = opts.stageEl.ownerDocument;
  const generate = opts.generate ?? generateDeterministicVariations;

  let openState = false;
  let baseRevision = '';
  let remoteChanged = false;
  let round = 0;
  let chosenDirection: VariationDirection | undefined;
  let items: readonly VariationCandidate[] = [];
  let selectedId: string | null = null;
  let compareToggleOn = false;
  let compareHoldOn = false;
  let initialSelectionIds: string[] = [];
  let savedCanvasPos: CanvasPositionSnapshot | null = null;
  let returnFocusEl: HTMLElement | null = null;
  let destroyed = false;

  const root = doc.createElement('section');
  root.className = 'ctx-try';
  root.hidden = true;
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', t('Try variations'));
  root.setAttribute('data-try-variations', '');
  root.setAttribute('data-export-hide', '');
  root.setAttribute('data-live-hide', '');
  root.setAttribute('data-canvas-keys', 'off');

  // Header row
  const header = doc.createElement('div');
  header.className = 'ctx-try__head';
  const titleWrap = doc.createElement('div');
  titleWrap.className = 'ctx-try__title-wrap';
  const titleEl = doc.createElement('h3');
  titleEl.className = 'ctx-try__title';
  titleEl.textContent = t('Try variations');
  const statusEl = doc.createElement('span');
  statusEl.className = 'ctx-try__status';
  statusEl.setAttribute('data-try-status', '');
  statusEl.setAttribute('aria-live', 'polite');
  titleWrap.append(titleEl, statusEl);

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ctx-btn ctx-btn--ghost';
  closeBtn.setAttribute('data-try-cancel', '');
  closeBtn.setAttribute('aria-label', t('Cancel and restore original'));
  closeBtn.textContent = t('Cancel');
  header.append(titleWrap, closeBtn);

  // Required warnings & remote-change alert (never hidden)
  const alertsEl = doc.createElement('div');
  alertsEl.className = 'ctx-try__alerts';
  alertsEl.setAttribute('data-try-alerts', '');
  alertsEl.setAttribute('role', 'alert');
  alertsEl.hidden = true;

  // Candidate grid (up to 3 genuine alternatives)
  const listEl = doc.createElement('div');
  listEl.className = 'ctx-try__cards';
  listEl.setAttribute('role', 'radiogroup');
  listEl.setAttribute('aria-label', t('Choose a variation to preview'));
  listEl.setAttribute('data-try-list', '');

  // Compare & action bar
  const footer = doc.createElement('div');
  footer.className = 'ctx-try__footer';

  const compareGroup = doc.createElement('div');
  compareGroup.className = 'ctx-try__compare-group';

  const compareToggleBtn = doc.createElement('button');
  compareToggleBtn.type = 'button';
  compareToggleBtn.className = 'ctx-btn';
  compareToggleBtn.setAttribute('data-try-compare-toggle', '');
  compareToggleBtn.setAttribute('aria-pressed', 'false');
  const eyeNode = safeIconNode(doc, 'eye');
  if (eyeNode) compareToggleBtn.appendChild(eyeNode);
  const compareToggleLabel = doc.createElement('span');
  compareToggleLabel.textContent = t('Compare');
  compareToggleBtn.appendChild(compareToggleLabel);

  const compareHoldBtn = doc.createElement('button');
  compareHoldBtn.type = 'button';
  compareHoldBtn.className = 'ctx-btn';
  compareHoldBtn.setAttribute('data-try-compare-hold', '');
  compareHoldBtn.setAttribute('aria-pressed', 'false');
  compareHoldBtn.textContent = t('Hold to compare');

  const moreLikeBtn = doc.createElement('button');
  moreLikeBtn.type = 'button';
  moreLikeBtn.className = 'ctx-btn';
  moreLikeBtn.setAttribute('data-try-more-like', '');
  moreLikeBtn.hidden = true;
  moreLikeBtn.disabled = true;
  moreLikeBtn.textContent = t('More like this');

  const refreshBtn = doc.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.className = 'ctx-btn';
  refreshBtn.setAttribute('data-try-refresh', '');
  refreshBtn.hidden = true;
  refreshBtn.textContent = t('Refresh from latest');

  compareGroup.append(compareToggleBtn, compareHoldBtn, moreLikeBtn, refreshBtn);

  const commitGroup = doc.createElement('div');
  commitGroup.className = 'ctx-try__commit-group';

  const keepBothBtn = doc.createElement('button');
  keepBothBtn.type = 'button';
  keepBothBtn.className = 'ctx-btn';
  keepBothBtn.setAttribute('data-try-keep-both', '');
  keepBothBtn.textContent = t('Keep both');

  const applyBtn = doc.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className = 'ctx-btn ctx-btn--primary';
  applyBtn.setAttribute('data-try-apply', '');
  applyBtn.textContent = t('Apply');

  commitGroup.append(keepBothBtn, applyBtn);
  footer.append(compareGroup, commitGroup);

  root.append(header, alertsEl, listEl, footer);
  opts.stageEl.appendChild(root);

  const currentCandidate = (): VariationCandidate | null =>
    items.find((item) => item.id === selectedId) ?? null;

  const isComparing = (): boolean => compareToggleOn || compareHoldOn;

  const checkRevisionDrift = (): boolean => {
    if (!openState) return false;
    const latest = opts.getRevision();
    if (latest !== baseRevision) remoteChanged = true;
    return remoteChanged;
  };

  const syncPreview = (): void => {
    if (!openState) return;
    const cand = currentCandidate();
    const showingOriginal = !cand || isComparing();
    opts.preview.show(showingOriginal ? null : cand, showingOriginal);

    if (showingOriginal) {
      statusEl.textContent = cand
        ? t('Comparing with original')
        : t('Previewing original. Pick a variation to compare.');
    } else {
      statusEl.textContent = t('Previewing: {name} (not saved yet)', { name: cand.label });
    }
    compareToggleBtn.setAttribute('aria-pressed', String(compareToggleOn));
    compareHoldBtn.setAttribute('aria-pressed', String(compareHoldOn));
  };

  const renderAlerts = (ctx: ActionContext): void => {
    alertsEl.textContent = '';
    const messages: Array<{ tone: string; text: string }> = [];
    for (const warning of collectContextWarnings(ctx)) {
      messages.push({ tone: warning.tone, text: warning.text });
    }
    if (remoteChanged) {
      messages.push({
        tone: 'error',
        text: t('This piece changed elsewhere while you were comparing. Refresh from latest before applying, or Keep both as a new copy.'),
      });
    }
    if (!messages.length) {
      alertsEl.hidden = true;
      return;
    }
    alertsEl.hidden = false;
    for (const msg of messages) {
      const row = doc.createElement('p');
      row.className = `ctx-try__alert ctx-try__alert--${msg.tone}`;
      row.textContent = msg.text;
      alertsEl.appendChild(row);
    }
  };

  const syncButtons = (ctx: ActionContext): void => {
    const cand = currentCandidate();
    const locked = lockedSelectionItems(ctx).length > 0;
    const readOnly = ctx.canEdit === false;
    const hasChoice = cand !== null;

    compareToggleBtn.disabled = !hasChoice;
    compareHoldBtn.disabled = !hasChoice;

    // "More like this" only appears after a person has chosen a direction.
    moreLikeBtn.hidden = !chosenDirection;
    moreLikeBtn.disabled = !chosenDirection;

    refreshBtn.hidden = !remoteChanged;

    const applyBlocked = !hasChoice || locked || readOnly || remoteChanged;
    applyBtn.disabled = applyBlocked;
    if (locked) {
      applyBtn.setAttribute('aria-description', t('Locked item cannot be changed directly. Unlock it in Layers or use Keep both.'));
    } else if (remoteChanged) {
      applyBtn.setAttribute('aria-description', t('Refresh from latest before applying over a remote update.'));
    } else {
      applyBtn.removeAttribute('aria-description');
    }

    keepBothBtn.hidden = !opts.onKeepBoth;
    keepBothBtn.disabled = !hasChoice || readOnly;
  };

  const renderCards = (): void => {
    listEl.textContent = '';
    for (const cand of items) {
      const card = doc.createElement('button');
      card.type = 'button';
      card.className = 'ctx-try__card';
      card.setAttribute('role', 'radio');
      card.setAttribute('data-try-card', cand.id);
      card.setAttribute('data-try-direction', cand.direction);
      const checked = cand.id === selectedId;
      card.setAttribute('aria-checked', String(checked));
      if (checked) card.classList.add('is-selected');

      const nameEl = doc.createElement('span');
      nameEl.className = 'ctx-try__card-name';
      nameEl.textContent = cand.label;

      const descEl = doc.createElement('span');
      descEl.className = 'ctx-try__card-desc';
      descEl.textContent = cand.description;

      const summaryEl = doc.createElement('span');
      summaryEl.className = 'ctx-try__card-summary';
      summaryEl.textContent = cand.patch.summary;

      card.append(nameEl, descEl, summaryEl);
      card.addEventListener('click', () => {
        checkRevisionDrift();
        selectedId = cand.id;
        chosenDirection = cand.direction;
        compareToggleOn = false;
        compareHoldOn = false;
        const freshCtx = opts.getContext();
        renderCards();
        renderAlerts(freshCtx);
        syncButtons(freshCtx);
        syncPreview();
        setPlayState(card, 'focused');
      });
      listEl.appendChild(card);
    }
  };

  const refreshCandidates = (nextRound: number, nextDirection?: VariationDirection): void => {
    const ctx = opts.getContext();
    baseRevision = opts.getRevision();
    remoteChanged = false;
    round = nextRound;
    chosenDirection = nextDirection;
    items = generate(ctx, { direction: nextDirection, round: nextRound, limit: MAX_VARIATIONS }).slice(0, MAX_VARIATIONS);
    selectedId = nextDirection && items.length > 0 ? items[0]!.id : null;
    compareToggleOn = false;
    compareHoldOn = false;
    renderCards();
    renderAlerts(ctx);
    syncButtons(ctx);
    syncPreview();
  };

  const restoreFocusAndCanvas = (shouldFlashReturned: boolean): void => {
    const ctx = opts.getContext();
    if (savedCanvasPos && ctx.restoreCanvasPosition) {
      ctx.restoreCanvasPosition(savedCanvasPos);
    }
    savedCanvasPos = null;
    if (returnFocusEl?.isConnected) {
      returnFocusEl.focus({ preventScroll: true });
      if (shouldFlashReturned) flashPlayState(returnFocusEl, 'returned');
    }
    returnFocusEl = null;
  };

  const close = (outcome: 'cancelled' | 'applied' | 'kept-both' = 'cancelled'): void => {
    if (!openState) return;
    openState = false;
    compareToggleOn = false;
    compareHoldOn = false;
    opts.preview.restore();
    root.hidden = true;
    if (outcome === 'cancelled') {
      opts.onRestoreSelection?.(initialSelectionIds.slice());
      safeAnnounce(t('Cancelled variations. Original piece restored.'));
    }
    restoreFocusAndCanvas(outcome === 'cancelled');
    opts.onClose?.(outcome);
  };

  const open = (originEl?: HTMLElement | null): void => {
    if (destroyed) return;
    const ctx = opts.getContext();
    returnFocusEl = originEl ?? (doc.activeElement instanceof HTMLElement ? doc.activeElement : null);
    initialSelectionIds = ctx.selection.map((item) => item.id);
    savedCanvasPos = ctx.getCanvasPosition ? ctx.getCanvasPosition() : null;
    openState = true;
    root.hidden = false;
    refreshCandidates(0, undefined);
    const firstCard = listEl.querySelector<HTMLButtonElement>('[data-try-card]');
    (firstCard ?? closeBtn).focus({ preventScroll: true });
    safeAnnounce(t('Try variations opened. Previewing up to three alternatives without saving.'));
  };

  // Persistent Compare toggle
  compareToggleBtn.addEventListener('click', () => {
    if (compareToggleBtn.disabled) return;
    checkRevisionDrift();
    compareToggleOn = !compareToggleOn;
    const ctx = opts.getContext();
    renderAlerts(ctx);
    syncButtons(ctx);
    syncPreview();
  });

  // Hold-to-compare (pointer & keyboard hold)
  const beginHoldCompare = (): void => {
    if (compareHoldBtn.disabled) return;
    checkRevisionDrift();
    if (compareHoldOn) return;
    compareHoldOn = true;
    const ctx = opts.getContext();
    renderAlerts(ctx);
    syncButtons(ctx);
    syncPreview();
  };
  const endHoldCompare = (): void => {
    if (!compareHoldOn) return;
    compareHoldOn = false;
    syncPreview();
  };

  compareHoldBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false) return;
    beginHoldCompare();
  });
  compareHoldBtn.addEventListener('pointerup', endHoldCompare);
  compareHoldBtn.addEventListener('pointercancel', endHoldCompare);
  compareHoldBtn.addEventListener('pointerleave', endHoldCompare);
  compareHoldBtn.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      beginHoldCompare();
    }
  });
  compareHoldBtn.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      endHoldCompare();
    }
  });
  doc.addEventListener('pointerup', endHoldCompare, { passive: true });
  doc.addEventListener('pointercancel', endHoldCompare, { passive: true });

  // More like this (available once a direction is chosen)
  moreLikeBtn.addEventListener('click', () => {
    if (!chosenDirection) return;
    if (checkRevisionDrift()) {
      const ctx = opts.getContext();
      renderAlerts(ctx);
      syncButtons(ctx);
      return;
    }
    const dir = chosenDirection;
    const ctx = opts.getContext();
    round += 1;
    items = generate(ctx, { direction: dir, round, limit: MAX_VARIATIONS }).slice(0, MAX_VARIATIONS);
    selectedId = items[0]?.id ?? null;
    compareToggleOn = false;
    compareHoldOn = false;
    renderCards();
    renderAlerts(ctx);
    syncButtons(ctx);
    syncPreview();
    safeAnnounce(t('Showing more variations in the chosen direction.'));
  });

  // Refresh after a remote change during compare
  refreshBtn.addEventListener('click', () => {
    refreshCandidates(0, undefined);
    safeAnnounce(t('Variations refreshed from the latest revision.'));
  });

  // Apply (single commit through normal undo history)
  applyBtn.addEventListener('click', () => {
    const cand = currentCandidate();
    if (!cand) return;
    const ctx = opts.getContext();
    if (lockedSelectionItems(ctx).length > 0 || ctx.canEdit === false) {
      renderAlerts(ctx);
      syncButtons(ctx);
      return;
    }
    if (checkRevisionDrift()) {
      renderAlerts(ctx);
      syncButtons(ctx);
      safeAnnounce(t('Piece changed elsewhere. Refresh before applying, or choose Keep both.'), true);
      return;
    }
    opts.preview.restore();
    void Promise.resolve(opts.onCommit(cand, ctx)).then(() => {
      safeAnnounce(t('Applied variation: {name}. Undo to revert.', { name: cand.label }));
      close('applied');
    });
  });

  // Keep both (creates a named sibling without mutating the original)
  keepBothBtn.addEventListener('click', () => {
    const cand = currentCandidate();
    if (!cand || !opts.onKeepBoth) return;
    const ctx = opts.getContext();
    if (ctx.canEdit === false) return;
    const baseName = ctx.selection[0]?.name?.trim() || ctx.toolName;
    const siblingName = formatSiblingName(baseName, cand.label);
    opts.preview.restore();
    void Promise.resolve(opts.onKeepBoth(cand, siblingName, ctx)).then(() => {
      safeAnnounce(t('Kept both as "{name}".', { name: siblingName }));
      close('kept-both');
    });
  });

  closeBtn.addEventListener('click', () => close('cancelled'));

  const onRootKeyDown = (e: KeyboardEvent): void => {
    if (!openState) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close('cancelled');
      return;
    }
    if (!isTypingTarget(e.target as Element | null) && !e.metaKey && !e.ctrlKey) {
      e.stopPropagation();
    }
  };
  root.addEventListener('keydown', onRootKeyDown);

  const notifyRevisionChange = (nextRevision?: string): void => {
    if (!openState) return;
    const latest = nextRevision ?? opts.getRevision();
    if (latest === baseRevision) return;
    remoteChanged = true;
    const ctx = opts.getContext();
    renderAlerts(ctx);
    syncButtons(ctx);
    safeAnnounce(t('This piece was updated elsewhere while comparing.'), true);
  };

  return {
    el: root,
    isOpen: () => openState,
    open,
    close,
    candidates: () => items,
    selectedCandidate: currentCandidate,
    isComparing,
    hasRemoteChange: () => remoteChanged,
    notifyRevisionChange,
    destroy() {
      destroyed = true;
      if (openState) {
        openState = false;
        opts.preview.restore();
      }
      doc.removeEventListener('pointerup', endHoldCompare);
      doc.removeEventListener('pointercancel', endHoldCompare);
      root.removeEventListener('keydown', onRootKeyDown);
      root.remove();
    },
  };
}
