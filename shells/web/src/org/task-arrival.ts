// SPDX-License-Identifier: MPL-2.0
import { tRaw } from '../i18n.ts';
import { getInstanceBase, instanceFetch, instancePath } from '../lib/instance.ts';
import { watchArrival, card, differentAccount, signInAgainCard, teamLinkSessionId } from './team-link-shared.ts';
import { viewingAs } from './view-as.ts';
import { orgSession } from './index.ts';

type Field = { id: string; label: string; value: string; editable: boolean };
interface RequestTask {
  kind: 'partner' | 'service';
  organisation: string;
  title: string;
  purpose: string;
  recipient: string;
  action: 'review' | 'submit' | 'download';
  artwork?: string;
  fields: Field[];
  // A non-secret, server-issued account or guest identity, never a bearer token.
  subject: string;
  workspace: string;
  object: string;
  revision: number;
}

const label = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
const artwork = (x: unknown): x is string => typeof x === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(x);

/** Project the server response onto the fields the visitor may see. */
export function readRequest(value: unknown): RequestTask | null {
  if (!value || typeof value !== 'object') return null;
  const { kind, organisation, title, purpose, recipient, action, artwork: image, fields,
    subject, workspace, object, revision } = value as RequestTask;
  if (kind === 'partner' ? action !== 'review' || !artwork(image)
    : kind !== 'service' || (action !== 'download' && action !== 'submit')) return null;
  if (![organisation, title, purpose, recipient, subject, workspace, object].every(label)
    || !Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(fields)) return null;
  const ids = new Set<string>();
  const visible: Field[] = [];
  for (const field of fields) {
    if (!field || !label(field.id) || ids.has(field.id) || !label(field.label)
      || typeof field.value !== 'string' || typeof field.editable !== 'boolean') return null;
    const { id, label: name, value: text, editable } = field;
    ids.add(id);
    visible.push({ id, label: name, value: text, editable });
  }
  if (kind === 'partner' && !visible.some(f => f.editable)) return null;
  return { kind, organisation, title, purpose, recipient, action, fields: visible, subject, workspace, object, revision,
    ...(artwork(image) ? { artwork: image } : {}) };
}

export function requestScope(instance: string, id: string, task: RequestTask): string {
  return JSON.stringify([instance, id, task.subject, task.workspace, task.object, task.revision, task.kind, task.action, task.recipient]);
}

// Only look up the draft after a successful access check. Work issues a
// distinct subject for each guest admission and a workspace per programme.
const drafts = new Map<string, Map<string, string>>();

async function draftKey(scope: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scope));
  return 'lolly:request:' + Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
}

function draftFor(key: string) {
  const draft = drafts.get(key);
  if (draft) return draft;
  const values = new Map<string, string>();
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (stored?.until > Date.now() && Array.isArray(stored.fields)) {
      for (const [id, value] of stored.fields) {
        if (typeof id === 'string' && typeof value === 'string') values.set(id, value);
      }
    } else sessionStorage.removeItem(key);
  } catch { /* Missing or unreadable storage leaves the saved fields intact. */ }
  return values;
}

function failure(view: HTMLElement, status: number, code: unknown, retry: () => void) {
  const title = tRaw('Shared task');
  if (status === 401) { signInAgainCard(view, title); addExit(view); return; }
  const wrong = status === 403 && code === 'WRONG_ACCOUNT';
  const message = wrong ? tRaw('This invitation belongs to another account. Sign in with the invited account.')
    : status === 403 ? tRaw('Access was refused or withdrawn. Ask the sender to check your access.')
    : status === 410 ? tRaw('This invitation has expired or ended. Ask the sender for a new link.')
    : status === 404 ? tRaw('The source is missing or unavailable. Ask the sender to check the link.')
    : status === 409 ? tRaw('The task changed. Check the latest version before continuing.')
    : status === 0 ? tRaw('Could not reach the organisation. Check your connection and try again.')
    : tRaw('The organisation could not confirm this task. Check with the sender before trying again.');
  card(view, title, message, status === 403 || status === 410 || status === 404 ? undefined
    : { label: tRaw('Try again'), id: 'taskRetry', run: retry }, status === 403 ? differentAccount() : undefined);
  addExit(view);
}

function addExit(view: HTMLElement) {
  const back = document.createElement('a');
  back.className = 'btn';
  back.href = '#/p';
  back.textContent = tRaw('Leave task');
  view.querySelector('.team-link > div')?.append(back);
}

/** Optional Work contract. The id locates a request, the session cookie grants access. Work must compare the entire scope again atomically on POST. */
export async function mountRequest(view: HTMLElement & { _cleanup?: () => void }, raw: string): Promise<void> {
  document.title = tRaw('Shared task') + ' - Lolly';
  const id = teamLinkSessionId(raw);
  const path = '/api/v1/tasks/' + encodeURIComponent(id);
  const base = getInstanceBase();
  const person = orgSession();
  const hash = window.location.hash;
  let generation = 0, stopped = false;
  const current = (n: number) => !stopped && n === generation && hash === window.location.hash
    && view.isConnected && base === getInstanceBase() && person === orgSession();
  const title = tRaw('Shared task');
  const retry = () => { void load(); };
  const stop = watchArrival(view, () => { ++generation; }, retry);
  view._cleanup = () => { stopped = true; stop(); };

  async function load(previous?: string) {
    const n = ++generation;
    card(view, title, tRaw('Checking access…'));
    if (!id) return failure(view, 404, null, retry);
    try {
      const res = await instanceFetch(instancePath(path), { cache: 'no-store', redirect: 'error' });
      const body = await res.json().catch(() => null);
      if (!current(n)) return;
      if (!res.ok) return failure(view, res.status, body?.error?.code, retry);
      const task = readRequest(body);
      if (!task) return failure(view, 404, null, retry);
      const identity = requestScope(base || location.origin, id, task);
      const scope = await draftKey(identity).catch(() => identity);
      if (!current(n)) return;
      if (!previous) return render(task, scope, n);
      if (viewingAs()) return failure(view, 403, null, retry);
      if (scope !== previous) return failure(view, 409, null, retry);
      const values = draftFor(scope);
      const fields = Object.fromEntries(task.fields.filter(f => f.editable).map(f => [f.id, values?.get(f.id) ?? f.value]));
      const { subject, workspace, object, revision, action, recipient } = task;
      const result = await instanceFetch(instancePath(path), {
        method: 'POST', redirect: 'error', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, workspace, object, revision, action, recipient, fields }),
      });
      if (!current(n)) return;
      if (!result.ok) {
        const error = await result.json().catch(() => null);
        if (current(n)) failure(view, result.status, error?.error?.code, retry);
        return;
      }
      if (action === 'download') {
        const file = await result.blob();
        if (!current(n)) return;
        if (!file.size || !/^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type)) return failure(view, 502, null, retry);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = task.title;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
        card(view, task.title, tRaw('Download requested. Check your downloads.'));
      } else {
        const receipt = await result.json().catch(() => null);
        if (!current(n)) return;
        if (!label(receipt?.responseId)) return failure(view, 502, null, retry);
        card(view, task.title, tRaw('Submitted to {recipient}. Receipt {id}.', { recipient, id: receipt.responseId }));
      }
      drafts.delete(scope);
      try { sessionStorage.removeItem(scope); } catch { /* storage disabled */ }
      addExit(view);
    } catch { if (current(n)) failure(view, 0, null, retry); }
  }

  function render(task: RequestTask, scope: string, n: number) {
    const form = document.createElement('form');
    form.style.cssText = 'display:grid;gap:1rem;text-align:start;margin-block:1rem;overflow-wrap:anywhere';
    if (task.artwork) {
      const img = document.createElement('img');
      img.src = task.artwork;
      img.alt = tRaw('Approved artwork for {title}', { title: task.title });
      img.style.width = '100%';
      form.append(img);
    }
    const previewOnly = !!viewingAs();
    const draft = previewOnly ? new Map<string, string>() : draftFor(scope);
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    if (draft.size) status.textContent = tRaw('Draft restored in this tab. Changes are pending.');
    for (const field of task.fields) {
      const row = document.createElement('label');
      row.textContent = field.editable ? field.label : tRaw('{field} (locked)', { field: field.label });
      const input = document.createElement('input');
      input.className = 'field-input';
      input.readOnly = previewOnly || !field.editable;
      input.value = field.editable ? draft.get(field.id) ?? field.value : field.value;
      input.addEventListener('input', () => {
        if (previewOnly || !field.editable || !current(n)) return;
        draft.set(field.id, input.value);
        drafts.set(scope, draft);
        try {
          if (scope.startsWith('lolly:request:')) sessionStorage.setItem(scope, JSON.stringify({ until: Date.now() + 3600_000, fields: [...draft] }));
        } catch { /* Keep the draft in this page. */ }
        status.textContent = tRaw('Changes pending in this tab.');
      });
      row.append(input);
      form.append(row);
    }
    const button = document.createElement('button');
    button.className = 'btn btn--primary';
    button.type = 'submit';
    button.textContent = task.action === 'review' ? tRaw('Submit for review') : task.action === 'download' ? tRaw('Download') : tRaw('Submit');
    form.append(task.action === 'download' ? tRaw('The file goes to this device.') : tRaw('Goes to {recipient}.', { recipient: task.recipient }), status, button);
    if (previewOnly) {
      button.disabled = true;
      status.textContent = tRaw('Preview only. Leave partner view to make changes.');
    }
    form.onsubmit = event => { event.preventDefault(); if (!previewOnly && current(n)) void load(scope); };
    card(view, task.title, task.organisation + ' · ' + task.purpose, undefined, form);
    addExit(view);
  }
  await load();
}
