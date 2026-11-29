// SPDX-License-Identifier: MPL-2.0
/** Browser exports may run for hours; only a lack of progress ends the wait. */
import type { ConsoleMessage, Download, Page } from 'playwright-core';
import type { DroppedAssetLike } from './render-integrity.ts';

import { RenderTierStartupError, webGpuTimeout } from './render-startup.ts';

const MOTION_FORMATS = new Set(['mp4', 'webm', 'gif', 'apng', 'webp-anim']);

export function exportIdleTimeout(format: string, configured = process.env.LOLLY_EXPORT_IDLE_TIMEOUT): number {
  const seconds = Number(configured);
  if (Number.isFinite(seconds) && seconds > 0 && seconds <= 2_147_483) return seconds * 1000;
  if (MOTION_FORMATS.has(format.toLowerCase())) return 600_000;
  return ['pdf', 'pdf-cmyk', 'cmyk-tiff', 'tiff'].includes(format.toLowerCase()) ? 90_000 : 60_000;
}

export interface ExportProgress { phase: 'start' | 'progress'; done?: number; total?: number }

/** Duplicate reports and console chatter cannot keep a stalled job alive. */
export function advancingProgress(): (report: ExportProgress) => boolean {
  let started = false, done = 0, total = 0;
  return report => {
    if (report?.phase === 'start') { if (started) return false; started = true; return true; }
    const next = report?.done, count = report?.total;
    if (report?.phase !== 'progress' || !Number.isFinite(next) || !Number.isFinite(count)
      || !(next! > 0 && count! > 0 && next! <= count!)) return false;
    if (count === total && next! <= done) return false;
    done = next!; total = count!; return true;
  };
}

export interface ExportWait {
  result: Promise<Download>;
  droppedAssets: DroppedAssetLike[];
  dispose(): void;
}

/**
 * The page binding the web shell reports export progress through, exposed once per page
 * (Playwright refuses a second exposeFunction of one name) and handed to the wait that is
 * current, so one opened page can export several times (plan 291 M4, one file per theme).
 */
const progressSinks = new WeakMap<Page, { current: ((report: ExportProgress) => void) | null }>();

/** Register before navigation so fast downloads and early progress are observed. */
export async function waitForExport(page: Page, format: string, idleMs = exportIdleTimeout(format)): Promise<ExportWait> {
  let sink = progressSinks.get(page);
  if (!sink) {
    const created: { current: ((report: ExportProgress) => void) | null } = { current: null };
    progressSinks.set(page, created);
    sink = created;
    await page.exposeFunction('__lollyExportProgress', (report: ExportProgress) => { created.current?.(report); });
  }
  const advanced = advancingProgress();
  const droppedAssets: DroppedAssetLike[] = [];
  let timer: ReturnType<typeof setTimeout>;
  let settled = false;
  let rejectWait: (error: Error) => void;
  let resolveWait: (download: Download) => void;
  const result = new Promise<Download>((resolve, reject) => { resolveWait = resolve; rejectWait = reject; });
  // Navigation may fail before its caller awaits the download.
  void result.catch(() => {});
  const onProgress = (report: ExportProgress): void => { if (!settled && advanced(report)) touch(); };
  const cleanup = () => {
    clearTimeout(timer);
    if (sink.current === onProgress) sink.current = null;
    page.off('console', exportError); page.off('download', downloaded); page.off('close', closed); page.off('crash', crashed);
  };
  const fail = (error: Error) => { if (settled) return; settled = true; cleanup(); rejectWait(error); };
  const touch = (timeout = idleMs) => {
    clearTimeout(timer);
    timer = setTimeout(() => fail(new Error(`No export progress or download for ${idleMs / 1000}s. Set LOLLY_EXPORT_IDLE_TIMEOUT (seconds) for slower preparation or frames.`)), timeout);
  };
  const downloaded = (download: Download) => { if (settled) return; settled = true; cleanup(); resolveWait(download); };
  const closed = () => fail(new Error('The export page closed before producing a file.'));
  const crashed = () => fail(new Error('The export page crashed before producing a file.'));
  const exportError = (message: ConsoleMessage) => {
    const text = message.text();
    if (text.startsWith('[lolly:assets] ')) {
      try {
        const value: unknown = JSON.parse(text.slice('[lolly:assets] '.length));
        if (Array.isArray(value)) {
          droppedAssets.splice(0, droppedAssets.length, ...value.filter((asset): asset is DroppedAssetLike =>
            !!asset && typeof asset === 'object' && typeof asset.inputId === 'string' && typeof asset.id === 'string'));
        }
      } catch { /* Ignore unrelated or incomplete console data. */ }
    }
    // The shell also says so when its WebGPU startup check fails (plan 295): it then
    // mounts no tool, so no export will ever start and waiting out the idle limit
    // would only hide the reason.
    if (text.startsWith('[lolly] WebGPU is required and unavailable:')) fail(new RenderTierStartupError(webGpuTimeout(), 1, new Error(text)));
    else if (/^(?:\[warn\] )?Auto-export (?:failed|did not start):/.test(text)) fail(new Error(text));
  };
  sink.current = onProgress;
  page.on('console', exportError); page.on('download', downloaded); page.on('close', closed); page.on('crash', crashed);
  touch(Math.max(idleMs, webGpuTimeout() > 30_000 ? webGpuTimeout() + 30_000 : 0));
  return { result, droppedAssets, dispose: () => fail(new Error('The export wait was cancelled.')) };
}
