// SPDX-License-Identifier: MPL-2.0
import { cancelJob, jobPhase, renderTrayActive, startJob, trackDelivery, type JobHandle } from './jobs.ts';
import type { DeliveryResult } from './delivery-result.ts';
import { isRaster, permitted } from './render-tray-model.ts';
import { isTauriShell } from './native-shell.ts';

/** The apps have no second tab to show a file in, so there is no Open to offer. */
export const canOpenOutput = (): boolean => !isTauriShell();

export function openOutput(result: DeliveryResult): void {
  const file = result.file;
  if (!file || !isRaster(file.blob) || !permitted(file.permitted)) return;
  const url = URL.createObjectURL(file.blob);
  try { window.open(url, '_blank', 'noopener,noreferrer'); }
  finally { window.setTimeout(() => URL.revokeObjectURL(url), 60_000); }
}

function directJob(title: string, format: string, recovered = false) {
  return startJob({ title, heavy: false, recovered, capture: {
    revision: crypto.randomUUID(), settings: { format }, destination: 'download',
  } });
}

/** Fast stills stay inline. A slow render or one that outlives the bar
 * transfers presentation only. The bridge already owns the render. */
export function directRender(title: string, format: string) {
  let job: JobHandle | undefined;
  const show = () => {
    if (job || !renderTrayActive()) return;
    job = directJob(title, format);
    jobPhase(job, 'rendering');
  };
  const timer = setTimeout(show, 900);
  return {
    delivery(detached: boolean) {
      clearTimeout(timer);
      if (detached) show();
      return job;
    },
    failed(message?: string) {
      if (!job) return false;
      if (message) job.fail(message);
      else cancelJob(job.id);
      return true;
    },
    close() { clearTimeout(timer); job?.settle(); },
  };
}

/** The bar is going away. Keep unconfirmed bytes without downloading again. */
export function retainInline(result: DeliveryResult): boolean {
  if (!renderTrayActive() || !result.file || result.state === 'saved') return false;
  const job = directJob(result.file.filename, result.file.blob.type, true);
  trackDelivery(job, result);
  job.finish();
  return true;
}
