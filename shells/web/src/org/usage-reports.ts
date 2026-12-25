// SPDX-License-Identifier: MPL-2.0
/**
 * Usage counts for the connected workspace: `POST /api/v1/telemetry`.
 *
 * WHEN. Only while a member is signed in to a workspace whose org-config says
 * `telemetry.level` is `aggregate` or `standard`. An absent or unknown level sends
 * nothing. org/index.ts starts this module and stops it before the session changes.
 *
 * WHERE. Only to the workspace the session belongs to. The address is read again before
 * every request: leaving a workspace, or changing it, drops what is waiting instead of
 * sending it to the next address or to the app's own origin.
 *
 * WHAT. The labels in lib/usage-events.ts, copied field by field. A tool this device
 * installed itself is not in the workspace's catalog, so it is counted with no tool id.
 * Whether a person's name goes with the counts is the workspace's rule, applied by the
 * workspace; org/usage-settings.ts shows it and asks.
 *
 * HOW. In memory, in batches, best effort. Nothing is written to the device, a batch that
 * fails is tried once more, and a refusal stops the counts for this page load.
 */
import { ENGINE_VERSION } from '../../../../engine/src/version.ts';
import { getInstanceBase, instanceFetch, instancePath } from '../lib/instance.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { setUsageReporter, type UsageEvent } from '../lib/usage-events.ts';
import { viewingAs } from './view-as.ts';

export const USAGE_PATH = '/api/v1/telemetry';
/** Well under the workspace's own limit of 500 events a request. */
const BATCH = 100;
/** Waiting events kept while the workspace cannot be reached; the oldest go first. */
const MAX_WAITING = 1000;
const SEND_EVERY_MS = 60_000;
/** A shorter look is a glance at another tab, not a stretch of work. */
const MIN_STRETCH_SECONDS = 5;
const MAX_STRETCH_SECONDS = 12 * 60 * 60;

export interface UsageTelemetry { level?: string }
interface WireEvent { event: string; at: string; attrs: Record<string, string> }

/** Whether this workspace asks for usage counts. */
export function wantsUsage(telemetry: UsageTelemetry | null | undefined): boolean {
  return telemetry?.level === 'aggregate' || telemetry?.level === 'standard';
}

interface ToolList { tools?: Array<{ id: string }> }

/** Whether the workspace's catalog lists this tool. */
function catalogTool(id: string): boolean {
  const w = window as Window & { __toolIndex?: ToolList; __toolIndexSlim?: ToolList };
  return !!(w.__toolIndex ?? w.__toolIndexSlim)?.tools?.some((tool) => tool.id === id);
}

/** An event as it is sent. The catalog can load after the first tool opened, so a tool id
 *  is checked here, when the event leaves: one the catalog does not list stays behind. */
function wire({ event, at, attrs }: WireEvent): WireEvent {
  const { toolId, ...rest } = attrs;
  return { event, at, attrs: toolId && catalogTool(toolId) ? { toolId, ...rest } : rest };
}

export function startUsageReports(): () => void {
  const base = getInstanceBase();
  const shell = isTauriShell() ? 'tauri' : 'web';
  let waiting: WireEvent[] = [];
  let stopped = false;
  let sending = false;
  let toolId: string | null = null;
  // The start of the stretch on screen, or null while the page is hidden.
  let shellSince: number | null = document.visibilityState === 'hidden' ? null : Date.now();
  let toolSince: number | null = null;

  const add = (event: string, attrs: Record<string, string | undefined>): void => {
    if (stopped || viewingAs()) return;
    const kept = Object.fromEntries(Object.entries(attrs).filter((entry): entry is [string, string] => !!entry[1]));
    waiting.push({ event, at: new Date().toISOString(), attrs: kept });
    if (waiting.length > MAX_WAITING) waiting = waiting.slice(-MAX_WAITING);
    if (waiting.length >= BATCH) void send();
  };

  const endStretch = (since: number | null, event: 'session.tool' | 'session.shell'): void => {
    if (since === null) return;
    const seconds = Math.min(MAX_STRETCH_SECONDS, Math.round((Date.now() - since) / 1000));
    if (seconds < MIN_STRETCH_SECONDS) return;
    add(event, event === 'session.tool' ? { toolId: toolId ?? undefined, seconds: String(seconds) } : { shell, seconds: String(seconds) });
  };

  const post = async (events: WireEvent[], leaving: boolean): Promise<'sent' | 'retry' | 'refused'> => {
    try {
      const res = await instanceFetch(instancePath(USAGE_PATH), {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ events: events.map(wire) }),
        // The last batch must outlive the page that is closing.
        ...(leaving ? { keepalive: true } : {}),
      });
      if (res.ok) return 'sent';
      return res.status === 429 || res.status >= 500 ? 'retry' : 'refused';
    } catch { return 'retry'; }
  };

  const send = async (leaving = false): Promise<void> => {
    if (stopped || (sending && !leaving)) return;
    if (getInstanceBase() !== base) { stop(); return; }
    if (!waiting.length) return;
    sending = true;
    const batch = waiting.splice(0, BATCH);
    let result = await post(batch, leaving);
    if (result === 'retry' && !leaving && !stopped && getInstanceBase() === base) result = await post(batch, false);
    sending = false;
    // Signed out, turned away or no such route: this workspace is not taking counts.
    if (result === 'refused') stop();
  };

  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      endStretch(toolSince, 'session.tool');
      endStretch(shellSince, 'session.shell');
      toolSince = shellSince = null;
      void send(true);
    } else {
      shellSince ??= Date.now();
      if (toolId) toolSince ??= Date.now();
    }
  };

  const reporter = {
    note(e: UsageEvent): void {
      switch (e.event) {
        case 'tool.open': add(e.event, { toolId: e.attrs.toolId }); break;
        case 'render.export': add(e.event, { toolId: e.attrs.toolId, format: e.attrs.format.toLowerCase(), destination: e.attrs.destination }); break;
        case 'session.save': add(e.event, { toolId: e.attrs.toolId, projectId: e.attrs.projectId }); break;
        case 'catalog.asset-use': add(e.event, { assetId: e.attrs.assetId }); break;
        case 'catalog.asset-download': add(e.event, { assetId: e.attrs.assetId, via: e.attrs.via }); break;
      }
    },
    toolView(next: string | null): void {
      endStretch(toolSince, 'session.tool');
      toolId = next;
      toolSince = next && document.visibilityState !== 'hidden' ? Date.now() : null;
      if (next) reporter.note({ event: 'tool.open', attrs: { toolId: next } });
    },
  };

  const timer = setInterval(() => { void send(); }, SEND_EVERY_MS);
  document.addEventListener('visibilitychange', onVisibility);
  add('app.boot', { shell, engine: ENGINE_VERSION });
  const remove = setUsageReporter(reporter);

  /** End at once. What is waiting is dropped: it belonged to the session that ended. */
  function stop(): void {
    stopped = true;
    waiting = [];
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    remove();
  }
  return stop;
}
