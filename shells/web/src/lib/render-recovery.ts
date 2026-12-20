// SPDX-License-Identifier: MPL-2.0
import { captureData, projectRender } from './jobs.ts';

export interface Recipe {
  id: string;
  groupId: string;
  toolId: string;
  scope: string;
  slot: string;
  revision: string;
  settings: { format: string };
  destination: 'download';
  phase: 'queued' | 'rendering' | 'saving';
  timestamp: number;
}

export interface RecipeStore {
  list(scope: string): Promise<Recipe[]>;
  put(row: Recipe): Promise<void>;
  remove(scope: string, id: string): Promise<void>;
}

export async function digest(data: unknown) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

export class UnrecoverableSourceError extends Error {}

type Run = (row: Recipe, mark: (phase: Recipe['phase']) => Promise<void>) => Promise<void>;

// The browser owns this lease until the callback settles or its realm dies.
// A sleeping tab cannot lose ownership to a faster heartbeat.
export function recovery(scope: string, store: RecipeStore, locks: LockManager, run: Run) {
  const visible = new Set<string>();
  let stopped = false;
  let version = 0;
  const key = (id: string) => 'recover:' + scope + ':' + id;
  function hide(id: string) {
    visible.delete(id);
    projectRender(key(id));
  }
  async function claim(id: string, initial?: Recipe, discard = false, driver = run) {
    await locks.request(key(id), { ifAvailable: true }, async lock => {
      if (!lock) throw new Error('This render is active in another tab.');
      const row = initial ?? (await store.list(scope)).find(r => r.scope === scope && r.id === id);
      if (stopped) return;
      version++;
      if (!row) { hide(id); return; }
      if (discard) { await store.remove(scope, id); hide(id); return; }
      if (!initial && row.phase === 'saving') throw new Error('Output expired. Check your downloads.');
      let latest = row;
      const mark = async (phase: Recipe['phase']) => {
        if (stopped) throw new Error('Workspace changed.');
        latest = { ...row, phase, timestamp: Date.now() };
        await store.put(latest);
        if (stopped) throw new Error('Workspace changed.');
      };
      try {
        await mark('queued');
        hide(id);
        await driver(row, mark);
        if (!stopped) await store.remove(scope, id);
      } catch (error) {
        if (!stopped && !initial) show(latest, error instanceof Error ? error : new Error('Cannot resume this session.'));
        if (!stopped && initial && latest.phase !== 'saving') await store.remove(scope, id);
        throw error;
      }
    });
  }
  function show(row: Recipe, problem?: Error) {
    const id = key(row.id);
    const expired = row.phase === 'saving';
    visible.add(row.id);
    projectRender(id, {
      id, title: row.toolId + ' · ' + row.settings.format, createdAt: row.timestamp,
      capture: captureData({ revision: row.revision, settings: row.settings, destination: row.destination, groupId: row.groupId }),
      location: 'this-tab', recovered: true, heavy: false, cancellable: false, progress: null,
      actions: [], attempt: 1, phase: 'interrupted', status: 'failed',
      external: { badge: 'This device', summary: expired ? 'Output expired. Check your downloads.' : problem?.message ?? 'Interrupted. Resume renders the saved revision again.',
        commands: { ...(!expired && !(problem instanceof UnrecoverableSourceError) ? { resume: () => claim(row.id) } : {}), remove: () => claim(row.id, undefined, true) } },
    });
  }
  return {
    start: (row: Recipe, driver = run) => claim(row.id, row, false, driver),
    stop() { stopped = true; version++; for (const id of visible) hide(id); },
    async refresh() {
      const reading = ++version;
      const rows = await store.list(scope);
      const held = new Set((await locks.query()).held?.map(lock => lock.name));
      if (stopped || reading !== version) return;
      const missing = new Set(visible);
      for (const row of rows) {
        if (row.scope !== scope || held.has(key(row.id))) continue;
        missing.delete(row.id);
        if (!visible.has(row.id)) show(row);
      }
      for (const id of missing) hide(id);
    },
  };
}
