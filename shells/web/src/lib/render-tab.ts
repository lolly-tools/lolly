// SPDX-License-Identifier: MPL-2.0
import { hasUnsavedTrayOutputs, jobsSnapshot, subscribe } from './jobs.ts';

const marker = 'lolly:render-in-progress';

export function hasLocalRender(jobs = jobsSnapshot()): boolean {
  return jobs.some(j => j.location === 'this-tab' && (j.capture || j.heavy) &&
    (j.status === 'queued' || j.status === 'running' || j.phase === 'saving'));
}

/** A session marker can survive a killed page. Never store titles, sources or handles.
 * A new tab can inherit session storage, so only report a known reload or restoration. */
export function guardRenderTab(target: Window, restored: boolean, interrupted: () => void): () => void {
  const warn = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = true;
  };
  let armed = false;
  let marked = false;
  try {
    const previous = target.sessionStorage.getItem(marker);
    target.sessionStorage.removeItem(marker);
    if (restored && previous === '1') interrupted();
  } catch { /* Storage can be disabled. The warning still works. */ }
  const sync = (jobs: ReturnType<typeof jobsSnapshot>) => {
    const active = hasLocalRender(jobs);
    const protect = active || jobs.some(j => j.external?.uploading) || hasUnsavedTrayOutputs(jobs);
    if (armed !== protect) {
      armed = protect;
      if (armed) target.addEventListener('beforeunload', warn);
      else target.removeEventListener('beforeunload', warn);
    }
    if (marked === active) return;
    marked = active;
    try {
      if (active) target.sessionStorage.setItem(marker, '1');
      else target.sessionStorage.removeItem(marker);
    } catch { /* best effort */ }
  };
  const stop = subscribe(sync);
  sync(jobsSnapshot());
  return () => { stop(); target.removeEventListener('beforeunload', warn); };
}
