// SPDX-License-Identifier: MPL-2.0
/**
 * Narrow mount bridge connecting Plan 424 progressive contextual controls,
 * Try variations, and local "How do I" into Design and simple utility tools.
 *
 * Reuses existing Design ports and runtime commands without duplicating engine
 * input semantics, and previews Try variations strictly through a disposable
 * DOM style preview (createStylePreview) with zero writes until Apply/Keep both.
 */

import type {
  ActionContext,
  ActionRegistry,
  CanvasPositionSnapshot,
  SelectedItemSnapshot,
} from '../../lib/action-registry.ts';
import type { DesignCanvasPorts } from '../design-ports.ts';
import type { Box } from '../free-canvas-math.ts';
import { createStylePreview } from '../free-canvas-style-preview.ts';
import { mountContextualActions, type ContextualActionsHandle } from '../contextual-actions.ts';
import type { VariationCandidate, VariationPreviewAdapter } from '../try-variations.ts';

export interface DesignContextualMountOpts {
  stageEl: HTMLElement;
  canvasEl: HTMLElement;
  toolId: string;
  toolName: string;
  design: DesignCanvasPorts;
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
  registry?: ActionRegistry;
  storage?: Storage;
}

export interface UtilityContextualMountOpts {
  stageEl: HTMLElement;
  toolId: string;
  toolName: string;
  getRevision(): string;
  canUndo(): boolean;
  undo(): void;
  exportPiece(): void | Promise<void>;
  toggleDetails?(expanded?: boolean): void;
  preview?: VariationPreviewAdapter;
  onCommitVariation?(candidate: VariationCandidate, ctx: ActionContext): void | Promise<void>;
  onKeepBothVariation?(candidate: VariationCandidate, siblingName: string, ctx: ActionContext): void | Promise<void>;
  registry?: ActionRegistry;
  storage?: Storage;
}

interface ExtendedBoxCfg {
  idField?: string;
  kindField?: string;
  textField?: string;
  fontSizeField?: string;
  fontField?: string;
  textColorField?: string;
  fillField?: string;
  imageField?: string;
  fitField?: string;
  lockedField?: string;
  hiddenField?: string;
  xField?: string;
  yField?: string;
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

function snapshotSelection(design: DesignCanvasPorts): SelectedItemSnapshot[] {
  const cfg = design.model.cfg as ExtendedBoxCfg;
  const idField = cfg.idField || 'id';
  const kindField = cfg.kindField || 'kind';
  const textField = cfg.textField || 'text';
  const fontSizeField = cfg.fontSizeField || 'fontSize';
  const fontField = cfg.fontField || 'font';
  const colorField = cfg.textColorField || 'fg';
  const fillField = cfg.fillField || 'fill';
  const imageField = cfg.imageField || 'src';
  const fitField = cfg.fitField || 'fit';
  const lockedField = cfg.lockedField || 'locked';
  const hiddenField = cfg.hiddenField || 'hidden';
  const labelField = design.model.frame?.labelField || 'name';

  const boxes = design.model.getBoxes();
  const selectedIds = new Set(design.selection.get());
  if (!selectedIds.size) return [];

  const out: SelectedItemSnapshot[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (!b) continue;
    const id = String(b[idField] ?? i);
    if (!selectedIds.has(id)) continue;
    const fontSizeNum = Number(b[fontSizeField]);
    out.push({
      id,
      kind: normalizeKind(String(b[kindField] ?? '')),
      name: typeof b[labelField] === 'string' && b[labelField] ? b[labelField] : undefined,
      locked: boolVal(b[lockedField]),
      hidden: boolVal(b[hiddenField]),
      text: typeof b[textField] === 'string' ? b[textField] : undefined,
      fontSize: Number.isFinite(fontSizeNum) && fontSizeNum > 0 ? fontSizeNum : undefined,
      fontFamily: typeof b[fontField] === 'string' && b[fontField] ? b[fontField] : undefined,
      color: typeof b[colorField] === 'string' ? b[colorField] : undefined,
      fill: typeof b[fillField] === 'string' ? b[fillField] : undefined,
      imageSrc: typeof b[imageField] === 'string' ? b[imageField] : undefined,
      fit: normalizeFit(b[fitField]),
    });
  }
  return out;
}

function boxesDigest(boxes: readonly Box[]): string {
  let h = 5381;
  const feed = (s: string): void => {
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  };
  feed(String(boxes.length));
  for (const b of boxes) {
    if (!b) continue;
    for (const key of Object.keys(b).sort()) {
      const val = b[key];
      if (val == null) continue;
      feed(key);
      feed(typeof val === 'object' ? JSON.stringify(val) : String(val));
    }
  }
  return `rev-${h.toString(36)}`;
}

function createDesignBoxPreview(canvasEl: HTMLElement): VariationPreviewAdapter {
  const stylePreview = createStylePreview();
  return {
    show(candidate, showingOriginal) {
      stylePreview.restore();
      if (showingOriginal || !candidate?.patch.boxPatches) return;
      for (const [id, fields] of Object.entries(candidate.patch.boxPatches)) {
        const boxEl = canvasEl.querySelector<HTMLElement>(`[data-box-id="${id}"]`);
        if (!boxEl) continue;
        const textEl = boxEl.querySelector<HTMLElement>(':scope > .lolly-box-text') ?? boxEl;
        const imgEl = boxEl.querySelector<HTMLElement>('img');
        if (typeof fields.fontSize === 'number') {
          stylePreview.set(textEl, 'font-size', `${fields.fontSize}px`);
        }
        if (typeof fields.weight === 'number') {
          stylePreview.set(textEl, 'font-weight', String(fields.weight));
        }
        if (typeof fields.color === 'string') {
          stylePreview.set(textEl, 'color', fields.color);
        }
        if (typeof fields.fit === 'string' && imgEl) {
          stylePreview.set(imgEl, 'object-fit', fields.fit);
        }
      }
    },
    restore() {
      stylePreview.restore();
    },
  };
}

/**
 * Mount progressive contextual controls for a Design canvas view, wired
 * directly into existing Design ports with zero duplicated engine semantics.
 */
export function mountDesignContextualActions(opts: DesignContextualMountOpts): ContextualActionsHandle {
  const { design } = opts;
  const cfg = design.model.cfg as ExtendedBoxCfg;
  const idField = cfg.idField || 'id';
  const fontSizeField = cfg.fontSizeField || 'fontSize';
  const colorField = cfg.textColorField || 'fg';
  const fitField = cfg.fitField || 'fit';
  const labelField = design.model.frame?.labelField || 'name';
  const xField = cfg.xField || 'x';
  const yField = cfg.yField || 'y';

  const getRevision = (): string => boxesDigest(design.model.getBoxes());

  const getContext = (): ActionContext => ({
    toolId: opts.toolId,
    toolName: opts.toolName,
    surface: 'design',
    revision: getRevision(),
    currentRevision: getRevision,
    selection: snapshotSelection(design),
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
    },
  });

  const handle = mountContextualActions({
    stageEl: opts.stageEl,
    registry: opts.registry,
    storage: opts.storage,
    getContext,
    getRevision,
    preview: createDesignBoxPreview(opts.canvasEl),
    onCommitVariation: (candidate) => {
      const boxPatches = candidate.patch.boxPatches;
      if (!boxPatches) return;
      const boxes = design.model.getBoxes();
      let changed = false;
      const next = boxes.map((box, index) => {
        if (!box) return box;
        const id = String(box[idField] ?? index);
        const patch = boxPatches[id];
        if (!patch) return box;
        changed = true;
        const mapped: Record<string, unknown> = { ...box };
        if ('fontSize' in patch) mapped[fontSizeField] = patch.fontSize;
        if ('color' in patch) mapped[colorField] = patch.color;
        if ('fit' in patch) mapped[fitField] = patch.fit;
        if ('weight' in patch) mapped.weight = patch.weight;
        if ('crop' in patch) mapped.crop = patch.crop;
        return mapped as Box;
      });
      if (changed) design.model.commit(next, undefined, candidate.label);
    },
    onKeepBothVariation: (candidate, siblingName) => {
      const boxPatches = candidate.patch.boxPatches;
      const boxes = design.model.getBoxes();
      const targetIds = new Set(boxPatches ? Object.keys(boxPatches) : design.selection.get());
      if (!targetIds.size) return;
      const siblings: Box[] = [];
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (!box) continue;
        const id = String(box[idField] ?? i);
        if (!targetIds.has(id)) continue;
        const patch = boxPatches?.[id] ?? {};
        const clone: Record<string, unknown> = { ...box };
        clone[idField] = `${id}-copy-${boxes.length + siblings.length + 1}`;
        clone[labelField] = siblingName;
        clone.locked = false;
        clone[xField] = Number(box[xField] ?? 0) + 24;
        clone[yField] = Number(box[yField] ?? 0) + 24;
        if ('fontSize' in patch) clone[fontSizeField] = patch.fontSize;
        if ('color' in patch) clone[colorField] = patch.color;
        if ('fit' in patch) clone[fitField] = patch.fit;
        if ('weight' in patch) clone.weight = patch.weight;
        if ('crop' in patch) clone.crop = patch.crop;
        siblings.push(clone as Box);
      }
      if (siblings.length) {
        design.model.commit([...boxes, ...siblings], undefined, siblingName);
      }
    },
    onRestoreSelection: (ids) => {
      design.selection.set([...ids]);
    },
  });

  const unsubSel = design.selection.onChange(() => {
    handle.sync();
  });
  const unsubModel = design.model.subscribe(() => {
    if (handle.tryVariations.isOpen()) {
      handle.tryVariations.notifyRevisionChange(getRevision());
    }
    handle.sync();
  });

  const origDestroy = handle.destroy;
  return {
    ...handle,
    destroy() {
      unsubSel();
      unsubModel();
      origDestroy();
    },
  };
}

/**
 * Mount the same progressive contextual controls, safe play, and local help on
 * a simple utility tool (for example QR Code) so learned gestures transfer 1:1.
 */
export function mountUtilityContextualActions(opts: UtilityContextualMountOpts): ContextualActionsHandle {
  return mountContextualActions({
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
      canUndo: opts.canUndo(),
      canEdit: true,
      commands: {
        exportPiece: opts.exportPiece,
        undo: opts.undo,
        toggleDetails: opts.toggleDetails,
      },
    }),
  });
}
