// SPDX-License-Identifier: MPL-2.0
/**
 * #/data - an offline spreadsheet viewer/editor (plan 89).
 *
 * For someone with no internet, no Excel and no LibreOffice who still needs to open,
 * read and edit a spreadsheet. Drop an .xlsx/.csv/.tsv/.json → it renders in the
 * virtualized data-grid (millions of cells stay responsive), with a sheet-tab bar
 * for a multi-sheet workbook, live formula recalculation (`=SUM(A2:A6)`), library save,
 * one-click handoff to table/chart tools, and a download-as menu. Everything runs on-device.
 */
import { platDropHtml, platHeaderHtml, wirePlatHeader } from '../lib/plat-page.ts';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { listXlsxSheets, type TableValue, type XlsxCellFormatter, type XlsxRecalculator } from '@lolly/engine';
import { isFormulaText, xlsxRecalculator, type CalcEngine } from '../../../../engine/src/calc.ts';
import { mountDataGrid, type DataGridHandle } from '../components/data-grid.ts';
import { choiceDialog } from '../components/confirm-dialog.ts';
import { showUnsavedDialog } from './tool-leave-dialog.ts';
import { sourceToGrid, gridToTarget } from '../lib/convert-codecs.ts';
import {
  applyWorkbookGridEdit,
  buildWorkbookXlsxBytes,
  createSingleSheetState,
  formulaAtCell,
  readWorkbookSheetFromXlsx,
  recalculateWorkbook,
  type WorkbookSheetState,
} from '../lib/data-workbook.ts';
import {
  XLSX_UPLOAD_MIME,
  availableTableTools,
  seedForTableTool,
} from '../lib/drop-router-office.ts';
import { openToolWithSeed } from '../lib/drop-router.ts';
import { t, tRaw } from '../i18n.ts';
import { navigateTo } from '../nav.ts';
import { currentAddress } from '../lib/url-state.ts';
import { escape } from '../utils.ts';
import { wireTabs } from '../lib/tabs.ts';
import { attachDeliveryResult, releaseDeliveryFor } from '../lib/download-recovery.ts';
import { backHomeHtml, mountBackPill } from '../components/back-pill.ts';
import { langFabHtml, attachLangMenu } from '../components/lang-menu.ts';
import { mountHomeFab } from '../components/home-fab.ts';
import { mountThemeFab } from '../components/theme-toggle.ts';
import { mountProfileFab } from '../components/profile-menu.ts';
import '../styles/parts/platform.css';
import '../styles/parts/data-view.css';

/** A generous read cap for the viewer - the engine bounds it internally by MAX_CELLS
 *  (2M), so a pathological book cannot blow memory; we note truncation when that limit bites. */
const VIEW_ROW_LIMIT = 200_000;

const DOWNLOAD_TARGETS = [
  { id: 'csv', label: 'CSV (.csv)', ext: 'csv', mime: 'text/csv' },
  { id: 'xlsx', label: 'Excel (.xlsx)', ext: 'xlsx', mime: XLSX_UPLOAD_MIME },
  { id: 'json', label: 'JSON (.json)', ext: 'json', mime: 'application/json' },
  { id: 'tsv', label: 'TSV (.tsv)', ext: 'tsv', mime: 'text/tab-separated-values' },
];

function catalogHasTool(toolId: string): boolean {
  const tools = (
    globalThis as { window?: { __toolIndex?: { tools?: Array<{ id: string }> } } }
  ).window?.__toolIndex?.tools;
  if (!tools?.length) return true;
  return tools.some((entry) => entry.id === toolId);
}

interface UploadCapableAssets {
  get(id: string): Promise<AssetRef>;
  _uploadUserAsset?: (record: {
    id: string;
    type: 'data';
    format: string;
    blob: Blob;
    meta: Record<string, unknown>;
  }) => Promise<void>;
}

function hasUploadUserAsset(assets: HostV1['assets'] | undefined): assets is HostV1['assets'] & Required<Pick<UploadCapableAssets, '_uploadUserAsset'>> {
  return !!assets && typeof Reflect.get(assets, '_uploadUserAsset') === 'function';
}

export async function mountDataView(viewEl: HTMLElement, host: HostV1, _params = ''): Promise<void> {
  document.title = 'Spreadsheet - Lolly';
  viewEl.innerHTML = `
    ${backHomeHtml()}
    <div class="gallery-topright">${langFabHtml()}</div>
    <div class="platform-layout data-view">
      ${platHeaderHtml(t('Spreadsheet'), t('Open, read and edit a spreadsheet on this device. Nothing is uploaded.'), `<a class="btn" href="#/compare?mode=table">${t('Compare table files')}</a>`)}
      ${platDropHtml({
        className: 'data-drop', icon: 'table', lead: t('Drop a spreadsheet here'), choose: t('Choose a file…'), formats: 'xlsx · csv · tsv · json', ariaLabel: t('Drop a spreadsheet to open'),
        input: '<input type="file" hidden data-file accept=".xlsx,.csv,.tsv,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">',
      })}
      <div class="data-workspace" data-workspace hidden>
        <div data-tabs hidden></div>
        <p class="data-limits" data-limits hidden></p>
        <div id="data-sheet-panel" data-sheet-panel><div class="data-grid-host" data-grid></div></div>
        <div class="data-actions" data-actions hidden>
          <span class="data-actions-label">${t('Download as')}</span>
          ${DOWNLOAD_TARGETS.map((d) => `<button type="button" class="btn" data-dl="${d.id}">${d.label}</button>`).join('')}
          <button type="button" class="btn" data-save-library>${t('Save to library')}</button>
          <button type="button" class="btn" data-open-tool>${t('Open in tool…')}</button>
        </div>
        <p class="data-status" data-status role="status" aria-live="polite"></p>
      </div>
    </div>`;

  mountBackPill(viewEl);
  mountHomeFab(viewEl);
  mountThemeFab(viewEl.querySelector('.gallery-topright'), host);
  mountProfileFab(viewEl.querySelector('.gallery-topright'), host);
  attachLangMenu(viewEl.querySelector<HTMLElement>('.lang-fab'), host);

  wirePlatHeader(viewEl);
  const drop = viewEl.querySelector<HTMLElement>('[data-drop]')!;
  const fileInput = viewEl.querySelector<HTMLInputElement>('[data-file]')!;
  const workspace = viewEl.querySelector<HTMLElement>('[data-workspace]')!;
  const tabsEl = viewEl.querySelector<HTMLElement>('[data-tabs]')!;
  const limitsEl = viewEl.querySelector<HTMLElement>('[data-limits]')!;
  const gridHost = viewEl.querySelector<HTMLElement>('[data-grid]')!;
  const actionsEl = viewEl.querySelector<HTMLElement>('[data-actions]')!;
  const panel = viewEl.querySelector<HTMLElement>('[data-sheet-panel]')!;
  const status = viewEl.querySelector<HTMLElement>('[data-status]')!;

  let grid: DataGridHandle | null = null;
  let baseName = 'sheet';
  let xlsxBytes: Uint8Array | null = null;
  let sheetNames: string[] = [];
  let formatCell: XlsxCellFormatter | undefined;
  let recalc: XlsxRecalculator | undefined;
  let calcEngine: CalcEngine | undefined;
  let activeSheet = 0;
  const sheets = new Map<number, WorkbookSheetState>();
  let generation = 0;
  let active = true;
  let busy = false;
  // Each edit takes a new number. A save records the number it copied, so an edit made
  // while the file was being written still counts as unsaved.
  let edits = 0;
  let savedEdits = 0;
  const unsaved = (): boolean => edits !== savedEdits;
  const markSaved = (upTo: number): void => {
    savedEdits = upTo;
    if (unsaved()) viewEl.dataset.dirty = 'true';
    else delete viewEl.dataset.dirty;
  };
  let clearRecovery: (() => void) | undefined;
  const onBeforeUnload = (e: BeforeUnloadEvent): void => {
    if (!unsaved()) return;
    e.preventDefault();
    e.returnValue = '';
  };
  window.addEventListener('beforeunload', onBeforeUnload);
  /** True when the edits are saved, or the person chose to give them up. */
  const mayDiscard = async (): Promise<boolean> => {
    if (!unsaved()) return true;
    return new Promise((resolve) => {
      showUnsavedDialog(
        hasUploadUserAsset(host.assets) ? async () => { resolve(await saveToLibrary() && !unsaved()); } : null,
        () => resolve(true), undefined, () => resolve(false),
      );
    });
  };
  const guarded = viewEl as HTMLElement & { _cleanup?: () => void; _beforeLeave?: () => Promise<boolean> };
  const address = location.href;
  let asking = false;
  guarded._beforeLeave = async () => {
    if (!unsaved()) return true;
    // The address has already moved on. Put this page's own back and stay, then ask: a
    // dialog open while the address changes is closed by the change (components/modal.ts),
    // and one press of Back reports two changes.
    const target = currentAddress();
    history.replaceState(history.state, '', address);
    if (asking) return false;
    asking = true;
    setTimeout(() => {
      void (active ? mayDiscard() : Promise.resolve(false)).then((leave) => {
        asking = false;
        if (!leave || !active) return;
        delete guarded._beforeLeave;
        navigateTo(target);
      });
    }, 60);
    return false;
  };
  guarded._cleanup = () => {
    active = false; generation++; markSaved(edits); delete guarded._beforeLeave;
    window.removeEventListener('beforeunload', onBeforeUnload);
    clearRecovery?.(); grid?.destroy(); grid = null;
    sheets.clear(); xlsxBytes = null; sheetNames = [];
  };

  async function ensureCalc(): Promise<CalcEngine | undefined> {
    if (calcEngine) return calcEngine;
    try {
      calcEngine = await (await import('../bridge/gridcraft-calc.ts')).loadCalcEngine();
      recalc ??= xlsxRecalculator(calcEngine);
    } catch {
      calcEngine = undefined;
    }
    return calcEngine;
  }

  function ensureSheet(index: number): WorkbookSheetState | undefined {
    const existing = sheets.get(index);
    if (existing) return existing;
    if (!xlsxBytes) return undefined;
    const loaded = readSheet(xlsxBytes, index, sheetNames[index] ?? `Sheet${index + 1}`);
    sheets.set(index, loaded);
    return loaded;
  }

  viewEl.querySelector('[data-pick]')?.addEventListener('click', () => fileInput.click());
  drop.addEventListener('click', (e) => { if (e.target === fileInput || (e.target as HTMLElement).closest('button')) return; fileInput.click(); });
  drop.addEventListener('keydown', (e) => {
    if (e.target === drop && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fileInput.click(); }
  });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault(); drop.classList.remove('is-over');
    const f = e.dataTransfer?.files?.[0]; if (f) void onFile(f);
  });
  fileInput.addEventListener('change', () => { const f = fileInput.files?.[0]; fileInput.value = ''; if (f) void onFile(f); });

  const LIMITS_HTML = escape(t(
    'Lolly shows your data, evaluates formulas live, and preserves every worksheet and formula when you download as Excel (.xlsx). Cell colours, merged cells and embedded charts are not kept.',
  ));

  function handleGridEdit(edited: TableValue, change?: { deletedRow: number }): void {
    edits++; markSaved(savedEdits);
    const needsLazyCalc = !calcEngine && edited.rows.some((r) => r.some((c) => isFormulaText(c)));
    const updated = applyWorkbookGridEdit(sheets, sheetNames, activeSheet, edited, change, calcEngine);
    if (updated) {
      const current = sheets.get(activeSheet);
      if (current) grid?.setValue(current.value);
      return;
    }
    if (needsLazyCalc) {
      const stamp = generation;
      void ensureCalc().then((engine) => {
        if (!active || stamp !== generation || !engine) return;
        if (recalculateWorkbook(sheets, sheetNames, engine)) {
          const current = sheets.get(activeSheet);
          if (current) grid?.setValue(current.value);
        }
      });
    }
  }

  function showGrid(value: TableValue, truncatedNote?: string): void {
    grid?.destroy();
    grid = mountDataGrid(gridHost, {
      value,
      editable: true,
      onChange: handleGridEdit,
      onCellSelect: (row, col) => {
        if (clearRecovery) return;
        const f = formulaAtCell(sheets.get(activeSheet), row, col);
        status.textContent = f ? `fx ${f}` : '';
      },
    });
    workspace.hidden = false;
    actionsEl.hidden = false;
    limitsEl.hidden = false;
    limitsEl.innerHTML = `${LIMITS_HTML}${truncatedNote ? ` <b>${escape(truncatedNote)}</b>` : ''}`;
  }

  function renderTabs(names: string[]): void {
    tabsEl.replaceChildren();
    tabsEl.hidden = names.length <= 1;
    panel.removeAttribute('role'); panel.removeAttribute('aria-labelledby');
    if (names.length <= 1) return;
    const strip = document.createElement('div');
    strip.className = 'data-tabs'; strip.setAttribute('role', 'tablist');
    strip.setAttribute('aria-label', t('Worksheets'));
    strip.innerHTML = names.map((n, i) =>
      `<button type="button" class="btn data-tab" id="data-sheet-${i}" role="tab" aria-controls="data-sheet-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-sheet="${i}">${escape(n)}</button>`).join('');
    tabsEl.append(strip);
    panel.setAttribute('role', 'tabpanel');
    const select = wireTabs(strip, { key: 'sheet', onSelect: (value) => {
      const sheet = Number(value);
      try {
        const saved = ensureSheet(sheet);
        if (!saved) return;
        activeSheet = sheet;
        panel.setAttribute('aria-labelledby', `data-sheet-${sheet}`);
        showGrid(saved.value, saved.note);
      } catch (e) {
        select(String(activeSheet));
        announceError((e as Error).message);
      }
    } });
    select('0');
  }

  function readSheet(bytes: Uint8Array, sheet: number, name: string): WorkbookSheetState {
    return readWorkbookSheetFromXlsx(bytes, sheet, name, {
      limit: VIEW_ROW_LIMIT,
      ...(formatCell ? { formatCell } : {}),
      ...(recalc ? { recalc } : {}),
      truncatedLabel: (n) => t('Showing the first {n} rows.').replace('{n}', String(n)),
    });
  }

  async function onFile(file: File): Promise<void> {
    if (!await mayDiscard() || !active) return;
    const current = ++generation;
    clearRecovery?.(); clearRecovery = undefined;
    status.textContent = t('Reading spreadsheet…');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!active || current !== generation) return;
      const isXlsx = /\.xlsx$/i.test(file.name);
      if (isXlsx) {
        formatCell = await (await import('../bridge/xlsx-numfmt.ts')).xlsxFormatter();
        await ensureCalc();
      }
      if (!active || current !== generation) return;
      const nextNames = isXlsx ? listXlsxSheets(bytes).map((s) => s.name) : [];
      const stem = file.name.replace(/\.[^.]+$/, '') || 'sheet';
      const kind = /\.tsv$/i.test(file.name) ? 'tsv' : /\.json$/i.test(file.name) ? 'json' : 'csv';
      if (!isXlsx) {
        const rawRows = sourceToGrid(kind, bytes);
        if (rawRows.some((r) => r.some((c) => isFormulaText(c)))) await ensureCalc();
        if (!active || current !== generation) return;
        const first = createSingleSheetState(stem, rawRows, calcEngine);
        baseName = stem;
        xlsxBytes = null;
        sheetNames = [stem];
        activeSheet = 0; sheets.clear(); sheets.set(0, first);
        markSaved(edits);
        status.textContent = `${first.value.rows.length.toLocaleString('en')} × ${first.value.columns.length}`;
        showGrid(first.value, first.note);
        renderTabs([]);
        return;
      }
      const first = readSheet(bytes, 0, nextNames[0] ?? 'Sheet1');
      baseName = stem;
      xlsxBytes = bytes;
      sheetNames = nextNames.length ? nextNames : ['Sheet1'];
      activeSheet = 0; sheets.clear(); sheets.set(0, first);
      markSaved(edits);
      status.textContent = `${first.value.rows.length.toLocaleString('en')} × ${first.value.columns.length}`;
      showGrid(first.value, first.note);
      renderTabs(nextNames);
    } catch (e) {
      if (active && current === generation) announceError((e as Error).message);
    }
  }

  function setBusy(next: boolean): void {
    busy = next;
    if (active) actionsEl.querySelectorAll<HTMLButtonElement>('button').forEach((b) => { b.disabled = next; });
  }

  actionsEl.querySelectorAll<HTMLButtonElement>('[data-dl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!grid || busy || !active) return;
      setBusy(true);
      const current = generation;
      clearRecovery?.(); clearRecovery = undefined;
      try {
        const target = DOWNLOAD_TARGETS.find((d) => d.id === btn.dataset.dl)!;
        // Only Excel holds every sheet, so another format saves a workbook of one.
        const whole = target.id === 'xlsx' || sheetNames.length <= 1;
        const copied = edits;
        const out = target.id === 'xlsx'
          ? buildWorkbookXlsxBytes(sheetNames, ensureSheet, baseName)
          : gridToTarget([grid.getValue().columns, ...grid.getValue().rows], target.id);
        const blob = new Blob([out as BlobPart], { type: target.mime });
        const name = `${baseName}.${target.ext}`;
        if (!active || current !== generation) return;
        clearRecovery = () => releaseDeliveryFor(status);
        const result = attachDeliveryResult(status, status, { blob, filename: name, label: name }, host, null, {
          ready: t('File ready.'),
          saved: t('File saved.'),
        });
        // A refused or cancelled download saves nothing. A later retry can still save.
        result.subscribe(({ state }) => {
          if (whole && active && current === generation && copied > savedEdits && (state === 'requested' || state === 'saved')) markSaved(copied);
        });
        await result.retry();
      } catch (e) {
        if (active && current === generation) announceError((e as Error).message);
      } finally {
        setBusy(false);
      }
    });
  });

  /** Save every sheet to the library. True when the file was stored. */
  async function saveToLibrary(): Promise<boolean> {
    if (!grid || busy || !active) return false;
    setBusy(true);
    const current = generation;
    const copied = edits;
    clearRecovery?.(); clearRecovery = undefined;
    try {
      const xlsxOut = buildWorkbookXlsxBytes(sheetNames, ensureSheet, baseName);
      const filename = `${baseName}.xlsx`;
      const file = new File([xlsxOut as BlobPart], filename, { type: XLSX_UPLOAD_MIME });
      if (hasUploadUserAsset(host.assets)) {
        const id = `user/upload/${Date.now()}-${filename.replace(/[^a-z0-9.-]/gi, '_')}`;
        await host.assets._uploadUserAsset({
          id,
          type: 'data',
          format: 'xlsx',
          blob: file,
          meta: { name: filename, format: 'xlsx', sourceHint: 'spreadsheet' },
        });
        if (active && current === generation) {
          markSaved(copied);
          status.textContent = t('Saved to your library.');
        }
        return true;
      } else {
        announceError(t('Library storage is unavailable in this shell.'));
      }
    } catch (e) {
      if (active && current === generation) announceError((e as Error).message);
    } finally {
      setBusy(false);
    }
    return false;
  }
  actionsEl.querySelector<HTMLButtonElement>('[data-save-library]')?.addEventListener('click', () => { void saveToLibrary(); });

  actionsEl.querySelector<HTMLButtonElement>('[data-open-tool]')?.addEventListener('click', async () => {
    if (!grid || busy || !active) return;
    const tools = availableTableTools(catalogHasTool);
    if (!tools.length) {
      announceError(t('No compatible table or chart tool is available.'));
      return;
    }
    const currentSheet = sheets.get(activeSheet);
    const value = currentSheet?.value ?? grid.getValue();
    const picked = await choiceDialog({
      title: t('Open in tool'),
      message: tRaw('Choose a tool to open “{name}” in.', { name: currentSheet?.name || baseName }),
      choices: tools.map((dest, idx) => ({ id: dest.id, label: dest.label, primary: idx === 0 })),
    });
    if (!picked || !active) return;
    const seed = seedForTableTool(picked, { columns: value.columns, rows: value.rows });
    if (!seed || !await mayDiscard() || !active) return;
    delete guarded._beforeLeave; // answered already
    openToolWithSeed(picked, seed);
  });

  function announceError(msg: string): void {
    workspace.hidden = false;
    status.textContent = msg || t('That file could not be read.');
  }

  const { takePendingSpreadsheetFile } = await import('../lib/drop-router.ts');
  const pending = takePendingSpreadsheetFile();
  if (active && pending) await onFile(pending);
}
