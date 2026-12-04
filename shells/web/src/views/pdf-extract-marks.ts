// SPDX-License-Identifier: MPL-2.0
/**
 * Unpack's Logos and Drawings panels (views/pdf-extract.ts), with the pages the
 * mark listing read and the More marks continuation (plan 380).
 *
 * A PDF's handle lists its marks over a window of pages and stops at a cap. The
 * panels say which pages were read when that is not every page, and when the
 * listing stopped early a More marks button after the last tile reads the next
 * marks of the same window and appends them. Moved out of the view so the view
 * does not grow.
 */
import { escapeHtml } from '../lib/util/escape.ts';
import { t, tRaw } from '../i18n.ts';
import type { ExtractedVector, PdfMarkCursor, PdfMarkListing } from './pdf-import.ts';
import type { UnpackHandle } from './unpack-open.ts';

type VectorKind = 'mark' | 'drawing';

/** The page window a PDF's mark listing read, and where it stopped. */
export interface MarksWindow {
  /** One-based first and last page read, and the document's page count. */
  first: number;
  last: number;
  total: number;
  /** Pages handed to every listing of this report, so a continued one reads the same pages. */
  window: number;
  /** Explicit zero-based page list when a page range was chosen (plan 380 M3). */
  pages?: readonly number[];
  /** Where the listing stopped, or null when it is complete. */
  more: PdfMarkCursor | null;
}

/**
 * What one extracted vector is (plan 275 decision 32). A deck lists its charts and
 * illustrations as `drawing`s beside the template's own `mark`s. A PDF's artwork
 * finder gives each cluster a `markKind` (plan 380) and only a `logo` is a mark; a
 * vector from a reader that judges nothing stays a mark, as before. Only a mark is
 * offered to the Logos room: a chart sent there would be classified as a logo.
 */
export function vectorKind(v: ExtractedVector): VectorKind {
  return ('kind' in v ? v.kind === 'drawing' : !!v.markKind && v.markKind !== 'logo') ? 'drawing' : 'mark';
}

/** The drawing's own name for itself, when its SVG states a title. */
function vectorTitle(v: ExtractedVector): string | undefined {
  return 'title' in v && typeof v.title === 'string' && v.title.trim() ? v.title.trim() : undefined;
}

/**
 * A download name for one extracted vector: the drawing's own title when it states one
 * ("bar horizontal chart"), else "vector", with its place in the list so two charts of
 * one title never share a file name. One helper for every place a vector leaves as a file.
 */
export function vectorFileName(v: ExtractedVector, base: string, index: number): string {
  const title = (vectorTitle(v) ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return `${base}-${title || 'vector'}-${index + 1}.svg`;
}

const panelId = (kind: VectorKind): string => (kind === 'mark' ? 'vectors' : 'drawings');

function printSourceLabel(src: NonNullable<ExtractedVector['fillSources']>[number]): string {
  if (!src) return '';
  if (src.spot) return src.spot;
  if (src.values.length === 4) {
    const [c, m, y, k] = src.values.map((v) => Math.round(v * 100));
    return `C ${c} M ${m} Y ${y} K ${k}`;
  }
  return src.space;
}

/** One tile. `i` is the vector's place in the whole list, which every action finds it by;
 *  `keep` takes the preview's object URL so the view can revoke it with the report. */
function vectorTile(
  v: ExtractedVector,
  i: number,
  kind: VectorKind,
  keep: (url: string) => void,
  opts: { canEditSystem?: boolean; pickedMarks?: ReadonlySet<number> } = {},
): string {
  const url = URL.createObjectURL(new Blob([v.svg], { type: 'image/svg+xml' }));
  keep(url);
  const swatches = v.fills.slice(0, 6).map((f, k) => {
    const src = v.fillSources?.[k] ?? null;
    const srcLabel = printSourceLabel(src);
    const tip = srcLabel ? `${srcLabel} (${f} converted)` : f;
    return `<span class="pdfx-swatch" style="background:${escapeHtml(f)}" title="${escapeHtml(tip)}"></span>`;
  }).join('');
  // A deck states its drawings in px, a PDF its marks in points.
  const size = 'kind' in v ? `${v.width}×${v.height} px` : `${v.width}×${v.height} pt`;
  const title = vectorTitle(v);
  const canEdit = opts.canEditSystem !== false;
  const picked = kind === 'mark' && Boolean(opts.pickedMarks?.has(i));
  const pickBtn = kind === 'mark' && canEdit && opts.pickedMarks
    ? `<button type="button" class="btn btn--ghost pdfx-pick${picked ? ' is-picked' : ''}" data-pick-mark="${i}" aria-pressed="${picked}" aria-label="${escapeHtml(tRaw('Include mark {n}', { n: i + 1 }))}">${picked ? '✓' : ''}</button>`
    : '';
  const notesHtml = v.notes?.length
    ? v.notes.map((n) => `<span class="pdfx-asset-why">${escapeHtml(n)}</span>`).join('')
    : '';
  return `
      <figure class="pdfx-asset${picked ? ' is-picked' : ''}" data-vector="${i}">
        ${pickBtn}
        <div class="pdfx-asset-art"><img src="${escapeHtml(url)}" alt="${escapeHtml(title ?? '')}" loading="lazy" decoding="async"></div>
        <figcaption class="pdfx-asset-meta">
          <span class="pdfx-asset-name">${escapeHtml(title ?? size)}</span>
          <span class="pdfx-asset-sub">${escapeHtml(v.shapes === 1 ? t('1 shape · page {p}', { p: v.page + 1 }) : t('{n} shapes · page {p}', { n: v.shapes, p: v.page + 1 }))}</span>
          <span class="pdfx-swatches">${swatches}</span>
          <span class="pdfx-asset-why">${escapeHtml(tRaw('Detected by {reason}', { reason: v.reason }))}</span>
          ${notesHtml}
        </figcaption>
        <div class="pdfx-asset-actions">
          <button type="button" class="btn btn--ghost" data-save-vector="${i}">${t('Download SVG')}</button>
          <button type="button" class="btn btn--ghost" data-catalog-vector="${i}">${t('Add to Assets')}</button>
          ${kind === 'mark' && canEdit ? `<button type="button" class="btn btn--ghost" data-logos-vector="${i}">${t('Send to Logos')}</button>` : ''}
        </div>
      </figure>`;
}

/** "Pages 1 to 40 of 80." under the tab, unless every page was read. */
function pagesLine(marks: MarksWindow | null | undefined): string {
  if (!marks || marks.last - marks.first + 1 >= marks.total) return '';
  return `<p class="pdfx-sum">${escapeHtml(t('Pages {first} to {last} of {total}.', { first: marks.first, last: marks.last, total: marks.total }))}</p>`;
}

const moreButton = (): string => `<button type="button" class="btn" data-more-marks>${t('More marks')}</button>`;

/**
 * The Vectors panels - the logos, and the drawings beside them.
 *
 * `kind` picks the panel: `mark` is the Logos panel, `drawing` the Drawings panel a
 * deck's charts and illustrations list in (plan 275 decision 32) and a PDF's
 * tables, outlined text, panels and other drawings (plan 380), whose tiles offer
 * no Logos hand-off.
 *
 * Most logos in a PDF are vector, so this is usually the most valuable tab:
 * what comes out stays sharp at any size, unlike the raster in the Images tab.
 * Each mark previews as the actual SVG (inline, so it scales in the tile) and
 * carries the reason it was believed to be artwork rather than page furniture -
 * the judgement is a heuristic and the user should be able to see it was made.
 *
 * "Send to Logos" hands one mark to the Logos room, where it is classified and
 * confirmed exactly like a mark dropped by hand. It deliberately does NOT place
 * the mark in a slot: the heuristic above says this was probably artwork, not
 * which artwork it is, and a silent placement would spend that guess twice.
 */
export function vectorsMarkup(
  vectors: readonly ExtractedVector[],
  kind: VectorKind,
  keep: (url: string) => void,
  marks?: MarksWindow | null,
  opts: { canEditSystem?: boolean; pickedMarks?: ReadonlySet<number> } = {},
): string {
  const shown = vectors.map((v, i) => ({ v, i })).filter(({ v }) => vectorKind(v) === kind);
  if (!shown.length) return '';
  const tiles = shown.map(({ v, i }) => vectorTile(v, i, kind, keep, opts)).join('');
  return `<div class="pdfx-panel" data-panel="${panelId(kind)}" hidden>${pagesLine(marks)}<div class="pdfx-assets">${tiles}${marks?.more ? moreButton() : ''}</div></div>`;
}

/** A PDF's first listing of marks over a page window or explicit 0-based page list,
 *  with what the panels say about the window; null from a reader with no mark listing
 *  (a deck, an SVG), which lists vectors only. */
export async function firstMarks(
  handle: UnpackHandle,
  windowOrPages: number | readonly number[],
): Promise<{ vectors: ExtractedVector[]; marks: MarksWindow } | null> {
  if (!handle.listMarks) return null;
  const pages = Array.isArray(windowOrPages) ? windowOrPages : undefined;
  const window = pages ? pages.length : (windowOrPages as number);
  const listing = await handle.listMarks(pages ? { pages } : { maxPages: window });
  return { vectors: listing.vectors, marks: windowOf(listing, handle.pageCount, window, pages) };
}

function windowOf(listing: PdfMarkListing, total: number, window: number, pages?: readonly number[]): MarksWindow {
  const source = listing.pages.length ? listing.pages : (pages ?? []);
  const first = (source[0] ?? 0) + 1;
  const last = (source[source.length - 1] ?? 0) + 1;
  return { first, last, total, window, ...(pages ? { pages } : {}), more: listing.more };
}

export interface MoreMarks {
  handle: UnpackHandle;
  /** The report's list; the new marks are appended to it in place. */
  vectors: ExtractedVector[];
  marks: MarksWindow;
  out: HTMLElement;
  btn: HTMLButtonElement;
  keep: (url: string) => void;
  /** The view's own busy pattern for a button that is answering. */
  busy: (btn: HTMLElement) => boolean;
  setBusy: (btn: HTMLElement, on: boolean) => void;
  /** The report was replaced while the marks were read. */
  stale: () => boolean;
  /** Draw the whole report again on the open tab: a new kind needs its own tab. */
  repaint: () => void;
  log: (msg: string, ctx: object) => void;
}

/**
 * More marks: read the next marks of the same window after `marks.more` and add
 * their tiles after the last tile of each panel, with the tab counts. The button
 * reads `Reading…` while it waits, in the view's busy pattern, and goes when the
 * listing is complete. A failed read puts the button back as it was.
 */
export async function readMoreMarks(m: MoreMarks): Promise<void> {
  const { handle, marks, out, btn } = m;
  if (m.busy(btn) || !marks.more || !handle.listMarks) return;
  const buttons = [...out.querySelectorAll<HTMLButtonElement>('[data-more-marks]')];
  const was = btn.textContent;
  const home = btn.closest<HTMLElement>('.pdfx-panel');
  const hadFocus = btn === btn.ownerDocument.activeElement;
  for (const b of buttons) { m.setBusy(b, true); b.textContent = t('Reading…'); }
  const restore = (): void => { for (const b of buttons) { b.textContent = was; m.setBusy(b, false); } };
  let listing: PdfMarkListing;
  try {
    listing = await handle.listMarks({
      ...(marks.pages ? { pages: marks.pages } : { maxPages: marks.window }),
      after: marks.more,
    });
  } catch (err) {
    m.log('pdf-extract: more marks failed', { error: (err as Error)?.message });
    restore();
    return;
  }
  if (m.stale()) return;
  const start = m.vectors.length;
  m.vectors.push(...listing.vectors);
  marks.more = listing.more;
  const added = listing.vectors.map((v, k) => ({ v, i: start + k, kind: vectorKind(v) }));
  const grid = (kind: VectorKind): HTMLElement | null => out.querySelector<HTMLElement>(`[data-panel="${panelId(kind)}"] .pdfx-assets`);
  if (added.some(({ kind }) => !grid(kind))) { m.repaint(); return; }
  for (const kind of ['mark', 'drawing'] as const) {
    const g = grid(kind);
    const tiles = added.filter((a) => a.kind === kind).map(({ v, i }) => vectorTile(v, i, kind, m.keep)).join('');
    if (!g || !tiles) continue;
    const button = g.querySelector('[data-more-marks]');
    (button ?? g).insertAdjacentHTML(button ? 'beforebegin' : 'beforeend', tiles);
    const n = out.querySelector(`[data-tab="${panelId(kind)}"] .pdfx-tab-n`);
    if (n) n.textContent = String(m.vectors.filter((v) => vectorKind(v) === kind).length);
  }
  if (marks.more) { restore(); return; }
  for (const b of buttons) b.remove();
  // The button a keyboard user pressed is gone; the first new tile in its panel takes the focus.
  const first = added.find(({ i }) => home?.querySelector(`[data-vector="${i}"]`));
  if (hadFocus && first) home?.querySelector<HTMLElement>(`[data-vector="${first.i}"] button`)?.focus();
}
