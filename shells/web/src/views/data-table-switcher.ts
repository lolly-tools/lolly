// SPDX-License-Identifier: MPL-2.0
/**
 * Cohesive Table / Text switcher for delimited longtext inputs (opt-in via
 * manifest `dataSource.tableView`). Keeps the stored tool value as the exact
 * same CSV/TSV/semicolon/pipe string so URL mode, CLI, MCP and saved sessions
 * never diverge, while giving users in a hurry an aligned editable grid with
 * right-aligned tabular numerals, blank-vs-zero clarity, sticky first column,
 * instant spreadsheet paste and a floating wide-view pop-out.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { toHtmlTable, toTsv } from '@lolly/engine';
import type { InputModelItem, TableValue } from '../../../../engine/src/inputs.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import { closeButton, closeButtonHtml } from '../lib/close-button.ts';
import { popOut, type FloatPanel } from '../lib/float-panel.ts';
import { iconNode } from '../lib/icon-node.ts';
import { icon } from '../lib/icons.ts';
import { htmlTableToTsv, installTablePaste } from '../lib/table-paste.ts';
import {
  delimiterLabel,
  isNumericColumn,
  parseDelimitedTable,
  serializeDelimitedTable,
  type DelimiterHint,
  type TableDelimiter,
} from '../lib/table-text-editor.ts';
import { escape as esc } from '../utils.ts';

export type DataViewMode = 'table' | 'text';

const viewModes = new Map<string, DataViewMode>();
const formatMeta = new Map<string, { delimiter: TableDelimiter; markdownPipe: boolean }>();
const openPops = new Map<string, FloatPanel>();
const inlineWarnings = new Map<string, string>();

const modeKey = (toolId: string | undefined, inputId: string): string => `${toolId ?? ''}:${inputId}`;

export function isDataTableInput(input: InputModelItem): boolean {
  return input.control === 'textarea' && input.dataSource?.tableView === true;
}

export function getDataViewMode(toolId: string | undefined, input: InputModelItem): DataViewMode {
  const saved = viewModes.get(modeKey(toolId, input.id));
  if (saved) return saved;
  return input.dataSource?.defaultView === 'text' ? 'text' : 'table';
}

function readDelimiterHint(model: readonly InputModelItem[]): DelimiterHint {
  const raw = model.find((i) => i.id === 'delimiter')?.value;
  if (raw === 'comma' || raw === 'tab' || raw === 'semicolon' || raw === 'pipe' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

function readHasHeader(model: readonly InputModelItem[]): boolean {
  const item = model.find((i) => i.id === 'hasHeader');
  return item ? item.value !== false : true;
}

function autoSizeTextarea(ta: HTMLTextAreaElement): void {
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight}px`;
}

function statusText(
  table: TableValue,
  delimiter: TableDelimiter,
  markdownPipe: boolean,
  raggedRows: number,
  syntheticHeaders: boolean,
): string {
  const r = table.rows.length;
  const c = table.columns.length;
  const parts = [
    `${r} ${r === 1 ? t('row') : t('rows')}`,
    `${c} ${c === 1 ? t('column') : t('columns')}`,
    t(delimiterLabel(delimiter, markdownPipe)),
  ];
  if (syntheticHeaders) parts.push(t('no header row'));
  if (raggedRows > 0) parts.push(t('short rows padded'));
  return parts.join(' · ');
}

function tableGridHtml(
  inputId: string,
  table: TableValue,
  syntheticHeaders: boolean,
): string {
  const id = esc(inputId);
  if (!table.columns.length) {
    return `<p class="table-empty-hint">${esc(t('Paste from Excel, Sheets or CSV - or add a column below.'))}</p>`;
  }
  const numericCols = table.columns.map((_, ci) => isNumericColumn(table.rows, ci));
  const head = table.columns
    .map((col, ci) => {
      const cls = `table-cell table-cell--head${numericCols[ci] ? ' dts-cell--num' : ''}`;
      const colLabel = t('Column {n} heading', { n: String(ci + 1) });
      return `<th class="${ci === 0 ? 'dts-col-sticky' : ''}">` +
        `<input class="${cls}" data-field-id="${id}:d:-1:${ci}" value="${esc(col)}"${syntheticHeaders ? ' readonly tabindex="-1"' : ''} aria-label="${esc(colLabel)}">` +
        `${syntheticHeaders ? '' : closeButtonHtml({ size: 'sm', danger: true, className: 'table-del-col', label: `Remove column ${col || String(ci + 1)}`, attrs: { 'data-dts-del-col': ci } })}` +
        `</th>`;
    })
    .join('');

  const bodyRowHtml = (row: readonly string[], ri: number, isGhost: boolean): string => {
    const cells = table.columns
      .map((col, ci) => {
        const val = row[ci] ?? '';
        const cls = `table-cell dts-cell${numericCols[ci] ? ' dts-cell--num' : ''}${val === '' && !isGhost ? ' is-blank' : ''}`;
        const aria = `${col || `Column ${ci + 1}`}, row ${ri + 1}`;
        return `<td class="${ci === 0 ? 'dts-col-sticky' : ''}">` +
          `<textarea class="${cls}" rows="1" spellcheck="false" data-field-id="${id}:d:${ri}:${ci}" data-dts-col="${ci}" placeholder="–" aria-label="${esc(aria)}">${esc(val)}</textarea>` +
          `</td>`;
      })
      .join('');
    const action = isGhost
      ? `<td class="table-rowctl"></td>`
      : `<td class="table-rowctl">${closeButtonHtml({ size: 'sm', danger: true, className: 'table-del-row', label: `Remove row ${ri + 1}`, attrs: { 'data-dts-del-row': ri } })}</td>`;
    return `<tr${isGhost ? ' data-table-ghost' : ''}>${cells}${action}</tr>`;
  };

  const body = table.rows.map((row, ri) => bodyRowHtml(row, ri, false)).join('');
  const ghost = bodyRowHtml(table.columns.map(() => ''), table.rows.length, true);

  return `<div class="table-scroll dts-scroll"><table class="table-grid dts-grid">` +
    `<thead><tr>${head}<th class="table-rowctl"></th></tr></thead>` +
    `<tbody>${body}${ghost}</tbody></table></div>`;
}

export function dataTableModeToggleHtml(input: InputModelItem, toolId?: string): string {
  const mode = getDataViewMode(toolId, input);
  const id = esc(input.id);
  const btn = (target: DataViewMode, label: string): string => {
    const on = mode === target;
    return `<button type="button" role="tab" class="dts-seg-btn${on ? ' is-on' : ''}"` +
      ` data-dts-mode="${target}" data-dts-for="${id}"` +
      ` aria-selected="${on ? 'true' : 'false'}" tabindex="${on ? '0' : '-1'}">${esc(label)}</button>`;
  };
  const expandLabel = esc(t('Expand table'));
  const expand = mode === 'table'
    ? `<button type="button" class="btn--icon dts-pop-btn" data-dts-pop data-tip="${expandLabel}" aria-expanded="false" aria-label="${expandLabel}">${icon('expand', { size: 18 })}</button>`
    : '';
  return `<span class="dts-seg" role="tablist" aria-label="${esc(t('Data view'))}">` +
    `${btn('table', t('Table'))}${btn('text', t('Text'))}</span>${expand}`;
}

export function dataTableSwitcherHtml(
  input: InputModelItem,
  model: readonly InputModelItem[],
  toolId?: string,
): string {
  const id = esc(input.id);
  const raw = typeof input.value === 'string' ? input.value : String(input.value ?? '');
  const key = modeKey(toolId, input.id);
  const delimiterHint = readDelimiterHint(model);
  const hasHeader = readHasHeader(model);
  const parsed = parseDelimitedTable(raw, { delimiterHint, hasHeader });
  const mode: DataViewMode = parsed.hasUnclosedQuote ? 'text' : getDataViewMode(toolId, input);
  if (parsed.hasUnclosedQuote) viewModes.set(key, 'text');
  formatMeta.set(key, { delimiter: parsed.delimiter, markdownPipe: parsed.markdownPipe });

  const warning = inlineWarnings.get(key) ?? '';
  const status = statusText(
    parsed.table,
    parsed.delimiter,
    parsed.markdownPipe,
    parsed.raggedRows,
    parsed.syntheticHeaders,
  );

  const count = `<p class="table-count dts-count${parsed.raggedRows || parsed.syntheticHeaders ? '' : ' visually-hidden'}">${esc(status)}</p>`;
  if (mode === 'text') {
    return `<div class="dts-wrap" data-dts-wrap="${id}" data-dts-active="text">` +
      `<textarea class="field-input dts-textarea" data-input-id="${id}" rows="${Math.max(input.rows ?? 4, 6)}" spellcheck="false" maxlength="${input.maxLength ?? ''}" placeholder="${esc(input.placeholder ?? ' ')}">${esc(raw)}</textarea>` +
      `${warning ? `<p class="dts-warning" role="status">${esc(warning)}</p>` : ''}` +
      `<div class="table-toolbar dts-toolbar">` +
      `<button type="button" class="table-btn" data-dts-tidy${parsed.hasUnclosedQuote || !parsed.table.columns.length ? ' disabled' : ''} title="${esc(t('Normalise spacing and uneven rows'))}">${esc(t('Tidy'))}</button>` +
      `<span class="table-toolbar-gap"></span>` +
      `<button type="button" class="table-btn" data-dts-copy${raw.trim() ? '' : ' disabled'}>${esc(t('Copy'))}</button>` +
      `</div>` +
      count +
      `</div>`;
  }

  return `<div class="table-input dts-wrap" data-data-table-switcher data-table-id="${id}" data-dts-wrap="${id}" data-dts-active="table">` +
    tableGridHtml(input.id, parsed.table, parsed.syntheticHeaders) +
    `${warning ? `<p class="dts-warning" role="status">${esc(warning)}</p>` : ''}` +
    `<div class="table-toolbar dts-toolbar">` +
    `<button type="button" class="table-btn" data-dts-add-row${parsed.table.columns.length ? '' : ' disabled'}>+ ${esc(t('Row'))}</button>` +
    `${parsed.syntheticHeaders ? '' : `<button type="button" class="table-btn" data-dts-add-col>+ ${esc(t('Column'))}</button>`}` +
    `<span class="table-toolbar-gap"></span>` +
    `${parsed.table.columns.length ? `<button type="button" class="table-btn" data-dts-remove aria-pressed="false" title="${esc(t('Remove rows or columns'))}">${esc(t('Remove'))}</button>` : ''}` +
    `<button type="button" class="table-btn" data-dts-copy data-tip="${esc(t('Copy table'))}"${parsed.table.rows.length ? '' : ' disabled'} aria-label="${esc(t('Copy table'))}">${icon('duplicate', { size: 18 })}</button>` +
    `</div>` +
    count +
    `</div>`;
}

function readGridFromDom(wrap: HTMLElement): TableValue {
  const columns = [...wrap.querySelectorAll<HTMLInputElement>('thead .table-cell')].map((el) => el.value);
  const rows = [...wrap.querySelectorAll<HTMLTableRowElement>('tbody tr')]
    .filter((tr) => {
      if (!tr.hasAttribute('data-table-ghost')) return true;
      return [...tr.querySelectorAll<HTMLTextAreaElement>('.table-cell')].some((c) => c.value !== '');
    })
    .map((tr) => [...tr.querySelectorAll<HTMLTextAreaElement>('.table-cell')].map((c) => c.value));
  return { columns, rows };
}

async function copyTable(table: TableValue, fallbackText: string): Promise<void> {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/plain': new Blob([toTsv(table)], { type: 'text/plain' }),
        'text/html': new Blob([toHtmlTable(table)], { type: 'text/html' }),
      }),
    ]);
    announce(t('Table copied'));
  } catch {
    try {
      await navigator.clipboard.writeText(fallbackText);
      announce(t('Copied'));
    } catch {
      announce(t('Clipboard unavailable'));
    }
  }
}

export interface WireDataTableOpts {
  el: HTMLElement;
  runtime: Runtime;
  panelModel: readonly InputModelItem[];
  onDirty?: (id: string) => void;
  toolId?: string;
  rerender: () => void;
  host?: Pick<HostV1, 'export'>;
}

export function wireDataTableSwitchers(opts: WireDataTableOpts): void {
  const { el, runtime, panelModel, onDirty, toolId, rerender } = opts;

  el.querySelectorAll<HTMLButtonElement>('[data-dts-mode]').forEach((btn) => {
    const id = btn.dataset.dtsFor!;
    const target = btn.dataset.dtsMode as DataViewMode;
    const key = modeKey(toolId, id);
    const switchTo = (next: DataViewMode): void => {
      const inp = runtime.getModel().find((i) => i.id === id);
      const raw = typeof inp?.value === 'string' ? inp.value : String(inp?.value ?? '');
      if (next === 'table') {
        const parsed = parseDelimitedTable(raw, {
          delimiterHint: readDelimiterHint(runtime.getModel()),
          hasHeader: readHasHeader(runtime.getModel()),
        });
        if (parsed.hasUnclosedQuote) {
          inlineWarnings.set(key, t('Close the quote in your text before switching to Table view.'));
          rerender();
          return;
        }
      }
      inlineWarnings.delete(key);
      viewModes.set(key, next);
      if (next !== 'table') {
        const pop = openPops.get(key);
        if (pop) { pop.close(); openPops.delete(key); }
      }
      rerender();
      // Keep focus on the active tab so keyboard users can toggle straight back
      // with Left/Right without landing on a header cell unintentionally.
      el.querySelector<HTMLElement>(`[data-dts-for="${CSS.escape(id)}"][data-dts-mode="${next}"]`)?.focus();
    };
    btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-selected') === 'true') return;
      switchTo(target);
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const next: DataViewMode = e.key === 'Home' ? 'table' : e.key === 'End' ? 'text' : target === 'table' ? 'text' : 'table';
        switchTo(next);
        el.querySelector<HTMLElement>(`[data-dts-for="${CSS.escape(id)}"][data-dts-mode="${next}"]`)?.focus();
      }
    });
  });

  el.querySelectorAll<HTMLElement>('[data-dts-wrap]').forEach((wrap) => {
    const id = wrap.dataset.dtsWrap!;
    const key = modeKey(toolId, id);
    const activeMode = wrap.dataset.dtsActive as DataViewMode;

    const currentFmt = () => formatMeta.get(key) ?? { delimiter: ',' as TableDelimiter, markdownPipe: false };
    const getHasHeader = () => readHasHeader(runtime.getModel());
    const getHint = () => readDelimiterHint(runtime.getModel());
    const getRaw = (): string => {
      const val = runtime.getModel().find((i) => i.id === id)?.value;
      return typeof val === 'string' ? val : String(val ?? '');
    };
    const commitRaw = (nextRaw: string, shouldRerender: boolean): void => {
      inlineWarnings.delete(key);
      runtime.setInput(id, nextRaw);
      onDirty?.(id);
      if (shouldRerender) rerender();
    };
    const commitTable = (table: TableValue, shouldRerender: boolean): void => {
      const fmt = currentFmt();
      const hasHeader = getHasHeader();
      const serialized = serializeDelimitedTable(table, fmt.delimiter, {
        markdownPipe: fmt.markdownPipe,
        includeHeaders: hasHeader,
      });
      commitRaw(serialized, shouldRerender);
    };

    if (activeMode === 'text') {
      const ta = wrap.querySelector<HTMLTextAreaElement>('textarea.dts-textarea');
      if (ta) installTablePaste(ta);
      wrap.querySelector('[data-dts-tidy]')?.addEventListener('click', () => {
        const parsed = parseDelimitedTable(getRaw(), { delimiterHint: getHint(), hasHeader: getHasHeader() });
        if (parsed.hasUnclosedQuote) {
          inlineWarnings.set(key, t('Close the quote in your text before tidying.'));
          rerender();
          return;
        }
        formatMeta.set(key, { delimiter: parsed.delimiter, markdownPipe: parsed.markdownPipe });
        commitTable(parsed.table, true);
        announce(t('Data tidied'));
      });
      wrap.querySelector('[data-dts-copy]')?.addEventListener('click', () => {
        const raw = getRaw();
        const parsed = parseDelimitedTable(raw, { delimiterHint: getHint(), hasHeader: getHasHeader() });
        void copyTable(parsed.table, raw);
      });
      return;
    }

    // Table mode: resize cells softly, update live on every edit without rebuilding
    // the whole sidebar, promote the ghost row directly on input, and preserve
    // numeric alignment cues on the fly.
    const wireCell = (ta: HTMLTextAreaElement): void => {
      autoSizeTextarea(ta);
      ta.addEventListener('input', () => {
        autoSizeTextarea(ta);
        ta.classList.toggle('is-blank', ta.value === '');
        const tr = ta.closest('tr');
        const wasGhost = !!tr?.hasAttribute('data-table-ghost');
        const table = readGridFromDom(wrap);
        commitTable(table, false);
        const countEl = wrap.querySelector('.dts-count');
        if (countEl) {
          const fmt = currentFmt();
          countEl.textContent = statusText(table, fmt.delimiter, fmt.markdownPipe, 0, !getHasHeader());
        }
        if (wasGhost && ta.value !== '' && tr) {
          tr.removeAttribute('data-table-ghost');
          const rowIdx = table.rows.length - 1;
          const ctl = tr.querySelector('.table-rowctl');
          if (ctl) {
            const delBtn = closeButton({
              size: 'sm',
              danger: true,
              className: 'table-del-row',
              label: `Remove row ${rowIdx + 1}`,
              attrs: { 'data-dts-del-row': rowIdx },
            });
            delBtn.addEventListener('click', () => {
              const cur = readGridFromDom(wrap);
              cur.rows.splice(rowIdx, 1);
              commitTable(cur, true);
            });
            ctl.replaceChildren(delBtn);
          }
          const tbody = tr.parentElement;
          if (tbody) {
            const nextGhostIdx = table.rows.length;
            const ghostTr = document.createElement('tr');
            ghostTr.setAttribute('data-table-ghost', '');
            table.columns.forEach((col, ci) => {
              const td = document.createElement('td');
              if (ci === 0) td.className = 'dts-col-sticky';
              const cell = document.createElement('textarea');
              cell.className = 'table-cell dts-cell';
              cell.rows = 1;
              cell.spellcheck = false;
              cell.dataset.fieldId = `${id}:d:${nextGhostIdx}:${ci}`;
              cell.dataset.dtsCol = String(ci);
              cell.placeholder = '–';
              cell.setAttribute('aria-label', `${col || `Column ${ci + 1}`}, row ${nextGhostIdx + 1}`);
              wireCell(cell);
              td.appendChild(cell);
              ghostTr.appendChild(td);
            });
            const ctlTd = document.createElement('td');
            ctlTd.className = 'table-rowctl';
            ghostTr.appendChild(ctlTd);
            tbody.appendChild(ghostTr);
          }
        }
      });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          const parts = ta.dataset.fieldId?.split(':') ?? [];
          const nextRow = Number(parts[2]) + 1;
          const col = parts[3];
          wrap.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(`${id}:d:${nextRow}:${col}`)}"]`)?.focus();
        }
      });
    };
    wrap.querySelectorAll<HTMLTextAreaElement>('textarea.dts-cell').forEach(wireCell);

    wrap.querySelectorAll<HTMLInputElement>('thead input.table-cell').forEach((inp) => {
      inp.addEventListener('input', () => {
        commitTable(readGridFromDom(wrap), false);
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          const col = inp.dataset.fieldId?.split(':')[3];
          wrap.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(`${id}:d:0:${col}`)}"]`)?.focus();
        }
      });
    });

    wrap.addEventListener('paste', (e: ClipboardEvent) => {
      const html = e.clipboardData?.getData('text/html') ?? '';
      const plain = e.clipboardData?.getData('text/plain') ?? '';
      const fromHtml = html ? htmlTableToTsv(html) : '';
      const candidate = fromHtml || plain;
      if (!candidate || (!candidate.includes('\t') && !candidate.includes('\n') && !/^\s*\|.*\|\s*$/m.test(candidate))) {
        return;
      }
      const parsed = parseDelimitedTable(candidate, { delimiterHint: fromHtml ? 'tab' : 'auto', hasHeader: getHasHeader() });
      if (!parsed.table.columns.length || parsed.hasUnclosedQuote) return;
      e.preventDefault();
      formatMeta.set(key, { delimiter: parsed.delimiter, markdownPipe: parsed.markdownPipe });
      commitTable(parsed.table, true);
      announce(t('Pasted {r} rows', { r: String(parsed.table.rows.length) }));
    });

    // Separate structural deletion from ordinary taps and horizontal swipes.
    // A structural edit rebuilds the grid and returns to normal entry.
    const remove = wrap.querySelector<HTMLButtonElement>('[data-dts-remove]');
    if (remove) {
      const removing = (active: boolean) => {
        wrap.toggleAttribute('data-removing', active);
        remove.setAttribute('aria-pressed', String(active));
        remove.textContent = active ? t('Done') : t('Remove');
        remove.title = active ? t('Done') : t('Remove rows or columns');
      };
      remove.addEventListener('click', () => removing(!wrap.hasAttribute('data-removing')));
      wrap.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !wrap.hasAttribute('data-removing')) return;
        e.preventDefault();
        e.stopPropagation();
        removing(false);
        remove.focus();
      });
    }

    wrap.querySelector('[data-dts-add-row]')?.addEventListener('click', () => {
      // Start typing in the waiting row without committing a blank line or
      // replacing the focused control while the phone keyboard opens.
      wrap.querySelector<HTMLTextAreaElement>('[data-table-ghost] textarea')?.focus();
    });

    wrap.querySelector('[data-dts-add-col]')?.addEventListener('click', () => {
      const table = readGridFromDom(wrap);
      const n = table.columns.length + 1;
      table.columns.push(`Series ${n}`);
      table.rows.forEach((row) => { row.push(''); });
      commitTable(table, true);
      el.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(`${id}:d:-1:${n - 1}`)}"]`)?.focus();
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-dts-del-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ri = Number(btn.dataset.dtsDelRow);
        const table = readGridFromDom(wrap);
        table.rows.splice(ri, 1);
        commitTable(table, true);
      });
    });

    wrap.querySelectorAll<HTMLButtonElement>('[data-dts-del-col]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ci = Number(btn.dataset.dtsDelCol);
        const table = readGridFromDom(wrap);
        table.columns.splice(ci, 1);
        table.rows.forEach((row) => { row.splice(ci, 1); });
        commitTable(table, true);
      });
    });

    wrap.querySelector('[data-dts-copy]')?.addEventListener('click', () => {
      const table = readGridFromDom(wrap);
      void copyTable(table, getRaw());
    });

    const expand = wrap.closest('.input-row--data-table')?.querySelector<HTMLButtonElement>('[data-dts-pop]');
    const openPanel = (geom?: Partial<CSSStyleDeclaration>): void => {
      const inp = panelModel.find((i) => i.id === id);
      const curTable = readGridFromDom(wrap);
      const panel = popOut(wrap, {
        title: inp?.label ?? t('Data'),
        initialSize: {
          width: Math.min(960, Math.max(460, curTable.columns.length * 124 + 80)),
          height: Math.min(600, Math.max(300, curTable.rows.length * 36 + 150)),
        },
        mount: (el.closest('.tool-layout') as HTMLElement | null) ?? undefined,
        onClose: () => {
          if (openPops.get(key) === panel) openPops.delete(key);
          expand?.setAttribute('aria-expanded', 'false');
          if (expand?.isConnected) expand.focus({ preventScroll: true });
        },
      });
      if (!panel) return;
      panel.root.classList.add('dts-panel');
      const close = panel.root.querySelector<HTMLButtonElement>('[data-floatp-close]');
      if (close) {
        close.setAttribute('aria-label', t('Close table'));
        const glyph = iconNode('close', close.ownerDocument);
        if (glyph) {
          glyph.setAttribute('width', '18');
          glyph.setAttribute('height', '18');
          close.replaceChildren(glyph);
        }
      }
      expand?.setAttribute('aria-expanded', 'true');
      if (!geom) close?.focus({ preventScroll: true });
      if (geom) Object.assign(panel.root.style, geom);
      openPops.set(key, panel);
    };

    const stale = openPops.get(key);
    if (stale && !wrap.closest('.floatp')) {
      const s = stale.root.style;
      const geom = { left: s.left, top: s.top, width: s.width, height: s.height };
      stale.close();
      openPanel(geom);
    }

    expand?.addEventListener('click', () => {
      const existing = openPops.get(key);
      if (existing) { existing.close(); return; }
      openPanel();
    });
  });
}

/**
 * Wire both the delimited Table / Text switchers and the "Add data" affordance
 * (plan 87) so `tool-inputs.ts` delegates the whole data-entry seam cleanly.
 */
export function wireDataTableAndSources(opts: WireDataTableOpts & { host: HostV1 }): void {
  const { el, runtime, panelModel, onDirty, host, rerender } = opts;
  wireDataTableSwitchers(opts);

  el.querySelectorAll<HTMLButtonElement>('[data-data-source]').forEach((btn) => {
    const id = btn.dataset.dataSource!;
    const inp = panelModel.find((i) => i.id === id);
    if (!inp) return;
    btn.addEventListener('click', async () => {
      const { openDataSource } = await import('../lib/data-source.ts');
      await openDataSource(host, {
        tags: inp.dataSource?.tags,
        accept: inp.dataSource?.accept,
        announce: (m, o) => announce(m, o),
        onText: (text) => {
          const ctl = el.querySelector<HTMLElement>(`[data-input-id="${CSS.escape(id)}"]`);
          if (!ctl) {
            if (isDataTableInput(inp)) {
              runtime.setInput(id, text);
              onDirty?.(id);
              rerender();
            }
            return;
          }
          if ('value' in ctl) (ctl as HTMLInputElement | HTMLTextAreaElement).value = text;
          const inner = ctl.shadowRoot?.querySelector<HTMLElement>('input, textarea');
          (inner ?? ctl).dispatchEvent(new Event('input', { bubbles: true }));
          onDirty?.(id);
        },
      });
    });
  });
}
