// SPDX-License-Identifier: MPL-2.0
import type { Job, JobPhase, RenderCapture } from './jobs.ts';
import { jobDelivery, registerTrayUnsavedCheck, repeatSettings } from './jobs.ts';
import type { DeliveryResult } from './delivery-result.ts';

export interface RenderRow {
  history?: import('./creative-history.ts').HistoryEdge;
  id: string;
  title: string;
  phase: JobPhase;
  error?: string;
  poster?: Blob;
  revisionPath?: string;
  delivery?: DeliveryResult;
  job?: Job;
  retry?: () => void;
  corrected?: () => Promise<void>;
  makeTool?: () => Promise<void>;
}

/** A coordinator books only one heavy child at a time. Keep the unbooked
 * rows and final per-row outcomes with its frozen capture across navigation.
 * Credentials and executable callbacks never enter the serialized capture. */
export interface RenderBatch {
  rows: RenderRow[];
  permitted?: () => boolean;
  retryFailed?: () => void;
  repeat?: () => void;
}
export function markCorrected(batch: RenderBatch, row: RenderRow) {
  row.retry = undefined;
  row.corrected = undefined;
  row.error = undefined;
  row.phase = 'done';
  if (!batch.rows.some(item => item.retry)) batch.retryFailed = undefined;
}

const batches = new WeakMap<RenderCapture, RenderBatch>();
export function attachRenderBatch(capture: RenderCapture, batch: RenderBatch): void {
  batches.set(capture, batch);
}

export function permitted(check?: () => boolean): boolean {
  try { return !check || check(); } catch { return false; }
}

export function revisionPath(url: string): string | undefined {
  try {
    const link = new URL(url, 'https://lolly.tools');
    if (link.origin === 'https://lolly.tools' && /^\/t\/[\w-]+$/.test(link.pathname)) {
      return link.pathname + link.search;
    }
  } catch { /* A missing recreate link leaves the output available. */ }
  return undefined;
}

export function isRaster(blob?: Blob): blob is Blob {
  return !!blob && /^image\/(png|jpeg|webp|avif|bmp)$/i.test(blob.type);
}

function fromJob(job: Job): RenderRow {
  const delivery = jobDelivery(job.id);
  const file = delivery?.file;
  const result = job.result as { id?: string } | undefined;
  const asset = job.phase === 'saved' && job.capture?.destination === 'library' && typeof result?.id === 'string';
  return {
    id: job.id, title: file?.filename ?? job.title, job, phase: job.phase,
    error: job.error ?? delivery?.error ?? undefined, delivery,
    poster: isRaster(file?.blob) ? file.blob : undefined,
    revisionPath: asset ? '#/a?asset=' + encodeURIComponent(result?.id ?? '') : file?.revisionPath ? revisionPath(file.revisionPath) : undefined,
  };
}

export function countsFor(rows: readonly RenderRow[]) {
  const counts = { total: rows.length, ready: 0, attention: 0, waiting: 0, active: 0, cancelled: 0 };
  for (const row of rows) {
    if (row.phase === 'cancelled') counts.cancelled++;
    else if (row.error || row.phase === 'failed' || row.phase === 'waiting_for_you' || row.phase === 'interrupted') counts.attention++;
    else if (row.phase === 'queued') counts.waiting++;
    else if (row.phase === 'rendering' || row.phase === 'preparing' || row.phase === 'saving') counts.active++;
    else counts.ready++;
  }
  return counts;
}

export interface TrayGroup {
  id: string;
  title: string;
  location: Job['location'];
  roots: Job[];
  rows: RenderRow[];
  counts: ReturnType<typeof countsFor>;
  active: boolean;
  unsaved: boolean;
  output?: DeliveryResult;
  retryFailed?: () => void;
  repeat?: () => void;
  permitted?: () => boolean;
  expired: boolean;
}

function pending(j: Job): boolean {
  return j.status === 'running' || j.status === 'queued' || j.phase === 'saving';
}

function groupOf(id: string, roots: Job[], children: Job[]): TrayGroup {
  const first = roots[0]!;
  const capture = first.capture!;
  const batch = batches.get(capture);
  const output = jobDelivery(first.id);
  const expired = !permitted(batch?.permitted) || !permitted(output?.file?.permitted) || !!first.outputExpired;
  const active = roots.some(pending) || !!batch?.rows.some(row => row.delivery?.busy);
  const latest = new Map<string, Job>();
  for (const job of children.length ? children : roots) {
    const key = job.capture?.childId ?? job.id;
    if ((latest.get(key)?.attempt ?? 0) <= job.attempt) latest.set(key, job);
  }
  const rows = batch ? batch.rows.map(row => {
    if (row.delivery) {
      const state = row.delivery.state;
      const phase: JobPhase = state === 'saved' || state === 'saving' ? state :
        state === 'failed' ? 'waiting_for_you' : 'ready_to_save';
      return { ...row, phase, error: row.delivery.error ?? undefined };
    }
    if (row.phase !== 'queued' && row.phase !== 'rendering') return row;
    if (first.status === 'cancelled') return { ...row, phase: 'cancelled' as const };
    if (first.status === 'failed') return { ...row, phase: 'failed' as const, error: first.error };
    const child = latest.get(row.id);
    return child?.status === 'queued' ? { ...row, phase: child.phase } : row;
  }) : Array.from(latest.values(), fromJob);
  const counts = countsFor(rows);
  const unsaved = !expired && (!!output && output.state !== 'saved' ||
    rows.some(r => r.delivery && !r.delivery.disposed && r.delivery.state !== 'saved'));
  return {
    id, roots, rows, counts, active, unsaved, expired, location: first.location,
    title: batch ? capture.destination : first.title,
    output: expired ? undefined : output, permitted: batch?.permitted,
    retryFailed: !active && !expired ? batch?.retryFailed : undefined,
    repeat: !active && !expired ? batch?.repeat ?? repeatSettings(first.id) : undefined,
  };
}

/** Use the actual queue order, including a coordinator's pending reservation.
 * Quiet children contribute to their owner but never get a second surface. */
export function selectRenderTray(jobs: readonly Job[]) {
  const roots = new Map<string, Job[]>();
  const children = new Map<string, Job[]>();
  const queue: string[] = [];
  for (const job of jobs) {
    if (!job.capture) continue;
    if (job.parentId) {
      if (job.capture.childId !== 'package') {
        const rows = children.get(job.parentId) ?? [];
        rows.push(job);
        children.set(job.parentId, rows);
      }
    } else if (!job.quiet) {
      const key = job.capture.groupId && job.capture.childId
        ? JSON.stringify([job.location, job.capture.groupId, job.capture.revision]) : job.id;
      const list = roots.get(key) ?? [];
      list.push(job);
      roots.set(key, list);
    }
  }
  const visible = new Set(Array.from(roots.values()).flat().map(j => j.id));
  for (const job of jobs) {
    const key = job.parentId ?? job.id;
    if (!job.external && job.status === 'queued' && visible.has(key)) queue.push(key);
  }
  const groups = Array.from(roots, ([id, list]) => groupOf(id, list, children.get(list[0]!.id) ?? []));
  const order = (g: TrayGroup) => {
    const index = queue.indexOf(g.roots[0]!.id);
    return index < 0 ? -1 : index;
  };
  groups.sort((a, b) => order(a) - order(b));
  return { groups, queue };
}

registerTrayUnsavedCheck(jobs => selectRenderTray(jobs).groups.some(g => g.location === 'this-tab' && g.unsaved));
