// SPDX-License-Identifier: MPL-2.0
/** Set LOLLY_GUIDED_WORK_ROOT to a Work checkout with field requests and its pinned engine installed. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const work = process.env.LOLLY_GUIDED_WORK_ROOT;
test('Work enforces Design bindings and a second project member reads the reviewed revision', { skip: work ? false : 'set LOLLY_GUIDED_WORK_ROOT to a Work checkout' }, async t => {
  for (const key of ['window', 'document', 'location']) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  const load = (file: string) => import(pathToFileURL(resolve(work!, 'server/src', file)).href);
  const { createMemoryStore } = await load('store/memory.ts');
  const { canSeeProject } = await load('rbac/project-access.ts');
  const { createFieldRequest, prepareFieldChanges, fieldValueStamp, applyFieldChanges } = await load('links/design-fields.ts');
  const store = createMemoryStore();
  const member = (sub: string) => store.upsertUserBySub({ sub, email: sub + '@example.invalid', role: 'member', groups: [] });
  const designer = await member('ana');
  const reviewer = await member('rae');
  const at = new Date().toISOString();
  const project = { id: 'prj_summit', name: 'Summit', visibility: 'private', ownerId: designer.id, createdAt: at };
  await store.putProject(project);
  assert.equal(canSeeProject(reviewer, project), false);
  await store.putProjectMember({ projectId: project.id, userId: reviewer.id, role: 'editor', addedAt: at, addedBy: 'user:' + designer.id });

  const designerWindow = new JSDOM('<main></main>', { url: 'https://studio.test/' }).window;
  Object.assign(globalThis, { document: designerWindow.document, window: designerWindow, location: designerWindow.location });
  const { guidedDesign } = await import('../shells/web/src/lib/guided-design.ts');
  const boxes = [
    { id: 'a', name: 'Headline', kind: 'text', text: 'Summit', w: 320, h: 60, fontSize: 24 },
    { id: 'b', name: 'Photo', kind: 'image', image: { id: 'catalog/bird' } },
    { id: 'c', name: 'Contact', kind: 'text', text: 'Staff', hidden: true },
  ] as const;
  const { draft, fields } = guidedDesign({ toolId: 'design', toolName: 'Summit', surface: 'design',
    revision: 'r1', selection: boxes, allObjects: boxes, commands: {} });
  const inputs = { boxes, __designTool: draft };
  const session = { id: 'ses_summit', toolId: 'design', toolVersion: '1.0.0', inputs, rev: 1, projectId: project.id,
    updatedAt: at, createdBy: designer.id, updatedBy: designer.id, meta: { label: 'Poster' } };
  await store.putSession(session);
  const scope = await createFieldRequest(inputs, 'review', fields.map(f => f.id));
  assert.deepEqual(scope.ids, ['headline', 'photo']);
  await assert.rejects(prepareFieldChanges(inputs, scope, { contact: 'Forged' }, {}), /does not include/);

  const guest = new JSDOM('<main></main>', { url: 'https://studio.test/#/task/poster' }).window;
  Object.assign(globalThis, { window: guest, document: guest.document, location: guest.location });
  const { recipientForm } = await import('../shells/web/src/components/guided-recipient.ts');
  let submitted: Record<string,string> | undefined;
  const form = recipientForm({ fields, requester: 'Ana', recipient: 'Rae', expiresAt: Date.now() + 60000 },
    { submit: async values => { submitted = values; } });
  guest.document.body.append(form);
  assert.doesNotMatch(form.outerHTML, /Staff|catalog\/bird/);
  const title = form.querySelector('input')!;
  title.value = 'Friday';
  title.dispatchEvent(new guest.Event('input'));
  assert.equal(form.querySelector<HTMLButtonElement>('.btn--primary')!.disabled, false);
  form.dispatchEvent(new guest.Event('submit', { cancelable: true }));
  assert.deepEqual(submitted, { headline: 'Friday' });
  const patch = await prepareFieldChanges(inputs, scope, submitted, { headline: fieldValueStamp('Summit') });
  assert.equal((await store.getSession(session.id)).rev, 1);
  const membership = await store.getProjectMember(project.id, reviewer.id);
  assert.equal(canSeeProject(reviewer, project, membership), true);
  const approved = await applyFieldChanges(inputs, scope, patch.changes, patch.before);
  const next = { ...session, inputs: approved, rev: 2, updatedBy: reviewer.id };
  const commit = () => store.commitSessionRevision({ next, expectedRev: 1, actor: 'user:' + reviewer.id });
  assert.equal((await commit()).committed, true);
  assert.equal((await commit()).committed, false);
  const saved = await store.getSession(session.id);
  assert.equal(saved.rev, 2);
  assert.deepEqual(saved.inputs.boxes, [{ ...boxes[0], text: 'Friday', plainText: true }, boxes[1], boxes[2]]);
});
