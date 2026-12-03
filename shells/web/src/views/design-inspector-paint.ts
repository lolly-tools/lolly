// SPDX-License-Identifier: MPL-2.0
/**
 * The Design Inspector's rows for a text layer's outline and for a tiled picture.
 *
 * Both are built from the Inspector's own row builders, which it lends through `ui`, so
 * these rows are the controls every other row uses. A field the tool does not declare
 * gives no row, so a tool whose boxes lack the field shows the Inspector it showed before.
 */
import { t } from '../i18n.ts';

type Row = Record<string, unknown>;
type NumCell = (label: string, field: string | undefined, value: number | 'mixed', o?: { name?: string; min?: number; max?: number; step?: number; precision?: number; unit?: string }) => string;

export interface PaintRowsUi {
  /** Whether the tool's boxes declare `field`. */
  has(field: string): boolean;
  optionsOf(field: string): Array<[string, string]>;
  numCell: NumCell;
  colorRow(label: string, id: string, raw: unknown, extra?: string, mixed?: boolean): string;
  selectRow(label: string, field: string, choices: Array<[string, string]>, cur: unknown, mixed?: boolean): string;
  ctrlRow(glyph: string, label: string, control: string): string;
}

/** The colour trigger of the text outline row, and the field it writes. */
export const TEXT_STROKE_TRIGGER = 'fc-insp-textstroke';
export const TEXT_STROKE_FIELD = 'textStroke';
/** The fields the text section reads beyond its own, for its repaint memo. */
export const TEXT_PAINT_FIELDS = ['textGrad', TEXT_STROKE_FIELD, 'textStrokeW', 'textStrokeAlign'];
/** The fields the image section reads beyond its own, for its repaint memo. */
export const TILE_FIELDS = ['tileW', 'tileAxis'];

const numOf = (value: unknown, lo: number, hi: number): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
};

/** The Gradient button of the text colour row: the Fill row's own button, opened on the words. */
export const textGradientButton = (ui: PaintRowsUi): string =>
  ui.has('textGrad') ? `<button type="button" class="fc-cbtn fc-insp-mini" data-act="textgradient">${t('Gradient')}</button>` : '';

/** A text layer's outline: its colour with its width beside the colour, then the outline's position. */
export function textOutlineRows(ui: PaintRowsUi, b: Row): string {
  if (!ui.has(TEXT_STROKE_FIELD) || !ui.has('textStrokeW')) return '';
  const width = ui.numCell('', 'textStrokeW', numOf(b.textStrokeW, 0, 200), { name: t('Outline width'), min: 0, max: 200, step: 0.5, precision: 2, unit: 'px' });
  // Gradient words are always outlined outside (the outline is drawn under the fill), so
  // the position is offered only for a flat colour.
  const place = String(b.textGrad ?? '').trim() ? [] : ui.optionsOf('textStrokeAlign');
  return ui.colorRow(t('Outline'), TEXT_STROKE_TRIGGER, b[TEXT_STROKE_FIELD], width)
    + (place.length ? ui.selectRow(t('Outline position'), 'textStrokeAlign', place, b.textStrokeAlign ?? '') : '');
}

/** A tiled picture's repeat width and direction, shown while the fit is Tile. */
export function tileRows(ui: PaintRowsUi, b: Row, fitField: string | undefined, glyph: string): string {
  if (!fitField || String(b[fitField]) !== 'tile' || !ui.has('tileW')) return '';
  const axes = ui.optionsOf('tileAxis');
  return ui.ctrlRow(glyph, t('Tile width'), ui.numCell('', 'tileW', numOf(b.tileW, 0, 100000), { name: t('Tile width'), min: 0, max: 100000, unit: 'px' }))
    + (axes.length ? ui.selectRow(t('Tile direction'), 'tileAxis', axes, b.tileAxis ?? '') : '');
}

/**
 * The Image fit control's choices: the tool's own options, each with its glyph where the
 * Inspector has one, or the three fits every picture box takes when the tool lists none.
 */
export function imageFitChoices(options: Array<[string, string]>, glyphs: { fitContain: string; fitCover: string; fitFill: string; fitTile: string }): Array<[string, string, string?]> {
  const glyph: Record<string, string> = { contain: glyphs.fitContain, cover: glyphs.fitCover, fill: glyphs.fitFill, tile: glyphs.fitTile };
  return options.length
    ? options.map(([v, l]) => [v, l, glyph[v]])
    : [['contain', t('Contain'), glyphs.fitContain], ['cover', t('Cover (crop)'), glyphs.fitCover], ['fill', t('Stretch'), glyphs.fitFill]];
}
