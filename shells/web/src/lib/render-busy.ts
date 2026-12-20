// SPDX-License-Identifier: MPL-2.0
/**
 * Whether a real render is running: an export, a batch, a folder download. Idle
 * preview work (lib/preview-idle.ts) waits while one is, so a picture redraw never
 * competes with something the person asked for. A counter, not a flag, because
 * batch renders overlap.
 */
let running = 0;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of [...listeners]) {
    try { fn(); } catch { /* a listener cannot interrupt an active render */ }
  }
}

/** Mark a render as started; call the returned function when it ends. */
export function beginRender(): () => void {
  const wasIdle = running === 0;
  running++;
  if (wasIdle) notify();
  let ended = false;
  return () => {
    if (!ended) {
      ended = true;
      running = Math.max(0, running - 1);
      if (running === 0) notify();
    }
  };
}

/** Observe transitions between idle and busy render states. */
export function observeRenderBusy(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** True while any render that is not a preview is running. */
export function renderBusy(): boolean {
  return running > 0;
}
