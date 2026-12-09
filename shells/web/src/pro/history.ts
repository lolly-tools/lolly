// SPDX-License-Identifier: MPL-2.0
/**
 * Bounded multi-step undo/redo history and spreadsheet cell range mutations
 * (clear cells, fill down, duplicate rows, bulk format/template updates) for Batch mode.
 */
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { InputValue } from '../../../../engine/src/inputs.ts';
import { readCell, writeCell, writeControlValue } from './cell-data.ts';
import { rowInputs } from './model.ts';
import { cloneAnchorTemplateOntoBlankRow, type PasteRowShape } from './paste.ts';

export const DEFAULT_HISTORY_LIMIT = 30;

export interface HistoryRowShape extends PasteRowShape {
  savedSession?: boolean;
  kitOutputId?: string;
  height?: number;
}

export interface HistoryTargetState<R extends HistoryRowShape> {
  rows: R[];
  kit?: {
    brief: Record<string, InputValue>;
    detached: Record<string, string[]>;
  };
}

interface SnapshotEntry<R extends HistoryRowShape> {
  rows: R[];
  commonBrief?: Record<string, InputValue>;
  detached?: Record<string, string[]>;
  fingerprint: string;
}

function cloneRowPreservingManifest<R extends HistoryRowShape>(row: R): R {
  return {
    ...row,
    manifest: row.manifest,
    values: structuredClone(row.values ?? {}),
  };
}

function fingerprintState<R extends HistoryRowShape>(state: HistoryTargetState<R>): string {
  return JSON.stringify({
    rows: state.rows.map((r) => ({
      uid: r.uid,
      toolId: r.toolId,
      format: r.format ?? '',
      unit: r.unit ?? '',
      dpi: r.dpi ?? 0,
      outWidth: r.outWidth ?? 0,
      outHeight: r.outHeight ?? 0,
      filename: r.filename ?? '',
      profile: r.profile ?? '',
      bleed: r.bleed ?? '',
      marks: r.marks ?? '',
      values: r.values,
    })),
    brief: state.kit?.brief ?? null,
    detached: state.kit?.detached ?? null,
  });
}

function captureEntry<R extends HistoryRowShape>(state: HistoryTargetState<R>): SnapshotEntry<R> {
  return {
    rows: state.rows.map(cloneRowPreservingManifest),
    ...(state.kit
      ? {
          commonBrief: structuredClone(state.kit.brief),
          detached: structuredClone(state.kit.detached),
        }
      : {}),
    fingerprint: fingerprintState(state),
  };
}

function restoreEntry<R extends HistoryRowShape>(target: HistoryTargetState<R>, entry: SnapshotEntry<R>): void {
  target.rows = entry.rows.map(cloneRowPreservingManifest);
  if (target.kit && entry.commonBrief) {
    target.kit.brief = structuredClone(entry.commonBrief);
    if (entry.detached) target.kit.detached = structuredClone(entry.detached);
  }
}

export interface BatchHistory<R extends HistoryRowShape> {
  record(state: HistoryTargetState<R>): void;
  undo(state: HistoryTargetState<R>): boolean;
  redo(state: HistoryTargetState<R>): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  undoDepth(): number;
  redoDepth(): number;
  clear(): void;
}

export function createBatchHistory<R extends HistoryRowShape>(maxEntries = DEFAULT_HISTORY_LIMIT): BatchHistory<R> {
  const limit = Math.max(1, maxEntries);
  const undoStack: SnapshotEntry<R>[] = [];
  const redoStack: SnapshotEntry<R>[] = [];

  return {
    record(state) {
      const snap = captureEntry(state);
      const top = undoStack.at(-1);
      if (top && top.fingerprint === snap.fingerprint) return;
      undoStack.push(snap);
      if (undoStack.length > limit) undoStack.shift();
      redoStack.length = 0;
    },
    undo(state) {
      if (undoStack.length === 0) return false;
      const current = captureEntry(state);
      let prev = undoStack.pop()!;
      while (prev.fingerprint === current.fingerprint && undoStack.length > 0) {
        prev = undoStack.pop()!;
      }
      if (prev.fingerprint === current.fingerprint) return false;
      redoStack.push(current);
      if (redoStack.length > limit) redoStack.shift();
      restoreEntry(state, prev);
      return true;
    },
    redo(state) {
      const next = redoStack.pop();
      if (!next) return false;
      const current = captureEntry(state);
      undoStack.push(current);
      if (undoStack.length > limit) undoStack.shift();
      restoreEntry(state, next);
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    undoDepth: () => undoStack.length,
    redoDepth: () => redoStack.length,
    clear() {
      undoStack.length = 0;
      redoStack.length = 0;
    },
  };
}

const NON_EDITABLE_SYSTEM_COLS = new Set(['__rownum', '__actions', '__template']);

/**
 * Clear editable cells across `(rowUids x colKeys)`. Skips structural columns
 * (`__rownum`, `__actions`, `__template`) and returns how many cells changed.
 */
export function clearCellsInRange<R extends HistoryRowShape>(
  rows: readonly R[],
  rowUids: readonly string[],
  colKeys: readonly string[],
): number {
  const byUid = new Map(rows.map((r) => [r.uid, r]));
  let cleared = 0;
  for (const uid of rowUids) {
    const row = byUid.get(uid);
    if (!row) continue;
    for (const key of colKeys) {
      if (NON_EDITABLE_SYSTEM_COLS.has(key)) continue;
      if (key === '__filename') {
        if (row.filename) {
          row.filename = '';
          cleared++;
        }
        continue;
      }
      if (key === '__width' || key === '__height' || key === '__unit' || key === '__dpi') {
        if (writeCell(row, key, '')) cleared++;
        continue;
      }
      const input = rowInputs(row).find((inp) => inp.id === key);
      if (!input) continue;
      if (input.type === 'asset') {
        if (row.values[key] !== undefined) {
          delete row.values[key];
          cleared++;
        }
      } else if (writeCell(row, key, '')) {
        cleared++;
      }
    }
  }
  return cleared;
}

/**
 * Fill down (`Cmd/Ctrl+D`):
 * - When `rowUids.length >= 2`, copies the top row's value in each `colKeys` entry
 *   down into the remaining rows in `rowUids`.
 * - When `rowUids.length === 1`, looks up that row inside `orderedVisibleUids` and,
 *   if above row 0 (`idx > 0`), copies from `orderedVisibleUids[idx - 1]` into that target row.
 */
export function fillDownCells<R extends HistoryRowShape>(
  rows: readonly R[],
  rowUids: readonly string[],
  colKeys: readonly string[],
  orderedVisibleUids: readonly string[],
  defaults: { unit: string; dpi: number },
): number {
  const byUid = new Map(rows.map((r) => [r.uid, r]));
  let sourceUid: string | undefined;
  let targetUids: readonly string[] = [];

  if (rowUids.length >= 2) {
    sourceUid = rowUids[0];
    targetUids = rowUids.slice(1);
  } else if (rowUids.length === 1) {
    const idx = orderedVisibleUids.indexOf(rowUids[0]!);
    if (idx <= 0) return 0;
    sourceUid = orderedVisibleUids[idx - 1];
    targetUids = [rowUids[0]!];
  } else {
    return 0;
  }

  const sourceRow = sourceUid ? byUid.get(sourceUid) : undefined;
  if (!sourceRow) return 0;

  let updated = 0;
  for (const colKey of colKeys) {
    if (colKey === '__rownum' || colKey === '__actions') continue;
    if (colKey === '__template') {
      if (!sourceRow.toolId) continue;
      for (const tUid of targetUids) {
        const target = byUid.get(tUid);
        if (!target) continue;
        if (!target.toolId) {
          cloneAnchorTemplateOntoBlankRow(target, sourceRow);
          updated++;
        } else if (target.toolId !== sourceRow.toolId) {
          target.toolId = sourceRow.toolId;
          target.manifest = sourceRow.manifest;
          target.artifactDigest = sourceRow.artifactDigest;
          if (target.format && !(sourceRow.manifest?.render?.formats ?? []).includes(target.format)) {
            target.format = sourceRow.format;
          }
          updated++;
        }
      }
      continue;
    }

    const sourceInput = rowInputs(sourceRow).find((inp) => inp.id === colKey);
    const hasDirectSourceVal = Object.hasOwn(sourceRow.values, colKey);
    const rawText = readCell(sourceRow, colKey, defaults);

    for (const tUid of targetUids) {
      const target = byUid.get(tUid);
      if (!target) continue;
      if (!target.toolId && sourceRow.toolId) {
        cloneAnchorTemplateOntoBlankRow(target, sourceRow);
      }
      const targetInput = rowInputs(target).find((inp) => inp.id === colKey);
      if (sourceInput && targetInput && sourceInput.type === targetInput.type && hasDirectSourceVal) {
        const cloned = structuredClone(sourceRow.values[colKey]) as InputValue;
        writeControlValue(target, colKey, cloned);
        updated++;
      } else if (writeCell(target, colKey, rawText)) {
        updated++;
      }
    }
  }
  return updated;
}

/**
 * Create a new row inheriting template, manifest, format, and sizing from `sourceRow`,
 * with fresh manifest defaults for its input values.
 */
export function cloneRowShellFrom<R extends HistoryRowShape>(sourceRow: R, freshBlankRow: R): R {
  if (!sourceRow.toolId) return freshBlankRow;
  cloneAnchorTemplateOntoBlankRow(freshBlankRow, sourceRow);
  return freshBlankRow;
}

/**
 * Bulk-apply a target output format across selected rows (when supported by each row's tool manifest).
 * Passing `''` resets rows back to run-level Auto format.
 */
export function applyBulkFormatToRows<R extends { toolId: string; manifest: ToolManifest | null; format?: string }>(
  rows: readonly R[],
  targetIds: ReadonlySet<string> | null,
  getUid: (row: R) => string,
  nextFormat: string,
): number {
  let count = 0;
  for (const row of rows) {
    if (targetIds && !targetIds.has(getUid(row))) continue;
    if (!nextFormat) {
      if (row.format !== undefined) {
        row.format = undefined;
        count++;
      }
      continue;
    }
    const supported = row.manifest?.render?.formats;
    if (!supported || supported.length === 0 || supported.includes(nextFormat)) {
      if (row.format !== nextFormat) {
        row.format = nextFormat;
        count++;
      }
    }
  }
  return count;
}
