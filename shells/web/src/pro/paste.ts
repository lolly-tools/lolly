// SPDX-License-Identifier: MPL-2.0
/**
 * Spreadsheet paste routing, column mapping dialog, and row expansion for Batch mode.
 *
 * `growRowsForPaste` ensures BOTH newly appended rows AND pre-added blank rows
 * (`!row.toolId`) inside the target paste span inherit the anchor row's template,
 * format, print overrides, and manifest input defaults before writing cells.
 */
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { writeCell, writeMappedRow } from './cell-data.ts';
import { deriveColumns, fieldIdOfKey, rowInputs } from './model.ts';
import { mountModal } from '../components/modal.ts';
import { t, tRaw } from '../i18n.ts';
import { escape as esc } from '../utils.ts';

export interface PasteRowShape {
  uid: string;
  toolId: string;
  artifactDigest?: string;
  manifest: ToolManifest | null;
  values: Record<string, unknown>;
  format?: string;
  unit?: string;
  dpi?: number;
  outWidth?: number;
  outHeight?: number;
  filename?: string;
  profile?: string;
  bleed?: string;
  marks?: string;
}

function defaultValuesFromAnchor(anchor: PasteRowShape): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const inp of anchor.manifest?.inputs ?? []) {
    if (inp.default !== undefined) {
      defaults[inp.id] = structuredClone(inp.default);
    }
  }
  if (anchor.values && Object.hasOwn(anchor.values, '__tokenSelection')) {
    defaults.__tokenSelection = structuredClone(anchor.values.__tokenSelection);
  }
  if (anchor.values && Object.hasOwn(anchor.values, '__designTool')) {
    defaults.__designTool = structuredClone(anchor.values.__designTool);
  }
  return defaults;
}

export function cloneAnchorTemplateOntoBlankRow(target: PasteRowShape, anchor: PasteRowShape): void {
  target.toolId = anchor.toolId;
  target.manifest = anchor.manifest;
  target.artifactDigest = anchor.artifactDigest;
  target.profile = anchor.profile;
  target.bleed = anchor.bleed;
  target.marks = anchor.marks;
  target.format = anchor.format;
  target.outWidth = anchor.outWidth;
  target.outHeight = anchor.outHeight;
  target.unit = anchor.unit;
  target.dpi = anchor.dpi;
  const defaults = defaultValuesFromAnchor(anchor);
  target.values = { ...defaults, ...structuredClone(target.values ?? {}) };
}

/**
 * Ensure `rows` has at least `startRowIdx + rowCount` entries, and populate any
 * blank (`!row.toolId`) target rows in `[startRowIdx + 1 .. startRowIdx + rowCount - 1]`
 * from `rows[startRowIdx]` when the anchor row already carries a template.
 */
export function growRowsForPaste<R extends PasteRowShape>(
  rows: R[],
  startRowIdx: number,
  rowCount: number,
  appendBlankRows: (count: number) => R[],
): void {
  const anchor = rows[startRowIdx];
  if (!anchor?.toolId || rowCount <= 0) return;

  const shortfall = startRowIdx + rowCount - rows.length;
  if (shortfall > 0) {
    appendBlankRows(shortfall);
  }

  const endIdx = Math.min(rows.length, startRowIdx + rowCount);
  for (let i = startRowIdx + 1; i < endIdx; i++) {
    const target = rows[i];
    if (target && !target.toolId) {
      cloneAnchorTemplateOntoBlankRow(target, anchor);
    }
  }
}

const PASTE_FIXED_COLS = ['__template', '__filename', '__width', '__height', '__unit', '__dpi'];

export interface PasteController {
  routeMappedPaste(td: HTMLElement, grid: string[][]): boolean;
  pasteFill(startUid: string | undefined, startColKey: string | undefined, grid: string[][]): void;
}

export function createPasteController<R extends PasteRowShape>(deps: {
  getRows(): R[];
  collapsed: Set<string>;
  appendBlankRows(count: number): R[];
  cellColumns(): string[];
  revealRow(uid: string): void;
  beforeMutate(): void;
  onChanged(): void;
  showProgress(html: string): void;
  srAnnounce(msg: string): void;
}): PasteController {
  const {
    getRows,
    collapsed,
    appendBlankRows,
    cellColumns,
    revealRow,
    beforeMutate,
    onChanged,
    showProgress,
    srAnnounce,
  } = deps;

  async function askColumnMapping(
    cols: { key: string; label: string }[],
    grid: string[][],
    inputs: { id: string; label?: string; type?: string }[],
  ): Promise<(string | null)[] | null> {
    const n = grid[0]!.length;
    const textish = new Set(['text', 'longtext', 'url']);
    const typeOf = new Map(inputs.map(i => [i.id, i.type ?? '']));
    const preferred = [
      ...cols.filter(c => !collapsed.has(c.key)),
      ...cols.filter(c => collapsed.has(c.key) && textish.has(typeOf.get(c.key) ?? '')),
      ...cols.filter(c => collapsed.has(c.key) && !textish.has(typeOf.get(c.key) ?? '')),
    ];
    const rowsWord = `${grid.length} row${grid.length === 1 ? '' : 's'}`;
    const selects = Array.from({ length: n }, (_, i) => {
      const pre = preferred[i]?.key ?? '';
      const sample = String(grid[0]![i] ?? '').slice(0, 24);
      return `<label class="pro-map-row" style="display:flex;align-items:center;gap:10px;justify-content:space-between">
        <span class="pro-map-sample" style="font-family:var(--font-mono);font-size:.8rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:12ch">${esc(sample || `column ${i + 1}`)}</span>
        <select class="field-select" data-map-col="${i}" aria-label="${esc(t('Input for pasted column'))} ${i + 1}" style="max-width:60%">
          <option value="">${esc(t('Skip'))}</option>
          ${cols.map(c => `<option value="${esc(c.key)}"${c.key === pre ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}
        </select>
      </label>`;
    }).join('');
    return new Promise((resolve) => {
      const content = `
        <h2 class="modal-title">${esc(t('Map pasted columns?'))}</h2>
        <p class="modal-msg">${esc(t('The cell you pasted into holds export settings, so choose which input each pasted column fills.'))} (${esc(rowsWord)})</p>
        <div class="pro-map-rows" style="display:flex;flex-direction:column;gap:8px;margin:12px 0">${selects}</div>
        <div class="modal-actions">
          <button type="button" class="btn modal-cancel" data-act="cancel">${esc(t('Cancel'))}</button>
          <button type="button" class="btn modal-primary" data-act="ok">${esc(t('Paste'))}</button>
        </div>`;
      const modal = mountModal<(string | null)[] | null>(content, {
        className: 'modal',
        cancelValue: null,
        initialFocus: (el) => el.querySelector<HTMLElement>('select[data-map-col]'),
        onClose: (result) => resolve(result ?? null),
      });
      modal.el.addEventListener('click', (e) => {
        const act = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]')?.dataset.act : undefined;
        if (act === 'ok') {
          const picks = Array.from({ length: n }, (_, i) =>
            modal.el.querySelector<HTMLSelectElement>(`select[data-map-col="${i}"]`)?.value || null);
          modal.close(picks);
        } else if (act === 'cancel') {
          modal.close(null);
        }
      });
    });
  }

  function applyMappedPaste(startUid: string | undefined, dataRows: string[][], colIds: (string | null)[]): void {
    const rows = getRows();
    const startRowIdx = rows.findIndex(r => r.uid === startUid);
    if (startRowIdx < 0) return;
    beforeMutate();
    for (const id of colIds) if (id) collapsed.delete(id);
    growRowsForPaste(rows, startRowIdx, dataRows.length, appendBlankRows);
    let filled = 0;
    for (let r = 0; r < dataRows.length; r++) {
      const row = rows[startRowIdx + r];
      if (row?.manifest) filled += writeMappedRow(row, dataRows[r]!, colIds);
    }
    onChanged();
    if (filled) {
      showProgress(`<p class="pro-progress-msg">Pasted ${filled} value${filled === 1 ? '' : 's'} from the clipboard.</p>`);
    }
  }

  function routeMappedPaste(td: HTMLElement, grid: string[][]): boolean {
    const rows = getRows();
    const row = rows.find(r => r.uid === td.dataset.row);
    if (!row?.manifest) return false;
    const inputs = rowInputs(row);
    const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();
    const byName = new Map<string, string>();
    for (const i of inputs) {
      byName.set(norm(fieldIdOfKey(i.id) ?? i.id), i.id);
      if (i.label) byName.set(norm(i.label), i.id);
    }

    const head = grid[0] ?? [];
    const matched = head.map(h => byName.get(norm(h)) ?? null);
    const hits = matched.filter(Boolean);
    if (grid.length > 1 && hits.length >= Math.max(1, Math.ceil(head.length / 2)) && hits.length === new Set(hits).size) {
      applyMappedPaste(td.dataset.row, grid.slice(1), matched);
      srAnnounce(`Mapped ${hits.length} column${hits.length === 1 ? '' : 's'} by header`);
      return true;
    }

    if (!PASTE_FIXED_COLS.includes(td.dataset.col ?? '') || (grid[0]?.length ?? 0) < 2) return false;
    const cols = deriveColumns([row]);
    if (!cols.length) return false;
    void (async () => {
      const ids = await askColumnMapping(cols, grid, inputs);
      if (ids) applyMappedPaste(td.dataset.row, grid, ids);
    })();
    return true;
  }

  function pasteFill(startUid: string | undefined, startColKey: string | undefined, grid: string[][]): void {
    const rows = getRows();
    const flatCols = cellColumns();
    const startRowIdx = rows.findIndex(row => row.uid === startUid);
    const startColIdx = flatCols.indexOf(startColKey ?? '');
    if (startRowIdx < 0 || startColIdx < 0) return;
    beforeMutate();
    growRowsForPaste(rows, startRowIdx, grid.length, appendBlankRows);
    let filled = 0;
    for (const [r, cells] of grid.entries()) {
      const row = rows[startRowIdx + r];
      if (!row) continue;
      for (const [c, value] of cells.entries()) {
        const key = flatCols[startColIdx + c];
        if (key && writeCell(row, key, value)) filled++;
      }
    }
    revealRow(startUid!);
    onChanged();
    if (filled) srAnnounce(tRaw('Pasted {n} cells', { n: filled }));
  }

  return { routeMappedPaste, pasteFill };
}
