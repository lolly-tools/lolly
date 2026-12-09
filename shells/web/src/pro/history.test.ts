// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for Batch undo/redo history snapshots and spreadsheet range helpers
 * (`clearCellsInRange`, `fillDownCells`, `applyBulkFormatToRows`).
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/pro/history.test.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { InputValue } from '../../../../engine/src/inputs.ts';
import {
  applyBulkFormatToRows,
  clearCellsInRange,
  createBatchHistory,
  fillDownCells,
  type HistoryRowShape,
  type HistoryTargetState,
} from './history.ts';

const BADGE_MANIFEST: ToolManifest = {
  id: 'badge',
  name: 'Badge',
  version: '1.0.0',
  engineVersion: '>=1.0.0',
  status: 'official',
  inputs: [
    { id: 'name', label: 'Name', type: 'text', default: '' },
    { id: 'role', label: 'Role', type: 'text', default: 'Attendee' },
    { id: 'vip', label: 'VIP', type: 'boolean', default: false },
  ],
  render: {
    width: 800,
    height: 500,
    formats: ['png', 'pdf', 'svg'],
    actions: ['download'],
  },
};

function makeRow(uid: string, values: Record<string, unknown> = {}): HistoryRowShape {
  return {
    uid,
    toolId: 'badge',
    manifest: BADGE_MANIFEST,
    format: 'png',
    values: { ...values },
  };
}

describe('shells/web/pro history', () => {
  it('supports multi-step undo and redo across rows and shared kit values with bounded depth', () => {
    const history = createBatchHistory<HistoryRowShape>(3);
    const state: HistoryTargetState<HistoryRowShape> = {
      rows: [makeRow('r1', { name: 'Ada' })],
      kit: { brief: { event: 'Summit 1' as InputValue }, detached: {} },
    };

    // Step 1
    history.record(state);
    // Duplicate consecutive record is deduplicated
    history.record(state);
    assert.equal(history.undoDepth(), 1);

    state.rows[0]!.values.name = 'Grace';
    state.kit!.brief.event = 'Summit 2';

    // Step 2
    history.record(state);
    state.rows.push(makeRow('r2', { name: 'Linus' }));

    // Step 3
    history.record(state);
    state.rows[1]!.values.name = 'Margaret';

    // Step 4 exceeds maxEntries=3 -> evicts oldest snapshot
    history.record(state);
    state.rows[1]!.format = 'pdf';
    assert.equal(history.undoDepth(), 3);

    // Undo step 4 -> format returns to 'png'
    assert.equal(history.undo(state), true);
    assert.equal(state.rows[1]!.format, 'png');
    assert.equal(state.rows[1]!.values.name, 'Margaret');

    // Undo step 3 -> r2 name returns to 'Linus'
    assert.equal(history.undo(state), true);
    assert.equal(state.rows[1]!.values.name, 'Linus');

    // Redo step 3 -> r2 name returns to 'Margaret'
    assert.equal(history.redo(state), true);
    assert.equal(state.rows[1]!.values.name, 'Margaret');

    // New mutation after undo clears redo stack
    history.record(state);
    state.kit!.brief.event = 'Summit Final';
    assert.equal(history.canRedo(), false);
    assert.equal(history.undo(state), true);
    assert.equal(state.kit!.brief.event, 'Summit 2');
  });

  it('clears editable cells in range while skipping structural columns', () => {
    const rows = [
      { ...makeRow('r1', { name: 'Ada', role: 'Speaker', vip: true }), filename: 'ada-badge', outWidth: 1000 },
      { ...makeRow('r2', { name: 'Bob', role: 'Host', vip: true }), filename: 'bob-badge' },
    ];
    const cleared = clearCellsInRange(
      rows,
      ['r1', 'r2'],
      ['__rownum', '__template', '__filename', '__width', 'name', 'vip', '__actions'],
    );
    assert.ok(cleared >= 5);
    assert.equal(rows[0]!.toolId, 'badge', '__template is never cleared');
    assert.equal(rows[0]!.filename, '');
    assert.equal(rows[0]!.outWidth, undefined);
    assert.equal(rows[0]!.values.name, '');
    assert.equal(rows[0]!.values.vip, false);
    assert.equal(rows[0]!.values.role, 'Speaker', 'unselected column stays intact');
    assert.equal(rows[1]!.values.name, '');
  });

  it('fills down across multi-row selections and from row i-1 on single-row Cmd/Ctrl+D', () => {
    const rows: HistoryRowShape[] = [
      makeRow('r1', { name: 'Keynote', role: 'VIP' }),
      makeRow('r2', { name: 'Old 2', role: 'Attendee' }),
      { uid: 'r3', toolId: '', manifest: null, values: {} },
    ];
    const order = ['r1', 'r2', 'r3'];

    // Multi-row range fill-down across r1..r3 (r3 is blank and inherits template too)
    const filledRange = fillDownCells(rows, ['r1', 'r2', 'r3'], ['role'], order, { unit: 'px', dpi: 300 });
    assert.equal(filledRange, 2);
    assert.equal(rows[1]!.values.role, 'VIP');
    assert.equal(rows[2]!.toolId, 'badge');
    assert.equal(rows[2]!.values.role, 'VIP');

    // Single-row fill-down on r2 copies 'name' from preceding visible row r1
    const filledSingle = fillDownCells(rows, ['r2'], ['name'], order, { unit: 'px', dpi: 300 });
    assert.equal(filledSingle, 1);
    assert.equal(rows[1]!.values.name, 'Keynote');
  });

  it('applies bulk format only to rows whose manifest supports it and resets on empty string', () => {
    const rows = [makeRow('r1'), makeRow('r2')];
    assert.equal(applyBulkFormatToRows(rows, new Set(['r1', 'r2']), (r) => r.uid, 'pdf'), 2);
    assert.equal(rows[0]!.format, 'pdf');
    assert.equal(rows[1]!.format, 'pdf');

    // Unsupported format 'webp' is skipped
    assert.equal(applyBulkFormatToRows(rows, new Set(['r1']), (r) => r.uid, 'webp'), 0);
    assert.equal(rows[0]!.format, 'pdf');

    // Reset to run-level Auto
    assert.equal(applyBulkFormatToRows(rows, new Set(['r1']), (r) => r.uid, ''), 1);
    assert.equal(rows[0]!.format, undefined);
    assert.equal(rows[1]!.format, 'pdf');
  });
});
