// SPDX-License-Identifier: MPL-2.0
import { basename, dirname, extname, join } from 'node:path';
import { canvasSizeOf, frameFilterApplies, selectFramePage, sizeSetsReadingOf, type BatchRow } from '@lolly/engine';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import { sessionFramePages } from './design-session.ts';
import { refused, usageError } from './exit-codes.ts';

export interface SizeOptions {
  sizes?: string;
  sizeEntry?: ResolvedSizeEntryV1;
  renderFlags?: Record<string, string>;
}
export interface SizedBatchRow extends BatchRow { size?: ResolvedSizeEntryV1; sourceRow?: number }

export async function requestedSizes(id: string, file?: string): Promise<ResolvedSizeEntryV1[]> {
  const { briefSource } = await import('./system.ts');
  const reading = sizeSetsReadingOf((await briefSource(file ? { file } : {})).doc);
  if (reading.state === 'unreadable') throw refused(reading.problems.map(problem => problem.message).join('\n'), 'SIZE_SET_INVALID');
  const set = reading.sets.find(set => set.id === id);
  if (!set) throw refused(`Unknown size set "${id}".`, 'SIZE_SET_UNKNOWN');
  return set.sizes;
}

export function sizeParams(size: ResolvedSizeEntryV1): Record<string, string> {
  return { width: String(size.width), height: String(size.height), unit: size.unit, dpi: String(size.dpi ?? 300) };
}

export function requestedSingleSize(value: string): ResolvedSizeEntryV1 {
  const match = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(value);
  if (!match || !(Number(match[1]) > 0 && Number(match[2]) > 0)) throw usageError('--size needs WIDTHxHEIGHT in px.', 'BAD_FLAG_VALUE');
  return { id: value, width: Number(match[1]), height: Number(match[2]), unit: 'px' };
}

export function sizeOutputPath(path: string, size: ResolvedSizeEntryV1, format: string): string {
  const extension = extname(path);
  return join(dirname(path), `${basename(path, extension)}-${size.id}.${format}`);
}

export async function sizeBatchRows(rows: BatchRow[], options: SizeOptions): Promise<SizedBatchRow[]> {
  if (options.sizes === undefined && !options.sizeEntry) return rows;
  if (['width', 'height', 'unit', 'dpi'].some(key => options.renderFlags?.[key] !== undefined))
    throw usageError('A size set supplies width, height, unit and dpi.', 'CONFLICTING_FLAGS');
  const sizes = options.sizeEntry ? [options.sizeEntry] : await requestedSizes(options.sizes!, options.renderFlags?.file);
  return rows.flatMap((row, index) => {
    if (row.width !== undefined || row.height !== undefined || row.unit !== undefined || row.dpi !== undefined)
      throw usageError(`row ${index + 1}: a size set supplies width, height, unit and dpi.`, 'CONFLICTING_FLAGS');
    return sizes.map(size => ({ ...row, size, sourceRow: index + 1 }));
  });
}

/** Choose an authored artboard; this milestone never changes its geometry. */
export function sizeFrame(
  tool: { id: string; render: { followsCanvasSize?: boolean } },
  values: Record<string, unknown>, size: ResolvedSizeEntryV1, format: string, slide?: string | null,
): string | null {
  if (tool.render.followsCanvasSize) return slide ?? null;
  const description = `${size.id} (${size.width} x ${size.height} ${size.unit})`;
  if (tool.id !== 'design') throw refused(`Size ${description}: "${tool.id}" does not follow the canvas size.`, 'SIZE_UNSUPPORTED');
  const canvas = canvasSizeOf(size.width, size.height, size.unit)!;
  const boxes = Array.isArray(values.boxes) ? values.boxes as Array<Record<string, unknown>> : [];
  const frames = sessionFramePages(values).flatMap(id => {
    const frame = boxes.find(box => String(box.id) === id);
    return frame ? [frame] : [];
  });
  const same = (frame: Record<string, unknown>): boolean => Math.abs(Number(frame.w) - canvas.width) < 0.01 && Math.abs(Number(frame.h) - canvas.height) < 0.01;
  const pick = slide ? selectFramePage(frames.map(frame => typeof frame.id === 'string' ? frame.id : null), slide) : null;
  const index = pick?.kind === 'page' ? pick.index : slide ? -1 : frames.findIndex(same);
  if (index < 0 || !same(frames[index]!)) throw refused(`Size ${description}: the document has no artboard of that size.`, 'SIZE_UNSUPPORTED');
  if (!frameFilterApplies(format)) {
    if (frames.length > 1) throw refused(`Size ${description}: "${format}" cannot select one artboard.`, 'SIZE_UNSUPPORTED');
    return null;
  }
  return String(index + 1);
}
