// SPDX-License-Identifier: MPL-2.0
/** Optional progress reporting for a Node shell driving this browser. */
import type { ExportOpts } from './export-shared.ts';

// Direct downloads keep their fast path. A nested export still holds previews
// until the last format has finished reading the live stage.
let renders = 0;
const observers = new Set<() => void>();
export function directExportActive(): boolean { return renders > 0; }
export function observeExports(fn: () => void): () => void {
  observers.add(fn);
  return () => { observers.delete(fn); };
}
function changed(): void {
  for (const fn of observers) {
    try { fn(); } catch { /* Observers cannot fail an export. */ }
  }
}
export function beginDirectExport(): () => void {
  if (++renders === 1) changed();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--renders === 0) changed();
  };
}

export async function withDirectExport<T>(fn: () => Promise<T>, background = false): Promise<T> {
  if (background) return await fn();
  const end = beginDirectExport();
  try { return await fn(); }
  finally { end(); }
}

type Report = { phase: 'start' | 'progress'; done?: number; total?: number };
type ExportWindow = Window & { __lollyExportProgress?: (report: Report) => Promise<void> };

export function browserExportProgress(opts: ExportOpts): ExportOpts {
  if (typeof window === 'undefined') return opts;
  const sink = (window as ExportWindow).__lollyExportProgress;
  if (!sink) return opts;
  const report = (value: Report) => {
    try { void Promise.resolve(sink(value)).catch(() => {}); } catch { /* Losing the observer cannot fail an export. */ }
  };
  report({ phase: 'start' });
  return { ...opts, onProgress: (done, total) => {
    report({ phase: 'progress', done, total });
    opts.onProgress?.(done, total);
  } };
}

/** Refuse a document whose tool reports that no export can be produced yet. */
export function assertExportReady(node: Element): void {
  const unavailable = node.matches('[data-export-error]') ? node : node.querySelector('[data-export-error]');
  if (unavailable) throw new Error(unavailable.getAttribute('data-export-error') || 'The tool is not ready to export.');
}
