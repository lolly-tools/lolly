// SPDX-License-Identifier: MPL-2.0
import { captureData, projectRender, type Job, type TrayCommand } from '../lib/jobs.ts';

export interface RenderSpec { toolId: string; inputs: Record<string, unknown>; format: string }
interface Info {
  instance: string;
  durability: 'ephemeral' | 'durable';
  retentionDays: number;
  delegation: boolean;
}
type Command = 'cancel' | 'retry' | 'download' | 'revoke';
interface Fact {
  id: string;
  correlationId: string;
  retryOf?: string;
  attempt?: number;
  toolId: string;
  format: string;
  inputRevision: string;
  renditionRevision: string;
  statusSeq?: number;
  sequence?: number;
  state?: string;
  rendering?: string;
  phase?: string;
  distribution?: string;
  reason?: string;
  receipt?: string;
  scheduled?: string;
  availableAt?: string;
  destination?: string;
  deliveryId?: string;
  queuePosition?: number;
  result?: { href: string; eligibleForExpiryAt?: string | null } | null;
  capabilities: Partial<Record<Command | 'deliver' | 'retryDelivery', boolean>>;
}
interface Page extends Info { jobs: Fact[]; nextOffset?: number | null }
interface Ack extends Info { job: Fact }
type Transport = (path: string, init: RequestInit) => Promise<Response>;
const endpoint = '/api/v1/work-renders';
const maker = endpoint + '?view=maker';
const seq = (job: Fact) => job.statusSeq ?? job.sequence ?? -1;

export function disclosure(info: Info, spec: RenderSpec) {
  return [
    info.instance + ' · ' + info.durability,
    info.durability === 'ephemeral' ? 'A restart can lose this render.' : 'Keep this tab open until Work confirms durable acceptance.',
    'Inputs leaving this device for ' + spec.toolId + ' · ' + (Object.keys(spec.inputs).join(', ') || 'defaults'),
    'Output · ' + spec.format + ' · Private download from Lolly Work',
    info.retentionDays ? 'Eligible for expiry after ' + info.retentionDays + ' days.' : 'No automatic expiry specified.',
  ];
}

class HttpError extends Error {
  status: number;
  constructor(status: number) {
    super('Lolly Work request failed (' + status + ').');
    this.status = status;
  }
}

export function workAdapter(fetcher: Transport, download: (blob: Blob, name: string) => void | Promise<unknown>) {
  const accepted = new Map<string, Fact>();
  const badges = new Map<string, string>();
  const pending = new Map<string, { spec: RenderSpec; consent: Info; busy: boolean; recheck?: () => Promise<void> }>();
  let stopped = false;
  let refreshing = false;
  let info: Info | undefined;
  const key = (id: string) => 'work:' + id;
  const uploading = (id: string) => 'upload:' + id;
  function check() { if (stopped) throw new Error('Workspace changed.'); }
  async function request(path: string, body?: object) {
    check();
    const res = await fetcher(path, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
      ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    check();
    if (!res.ok) throw new HttpError(res.status);
    return res;
  }
  async function read<T>(path: string, body?: object): Promise<T> {
    const value = await (await request(path, body)).json();
    check();
    return value;
  }
  function forget(id: string) { accepted.delete(id); badges.delete(id); projectRender(key(id)); }
  function apply(meta: Info, f: Fact) {
    check();
    if (!['durable', 'ephemeral'].includes(meta.durability) || !Number.isSafeInteger(seq(f)) || seq(f) < 0) throw new Error('Unconfirmed Work status.');
    const old = accepted.get(f.id);
    if (old && seq(old) > seq(f)) return false;
    const badge = 'Lolly Work · ' + meta.instance + ' · ' + meta.durability;
    if (old && badges.get(f.id) === badge && JSON.stringify(old) === JSON.stringify(f)) return true;
    badges.set(f.id, badge);
    accepted.set(f.id, f);
    if (!f.retryOf && pending.delete(f.correlationId)) projectRender(uploading(f.correlationId));
    const state = f.state ?? f.rendering;
    const phase = f.phase ?? f.distribution;
    const status: Job['status'] = state === 'queued' || state === 'running' || state === 'failed' || state === 'cancelled' ? state : 'done';
    const commands: Partial<Record<TrayCommand, () => Promise<void>>> = {};
    for (const action of ['cancel', 'retry', 'download', 'revoke'] as const) {
      if (f.capabilities[action] === true && (action !== 'download' || f.result)) commands[action] = () => perform(f.id, action);
    }
    const summary = [state, phase, f.reason, f.destination, f.scheduled && 'Scheduled ' + f.scheduled,
      f.queuePosition != null && 'Estimated queue position ' + f.queuePosition,
      f.receipt === 'confirmed' && 'Receipt confirmed',
      f.result?.eligibleForExpiryAt && 'Eligible for expiry ' + f.result.eligibleForExpiryAt,
      state === 'succeeded' && !f.result && 'Output unavailable'].filter(Boolean).join(' · ');
    projectRender(key(f.id), {
      id: key(f.id), title: f.toolId + ' · ' + f.format, location: 'work', heavy: false, cancellable: !!commands.cancel,
      phase: status === 'running' ? 'rendering' : status, status, progress: null, createdAt: Date.now(), attempt: f.attempt ?? 1,
      capture: captureData({ revision: f.inputRevision, settings: { format: f.format, renditionRevision: f.renditionRevision,
        correlationId: f.correlationId, retryOf: f.retryOf, statusSeq: seq(f) }, destination: f.destination ?? 'Private download' }),
      actions: [], external: { badge, summary, commands },
    });
    return true;
  }
  async function lookup(id: string, afterRevoke = false) {
    try {
      const page = await read<Page>(maker + '&id=' + encodeURIComponent(id));
      const fact = page.jobs.find(f => f.id === id);
      if (!fact && afterRevoke) { forget(id); return; }
      if (fact && (apply(page, fact) || afterRevoke)) return accepted.get(id);
    } catch (error) {
      if (error instanceof HttpError && [401,403,404].includes(error.status)) forget(id);
      if (afterRevoke && error instanceof HttpError && error.status === 404) return;
      throw error;
    }
    throw new Error('Work status changed. Try again.');
  }
  async function perform(id: string, action: Command) {
    const f = await lookup(id);
    if (!f?.capabilities[action] || accepted.get(id) !== f) throw new Error('Action unavailable.');
    const path = '/api/v1/renders/' + encodeURIComponent(id);
    if (action === 'download') {
      if (!f.result || f.result.href !== path + '/output/default') throw new Error('Output unavailable.');
      const blob = await (await request(f.result.href)).blob();
      check();
      const stem = f.toolId.replace(/[^a-z0-9_-]+/gi, '_') || 'render';
      const extension = f.format.replace(/[^a-z0-9]/gi, '') || 'bin';
      if (accepted.get(id) === f) await download(blob, stem + '.' + extension);
      return;
    }
    if (action === 'cancel') await request(path + '/cancel', {});
    else {
      const url = endpoint + '?id=' + encodeURIComponent(id) + '&action=' + action;
      if (action === 'retry') {
        const ack = await read<Ack>(url, {});
        apply(ack, ack.job);
      } else {
        await request(url, {});
      }
    }
    await lookup(id, action === 'revoke');
  }
  function progress(id: string, spec: RenderSpec, summary: string, waiting = true) {
    projectRender(uploading(id), {
      id: uploading(id), title: spec.toolId + ' · ' + spec.format, location: 'work', heavy: false, cancellable: false,
      phase: waiting ? 'preparing' : 'failed', status: waiting ? 'running' : 'failed', progress: null, createdAt: Date.now(), attempt: 1,
      capture: captureData({ revision: id, settings: { format: spec.format }, destination: 'Private download' }),
      actions: [], external: { badge: 'Lolly Work', summary, uploading: waiting,
        commands: waiting ? {} : { remove: async () => { failed.delete(id); projectRender(uploading(id)); } } },
    });
  }
  async function submit(id: string, reconcile: boolean) {
    const item = pending.get(id);
    if (!item || item.busy) return;
    item.busy = true;
    const { spec, consent } = item;
    try {
      if (reconcile) {
        try {
          const page = await read<Page>(maker + '&correlationId=' + encodeURIComponent(id));
          const found = page.jobs.find(f => f.correlationId === id && !f.retryOf);
          if (found) { apply(page, found); return; }
        } catch (error) {
          if (!(error instanceof HttpError && error.status === 404)) throw error;
        }
      }
      if (reconcile && item.recheck) {
        try { await item.recheck(); } catch { throw new HttpError(403); }
      }
      if (!info?.delegation || info.instance !== consent.instance || info.durability !== consent.durability || info.retentionDays !== consent.retentionDays) {
        throw new HttpError(403);
      }
      const ack = await read<Ack>(endpoint, { correlationId: id, request: spec });
      if (ack.job.correlationId !== id) throw new Error('Unconfirmed submission.');
      apply(ack, ack.job);
    } catch (error) {
      if (stopped || !pending.has(id)) return;
      const rejected = error instanceof HttpError && error.status < 500 && error.status !== 408;
      progress(id, spec, rejected ? error.message : 'Uploading · Acceptance unresolved. Keep this tab open.', !rejected);
      if (rejected) { pending.delete(id); failed.add(id); }
    } finally { item.busy = false; }
  }
  const failed = new Set<string>();
  return {
    get offer() { return info?.delegation === true ? info : undefined; },
    async send(spec: RenderSpec, consent: Info, recheck?: () => Promise<void>) {
      check();
      if (!info?.delegation || !consent.delegation) throw new Error('Delegation unavailable.');
      const id = crypto.randomUUID();
      pending.set(id, { spec: captureData(spec), consent, recheck, busy: false });
      progress(id, spec, 'Uploading');
      await submit(id, false);
    },
    async refresh() {
      if (refreshing || stopped) return;
      refreshing = true;
      const missing = new Map(accepted);
      try {
        let offset = 0;
        do {
          const page = await read<Page>(maker + (offset ? '&offset=' + offset : ''));
          info = { instance: page.instance, delegation: page.delegation, durability: page.durability, retentionDays: page.retentionDays };
          for (const f of page.jobs) { missing.delete(f.id); apply(page, f); }
          if (!page.nextOffset || page.nextOffset <= offset) break;
          offset = page.nextOffset;
        } while (!stopped);
        for (const [id, old] of missing) if (accepted.get(id) === old) forget(id);
        for (const id of pending.keys()) await submit(id, true);
      } catch (error) {
        info = undefined;
        if (error instanceof HttpError && [401,403,404].includes(error.status)) for (const id of accepted.keys()) forget(id);
      } finally { refreshing = false; }
    },
    stop() {
      stopped = true;
      info = undefined;
      for (const id of accepted.keys()) forget(id);
      for (const id of [...pending.keys(), ...failed]) projectRender(uploading(id));
      pending.clear();
      failed.clear();
    },
  };
}
