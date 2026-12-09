// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - drag-resize for rows and columns.
 *
 * No per-cell handle elements: a single pointer listener on the grid detects a
 * grab near an edge by geometry - 
 *   • the bottom edge of any body row  → resize that row's height (drag anywhere
 *     along the horizontal grid line);
 *   • the right edge of a header cell  → widen/narrow that column.
 * The matching ::after zones in pro.css supply the resize cursor.
 *
 * During a drag we mutate the live element (tr.style.height / th.style.width)
 * for smoothness and commit the final value to state on release; the renderer
 * re-applies persisted sizes, so nothing is lost on re-render.
 */
interface ResizeOptions {
  setRowHeight: (uid: string, height: number) => void;
  setColWidth: (key: string, width: number) => void;
  MIN_ROW?: number;
  MIN_COL?: number;
  edge?: number;
}

interface ResizeDrag {
  key?: string;   // column key (col mode)
  uid?: string;   // row uid (row mode)
  el: HTMLElement;
  start: number;
  base: number;
}

const AUTOFIT_MIN_PX = 80;
const AUTOFIT_MAX_PX = 420;

function measureAutoFitWidth(container: HTMLElement, th: HTMLElement, colKey: string): number {
  const labelText = th.querySelector('.pro-col-label')?.textContent?.trim() ?? th.textContent?.trim() ?? colKey;
  let longestChars = labelText.length + 4;
  const escapedKey = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(colKey) : colKey.replace(/["\\]/g, '\\$&');
  const cells = container.querySelectorAll<HTMLElement>(`tbody td[data-col="${escapedKey}"]`);
  for (const td of cells) {
    const field = td.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select');
    const sample = field
      ? (field instanceof HTMLSelectElement ? (field.selectedOptions[0]?.textContent ?? field.value) : (field.value || field.placeholder))
      : (td.textContent ?? '');
    const firstLine = sample.split(/\r?\n/).reduce((best, line) => (line.length > best.length ? line : best), '');
    if (firstLine.length > longestChars) longestChars = firstLine.length;
  }
  const approxPx = Math.round(longestChars * 8.2 + 34);
  return Math.max(AUTOFIT_MIN_PX, Math.min(AUTOFIT_MAX_PX, approxPx));
}

export function attachResize(container: HTMLElement, {
  setRowHeight, setColWidth, MIN_ROW = 34, MIN_COL = 28, edge = 6,
}: ResizeOptions): () => void {
  let mode: 'row' | 'col' | null = null;     // 'row' | 'col'
  let d: ResizeDrag | null = null;        // drag bookkeeping

  function onDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    // The colour popover is fixed-positioned but a DOM child of its row, so it
    // lands below the row's bottom edge - ignore it, or we'd hijack clicks meant
    // for the popover (e.g. focusing the hex input) as a row resize.
    if ((e.target as Element).closest?.('.color-popover')) return;
    // The actions cell holds the drag-reorder grip + remove button; a grab there
    // is a reorder/remove, never a row-resize (reorder.js owns those pointers).
    if ((e.target as Element).closest?.('.pro-cell-actions')) return;

    // Column: explicit .pro-col-resizer handle or near the right edge of a header cell.
    const resizer = (e.target as Element).closest?.('.pro-col-resizer') as HTMLElement | null;
    const th = (resizer?.closest('thead th[data-col]') ?? (e.target as Element).closest('thead th[data-col]')) as HTMLElement | null;
    if (th) {
      const r = th.getBoundingClientRect();
      if (resizer || e.clientX >= r.right - edge) {
        mode = 'col';
        d = { key: th.dataset.col, el: th, start: e.clientX, base: th.offsetWidth };
        begin(e);
        return;
      }
    }

    // Row: near the bottom edge of a body row.
    const tr = (e.target as Element).closest('tbody tr[data-row]') as HTMLElement | null;
    if (tr) {
      const r = tr.getBoundingClientRect();
      if (e.clientY >= r.bottom - edge) {
        mode = 'row';
        d = { uid: tr.dataset.row, el: tr, start: e.clientY, base: tr.offsetHeight };
        begin(e);
      }
    }
  }

  function begin(e: PointerEvent): void {
    container.setPointerCapture?.(e.pointerId);
    document.body.classList.add(mode === 'col' ? 'pro-col-resizing' : 'pro-row-resizing');
    e.preventDefault();
  }

  function onMove(e: PointerEvent): void {
    if (!mode) return;
    if (mode === 'col') {
      d!.el.style.width = Math.max(MIN_COL, d!.base + (e.clientX - d!.start)) + 'px';
    } else {
      d!.el.style.height = Math.max(MIN_ROW, d!.base + (e.clientY - d!.start)) + 'px';
    }
    e.preventDefault();
  }

  function onUp(e: PointerEvent): void {
    if (!mode) return;
    if (mode === 'col') setColWidth(d!.key!, parseInt(d!.el.style.width, 10) || d!.el.offsetWidth);
    else setRowHeight(d!.uid!, parseInt(d!.el.style.height, 10) || d!.el.offsetHeight);
    container.releasePointerCapture?.(e.pointerId);
    document.body.classList.remove('pro-col-resizing', 'pro-row-resizing');
    mode = null; d = null;
  }

  function onDblClick(e: MouseEvent): void {
    const resizer = (e.target as Element).closest?.('.pro-col-resizer') as HTMLElement | null;
    const th = (resizer?.closest('thead th[data-col]') ?? (e.target as Element).closest?.('thead th[data-col]')) as HTMLElement | null;
    if (!th?.dataset.col) return;
    const r = th.getBoundingClientRect();
    if (!resizer && e.clientX < r.right - edge) return;
    e.preventDefault();
    e.stopPropagation();
    const fit = measureAutoFitWidth(container, th, th.dataset.col);
    th.style.width = `${fit}px`;
    setColWidth(th.dataset.col, fit);
  }

  container.addEventListener('pointerdown', onDown);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerup', onUp);
  container.addEventListener('pointercancel', onUp);
  container.addEventListener('dblclick', onDblClick);

  return () => {
    container.removeEventListener('pointerdown', onDown);
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerup', onUp);
    container.removeEventListener('pointercancel', onUp);
    container.removeEventListener('dblclick', onDblClick);
  };
}

/** Is the pointer over a resize edge? Used to gate click-to-edit on cell edges. */
export function isOnResizeEdge(e: MouseEvent, edge = 6): boolean {
  const tr = (e.target as Element).closest?.('tbody tr[data-row]');
  if (tr && e.clientY >= tr.getBoundingClientRect().bottom - edge) return true;
  const th = (e.target as Element).closest?.('thead th[data-col]');
  if (th && e.clientX >= th.getBoundingClientRect().right - edge) return true;
  return false;
}
