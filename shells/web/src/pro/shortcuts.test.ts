// SPDX-License-Identifier: MPL-2.0
/**
 * DOM interaction tests for spreadsheet data-entry ergonomics:
 * - First click focuses in nav mode; second click on an already-focused single cell enters edit mode
 * - Enter moves down 1 row while editing, Shift+Enter moves up 1 row, Enter at bottom row auto-appends
 * - Delete/Backspace clear, Cmd/Ctrl+D fill down, Cmd/Ctrl+Shift+D duplicate row, Cmd/Ctrl+Z undo/redo
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/pro/shortcuts.test.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { batchChrome } from './chrome.ts';
import { mountCellSelection } from './cell-selection.ts';
import { readCell, writeCell } from './cell-data.ts';
import { deriveColumns } from './model.ts';
import { renderGridHtml } from './grid.ts';
import { createGridNav } from './grid-nav.ts';
import { cloneRowShellFrom, createBatchHistory, type HistoryRowShape } from './history.ts';
import { mountBatchKeyboardShortcuts } from './shortcuts.ts';
import { mountTableFilterBar } from './table-filter.ts';

const CARD_MANIFEST: ToolManifest = {
  id: 'card',
  name: 'Card',
  version: '1.0.0',
  engineVersion: '>=1.0.0',
  status: 'official',
  inputs: [
    { id: 'heading', label: 'Heading', type: 'text', default: '' },
    { id: 'url', label: 'URL', type: 'url', default: '' },
  ],
  render: {
    width: 1200,
    height: 630,
    formats: ['png', 'svg'],
    actions: ['download'],
  },
};

describe('shells/web/pro spreadsheet ergonomics & keyboard shortcuts', () => {
  it('keeps first click in nav mode, enters edit mode on second click, and auto-appends on bottom-row Enter', () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: 'https://lolly.tools/#/batch',
      pretendToBeVisual: true,
    });
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    const prevHTMLElement = (globalThis as Record<string, unknown>).HTMLElement;
    const prevHTMLInputElement = (globalThis as Record<string, unknown>).HTMLInputElement;
    const prevRaf = (globalThis as Record<string, unknown>).requestAnimationFrame;
    const prevCaf = (globalThis as Record<string, unknown>).cancelAnimationFrame;
    (globalThis as Record<string, unknown>).window = window;
    (globalThis as Record<string, unknown>).document = window.document;
    (globalThis as Record<string, unknown>).HTMLElement = window.HTMLElement;
    (globalThis as Record<string, unknown>).HTMLInputElement = window.HTMLInputElement;
    (globalThis as Record<string, unknown>).requestAnimationFrame = window.requestAnimationFrame.bind(window);
    (globalThis as Record<string, unknown>).cancelAnimationFrame = window.cancelAnimationFrame.bind(window);

    try {
      const root = window.document.getElementById('root')!;
      root.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px', 'mm']);
      const gridHost = root.querySelector<HTMLElement>('#pro-grid-host')!;

      let seq = 2;
      const state = {
        rows: [
          { uid: 'r1', toolId: 'card', manifest: CARD_MANIFEST, format: 'svg', values: { heading: 'Row One', url: 'https://one.test' } },
          { uid: 'r2', toolId: 'card', manifest: CARD_MANIFEST, format: 'svg', values: { heading: 'Row Two', url: '' } },
        ] as HistoryRowShape[],
        colWidths: {} as Record<string, number>,
        running: false,
        unit: 'px',
        dpi: 300,
      };
      const history = createBatchHistory<HistoryRowShape>();
      const selectedRowIds = new Set<string>();
      const filterBar = mountTableFilterBar(root, {
        onFilterChanged: () => repaint(),
        onDensityChanged: () => {},
      });

      const nav = createGridNav(gridHost, {
        onAppendRowFrom: (rowUid) => {
          const src = state.rows.find((r) => r.uid === rowUid);
          if (!src) return null;
          history.record(state);
          const created = cloneRowShellFrom(src, { uid: `r${++seq}`, toolId: '', manifest: null, values: {} });
          state.rows.push(created);
          repaint();
          return created.uid;
        },
      });

      const cellColumns = () => [...gridHost.querySelectorAll<HTMLElement>('thead th[data-col]')].map((th) => th.dataset.col!);
      const cellSel = mountCellSelection(root, {
        rows: () => state.rows.map((r) => r.uid),
        columns: cellColumns,
        values: (uids, keys) => uids.map((uid) => keys.map((k) => readCell(state.rows.find((r) => r.uid === uid)!, k, state))),
        paste: (start, cells) => {
          const row = state.rows.find((r) => r.uid === start.row);
          if (row && cells[0]?.[0] !== undefined) writeCell(row, start.col, cells[0][0]);
          repaint();
        },
        reveal: () => {},
        selected: () => {},
        writeText: async () => {},
        editCell: (td) => { nav.editCell(td); },
      });

      const detachShortcuts = mountBatchKeyboardShortcuts({
        viewEl: root,
        gridHost,
        state,
        history,
        filterBar,
        selectedRowIds,
        getCellRectangle: () => cellSel.rectangle(),
        getActiveCell: () => nav.getActive(),
        getOrderedVisibleUids: () => state.rows.map((r) => r.uid),
        makeRow: () => ({ uid: `r${++seq}`, toolId: '', manifest: null, values: {} }),
        revealRow: () => {},
        addRowAndPick: () => {},
        onChanged: () => repaint(),
        srAnnounce: () => {},
      });

      function repaint(): void {
        const hadFocus = gridHost.contains(window.document.activeElement);
        const cols = deriveColumns(state.rows.filter((r) => r.manifest));
        gridHost.innerHTML = renderGridHtml(
          state as never,
          cols,
          {
            tools: [{ id: 'card', name: 'Card' }],
            toolById: new Map([['card', { id: 'card', name: 'Card' }]]),
            assetPicker: false,
          },
        );
        cellSel.refresh();
        nav.refresh({ restoreFocus: hadFocus });
      }
      repaint();

      const getTd = (uid: string, col: string) =>
        gridHost.querySelector<HTMLElement>(`td[data-row="${uid}"][data-col="${col}"]`)!;

      const r1HeadingTd = getTd('r1', 'heading');
      r1HeadingTd.getBoundingClientRect = () => ({ left: 0, top: 0, right: 120, bottom: 36, width: 120, height: 36, x: 0, y: 0, toJSON: () => ({}) });

      // 1. First click on unfocused cell focuses TD in nav mode (does NOT enter input edit mode)
      r1HeadingTd.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 20, clientY: 12 }));
      r1HeadingTd.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, button: 0, clientX: 20, clientY: 12 }));
      r1HeadingTd.dispatchEvent(new window.MouseEvent('click', { bubbles: true, button: 0, clientX: 20, clientY: 12 }));
      assert.equal(window.document.activeElement, r1HeadingTd, 'First click keeps cell in nav mode');

      // 2. Second click on already-focused single cell enters edit mode on inner <input>
      r1HeadingTd.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 20, clientY: 12 }));
      r1HeadingTd.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, button: 0, clientX: 20, clientY: 12 }));
      r1HeadingTd.dispatchEvent(new window.MouseEvent('click', { bubbles: true, button: 0, clientX: 20, clientY: 12 }));
      const r1Input = r1HeadingTd.querySelector('input')!;
      assert.equal(window.document.activeElement, r1Input, 'Clicking already-focused cell enters edit mode');

      // 3. Pressing Enter while editing on r1 moves focus down 1 row to r2's heading cell
      r1Input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      assert.equal(window.document.activeElement, getTd('r2', 'heading'), 'Enter advances down 1 row in same column');

      // 4. Enter edit mode on bottom row (r2), then press Enter -> auto-appends r3 inheriting toolId/format and focuses r3 heading
      nav.editCell(getTd('r2', 'heading'));
      const r2Input = getTd('r2', 'heading').querySelector('input')!;
      r2Input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      assert.equal(state.rows.length, 3, 'Enter on bottom row appends a new row');
      assert.equal(state.rows[2]!.toolId, 'card');
      assert.equal(state.rows[2]!.format, 'svg');
      assert.equal(window.document.activeElement, getTd('r3', 'heading'));

      // 5. Cmd+D on r3 heading fills down from r2 ('Row Two')
      getTd('r3', 'heading').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'd', metaKey: true, bubbles: true }));
      assert.equal(state.rows[2]!.values.heading, 'Row Two');

      // 6. Delete in nav mode clears r3 heading, and Cmd+Z undoes back to 'Row Two'
      getTd('r3', 'heading').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
      assert.equal(state.rows[2]!.values.heading, '');
      getTd('r3', 'heading').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true }));
      assert.equal(state.rows[2]!.values.heading, 'Row Two');

      // 7. Cmd+Shift+Z redoes the clear
      getTd('r3', 'heading').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', metaKey: true, shiftKey: true, bubbles: true }));
      assert.equal(state.rows[2]!.values.heading, '');

      detachShortcuts();
      cellSel.destroy();
      nav.destroy();
      filterBar.dispose();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
      (globalThis as Record<string, unknown>).HTMLElement = prevHTMLElement;
      (globalThis as Record<string, unknown>).HTMLInputElement = prevHTMLInputElement;
      (globalThis as Record<string, unknown>).requestAnimationFrame = prevRaf;
      (globalThis as Record<string, unknown>).cancelAnimationFrame = prevCaf;
    }
  });
});
