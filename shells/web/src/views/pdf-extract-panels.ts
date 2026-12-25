// SPDX-License-Identifier: MPL-2.0
/**
 * Feature panels for Unpack (views/pdf-extract.ts): hidden-text disclosure (D5),
 * family-grouped fonts ordered by text share, and the Palette / colour table
 * panel with selection ticks for hand-off (plan 380 M6 & M7).
 */
import type { HiddenTextFinding } from '@lolly/engine';
import { helpTip } from '../components/help-tip.ts';
import { escape as escapeHtml } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { t, tRaw, tn } from '../i18n.ts';
import type { ColorSwatch, EmbeddedFont } from './pdf-import.ts';

const nPages = (n: number): string => tn('1 page', '{n} pages', { n });
const nWords = (n: number): string => tn('1 word', '{n} words', { n });
const nPlaces = (n: number): string => tn('1 place', '{n} places', { n });

function sizeLabel(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** True when any covering shape looks like a redaction bar (near-black or near-white flat rectangle). */
export function hasRedactionLikeCover(hidden: readonly HiddenTextFinding[]): boolean {
  return hidden.some((f) => f.redactionLike === true);
}

/**
 * Hidden-text notice (plan 380 D5). When covers look like redaction bars
 * (near-black or near-white rectangles), the full alert leads the report.
 * Otherwise the notice folds to one line that expands to the same full detail.
 */
export function hiddenNoticeMarkup(hidden: readonly HiddenTextFinding[]): string {
  if (!hidden.length) return '';
  const words = hidden.reduce((a, f) => a + (f.text.match(/\S+/g) ?? []).length, 0);
  const pages = new Set(hidden.map((f) => f.page ?? 0)).size;
  const rows = hidden.map((f) => `
    <li class="pdfx-hidden-row">
      <span class="pdfx-hidden-where">${escapeHtml(t('Page {n}', { n: (f.page ?? 0) + 1 }))}</span>
      <code class="pdfx-hidden-text">${escapeHtml(f.text)}</code>
    </li>`).join('');
  const lede = escapeHtml(tRaw('{words} in {runs} are covered by opaque shapes on {pages}. They are still in the file, and any PDF reader can pull them back out, including this one below. If these were meant to be redacted, drawing boxes over them did not remove them.', {
    words: nWords(words), runs: nPlaces(hidden.length), pages: nPages(pages),
  }));
  const cta = `
      <p class="pdfx-hidden-cta">
        <a class="btn pdfx-hidden-redact" href="#/tool/redact">${t('Redact this properly')}</a>
        <span class="pdfx-hidden-cta-note">${escapeHtml(t('The Redact tool rebuilds the file so covered text is destroyed, not hidden.'))}</span>
      </p>`;

  if (hasRedactionLikeCover(hidden)) {
    return `
    <section class="pdfx-hidden" role="alert">
      <h2 class="pdfx-hidden-head">
        <span aria-hidden="true">${icon('eye', { size: 20 })}</span>
        ${t('Text is hidden behind shapes in this document')}
      </h2>
      <p class="pdfx-hidden-lede">${lede}</p>
      <ul class="pdfx-hidden-list">${rows}</ul>
      ${cta}
    </section>`;
  }

  const summary = escapeHtml(tRaw('Text behind shapes: {words} on {pages}', {
    words: nWords(words), pages: nPages(pages),
  }));
  return `
    <details class="pdfx-hidden pdfx-hidden--folded" data-hidden-folded>
      <summary class="pdfx-hidden-summary">
        <span aria-hidden="true">${icon('eye', { size: 18 })}</span>
        <span>${summary}</span>
      </summary>
      <p class="pdfx-hidden-lede">${lede}</p>
      <ul class="pdfx-hidden-list">${rows}</ul>
      ${cta}
    </details>`;
}

/** Format CMYK percentages (0 to 100) for display beside a swatch. */
export function formatCmyk(cmyk: readonly [number, number, number, number]): string {
  return `C ${Math.round(cmyk[0])} M ${Math.round(cmyk[1])} Y ${Math.round(cmyk[2])} K ${Math.round(cmyk[3])}`;
}

/**
 * The Palette panel: named standards swatches (with HEX, CMYK, spot and page)
 * when the reader found a colour table, plus any plain palette colours.
 */
export function palettePanelMarkup(
  swatches: readonly ColorSwatch[],
  palette: readonly string[],
  pickedSwatches: ReadonlySet<number>,
  canEditSystem: boolean,
): string {
  if (!swatches.length && !palette.length) return '';
  if (swatches.length) {
    const rows = swatches.map((sw, i) => {
      const meta: string[] = [];
      if (sw.cmyk) meta.push(formatCmyk(sw.cmyk));
      if (sw.spot) meta.push(sw.spot);
      if (sw.page) meta.push(t('page {n}', { n: sw.page }));
      const picked = pickedSwatches.has(i);
      const tick = canEditSystem
        ? `<button type="button" class="btn btn--ghost pdfx-pick${picked ? ' is-picked' : ''}" data-pick-swatch="${i}" aria-pressed="${picked}" aria-label="${escapeHtml(tRaw('Include {name}', { name: sw.name }))}">${picked ? '✓' : ''}</button>`
        : '';
      return `
    <li class="pdfx-pal-row" data-swatch="${i}">
      ${tick}
      <span class="pdfx-pal-chip" style="background:${escapeHtml(sw.hex)}" aria-hidden="true"></span>
      <span class="pdfx-pal-name">${escapeHtml(sw.name)}</span>
      <code class="pdfx-pal-hex">${escapeHtml(sw.hex)}</code>
      ${meta.length ? `<span class="pdfx-pal-meta">${escapeHtml(meta.join(' · '))}</span>` : ''}
      <button type="button" class="btn btn--ghost pdfx-pal-copy" data-copy-color="${escapeHtml(sw.hex)}">${t('Copy')}</button>
    </li>`;
    }).join('');
    return `<div class="pdfx-panel" data-panel="palette" hidden><ul class="pdfx-palette">${rows}</ul></div>`;
  }
  const rows = palette.map((hex) => `
    <li class="pdfx-pal-row">
      <span class="pdfx-pal-chip" style="background:${escapeHtml(hex)}" aria-hidden="true"></span>
      <code class="pdfx-pal-hex">${escapeHtml(hex)}</code>
      <button type="button" class="btn btn--ghost pdfx-pal-copy" data-copy-color="${escapeHtml(hex)}">${t('Copy')}</button>
    </li>`).join('');
  return `<div class="pdfx-panel" data-panel="palette" hidden><ul class="pdfx-palette">${rows}</ul></div>`;
}

/**
 * The Fonts panel: one row per family, ordered by share of text with system
 * faces last (plan 380 M6).
 */
export function fontsPanelMarkup(fonts: readonly EmbeddedFont[], canEditSystem: boolean): string {
  if (!fonts.length) return '';

  const PERMISSION: Record<string, string> = {
    installable: t('The font itself states no embedding restriction, which is not the same as a licence to reuse that file.'),
    restricted: t('The font forbids reuse outside this document.'),
    'preview-print': t('The font allows viewing and printing only, not reuse.'),
    editable: t('The font allows embedding for editing.'),
    unknown: t('This format carries no embedding statement, so nothing is stated either way.'),
  };

  const rows = fonts.map((f, i) => {
    const namesOnly = f.bytes.length === 0;
    const tags: string[] = [];
    if (f.system) tags.push(`<span class="pdfx-tag">${t('system')}</span>`);
    if (f.subset) tags.push(`<span class="pdfx-tag pdfx-tag--warn">${t('subset')}</span>`);
    if (namesOnly) tags.push(`<span class="pdfx-tag">${t('not embedded')}</span>`);
    else if (!f.installable) tags.push(`<span class="pdfx-tag">${t('not installable')}</span>`);
    if (f.embedding.permission === 'restricted') tags.push(`<span class="pdfx-tag pdfx-tag--warn">${t('reuse forbidden')}</span>`);

    const caveats: string[] = [];
    if (namesOnly) {
      caveats.push(t('This family is named in the file but its font file is not embedded, so there is nothing to download or install here.'));
    } else {
      if (f.subset) caveats.push(t('Only the glyphs this document used are embedded, so characters not printed here will be missing.'));
      if (!f.installable) caveats.push(t('These are raw font-program bytes, not a file a system can install.'));
      caveats.push(PERMISSION[f.embedding.permission] ?? PERMISSION.unknown!);
    }

    const add = canEditSystem && f.installable
      ? `<button type="button" class="btn btn--ghost" data-add-font="${i}">${t('Add to the design system')}</button>`
      : '';
    const actions = namesOnly ? add : `<button type="button" class="btn btn--ghost" data-save-font="${i}">${t('Download')}</button>${add}`;
    const shareText = typeof f.share === 'number' && f.share > 0
      ? t('{n}% of text', { n: Math.round(f.share * 100) })
      : '';
    const detailParts = [
      shareText,
      namesOnly ? t('referenced, not embedded') : `.${f.ext} · ${sizeLabel(f.bytes.length)}`,
    ].filter(Boolean);

    const tip = helpTip(caveats.join(' '));
    return `
      <li class="pdfx-font help-tip-host" data-font-family="${escapeHtml(f.family)}">
        <div class="pdfx-font-head">
          <span class="pdfx-font-name">${escapeHtml(f.family)} ${tip.button}</span>
          ${tags.join('')}
          <span class="pdfx-font-sub">${escapeHtml(detailParts.join(' · '))}</span>
          <span class="pdfx-font-actions">${actions}</span>
        </div>
        ${tip.pop}
      </li>`;
  }).join('');

  return `<div class="pdfx-panel" data-panel="fonts" hidden><ul class="pdfx-fonts">${rows}</ul></div>`;
}
