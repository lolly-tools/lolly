// SPDX-License-Identifier: MPL-2.0
/**
 * Large-volume table filtering, instant search, status pills (`All | Selected | Needs attention`),
 * row density toggle (`Comfortable | Compact`), and page-size selector (`50 | 100 | 250`).
 *
 * Pure DOM construction (`createElement` / `textContent`) with zero `innerHTML`.
 * Preserves every row's true 0-based `sourceIndex` in `state.rows` so filtered views
 * always display accurate 1-based sheet row numbers (`sourceIndex + 1`).
 */
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { BATCH_PAGE_SIZE } from './row-selection.ts';
import { rowInputs, missingRowField } from './model.ts';
import { t, tRaw } from '../i18n.ts';
import { iconNode } from '../lib/icon-node.ts';
import { closeButton } from '../lib/close-button.ts';

export type BatchFilterMode = 'all' | 'selected' | 'attention';
export type BatchRowDensity = 'comfortable' | 'compact';
export type BatchPageSize = 50 | 100 | 250;

export const PAGE_SIZE_OPTIONS: readonly BatchPageSize[] = [50, 100, 250];

export interface FilterableRow {
  uid: string;
  toolId: string;
  manifest: ToolManifest | null;
  values: Record<string, unknown>;
  format?: string;
  filename?: string;
}

export interface IndexedFilterRow<R extends FilterableRow> {
  row: R;
  /** True 0-based index inside `state.rows` (display row number is `sourceIndex + 1`). */
  sourceIndex: number;
  needsAttention: boolean;
  attentionReason?: string;
}

export interface FilteredBatchView<R extends FilterableRow> {
  allCount: number;
  selectedCount: number;
  attentionCount: number;
  isFiltered: boolean;
  matched: IndexedFilterRow<R>[];
  pageRows: IndexedFilterRow<R>[];
  page: number;
  pages: number;
  start: number;
  pageSize: BatchPageSize;
}

export function evaluateRowAttention(
  row: FilterableRow,
  rowErrors?: ReadonlyMap<string, string>,
): { needsAttention: boolean; reason?: string } {
  const err = rowErrors?.get(row.uid);
  if (err) return { needsAttention: true, reason: err };
  if (!row.toolId) return { needsAttention: true, reason: t('Missing template') };

  for (const inp of rowInputs(row)) {
    if (missingRowField(row, inp)) {
      return { needsAttention: true, reason: tRaw('Missing {field}', { field: inp.label ?? inp.id }) };
    }
  }
  return { needsAttention: false };
}

function appendValueTokens(val: unknown, parts: string[]): void {
  if (val === null || val === undefined) return;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    const str = String(val).trim();
    if (str) parts.push(str);
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) appendValueTokens(item, parts);
    return;
  }
  if (typeof val === 'object') {
    for (const v of Object.values(val as Record<string, unknown>)) {
      appendValueTokens(v, parts);
    }
  }
}

export function rowMatchesQuery(
  row: FilterableRow,
  sourceIndex: number,
  queryTokens: readonly string[],
  opts: {
    toolName?: string;
    errorText?: string;
    attentionReason?: string;
  } = {},
): boolean {
  if (queryTokens.length === 0) return true;
  const parts: string[] = [
    String(sourceIndex + 1),
    `row ${sourceIndex + 1}`,
    row.toolId,
    opts.toolName ?? '',
    row.filename ?? '',
    row.format ?? '',
    opts.errorText ?? '',
    opts.attentionReason ?? '',
  ];
  appendValueTokens(row.values, parts);
  const haystack = parts.join(' ').toLowerCase();
  return queryTokens.every((tok) => haystack.includes(tok));
}

export function computeFilteredBatchView<R extends FilterableRow>(
  rows: readonly R[],
  opts: {
    query: string;
    mode: BatchFilterMode;
    selectedIds: ReadonlySet<string>;
    requestedPage: number;
    pageSize?: BatchPageSize;
    toolNameById?: ReadonlyMap<string, string>;
    rowErrors?: ReadonlyMap<string, string>;
  },
): FilteredBatchView<R> {
  const pageSize = opts.pageSize ?? (BATCH_PAGE_SIZE as BatchPageSize);
  const queryTokens = opts.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  let selectedCount = 0;
  let attentionCount = 0;
  const evaluated: IndexedFilterRow<R>[] = rows.map((row, sourceIndex) => {
    if (opts.selectedIds.has(row.uid)) selectedCount++;
    const att = evaluateRowAttention(row, opts.rowErrors);
    if (att.needsAttention) attentionCount++;
    return {
      row,
      sourceIndex,
      needsAttention: att.needsAttention,
      ...(att.reason ? { attentionReason: att.reason } : {}),
    };
  });

  const matched = evaluated.filter((entry) => {
    if (opts.mode === 'selected' && !opts.selectedIds.has(entry.row.uid)) return false;
    if (opts.mode === 'attention' && !entry.needsAttention) return false;
    if (queryTokens.length > 0) {
      return rowMatchesQuery(entry.row, entry.sourceIndex, queryTokens, {
        toolName: opts.toolNameById?.get(entry.row.toolId),
        errorText: opts.rowErrors?.get(entry.row.uid),
        attentionReason: entry.attentionReason,
      });
    }
    return true;
  });

  const isFiltered = opts.mode !== 'all' || queryTokens.length > 0;
  const pages = Math.max(1, Math.ceil(matched.length / pageSize));
  const page = Math.max(0, Math.min(pages - 1, opts.requestedPage));
  const start = page * pageSize;
  const pageRows = matched.slice(start, start + pageSize);

  return {
    allCount: rows.length,
    selectedCount,
    attentionCount,
    isFiltered,
    matched,
    pageRows,
    page,
    pages,
    start,
    pageSize,
  };
}

export interface TableFilterBarController {
  el: HTMLElement;
  getQuery(): string;
  getMode(): BatchFilterMode;
  getDensity(): BatchRowDensity;
  getPageSize(): BatchPageSize;
  setPageSize(next: BatchPageSize): void;
  clearFilters(): boolean;
  focusSearch(): void;
  sync(summary: {
    hasActiveRows: boolean;
    totalRows: number;
    matchedRows: number;
    selectedCount: number;
    attentionCount: number;
    isFiltered: boolean;
  }): void;
  dispose(): void;
}

const DENSITY_STORAGE_KEY = 'lolly:batch-density';

function readInitialDensity(): BatchRowDensity {
  try {
    return localStorage.getItem(DENSITY_STORAGE_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function mountTableFilterBar(
  root: HTMLElement,
  deps: {
    onFilterChanged(): void;
    onDensityChanged(density: BatchRowDensity): void;
  },
): TableFilterBarController {
  const doc = root.ownerDocument;
  let query = '';
  let mode: BatchFilterMode = 'all';
  let density: BatchRowDensity = readInitialDensity();
  let pageSize: BatchPageSize = 50;

  const bar = doc.createElement('div');
  bar.className = 'pro-filter-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', t('Filter and table density'));
  bar.hidden = true;

  // Search box
  const searchWrap = doc.createElement('div');
  searchWrap.className = 'pro-filter-search-wrap';
  const searchIcon = iconNode('search', doc);
  if (searchIcon) {
    searchIcon.classList.add('pro-filter-search-icon');
    searchWrap.append(searchIcon);
  }
  const searchInput = doc.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'field-input field-input--sm pro-filter-search';
  searchInput.placeholder = t('Search rows…');
  searchInput.setAttribute('aria-label', t('Search rows'));
  searchInput.dataset.proRowSearch = '1';
  searchInput.autocomplete = 'off';
  searchInput.spellcheck = false;

  const clearSearchBtn = closeButton(
    { size: 'sm', label: t('Clear search'), className: 'pro-filter-search-clear', attrs: { 'data-pro-search-clear': '1' } },
    doc,
  );
  clearSearchBtn.hidden = true;
  searchWrap.append(searchInput, clearSearchBtn);

  // Quick filter pills: All | Selected | Needs attention
  const pillsGroup = doc.createElement('div');
  pillsGroup.className = 'pro-filter-pills';
  pillsGroup.setAttribute('role', 'group');
  pillsGroup.setAttribute('aria-label', t('Row status filter'));

  const makePill = (id: BatchFilterMode, labelText: string): { btn: HTMLButtonElement; badge: HTMLSpanElement } => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--ghost btn--sm pro-filter-pill';
    btn.dataset.proFilter = id;
    btn.setAttribute('aria-pressed', String(id === mode));
    const textSpan = doc.createElement('span');
    textSpan.textContent = labelText;
    const badge = doc.createElement('span');
    badge.className = 'pro-pill-badge';
    badge.hidden = true;
    btn.append(textSpan, badge);
    btn.addEventListener('click', () => {
      if (mode === id) return;
      mode = id;
      syncPressed();
      deps.onFilterChanged();
    });
    return { btn, badge };
  };

  const pillAll = makePill('all', t('All'));
  const pillSelected = makePill('selected', t('Selected'));
  const pillAttention = makePill('attention', t('Needs attention'));
  pillAttention.badge.classList.add('pro-pill-badge--warn');
  pillsGroup.append(pillAll.btn, pillSelected.btn, pillAttention.btn);

  const countNote = doc.createElement('span');
  countNote.className = 'pro-filter-summary';
  countNote.dataset.proFilterSummary = '1';
  countNote.setAttribute('role', 'status');
  countNote.setAttribute('aria-live', 'polite');
  countNote.hidden = true;

  const spacer = doc.createElement('span');
  spacer.className = 'pro-tools-spacer';

  // Density toggle: Comfortable | Compact
  const densityGroup = doc.createElement('div');
  densityGroup.className = 'pro-density-seg';
  densityGroup.setAttribute('role', 'group');
  densityGroup.setAttribute('aria-label', t('Row density'));

  const makeDensityBtn = (val: BatchRowDensity, label: string): HTMLButtonElement => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--ghost btn--sm';
    btn.dataset.proDensityBtn = val;
    btn.setAttribute('aria-pressed', String(density === val));
    btn.textContent = label;
    btn.addEventListener('click', () => {
      if (density === val) return;
      density = val;
      try {
        localStorage.setItem(DENSITY_STORAGE_KEY, density);
      } catch {
        // storage unavailable
      }
      applyDensityAttr();
      syncPressed();
      deps.onDensityChanged(density);
    });
    return btn;
  };

  const comfortableBtn = makeDensityBtn('comfortable', t('Comfortable'));
  const compactBtn = makeDensityBtn('compact', t('Compact'));
  densityGroup.append(comfortableBtn, compactBtn);

  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'btn btn--sm pro-filter-toggle';
  toggle.textContent = t('Filters');
  toggle.setAttribute('aria-controls', 'pro-filter-options');
  const options = doc.createElement('div');
  options.className = 'pro-filter-options';
  options.id = 'pro-filter-options';
  const expand = (open: boolean): void => {
    toggle.setAttribute('aria-expanded', String(open));
    options.classList.toggle('is-open', open);
  };
  expand(false);
  toggle.addEventListener('click', () => expand(!options.classList.contains('is-open')));
  options.append(pillsGroup, spacer, densityGroup);
  bar.append(searchWrap, toggle, options, countNote);

  const gridHost = root.querySelector<HTMLElement>('#pro-grid-host');
  const toolbar = root.querySelector('.pro-sheet-toolbar');
  if (toolbar) {
    toolbar.append(bar);
  } else if (gridHost?.parentElement) {
    gridHost.parentElement.insertBefore(bar, gridHost);
  } else {
    root.append(bar);
  }

  const wrapEl = root.classList.contains('pro-wrap') ? root : root.querySelector<HTMLElement>('.pro-wrap');
  const applyDensityAttr = (): void => {
    wrapEl?.setAttribute('data-pro-density', density);
  };
  applyDensityAttr();

  const syncPressed = (): void => {
    for (const [id, pill] of [
      ['all', pillAll],
      ['selected', pillSelected],
      ['attention', pillAttention],
    ] as const) {
      pill.btn.setAttribute('aria-pressed', String(mode === id));
    }
    comfortableBtn.setAttribute('aria-pressed', String(density === 'comfortable'));
    compactBtn.setAttribute('aria-pressed', String(density === 'compact'));
  };

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    clearSearchBtn.hidden = query.length === 0;
    deps.onFilterChanged();
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchInput.value) {
      e.preventDefault();
      e.stopPropagation();
      searchInput.value = '';
      query = '';
      clearSearchBtn.hidden = true;
      deps.onFilterChanged();
    }
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    query = '';
    clearSearchBtn.hidden = true;
    searchInput.focus();
    deps.onFilterChanged();
  });

  return {
    el: bar,
    getQuery: () => query,
    getMode: () => mode,
    getDensity: () => density,
    getPageSize: () => pageSize,
    setPageSize(next) {
      if (pageSize === next) return;
      pageSize = next;
      deps.onFilterChanged();
    },
    clearFilters() {
      const had = query.length > 0 || mode !== 'all';
      query = '';
      mode = 'all';
      searchInput.value = '';
      clearSearchBtn.hidden = true;
      syncPressed();
      return had;
    },
    focusSearch() {
      if (!bar.hidden) {
        searchInput.focus();
        searchInput.select();
      }
    },
    sync(summary) {
      const lensIsSheet = !(gridHost?.hidden);
      bar.hidden = !lensIsSheet || (!summary.hasActiveRows && summary.totalRows <= 1 && !summary.isFiltered);

      pillSelected.badge.hidden = summary.selectedCount === 0;
      pillSelected.badge.textContent = summary.selectedCount > 0 ? String(summary.selectedCount) : '';

      pillAttention.badge.hidden = summary.attentionCount === 0;
      pillAttention.badge.textContent = summary.attentionCount > 0 ? String(summary.attentionCount) : '';

      toggle.textContent = mode === 'attention' ? t('Needs attention') : mode === 'selected' ? t('Selected') : t('Filters');
      if (summary.isFiltered) {
        countNote.hidden = false;
        countNote.textContent = tRaw('Showing {shown} of {total} rows', {
          shown: summary.matchedRows,
          total: summary.totalRows,
        });
      } else {
        countNote.hidden = true;
        countNote.textContent = '';
      }
    },
    dispose() {
      bar.remove();
    },
  };
}
