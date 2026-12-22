// SPDX-License-Identifier: MPL-2.0
import { directExportActive, observeExports } from '../bridge/export-progress.ts';
import { renderBusy, subscribe } from './jobs.ts';
import { previewDeadline } from './preview-deadline.ts';
/**
 * One idle queue shared by the gallery grid and featured strips.
 *
 * Two kinds of task. Reading a look that is already stored (a baked file or the
 * preview store) runs on the next idle callback. Drawing a look that is not stored
 * yet (`draw: true`) also waits for the draw gate (lib/preview-work-gate.ts: the page
 * at rest, and the device's own limits), and comes after every read the queue holds.
 * Draws are serial. Up to four equally urgent cover reads can share an
 * idle turn so returning to a saved grid does not cost a frame per picture.
 */
export type PreviewMeasure = (tile: Element) => DOMRect;

export interface PreviewTask {
  /** Lower runs first; null parks the task until the view makes it relevant. */
  priority(measure: PreviewMeasure): number | null;
  stale?(): boolean;
  run(): Promise<void>;
  /** Draws a look that is not stored yet (see the header). */
  draw?: boolean;
  /** A cover read that can share an idle turn. Never set on a renderer. */
  coverRead?: boolean;
}

type Schedule = (callback: () => void) => () => void;

/** When a draw may run, and how to hear that it may run again. */
export interface DrawGate {
  allowed(): boolean;
  whenMayResume(fn: () => void): void;
}

const idle: Schedule = callback => {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(callback, { timeout: 3000 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(callback, 60);
  return () => clearTimeout(id);
};

export function createPreviewQueue(
  schedule: Schedule = idle,
  onError: (error: unknown) => void = error => console.warn('Preview render failed', error),
  timeoutMs = 60_000,
  drawGate?: DrawGate,
) {
  let tasks: PreviewTask[] = [];
  let cancel: (() => void) | undefined;
  let running = false;
  let destroyed = false;
  let paused = false;
  /** Waiting for the draw gate to say a draw may run again. */
  let gateWait = false;
  /** Short holds from moving strips (a Cover Flow swipe), counted so two strips and
   *  the welcome dialog's setPaused never release each other's pause. */
  let holds = 0;
  const exporting = () => directExportActive() || renderBusy();
  const halted = (): boolean => destroyed || paused || holds > 0 || exporting();
  const sync = () => {
    if (exporting()) { cancel?.(); cancel = undefined; }
    else wake();
  };
  const unsubscribe = subscribe(sync);
  const stopObserving = observeExports(sync);

  function waitForGate(): void {
    if (gateWait || !drawGate) return;
    gateWait = true;
    drawGate.whenMayResume(() => { gateWait = false; wake(); });
  }

  function fire(): void {
    cancel = undefined;
    if (halted()) return;
    // Choose AFTER yielding: a newly queued cover always outranks an extra
    // template, including one that was waiting when this idle was requested.
    tasks = tasks.filter(task => !task.stale?.());
    const drawOk = !drawGate || drawGate.allowed();
    // The cover and every alternate look share a tile. Measure once while
    // choosing this job, then discard the positions before the next idle turn.
    const rects = new Map<Element, DOMRect>();
    const measure: PreviewMeasure = tile => {
      const known = rects.get(tile);
      if (known) return known;
      const rect = tile.getBoundingClientRect();
      rects.set(tile, rect);
      return rect;
    };
    const chosen: number[] = [];
    let best = Infinity;
    let batchSize = 1;
    tasks.forEach((task, i) => {
      if (task.draw && !drawOk) return;
      const priority = task.priority(measure);
      if (priority === null) return;
      if (priority < best) {
        chosen.length = 0;
        chosen.push(i);
        best = priority;
        batchSize = best === 0 && task.coverRead && !task.draw ? 4 : 1;
      } else if (priority === best && chosen.length < batchSize && task.coverRead && !task.draw) {
        chosen.push(i);
      }
    });
    if (!chosen.length && !drawOk) {
      if (tasks.some(task => task.draw && task.priority(measure) !== null)) waitForGate();
      return;
    }
    if (!chosen.length) return;
    const batch = chosen.map(i => tasks[i]!);
    for (const i of chosen.reverse()) tasks.splice(i, 1);
    running = true;
    const run = (task: PreviewTask) => previewDeadline(Promise.resolve().then(() => task.run()), timeoutMs).catch(onError);
    void Promise.all(batch.map(run)).finally(() => {
      running = false;
      wake();
    });
  }

  function wake(): void {
    if (halted() || running || cancel || !tasks.length) return;
    cancel = schedule(fire);
  }

  return {
    add(task: PreviewTask): void { if (!destroyed) { tasks.push(task); wake(); } },
    wake,
    setPaused(value: boolean): void {
      paused = value;
      if (paused) { cancel?.(); cancel = undefined; }
      else wake();
    },
    /** Hold the queue until the returned release is called (once; later calls do
     *  nothing). A render already running finishes; nothing new starts meanwhile. */
    hold(): () => void {
      holds++;
      cancel?.();
      cancel = undefined;
      let held = true;
      return () => {
        if (!held) return;
        held = false;
        holds--;
        wake();
      };
    },
    destroy(): void { unsubscribe(); stopObserving(); destroyed = true; tasks = []; cancel?.(); cancel = undefined; },
  };
}

export type PreviewQueue = ReturnType<typeof createPreviewQueue>;

/**
 * Hold a queue while the person scrolls the page or types, and take it up again after a
 * short rest. One live render is a few hundred milliseconds of main-thread work, so none
 * should start under a moving page. Returns the undo.
 *
 * The window's own scroll only: a strip that drifts sends scroll events all the time,
 * and those do not bubble this far.
 */
export function holdWhileBusy(queue: Pick<PreviewQueue, 'hold'>, target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window, restMs = 350): () => void {
  let release: (() => void) | null = null;
  let rest: ReturnType<typeof setTimeout> | undefined;
  const busy = (): void => {
    release ??= queue.hold();
    clearTimeout(rest);
    rest = setTimeout(() => { release?.(); release = null; }, restMs);
  };
  const onPointerMove = (event: Event): void => {
    if (((event as PointerEvent | undefined)?.buttons ?? 0) > 0) busy();
  };
  const types = ['scroll', 'wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown', 'dragover'] as const;
  for (const type of types) target.addEventListener(type, busy, { passive: true });
  target.addEventListener('pointermove', onPointerMove, { passive: true });
  return () => {
    for (const type of types) target.removeEventListener(type, busy);
    target.removeEventListener('pointermove', onPointerMove);
    clearTimeout(rest);
    release?.();
    release = null;
  };
}
