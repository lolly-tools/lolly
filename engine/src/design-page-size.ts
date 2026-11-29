// SPDX-License-Identifier: MPL-2.0
/** Artboard sizing shared by terminal, links and the export bar. */
import type { DesignFindingV1 } from '@lolly-tools/core/design-v1';
import { selectFramePage } from './frame-address.ts';
import { isUnit, toCssPx } from './units.ts';

type Row = Record<string, unknown>;
export interface DesignSizeRequest { width?: number | null; height?: number | null; unit?: string | null; slide?: string | null }
const on = (value: unknown): boolean => value === true || value === 'true' || value === 1 || value === '1';
const rowsOf = (boxes: unknown): Row[] => Array.isArray(boxes) ? boxes.filter((row): row is Row => !!row && typeof row === 'object' && !Array.isArray(row)) : [];
const framesOf = (boxes: unknown): Row[] => rowsOf(boxes).filter(row => row.kind === 'frame' && !on(row.hidden))
  .sort((a, b) => (Number(a.order ?? 0) - Number(b.order ?? 0)) || (Number(a.x ?? 0) - Number(b.x ?? 0)));

/** A committed bar edit stores CSS pixels to two decimals and leaves children alone. */
export function artboardLengthPx(value: number, unit = 'px'): number {
  if (!isUnit(unit) || !Number.isFinite(value) || value <= 0) throw new Error('Artboard dimensions must be positive lengths.');
  return Math.round(toCssPx({ value, unit }) * 100) / 100;
}

/**
 * A document with a timeline: a shown layer that has a start time or sits on the sequence
 * lane, which is the rule Design's own template applies. A size on such a document is the
 * output's size, and the composition is scaled to fit, so its artboards are not resized.
 */
export function designHasTimeline(boxes: unknown): boolean {
  const finite = (value: unknown): boolean =>
    value != null && value !== '' && Number.isFinite(typeof value === 'number' ? value : Number.parseFloat(String(value)));
  return rowsOf(boxes).some(row => !on(row.hidden) && !on(row.ignored) && (row.lane === 'seq' || finite(row.start)));
}

/** A size request selects one addressed artboard or every equally sized artboard. */
export function designSizeTargets(boxes: unknown, slide?: string | null): Row[] {
  const frames = framesOf(boxes);
  if (!frames.length) return [];
  const pick = selectFramePage(frames.map(row => String(row.id)), slide);
  // --s takes an artboard's id or its position, so the list gives the ids, each with its
  // name where the artboard has one. A name alone cannot be typed.
  const list = frames.map(row => (row.name && String(row.name) !== String(row.id) ? `${String(row.id)} (${String(row.name)})` : String(row.id))).join(', ');
  if (pick.kind === 'page') return [frames[pick.index]!];
  if (pick.kind === 'unmatched') throw new Error(`No artboard matches --s=${slide}. Use an id or a position counted from 1. Artboards: ${list}.`);
  if (frames.some(row => Number(row.w) !== Number(frames[0]!.w) || Number(row.h) !== Number(frames[0]!.h)))
    throw new Error(`The artboards have different sizes. Use --s with an id or a position counted from 1 to choose one: ${list}.`);
  return frames;
}

/** Fixed artwork is reframed, never scaled; an omitted dimension keeps its stored value. */
export function resizeDesignArtboards(boxes: unknown, request: DesignSizeRequest): Row[] {
  const rows = rowsOf(boxes);
  if (request.width == null && request.height == null && !request.unit) return rows;
  const targets = new Set(designSizeTargets(rows, request.slide));
  const width = request.width == null ? undefined : artboardLengthPx(request.width, request.unit ?? 'px');
  const height = request.height == null ? undefined : artboardLengthPx(request.height, request.unit ?? 'px');
  if ([width, height].some(value => value !== undefined && (!Number.isFinite(value) || value < 1)))
    throw new Error('Artboard dimensions must be at least one CSS pixel.');
  return rows.map(row => targets.has(row) ? {
    ...row,
    ...(width === undefined ? {} : { w: width }),
    ...(height === undefined ? {} : { h: height }),
  } : row);
}

/** Physical stills use the document density, without changing layout or vector output. */
export function designPageExportSize(width: number, height: number, values: Row, format: string, dpi?: number | null): { width: number | string; height: number | string; dpi?: number } {
  const unit = String(values.documentUnit ?? 'px');
  if (!['png', 'jpg', 'jpeg', 'webp'].includes(format) || !['mm', 'cm', 'in', 'pt'].includes(unit)) return { width, height };
  const density = Number(dpi ?? values.documentDpi ?? 300);
  return { width: `${width / 96}in`, height: `${height / 96}in`, dpi: Number.isFinite(density) && density > 0 ? density : 300 };
}

const papers: readonly [string, number, number][] = [
  ['A6', 105, 148], ['A5', 148, 210], ['A4', 210, 297], ['A3', 297, 420], ['A2', 420, 594],
  ['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6], ['85 by 55 mm card', 85, 55],
];

/** Inform only: a pixel page that resembles a paper size at a print density. */
export function designPaperSizeFindings(boxes: unknown, documentUnit: unknown = 'px'): DesignFindingV1[] {
  if (documentUnit && documentUnit !== 'px') return [];
  const rows = rowsOf(boxes);
  return framesOf(rows).flatMap<DesignFindingV1>(row => {
    const w = Number(row.w), h = Number(row.h);
    const paper = papers.find(([, pw, ph]) => [150, 200, 300].some(dpi => [[pw, ph], [ph, pw]].some(([a, b]) =>
      Math.abs(w - Math.round(a! / 25.4 * dpi)) <= 1 && Math.abs(h - Math.round(b! / 25.4 * dpi)) <= 1)));
    if (!paper) return [];
    return [{ id: 'design.artboard.print-pixels', severity: 'info', path: `/boxes/${rows.indexOf(row)}`,
      layerId: String(row.id), artboardId: String(row.id),
      message: `This page is ${w} by ${h} px, which prints ${Math.round(w / 96 * 25.4)} by ${Math.round(h / 96 * 25.4)} mm. For ${paper[0]} set the document unit to mm.` }];
  });
}

/** Saved export hints never size a terminal run. Compare only keys the document carries. */
export function designExportSizeNote(values: Row, boxes: unknown, slide?: string | null): string | null {
  if (!['__export_width', '__export_height', '__export_unit'].some(key => values[key] != null)) return null;
  const frames = framesOf(boxes);
  const pick = selectFramePage(frames.map(row => String(row.id)), slide);
  const targets = pick.kind === 'page' ? [frames[pick.index]!] : frames;
  const unit = String(values.__export_unit ?? 'px');
  const differs = targets.some(row => ['width', 'height'].some((axis, index) => {
    const hint = values[`__export_${axis}`];
    if (hint == null) return false;
    return !isUnit(unit) || !Number.isFinite(Number(hint)) || Math.abs(toCssPx({ value: Number(hint), unit }) - Number(row[index ? 'h' : 'w'])) > 0.01;
  }) || (values.__export_unit != null && unit !== String(values.documentUnit ?? 'px')));
  return differs ? 'The artboard is the size; change its dimensions in the export bar or use --width, --height and --unit with --s to choose an artboard.' : null;
}
