// SPDX-License-Identifier: MPL-2.0
/**
 * usage-events - the neutral seam between the places that know something was used and
 * the optional reporter that counts for a connected workspace.
 *
 * With no reporter installed, which is every app that is not signed in to a workspace,
 * each call here returns at once: nothing is kept, queued or sent. The reporter
 * (org/usage-reports.ts) is installed only by a member session on a workspace whose
 * policy asks for counts, and it decides what may leave.
 *
 * Callers pass labels, never content: a tool id, a file format, a catalog asset id. The
 * types below are the whole vocabulary, so a name, a file name or an input value has no
 * field to travel in.
 */
export type UsageEvent =
  | { event: 'tool.open'; attrs: { toolId: string } }
  | { event: 'render.export'; attrs: { toolId?: string; format: string; destination: 'download' | 'send' | 'batch' } }
  | { event: 'session.save'; attrs: { toolId?: string; projectId?: string } }
  | { event: 'catalog.asset-use'; attrs: { assetId: string } }
  | { event: 'catalog.asset-download'; attrs: { assetId: string; via: 'direct' | 'zip' } };

export interface UsageReporter {
  note(event: UsageEvent): void;
  /** The tool now on screen, or null when the view is not a tool. */
  toolView(toolId: string | null): void;
}

let reporter: UsageReporter | null = null;
let currentTool: string | null = null;

/** Install the reporter; the returned function removes this one and no later one. */
export function setUsageReporter(next: UsageReporter): () => void {
  reporter = next;
  // The workspace can answer after the first tool opened: count the one on screen.
  if (currentTool) next.toolView(currentTool);
  return () => { if (reporter === next) reporter = null; };
}

/** Whether a connected workspace is being sent counts at the moment. */
export function usageReported(): boolean {
  return reporter !== null;
}

/** Counting is an extra: a fault in the reporter never reaches the work being counted. */
function tell(run: (to: UsageReporter) => void): void {
  if (!reporter) return;
  try { run(reporter); } catch (e) { console.warn('[usage] not counted', e); }
}

export function noteUsage(event: UsageEvent): void {
  tell((to) => to.note(event));
}

export function noteToolView(toolId: string | null): void {
  currentTool = toolId;
  tell((to) => to.toolView(toolId));
}

/** One finished batch: an export for each file, by its extension. */
export function noteBatchExport(names: readonly unknown[]): void {
  for (const name of names) {
    // The extension only: a name with none must not stand in for one.
    const format = /\.([a-z0-9]{1,8})$/i.exec(String(name))?.[1];
    if (format) noteUsage({ event: 'render.export', attrs: { format, destination: 'batch' } });
  }
}

/** A catalog id is a path of plain names. Ids made on the device can carry
 *  what a person did (`capture:` holds the address of the page), and none of those match. */
const CATALOG_ID = /^(?!(?:user|baked)\/)[\w.-]+(?:\/[\w.-]+)+$/;

/** A catalog asset placed or downloaded. The person's own uploads, the files of a team
 *  project and anything made on the device are not catalog items, so they are not counted. */
export function noteAssetUsage(event: 'use' | 'direct' | 'zip', ref: { id: string; meta?: unknown }): void {
  const meta = (ref.meta ?? {}) as { projectId?: unknown; projectFileId?: unknown };
  if (!CATALOG_ID.test(ref.id) || meta.projectId || meta.projectFileId) return;
  noteUsage(event === 'use'
    ? { event: 'catalog.asset-use', attrs: { assetId: ref.id } }
    : { event: 'catalog.asset-download', attrs: { assetId: ref.id, via: event } });
}
