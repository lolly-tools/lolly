// SPDX-License-Identifier: MPL-2.0
/**
 * Safe play ("Try variations") surface (Plan 424).
 *
 * Computes up to three genuine, deterministic alternatives inside a disposable
 * preview of the current revision without mutating saved work. Provides both
 * hold-to-compare and a persistent Compare toggle, Keep both (named sibling),
 * single-step Apply through normal undo history, exact Cancel restoration
 * (selection, undo state, canvas position, focus), More like this after choosing
 * a direction, roving radiogroup keyboard navigation, and strict guards against
 * own/inherited locks, missing fonts, no-op commits, and remote changes.
 */

import {
  evaluateConstrainedVariants,
  validateConstraints,
  type ConstraintConflict,
  type KnownConstraintKind,
  type SafeAlternative,
} from '../../../../engine/src/what-stays.ts';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import {
  collectContextWarnings,
  lockedSelectionItems,
  resolveActionScope,
  type ActionContext,
  type CanvasPositionSnapshot,
  type UtilityInputSnapshot,
} from '../lib/action-registry.ts';
import { icon, type IconName } from '../lib/icons.ts';
import { flashPlayState, setPlayState } from '../lib/shell-play.ts';
import { isTypingTarget } from '../lib/typing-target.ts';
import {
  activeConstraintsForContext,
  documentObjectsForContext,
  isWhatStaysAuthoringEnabled,
} from '../lib/what-stays-controls.ts';
import {
  renderConflictAndAlternatives,
  renderWhatStaysSummary,
  summaryForContext,
} from './what-stays-ui.ts';

export type VariationDirection = string;

export interface VariationPatch {
  /** Exact target box ids covered by `boxPatches`. */
  targetIds?: readonly string[];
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
  /** Called whenever a new base revision is snapshotted (open or Refresh). */
  onCaptureBase?(ctx: ActionContext, revision: string): void;
  /** Live lock check covering every patched target id (including inherited group locks). */
  isCandidateLocked?(candidate: VariationCandidate, ctx: ActionContext): boolean;
  /** Commit the chosen variation ONCE through normal undo history. Returns true iff a mutation occurred. */
  onCommit(candidate: VariationCandidate, ctx: ActionContext): boolean | Promise<boolean>;
  onApplied?(candidate: VariationCandidate, ctx: ActionContext): void;
  /** Create a named sibling from the compared revision without mutating the original. Returns true iff created. */
  onKeepBoth?(candidate: VariationCandidate, siblingName: string, ctx: ActionContext): boolean | Promise<boolean>;
  /** Restore exact selection ids (in original order) on Cancel. */
  onRestoreSelection?(ids: readonly string[]): void;
  /** Undoable release of a personal pin directly from the pre-Try summary (Plan 426). */
  onReleasePersonalConstraint?(objectId: string, kind: KnownConstraintKind): void;
  /** Apply a validated safe alternative when constraints conflict (Plan 426). */
  onApplySafeAlternative?(alt: SafeAlternative, ctx: ActionContext): boolean | Promise<boolean>;
  /** Optional storage override for feature-flag reads in tests. */
  storage?: Storage;
  /** Lifecycle notification when the Try surface closes. */
  onClose?(outcome: 'applied' | 'kept-both' | 'cancelled'): void;
  /** Fallback focus target if the original opener became hidden or disconnected. */
  fallbackFocus?(): HTMLElement | null;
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

/** Return every target id referenced by a variation candidate. */
export function candidateTargetIds(candidate: VariationCandidate | null): readonly string[] {
  if (!candidate) return [];
  if (candidate.patch.targetIds?.length) return candidate.patch.targetIds;
  if (candidate.patch.boxPatches) return Object.keys(candidate.patch.boxPatches);
  return [];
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
  if (!ids.length) return [];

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
          targetIds: ids,
          boxPatches: buildBoxPatches({ fontSize: Math.round(baseSize * scales[0]!), weight: '700' }),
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
          targetIds: ids,
          boxPatches: buildBoxPatches({ fontSize: Math.round(baseSize * scales[1]!), weight: '800' }),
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
          targetIds: ids,
          boxPatches: buildBoxPatches({ fontSize: Math.round(baseSize * scales[2]!), weight: '600' }),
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
          targetIds: ids,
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
          targetIds: ids,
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
          targetIds: ids,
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
          targetIds: ids,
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
          targetIds: ids,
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
          targetIds: ids,
          boxPatches: buildBoxPatches({ fontSize: Math.max(14, Math.round(baseSize * factors[2]!)) }),
          summary: t('Text sized to {size}px.', { size: String(Math.max(14, Math.round(baseSize * factors[2]!))) }),
        },
      },
    ];
  }

  const contrastColor = baseColor.toLowerCase() === '#111827' ? '#0f5132' : '#111827';
  const altColor = baseColor.toLowerCase() === '#1d4ed8' ? '#7c2d12' : '#1d4ed8';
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
        targetIds: ids,
        boxPatches: buildBoxPatches({ fontSize: biggerSize, weight: '700' }),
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
        targetIds: ids,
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
        targetIds: ids,
        boxPatches: buildBoxPatches({ fontSize: compactSize }),
        summary: t('Adjusts size to {size}px for cleaner line breaks.', { size: String(compactSize) }),
      },
    },
    {
      id: `text-accent-ink-r${step}`,
      label: t('Accent ink'),
      description: t('Gives the headline a distinct accent tone.'),
      direction: 'high-contrast',
      round: step,
      patch: {
        targetIds: ids,
        boxPatches: buildBoxPatches({ color: altColor }),
        summary: t('Updates text colour to {color}.', { color: altColor }),
      },
    },
  ];
}

/**
 * Photo framing variations using Design's real renderer fields (`fit`, `imgpos`,
 * and `imageFraming: { x, y, zoom }` as read by `community/design/hooks.js`).
 */
function photoVariations(
  ctx: ActionContext,
  direction: VariationDirection | undefined,
  round: number,
): VariationCandidate[] {
  const step = roundStep(round);
  const ids = ctx.selection.map((item) => item.id);
  if (!ids.length) return [];

  const buildBoxPatches = (fields: Record<string, unknown>): Record<string, Record<string, unknown>> => {
    const out: Record<string, Record<string, unknown>> = {};
    for (const id of ids) out[id] = { ...fields };
    return out;
  };

  if (direction === 'focal-crop' && step > 0) {
    const zoomCenter = Math.min(200, 120 + step * 15);
    const zoomUpper = Math.min(200, 118 + step * 12);
    const zoomWide = Math.min(180, 108 + step * 8);
    return [
      {
        id: `photo-crop-centre-r${step}`,
        label: t('Closer centre'),
        description: t('Zooms in gently around the middle of the photo.'),
        direction: 'focal-crop',
        round: step,
        patch: {
          targetIds: ids,
          boxPatches: buildBoxPatches({
            fit: 'cover',
            imgpos: 'center',
            imageFraming: { x: 50, y: 50, zoom: zoomCenter },
          }),
          summary: t('Centred framing at {pct}% zoom.', { pct: String(zoomCenter) }),
        },
      },
      {
        id: `photo-crop-upper-r${step}`,
        label: t('Upper subject'),
        description: t('Favours the upper third for portraits and faces.'),
        direction: 'focal-crop',
        round: step,
        patch: {
          targetIds: ids,
          boxPatches: buildBoxPatches({
            fit: 'cover',
            imgpos: 'top',
            imageFraming: { x: 50, y: 20, zoom: zoomUpper },
          }),
          summary: t('Upper-third framing at {pct}% zoom.', { pct: String(zoomUpper) }),
        },
      },
      {
        id: `photo-crop-wide-r${step}`,
        label: t('Wide frame'),
        description: t('Keeps wider horizontal framing with a subtle zoom.'),
        direction: 'focal-crop',
        round: step,
        patch: {
          targetIds: ids,
          boxPatches: buildBoxPatches({
            fit: 'cover',
            imgpos: 'center',
            imageFraming: { x: 50, y: 50, zoom: zoomWide },
          }),
          summary: t('Wide cover framing at {pct}% zoom.', { pct: String(zoomWide) }),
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
        targetIds: ids,
        boxPatches: buildBoxPatches({ fit: 'cover', imgpos: 'center', imageFraming: null }),
        summary: t('Sets photo fit to Cover centred.'),
      },
    },
    {
      id: `photo-fit-whole-r${step}`,
      label: t('Show whole photo'),
      description: t('Keeps every edge of the original photo visible inside the frame.'),
      direction: 'fit-whole',
      round: step,
      patch: {
        targetIds: ids,
        boxPatches: buildBoxPatches({ fit: 'contain', imgpos: 'center', imageFraming: null }),
        summary: t('Sets photo fit to Contain.'),
      },
    },
    {
      id: `photo-focal-crop-r${step}`,
      label: t('Closer crop'),
      description: t('Steps closer to the subject with a clean centred framing.'),
      direction: 'focal-crop',
      round: step,
      patch: {
        targetIds: ids,
        boxPatches: buildBoxPatches({
          fit: 'cover',
          imgpos: 'center',
          imageFraming: { x: 50, y: 50, zoom: 120 },
        }),
        summary: t('Applies Cover fit with 120% centred framing.'),
      },
    },
    {
      id: `photo-top-focus-r${step}`,
      label: t('Top focus'),
      description: t('Anchors the upper subject cleanly inside the frame.'),
      direction: 'focal-crop',
      round: step,
      patch: {
        targetIds: ids,
        boxPatches: buildBoxPatches({ fit: 'cover', imgpos: 'top', imageFraming: null }),
        summary: t('Sets photo fit to Cover aligned top.'),
      },
    },
  ];
}

/**
 * Utility variations derived strictly from real declared inputs on the running
 * tool (never hard-coded to QR Code or invented field names).
 */
function utilityVariations(
  ctx: ActionContext,
  direction: VariationDirection | undefined,
  round: number,
): VariationCandidate[] {
  const step = roundStep(round);
  const inputs = (ctx.utilityInputs ?? []).filter((inp) => !inp.locked);
  if (!inputs.length) return [];

  const out: VariationCandidate[] = [];
  const push = (cand: VariationCandidate): void => {
    if (out.length < MAX_VARIATIONS && !out.some((x) => x.id === cand.id)) out.push(cand);
  };

  // If the user chose a specific input direction for "More like this", prioritise that input.
  const ordered: UtilityInputSnapshot[] = direction
    ? [...inputs.filter((inp) => inp.id === direction), ...inputs.filter((inp) => inp.id !== direction)]
    : inputs;

  for (const inp of ordered) {
    if (out.length >= MAX_VARIATIONS) break;
    if (inp.options && inp.options.length >= 2) {
      const curStr = String(inp.value ?? '');
      const others = inp.options.filter((opt) => opt.value !== curStr);
      const offset = step % Math.max(1, others.length);
      for (let i = 0; i < others.length && out.length < MAX_VARIATIONS; i++) {
        const opt = others[(i + offset) % others.length]!;
        push({
          id: `util-${inp.id}-${opt.value}-r${step}`,
          label: `${inp.label}: ${opt.label}`,
          description: t('Switches {field} to {value}.', { field: inp.label, value: opt.label }),
          direction: inp.id,
          round: step,
          patch: {
            inputPatches: { [inp.id]: opt.value },
            summary: t('Sets {field} to {value}.', { field: inp.label, value: opt.label }),
          },
        });
        if (!direction) break;
      }
      continue;
    }

    if (inp.control === 'checkbox' || inp.control === 'toggle' || typeof inp.value === 'boolean') {
      const next = !inp.value;
      push({
        id: `util-${inp.id}-${String(next)}-r${step}`,
        label: next ? t('Enable {field}', { field: inp.label }) : t('Disable {field}', { field: inp.label }),
        description: next
          ? t('Turns on {field} for this output.', { field: inp.label })
          : t('Turns off {field} for this output.', { field: inp.label }),
        direction: inp.id,
        round: step,
        patch: {
          inputPatches: { [inp.id]: next },
          summary: t('{field}: {state}.', { field: inp.label, state: next ? t('On') : t('Off') }),
        },
      });
      continue;
    }

    if ((inp.control === 'number' || inp.control === 'range' || typeof inp.value === 'number') && Number.isFinite(Number(inp.value))) {
      const cur = Number(inp.value);
      const delta = (inp.step && inp.step > 0 ? inp.step : Math.max(1, Math.round(Math.abs(cur) * 0.2) || 1)) * (step + 1);
      const hi = inp.max !== undefined ? Math.min(inp.max, cur + delta) : cur + delta;
      const lo = inp.min !== undefined ? Math.max(inp.min, cur - delta) : Math.max(0, cur - delta);
      if (hi !== cur) {
        push({
          id: `util-${inp.id}-up-${hi}-r${step}`,
          label: t('More {field} ({val})', { field: inp.label, val: String(hi) }),
          description: t('Increases {field} from {from} to {to}.', { field: inp.label, from: String(cur), to: String(hi) }),
          direction: inp.id,
          round: step,
          patch: {
            inputPatches: { [inp.id]: hi },
            summary: t('Sets {field} to {val}.', { field: inp.label, val: String(hi) }),
          },
        });
      }
      if (lo !== cur && (direction === inp.id || out.length < MAX_VARIATIONS)) {
        push({
          id: `util-${inp.id}-down-${lo}-r${step}`,
          label: t('Less {field} ({val})', { field: inp.label, val: String(lo) }),
          description: t('Decreases {field} from {from} to {to}.', { field: inp.label, from: String(cur), to: String(lo) }),
          direction: inp.id,
          round: step,
          patch: {
            inputPatches: { [inp.id]: lo },
            summary: t('Sets {field} to {val}.', { field: inp.label, val: String(lo) }),
          },
        });
      }
    }
  }

  return out;
}

function framingEqual(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): { x: number; y: number; zoom: number } | null => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const rec = v as Record<string, unknown>;
    const x = Number(rec.x);
    const y = Number(rec.y);
    const zoom = Number(rec.zoom);
    return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(zoom) ? { x, y, zoom } : null;
  };
  const na = norm(a);
  const nb = norm(b);
  if (!na && !nb) return true;
  if (!na || !nb) return false;
  return na.x === nb.x && na.y === nb.y && na.zoom === nb.zoom;
}

/** True when `candidate` would make zero change to every targeted selection item. */
function isNoOpCandidate(ctx: ActionContext, candidate: VariationCandidate): boolean {
  const boxPatches = candidate.patch.boxPatches;
  if (!boxPatches) return false;
  const byId = new Map(ctx.selection.map((item) => [item.id, item]));
  for (const [id, patch] of Object.entries(boxPatches)) {
    const item = byId.get(id);
    if (!item) continue;
    if ('fontSize' in patch && patch.fontSize !== item.fontSize) return false;
    if ('color' in patch && String(patch.color ?? '').toLowerCase() !== String(item.color ?? '').toLowerCase()) return false;
    if ('weight' in patch) return false;
    if ('fit' in patch && (patch.fit ?? 'contain') !== (item.fit ?? 'contain')) return false;
    if ('imgpos' in patch && String(patch.imgpos ?? 'center') !== String(item.imgpos || 'center')) return false;
    if ('imageFraming' in patch && !framingEqual(patch.imageFraming, item.imageFraming)) return false;
  }
  return Object.keys(boxPatches).length > 0;
}

/**
 * Pure, deterministic variation generator returning up to `limit` (max 3)
 * genuine, non-no-op alternatives backed by real supported mutations, or `[]`
 * when the current scope/selection has no supported variation targets.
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
  else if (scope === 'utility') list = utilityVariations(ctx, opts.direction, round);
  else list = [];

  return list.filter((cand) => !isNoOpCandidate(ctx, cand)).slice(0, limit);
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
  let baseTargetName = '';
  let baseLockedById = new Map<string, boolean>();
  let savedCanvasPos: CanvasPositionSnapshot | null = null;
  let returnFocusEl: HTMLElement | null = null;
  let actionError: string | null = null;
  let activeConflicts: readonly ConstraintConflict[] = [];
  let activeAlternatives: readonly SafeAlternative[] = [];
  let destroyed = false;

  const root = doc.createElement('section');
  root.className = 'ctx-try surface--frosted';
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

  // Accessible "What stays" protection summary before previewing alternatives (Plan 426)
  const summaryEl = doc.createElement('section');
  summaryEl.className = 'ctx-keep-summary';
  summaryEl.setAttribute('data-what-stays-summary', '');
  summaryEl.hidden = true;

  // Conflict details & safe alternatives when nothing fits under active constraints (Plan 426)
  const conflictEl = doc.createElement('div');
  conflictEl.className = 'ctx-keep-conflict-panel';
  conflictEl.setAttribute('data-what-stays-conflict-panel', '');
  conflictEl.hidden = true;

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

  root.append(header, summaryEl, alertsEl, conflictEl, listEl, footer);
  opts.stageEl.appendChild(root);

  const currentCandidate = (): VariationCandidate | null =>
    items.find((item) => item.id === selectedId) ?? null;

  const isComparing = (): boolean => compareToggleOn || compareHoldOn;

  const isCandidateLocked = (cand: VariationCandidate | null, ctx: ActionContext): boolean => {
    if (cand && opts.isCandidateLocked?.(cand, ctx)) return true;
    const targets = candidateTargetIds(cand);
    if (targets.length > 0) {
      for (const id of targets) {
        if (baseLockedById.get(id) === true) return true;
        const liveItem = ctx.selection.find((item) => item.id === id);
        if (liveItem?.locked === true) return true;
      }
      return false;
    }
    return lockedSelectionItems(ctx).length > 0;
  };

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

    if (!items.length) {
      const ctx = opts.getContext();
      statusEl.textContent = activeConflicts.length
        ? t('Nothing fits without breaking active constraints. Review the conflict and safe alternatives below.')
        : ctx.surface === 'utility'
          ? t('No adjustable options are available to vary on this tool.')
          : t('Select a text layer or photo to preview variations.');
    } else if (showingOriginal) {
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
    const cand = currentCandidate();
    if (cand && isCandidateLocked(cand, ctx) && !messages.some((m) => m.tone === 'lock')) {
      messages.push({
        tone: 'lock',
        text: t('The variation target is locked. Unlock it in Layers before applying, or use Keep both to create an editable copy.'),
      });
    }
    if (remoteChanged) {
      messages.push({
        tone: 'error',
        text: t('This piece changed elsewhere while you were comparing. Refresh from latest before applying, or Keep both as a new copy.'),
      });
    }
    if (actionError) {
      messages.push({ tone: 'error', text: actionError });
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
    const locked = isCandidateLocked(cand, ctx);
    const readOnly = ctx.canEdit === false;
    const hasChoice = cand !== null;

    compareToggleBtn.disabled = !hasChoice;
    compareHoldBtn.disabled = !hasChoice;

    // "More like this" only appears after a person has chosen a direction.
    moreLikeBtn.hidden = !chosenDirection || !items.length;
    moreLikeBtn.disabled = !chosenDirection || !items.length;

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

  /** Update radio selection state and roving tabIndex IN PLACE so keyboard focus is preserved. */
  const syncCardSelectionInPlace = (): void => {
    const cards = [...listEl.querySelectorAll<HTMLButtonElement>('[data-try-card]')];
    const hasSelected = selectedId !== null && cards.some((c) => c.getAttribute('data-try-card') === selectedId);
    cards.forEach((card, index) => {
      const id = card.getAttribute('data-try-card');
      const checked = hasSelected ? id === selectedId : false;
      card.setAttribute('aria-checked', String(checked));
      card.classList.toggle('is-selected', checked);
      card.tabIndex = hasSelected ? (checked ? 0 : -1) : (index === 0 ? 0 : -1);
    });
  };

  const selectCandidate = (cand: VariationCandidate, optsSel: { focusCard?: boolean } = {}): void => {
    checkRevisionDrift();
    actionError = null;
    selectedId = cand.id;
    chosenDirection = cand.direction;
    compareToggleOn = false;
    compareHoldOn = false;
    syncCardSelectionInPlace();
    const card = listEl.querySelector<HTMLButtonElement>(`[data-try-card="${cand.id}"]`);
    if (card) {
      if (optsSel.focusCard) card.focus({ preventScroll: true });
      setPlayState(card, 'focused');
    }
    const freshCtx = opts.getContext();
    renderAlerts(freshCtx);
    syncButtons(freshCtx);
    syncPreview();
  };

  const renderCards = (preserveFocus = false): void => {
    const hadFocusInList = preserveFocus && doc.activeElement instanceof Node && listEl.contains(doc.activeElement);
    listEl.textContent = '';
    for (const cand of items) {
      const card = doc.createElement('button');
      card.type = 'button';
      card.className = 'ctx-try__card';
      card.setAttribute('role', 'radio');
      card.setAttribute('data-try-card', cand.id);
      card.setAttribute('data-try-direction', cand.direction);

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
        selectCandidate(cand);
      });
      listEl.appendChild(card);
    }
    syncCardSelectionInPlace();
    if (hadFocusInList) {
      const focusTarget = listEl.querySelector<HTMLButtonElement>('[data-try-card][tabindex="0"]');
      focusTarget?.focus({ preventScroll: true });
    }
  };

  // WAI-ARIA radiogroup arrow-key navigation (Left/Right/Up/Down/Home/End)
  listEl.addEventListener('keydown', (e) => {
    if (!items.length) return;
    const cards = [...listEl.querySelectorAll<HTMLButtonElement>('[data-try-card]')];
    if (!cards.length) return;
    const currentIdx = cards.findIndex((c) => c === doc.activeElement || c.getAttribute('data-try-card') === selectedId);
    let nextIdx = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % cards.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = currentIdx < 0 ? cards.length - 1 : (currentIdx - 1 + cards.length) % cards.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = cards.length - 1;
    }
    if (nextIdx < 0) return;
    e.preventDefault();
    const cand = items[nextIdx];
    if (cand) selectCandidate(cand, { focusCard: true });
  });

  const computeCandidates = (
    ctx: ActionContext,
    nextDirection: VariationDirection | undefined,
    nextRound: number,
  ): readonly VariationCandidate[] => {
    activeConflicts = [];
    activeAlternatives = [];
    const constraintSet = activeConstraintsForContext(ctx);
    if (!opts.generate && ctx.surface === 'design' && constraintSet.constraints.length > 0) {
      const objects = documentObjectsForContext(ctx);
      const evaluated = evaluateConstrainedVariants({
        objects,
        constraints: constraintSet,
        textDocument: ctx.textDocument,
        page: ctx.pageBounds ?? { width: 1920, height: 1080 },
        seed: ctx.variationSeed ?? 'lolly-default',
        focusObjectIds: ctx.selection.length ? ctx.selection.map((s) => s.id) : undefined,
        direction: nextDirection,
        round: nextRound,
        limit: MAX_VARIATIONS,
      });
      activeConflicts = evaluated.conflicts;
      activeAlternatives = evaluated.safeAlternatives;
      return evaluated.variants.map((v) => ({
        id: v.id,
        label: v.label,
        description: v.description,
        direction: v.direction,
        round: v.round,
        patch: {
          targetIds: v.targetIds,
          boxPatches: v.boxPatches,
          summary: v.movedSummary,
        },
      }));
    }
    return generate(ctx, { direction: nextDirection, round: nextRound, limit: MAX_VARIATIONS }).slice(0, MAX_VARIATIONS);
  };

  const renderProtectionChrome = (ctx: ActionContext): void => {
    const authoringOn = ctx.whatStaysAuthoringEnabled ?? isWhatStaysAuthoringEnabled(opts.storage);
    renderWhatStaysSummary(summaryEl, ctx, summaryForContext(ctx), {
      storage: opts.storage,
      onReleasePersonal: (objectId, kind) => {
        if (!authoringOn) return;
        if (opts.onReleasePersonalConstraint) {
          opts.onReleasePersonalConstraint(objectId, kind);
        } else {
          ctx.commands.toggleKeepConstraint?.([objectId], kind);
        }
        refreshCandidates(0, undefined);
        safeAnnounce(t('Released personal pin. Variations refreshed. Undo to restore.'));
      },
    });
    renderConflictAndAlternatives(conflictEl, activeConflicts, activeAlternatives, {
      authoringEnabled: authoringOn,
      onApplyAlternative: (alt) => {
        const liveCtx = opts.getContext();
        const liveAuthoringOn = liveCtx.whatStaysAuthoringEnabled ?? isWhatStaysAuthoringEnabled(opts.storage);
        if (alt.kind === 'release-personal' && !liveAuthoringOn) {
          actionError = t('Releasing Keep pins is currently turned off. Saved rules are still checked.');
          renderAlerts(liveCtx);
          return;
        }
        const runAlt = opts.onApplySafeAlternative
          ? Promise.resolve(opts.onApplySafeAlternative(alt, liveCtx))
          : liveCtx.commands.applySafeAlternative
            ? Promise.resolve(liveCtx.commands.applySafeAlternative(alt)).then(() => true)
            : Promise.resolve(false);
        void runAlt.then((applied) => {
          if (!applied) {
            actionError = t('Could not apply that safe alternative.');
            renderAlerts(opts.getContext());
            return;
          }
          refreshCandidates(0, undefined);
          safeAnnounce(t('Applied safe alternative: {label}.', { label: alt.label }));
        });
      },
    });
  };

  const refreshCandidates = (nextRound: number, nextDirection?: VariationDirection): void => {
    const ctx = opts.getContext();
    baseRevision = opts.getRevision();
    remoteChanged = false;
    actionError = null;
    round = nextRound;
    chosenDirection = nextDirection;
    baseTargetName = ctx.selection[0]?.name?.trim() || ctx.toolName;
    baseLockedById = new Map(ctx.selection.map((item) => [item.id, item.locked === true]));
    opts.onCaptureBase?.(ctx, baseRevision);
    items = computeCandidates(ctx, nextDirection, nextRound).slice(0, MAX_VARIATIONS);
    selectedId = nextDirection && items.length > 0 ? items[0]!.id : null;
    compareToggleOn = false;
    compareHoldOn = false;
    renderProtectionChrome(ctx);
    renderCards(true);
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
    const isVisible = (el: HTMLElement | null): el is HTMLElement =>
      Boolean(el?.isConnected && !el.hidden && !el.closest('[hidden]'));
    const target = isVisible(returnFocusEl)
      ? returnFocusEl
      : (opts.fallbackFocus?.() ?? null);
    if (isVisible(target)) {
      target.focus({ preventScroll: true });
      if (shouldFlashReturned) flashPlayState(target, 'returned');
    }
    returnFocusEl = null;
  };

  const close = (outcome: 'cancelled' | 'applied' | 'kept-both' = 'cancelled'): void => {
    if (!openState) return;
    openState = false;
    compareToggleOn = false;
    compareHoldOn = false;
    actionError = null;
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
    safeAnnounce(
      items.length
        ? t('Try variations opened. Previewing up to three alternatives without saving.')
        : statusEl.textContent || t('Try variations opened.'),
    );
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
    items = computeCandidates(ctx, dir, round).slice(0, MAX_VARIATIONS);
    selectedId = items[0]?.id ?? null;
    compareToggleOn = false;
    compareHoldOn = false;
    renderProtectionChrome(ctx);
    renderCards(true);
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

  // Apply (single commit through normal undo history; checks live locks on patched targets)
  applyBtn.addEventListener('click', () => {
    const cand = currentCandidate();
    if (!cand) return;
    const ctx = opts.getContext();
    if (isCandidateLocked(cand, ctx) || ctx.canEdit === false) {
      actionError = t('Cannot apply: the target item is locked. Unlock it in Layers or choose Keep both.');
      renderAlerts(ctx);
      syncButtons(ctx);
      safeAnnounce(actionError, true);
      return;
    }
    if (checkRevisionDrift()) {
      renderAlerts(ctx);
      syncButtons(ctx);
      safeAnnounce(t('Piece changed elsewhere. Refresh before applying, or choose Keep both.'), true);
      return;
    }
    // Revalidate saved personal + required constraints before committing (Plan 426).
    const activeConstraints = activeConstraintsForContext(ctx);
    if (ctx.surface === 'design' && activeConstraints.constraints.length > 0 && cand.patch.boxPatches) {
      const beforeObjs = documentObjectsForContext(ctx);
      const afterObjs = beforeObjs.map((o) => {
        const patch = cand.patch.boxPatches?.[o.id];
        return patch ? { ...o, ...patch } : o;
      });
      const check = validateConstraints(afterObjs, activeConstraints, {
        stage: 'variation',
        beforeObjects: beforeObjs,
        textDocument: ctx.textDocument,
        page: ctx.pageBounds,
      });
      if (!check.valid) {
        actionError = check.blockingFindings[0]?.message
          ?? t('Cannot apply: this variation breaks an active constraint.');
        renderAlerts(ctx);
        syncButtons(ctx);
        safeAnnounce(actionError, true);
        return;
      }
    }
    opts.preview.restore();
    void Promise.resolve(opts.onCommit(cand, ctx)).then((committed) => {
      if (!committed) {
        actionError = t('No changes were applied because the target could not be updated.');
        const freshCtx = opts.getContext();
        renderAlerts(freshCtx);
        syncButtons(freshCtx);
        syncPreview();
        safeAnnounce(actionError, true);
        return;
      }
      opts.onApplied?.(cand, ctx);
      safeAnnounce(t('Applied variation: {name}. Undo to revert.', { name: cand.label }));
      close('applied');
    });
  });

  // Keep both (creates a named sibling from the compared revision without mutating the original)
  keepBothBtn.addEventListener('click', () => {
    const cand = currentCandidate();
    if (!cand || !opts.onKeepBoth) return;
    const ctx = opts.getContext();
    if (ctx.canEdit === false) return;
    const baseName = baseTargetName || ctx.selection[0]?.name?.trim() || ctx.toolName;
    const siblingName = formatSiblingName(baseName, cand.label);
    opts.preview.restore();
    void Promise.resolve(opts.onKeepBoth(cand, siblingName, ctx)).then((created) => {
      if (!created) {
        actionError = t('Could not create a sibling copy from this variation.');
        const freshCtx = opts.getContext();
        renderAlerts(freshCtx);
        syncButtons(freshCtx);
        syncPreview();
        safeAnnounce(actionError, true);
        return;
      }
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
