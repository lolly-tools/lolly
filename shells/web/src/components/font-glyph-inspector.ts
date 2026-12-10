// SPDX-License-Identifier: MPL-2.0
/**
 * The character side of the font viewer: every encoded character in a grid, and
 * beside the grid the chosen glyph drawn large on its metrics with the points and
 * handles its designer placed. The glyph can be copied or saved as one SVG.
 */
import { codePointLabel, glyphPathData, glyphSvg, outlineGeometry, parseCodePoint, pathNumber, type GlyphCommand } from '../lib/glyph-geometry.ts';
import { copyText } from '../lib/copy-text.ts';
import { t, tRaw } from '../i18n.ts';

export interface InspectedGlyph {
  id: number;
  name?: string | null;
  advanceWidth: number;
  bbox?: { minX: number; minY: number; maxX: number; maxY: number };
  path?: { commands: GlyphCommand[] };
}
export interface InspectedFont {
  unitsPerEm: number;
  ascent: number;
  descent: number;
  capHeight?: number;
  xHeight?: number;
  glyphForCodePoint(codePoint: number): InspectedGlyph;
}
export interface GlyphInspectorOptions {
  /** The face as it stands now, so a variable font is read at its chosen instance. */
  font(): InspectedFont;
  codes: readonly number[];
  /** Applies the loaded face to an element that draws text in the font. */
  dress(el: HTMLElement): void;
  /** The start of a saved file's name. */
  stem: string;
  signal: AbortSignal;
}
export interface GlyphInspectorHandle {
  el: HTMLElement;
  /** Draw the chosen glyph again, after an axis moved. */
  refresh(): void;
}

const CHUNK = 240;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const esc = (text: string): string => text.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
/** A Unicode name in sentence case: `LATIN SMALL LETTER A` reads as `Latin small letter a`. */
const sentence = (name: string): string => name.charAt(0) + name.slice(1).toLowerCase();

interface Guide { label: string; y: number }

/** The stage drawing. The view box is in font units with y flipped, at a fixed 6:5 so the frame holds still from glyph to glyph. */
function stageSvg(font: InspectedFont, glyph: InspectedGlyph, points: boolean): { svg: string; box: [number, number, number, number]; guides: Guide[] } {
  const commands = glyph.path?.commands ?? [];
  const em = font.unitsPerEm || 1000, pad = em * 0.09;
  const top = Math.max(font.ascent, font.capHeight ?? 0), bottom = Math.min(font.descent, 0);
  let height = top - bottom + pad * 2, width = height * 6 / 5;
  const advance = Math.max(0, glyph.advanceWidth);
  if (advance + pad * 2 > width) { width = advance + pad * 2; height = width * 5 / 6; }
  const x0 = -(width - advance) / 2, y0 = -(top + (height - (top - bottom)) / 2);
  const guides: Guide[] = [{ label: 'Ascender', y: font.ascent }];
  if (finite(font.capHeight) && font.capHeight > 0) guides.push({ label: 'Cap height', y: font.capHeight });
  if (finite(font.xHeight) && font.xHeight > 0) guides.push({ label: 'x-height', y: font.xHeight });
  guides.push({ label: 'Baseline', y: 0 }, { label: 'Descender', y: font.descent });
  const n = pathNumber, line = (x1: number, y1: number, x2: number, y2: number, cls: string) => `<line class="${cls}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
  const out: string[] = [];
  for (const guide of guides) out.push(line(x0, -guide.y, x0 + width, -guide.y, guide.y === 0 ? 'fg-base' : 'fg-guide'));
  out.push(line(0, y0, 0, y0 + height, 'fg-guide'), line(advance, y0, advance, y0 + height, 'fg-guide'));
  const d = glyphPathData(commands);
  if (d) out.push(`<path class="${points ? 'fg-outline' : 'fg-fill'}" d="${d}"/>`);
  if (points && d) {
    const geometry = outlineGeometry(commands);
    out.push(`<path class="fg-handle" d="${geometry.handles.map(([x1, y1, x2, y2]) => `M${n(x1)} ${n(-y1)}L${n(x2)} ${n(-y2)}`).join('')}"/>`);
    // A zero-length stroke with a round or square cap draws a dot that keeps its size at any scale.
    const dots = (on: boolean) => geometry.points.filter(point => point.on === on).map(point => `M${n(point.x)} ${n(-point.y)}h0`).join('');
    out.push(`<path class="fg-off" d="${dots(false)}"/>`, `<path class="fg-on" d="${dots(true)}"/>`);
  }
  return { svg: `<svg viewBox="${n(x0)} ${n(y0)} ${n(width)} ${n(height)}" aria-hidden="true" focusable="false">${out.join('')}</svg>`, box: [x0, y0, width, height], guides };
}

export function mountGlyphInspector(options: GlyphInspectorOptions): GlyphInspectorHandle {
  const { codes, signal } = options;
  const el = document.createElement('div'); el.className = 'font-glyphs';
  el.innerHTML = `
    <div class="font-glyph-detail">
      <div class="font-glyph-stage"></div>
      <div class="font-glyph-bar">
        <p class="font-glyph-title"><span class="font-glyph-name"></span><span class="font-glyph-code"></span></p>
        <button type="button" class="btn btn--ghost btn--sm" data-glyph="points" aria-pressed="true">${esc(t('Points'))}</button>
        <button type="button" class="btn btn--ghost btn--sm" data-glyph="copy">${esc(t('Copy SVG'))}</button>
        <button type="button" class="btn btn--sm" data-glyph="download">${esc(t('Download SVG'))}</button>
      </div>
      <dl class="font-glyph-facts"></dl>
    </div>
    <div class="font-glyph-browse">
      <input type="search" class="field-input font-glyph-find" placeholder="${esc(t('Find a character or U+0041'))}" aria-label="${esc(t('Find a character'))}" autocomplete="off" spellcheck="false">
      <div class="font-glyph-grid" role="group" aria-label="${esc(t('Characters'))}"></div>
    </div>`;
  const stage = el.querySelector<HTMLElement>('.font-glyph-stage')!, facts = el.querySelector<HTMLElement>('.font-glyph-facts')!;
  const nameEl = el.querySelector<HTMLElement>('.font-glyph-name')!, codeEl = el.querySelector<HTMLElement>('.font-glyph-code')!;
  const grid = el.querySelector<HTMLElement>('.font-glyph-grid')!, find = el.querySelector<HTMLInputElement>('.font-glyph-find')!;
  const pointsBtn = el.querySelector<HTMLButtonElement>('[data-glyph="points"]')!;
  let selected = codes.includes(0x61) ? 0x61 : codes.includes(0x41) ? 0x41 : codes[0] ?? -1;
  let showPoints = true, painted = 0, names: Record<string, string> | undefined;

  const glyphOf = (codePoint: number): InspectedGlyph | null => { try { return options.font().glyphForCodePoint(codePoint); } catch { return null; } };
  const svgOf = (codePoint: number): string | null => {
    const font = options.font(), glyph = glyphOf(codePoint);
    if (!glyph?.path?.commands.length) return null;
    return glyphSvg({ commands: glyph.path.commands, advanceWidth: glyph.advanceWidth, ascent: font.ascent, descent: font.descent, title: `${names?.[codePoint] ? sentence(names[codePoint]!) : String.fromCodePoint(codePoint)} (${codePointLabel(codePoint)})` });
  };

  const draw = () => {
    if (selected < 0) { stage.replaceChildren(); facts.replaceChildren(); nameEl.textContent = t('This font has no characters to show.'); return; }
    const font = options.font(), glyph = glyphOf(selected);
    const unicodeName = names?.[selected];
    nameEl.textContent = unicodeName ? sentence(unicodeName) : String.fromCodePoint(selected);
    codeEl.textContent = codePointLabel(selected);
    if (!glyph) { stage.replaceChildren(); facts.replaceChildren(); return; }
    const { svg, box, guides } = stageSvg(font, glyph, showPoints);
    stage.innerHTML = svg;
    let last = -Infinity;
    for (const guide of [...guides].sort((a, b) => b.y - a.y)) {
      const at = (-guide.y - box[1]) / box[3] * 100;
      // Two metrics that sit on one line share one label.
      if (at - last < 4.5) continue;
      last = at;
      const label = document.createElement('span'); label.className = 'font-glyph-guide'; label.style.top = `${at.toFixed(3)}%`;
      const text = document.createElement('span'); text.textContent = t(guide.label);
      const value = document.createElement('span'); value.className = 'font-glyph-num'; value.textContent = String(Math.round(guide.y));
      label.append(text, value); stage.append(label);
    }
    const commands = glyph.path?.commands ?? [], geometry = outlineGeometry(commands), bounds = glyph.bbox;
    const hasBox = !!bounds && commands.length > 0 && [bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].every(finite);
    const round = (value: number) => String(Math.round(value * 100) / 100);
    const rows: Array<[string, string]> = [
      ['Glyph', glyph.name ? `${glyph.id} · ${glyph.name}` : String(glyph.id)],
      ['Advance', round(glyph.advanceWidth)],
      ...(hasBox ? [['Left bearing', round(bounds!.minX)], ['Right bearing', round(glyph.advanceWidth - bounds!.maxX)],
        ['Bounds', `${round(bounds!.minX)} ${round(bounds!.minY)} ${round(bounds!.maxX)} ${round(bounds!.maxY)}`]] as Array<[string, string]> : []),
      ['Contours', String(geometry.contours)],
      ['Points', tRaw('{on} on curve, {off} off', { on: geometry.onCurve, off: geometry.offCurve })],
      ['Units per em', String(font.unitsPerEm)],
    ];
    facts.replaceChildren();
    for (const [label, value] of rows) {
      const row = document.createElement('div'), term = document.createElement('dt'), definition = document.createElement('dd');
      term.textContent = t(label); definition.textContent = value; row.append(term, definition); facts.append(row);
    }
    const empty = !commands.length;
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-glyph="copy"], [data-glyph="download"]')) button.disabled = empty;
  };

  const mark = () => {
    for (const cell of grid.querySelectorAll<HTMLElement>('[aria-pressed="true"]')) cell.setAttribute('aria-pressed', 'false');
    grid.querySelector<HTMLElement>(`[data-cp="${selected}"]`)?.setAttribute('aria-pressed', 'true');
  };
  const more = document.createElement('button'); more.type = 'button'; more.className = 'btn btn--ghost btn--sm font-glyph-more'; more.textContent = t('Show more');
  const paintTo = (count: number) => {
    const end = Math.min(codes.length, count), frag = document.createDocumentFragment();
    for (let i = painted; i < end; i++) {
      const codePoint = codes[i]!, cell = document.createElement('button');
      cell.type = 'button'; cell.className = 'font-glyph-cell'; cell.dataset.cp = String(codePoint);
      cell.title = codePointLabel(codePoint); cell.setAttribute('aria-label', codePointLabel(codePoint));
      cell.setAttribute('aria-pressed', String(codePoint === selected));
      cell.textContent = String.fromCodePoint(codePoint); options.dress(cell); frag.append(cell);
    }
    painted = Math.max(painted, end); more.before(frag); more.hidden = painted >= codes.length;
  };
  grid.append(more); paintTo(CHUNK);
  more.addEventListener('click', () => paintTo(painted + CHUNK));
  // The grid fills itself as its end comes into view; the button is the way in where that cannot be watched.
  if (typeof IntersectionObserver === 'function') {
    const watch = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) paintTo(painted + CHUNK); }, { root: null, rootMargin: '400px' });
    watch.observe(more); signal.addEventListener('abort', () => watch.disconnect(), { once: true });
  }

  const select = (codePoint: number, reveal = false) => {
    if (!codes.includes(codePoint)) return false;
    selected = codePoint;
    if (reveal) { paintTo(Math.ceil((codes.indexOf(codePoint) + 1) / CHUNK) * CHUNK); grid.querySelector<HTMLElement>(`[data-cp="${codePoint}"]`)?.scrollIntoView?.({ block: 'nearest' }); }
    mark(); draw(); return true;
  };
  grid.addEventListener('click', event => {
    const cell = (event.target as Element | null)?.closest<HTMLElement>('.font-glyph-cell');
    if (cell) select(Number(cell.dataset.cp));
  });
  grid.addEventListener('keydown', event => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const cell = (event.target as Element | null)?.closest<HTMLElement>('.font-glyph-cell');
    if (!step || !cell) return;
    const next = codes[codes.indexOf(Number(cell.dataset.cp)) + step];
    if (next === undefined) return;
    event.preventDefault(); select(next, true); grid.querySelector<HTMLElement>(`[data-cp="${next}"]`)?.focus();
  });
  find.addEventListener('input', () => {
    const codePoint = parseCodePoint(find.value);
    find.toggleAttribute('aria-invalid', !!find.value.trim() && (codePoint === null || !select(codePoint, true)));
  });
  pointsBtn.addEventListener('click', () => { showPoints = !showPoints; pointsBtn.setAttribute('aria-pressed', String(showPoints)); draw(); });
  el.querySelector('[data-glyph="copy"]')!.addEventListener('click', event => {
    const svg = svgOf(selected), button = event.currentTarget as HTMLButtonElement;
    if (!svg) return;
    void copyText(svg).then(ok => { button.textContent = t(ok ? 'Copied' : 'Could not copy'); setTimeout(() => { if (!signal.aborted) button.textContent = t('Copy SVG'); }, 1600); });
  });
  el.querySelector('[data-glyph="download"]')!.addEventListener('click', () => {
    const svg = svgOf(selected);
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), link = document.createElement('a');
    link.href = url; link.download = `${options.stem}-${codePointLabel(selected).replace('+', '')}.svg`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });
  void import('../data/unicode/names.json').then(data => { if (signal.aborted) return; names = (data.default ?? data).names as Record<string, string>; draw(); }).catch(() => {});
  draw();
  return { el, refresh: draw };
}
