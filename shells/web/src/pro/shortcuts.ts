// SPDX-License-Identifier: MPL-2.0
/**
 * Spreadsheet keyboard shortcuts, UI zoom HUD, two-step row remove confirm,
 * and unsaved-batch leave guard extracted from pro/index.ts.
 */
import type { CellRectangle } from './cell-range.ts';
import {
  clearCellsInRange,
  fillDownCells,
  type BatchHistory,
  type HistoryRowShape,
  type HistoryTargetState,
} from './history.ts';
import type { TableFilterBarController } from './table-filter.ts';
import { mountZoomHud } from '../components/zoom-hud.ts';
import { mountModal } from '../components/modal.ts';
import { t, tRaw } from '../i18n.ts';

const ZOOM_STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const ZOOM_KEY = 'ct-ui-zoom';

export function mountBatchZoomController(zoomHost: HTMLElement): { destroy(): void } {
  const previousZoom = document.documentElement.style.zoom;
  const readZoom = (): number => {
    const z = parseFloat(localStorage.getItem(ZOOM_KEY) ?? '');
    return Number.isFinite(z) && z > 0 ? z : 1;
  };
  const zoomHud = mountZoomHud(zoomHost, {
    ariaLabel: t('Zoom interface'),
    classes: { btn: 'pro-zoom-btn', pct: 'pro-zoom-pct' },
    onZoom: (dir) => stepZoom(dir),
    onFit: () => applyZoom(1),
    outAriaLabel: t('Zoom out'),
    inAriaLabel: t('Zoom in'),
    pctAriaLabel: t('Reset zoom to 100%'),
    outTitle: t('Zoom out - shrink the whole interface'),
    inTitle: t('Zoom in - enlarge the whole interface'),
    pctTitle: t('Reset zoom to 100%'),
    min: ZOOM_STEPS[0],
    max: ZOOM_STEPS[ZOOM_STEPS.length - 1],
    initialReadout: `${Math.round(readZoom() * 100)}%`,
  });
  function applyZoom(z: number): void {
    document.documentElement.style.zoom = z === 1 ? '' : String(z);
    try {
      localStorage.setItem(ZOOM_KEY, String(z));
    } catch {
      // storage may be blocked
    }
    zoomHud.setReadout(`${Math.round(z * 100)}%`);
    zoomHud.setValue(z);
  }
  function stepZoom(dir: number): void {
    const cur = readZoom();
    const i = ZOOM_STEPS.reduce(
      (best, s, idx) => (Math.abs(s - cur) < Math.abs(ZOOM_STEPS[best]! - cur) ? idx : best),
      0,
    );
    applyZoom(ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, i + dir))]!);
  }
  applyZoom(readZoom());
  return {
    destroy() {
      zoomHud.destroy();
      document.documentElement.style.zoom = previousZoom;
    },
  };
}

export function createTwoStepRemoveArm(): {
  isArmed(btn: HTMLElement): boolean;
  hasArmed(): boolean;
  arm(btn: HTMLElement): void;
  clear(): void;
} {
  let armedBtn: HTMLElement | null = null;
  let armTimer: ReturnType<typeof setTimeout> | 0 = 0;

  function clear(): void {
    if (armTimer) {
      clearTimeout(armTimer);
      armTimer = 0;
    }
    if (armedBtn) {
      armedBtn.classList.remove('is-armed');
      armedBtn.textContent = '✕';
      armedBtn.title = 'Remove row';
      armedBtn.setAttribute('aria-label', 'Remove row');
      armedBtn = null;
    }
  }

  function arm(btn: HTMLElement): void {
    clear();
    armedBtn = btn;
    btn.classList.add('is-armed');
    btn.textContent = 'Remove?';
    btn.title = 'Click again to remove this row';
    btn.setAttribute('aria-label', 'Confirm remove row');
    armTimer = setTimeout(clear, 3000);
  }

  return {
    isArmed: (btn) => armedBtn === btn,
    hasArmed: () => armedBtn !== null,
    arm,
    clear,
  };
}

export function formatRelativeTime(iso: string | undefined): string {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function shellCanRunTool(
  tool: { capabilities?: readonly string[] },
  host: { capabilities?: readonly string[] },
): boolean {
  const need = tool.capabilities ?? [];
  if (need.length === 0) return true;
  const have = host.capabilities;
  if (!Array.isArray(have)) return true;
  return need.every((c) => have.includes(c));
}

export function createSrAnnouncer(viewEl: HTMLElement): (msg: string) => void {
  let srEl: HTMLDivElement | null = null;
  return (msg: string): void => {
    if (!srEl) {
      srEl = document.createElement('div');
      srEl.className = 'visually-hidden';
      srEl.setAttribute('aria-live', 'polite');
      srEl.setAttribute('aria-atomic', 'true');
      viewEl.appendChild(srEl);
    }
    srEl.textContent = '';
    requestAnimationFrame(() => {
      if (srEl) srEl.textContent = msg;
    });
  };
}

export function wireHamburgerToolbar(viewEl: HTMLElement): () => void {
  const toolbarEl = viewEl.querySelector<HTMLElement>('.pro-toolbar')!;
  const menuBtn = viewEl.querySelector<HTMLElement>('#pro-menu')!;
  const closeMenu = (): void => {
    toolbarEl.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
  };
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menuBtn.setAttribute('aria-expanded', toolbarEl.classList.toggle('is-open') ? 'true' : 'false');
  });
  const onDocPointer = (e: PointerEvent): void => {
    if (toolbarEl.classList.contains('is-open') && !toolbarEl.contains(e.target as Node)) closeMenu();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !toolbarEl.classList.contains('is-open') || toolbarEl.querySelector('[data-fmt-panel]')) return;
    event.preventDefault();
    closeMenu();
    menuBtn.focus();
  };
  document.addEventListener('pointerdown', onDocPointer);
  toolbarEl.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('pointerdown', onDocPointer);
    toolbarEl.removeEventListener('keydown', onKey);
  };
}

export function showSaveSessionDialog(callbacks: { onSave: () => void; onLeave: () => void }): void {
  const content = `
    <div class="unsaved-dialog-body">
      <h2>Unsaved batch</h2>
      <p>You've made changes to this batch.<br>Save it as a session before leaving?</p>
      <div class="unsaved-dialog-actions">
        <button type="button" class="unsaved-save" data-act="save">Save &amp; leave…</button>
        <button type="button" class="unsaved-leave" data-act="leave">Leave without saving</button>
        <button type="button" class="unsaved-cancel" data-act="cancel">Cancel</button>
      </div>
    </div>
  `;
  const modal = mountModal<'save' | 'leave' | undefined>(content, {
    className: 'unsaved-dialog',
    onClose: (result) => {
      if (result === 'save') callbacks.onSave();
      else if (result === 'leave') callbacks.onLeave();
    },
  });
  modal.el.addEventListener('click', (e) => {
    const act = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]')?.dataset.act : undefined;
    if (act === 'save') modal.close('save');
    else if (act === 'leave') modal.close('leave');
    else if (act === 'cancel') modal.close(undefined);
  });
}

export function mountBatchKeyboardShortcuts<R extends HistoryRowShape>(deps: {
  viewEl: HTMLElement;
  gridHost: HTMLElement;
  state: HistoryTargetState<R> & { running: boolean; unit: string; dpi: number };
  history: BatchHistory<R>;
  filterBar: TableFilterBarController;
  selectedRowIds: Set<string>;
  getCellRectangle(): CellRectangle | null;
  getActiveCell(): { rowUid: string | null | undefined; colKey: string | null | undefined };
  getOrderedVisibleUids(): string[];
  makeRow(): R;
  revealRow(uid: string): void;
  addRowAndPick(): void;
  onChanged(): void;
  srAnnounce(msg: string): void;
}): () => void {
  const {
    viewEl,
    gridHost,
    state,
    history,
    filterBar,
    selectedRowIds,
    getCellRectangle,
    getActiveCell,
    getOrderedVisibleUids,
    makeRow,
    revealRow,
    addRowAndPick,
    onChanged,
    srAnnounce,
  } = deps;

  function duplicateActiveOrSelectedRows(): void {
    if (state.running || state.kit) return;
    const activeUid = getActiveCell().rowUid;
    const ids = selectedRowIds.size
      ? new Set(selectedRowIds)
      : (activeUid ? new Set([activeUid]) : new Set<string>());
    if (!ids.size) return;
    history.record(state);
    const copies: R[] = [];
    state.rows = state.rows.flatMap((row) => {
      if (!ids.has(row.uid)) return [row];
      const copy: R = { ...row, uid: makeRow().uid, values: structuredClone(row.values) };
      delete copy.kitOutputId;
      copies.push(copy);
      return [row, copy];
    });
    if (selectedRowIds.size) {
      selectedRowIds.clear();
      for (const c of copies) selectedRowIds.add(c.uid);
    }
    if (copies[0]) revealRow(copies[0].uid);
    onChanged();
    if (copies[0]) {
      const col = getActiveCell().colKey ?? '__template';
      gridHost.querySelector<HTMLElement>(`td[data-row="${CSS.escape(copies[0].uid)}"][data-col="${CSS.escape(col)}"]`)?.focus();
    }
    srAnnounce(tRaw('Duplicated {n} rows', { n: copies.length }));
  }

  function handleFillDownShortcut(): void {
    if (state.running || state.kit) return;
    const rect = getCellRectangle();
    const multiRect = rect && (rect.rows.length > 1 || rect.cols.length > 1) ? rect : null;
    const activeCell = getActiveCell();
    const rowUids = multiRect ? multiRect.rows : (activeCell.rowUid ? [activeCell.rowUid] : []);
    const colKeys = multiRect ? multiRect.cols : (activeCell.colKey ? [activeCell.colKey] : []);
    if (!rowUids.length || !colKeys.length) return;
    history.record(state);
    const updated = fillDownCells(state.rows, rowUids, colKeys, getOrderedVisibleUids(), {
      unit: state.unit,
      dpi: state.dpi,
    });
    if (updated > 0) {
      onChanged();
      srAnnounce(tRaw('Filled {n} cells down', { n: updated }));
    }
  }

  const onGridKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement;
    if (target.tagName !== 'TD') return;
    if (e.key === '=') {
      e.preventDefault();
      e.stopPropagation();
      addRowAndPick();
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const rect = getCellRectangle();
      const multiRect = rect && (rect.rows.length > 1 || rect.cols.length > 1) ? rect : null;
      const targetRows = multiRect ? multiRect.rows : (target.dataset.row ? [target.dataset.row] : []);
      const targetCols = multiRect ? multiRect.cols : (target.dataset.col ? [target.dataset.col] : []);
      if (!targetRows.length || !targetCols.length) return;
      e.preventDefault();
      e.stopPropagation();
      history.record(state);
      const count = clearCellsInRange(state.rows, targetRows, targetCols);
      if (count > 0) {
        onChanged();
        srAnnounce(tRaw('Cleared {n} cells', { n: count }));
      }
      return;
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const hasTextInput = Boolean(target.querySelector('input[type="text"], input[type="url"], textarea'));
      if (!hasTextInput && !filterBar.el.hidden) {
        e.preventDefault();
        e.stopPropagation();
        filterBar.focusSearch();
      }
    }
  };

  const onDocKeyDown = (e: KeyboardEvent): void => {
    const mod = e.metaKey || e.ctrlKey;
    if (!mod || (e.target instanceof HTMLElement && e.target.closest('dialog[open]'))) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      addRowAndPick();
      return;
    }
    const target = e.target instanceof HTMLElement ? e.target : null;
    const inEditableField = Boolean(
      target && (target.matches('input, textarea, select, [contenteditable="true"]') || target.closest('.pro-popover, dialog')),
    );
    const keyLower = e.key.toLowerCase();
    if (keyLower === 'f' && !e.shiftKey && !e.altKey && !filterBar.el.hidden && viewEl.contains(target)) {
      e.preventDefault();
      e.stopPropagation();
      filterBar.focusSearch();
      return;
    }
    if (inEditableField) return;
    if (keyLower === 'z' && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      const changed = e.shiftKey ? history.redo(state) : history.undo(state);
      if (changed) {
        onChanged();
        srAnnounce(e.shiftKey ? t('Redid change') : t('Undid change'));
      }
      return;
    }
    if (keyLower === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      if (history.redo(state)) {
        onChanged();
        srAnnounce(t('Redid change'));
      }
      return;
    }
    if (keyLower === 'd' && !e.altKey && gridHost.contains(target)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) duplicateActiveOrSelectedRows();
      else handleFillDownShortcut();
    }
  };

  gridHost.addEventListener('keydown', onGridKeyDown, true);
  document.addEventListener('keydown', onDocKeyDown, true);

  return () => {
    gridHost.removeEventListener('keydown', onGridKeyDown, true);
    document.removeEventListener('keydown', onDocKeyDown, true);
  };
}
