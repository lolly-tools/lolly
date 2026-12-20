// SPDX-License-Identifier: MPL-2.0
import { recordHistory } from '../components/creative-history.ts';
import { submissionEdge } from '../lib/creative-history-feeds.ts';
import { tRaw } from '../i18n.ts';
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { readGuidedFields, type GuidedField } from '../lib/guided-sharing.ts';
import { GuidedValidationError, recipientForm } from '../components/guided-recipient.ts';
import { card } from './team-link-shared.ts';
import { readRequest } from './task-request.ts';
import { viewingAs } from './view-as.ts';

function parse(body: unknown) {
  const task = readRequest(body);
  if (task?.kind !== 'partner') return null;
  const { guided, requester, expiresAt, fields } = body as {
    guided: number; requester: string; expiresAt: number; fields: GuidedField[];
  };
  if (guided !== 1 || typeof requester !== 'string' || !requester.trim() || !Number.isSafeInteger(expiresAt)) return null;
  const scoped = readGuidedFields(fields);
  return scoped && { ...task, fields: scoped, requester, expiresAt };
}
type Task = NonNullable<ReturnType<typeof parse>>;

function identity(t: Task) {
  return JSON.stringify([t.subject, t.workspace, t.object, t.action, t.recipient, t.requester, t.expiresAt]);
}

/** The task id locates the invitation. Work owns its scope, atomic revision check and submission IDs. */
export function mountGuidedTask(view: HTMLElement, path: string, body: unknown, current: () => boolean,
  fail: (status: number, code: unknown) => void, exit: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  let active = true;
  const dispose = () => { active = false; clearTimeout(timer); };
  const valid = () => current() && active;
  function refuse(status: number, code: unknown = null) {
    if (!valid()) return;
    dispose();
    fail(status, code);
  }
  async function failed(response: Response) {
    const { status } = response;
    if (status >= 500 || status === 408 || status === 429) throw new Error();
    if (status === 400 || status === 422) throw new GuidedValidationError(tRaw('Check your field values and try again.'));
    const err = status === 403 ? await response.json().catch(() => null) : null;
    refuse(status, err?.error?.code ?? null);
  }
  const initial = parse(body);
  if (!initial) { refuse(404); return dispose; }
  const expires = initial.expiresAt;
  function expire() {
    if (expires <= Date.now()) refuse(410);
    else timer = setTimeout(expire, Math.min(2147483647, expires - Date.now()));
  }
  expire();
  const edits = new Map<string,string>();
  function render(task: Task, previous?: Task) {
    if (!valid()) return;
    let payload = '', submissionId = '';
    async function refresh(conflict: boolean) {
      const response = await instanceFetch(instancePath(path), { cache: 'no-store', redirect: 'error' });
      if (!response.ok) { await failed(response); return false; }
      const next = parse(await response.json());
      if (!valid()) return false;
      if (!next) { refuse(404); return false; }
      if (viewingAs() || identity(next) !== identity(task)) { refuse(403); return false; }
      if (next.revision < task.revision) { refuse(409); return false; }
      // Never gain fields on refresh, even if the response now advertises more.
      next.fields = next.fields.filter(f => {
        const old = task.fields.find(o => o.id === f.id && o.type === f.type);
        if (!old?.editable) f.editable = false;
        return !!old;
      });
      if (!next.fields.some(f => f.editable)) { refuse(403); return false; }
      if (next.revision !== task.revision || JSON.stringify(next.fields) !== JSON.stringify(task.fields)) {
        for (const id of edits.keys()) if (!next.fields.some(f => f.id === id && f.editable)) edits.delete(id);
        render(next, task);
        return false;
      }
      if (conflict) { refuse(409); return false; }
      return true;
    }
    const form = recipientForm(task, { edits, previous, readOnly: !!viewingAs(), async submit(fields) {
      if (!valid() || viewingAs() || !await refresh(false) || !valid()) return;
      if (expires <= Date.now()) return refuse(410);
      const { subject, workspace, object, revision, action, recipient } = task;
      const key = JSON.stringify(fields);
      if (payload !== key) { submissionId = crypto.randomUUID(); payload = key; }
      const result = await instanceFetch(instancePath(path), {
        method: 'POST', cache: 'no-store', redirect: 'error', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, workspace, object, revision, action, recipient, fields, submissionId }),
      });
      if (!valid()) return;
      if (result.status === 409) { await refresh(true); return; }
      if (!result.ok) return failed(result);
      const receipt = await result.json();
      if (!valid()) return;
      if (receipt?.submissionId !== submissionId || !Number.isSafeInteger(receipt.revision) || receipt.revision < revision ||
        typeof receipt.nextOwner !== 'string' || !receipt.nextOwner.trim() || typeof receipt.responseId !== 'string' || !receipt.responseId.trim()) {
        throw new Error();
      }
      dispose();
      card(view, task.title, tRaw('Saved revision {revision}. Next owner is {owner}. Receipt {id}.',
        { revision: String(receipt.revision), owner: receipt.nextOwner, id: receipt.responseId }), undefined, recordHistory(submissionEdge(
          { project: object, revision: String(revision) }, task.fields, fields, receipt)));
      exit();
    } });
    card(view, task.title, task.purpose, undefined, form);
    exit();
    if (previous) { form.tabIndex = -1; form.focus(); }
  }
  render(initial);
  return dispose;
}
