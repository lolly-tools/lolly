// SPDX-License-Identifier: MPL-2.0
import { basename, dirname, extname, join } from 'node:path';
import { SizeRefusal, sizeFrame as engineSizeFrame, sizeParams, sizeSetsReadingOf, type BatchRow } from '@lolly/engine';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import { refused, usageError } from './exit-codes.ts';

// The rule of what one size draws lives in the engine, so the web app's Batch view
// gives the same answers (plan 377).
export { sizeParams };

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

/** Choose an authored artboard; never changes its geometry. A refusal exits 4. */
export function sizeFrame(
  tool: { id: string; render: { followsCanvasSize?: boolean } },
  values: Record<string, unknown>, size: ResolvedSizeEntryV1, format: string, slide?: string | null,
): string | null {
  try { return engineSizeFrame(tool, values, size, format, slide); }
  catch (error) {
    if (error instanceof SizeRefusal) throw refused(error.message, 'SIZE_UNSUPPORTED');
    throw error;
  }
}
