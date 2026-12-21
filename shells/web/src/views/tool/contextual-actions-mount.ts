// SPDX-License-Identifier: MPL-2.0
/**
 * Narrow mount bridge connecting Plan 424 progressive contextual controls,
 * Try variations, and local "How do I" into Design and non-Design utility tools.
 *
 * Reuses existing Design ports and runtime commands without duplicating engine
 * input semantics, checks inherited group/frame locks via designHierarchyIndex,
 * previews photo framing with Design's real fit/imgpos/imageFraming fields,
 * mints unique persistent ULIDs on Keep both, preserves compared revisions across
 * remote updates, resolves real missing-font status, and wires non-Design tools
 * from their declared runtime input model.
 */

import { designHierarchyIndex } from '../../../../../engine/src/design-hierarchy.ts';
import {
  WHAT_STAYS_BOX_FIELD,
  collectDocumentConstraints,
  constraintKindLabel,
  isKnownConstraintKind,
  readBoxConstraints,
  releasePersonalConstraint,
  remapBoxConstraintsForDuplicate,
  setPersonalConstraint,
  validateConstraints,
  type ConstrainedObject,
  type KnownConstraintKind,
  type PageBounds,
  type ProtectionConstraintV1,
  type SafeAlternative,
} from '../../../../../engine/src/what-stays.ts';
import { isWhatStaysAuthoringEnabled } from '../../lib/what-stays-controls.ts';
import {
  namedFontFamilies,
  type ActionContext,
  type ActionRegistry,
  type CanvasPositionSnapshot,
  type ImageFramingSpec,
  type SelectedItemSnapshot,
  type UtilityInputOption,
  type UtilityInputSnapshot,
} from '../../lib/action-registry.ts';
import { ulid } from '../../lib/row-id.ts';
import type { DesignCanvasPorts } from '../design-ports.ts';
import type { Box } from '../free-canvas-math.ts';
import { createStylePreview } from '../free-canvas-style-preview.ts';
import { mountContextualActions, type ContextualActionsHandle } from '../contextual-actions.ts';
import {
  candidateTargetIds,
  type VariationCandidate,
  type VariationPreviewAdapter,
} from '../try-variations.ts';
import { syncCanvasPinBadges } from '../what-stays-ui.ts';

export interface DesignContextualMountOpts {
  stageEl: HTMLElement;
  canvasEl: HTMLElement;
  toolId: string;
  toolName: string;
  design: DesignCanvasPorts;
  guidedShare?(ctx: ActionContext): Promise<void>;
  canUndo(): boolean;
  canRedo(): boolean;
  undo(): void;
  redo(): void;
  canEdit?(): boolean;
  fitAll(): void;
  fitSelection(): void;
  exportSheet(): void;
  openInspector(section?: 'document' | 'artboard' | 'object' | 'text' | 'image'): void;
  getCanvasPosition?(): CanvasPositionSnapshot | null;
  restoreCanvasPosition?(pos: CanvasPositionSnapshot): void;
  /** Optional async font availability resolver (same contract as Design Inspector). */
  resolveFont?(style: { font?: string; weight?: string | number; italic?: boolean }, text: string): Promise<boolean>;
  /** Optional synchronous missing font family set (for immediate reads and tests). */
  missingFonts?(): ReadonlySet<string>;
  /** Inherited or managed required policy rules for this Design document (Plan 426). */
  getManagedRules?(): readonly ProtectionConstraintV1[];
  /** Explicit page bounds override (defaults to active artboard/frame size). */
  getPageBounds?(): PageBounds;
  /** Deterministic variation seed override (defaults to tool id). */
  variationSeed?: string | number;
  registry?: ActionRegistry;
  storage?: Storage;
}

export interface RuntimeModelInputLike {
  id: string;
  label?: string;
  control?: string;
  type?: string;
  value: unknown;
  options?: ReadonlyArray<string | { value: string; label?: string }>;
  min?: number;
  max?: number;
  step?: number;
  locked?: boolean;
  disabled?: boolean;
}

export interface UtilityContextualMountOpts {
  stageEl: HTMLElement;
  toolId: string;
  toolName: string;
  getRevision(): string;
  /** Live read of declared runtime inputs for genuine utility variations. */
  getInputs?(): readonly UtilityInputSnapshot[];
  /** Optional subscription to runtime input changes so the bar stays live. */
  subscribe?(cb: () => void): () => void;
  canUndo(): boolean;
  undo(): void;
  exportPiece(): void | Promise<void>;
  toggleDetails?(expanded?: boolean): void;
  preview?: VariationPreviewAdapter;
  onCommitVariation?(candidate: VariationCandidate, ctx: ActionContext): boolean | Promise<boolean>;
  onKeepBothVariation?(candidate: VariationCandidate, siblingName: string, ctx: ActionContext): boolean | Promise<boolean>;
  registry?: ActionRegistry;
  storage?: Storage;
}

interface ExtendedBoxCfg {
  idField?: string;
  kindField?: string;
  textField?: string;
  fontSizeField?: string;
  fontField?: string;
  weightField?: string;
  textColorField?: string;
  fillField?: string;
  imageField?: string;
  fitField?: string;
  imgPosField?: string;
  lockedField?: string;
  hiddenField?: string;
  xField?: string;
  yField?: string;
  wField?: string;
  hField?: string;
}

function boolVal(v: unknown): boolean {
  if (v === true) return true;
  if (v == null || v === false || v === '') return false;
  const s = String(v).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'on';
}

function normalizeKind(raw: string): SelectedItemSnapshot['kind'] {
  if (raw === 'text' || raw === 'image' || raw === 'frame' || raw === 'box' || raw === 'path') {
    return raw;
  }
  return 'other';
}

function normalizeFit(raw: unknown): SelectedItemSnapshot['fit'] | undefined {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'cover' || s === 'contain' || s === 'fill') return s;
  return undefined;
}

function normalizeFraming(raw: unknown): ImageFramingSpec | null | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  const x = Number(rec.x);
  const y = Number(rec.y);
  const zoom = Number(rec.zoom);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(zoom)) return undefined;
  return { x, y, zoom };
}

function cloneBox(box: Box): Box {
  const copy: Record<string, unknown> = { ...box };
  if (box.imageFraming && typeof box.imageFraming === 'object' && !Array.isArray(box.imageFraming)) {
    copy.imageFraming = { ...(box.imageFraming as Record<string, unknown>) };
  }
  return copy as Box;
}

/**
 * Compute every effectively locked box id in `boxes`, including locks inherited
 * from parent groups, frames, or layout owners via `designHierarchyIndex`.
 */
export function effectiveLockedIds(
  boxes: readonly Box[],
  pages: readonly unknown[] = [],
  lockedField = 'locked',
  idField = 'id',
): Set<string> {
  const locked = new Set<string>();
  const hierarchy = designHierarchyIndex(boxes, pages);
  for (const [id, flags] of hierarchy.flags) {
    if (flags.locked) locked.add(id);
  }
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!b) continue;
    const id = String(b[idField] ?? i);
    if (boolVal(b[lockedField])) locked.add(id);
  }
  return locked;
}

/** Mint a guaranteed-unique persistent box id using the shell's ULID generator. */
export function mintUniqueBoxId(existingIds: ReadonlySet<string>): string {
  for (let attempt = 0; attempt < 32; attempt++) {
    const candidate = `box-${ulid()}`;
    if (!existingIds.has(candidate)) return candidate;
  }
  return `box-${ulid()}-${Date.now().toString(36)}`;
}

/** Convert engine runtime `InputModelItem` entries into `UtilityInputSnapshot` entries. */
export function readUtilityInputSnapshots(modelItems: readonly RuntimeModelInputLike[]): UtilityInputSnapshot[] {
  const out: UtilityInputSnapshot[] = [];
  for (const item of modelItems) {
    if (!item?.id) continue;
    const control = item.control || item.type || '';
    if (control === 'blocks' || control === 'asset-picker' || control === 'file') continue;
    const options: UtilityInputOption[] | undefined = Array.isArray(item.options)
      ? item.options.map((opt) => (
          typeof opt === 'string'
            ? { value: opt, label: opt }
            : { value: String(opt.value), label: String(opt.label ?? opt.value) }
        ))
      : undefined;
    out.push({
      id: item.id,
      label: item.label?.trim() || item.id,
      control,
      value: item.value,
      ...(options && options.length > 0 ? { options } : {}),
      ...(typeof item.min === 'number' ? { min: item.min } : {}),
      ...(typeof item.max === 'number' ? { max: item.max } : {}),
      ...(typeof item.step === 'number' ? { step: item.step } : {}),
      ...(item.locked || item.disabled ? { locked: true } : {}),
    });
  }
  return out;
}

function allDocumentBoxes(design: DesignCanvasPorts): Box[] {
  return design.pages ? design.pages.getBoxes() : design.model.getBoxes();
}

function documentDigest(design: DesignCanvasPorts): string {
  const boxes = allDocumentBoxes(design);
  const pages = design.pages ? design.pages.get() : [];
  let h = 5381;
  const feed = (s: string): void => {
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  };
  feed(`p:${pages.length}`);
  for (const p of pages) {
    feed(`${p.id}:${p.name}:${String(p.order ?? '')}`);
  }
  feed(`b:${boxes.length}`);
  for (const b of boxes) {
    if (!b) continue;
    for (const key of Object.keys(b).sort()) {
      const val = b[key];
      if (val == null) continue;
      feed(key);
      feed(typeof val === 'object' ? JSON.stringify(val) : String(val));
    }
  }
  for (const docInput of ['background', 'transition', 'autoAdvance']) {
    const val = design.model.getInput(docInput);
    if (val != null) feed(`${docInput}:${typeof val === 'object' ? JSON.stringify(val) : String(val)}`);
  }
  return `rev-${h.toString(36)}`;
}

/**
 * Disposable DOM preview matching `community/design/hooks.js:imgCss` and text
 * rendering so preview and committed output agree.
 */
function createDesignBoxPreview(canvasEl: HTMLElement): VariationPreviewAdapter {
  const stylePreview = createStylePreview();
  return {
    show(candidate, showingOriginal) {
      stylePreview.restore();
      if (showingOriginal || !candidate?.patch.boxPatches) return;
      for (const [id, fields] of Object.entries(candidate.patch.boxPatches)) {
        const boxEl = canvasEl.querySelector<HTMLElement>(`[data-box-id="${id}"]`);
        if (!boxEl) continue;
        if (typeof fields.x === 'number') stylePreview.set(boxEl, 'left', `${fields.x}px`);
        if (typeof fields.y === 'number') stylePreview.set(boxEl, 'top', `${fields.y}px`);
        if (typeof fields.w === 'number') stylePreview.set(boxEl, 'width', `${fields.w}px`);
        if (typeof fields.h === 'number') stylePreview.set(boxEl, 'height', `${fields.h}px`);
        const textEl = boxEl.querySelector<HTMLElement>(':scope > .lolly-box-text') ?? boxEl;
        const imgEl = boxEl.querySelector<HTMLElement>('img');
        if (typeof fields.fontSize === 'number') {
          stylePreview.set(textEl, 'font-size', `${fields.fontSize}px`);
        }
        if (typeof fields.weight === 'number' || typeof fields.weight === 'string') {
          stylePreview.set(textEl, 'font-weight', String(fields.weight));
        }
        const inkColor = typeof fields.fg === 'string'
          ? fields.fg
          : (typeof fields.color === 'string' ? fields.color : null);
        if (inkColor) {
          stylePreview.set(textEl, 'color', inkColor);
        }
        if (imgEl) {
          if (typeof fields.fit === 'string') {
            stylePreview.set(imgEl, 'object-fit', fields.fit);
          }
          const framing = normalizeFraming(fields.imageFraming);
          if (framing) {
            const x = Math.max(0, Math.min(100, framing.x));
            const y = Math.max(0, Math.min(100, framing.y));
            const zoom = Math.max(1, framing.zoom) / 100;
            stylePreview.set(imgEl, 'object-position', `${x}% ${y}%`);
            stylePreview.set(imgEl, 'transform-origin', `${x}% ${y}%`);
            stylePreview.set(imgEl, 'transform', `scale(${zoom})`);
          } else if (fields.imageFraming === null) {
            const pos = typeof fields.imgpos === 'string' && fields.imgpos.trim() ? fields.imgpos.trim() : 'center';
            stylePreview.set(imgEl, 'object-position', pos);
            stylePreview.set(imgEl, 'transform-origin', 'center');
            stylePreview.set(imgEl, 'transform', 'none');
          } else if (typeof fields.imgpos === 'string' && fields.imgpos.trim()) {
            stylePreview.set(imgEl, 'object-position', fields.imgpos.trim());
          }
        }
      }
    },
    restore() {
      stylePreview.restore();
    },
  };
}

function framingMatches(a: unknown, b: ImageFramingSpec | null): boolean {
  const na = normalizeFraming(a) ?? null;
  if (!na && !b) return true;
  if (!na || !b) return false;
  return na.x === b.x && na.y === b.y && na.zoom === b.zoom;
}

export function applyBoxPatch(
  box: Box,
  patch: Readonly<Record<string, unknown>>,
  fields: {
    fontSizeField: string;
    colorField: string;
    weightField: string;
    fitField: string;
    imgPosField: string;
    xField?: string;
    yField?: string;
    wField?: string;
    hField?: string;
  },
): { box: Box; changed: boolean } {
  const mapped: Record<string, unknown> = cloneBox(box);
  let changed = false;

  const setIfDifferent = (key: string, nextVal: unknown): void => {
    if (mapped[key] !== nextVal) {
      mapped[key] = nextVal;
      changed = true;
    }
  };

  if ('x' in patch && typeof patch.x === 'number') setIfDifferent(fields.xField ?? 'x', patch.x);
  if ('y' in patch && typeof patch.y === 'number') setIfDifferent(fields.yField ?? 'y', patch.y);
  if ('w' in patch && typeof patch.w === 'number') setIfDifferent(fields.wField ?? 'w', patch.w);
  if ('h' in patch && typeof patch.h === 'number') setIfDifferent(fields.hField ?? 'h', patch.h);
  if ('fontSize' in patch) setIfDifferent(fields.fontSizeField, patch.fontSize);
  if ('fg' in patch) setIfDifferent(fields.colorField, patch.fg);
  else if ('color' in patch) setIfDifferent(fields.colorField, patch.color);
  if ('weight' in patch) setIfDifferent(fields.weightField, patch.weight);
  if ('fit' in patch) setIfDifferent(fields.fitField, patch.fit);
  if ('imgpos' in patch) {
    const curPos = typeof mapped[fields.imgPosField] === 'string' && mapped[fields.imgPosField] ? mapped[fields.imgPosField] : 'center';
    if (curPos !== patch.imgpos) {
      mapped[fields.imgPosField] = patch.imgpos;
      changed = true;
    }
  }
  if ('imageFraming' in patch) {
    const framing = normalizeFraming(patch.imageFraming) ?? null;
    if (!framingMatches(mapped.imageFraming, framing)) {
      if (framing) mapped.imageFraming = { ...framing };
      else delete mapped.imageFraming;
      changed = true;
    }
  }
  return { box: mapped as Box, changed };
}

/**
 * Mount progressive contextual controls for a Design canvas view, wired
 * directly into existing Design ports with zero duplicated engine semantics.
 */
export function mountDesignContextualActions(opts: DesignContextualMountOpts): ContextualActionsHandle {
  const { design } = opts;
  const cfg = design.model.cfg as ExtendedBoxCfg;
  const idField = cfg.idField || 'id';
  const kindField = cfg.kindField || 'kind';
  const textField = cfg.textField || 'text';
  const fontSizeField = cfg.fontSizeField || 'fontSize';
  const fontField = cfg.fontField || 'font';
  const weightField = cfg.weightField || 'weight';
  const colorField = cfg.textColorField || 'fg';
  const fillField = cfg.fillField || 'fill';
  const imageField = cfg.imageField || 'image';
  const fitField = cfg.fitField || 'fit';
  const imgPosField = cfg.imgPosField || 'imgpos';
  const lockedField = cfg.lockedField || 'locked';
  const hiddenField = cfg.hiddenField || 'hidden';
  const labelField = design.model.frame?.labelField || 'name';
  const xField = cfg.xField || 'x';
  const yField = cfg.yField || 'y';
  const wField = cfg.wField || 'w';
  const hField = cfg.hField || 'h';

  // Async font coverage cache keyed by font|weight|sampleText.
  const fontMissingCache = new Map<string, boolean>();
  const fontChecksInFlight = new Set<string>();
  let destroyed = false;
  let handleRef: ContextualActionsHandle | null = null;

  // Snapshot of the exact compared revision for remote-change-safe Apply & Keep both.
  let comparedRevision = '';
  let comparedBoxesById = new Map<string, Box>();

  const checkFontMissing = (fontFamily: string | undefined, weight: unknown, text: string | undefined): boolean => {
    const named = namedFontFamilies(fontFamily);
    if (named.length === 0) return false;
    const missingSet = opts.missingFonts?.();
    if (missingSet && (named.some((name) => missingSet.has(name)) || (fontFamily ? missingSet.has(fontFamily.trim()) : false))) {
      return true;
    }
    if (!opts.resolveFont) return false;
    const primaryFace = named[0]!;
    // Deduplicate unique Unicode codepoints across the entire text so a missing
    // glyph past character 64 is never truncated away.
    const rawText = text?.trim() || 'Aa';
    const sample = [...new Set(Array.from(rawText))].join('');
    const weightStr = weight == null ? '' : String(weight);
    const cacheKey = `${primaryFace}|${weightStr}|${sample}`;
    const cached = fontMissingCache.get(cacheKey);
    if (cached !== undefined) return cached;
    if (!fontChecksInFlight.has(cacheKey)) {
      fontChecksInFlight.add(cacheKey);
      const styleWeight = typeof weight === 'number' || typeof weight === 'string' ? weight : undefined;
      void opts.resolveFont({ font: primaryFace, weight: styleWeight }, sample)
        .then((covered) => {
          fontChecksInFlight.delete(cacheKey);
          fontMissingCache.set(cacheKey, !covered);
          if (!destroyed && !covered) handleRef?.sync();
        })
        .catch(() => {
          fontChecksInFlight.delete(cacheKey);
        });
    }
    return false;
  };

  /** Preserve exact selection insertion order and include inherited group/frame locks. */
  const snapshotSelection = (): SelectedItemSnapshot[] => {
    const boxes = design.model.getBoxes();
    const pages = design.pages ? design.pages.get() : [];
    const lockedIds = effectiveLockedIds(boxes, pages, lockedField, idField);
    const byId = new Map<string, Box>();
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!b) continue;
      byId.set(String(b[idField] ?? i), b);
    }

    const out: SelectedItemSnapshot[] = [];
    for (const id of design.selection.get()) {
      const b = byId.get(id);
      if (!b) continue;
      const fontSizeNum = Number(b[fontSizeField]);
      const fontFamily = typeof b[fontField] === 'string' && b[fontField] ? b[fontField] : undefined;
      const textVal = typeof b[textField] === 'string' ? b[textField] : undefined;
      const kind = normalizeKind(String(b[kindField] ?? ''));
      out.push({
        id,
        kind,
        name: typeof b[labelField] === 'string' && b[labelField] ? b[labelField] : undefined,
        role: typeof b.role === 'string' && b.role ? b.role : undefined,
        locked: lockedIds.has(id),
        hidden: boolVal(b[hiddenField]),
        x: Number.isFinite(Number(b[xField])) ? Number(b[xField]) : undefined,
        y: Number.isFinite(Number(b[yField])) ? Number(b[yField]) : undefined,
        w: Number.isFinite(Number(b[wField])) ? Number(b[wField]) : undefined,
        h: Number.isFinite(Number(b[hField])) ? Number(b[hField]) : undefined,
        text: textVal,
        ...(typeof b.textStory === 'string' && b.textStory ? { textStory: b.textStory } : {}),
        fontSize: Number.isFinite(fontSizeNum) && fontSizeNum > 0 ? fontSizeNum : undefined,
        fontFamily,
        fontMissing: kind === 'text' ? checkFontMissing(fontFamily, b[weightField], textVal) : false,
        color: typeof b[colorField] === 'string' ? b[colorField] : undefined,
        fill: typeof b[fillField] === 'string' ? b[fillField] : undefined,
        imageSrc: typeof b[imageField] === 'string' ? b[imageField] : undefined,
        naturalWidth: Number.isFinite(Number(b.naturalWidth)) ? Number(b.naturalWidth) : undefined,
        naturalHeight: Number.isFinite(Number(b.naturalHeight)) ? Number(b.naturalHeight) : undefined,
        fit: normalizeFit(b[fitField]),
        imgpos: typeof b[imgPosField] === 'string' ? b[imgPosField] : undefined,
        imageFraming: normalizeFraming(b.imageFraming),
        ...(b[WHAT_STAYS_BOX_FIELD] !== undefined ? { keepConstraints: b[WHAT_STAYS_BOX_FIELD] } : {}),
      });
    }
    return out;
  };

  const toConstrainedObjects = (boxes: readonly Box[]): ConstrainedObject[] => {
    const out: ConstrainedObject[] = [];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!b) continue;
      const id = String(b[idField] ?? i);
      out.push({
        ...b,
        id,
        kind: normalizeKind(String(b[kindField] ?? '')),
        name: typeof b[labelField] === 'string' && b[labelField] ? b[labelField] : undefined,
        text: typeof b[textField] === 'string' ? b[textField] : undefined,
        x: Number.isFinite(Number(b[xField])) ? Number(b[xField]) : 0,
        y: Number.isFinite(Number(b[yField])) ? Number(b[yField]) : 0,
        w: Number.isFinite(Number(b[wField])) ? Number(b[wField]) : 100,
        h: Number.isFinite(Number(b[hField])) ? Number(b[hField]) : 40,
        fontSize: Number.isFinite(Number(b[fontSizeField])) ? Number(b[fontSizeField]) : undefined,
        fg: typeof b[colorField] === 'string' ? b[colorField] : undefined,
        color: typeof b[colorField] === 'string' ? b[colorField] : undefined,
        fit: normalizeFit(b[fitField]),
        imgpos: typeof b[imgPosField] === 'string' ? b[imgPosField] : undefined,
        imageFraming: normalizeFraming(b.imageFraming) ?? null,
        hidden: boolVal(b[hiddenField]),
        locked: boolVal(b[lockedField]),
      });
    }
    return out;
  };

  const resolvePageBounds = (boxes: readonly Box[]): PageBounds => {
    if (opts.getPageBounds) return opts.getPageBounds();
    const frameKind = design.model.frame?.frameKind || 'frame';
    const activeFrameId = design.artboard?.active?.() || '';
    const frameBox =
      (activeFrameId ? boxes.find((b) => String(b?.[idField] ?? '') === activeFrameId) : undefined)
      ?? boxes.find((b) => String(b?.[kindField] ?? '') === frameKind);
    if (frameBox) {
      const w = Number(frameBox[wField]);
      const h = Number(frameBox[hField]);
      if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) return { width: w, height: h };
    }
    return { width: 1920, height: 1080 };
  };

  const togglePersonalPin = (ids: readonly string[], kind: KnownConstraintKind): void => {
    if (!ids.length) return;
    if (!isWhatStaysAuthoringEnabled(opts.storage)) return;
    const boxes = design.model.getBoxes();
    const inherited = opts.getManagedRules?.() ?? [];
    const textDocument = design.model.getInput('textDocument');
    const idSet = new Set(ids);
    const allPinned = ids.every((id) => {
      const box = boxes.find((b, i) => String(b?.[idField] ?? i) === id);
      if (!box) return false;
      const env = readBoxConstraints(box, id);
      return env.items.some((c) => c.tier === 'personal' && c.kind === kind);
    });

    let changed = false;
    const next = boxes.map((box, i) => {
      if (!box) return box;
      const id = String(box[idField] ?? i);
      if (!idSet.has(id)) return box;
      const obj = toConstrainedObjects([box])[0]!;
      const result = allPinned
        ? releasePersonalConstraint(obj, kind, inherited)
        : setPersonalConstraint(obj, kind, { textDocument });
      if (!result.changed) return box;
      changed = true;
      const updated = cloneBox(box);
      if (result.box[WHAT_STAYS_BOX_FIELD] !== undefined) {
        (updated as Record<string, unknown>)[WHAT_STAYS_BOX_FIELD] = result.box[WHAT_STAYS_BOX_FIELD];
      } else {
        delete (updated as Record<string, unknown>)[WHAT_STAYS_BOX_FIELD];
      }
      return updated;
    });
    if (!changed) return;
    const actionLabel = allPinned
      ? `Release Keep ${constraintKindLabel(kind)}`
      : `Keep ${constraintKindLabel(kind)}`;
    design.model.commit(next, undefined, actionLabel);
  };

  const applySafeAlternative = (alt: SafeAlternative): boolean => {
    const boxes = design.model.getBoxes();
    const inherited = opts.getManagedRules?.() ?? [];
    if (alt.kind === 'release-personal' && alt.releasePersonal) {
      if (!isWhatStaysAuthoringEnabled(opts.storage)) return false;
      const { objectId, kind } = alt.releasePersonal;
      let changed = false;
      const next = boxes.map((box, i) => {
        if (!box) return box;
        const id = String(box[idField] ?? i);
        if (id !== objectId) return box;
        const obj = toConstrainedObjects([box])[0]!;
        const res = releasePersonalConstraint(obj, kind, inherited);
        if (!res.changed) return box;
        changed = true;
        const updated = cloneBox(box);
        if (res.box[WHAT_STAYS_BOX_FIELD] !== undefined) {
          (updated as Record<string, unknown>)[WHAT_STAYS_BOX_FIELD] = res.box[WHAT_STAYS_BOX_FIELD];
        } else {
          delete (updated as Record<string, unknown>)[WHAT_STAYS_BOX_FIELD];
        }
        return updated;
      });
      if (!changed) return false;
      design.model.commit(next, undefined, alt.label);
      return true;
    }

    let changed = false;
    let targetFrameId: string | null = null;
    const frameKind = design.model.frame?.frameKind || 'frame';
    const frameField = design.model.frame?.frameField || 'frame';
    const activeFrameId = design.artboard?.active?.() || '';
    const pages = design.pages ? design.pages.get() : [];
    const lockedIds = effectiveLockedIds(boxes, pages, lockedField, idField);

    if (alt.proposedPage) {
      const frames = boxes.filter((b) => b && String(b[kindField] ?? '') === frameKind);
      if (activeFrameId) {
        const activeFrame = frames.find((f, idx) => String(f[idField] ?? idx) === activeFrameId);
        targetFrameId = activeFrame ? String(activeFrame[idField] ?? '') : null;
      } else if (frames.length === 1) {
        targetFrameId = String(frames[0]?.[idField] ?? '');
      } else if (frames.length > 1) {
        // Resolve a unique owning frame when patched/selected items share one frame parent.
        const refIds = new Set([
          ...Object.keys(alt.boxPatches ?? {}),
          ...design.selection.get(),
        ]);
        const owners = new Set<string>();
        for (const b of boxes) {
          if (!b) continue;
          const id = String(b[idField] ?? '');
          if (refIds.size > 0 && !refIds.has(id)) continue;
          const owner = typeof b[frameField] === 'string' && b[frameField] ? String(b[frameField]) : '';
          if (owner) owners.add(owner);
        }
        if (owners.size === 1) {
          const [onlyOwner] = owners;
          if (onlyOwner && frames.some((f) => String(f[idField] ?? '') === onlyOwner)) {
            targetFrameId = onlyOwner;
          }
        }
      }
      // Refuse if no unambiguous unlocked target frame exists (never resize every frame or bypass locks).
      if (!targetFrameId || lockedIds.has(targetFrameId)) return false;
    }

    let resizedFrame = false;
    const next = boxes.map((box, i) => {
      if (!box) return box;
      const id = String(box[idField] ?? i);
      let updated = box;
      if (alt.proposedPage && id === targetFrameId) {
        const copy = cloneBox(updated);
        copy[wField] = alt.proposedPage.width;
        copy[hField] = alt.proposedPage.height;
        updated = copy;
        changed = true;
        resizedFrame = true;
      }
      const patch = alt.boxPatches?.[id];
      if (patch) {
        if (lockedIds.has(id)) return box;
        const applied = applyBoxPatch(updated, patch, patchFieldNames);
        if (applied.changed) {
          updated = applied.box;
          changed = true;
        }
      }
      return updated;
    });
    // Fail honestly if a larger-page alternative has no real artboard frame to commit through undo history.
    if (alt.proposedPage && !resizedFrame) return false;
    if (!changed) return false;

    // Revalidate the actual resized/patched box array against active constraints BEFORE committing.
    const beforeObjs = toConstrainedObjects(boxes);
    const afterObjs = toConstrainedObjects(next);
    const activeConstraints = collectDocumentConstraints(beforeObjs, inherited);
    if (activeConstraints.constraints.length > 0) {
      const check = validateConstraints(afterObjs, activeConstraints, {
        stage: 'variation',
        beforeObjects: beforeObjs,
        textDocument: design.model.getInput('textDocument'),
        page: alt.proposedPage ?? resolvePageBounds(next),
      });
      if (!check.valid) return false;
    }

    design.model.commit(next, undefined, alt.label);
    return true;
  };

  const getRevision = (): string => documentDigest(design);

  const isVariationLocked = (candidate: VariationCandidate): boolean => {
    const targets = candidateTargetIds(candidate);
    if (!targets.length) return false;
    const boxes = design.model.getBoxes();
    const pages = design.pages ? design.pages.get() : [];
    const lockedIds = effectiveLockedIds(boxes, pages, lockedField, idField);
    return targets.some((id) => lockedIds.has(id));
  };

  const captureBase = (_ctx: ActionContext, rev: string): void => {
    comparedRevision = rev;
    comparedBoxesById = new Map();
    const boxes = design.model.getBoxes();
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (!b) continue;
      comparedBoxesById.set(String(b[idField] ?? i), cloneBox(b));
    }
  };

  const getContext = (): ActionContext => {
    const boxes = design.model.getBoxes();
    return {
      toolId: opts.toolId,
      toolName: opts.toolName,
      surface: 'design',
      revision: getRevision(),
      currentRevision: getRevision,
      selection: snapshotSelection(),
      allObjects: toConstrainedObjects(boxes),
      textDocument: design.model.getInput('textDocument'),
      managedRules: opts.getManagedRules?.() ?? [],
      pageBounds: resolvePageBounds(boxes),
      variationSeed: opts.variationSeed ?? opts.toolId,
      canUndo: opts.canUndo(),
      canRedo: opts.canRedo(),
      canEdit: opts.canEdit ? opts.canEdit() : true,
      getCanvasPosition: opts.getCanvasPosition,
      restoreCanvasPosition: opts.restoreCanvasPosition,
      commands: {
        exportPiece: opts.exportSheet,
        fitAll: opts.fitAll,
        fitSelection: opts.fitSelection,
        undo: opts.undo,
        redo: opts.redo,
        editWords: (ids) => {
          if (ids[0]) design.inspectorActions.editText?.(ids[0]);
        },
        changeTextSize: (ids, nextSize) => {
          if (typeof nextSize === 'number') {
            design.model.setField([...ids], fontSizeField, nextSize);
          } else {
            opts.openInspector('text');
          }
        },
        changeTextColor: (ids, color) => {
          if (typeof color === 'string' && color) {
            design.model.setField([...ids], colorField, color);
          } else {
            opts.openInspector('text');
          }
        },
        replacePhoto: (ids) => {
          if (design.inspectorActions.replaceImage) design.inspectorActions.replaceImage([...ids]);
          else design.inspectorActions.pickImage([...ids]);
        },
        cropPhoto: () => {
          opts.openInspector('image');
        },
        fitPhoto: (ids, mode) => {
          design.model.setField([...ids], fitField, mode ?? 'cover');
        },
        duplicateSelection: () => {
          design.inspectorActions.arrange('duplicate');
        },
        alignSelection: (_ids, op) => {
          design.inspectorActions.arrange(op || 'centerH');
        },
        openInspector: (section) => {
          opts.openInspector(section);
        },
        toggleKeepConstraint: (ids, kind) => {
          togglePersonalPin(ids, kind);
        },
        applySafeAlternative: (alt) => {
          applySafeAlternative(alt);
        },
      },
    };
  };

  const patchFieldNames = { fontSizeField, colorField, weightField, fitField, imgPosField, xField, yField, wField, hField };

  const handle = mountContextualActions({
    stageEl: opts.stageEl,
    registry: opts.registry,
    guidedShare: opts.guidedShare,
    storage: opts.storage,
    getContext,
    getRevision,
    preview: createDesignBoxPreview(opts.canvasEl),
    onCaptureVariationBase: captureBase,
    isVariationLocked,
    onCommitVariation: (candidate) => {
      const boxPatches = candidate.patch.boxPatches;
      if (!boxPatches) return false;
      const targetIds = Object.keys(boxPatches);
      if (!targetIds.length) return false;
      // Refuse stale commit if document changed remotely since base capture.
      if (comparedRevision && getRevision() !== comparedRevision) return false;
      const boxes = design.model.getBoxes();
      const pages = design.pages ? design.pages.get() : [];
      const lockedIds = effectiveLockedIds(boxes, pages, lockedField, idField);
      // Refuse if ANY patched target is locked (own lock OR inherited group/frame lock).
      if (targetIds.some((id) => lockedIds.has(id))) return false;
      // Every patched target must still exist in the live boxes array.
      const existingById = new Set(boxes.map((b, i) => String(b?.[idField] ?? i)));
      if (!targetIds.every((id) => existingById.has(id))) return false;

      let changed = false;
      const next = boxes.map((box, index) => {
        if (!box) return box;
        const id = String(box[idField] ?? index);
        const patch = boxPatches[id];
        if (!patch) return box;
        const applied = applyBoxPatch(box, patch, patchFieldNames);
        if (!applied.changed) return box;
        changed = true;
        return applied.box;
      });
      if (!changed) return false;
      // Revalidate saved personal + required constraints before committing (Plan 426).
      const beforeObjs = toConstrainedObjects(boxes);
      const afterObjs = toConstrainedObjects(next);
      const activeConstraints = collectDocumentConstraints(beforeObjs, opts.getManagedRules?.() ?? []);
      if (activeConstraints.constraints.length > 0) {
        const check = validateConstraints(afterObjs, activeConstraints, {
          stage: 'variation',
          beforeObjects: beforeObjs,
          textDocument: design.model.getInput('textDocument'),
          page: resolvePageBounds(boxes),
        });
        if (!check.valid) return false;
      }
      design.model.commit(next, undefined, candidate.label);
      return true;
    },
    onKeepBothVariation: (candidate, siblingName) => {
      const boxPatches = candidate.patch.boxPatches;
      const targetIds = candidateTargetIds(candidate);
      if (!targetIds.length) return false;
      const boxes = design.model.getBoxes();
      const inherited = opts.getManagedRules?.() ?? [];
      const textDocument = design.model.getInput('textDocument');
      const allIds = new Set(allDocumentBoxes(design).map((b, i) => String(b?.[idField] ?? i)));
      const siblings: Box[] = [];
      for (const id of targetIds) {
        // Clone from the exact compared revision snapshot so remote edits/deletions
        // never corrupt or drop the compared sibling.
        const sourceBox = comparedBoxesById.get(id)
          ?? boxes.find((b, i) => String(b?.[idField] ?? i) === id);
        if (!sourceBox) continue;
        // Check whether duplicating with a +24px offset would violate a required position or unknown required rule.
        const sourceConstraints = collectDocumentConstraints(
          toConstrainedObjects([sourceBox]),
          inherited.filter((r) => r.objectId === id),
        );
        const blocksOffsetDuplicate = sourceConstraints.constraints.some(
          (c) => c.tier === 'required' && (c.kind === 'position' || !isKnownConstraintKind(c.kind)),
        );
        if (blocksOffsetDuplicate) return false;

        const patch = boxPatches?.[id] ?? {};
        const patched = applyBoxPatch(sourceBox, patch, patchFieldNames).box;
        const newId = mintUniqueBoxId(allIds);
        allIds.add(newId);
        const nextX = Number(sourceBox[xField] ?? 0) + 24;
        const nextY = Number(sourceBox[yField] ?? 0) + 24;
        const clone: Record<string, unknown> = { ...patched };
        clone[idField] = newId;
        clone[labelField] = siblingName;
        clone[lockedField] = false;
        // Detach from any locked parent group so the sibling copy is genuinely editable.
        if (typeof clone.group === 'string' && clone.group) delete clone.group;
        clone[xField] = nextX;
        clone[yField] = nextY;
        if (sourceBox[WHAT_STAYS_BOX_FIELD] !== undefined) {
          const remapped = remapBoxConstraintsForDuplicate(
            { ...(clone as ConstrainedObject), id: String(sourceBox[idField] ?? id) },
            newId,
            { nextPosition: { x: nextX, y: nextY } },
          );
          clone[WHAT_STAYS_BOX_FIELD] = remapped[WHAT_STAYS_BOX_FIELD];
        }
        // Revalidate every sibling against required constraints before committing.
        const siblingObj = toConstrainedObjects([clone as Box])[0]!;
        const remappedInherited = inherited
          .filter((r) => r.objectId === id)
          .map((r) => ({ ...r, id: `${r.id}:copy:${newId}`, objectId: newId }));
        const sibCheck = validateConstraints([siblingObj], remappedInherited, {
          stage: 'variation',
          beforeObjects: [{ ...toConstrainedObjects([sourceBox])[0]!, id: newId }],
          textDocument,
        });
        if (!sibCheck.valid && sibCheck.blockingFindings.some((f) => f.tier === 'required')) {
          return false;
        }
        siblings.push(clone as Box);
      }
      if (!siblings.length) return false;
      design.model.commit([...boxes, ...siblings], undefined, siblingName);
      return true;
    },
    onRestoreSelection: (ids) => {
      design.selection.set([...ids]);
    },
    onReleasePersonalConstraint: (objectId, kind) => {
      togglePersonalPin([objectId], kind);
    },
    onApplySafeAlternative: (alt) => applySafeAlternative(alt),
  });
  handleRef = handle;

  const refreshCanvasPins = (): void => {
    const boxes = design.model.getBoxes();
    const constraintSet = collectDocumentConstraints(
      toConstrainedObjects(boxes),
      opts.getManagedRules?.() ?? [],
    );
    syncCanvasPinBadges(opts.canvasEl, design.selection.get(), constraintSet);
  };
  refreshCanvasPins();

  const unsubSel = design.selection.onChange(() => {
    refreshCanvasPins();
    handle.sync();
  });
  const unsubModel = design.model.subscribe(() => {
    if (handle.tryVariations.isOpen()) {
      handle.tryVariations.notifyRevisionChange(getRevision());
    }
    refreshCanvasPins();
    handle.sync();
  });

  const origDestroy = handle.destroy;
  return {
    ...handle,
    destroy() {
      destroyed = true;
      unsubSel();
      unsubModel();
      syncCanvasPinBadges(opts.canvasEl, [], { version: 1, constraints: [], preservedUnknowns: [], warnings: [] });
      origDestroy();
    },
  };
}

/**
 * Mount the same progressive contextual controls, safe play, and local help on
 * any non-Design tool / utility using its declared runtime inputs.
 */
export function mountUtilityContextualActions(opts: UtilityContextualMountOpts): ContextualActionsHandle {
  const handle = mountContextualActions({
    stageEl: opts.stageEl,
    registry: opts.registry,
    storage: opts.storage,
    getRevision: opts.getRevision,
    preview: opts.preview,
    onCommitVariation: opts.onCommitVariation,
    onKeepBothVariation: opts.onKeepBothVariation,
    getContext: () => ({
      toolId: opts.toolId,
      toolName: opts.toolName,
      surface: 'utility',
      revision: opts.getRevision(),
      currentRevision: opts.getRevision,
      selection: [],
      utilityInputs: opts.getInputs ? opts.getInputs() : [],
      canUndo: opts.canUndo(),
      canEdit: true,
      commands: {
        exportPiece: opts.exportPiece,
        undo: opts.undo,
        toggleDetails: opts.toggleDetails,
      },
    }),
  });

  const unsub = opts.subscribe?.(() => {
    if (handle.tryVariations.isOpen()) {
      handle.tryVariations.notifyRevisionChange(opts.getRevision());
    }
    handle.sync();
  });

  const origDestroy = handle.destroy;
  return {
    ...handle,
    destroy() {
      unsub?.();
      origDestroy();
    },
  };
}

export interface UtilityRuntimeLike {
  getModel(): readonly RuntimeModelInputLike[];
  setInput(id: string, value: unknown): unknown;
  setInputNoHistory?(id: string, value: unknown): unknown;
  subscribe(cb: () => void): () => void;
}

export interface UtilityRuntimeBridge {
  getRevision(): string;
  getInputs(): readonly UtilityInputSnapshot[];
  subscribe(cb: () => void): () => void;
  preview: VariationPreviewAdapter;
  onCommitVariation(candidate: VariationCandidate): Promise<boolean>;
}

/**
 * Preview-safe bridge for non-Design tools/utilities backed by a live runtime.
 * Transient preview values written via `setInputNoHistory` are masked out of
 * `getRevision()` and `getInputs()` using `savedPreviewOriginals`, so Apply
 * never mistakes its own preview for a remote change while real external edits
 * still trigger drift detection.
 */
export function createUtilityRuntimeBridge(
  runtime: UtilityRuntimeLike,
  opts: { markUserDirty?(id: string): void } = {},
): UtilityRuntimeBridge {
  let inPreview = false;
  const savedPreviewOriginals = new Map<string, unknown>();
  const activePreviewValues = new Map<string, unknown>();

  const underlyingValueOf = (item: RuntimeModelInputLike): unknown => {
    if (!savedPreviewOriginals.has(item.id)) return item.value;
    // If an external edit overwrote a previewed key, surface the live value so
    // drift detection catches it instead of masking a real remote change.
    if (activePreviewValues.has(item.id) && item.value !== activePreviewValues.get(item.id)) {
      return item.value;
    }
    return savedPreviewOriginals.get(item.id);
  };

  const getRevision = (): string =>
    runtime.getModel()
      .map((item) => `${item.id}=${JSON.stringify(underlyingValueOf(item) ?? null)}`)
      .join('|');

  const getInputs = (): readonly UtilityInputSnapshot[] =>
    readUtilityInputSnapshots(
      runtime.getModel().map((item) => {
        const val = underlyingValueOf(item);
        return val === item.value ? item : { ...item, value: val };
      }),
    );

  const restorePreview = (): void => {
    if (!savedPreviewOriginals.size) return;
    const writer = runtime.setInputNoHistory;
    const liveById = new Map(runtime.getModel().map((item) => [item.id, item.value]));
    inPreview = true;
    try {
      if (writer) {
        for (const [id, val] of savedPreviewOriginals) {
          // Only restore keys still holding our transient preview value (never clobber an external edit).
          if (!activePreviewValues.has(id) || liveById.get(id) === activePreviewValues.get(id)) {
            void writer(id, val);
          }
        }
      }
    } finally {
      savedPreviewOriginals.clear();
      activePreviewValues.clear();
      inPreview = false;
    }
  };

  return {
    getRevision,
    getInputs,
    subscribe: (cb) => runtime.subscribe(() => {
      if (!inPreview) cb();
    }),
    preview: {
      show(candidate, showingOriginal) {
        restorePreview();
        if (showingOriginal || !candidate?.patch.inputPatches || !runtime.setInputNoHistory) return;
        const byId = new Map(runtime.getModel().map((item) => [item.id, item.value]));
        inPreview = true;
        try {
          for (const [id, nextVal] of Object.entries(candidate.patch.inputPatches)) {
            if (!byId.has(id)) continue;
            if (!savedPreviewOriginals.has(id)) savedPreviewOriginals.set(id, byId.get(id));
            activePreviewValues.set(id, nextVal);
            void runtime.setInputNoHistory(id, nextVal);
          }
        } finally {
          inPreview = false;
        }
      },
      restore: restorePreview,
    },
    onCommitVariation: async (candidate) => {
      const patches = candidate.patch.inputPatches;
      if (!patches) return false;
      const byId = new Map(runtime.getModel().map((item) => [item.id, item.value]));
      let applied = false;
      for (const [id, nextVal] of Object.entries(patches)) {
        if (!byId.has(id)) continue;
        if (byId.get(id) === nextVal) continue;
        opts.markUserDirty?.(id);
        await runtime.setInput(id, nextVal);
        applied = true;
      }
      return applied;
    },
  };
}
