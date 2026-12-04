// SPDX-License-Identifier: MPL-2.0
/**
 * Page-range selection for Unpack (plan 380 M3).
 *
 * Initial open reads pages 1..min(total, 40) so large standards manuals open
 * quickly, while letting the person choose any page window (such as 41..80 of
 * a 120-page manual) without leaving Unpack.
 */
import { escapeHtml } from '../lib/util/escape.ts';
import { t } from '../i18n.ts';

/** Default upper bound on initial open so large manuals stay fast. */
export const DEFAULT_UNPACK_WINDOW = 40;
/** Maximum pages read in a single window so page-by-page extraction stays interactive. */
export const MAX_UNPACK_SPAN = 400;

/** Inclusive 1-based page range. */
export interface PageRange {
  from: number;
  to: number;
}

/** The default range when a document first opens: 1..min(total, 40). */
export function defaultPageRange(totalPages: number, windowSize = DEFAULT_UNPACK_WINDOW): PageRange {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  return { from: 1, to: Math.min(safeTotal, Math.max(1, windowSize)) };
}

/**
 * Clamp and normalize a user-entered 1-based page range against the document's
 * page count and single-pass span cap. Reversed inputs (`from > to`) swap cleanly.
 */
export function normalizePageRange(
  fromInput: unknown,
  toInput: unknown,
  totalPages: number,
  maxSpan = MAX_UNPACK_SPAN,
): PageRange {
  const total = Math.max(1, Math.floor(totalPages));
  const parse = (value: unknown, fallback: number): number => {
    const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? '').trim(), 10);
    return Number.isFinite(n) ? Math.floor(n) : fallback;
  };
  let from = Math.min(total, Math.max(1, parse(fromInput, 1)));
  let to = Math.min(total, Math.max(1, parse(toInput, Math.min(total, DEFAULT_UNPACK_WINDOW))));
  if (from > to) [from, to] = [to, from];
  const spanCap = Math.max(1, Math.floor(maxSpan));
  if (to - from + 1 > spanCap) to = Math.min(total, from + spanCap - 1);
  return { from, to };
}

/** Zero-based page indices for a 1-based inclusive range. */
export function pageIndicesForRange(range: PageRange): number[] {
  const out: number[] = [];
  for (let p = range.from; p <= range.to; p++) out.push(p - 1);
  return out;
}

/** Accessible page-range form rendered in the Unpack bar for multi-page documents. */
export function pageRangeMarkup(range: PageRange, totalPages: number): string {
  if (totalPages <= 1) return '';
  return `
    <form class="pdfx-range" data-page-range aria-label="${escapeHtml(t('Page range'))}">
      <span class="pdfx-range-label">${t('Pages')}</span>
      <label class="pdfx-range-field">
        <span class="visually-hidden">${t('From page')}</span>
        <input type="number" name="from" min="1" max="${totalPages}" value="${range.from}" inputmode="numeric">
      </label>
      <span class="pdfx-range-sep" aria-hidden="true">${t('to')}</span>
      <label class="pdfx-range-field">
        <span class="visually-hidden">${t('To page')}</span>
        <input type="number" name="to" min="1" max="${totalPages}" value="${range.to}" inputmode="numeric">
      </label>
      <span class="pdfx-range-of">${escapeHtml(t('of {total}', { total: totalPages }))}</span>
      <button type="submit" class="btn btn--ghost" data-act="apply-range">${t('Read pages')}</button>
    </form>`;
}
