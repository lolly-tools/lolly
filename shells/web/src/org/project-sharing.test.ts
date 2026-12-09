// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><body><button id="anchor">Share</button></body>', { url: 'https://instance.test/#/p' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location,
  HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node });
let lastPatchBody: unknown = null;
let sessionsResponse: unknown = { sessions: [] };
let archiveStatus = 200;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if (url.includes('/api/v1/projects/prj_conv/sessions')) return Response.json(sessionsResponse);
  if (url.includes('/api/v1/projects/prj_conv/folders')) return Response.json({ folders: [] });
  if (url.includes('/api/v1/projects/prj_conv/files')) return Response.json({ files: [] });
  if (url.includes('/api/v1/sessions/ses_ok')) return Response.json({ id: 'ses_ok', toolId: 'qr-code', inputs: { url: 'https://suse.com' }, meta: { label: 'QR' } });
  if (url.includes('/api/v1/sessions/ses_bad')) return new Response('', { status: 500 });
  if (init?.method === 'PATCH' && url.includes('/api/v1/projects/')) {
    lastPatchBody = init.body ? JSON.parse(String(init.body)) : null;
    return new Response(JSON.stringify({ ok: archiveStatus === 200 }), { status: archiveStatus, headers: { 'content-type': 'application/json' } });
  }
  return Response.json({ myRole: 'manager', members: [] });
}) as typeof fetch;
const { showProjectInviteLink, canManageSharedProject } = await import('./project-sharing.ts');
const { archiveTeamProject } = await import('./project-members.ts');
const { convertTeamProjectToLocalOnly } = await import('./team-local-copy.ts');
const { wrapProjectsSplitHtml } = await import('../views/projects-team.ts');

test('a document invitation offers its role picker on the first open and cleans up on close', async () => {
  const popover = showProjectInviteLink(document.getElementById('anchor')!, 'prj_event', () => true, 'ses_deck');
  try {
    for (let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve, 0));
    const control = document.querySelector<HTMLElement>('.project-invite-popover .invite-link-control')!;
    assert.equal(control.hidden, false);
    assert.deepEqual([...control.querySelectorAll('option')].map(option => option.value), ['editor', 'commenter', 'viewer']);
  } finally { popover.close(); }
  assert.equal(document.querySelector('.project-invite-popover'), null);
});

test('canManageSharedProject and archiveTeamProject enforce manager roles and PATCH archived:true', async () => {
  assert.equal(canManageSharedProject('owner'), true);
  assert.equal(canManageSharedProject('manager'), true);
  assert.equal(canManageSharedProject('editor'), false);
  assert.equal(canManageSharedProject('viewer'), false);

  lastPatchBody = null;
  archiveStatus = 200;
  const got = await archiveTeamProject('prj_del');
  assert.equal(got.ok, true);
  assert.deepEqual(lastPatchBody, { archived: true });
});

test('convertTeamProjectToLocalOnly copies sessions locally, clears bindings, and refuses to archive on partial copy failure', async () => {
  let profileData: Record<string, unknown> = {
    folders: [
      { id: 'f_shortcut', name: 'Shortcut', items: [], createdAt: '2026-01-01', updatedAt: '2026-01-01', link: { instance: 'https://instance.test', projectId: 'prj_conv' } },
    ],
  };
  const savedSlots = new Map<string, Record<string, unknown>>();
  const fakeHost = {
    profile: {
      get: async () => profileData,
      set: async (next: Record<string, unknown>) => { profileData = next; },
    },
    state: {
      save: async (slot: string, data: Record<string, unknown>) => { savedSlots.set(slot, data); },
    },
    assets: {},
  };

  // 1. Partial failure: must NOT archive the shared project on the server.
  lastPatchBody = null;
  sessionsResponse = { sessions: [{ id: 'ses_bad', toolId: 'qr-code' }] };
  const incomplete = await convertTeamProjectToLocalOnly(fakeHost as never, { id: 'prj_conv', name: 'Summit' });
  assert.equal(incomplete.ok, false);
  if (!incomplete.ok) assert.equal(incomplete.reason, 'incomplete');
  assert.equal(lastPatchBody, null, 'remote shared project is untouched when any session fails to copy');

  // 2. Full copy: archives remote project and removes local shortcut bindings.
  sessionsResponse = { sessions: [{ id: 'ses_ok', toolId: 'qr-code' }] };
  const converted = await convertTeamProjectToLocalOnly(fakeHost as never, { id: 'prj_conv', name: 'Summit' });
  assert.equal(converted.ok, true);
  assert.equal(converted.copied, 1);
  assert.deepEqual(lastPatchBody, { archived: true });
  const folders = (profileData.folders as Array<{ id: string; link?: unknown }>) ?? [];
  assert.equal(folders.some(f => f.id === 'f_shortcut'), false, 'shortcut to archived shared project is removed');
});

test('wrapProjectsSplitHtml renders side-by-side local and shared project panes', () => {
  const html = wrapProjectsSplitHtml('<div class="projects-grid">local</div>', '<section class="projects-shared">remote</section>');
  assert.match(html, /data-projects-split/);
  assert.match(html, /projects-pane--local/);
  assert.match(html, /projects-shared/);
});
