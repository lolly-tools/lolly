// SPDX-License-Identifier: MPL-2.0
/**
 * Shared action record registry for progressive contextual controls, keyboard
 * shortcuts, menus, and local "How do I" help (Plan 424).
 *
 * One record per supported task carries its scope, accessible name, plain-English
 * effect, local search phrases, prerequisites, preview/apply/undo semantics, and
 * delegates to existing shell commands rather than duplicating engine semantics.
 * Plan 426 (protection constraints) and Plan 427 (guided sharing) register extra
 * records onto the same registry.
 */

import { t } from '../i18n.ts';
import type { IconName } from './icons.ts';
import { fold, scoreHaystack, tokenize, type SearchField } from './search/match.ts';
import type {
  ConstrainedObject,
  KnownConstraintKind,
  PageBounds,
  ProtectionConstraintV1,
  SafeAlternative,
} from '../../../../engine/src/what-stays.ts';

export type ActionScope = 'none' | 'text' | 'photo' | 'selection' | 'utility';

export type ActionGroup = 'primary' | 'contextual' | 'detail' | 'play' | 'help';

export type ActionBlockReason =
  | 'lock'
  | 'selection'
  | 'font'
  | 'conflict'
  | 'capability'
  | 'revision'
  | 'empty';

export type ActionAvailability =
  | { available: true; warning?: string }
  | { available: false; reason: string; blockedBy?: ActionBlockReason };

export interface ActionWarning {
  id: string;
  tone: 'warning' | 'lock' | 'error';
  text: string;
  required?: boolean;
}

export interface CanvasPositionSnapshot {
  zoom?: number;
  panX?: number;
  panY?: number;
  scrollLeft?: number;
  scrollTop?: number;
}

export interface ImageFramingSpec {
  x: number;
  y: number;
  zoom: number;
}

export interface UtilityInputOption {
  value: string;
  label: string;
}

export interface UtilityInputSnapshot {
  id: string;
  label: string;
  control: string;
  value: unknown;
  options?: readonly UtilityInputOption[];
  min?: number;
  max?: number;
  step?: number;
  locked?: boolean;
}

export interface SelectedItemSnapshot {
  id: string;
  kind: 'text' | 'image' | 'frame' | 'box' | 'path' | 'other';
  name?: string;
  role?: string;
  locked?: boolean;
  hidden?: boolean;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  text?: string;
  textStory?: string;
  fontSize?: number;
  fontFamily?: string;
  fontMissing?: boolean;
  color?: string;
  fill?: string;
  imageSrc?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  fit?: 'cover' | 'contain' | 'fill';
  imgpos?: string;
  imageFraming?: ImageFramingSpec | null;
  keepConstraints?: unknown;
}

export interface ActionPreviewHandle {
  dispose(): void;
}

export interface ActionRunResult {
  applied: boolean;
  mutated?: boolean;
  message?: string;
}

export interface ActionShortcutSpec {
  key?: string;
  code?: string;
  alt?: boolean;
  shift?: boolean;
  mod?: boolean;
}

/**
 * Existing commands injected by the active surface (Design or a simple utility).
 * Records call these ports directly so engine input semantics live in one place.
 */
export interface ActionCommandPorts {
  exportPiece?(): void | Promise<void>;
  fitAll?(): void;
  fitSelection?(): void;
  undo?(): void;
  redo?(): void;
  editWords?(ids: readonly string[]): void;
  changeTextSize?(ids: readonly string[], deltaOrSize?: number): void;
  changeTextColor?(ids: readonly string[], color?: string): void;
  replacePhoto?(ids: readonly string[]): void;
  cropPhoto?(ids: readonly string[]): void;
  fitPhoto?(ids: readonly string[], mode?: 'cover' | 'contain' | 'fill'): void;
  duplicateSelection?(ids: readonly string[]): void;
  alignSelection?(ids: readonly string[], op?: string): void;
  openInspector?(section?: 'document' | 'artboard' | 'object' | 'text' | 'image'): void;
  openTryVariations?(): void;
  openHowDoI?(): void;
  openKeepMenu?(): void;
  toggleKeepConstraint?(ids: readonly string[], kind: KnownConstraintKind): void;
  applySafeAlternative?(alt: SafeAlternative): void | Promise<void>;
  toggleDetails?(expanded?: boolean): void;
  revealControl?(actionId: string): boolean;
}

export interface ActionContext {
  toolId: string;
  toolName: string;
  surface: 'design' | 'utility';
  revision: string;
  selection: readonly SelectedItemSnapshot[];
  /** Full document objects for cross-object constraint evaluation (Plan 426). */
  allObjects?: readonly ConstrainedObject[];
  /** Composed Design textDocument input for rich-text word protection (Plan 426). */
  textDocument?: unknown;
  /** Inherited or managed required policy rules for this document (Plan 426). */
  managedRules?: readonly ProtectionConstraintV1[];
  /** Active page dimensions for layout-fit and conflict detection (Plan 426). */
  pageBounds?: PageBounds;
  /** Deterministic seed for constrained variant evaluation (Plan 426). */
  variationSeed?: string | number;
  /** Independent authoring toggle; saved-rule validation stays active when false. */
  whatStaysAuthoringEnabled?: boolean;
  /** Declared runtime inputs for utility tools (used for genuine utility variations). */
  utilityInputs?: readonly UtilityInputSnapshot[];
  warnings?: readonly ActionWarning[];
  canUndo?: boolean;
  canRedo?: boolean;
  canEdit?: boolean;
  detailsExpanded?: boolean;
  currentRevision?(): string;
  getCanvasPosition?(): CanvasPositionSnapshot | null;
  restoreCanvasPosition?(pos: CanvasPositionSnapshot): void;
  commands: ActionCommandPorts;
}

export interface ActionRecord {
  id: string;
  /** Primary scope where this action is surfaced directly. */
  scope: ActionScope;
  /** Optional extra scopes where the same action also applies directly. */
  alsoScopes?: readonly ActionScope[];
  /** Accessible name shown on controls, menus, and help. */
  label: string;
  /** Plain-language description of the effect on the selected item or piece. */
  effect: string;
  /** Placement tier for progressive disclosure. */
  group: ActionGroup;
  icon?: IconName;
  /** Human-readable keyboard shortcut hint, if any. */
  shortcut?: string;
  /** Optional structured key spec for shared keyboard dispatch. */
  shortcutKey?: ActionShortcutSpec;
  /** Local keywords used by the offline "How do I" matcher. */
  keywords: readonly string[];
  /** Natural-language phrases (e.g. "make this fit", "replace photo"). */
  phrases: readonly string[];
  /** Optional DOM selector to locate and highlight this control on screen. */
  controlSelector?: string;
  /** Undo behaviour contract for callers and tests. */
  undoSemantics: 'single-step' | 'reversible-toggle' | 'non-mutating';
  /** Live prerequisite check returning an honest reason when unavailable. */
  availability(ctx: ActionContext): ActionAvailability;
  /** Optional disposable preview that never writes to saved work. */
  preview?(ctx: ActionContext): ActionPreviewHandle | null;
  /** Commit or trigger through existing shell/runtime commands. */
  run(ctx: ActionContext): ActionRunResult | Promise<ActionRunResult>;
  /** Optional undo hook delegating to normal history. */
  undo?(ctx: ActionContext): void;
}

export interface EvaluatedAction {
  record: ActionRecord;
  availability: ActionAvailability;
}

export interface ActionMatch {
  record: ActionRecord;
  availability: ActionAvailability;
  score: number;
  matchedPhrase?: string;
}

export interface ActionExecutionResult {
  executed: boolean;
  availability: ActionAvailability;
  result?: ActionRunResult;
}

export interface ActionRegistry {
  register(record: ActionRecord): () => void;
  unregister(id: string): boolean;
  get(id: string): ActionRecord | undefined;
  list(): readonly ActionRecord[];
  resolveScope(ctx: ActionContext): ActionScope;
  forScope(ctx: ActionContext, opts?: { includeDetails?: boolean }): readonly EvaluatedAction[];
  matchQuery(query: string, ctx: ActionContext, limit?: number): readonly ActionMatch[];
  execute(id: string, ctx: ActionContext): Promise<ActionExecutionResult>;
}

// ── Scope & prerequisite helpers ─────────────────────────────────────────────

/** Match a keyboard event against an ActionRecord's structured shortcut spec. */
export function matchesShortcutEvent(spec: ActionShortcutSpec, e: KeyboardEvent): boolean {
  const wantMod = Boolean(spec.mod);
  const hasMod = Boolean(e.metaKey || e.ctrlKey);
  if (wantMod !== hasMod) return false;
  if (Boolean(spec.alt) !== Boolean(e.altKey)) return false;
  if (spec.shift !== undefined && Boolean(spec.shift) !== Boolean(e.shiftKey)) return false;
  if (spec.code && e.code === spec.code) return true;
  if (spec.key && e.key.toLowerCase() === spec.key.toLowerCase()) return true;
  return false;
}

/** Resolve the active contextual scope from the current surface and selection. */
export function resolveActionScope(ctx: ActionContext): ActionScope {
  if (ctx.surface === 'utility') return 'utility';
  if (!ctx.selection.length) return 'none';
  if (ctx.selection.every((item) => item.kind === 'text')) return 'text';
  if (ctx.selection.every((item) => item.kind === 'image')) return 'photo';
  return 'selection';
}

/** True when the current selection mixes incompatible layer kinds (e.g. text + photo). */
export function isMixedSelection(ctx: ActionContext): boolean {
  if (ctx.selection.length < 2) return false;
  const firstKind = ctx.selection[0]?.kind;
  return ctx.selection.some((item) => item.kind !== firstKind);
}

/** Collect every locked item in the current selection. */
export function lockedSelectionItems(ctx: ActionContext): readonly SelectedItemSnapshot[] {
  return ctx.selection.filter((item) => item.locked === true);
}

const GENERIC_CSS_FONT_FAMILIES = new Set([
  'sans',
  'sans-serif',
  'serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
  'ui-rounded',
  'emoji',
  'math',
  'fangsong',
]);

export interface ParsedFontFamilyToken {
  name: string;
  quoted: boolean;
  generic: boolean;
}

/**
 * Parse a CSS `font-family` list with quote awareness.
 * Quoted names (for example `"serif"`) are always treated as named faces;
 * only unquoted CSS generic family keywords are marked `generic: true`.
 */
export function parseFontFamilyList(family: string | undefined): ParsedFontFamilyToken[] {
  if (!family) return [];
  const rawTokens: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < family.length; i++) {
    const ch = family[i]!;
    if (quote) {
      if (ch === '\\' && i + 1 < family.length) {
        cur += ch + family[i + 1]!;
        i += 1;
        continue;
      }
      cur += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === ',') {
      rawTokens.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  rawTokens.push(cur);

  const out: ParsedFontFamilyToken[] = [];
  for (const raw of rawTokens) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const isDoubleQuoted = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"');
    const isSingleQuoted = trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'");
    const quoted = isDoubleQuoted || isSingleQuoted;
    const name = quoted
      ? trimmed.slice(1, -1).replace(/\\(['"\\])/g, '$1').trim()
      : trimmed;
    if (!name) continue;
    out.push({
      name,
      quoted,
      generic: !quoted && GENERIC_CSS_FONT_FAMILIES.has(name.toLowerCase()),
    });
  }
  return out;
}

/** Extract only named (non-generic) font families from a CSS `font-family` stack. */
export function namedFontFamilies(family: string | undefined): string[] {
  return parseFontFamilyList(family)
    .filter((tok) => !tok.generic)
    .map((tok) => tok.name);
}

/** True when every token in a CSS `font-family` declaration is an unquoted generic keyword. */
export function isGenericCssFontFamily(family: string | undefined): boolean {
  const tokens = parseFontFamilyList(family);
  return tokens.length > 0 && tokens.every((tok) => tok.generic);
}

/** Collect selected text items whose declared font is missing on this device. */
export function missingFontItems(ctx: ActionContext): readonly SelectedItemSnapshot[] {
  return ctx.selection.filter(
    (item) => item.kind === 'text' && item.fontMissing === true && !isGenericCssFontFamily(item.fontFamily),
  );
}

/**
 * Collect required warnings for the current context (missing fonts, locks,
 * remote changes, or explicit warnings). Progressive disclosure must NEVER hide
 * these notices.
 */
export function collectContextWarnings(ctx: ActionContext): readonly ActionWarning[] {
  const out: ActionWarning[] = [];
  const seen = new Set<string>();
  const push = (warning: ActionWarning): void => {
    if (seen.has(warning.id)) return;
    seen.add(warning.id);
    out.push(warning);
  };

  for (const existing of ctx.warnings ?? []) push(existing);

  const locked = lockedSelectionItems(ctx);
  if (locked.length > 0) {
    const first = locked[0]!;
    const label = first.name?.trim() || first.id;
    push({
      id: `lock:${locked.map((item) => item.id).join(',')}`,
      tone: 'lock',
      text: locked.length === 1
        ? t('"{name}" is locked. Unlock it in Layers before making changes.', { name: label })
        : t('{count} selected items are locked. Unlock them in Layers before making changes.', { count: String(locked.length) }),
      required: true,
    });
  }

  const missingFonts = missingFontItems(ctx);
  if (missingFonts.length > 0) {
    const names = [...new Set(
      missingFonts.flatMap((item) => {
        const named = namedFontFamilies(item.fontFamily);
        return named.length > 0 ? named : [item.fontFamily?.trim() || t('Unknown font')];
      }),
    )];
    push({
      id: `font:${names.join(',')}`,
      tone: 'warning',
      text: t('Font "{font}" is missing on this device. A fallback face is shown until you pick an available font.', {
        font: names.join(', '),
      }),
      required: true,
    });
  }

  if (ctx.currentRevision && ctx.currentRevision() !== ctx.revision) {
    push({
      id: `revision:${ctx.currentRevision()}`,
      tone: 'warning',
      text: t('This piece was updated elsewhere. Review the latest changes before applying edits.'),
      required: true,
    });
  }

  return out;
}

function checkEditable(ctx: ActionContext): ActionAvailability | null {
  if (ctx.canEdit === false) {
    return {
      available: false,
      reason: t('You have view-only access to this piece.'),
      blockedBy: 'capability',
    };
  }
  const locked = lockedSelectionItems(ctx);
  if (locked.length > 0) {
    return {
      available: false,
      reason: t('This item is locked. Unlock it in Layers before editing.'),
      blockedBy: 'lock',
    };
  }
  return null;
}

function checkTextTarget(ctx: ActionContext): ActionAvailability {
  if (ctx.surface === 'utility') {
    return {
      available: false,
      reason: t('Open a Design piece with text layers to edit words on the canvas.'),
      blockedBy: 'capability',
    };
  }
  if (!ctx.selection.length) {
    return {
      available: false,
      reason: t('Select text on the canvas first.'),
      blockedBy: 'selection',
    };
  }
  if (!ctx.selection.every((item) => item.kind === 'text')) {
    return {
      available: false,
      reason: isMixedSelection(ctx)
        ? t('Your selection mixes different item types. Select only text to use this control.')
        : t('Select a text item to use this control.'),
      blockedBy: 'conflict',
    };
  }
  const editBlock = checkEditable(ctx);
  if (editBlock) return editBlock;
  const missing = missingFontItems(ctx);
  if (missing.length > 0) {
    return {
      available: true,
      warning: t('Font "{font}" is missing on this device.', {
        font: missing[0]?.fontFamily || t('Unknown font'),
      }),
    };
  }
  return { available: true };
}

function checkPhotoTarget(ctx: ActionContext): ActionAvailability {
  if (ctx.surface === 'utility') {
    return {
      available: false,
      reason: t('Open a Design piece with a photo layer to replace, crop, or fit an image.'),
      blockedBy: 'capability',
    };
  }
  if (!ctx.selection.length) {
    return {
      available: false,
      reason: t('Select a photo on the canvas first.'),
      blockedBy: 'selection',
    };
  }
  if (!ctx.selection.every((item) => item.kind === 'image')) {
    return {
      available: false,
      reason: isMixedSelection(ctx)
        ? t('Your selection mixes different item types. Select only a photo to use this control.')
        : t('Select a photo to use this control.'),
      blockedBy: 'conflict',
    };
  }
  const editBlock = checkEditable(ctx);
  if (editBlock) return editBlock;
  return { available: true };
}

function selectedIds(ctx: ActionContext): string[] {
  return ctx.selection.map((item) => item.id);
}

// ── Local plain-English phrase matching (no model / no network) ──────────────

const STOP_WORDS = new Set([
  'how', 'do', 'i', 'can', 'could', 'would', 'to', 'the', 'a', 'an', 'my',
  'this', 'that', 'it', 'on', 'in', 'of', 'for', 'with', 'please', 'want',
  'need', 'help', 'me', 'get', 'set', 'make', 'is', 'are', 'where',
]);

const SYNONYMS: Readonly<Record<string, string>> = {
  color: 'colour',
  colors: 'colour',
  colours: 'colour',
  tint: 'colour',
  hue: 'colour',
  ink: 'colour',
  picture: 'photo',
  pictures: 'photo',
  image: 'photo',
  images: 'photo',
  img: 'photo',
  pic: 'photo',
  pics: 'photo',
  swap: 'replace',
  change: 'edit',
  bigger: 'size',
  larger: 'size',
  smaller: 'size',
  resize: 'size',
  font: 'text',
  headline: 'words',
  title: 'words',
  copy: 'duplicate',
  trim: 'crop',
  cut: 'crop',
  reframe: 'crop',
  download: 'export',
  save: 'export',
  revert: 'undo',
  back: 'undo',
  variant: 'variations',
  variants: 'variations',
  alternative: 'variations',
  alternatives: 'variations',
  ideas: 'variations',
  options: 'controls',
  settings: 'controls',
  advanced: 'details',
  production: 'details',
  inspector: 'details',
  fill: 'fit',
  contain: 'fit',
  zoom: 'fit',
};

/**
 * Normalise a plain-English user query into folded search tokens without any
 * language model: folds diacritics, strips filler words, and maps common
 * everyday synonyms (e.g. "color" -> "colour", "picture" -> "photo").
 */
export function normalizeLocalQuery(query: string): string[] {
  const raw = tokenize(query.replace(/[?!.,;:'"()]+/g, ' '));
  if (!raw.length) return [];
  const filtered = raw.filter((tok) => !STOP_WORDS.has(tok));
  const basis = filtered.length > 0 ? filtered : raw;
  const out: string[] = [];
  for (const tok of basis) {
    const mapped = SYNONYMS[tok] ?? tok;
    if (!out.includes(mapped)) out.push(mapped);
  }
  return out;
}

function recordAppliesToScope(record: ActionRecord, scope: ActionScope): boolean {
  if (record.scope === scope) return true;
  return Boolean(record.alsoScopes?.includes(scope));
}

function scoreRecordForQuery(
  record: ActionRecord,
  rawQuery: string,
  normTokens: readonly string[],
  activeScope: ActionScope,
): { score: number; matchedPhrase?: string } {
  const foldedRaw = fold(rawQuery.replace(/[?!.,;:'"()]+/g, ' ')).trim();
  if (!foldedRaw || !normTokens.length) return { score: 0 };

  let bestPhrase: string | undefined;
  let phraseBonus = 0;

  for (const phrase of record.phrases) {
    const fp = fold(phrase);
    if (!fp) continue;
    if (foldedRaw === fp) {
      phraseBonus = Math.max(phraseBonus, 60);
      bestPhrase = phrase;
    } else if (foldedRaw.includes(fp) || fp.includes(foldedRaw)) {
      phraseBonus = Math.max(phraseBonus, 34);
      if (!bestPhrase) bestPhrase = phrase;
    } else {
      const phraseTokens = normalizeLocalQuery(phrase);
      if (phraseTokens.length > 0 && normTokens.every((tok) => phraseTokens.includes(tok))) {
        phraseBonus = Math.max(phraseBonus, 26);
        if (!bestPhrase) bestPhrase = phrase;
      }
    }
  }

  const normalizedKeywords = record.keywords.map((kw) => {
    const foldedKw = fold(kw);
    return SYNONYMS[foldedKw] ?? foldedKw;
  });
  const normalizedPhrases = record.phrases.map((p) => normalizeLocalQuery(p).join(' '));

  const fields: SearchField[] = [
    { text: fold(record.label), weight: 12 },
    { text: normalizedPhrases.join(' '), weight: 10 },
    { text: normalizedKeywords.join(' '), weight: 8 },
    { text: fold(record.effect), weight: 4 },
    { text: fold(record.phrases.join(' ')), weight: 9 },
  ];

  const baseScore = scoreHaystack(fields, normTokens);
  if (baseScore === 0 && phraseBonus === 0) return { score: 0 };

  const scopeBoost = recordAppliesToScope(record, activeScope) ? 14 : 0;
  return {
    score: baseScore + phraseBonus + scopeBoost,
    matchedPhrase: bestPhrase,
  };
}

// ── Default canonical action records ─────────────────────────────────────────

/**
 * Build the canonical shared action records for Design (nothing selected, text,
 * photo, mixed selection) and simple utilities.
 */
export function buildDefaultActionRecords(): readonly ActionRecord[] {
  return [
    // ── Nothing selected (piece + primary action) ──
    {
      id: 'piece-export',
      scope: 'none',
      alsoScopes: ['utility'],
      label: t('Export piece'),
      effect: t('Download or share the finished piece.'),
      group: 'primary',
      icon: 'download',
      shortcut: 'Cmd+E',
      keywords: ['export', 'download', 'save', 'output', 'share', 'finish'],
      phrases: ['export piece', 'download image', 'save my work', 'export this'],
      controlSelector: '[data-ctx-action="piece-export"], [data-topbar="export"]',
      undoSemantics: 'non-mutating',
      availability: (ctx) =>
        ctx.commands.exportPiece
          ? { available: true }
          : { available: false, reason: t('Export is not available on this view.'), blockedBy: 'capability' },
      run: async (ctx) => {
        await ctx.commands.exportPiece?.();
        return { applied: true, mutated: false };
      },
    },
    {
      id: 'piece-fit',
      scope: 'none',
      label: t('Fit piece to view'),
      effect: t('Zoom and centre the whole piece so everything fits on screen.'),
      group: 'contextual',
      icon: 'fitAll',
      keywords: ['fit', 'zoom', 'centre', 'center', 'screen', 'view', 'whole'],
      phrases: ['make this fit', 'fit to screen', 'see the whole piece', 'zoom to fit', 'fit canvas'],
      controlSelector: '[data-ctx-action="piece-fit"], [data-topbar="fit-all"]',
      undoSemantics: 'non-mutating',
      availability: (ctx) => {
        if (ctx.surface === 'utility') {
          return { available: false, reason: t('Canvas zoom is available in Design layouts.'), blockedBy: 'capability' };
        }
        return ctx.commands.fitAll
          ? { available: true }
          : { available: false, reason: t('Zoom controls are not mounted yet.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.fitAll?.();
        return { applied: true, mutated: false };
      },
    },

    // ── Text selection (words, size, colour) ──
    {
      id: 'text-edit-words',
      scope: 'text',
      label: t('Words'),
      effect: t('Edit the words in the selected text directly on the canvas.'),
      group: 'contextual',
      icon: 'pen',
      shortcut: 'Enter',
      keywords: ['words', 'text', 'headline', 'edit', 'rewrite', 'type'],
      phrases: ['edit words', 'change text', 'edit headline', 'change wording', 'rewrite headline'],
      controlSelector: '[data-ctx-action="text-edit-words"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        const base = checkTextTarget(ctx);
        if (!base.available) return base;
        if (ctx.selection.length > 1) {
          return {
            available: false,
            reason: t('Select one text layer to edit its words.'),
            blockedBy: 'conflict',
          };
        }
        return ctx.commands.editWords
          ? base
          : { available: false, reason: t('Inline text editing is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.editWords?.(selectedIds(ctx));
        return { applied: true, mutated: false };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'text-size',
      scope: 'text',
      label: t('Size'),
      effect: t('Adjust the text size of the selected words in one undoable step.'),
      group: 'contextual',
      icon: 'ruler',
      keywords: ['size', 'font', 'bigger', 'larger', 'smaller', 'scale', 'text', 'words'],
      phrases: ['change text size', 'make text bigger', 'make words smaller', 'resize headline', 'make this fit'],
      controlSelector: '[data-ctx-action="text-size"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        const base = checkTextTarget(ctx);
        if (!base.available) return base;
        return ctx.commands.changeTextSize
          ? base
          : { available: false, reason: t('Text sizing is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.changeTextSize?.(selectedIds(ctx));
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'text-colour',
      scope: 'text',
      label: t('Colour'),
      effect: t('Change the ink colour of the selected text.'),
      group: 'contextual',
      icon: 'droplet',
      keywords: ['colour', 'color', 'ink', 'text', 'fill', 'tint', 'paint'],
      phrases: ['change colour', 'change color', 'change text colour', 'change text color', 'recolour headline'],
      controlSelector: '[data-ctx-action="text-colour"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        const base = checkTextTarget(ctx);
        if (!base.available) return base;
        return ctx.commands.changeTextColor
          ? base
          : { available: false, reason: t('Colour controls are not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.changeTextColor?.(selectedIds(ctx));
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },

    // ── Photo selection (replace, crop, fit) ──
    {
      id: 'photo-replace',
      scope: 'photo',
      label: t('Replace'),
      effect: t('Swap the selected photo with another image from assets or your device.'),
      group: 'contextual',
      icon: 'image',
      keywords: ['replace', 'photo', 'image', 'picture', 'swap', 'upload', 'pick'],
      phrases: ['replace photo', 'swap photo', 'change picture', 'replace image', 'choose new photo'],
      controlSelector: '[data-ctx-action="photo-replace"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        const base = checkPhotoTarget(ctx);
        if (!base.available) return base;
        return ctx.commands.replacePhoto
          ? base
          : { available: false, reason: t('Photo picker is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.replacePhoto?.(selectedIds(ctx));
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'photo-crop',
      scope: 'photo',
      label: t('Crop'),
      effect: t('Reframe which part of the selected photo shows inside its frame.'),
      group: 'contextual',
      icon: 'crop',
      keywords: ['crop', 'photo', 'image', 'picture', 'trim', 'reframe', 'cut'],
      phrases: ['crop photo', 'crop picture', 'trim image', 'reframe photo'],
      controlSelector: '[data-ctx-action="photo-crop"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        const base = checkPhotoTarget(ctx);
        if (!base.available) return base;
        return ctx.commands.cropPhoto
          ? base
          : { available: false, reason: t('Photo cropping is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.cropPhoto?.(selectedIds(ctx));
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'photo-fit',
      scope: 'photo',
      label: t('Fit'),
      effect: t('Fit the selected photo cleanly to its frame without distortion.'),
      group: 'contextual',
      icon: 'fitAll',
      keywords: ['fit', 'photo', 'image', 'picture', 'fill', 'contain', 'frame', 'scale'],
      phrases: ['make this fit', 'fit photo', 'fit image to frame', 'fill frame', 'show whole photo'],
      controlSelector: '[data-ctx-action="photo-fit"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        const base = checkPhotoTarget(ctx);
        if (!base.available) return base;
        return ctx.commands.fitPhoto
          ? base
          : { available: false, reason: t('Photo fit is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        const currentFit = ctx.selection[0]?.fit;
        const nextMode = currentFit === 'contain' ? 'cover' : 'contain';
        ctx.commands.fitPhoto?.(selectedIds(ctx), nextMode);
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },

    // ── General / multi-selection actions ──
    {
      id: 'selection-fit',
      scope: 'selection',
      alsoScopes: ['text', 'photo'],
      label: t('Fit selection'),
      effect: t('Zoom the canvas so the selected items fill your view.'),
      group: 'detail',
      icon: 'zoomIn',
      shortcut: 'Shift+2',
      keywords: ['fit', 'zoom', 'selection', 'focus', 'centre', 'center'],
      phrases: ['make this fit', 'zoom to selection', 'fit selection', 'focus selection'],
      controlSelector: '[data-ctx-action="selection-fit"]',
      undoSemantics: 'non-mutating',
      availability: (ctx) => {
        if (ctx.surface === 'utility') {
          return { available: false, reason: t('Selection zoom is available in Design layouts.'), blockedBy: 'capability' };
        }
        if (!ctx.selection.length) {
          return { available: false, reason: t('Select an item on the canvas first.'), blockedBy: 'selection' };
        }
        return ctx.commands.fitSelection
          ? { available: true }
          : { available: false, reason: t('Zoom to selection is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.fitSelection?.();
        return { applied: true, mutated: false };
      },
    },
    {
      id: 'selection-duplicate',
      scope: 'selection',
      label: t('Duplicate'),
      effect: t('Make a copy of the selected items beside the original.'),
      group: 'contextual',
      icon: 'duplicate',
      shortcut: 'Cmd+D',
      keywords: ['duplicate', 'copy', 'clone', 'layer', 'selection'],
      phrases: ['duplicate selection', 'make a copy', 'copy item'],
      controlSelector: '[data-ctx-action="selection-duplicate"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        if (ctx.surface === 'utility') {
          return { available: false, reason: t('Layer duplication is available in Design layouts.'), blockedBy: 'capability' };
        }
        if (!ctx.selection.length) {
          return { available: false, reason: t('Select an item on the canvas first.'), blockedBy: 'selection' };
        }
        const editBlock = checkEditable(ctx);
        if (editBlock) return editBlock;
        return ctx.commands.duplicateSelection
          ? { available: true }
          : { available: false, reason: t('Duplicate is not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.duplicateSelection?.(selectedIds(ctx));
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'selection-align',
      scope: 'selection',
      alsoScopes: ['text', 'photo'],
      label: t('Align centre'),
      effect: t('Line up the selected items cleanly on their centre axis.'),
      group: 'detail',
      icon: 'focus',
      keywords: ['align', 'centre', 'center', 'tidy', 'distribute', 'line'],
      phrases: ['align items', 'centre this', 'center selection', 'line up'],
      controlSelector: '[data-ctx-action="selection-align"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        if (ctx.surface === 'utility') {
          return { available: false, reason: t('Alignment is available in Design layouts.'), blockedBy: 'capability' };
        }
        if (!ctx.selection.length) {
          return { available: false, reason: t('Select an item on the canvas first.'), blockedBy: 'selection' };
        }
        const editBlock = checkEditable(ctx);
        if (editBlock) return editBlock;
        return ctx.commands.alignSelection
          ? { available: true }
          : { available: false, reason: t('Alignment controls are not connected here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        ctx.commands.alignSelection?.(selectedIds(ctx), 'centerH');
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },

    // ── Safe play, undo, production details, and local help ──
    {
      id: 'safe-play-try',
      scope: 'none',
      alsoScopes: ['text', 'photo', 'selection', 'utility'],
      label: t('Try'),
      effect: t('Preview up to three reversible alternatives without changing your saved piece.'),
      group: 'play',
      icon: 'sparkle',
      keywords: ['try', 'variations', 'alternatives', 'compare', 'play', 'ideas', 'explore'],
      phrases: ['try variations', 'try alternatives', 'compare ideas', 'safe play', 'try something else'],
      controlSelector: '[data-ctx-action="safe-play-try"]',
      undoSemantics: 'single-step',
      availability: (ctx) => {
        if (!ctx.commands.openTryVariations) {
          return { available: false, reason: t('Variations are not available on this view.'), blockedBy: 'capability' };
        }
        const locked = lockedSelectionItems(ctx);
        if (locked.length > 0) {
          return {
            available: true,
            warning: t('Selected item is locked. You can preview and Keep both as a new copy, or unlock before applying.'),
          };
        }
        return { available: true };
      },
      run: (ctx) => {
        ctx.commands.openTryVariations?.();
        return { applied: true, mutated: false };
      },
    },
    {
      id: 'edit-undo',
      scope: 'none',
      alsoScopes: ['text', 'photo', 'selection', 'utility'],
      label: t('Undo'),
      effect: t('Step back to the state before your last committed change.'),
      group: 'detail',
      icon: 'undo',
      shortcut: 'Cmd+Z',
      keywords: ['undo', 'revert', 'back', 'mistake', 'history'],
      phrases: ['undo last change', 'go back', 'revert edit'],
      controlSelector: '[data-ctx-action="edit-undo"], [data-topbar="undo"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => {
        if (!ctx.commands.undo) {
          return { available: false, reason: t('Undo is not connected here.'), blockedBy: 'capability' };
        }
        if (ctx.canUndo === false) {
          return { available: false, reason: t('Nothing to undo yet.'), blockedBy: 'empty' };
        }
        return { available: true };
      },
      run: (ctx) => {
        ctx.commands.undo?.();
        return { applied: true, mutated: true };
      },
    },
    {
      id: 'open-inspector',
      scope: 'none',
      alsoScopes: ['text', 'photo', 'selection'],
      label: t('Full inspector'),
      effect: t('Open the full Inspector panel for detailed layer and document properties.'),
      group: 'detail',
      icon: 'sliders',
      shortcut: 'Alt+3',
      shortcutKey: { code: 'Digit3', alt: true, shift: false },
      keywords: ['inspector', 'properties', 'panel', 'advanced', 'production', 'precision'],
      phrases: ['open inspector', 'show inspector', 'show properties', 'full inspector'],
      controlSelector: '[data-ctx-action="open-inspector"], [data-topbar="inspector"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => {
        if (ctx.surface === 'utility') {
          return { available: false, reason: t('The Inspector panel is available in Design layouts.'), blockedBy: 'capability' };
        }
        return ctx.commands.openInspector
          ? { available: true }
          : { available: false, reason: t('Inspector is not mounted here.'), blockedBy: 'capability' };
      },
      run: (ctx) => {
        const scope = resolveActionScope(ctx);
        const section = scope === 'text' ? 'text' : scope === 'photo' ? 'image' : scope === 'none' ? 'document' : 'object';
        ctx.commands.openInspector?.(section);
        return { applied: true, mutated: false };
      },
    },
    {
      id: 'more-controls',
      scope: 'none',
      alsoScopes: ['text', 'photo', 'selection', 'utility'],
      label: t('More controls'),
      effect: t('Expand detailed production controls in the contextual bar.'),
      group: 'detail',
      icon: 'sliders',
      shortcut: 'Alt+.',
      shortcutKey: { code: 'Period', key: '.', alt: true, shift: false },
      keywords: ['more', 'controls', 'details', 'advanced', 'production', 'precision', 'settings'],
      phrases: ['more controls', 'detailed controls', 'show production controls', 'advanced settings'],
      controlSelector: '[data-ctx-expand]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) =>
        ctx.commands.toggleDetails
          ? { available: true }
          : { available: false, reason: t('Detailed controls are not available here.'), blockedBy: 'capability' },
      run: (ctx) => {
        ctx.commands.toggleDetails?.(!ctx.detailsExpanded);
        return { applied: true, mutated: false };
      },
    },
    {
      id: 'how-do-i',
      scope: 'none',
      alsoScopes: ['text', 'photo', 'selection', 'utility'],
      label: t('How do I'),
      effect: t('Find a command in plain words, see what it does, and highlight its control.'),
      group: 'help',
      icon: 'help',
      shortcut: 'Alt+/',
      shortcutKey: { code: 'Slash', key: '/', alt: true, shift: false },
      keywords: ['how', 'help', 'find', 'command', 'search', 'guide'],
      phrases: ['how do i', 'find a command', 'show help', 'what can i do'],
      controlSelector: '[data-ctx-action="how-do-i"]',
      undoSemantics: 'non-mutating',
      availability: (ctx) =>
        ctx.commands.openHowDoI
          ? { available: true }
          : { available: false, reason: t('Local help is not mounted on this view.'), blockedBy: 'capability' },
      run: (ctx) => {
        ctx.commands.openHowDoI?.();
        return { applied: true, mutated: false };
      },
    },
  ];
}

// ── Registry factory ─────────────────────────────────────────────────────────

/**
 * Create a shared action registry. Starts with `initial` records (defaults to
 * {@link buildDefaultActionRecords}) and supports dynamic registration so
 * Plan 426 and Plan 427 can add scoped actions without forking surfaces.
 */
export function createActionRegistry(initial: readonly ActionRecord[] = buildDefaultActionRecords()): ActionRegistry {
  const records = new Map<string, ActionRecord>();
  for (const rec of initial) records.set(rec.id, rec);

  const register = (record: ActionRecord): (() => void) => {
    records.set(record.id, record);
    return () => {
      if (records.get(record.id) === record) records.delete(record.id);
    };
  };

  const unregister = (id: string): boolean => records.delete(id);

  const get = (id: string): ActionRecord | undefined => records.get(id);

  const list = (): readonly ActionRecord[] => [...records.values()];

  const forScope = (ctx: ActionContext, opts: { includeDetails?: boolean } = {}): readonly EvaluatedAction[] => {
    const scope = resolveActionScope(ctx);
    const includeDetails = opts.includeDetails ?? Boolean(ctx.detailsExpanded);
    const out: EvaluatedAction[] = [];
    for (const record of records.values()) {
      if (!recordAppliesToScope(record, scope)) continue;
      if (!includeDetails && record.group === 'detail') continue;
      out.push({ record, availability: record.availability(ctx) });
    }
    return out;
  };

  const matchQuery = (query: string, ctx: ActionContext, limit = 8): readonly ActionMatch[] => {
    const tokens = normalizeLocalQuery(query);
    if (!tokens.length) return [];
    const activeScope = resolveActionScope(ctx);
    const matches: ActionMatch[] = [];
    for (const record of records.values()) {
      const scored = scoreRecordForQuery(record, query, tokens, activeScope);
      if (scored.score <= 0) continue;
      const availability = record.availability(ctx);
      // Available matches rank slightly ahead of unavailable ones at the same
      // lexical score, while unavailable matches remain visible with their reason.
      const rankScore = scored.score + (availability.available ? 6 : 0);
      matches.push({
        record,
        availability,
        score: rankScore,
        ...(scored.matchedPhrase ? { matchedPhrase: scored.matchedPhrase } : {}),
      });
    }
    matches.sort((a, b) => (b.score - a.score) || a.record.label.localeCompare(b.record.label));
    return matches.slice(0, Math.max(1, limit));
  };

  const execute = async (id: string, ctx: ActionContext): Promise<ActionExecutionResult> => {
    const record = records.get(id);
    if (!record) {
      return {
        executed: false,
        availability: {
          available: false,
          reason: t('That command is not available here.'),
          blockedBy: 'capability',
        },
      };
    }
    const availability = record.availability(ctx);
    if (!availability.available) {
      return { executed: false, availability };
    }
    const raw = await record.run(ctx);
    return {
      executed: true,
      availability,
      result: raw ?? { applied: true },
    };
  };

  return {
    register,
    unregister,
    get,
    list,
    resolveScope: resolveActionScope,
    forScope,
    matchQuery,
    execute,
  };
}
