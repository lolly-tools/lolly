// SPDX-License-Identifier: MPL-2.0
/**
 * Unit and DOM tests for large-volume table search, status filtering (`All`, `Selected`,
 * `Needs attention`), original 1-based `sourceIndex` preservation, density toggle,
 * progressive disclosure chrome, and high-volume render overlay controls.
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/pro/table-filter.test.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { batchChrome } from './chrome.ts';
import { renderGridHtml } from './grid.ts';
import {
  computeFilteredBatchView,
  mountTableFilterBar,
  type FilterableRow,
} from './table-filter.ts';

const CARD_MANIFEST: ToolManifest = {
  id: 'card',
  name: 'Announcement Card',
  version: '1.0.0',
  engineVersion: '>=1.0.0',
  status: 'official',
  inputs: [
    { id: 'headline', label: 'Headline', type: 'text', required: true, default: '' },
    { id: 'channel', label: 'Channel', type: 'text', default: 'linkedin' },
  ],
  render: {
    width: 1200,
    height: 630,
    formats: ['png', 'svg'],
    actions: ['download'],
  },
};

function makeDataset(): FilterableRow[] {
  return [
    { uid: 'u1', toolId: 'card', manifest: CARD_MANIFEST, values: { headline: 'Opening Keynote', channel: 'linkedin' } },
    { uid: 'u2', toolId: '', manifest: null, values: {} }, // missing template -> needs attention
    { uid: 'u3', toolId: 'card', manifest: CARD_MANIFEST, values: { headline: '', channel: 'bluesky' } }, // missing required headline -> needs attention
    { uid: 'u4', toolId: 'card', manifest: CARD_MANIFEST, values: { headline: 'Partner Summit Berlin', channel: 'instagram' } },
    { uid: 'u5', toolId: 'card', manifest: CARD_MANIFEST, values: { headline: 'Closing Wrap', channel: 'linkedin' } },
  ];
}

describe('shells/web/pro table-filter & large-volume controls', () => {
  it('filters by search, Selected, and Needs attention while preserving original 0-based sourceIndex', () => {
    const rows = makeDataset();
    const toolNames = new Map([['card', 'Announcement Card']]);
    const rowErrors = new Map([['u5', 'Row 5: duplicate filename']]);
    const selected = new Set(['u4', 'u5']);

    // 1. Needs attention finds u2 (no template), u3 (empty required headline), and u5 (recorded error)
    const attentionView = computeFilteredBatchView(rows, {
      query: '',
      mode: 'attention',
      selectedIds: selected,
      requestedPage: 0,
      toolNameById: toolNames,
      rowErrors,
    });
    assert.equal(attentionView.attentionCount, 3);
    assert.equal(attentionView.selectedCount, 2);
    assert.equal(attentionView.isFiltered, true);
    assert.deepEqual(
      attentionView.matched.map((m) => [m.row.uid, m.sourceIndex + 1]),
      [
        ['u2', 2],
        ['u3', 3],
        ['u5', 5],
      ],
    );

    // 2. Selected filter returns u4 (row 4) and u5 (row 5)
    const selectedView = computeFilteredBatchView(rows, {
      query: '',
      mode: 'selected',
      selectedIds: selected,
      requestedPage: 0,
      toolNameById: toolNames,
      rowErrors,
    });
    assert.deepEqual(
      selectedView.matched.map((m) => [m.row.uid, m.sourceIndex + 1]),
      [
        ['u4', 4],
        ['u5', 5],
      ],
    );

    // 3. Search matches across input values, channel/variant, template name, and error messages
    const berlinSearch = computeFilteredBatchView(rows, {
      query: 'berlin instagram',
      mode: 'all',
      selectedIds: selected,
      requestedPage: 0,
      toolNameById: toolNames,
      rowErrors,
    });
    assert.deepEqual(
      berlinSearch.matched.map((m) => [m.row.uid, m.sourceIndex + 1]),
      [['u4', 4]],
    );

    const errSearch = computeFilteredBatchView(rows, {
      query: 'duplicate filename',
      mode: 'all',
      selectedIds: selected,
      requestedPage: 0,
      toolNameById: toolNames,
      rowErrors,
    });
    assert.deepEqual(
      errSearch.matched.map((m) => [m.row.uid, m.sourceIndex + 1]),
      [['u5', 5]],
    );
  });

  it('renders true 1-based sheet row numbers in grid HTML when filtered and shows page-size selector over 50 rows', () => {
    const rows = makeDataset();
    const filtered = [
      { row: rows[1]!, sourceIndex: 1 },
      { row: rows[4]!, sourceIndex: 4 },
    ];
    const html = renderGridHtml(
      {
        rows: filtered.map((f) => f.row) as never,
        colWidths: {},
      },
      [],
      {
        tools: [{ id: 'card', name: 'Announcement Card' }],
        toolById: new Map([['card', { id: 'card', name: 'Announcement Card' }]]),
        assetPicker: false,
        sourceIndices: filtered.map((f) => f.sourceIndex),
        totalRows: 2,
        unfilteredTotal: 120,
        pageSize: 100,
        page: 0,
        pages: 1,
      },
    );
    const { document } = new JSDOM(html).window;
    const labels = [...document.querySelectorAll('[data-select-row]')].map((el) => el.getAttribute('aria-label'));
    assert.deepEqual(labels, ['Select row 2', 'Select row 5']);
    const pageSizeSelect = document.querySelector<HTMLSelectElement>('[data-batch-page-size]');
    assert.ok(pageSizeSelect, 'Expected page-size switcher when unfilteredTotal > 50');
    assert.equal(pageSizeSelect.value, '100');
  });

  it('mounts filter toolbar DOM, toggles compact density, and updates Showing X of Y rows summary', () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', {
      url: 'https://lolly.tools/#/batch',
    });
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).window = window;
    (globalThis as Record<string, unknown>).document = window.document;
    try {
      const host = window.document.getElementById('host')!;
      host.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px', 'mm']);

      // Verify progressive disclosure in batchChrome:
      // 1. helpTip mounted next to Batch heading without verbose permanent subtitle
      assert.ok(host.querySelector('.pro-heading .help-tip-btn'), 'Batch heading carries helpTip trigger');
      assert.equal(host.querySelector('.pro-heading > p'), null, 'Verbose subtitle paragraph removed');
      // 2. #pro-dpi-field hidden when unit is px
      assert.equal(host.querySelector<HTMLElement>('#pro-dpi-field')!.hidden, true);
      // 3. Exceptions badge hidden until exceptions > 0
      assert.equal(host.querySelector<HTMLElement>('[data-pro-exceptions-count]')!.hidden, true);

      let filterChanges = 0;
      const densities: string[] = [];
      const bar = mountTableFilterBar(host, {
        onFilterChanged: () => { filterChanges++; },
        onDensityChanged: (d) => { densities.push(d); },
      });

      bar.sync({
        hasActiveRows: true,
        totalRows: 120,
        matchedRows: 120,
        selectedCount: 0,
        attentionCount: 3,
        isFiltered: false,
      });
      assert.equal(bar.el.hidden, false);
      const attBadge = bar.el.querySelector<HTMLElement>('[data-pro-filter="attention"] .pro-pill-badge')!;
      assert.equal(attBadge.hidden, false);
      assert.equal(attBadge.textContent, '3');

      // Switch to Compact density
      bar.el.querySelector<HTMLButtonElement>('[data-pro-density-btn="compact"]')!.click();
      assert.deepEqual(densities, ['compact']);
      assert.equal(host.querySelector('.pro-wrap')!.getAttribute('data-pro-density'), 'compact');

      // Click Needs attention pill -> triggers filter callback and shows Showing 3 of 120 rows
      bar.el.querySelector<HTMLButtonElement>('[data-pro-filter="attention"]')!.click();
      assert.equal(bar.getMode(), 'attention');
      assert.equal(filterChanges, 1);
      bar.sync({
        hasActiveRows: true,
        totalRows: 120,
        matchedRows: 3,
        selectedCount: 0,
        attentionCount: 3,
        isFiltered: true,
      });
      const summary = bar.el.querySelector<HTMLElement>('[data-pro-filter-summary]')!;
      assert.equal(summary.hidden, false);
      assert.equal(summary.textContent, 'Showing 3 of 120 rows');

      assert.equal(bar.clearFilters(), true);
      assert.equal(bar.getMode(), 'all');
      bar.dispose();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });
});
