// SPDX-License-Identifier: MPL-2.0
/**
 * Async job registry - the async-job foundation (plans/124 section 9, WP-F).
 *
 * A tiny, framework-free, DOM-free singleton that models long-running work
 * (video matte/crop/upscale, a big retouch run) as observable JOBS with a
 * lifecycle. It is the contract the global progress toast (lib/job-toast.ts)
 * subscribes to, and the surface WP-G's video pipeline drives from a worker
 * callback. Deliberately no imports: pure state + pub/sub, so it unit-tests
 * headless and can be exercised from any realm.
 *
 * WHY A SERIAL QUEUE
 * A "heavy" job (the default) claims a single process-wide slot: only one runs
 * at a time. wasm inference and a streaming WebCodecs transcode each want most
 * of the tab's address space, so two in flight is the OOM the queue exists to
 * prevent (the same "concurrency 1" rule pro/run-overlay.ts states for a batch
 * render, made global here). A caller marks a cheap job `heavy: false` to opt
 * out and run immediately alongside a heavy one.
 *
 * HOW A CALLER DRIVES ONE (the WP-G contract)
 *   const job = startJob({ title: t('Removing background'), cancel: () => abort() });
 *   try {
 *   await job.started;               // your turn in the serial queue (immediate if idle)
 *   if (job.cancelled) return;       // cancelled while still queued
 *   for (…each frame…) {
 *     if (job.cancelled) return;     // cooperative: poll between frames
 *     job.progress(i, frameCount);   // 0 total ⇒ indeterminate bar
 *   }
 *   job.finish(outputAsset);         // or job.fail(err)
 *   } finally { job.settle(); }
 *
 * `runJob(opts, work)` wraps that await-started / finish / fail dance for the
 * common case; the raw handle stays for a worker-callback driver that reports
 * from outside a single async function.
 *
 * Recovery and Work publish separate snapshots without reserving local slots.
 */

import type { DeliveryResult } from './delivery-result.ts';

export type Schedule = 'render_now' | 'queue_next' | 'add_to_queue';
export type JobAction = Schedule | 'promote' | 'cancel' | 'retry' | 'save';
export type JobPhase = 'queued' | 'preparing' | 'rendering' | 'saving' | 'waiting_for_you'
  | 'ready_to_save' | 'saved' | 'failed' | 'cancelled' | 'interrupted' | 'done';

export interface RenderCapture {
  readonly revision: string;
  readonly settings: Readonly<Record<string, unknown>>;
  readonly destination: string;
  readonly groupId?: string;
  readonly childId?: string;
  readonly attempt?: number;
}

/** Capture plain render data only. Keep handles, passwords and callbacks out of metadata. */
export function captureData<T>(value: T): T {
  const copy = structuredClone(value);
  function freeze(item: unknown): void {
    if (!item || typeof item !== 'object' || Object.isFrozen(item)) return;
    if (!Array.isArray(item) && Object.getPrototypeOf(item) !== Object.prototype) {
      throw new TypeError('Render metadata must be plain data');
    }
    Object.freeze(item);
    for (const child of Object.values(item)) freeze(child);
  }
  freeze(copy);
  return copy;
}

export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

/** A job's latest progress. `total <= 0` means indeterminate (no known end). */
export interface JobProgress {
  done: number;
  total: number;
  note?: string;
  unit?: 'bytes' | 'items';
}

export type TrayCommand = 'resume' | 'remove' | 'cancel' | 'retry' | 'download' | 'revoke';

/** A registry record. Read-only to subscribers; the registry owns every write. */
export interface Job {
  readonly external?: {
    badge: string;
    summary: string;
    commands: Partial<Record<TrayCommand, () => Promise<void>>>;
    uploading?: boolean;
  };
  readonly id: string;
  readonly title: string;
  /** Heavy jobs share ONE serial slot; light jobs run immediately. Default heavy. */
  readonly heavy: boolean;
  /** Whether a cancel callback was supplied - the toast hides ✕ when it wasn't. */
  readonly cancellable: boolean;
  /** The caller shows this job's progress in its own view, so the toast leaves it out. */
  quiet?: boolean;
  readonly parentId?: string;
  readonly capture?: RenderCapture;
  readonly recovered?: boolean;
  outputExpired?: boolean;
  readonly location: 'this-tab' | 'work';
  readonly attempt: number;
  readonly actions: readonly JobAction[];
  phase: JobPhase;
  status: JobStatus;
  /** null until the first progress() call - the toast shows an indeterminate bar. */
  progress: JobProgress | null;
  /** Set by finish() - opaque payload (WP-G: the derived asset). */
  result?: unknown;
  /** Set by fail() - a flattened message, never a raw Error (worker-safe). */
  error?: string;
  readonly createdAt: number;
  /** When it reached a terminal state (done/failed/cancelled). */
  endedAt?: number;
}

/** The lifecycle handle returned by startJob - the driver's whole surface. */
export interface JobHandle {
  readonly id: string;
  /**
   * Resolves when it is this job's turn to run: immediately for a light job or
   * an idle heavy queue, otherwise once the prior heavy job settles. Never
   * rejects - a cancel-before-turn resolves it too, so always check
   * {@link JobHandle.cancelled} after awaiting.
   */
  readonly started: Promise<void>;
  /** True once a cancel was requested. Poll it between frames (cooperative). */
  readonly cancelled: boolean;
  /** Report progress. `total <= 0` ⇒ indeterminate. A no-op after a terminal state. */
  progress(done: number, total: number, note?: string, unit?: 'bytes' | 'items'): void;
  /** Mark done and free the heavy slot; preserve cancelled status on late completion. */
  finish(result?: unknown): void;
  /** Mark failed and free the heavy slot; preserve cancelled status on late failure. */
  fail(err: unknown): void;
  /** Release resources after cancelled work has actually stopped. Call from finally. */
  settle(): void;
}

export interface StartJobOpts {
  /** An inline surface has already announced this result. */
  recovered?: boolean;
  parentId?: string;
  capture?: RenderCapture;
  schedule?: Schedule;
  repeat?: () => JobHandle;
  retry?: () => JobHandle;
  canRetry?: () => boolean;
  /** Shown in the toast. Callers pass a `t()`-localized string. */
  title: string;
  /** Invoked (once) by cancelJob(id) - abort the underlying work here. */
  cancel?: () => void;
  /** Serialize this job against other heavy jobs. Default true. */
  heavy?: boolean;
  /** Keep a cancelled active job's slot until finish/fail/settle. Default true. */
  retainSlotOnCancel?: boolean;
  /**
   * Keep the job out of the toast. For work whose view shows its own progress in
   * place and whose result is of no use once that view is gone. The job still
   * takes its turn in the serial queue.
   */
  quiet?: boolean;
}

/** Bound waiting work independently of the single active heavy job. */
export const MAX_QUEUED_HEAVY_JOBS = 32;
export class JobQueueFullError extends Error {
  constructor() { super('Too many jobs are waiting. Wait for one to finish and try again.'); this.name = 'JobQueueFullError'; }
}

/** A change listener - receives an immutable snapshot of every live job. */
export type JobsListener = (jobs: readonly Job[]) => void;

/**
 * How long a terminal job lingers in the list so the toast can show its
 * done/failed state before it disappears. A mutable object (not a bare `let`,
 * which can't be reassigned across a module boundary) so tests can pin it - set
 * `.ms` high to freeze the list, or 0 to prune on the next tick. The
 * HOOK_BUDGET_MS pattern from engine/src/runtime.ts.
 */
export const RETENTION = { ms: 6000 };

// ── Internal state ───────────────────────────────────────────────────────────

interface JobEntry {
  job: Job;
  repeat?: () => JobHandle;
  retry?: () => JobHandle;
  canRetry?: () => boolean;
  delivery?: DeliveryResult;
  unsubscribe?: () => void;
  cancel?: () => void;
  resolveStarted: () => void;
  startedSettled: boolean;
  cancelled: boolean;
  ownsSlot: boolean;
  retainSlotOnCancel: boolean;
  pruneTimer?: ReturnType<typeof setTimeout>;
  /** Set by `dismissJob` on a job still running: it leaves the list as soon as it ends. */
  dismissed?: boolean;
}

const entries: JobEntry[] = [];
const projections = new Map<string, Job>();

export function projectRender(id: string, job?: Job): void {
  if (job) projections.set(id, Object.freeze(job));
  else if (!projections.delete(id)) return;
  emit();
}
const listeners = new Set<JobsListener>();
let seq = 0;

const TERMINAL: ReadonlySet<JobStatus> = new Set<JobStatus>(['done', 'failed', 'cancelled']);
const isTerminal = (s: JobStatus): boolean => TERMINAL.has(s);

/** Emit an immutable snapshot to every subscriber. Never throws out. */
function emit(): void {
  const snap = Object.freeze([...entries.map(snapshot), ...projections.values()]);
  for (const l of [...listeners]) {
    try { l(snap); } catch { /* a listener must never break the registry */ }
  }
}

/** Is a heavy job currently occupying the single slot? */
function heavyBusy(): boolean {
  return entries.some(e => e.job.heavy && e.ownsSlot);
}

/**
 * Start the next queued heavy job if the slot is free. Light jobs never wait,
 * so they are already running by the time they reach the list.
 */
function pump(): void {
  if (heavyBusy()) return;
  const next = entries.find(e => e.job.heavy && e.job.status === 'queued');
  if (!next) return;
  next.job.status = 'running';
  next.job.phase = 'preparing';
  next.ownsSlot = true;
  settleStarted(next);
  emit();
}

/** Resolve a job's `started` promise exactly once. */
function settleStarted(e: JobEntry): void {
  if (e.startedSettled) return;
  e.startedSettled = true;
  e.resolveStarted();
}

/** Mark terminal; retained cancellation keeps its slot until the driver settles. */
function terminate(e: JobEntry, status: 'done' | 'failed' | 'cancelled', phase?: 'interrupted'): void {
  if (isTerminal(e.job.status)) return;
  e.job.status = status;
  try {
    if (status !== 'failed' || (e.canRetry && !e.canRetry())) e.retry = undefined;
  } catch { e.retry = undefined; }
  e.canRetry = undefined;
  if (status !== 'done') e.job.phase = phase ?? status;
  else if (!e.delivery && e.job.phase !== 'saved') e.job.phase = 'done';
  e.job.endedAt = Date.now();
  // A queued job that never ran still needs its awaiter released.
  settleStarted(e);
  if (status !== 'cancelled' || !e.retainSlotOnCancel) e.ownsSlot = false;
  if (!e.ownsSlot && phase !== 'interrupted') scheduleprune(e);
  // A retained cancellation still owns its slot even with a terminal status.
  pump();
  emit();
}

/** A cancellation changes status immediately; resource release follows completion. */
function settle(e: JobEntry): void {
  if (!isTerminal(e.job.status)) terminate(e, 'done');
  if (!e.ownsSlot) return;
  e.ownsSlot = false;
  scheduleprune(e);
  pump();
  emit();
}

/** Drop a terminal job from the list after the retention window. */
function scheduleprune(e: JobEntry): void {
  if (e.pruneTimer) clearTimeout(e.pruneTimer);
  e.pruneTimer = undefined;
  if (e.job.phase === 'saving' && e.delivery && !e.delivery.disposed) return;
  if (e.dismissed) { drop(e); return; }
  if (inRenderTray(e.job)) return;
  const ms = Math.max(0, RETENTION.ms);
  e.pruneTimer = setTimeout(() => {
    drop(e);
  }, ms);
  // Don't keep a headless process alive just to prune a finished job.
  (e.pruneTimer as { unref?: () => void }).unref?.();
}

/** Take a job off the list now. */
function drop(e: JobEntry): void {
  e.unsubscribe?.();
  if (e.pruneTimer) clearTimeout(e.pruneTimer);
  e.pruneTimer = undefined;
  const i = entries.indexOf(e);
  if (i >= 0) { entries.splice(i, 1); emit(); }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Register a job and get its lifecycle handle. A heavy job (default) waits its
 * turn in the serial queue - await `handle.started` before doing the work.
 * Throws JobQueueFullError before registration when the pending limit is reached.
 */
export function startJob(opts: StartJobOpts): JobHandle {
  const heavy = opts.heavy !== false;
  if (heavy && heavyBusy() && entries.filter(e => e.job.heavy && e.job.status === 'queued').length >= MAX_QUEUED_HEAVY_JOBS) {
    throw new JobQueueFullError();
  }
  const id = `job-${++seq}`;
  let resolveStarted!: () => void;
  const started = new Promise<void>(res => { resolveStarted = res; });

  const job: Job = {
    id,
    title: String(opts.title ?? ''),
    heavy,
    cancellable: typeof opts.cancel === 'function',
    ...(opts.quiet ? { quiet: true } : {}),
    ...(opts.recovered ? { recovered: true } : {}),
    parentId: opts.parentId,
    capture: opts.capture && captureData(opts.capture),
    attempt: opts.capture?.attempt ?? 1,
    location: 'this-tab',
    get actions() { return jobActions(entry, false); },
    phase: 'queued',
    status: 'queued',
    progress: null,
    createdAt: Date.now(),
  };
  const entry: JobEntry = { job, repeat: opts.repeat, retry: opts.retry, canRetry: opts.canRetry, cancel: opts.cancel, resolveStarted, startedSettled: false, cancelled: false, ownsSlot: false, retainSlotOnCancel: opts.retainSlotOnCancel !== false };
  const pending = heavy && opts.schedule === 'queue_next' ? entries.findIndex(e => e.job.status === 'queued') : -1;
  if (pending < 0) entries.push(entry);
  else entries.splice(pending, 0, entry);

  // A light job never queues; a heavy job runs now only if the slot is idle.
  if (!heavy) {
    job.status = 'running';
    job.phase = 'preparing';
    entry.ownsSlot = true;
    settleStarted(entry);
    emit();
  } else {
    pump();       // starts THIS job iff the slot was free; emits if it did
    if (job.status === 'queued') emit();   // otherwise announce the new queued job
  }

  const handle: JobHandle = {
    id,
    started,
    get cancelled() { return entry.cancelled; },
    progress(done: number, total: number, note?: string, unit?: 'bytes' | 'items'): void {
      if (isTerminal(job.status)) return;
      if (job.phase === 'preparing') job.phase = 'rendering';
      job.progress = { done, total, ...(note ? { note } : {}), ...(unit ? { unit } : {}) };
      emit();
    },
    finish(result?: unknown): void {
      if (isTerminal(job.status)) { settle(entry); return; }
      if (result !== undefined) job.result = result;
      terminate(entry, 'done');
    },
    fail(err: unknown): void {
      if (isTerminal(job.status)) { settle(entry); return; }
      job.error = errText(err);
      terminate(entry, 'failed');
    },
    settle(): void { settle(entry); },
  };
  return handle;
}

/**
 * Request cancellation: fire the job's cancel callback (once) and mark it
 * cancelled. A no-op on an unknown id or an already-terminal job.
 */
export function cancelJob(id: string): void {
  const e = entries.find(x => x.job.id === id);
  if (!e || isTerminal(e.job.status)) return;
  e.cancelled = true;
  terminate(e, 'cancelled');
  if (e.cancel) {
    const cb = e.cancel;
    e.cancel = undefined;   // once only
    try { cb(); } catch { /* a cancel callback must not strand the registry */ }
  }
}

/** Hand a job's progress to the caller's own view, or back to the toast when that view goes. */
export function quietJob(id: string, quiet: boolean): void {
  const e = entries.find(x => x.job.id === id);
  if (!e || !!e.job.quiet === quiet) return;
  e.job.quiet = quiet;
  emit();
}

/**
 * Take a finished job off the list before its retention window ends: the view said
 * the outcome itself, so the toast need not say it again. A job still running, or a
 * cancelled one still releasing its slot, leaves as soon as it has finished instead.
 * A no-op on an unknown id. It never cancels: use {@link cancelJob} for that.
 */
export function dismissJob(id: string): void {
  const e = entries.find(x => x.job.id === id);
  if (!e) return;
  e.dismissed = true;
  if (isTerminal(e.job.status) && !e.ownsSlot) drop(e);
}

/**
 * Subscribe to job-list changes. Fires ON CHANGE only (not immediately) - read
 * {@link jobsSnapshot} for the current state right after subscribing. Returns
 * an unsubscribe fn.
 */
export function subscribe(listener: JobsListener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function jobActions(e: JobEntry, pendingChild: boolean): readonly JobAction[] {
  const j = e.job;
  const actions: JobAction[] = [];
  if (j.status === 'queued' || pendingChild) actions.push('promote');
  if (!isTerminal(j.status) && j.cancellable) actions.push('cancel');
  if (j.status === 'failed' && e.retry) actions.push('retry');
  if (j.status === 'done' && e.delivery && !e.delivery.disposed && !e.delivery.busy &&
      (j.phase === 'ready_to_save' || j.phase === 'waiting_for_you')) actions.push('save');
  return Object.freeze(actions);
}

function snapshot(e: JobEntry): Job {
  const j = e.job;
  const pendingChild = !j.heavy && j.status === 'running' && entries.some(x => x.job.parentId === j.id && x.job.status === 'queued');
  return Object.freeze({ ...j, phase: pendingChild ? 'queued' : j.phase, actions: jobActions(e, pendingChild), progress: j.progress && Object.freeze({ ...j.progress }) });
}

// Legacy consumers retain a record and read its live fields after later events.
// Captured renders and subscriber events expose point-in-time snapshots.
function record(e: JobEntry): Job {
  return e.job.capture ? snapshot(e) : e.job;
}

export function recordInterruption(title: string, message: string): void {
  const handle = startJob({ title, heavy: false });
  const e = entries.find(x => x.job.id === handle.id);
  if (!e) return;
  e.job.error = message;
  terminate(e, 'failed', 'interrupted');
}

// Boot can take longer than the retention window. Start the clock on first display.
export function interruptionShown(id: string): void {
  const e = entries.find(x => x.job.id === id);
  if (e?.job.phase === 'interrupted' && !e.pruneTimer) scheduleprune(e);
}

export function renderBusy(): boolean {
  return entries.some(e => (e.job.heavy || e.job.capture) && (e.ownsSlot || e.job.status === 'queued'));
}

export function schedulingActions(): readonly Schedule[] {
  return [heavyBusy() ? 'queue_next' : 'render_now', 'add_to_queue'];
}

/** Move only waiting reservations. A coordinator moves its one pending child. */
export function moveQueuedJob(id: string, target: string): void {
  const position = (key: string) => entries.findIndex(({ job }) =>
    job.status === 'queued' && (job.id === key || job.parentId === key));
  const from = position(id);
  const to = position(target);
  if (from < 0 || to < 0 || from === to) return;
  entries.splice(to, 0, ...entries.splice(from, 1));
  emit();
}

export function promoteJob(id: string): void {
  const i = entries.findIndex(e => (e.job.id === id || e.job.parentId === id) && e.job.status === 'queued');
  const first = entries.findIndex(e => e.job.status === 'queued');
  if (i <= first) return;
  entries.splice(first, 0, ...entries.splice(i, 1));
  emit();
}

export function retryJob(id: string): JobHandle | undefined {
  const e = entries.find(x => x.job.id === id && x.job.status === 'failed');
  if (!e?.retry || heavyBusy() && entries.filter(x => x.job.status === 'queued').length >= MAX_QUEUED_HEAVY_JOBS) return;
  const retry = e.retry;
  e.retry = undefined;
  try { return retry(); }
  catch (error) { e.retry = retry; throw error; }
}

export function jobPhase(handle: JobHandle, phase: 'rendering' | 'saving' | 'saved'): void {
  const e = entries.find(x => x.job.id === handle.id);
  if (e?.job.status !== 'running') return;
  e.job.phase = phase;
  emit();
}

/** A delivery can change after rendering settles. Only the writer confirms a save. */
export function trackDelivery(handle: JobHandle, delivery: DeliveryResult): void {
  const e = entries.find(x => x.job.id === handle.id);
  if (e?.job.status !== 'running') return;
  e.unsubscribe?.();
  e.delivery = delivery;
  e.job.outputExpired = false;
  const update = () => {
    if (e.cancelled || e.job.status === 'failed' || delivery.disposed) return;
    e.job.phase = delivery.state === 'saved' ? 'saved' : delivery.state === 'saving' ? 'saving'
      : delivery.state === 'failed' || delivery.lastOutcome === 'cancelled' ? 'waiting_for_you' : 'ready_to_save';
    if (e.job.status === 'done') scheduleprune(e);
    emit();
  };
  const dispose = () => {
    e.unsubscribe?.();
    e.unsubscribe = undefined;
    e.delivery = undefined;
    if (e.cancelled || e.job.status === 'failed') return;
    if (e.job.phase === 'saving') {
      e.job.phase = 'cancelled';
      if (e.job.status === 'done') scheduleprune(e);
    } else if (e.job.phase === 'ready_to_save' || e.job.phase === 'waiting_for_you') {
      e.job.phase = 'done';
      e.job.outputExpired = true;
    }
    emit();
  };
  e.unsubscribe = delivery.subscribe(update, dispose);
  if (delivery.disposed) dispose();
  else update();
}

export function saveJob(id: string): void {
  const e = entries.find(x => x.job.id === id);
  if (!e?.delivery || !snapshot(e).actions.includes('save')) return;
  void (e.delivery.canSave ? e.delivery.save() : e.delivery.retry());
}

// The tray owns captured renders until explicit removal. Other jobs keep the
// short toast lifetime. Neither retention policy reserves a scheduler slot.
let trayActive = false;
let trayUnsavedCheck: ((jobs: readonly Job[]) => boolean) | null = null;
export function registerTrayUnsavedCheck(fn: (jobs: readonly Job[]) => boolean): void {
  trayUnsavedCheck = fn;
}
export function hasUnsavedTrayOutputs(jobs: readonly Job[]): boolean {
  if (!trayActive) return false;
  if (trayUnsavedCheck) return trayUnsavedCheck(jobs);
  for (const j of jobs) {
    if (j.location !== 'this-tab' || !inRenderTray(j) || j.outputExpired) continue;
    const d = jobDelivery(j.id);
    if (d && !d.disposed && d.state !== 'saved') return true;
  }
  return false;
}
export function inRenderTray(job: Job): boolean {
  return trayActive && !!job.capture && !job.quiet && !job.parentId;
}

export function setRenderTrayActive(active: boolean): void {
  trayActive = active;
  for (const e of entries) {
    if (e.job.capture && !e.job.quiet && isTerminal(e.job.status) && !e.ownsSlot) scheduleprune(e);
  }
  emit();
}

export function renderTrayActive(): boolean { return trayActive; }

/** Folder exports only know their render settings after asynchronous preflight.
 * Keep their existing heavy reservation when handing them to the tray. */
export function captureBatchJob(handle: JobHandle, capture: RenderCapture): void {
  const entry = entries.find(e => e.job.id === handle.id);
  if (!trayActive || !entry || entry.job.capture || entry.job.quiet || isTerminal(entry.job.status)) return;
  Object.assign(entry.job, { capture: captureData(capture) });
  emit();
}

export function refreshJob(id: string): void {
  if (entries.some(e => e.job.id === id)) emit();
}

export function jobDelivery(id: string): DeliveryResult | undefined {
  return entries.find(e => e.job.id === id)?.delivery;
}

export function repeatSettings(id: string): (() => JobHandle) | undefined {
  const e = entries.find(x => x.job.id === id);
  return e?.job.status === 'done' ? e.repeat : undefined;
}

/** The current jobs, newest last, as an immutable snapshot. */
export function jobsSnapshot(): readonly Job[] {
  return Object.freeze([...entries.map(record), ...projections.values()]);
}

/** Jobs still queued or running - what the toast counts as "active". */
export function activeJobs(): readonly Job[] {
  return entries.filter(e => e.job.status === 'queued' || e.job.status === 'running').map(record);
}

/** Jobs with a booked turn or resources still owned while cancellation settles. */
export function resourceJobs(): readonly Job[] {
  return entries.filter(e => e.job.status === 'queued' || e.ownsSlot).map(record);
}

/**
 * Convenience driver: start a job, wait its turn, run `work`, then finish with
 * its result (or fail on a throw). Returns the work's result, or undefined if
 * the job was cancelled before its turn. Rethrows a work() error after failing
 * the job, so a caller's own catch still sees it.
 */
export async function runJob<T>(opts: StartJobOpts, work: (handle: JobHandle) => Promise<T> | T): Promise<T | undefined> {
  const handle = startJob({ ...opts, retainSlotOnCancel: true });
  try {
    await handle.started;
    if (handle.cancelled) return undefined;
    const result = await work(handle);
    handle.finish(result);
    return handle.cancelled ? undefined : result;
  } catch (err) {
    handle.fail(err);
    throw err;
  } finally {
    handle.settle();
  }
}

/** Flatten any thrown value to a short message (worker errors arrive as strings). */
// Not `lib/util/errors.ts`'s errText: a job with no error still needs a label, and a
// thrown string is its own message.
function errText(err: unknown): string {
  if (err == null) return 'Failed';
  if (typeof err === 'string') return err;
  const m = (err as { message?: unknown }).message;
  return typeof m === 'string' && m ? m : String(err);
}

/** Test-only: drop every job and listener, and clear pending prune timers. */
export function __resetJobsForTest(): void {
  for (const e of entries) { e.unsubscribe?.(); if (e.pruneTimer) clearTimeout(e.pruneTimer); }
  trayActive = false;
  entries.length = 0;
  projections.clear();
  listeners.clear();
  seq = 0;
}
