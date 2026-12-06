// SPDX-License-Identifier: MPL-2.0
/**
 * Social Workspace 1.2.5 unit suite covering paste-anything workspace connect,
 * cross-view Follow, `/ws/workspace` presence + HTTP fallback + tile badges,
 * unified right-hand thread filtering, anchor badges, offline threads, client
 * MCP config snippets, and `WorkItemRefV1` chip rendering.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { CommentThread, WorkItemRefV1 } from '@lolly-tools/core/canvas-review-v1';
import { getCollabTileProvider } from './collab-tile-state.ts';
import { _setBaseForTests } from './instance.ts';
import { extractWorkspaceInviteInput, workspaceAppUrl } from './instance-probe.ts';
import {
  activeInToolFollowUserId,
  createWorkspaceFollowController,
  formatFollowBannerLabel,
  routeForBrowsePresence,
} from './workspace-follow.ts';
import {
  deriveRouteWorkRef,
  filterUnifiedThreads,
  formatAnchorBadge,
  localThreadsAdapter,
  registerWorkspaceSocialProvider,
  type WorkspacePeer,
} from './workspace-social.ts';
import { renderWorkRefChips } from '../components/workspace-threads-panel.ts';
import { createOrgThreadsAdapter } from '../org/workspace-threads.ts';
import { agentClientConfigSnippet } from '../org/document-agent-config.ts';
import { SOCKET_OPEN, type CollabSocket } from '../org/collab-protocol.ts';
import {
  buildWorkspaceTileProvider,
  deriveBrowsePresenceFromHash,
  startWorkspaceSocket,
  WORKSPACE_PRESENCE_MIN_MS,
} from '../org/workspace-socket.ts';

const nowIso = '2026-12-06T12:00:00.000Z';

function makeSampleThread(overrides: Partial<CommentThread> & { id: string }): CommentThread {
  return {
    sessionId: 'ses_1',
    anchor: { kind: 'canvas', surface: 'page', x: 100, y: 200 },
    authorId: 'u_alice',
    authorName: 'Alice',
    revision: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    messages: [
      {
        id: `m_${overrides.id}`,
        authorId: overrides.authorId ?? 'u_alice',
        authorName: overrides.authorName ?? 'Alice',
        body: 'Sample comment body',
        createdAt: nowIso,
      },
    ],
    ...overrides,
  };
}

class FakeWorkspaceSocket implements CollabSocket {
  static instances: FakeWorkspaceSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: CollabSocket['onopen'] = null;
  onmessage: CollabSocket['onmessage'] = null;
  onclose: CollabSocket['onclose'] = null;
  onerror: CollabSocket['onerror'] = null;
  readonly url: string;
  readonly protocols: string | string[] | undefined;

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    FakeWorkspaceSocket.instances.push(this);
  }

  open(): void {
    this.readyState = SOCKET_OPEN;
    this.onopen?.({});
  }

  receive(frame: unknown): void {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }

  failClose(code = 1006, reason = 'closed'): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code = 1000, reason = ''): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
}

describe('paste-anything workspace connect (S1)', () => {
  it('parses bare domains, full URLs, project/session invites, and lolly:// deep links', () => {
    const bare = extractWorkspaceInviteInput('lolly.ing');
    assert.deepEqual(bare, { ok: true, origin: 'https://lolly.ing', base: 'https://lolly.ing', resumePathOrHash: '' });

    const joinLink = extractWorkspaceInviteInput('https://lolly.ing/l/join/inv_99?s=tok_abc');
    assert.deepEqual(joinLink, {
      ok: true,
      origin: 'https://lolly.ing',
      base: 'https://lolly.ing',
      resumePathOrHash: '/l/join/inv_99?s=tok_abc',
    });
    assert.equal(workspaceAppUrl(joinLink.base, joinLink.resumePathOrHash), 'https://lolly.ing/l/join/inv_99?s=tok_abc');

    const sessionHash = extractWorkspaceInviteInput('<https://lolly.ing/#/team/ses_123>');
    assert.deepEqual(sessionHash, {
      ok: true,
      origin: 'https://lolly.ing',
      base: 'https://lolly.ing',
      resumePathOrHash: '#/team/ses_123',
    });
    assert.equal(workspaceAppUrl(sessionHash.base, sessionHash.resumePathOrHash), 'https://lolly.ing/#/team/ses_123');

    const deepLink = extractWorkspaceInviteInput('lolly://connect?url=https%3A%2F%2Flolly.ing%2F%23%2Fp%3Fteam%3Dprj_7');
    assert.deepEqual(deepLink, {
      ok: true,
      origin: 'https://lolly.ing',
      base: 'https://lolly.ing',
      resumePathOrHash: '#/p?team=prj_7',
    });

    const insecure = extractWorkspaceInviteInput('http://lolly.ing');
    assert.equal(insecure.ok, false);
    if (!insecure.ok) assert.equal(insecure.reason, 'not-https');
  });
});

describe('agent client config presets (S1)', () => {
  it('builds 1-click snippets for Claude Code, Codex, Cursor, and Antigravity', () => {
    const endpoint = 'https://lolly.ing/api/workspace/mcp';
    const secret = `lwa_${'a'.repeat(43)}`;

    const claude = agentClientConfigSnippet('claude', endpoint, secret, endpoint, 'lolly_account');
    assert.match(claude, /^claude mcp add --transport http lolly_account/);

    const codex = agentClientConfigSnippet('codex', endpoint, secret, endpoint, 'lolly_project');
    assert.match(codex, /\[mcp_servers\.lolly_project\]/);

    const cursor = JSON.parse(agentClientConfigSnippet('cursor', endpoint, secret, endpoint, 'lolly_document')) as {
      mcpServers: Record<string, { url: string }>;
    };
    assert.equal(cursor.mcpServers.lolly_document?.url, endpoint);

    const agy = JSON.parse(agentClientConfigSnippet('antigravity', endpoint, secret, endpoint, 'lolly_account')) as {
      mcpServers: Record<string, { serverUrl: string }>;
    };
    assert.equal(agy.mcpServers.lolly_account?.serverUrl, endpoint);
  });
});

describe('cross-view Follow controller (S2)', () => {
  it('navigates across folders, files, Batch, and team sessions, pauses on fenced projects, and exits on local input', () => {
    const dom = new JSDOM('<!doctype html><html><body><main id="app"><button id="canvas-btn">Click</button></main></body></html>');
    let currentRoute = '#/p';
    const navHistory: string[] = [];
    const accessible = new Set(['prj_open', 'team', 'batch']);
    let peers: WorkspacePeer[] = [
      {
        id: 'peer_1',
        userId: 'u_bob',
        name: 'Bob',
        kind: 'person',
        locationLabel: 'Launch folder',
        browse: { v: 1, projectId: 'prj_open', folderId: 'fld_hero' },
      },
    ];

    const ctrl = createWorkspaceFollowController({
      getPeers: () => peers,
      canAccessProject: pid => accessible.has(pid),
      currentHash: () => currentRoute,
      navigate: (hash) => {
        currentRoute = hash;
        navHistory.push(hash);
      },
      doc: dom.window.document,
      now: () => 5_000,
    });

    ctrl.follow('peer_1');
    assert.equal(currentRoute, '#/p?team=prj_open&folder=fld_hero');
    assert.equal(activeInToolFollowUserId(), null);

    // Peer opens a project file
    peers = [{
      ...peers[0]!,
      browse: { v: 1, projectId: 'prj_open', folderId: 'fld_hero', open: { kind: 'file', id: 'ast_video', mode: 'view' } },
    }];
    ctrl.syncPeers(peers);
    assert.equal(currentRoute, '#/p?team=prj_open&asset=ast_video&folder=fld_hero');

    // Peer switches to Batch (/pro)
    peers = [{ ...peers[0]!, browse: { v: 1, projectId: 'batch', folderId: null } }];
    ctrl.syncPeers(peers);
    assert.equal(currentRoute, '#/pro');

    // Peer enters a live collaborative tool session -> hands off to in-tool follow
    peers = [{ ...peers[0]!, browse: { v: 1, projectId: 'team', folderId: null, open: { kind: 'session', id: 'ses_live', mode: 'edit' } } }];
    ctrl.syncPeers(peers);
    assert.equal(currentRoute, '#/team/ses_live');
    assert.equal(activeInToolFollowUserId(), 'u_bob');

    // Peer enters a private project the viewer cannot access -> pauses without navigating
    peers = [{ ...peers[0]!, browse: { v: 1, projectId: 'prj_secret', folderId: null } }];
    ctrl.syncPeers(peers);
    assert.equal(ctrl.state().pausedReason, 'access-fenced');
    assert.equal(currentRoute, '#/team/ses_live');
    assert.match(formatFollowBannerLabel(peers[0]!, ctrl.state().pausedReason), /Paused/);

    // Local keypress exits Follow cleanly
    dom.window.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(ctrl.state().followingPeerId, null);
    assert.equal(activeInToolFollowUserId(), null);
    assert.deepEqual(routeForBrowsePresence({ v: 1, projectId: 'batch', folderId: null }), '#/pro');
    ctrl.dispose();
  });
});

describe('workspace socket, throttling, tile provider, and HTTP fallback (S2)', () => {
  it('indexes live human + agent peers onto project/folder/session/file tiles and handles realtime push frames', () => {
    FakeWorkspaceSocket.instances = [];
    const dom = new JSDOM('<!doctype html><html><body><div class="folder-tile" data-kind="team-project" data-ref="prj_1"></div></body></html>', {
      url: 'https://lolly.ing/#/p?team=prj_1',
    });
    const prevWin = globalThis.window;
    const prevDoc = globalThis.document;
    const prevLoc = globalThis.location;
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location });

    let handle: ReturnType<typeof startWorkspaceSocket> | null = null;
    try {
      _setBaseForTests('');
      const threadEvents: number[] = [];
      const activityEvents: string[] = [];
      const inboxCounts: number[] = [];

      handle = startWorkspaceSocket({
        principal: 'u_self',
        SocketCtor: FakeWorkspaceSocket,
        onThreadEvent: ev => { if (ev.unreadCount !== undefined) threadEvents.push(ev.unreadCount); },
        onActivityEvent: ev => { if (ev.projectId) activityEvents.push(ev.projectId); },
        onInboxBadge: n => inboxCounts.push(n),
      });

      const sock = FakeWorkspaceSocket.instances[0]!;
      assert.ok(sock);
      sock.open();
      assert.equal(sock.sent.length, 1, 'initial BrowsePresence sent on open');

      // Rapid back-to-back route updates stay throttled under 15 Hz (WORKSPACE_PRESENCE_MIN_MS >= 75ms)
      assert.ok(WORKSPACE_PRESENCE_MIN_MS >= 67);
      dom.window.location.hash = '#/pro';
      handle.publishRouteNow();
      dom.window.location.hash = '#/team/ses_9';
      handle.publishRouteNow();
      assert.equal(sock.sent.length, 1, 'burst route updates are coalesced within throttle window');

      sock.receive({
        t: 'welcome',
        unreadThreads: 3,
        inboxUnread: 5,
        peers: [
          {
            id: 'p_carol',
            userId: 'u_carol',
            name: 'Carol',
            kind: 'person',
            presence: { v: 1, projectId: 'prj_1', folderId: 'fld_2', open: { kind: 'file', id: 'file_9', mode: 'view' } },
          },
          {
            id: 'p_agent',
            userId: 'ag_bot',
            name: 'Design Bot',
            kind: 'agent',
            working: true,
            presence: {
              v: 1,
              projectId: 'prj_1',
              folderId: null,
              open: { kind: 'session', id: 'ses_9', mode: 'edit' },
              agent: { sponsorId: 'u_carol', activity: 'Updating cards' },
            },
          },
        ],
      });

      assert.equal(handle.peers().length, 2);
      const activeTileProvider = getCollabTileProvider();
      assert.ok(activeTileProvider);
      assert.equal(activeTileProvider.peersFor('team-project:prj_1').length, 2);
      assert.equal(activeTileProvider.peersFor('team-folder:fld_2').length, 1);
      assert.equal(activeTileProvider.peersFor('team-asset:file_9').length, 1);
      assert.equal(activeTileProvider.peersFor('team-session:ses_9')[0]?.name, 'Design Bot (AI)');

      sock.receive({ t: 'thread-event', unreadCount: 4 });
      sock.receive({ t: 'activity-event', projectId: 'prj_1' });
      sock.receive({ t: 'inbox-badge', unread: 2 });
      assert.deepEqual(threadEvents, [3, 4]);
      assert.deepEqual(activityEvents, ['prj_1']);
      assert.deepEqual(inboxCounts, [5, 2]);

      const browse = deriveBrowsePresenceFromHash('#/p?team=prj_1&asset=file_9', 'u_carol');
      assert.equal(browse?.open?.kind, 'file');
      assert.equal(browse?.following, 'u_carol');

      const tileProvider = buildWorkspaceTileProvider(() => handle?.peers() ?? []);
      assert.equal(tileProvider.peersFor('team-project:prj_1').length, 2);

      handle.close();
      handle = null;
    } finally {
      handle?.close();
      Object.assign(globalThis, { window: prevWin, document: prevDoc, location: prevLoc });
    }
  });

  it('falls back cleanly to GET /api/v1/workspace/presence when WebSockets are unavailable', async () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.ing/#/p' });
    const prevWin = globalThis.window;
    const prevDoc = globalThis.document;
    const prevLoc = globalThis.location;
    const prevFetch = globalThis.fetch;
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location });

    let polledUrl = '';
    globalThis.fetch = (async (input: string | URL | Request) => {
      polledUrl = typeof input === 'string' ? input : (input instanceof URL ? input.toString() : input.url);
      return new Response(
        JSON.stringify({
          peers: [{ id: 'p_dan', userId: 'u_dan', name: 'Dan', presence: { v: 1, projectId: 'prj_http', folderId: null } }],
          unreadThreads: 1,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;

    let handle: ReturnType<typeof startWorkspaceSocket> | null = null;
    try {
      _setBaseForTests('https://lolly.ing');
      let latestPeers: readonly WorkspacePeer[] = [];
      handle = startWorkspaceSocket({
        principal: 'u_self',
        SocketCtor: null,
        onPeersChanged: (p) => { latestPeers = p; },
      });

      await new Promise(resolve => setTimeout(resolve, 25));
      assert.match(polledUrl, /\/api\/v1\/workspace\/presence$/);
      assert.equal(latestPeers.length, 1);
      assert.equal(latestPeers[0]?.name, 'Dan');
      handle.close();
      handle = null;
    } finally {
      handle?.close();
      _setBaseForTests('');
      globalThis.fetch = prevFetch;
      Object.assign(globalThis, { window: prevWin, document: prevDoc, location: prevLoc });
    }
  });
});

describe('unified right-hand threads, anchor badges, offline fallback, and workRefs chips (S3 & S4)', () => {
  it('pins Project General Chat and 1:1 DMs above anchored threads and filters accurately', () => {
    const anchoredOld = makeSampleThread({
      id: 't_input',
      updatedAt: '2026-12-06T12:05:00.000Z',
      anchor: { kind: 'input', surface: 'card', inputId: 'headline', label: 'Headline' },
    });
    const anchoredResolved = makeSampleThread({
      id: 't_cell',
      updatedAt: '2026-12-06T12:09:00.000Z',
      resolvedAt: nowIso,
      resolvedBy: 'u_bob',
      anchor: { kind: 'cell', surface: 'matrix', cellCoordinate: 'r1/de-DE/card' },
    });
    const dmThread = makeSampleThread({
      id: 't_dm',
      updatedAt: '2026-12-06T12:01:00.000Z',
      subjectKind: 'dm',
      anchor: { kind: 'general', channel: 'dm', targetAgentId: 'ag_helper' },
      authorId: 'u_other',
    });
    const generalChat = makeSampleThread({
      id: 't_general',
      updatedAt: '2026-12-06T11:50:00.000Z',
      anchor: { kind: 'general', channel: 'project' },
      authorId: 'u_other',
    });

    const all = filterUnifiedThreads([anchoredResolved, dmThread, anchoredOld, generalChat], 'all', 'u_alice');
    assert.deepEqual(all.map(t => t.id), ['t_general', 't_dm', 't_cell', 't_input']);

    const onlyGeneral = filterUnifiedThreads(all, 'general', 'u_alice');
    assert.deepEqual(onlyGeneral.map(t => t.id), ['t_general', 't_dm']);

    const onlyAnchored = filterUnifiedThreads(all, 'anchored', 'u_alice');
    assert.deepEqual(onlyAnchored.map(t => t.id), ['t_cell', 't_input']);

    const unresolved = filterUnifiedThreads(all, 'unresolved', 'u_alice');
    assert.deepEqual(unresolved.map(t => t.id), ['t_input']);

    const involving = filterUnifiedThreads(all, 'involving', 'u_alice');
    assert.deepEqual(involving.map(t => t.id), ['t_cell', 't_input']);
  });

  it('formats anchor badges and derives route work context chips', () => {
    assert.equal(formatAnchorBadge({ kind: 'object', surface: 'page', collection: 'boxes', objectId: 'Hero Title', x: 0.5, y: 0.5 }), 'Object · Hero Title');
    assert.equal(formatAnchorBadge({ kind: 'input', surface: 'card', inputId: 'headline', label: 'Headline' }), 'Input · Headline');
    assert.equal(formatAnchorBadge({ kind: 'file', surface: 'spot.mp4', timeSec: 14.2 }), 'Video · 00:14');
    assert.equal(formatAnchorBadge({ kind: 'file', surface: 'brief.pdf', page: 3 }), 'PDF · p.3');
    assert.equal(formatAnchorBadge({ kind: 'cell', surface: 'matrix', cellCoordinate: 'r1/de-DE/card' }), 'Cell · r1/de-DE/card');

    assert.deepEqual(deriveRouteWorkRef('#/team/ses_abc', 'Keynote · Lolly'), {
      kind: 'session',
      id: 'ses_abc',
      label: 'Keynote',
      routeHash: '#/team/ses_abc',
    });
  });

  it('supports offline localThreadsAdapter create/reply/resolve and renders Open + Follow workRef chips', async () => {
    const created = await localThreadsAdapter.createThread({
      anchor: { kind: 'input', surface: 'card', inputId: 'cta', label: 'CTA Button' },
      body: 'Check contrast with @DesignBot',
      workRefs: [{ kind: 'session', id: 'ses_local', label: 'Promo Card', routeHash: '#/team/ses_local' }],
    });
    assert.equal(created.anchor.kind, 'input');
    assert.equal(created.messages[0]?.workRefs?.[0]?.id, 'ses_local');

    const replied = await localThreadsAdapter.replyThread(created, { body: 'Updated contrast to 7.1:1' });
    assert.equal(replied.messages.length, 2);

    const resolved = await localThreadsAdapter.setResolved(replied, true);
    assert.ok(resolved.resolvedAt);

    const dom = new JSDOM('<!doctype html><html><body></body></html>');
    const unregister = registerWorkspaceSocialProvider({
      isConnected: () => true,
      workspaceName: () => 'Team',
      currentUser: () => ({ id: 'u_alice', name: 'Alice' }),
      peers: () => [{
        id: 'peer_live',
        userId: 'u_bob',
        name: 'Bob',
        kind: 'person',
        browse: { v: 1, projectId: 'team', folderId: null, open: { kind: 'session', id: 'ses_local', mode: 'edit' } },
      }],
      unreadCount: () => 0,
      followingPeerId: () => null,
      followPeer: () => {},
    });

    try {
      const openedRefs: WorkItemRefV1[] = [];
      let followedPeer = '';
      const chips = renderWorkRefChips(dom.window.document, created.messages[0]?.workRefs, {
        onOpen: (ref) => { openedRefs.push(ref); },
        onFollowPeer: (pid) => { followedPeer = pid; },
      });
      assert.ok(chips);
      const openBtn = chips.querySelector<HTMLButtonElement>('[data-act="workref-open"]');
      const followBtn = chips.querySelector<HTMLButtonElement>('[data-act="workref-follow"]');
      assert.ok(openBtn);
      assert.ok(followBtn);
      openBtn.click();
      followBtn.click();
      assert.equal(openedRefs[0]?.id, 'ses_local');
      assert.equal(followedPeer, 'peer_live');
    } finally {
      unregister();
    }
  });

  it('routes server thr_* project threads, DM writes, and batch thread-reads to matching Lolly Work endpoints while keeping lthr_* local', async () => {
    const prevFetch = globalThis.fetch;
    const calls: Array<{ method: string; url: string; body: Record<string, unknown> | null }> = [];
    const serverProjectThread: CommentThread = {
      id: 'thr_srv_proj1',
      sessionId: 'ses_card_1',
      projectId: 'proj_team',
      subjectKind: 'project',
      subjectId: 'proj_team',
      anchor: { kind: 'general', channel: 'project' },
      authorId: 'u_alice',
      authorName: 'Alice',
      revision: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: [{ id: 'msg_1', authorId: 'u_alice', authorName: 'Alice', body: 'Hello project', createdAt: nowIso }],
    };
    const serverDmThread: CommentThread = {
      id: 'thr_srv_dm1',
      sessionId: 'dm',
      subjectKind: 'dm',
      subjectId: 'u_bob',
      anchor: { kind: 'general', channel: 'dm', targetUserId: 'u_bob' },
      authorId: 'u_bob',
      authorName: 'Bob',
      revision: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
      messages: [{ id: 'msg_2', authorId: 'u_bob', authorName: 'Bob', body: 'Ready?', createdAt: nowIso }],
    };

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : (input instanceof URL ? input.toString() : input.url);
      const method = (init?.method ?? 'GET').toUpperCase();
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      calls.push({ method, url, body });
      if (method === 'GET' && url.endsWith('/api/v1/me/threads')) {
        return new Response(JSON.stringify({ threads: [serverDmThread] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (method === 'GET' && url.endsWith('/api/v1/projects/proj_team/threads')) {
        return new Response(JSON.stringify({ threads: [serverProjectThread] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (method === 'GET' && url.endsWith('/api/v1/sessions/ses_card_1/comments')) {
        return new Response(JSON.stringify({ threads: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (method === 'POST' && url.endsWith('/api/v1/me/threads')) {
        return new Response(JSON.stringify({ thread: { ...serverDmThread, revision: 3 } }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (method === 'POST' && url.endsWith('/api/v1/projects/proj_team/threads/thr_srv_proj1')) {
        return new Response(JSON.stringify({ thread: { ...serverProjectThread, revision: 2 } }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response(JSON.stringify({ ok: true, count: 1 }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;

    try {
      _setBaseForTests('https://lolly.ing');
      const localCreated = await localThreadsAdapter.createThread({
        anchor: { kind: 'general', channel: 'project' },
        body: 'Offline draft note',
      });
      assert.match(localCreated.id, /^lthr_/);

      const adapter = createOrgThreadsAdapter({
        principal: () => 'u_self',
        getPeers: () => [],
      });
      const listed = await adapter.listThreads({ projectId: 'proj_team', sessionId: 'ses_card_1' });
      assert.ok(listed.some(t => t.id === 'thr_srv_proj1'));
      assert.ok(listed.some(t => t.id === 'thr_srv_dm1'));

      await adapter.replyThread(serverProjectThread, { body: 'Server project reply' });
      assert.ok(calls.some(c => c.method === 'POST' && c.url.endsWith('/api/v1/projects/proj_team/threads/thr_srv_proj1')));

      await adapter.replyThread(serverDmThread, { body: 'Server DM reply' });
      assert.ok(calls.some(c => c.method === 'POST' && c.url.endsWith('/api/v1/me/threads') && c.body?.threadId === 'thr_srv_dm1'));

      await adapter.markRead!(['thr_srv_proj1', 'thr_srv_dm1', localCreated.id]);
      assert.ok(calls.some(c => c.method === 'POST' && c.url.endsWith('/api/v1/projects/proj_team/thread-reads') && Array.isArray(c.body?.threadIds) && (c.body.threadIds as string[]).includes('thr_srv_proj1')));
      assert.ok(calls.some(c => c.method === 'POST' && c.url.endsWith('/api/v1/me/thread-reads') && Array.isArray(c.body?.threadIds) && (c.body.threadIds as string[]).includes('thr_srv_dm1')));
    } finally {
      _setBaseForTests('');
      globalThis.fetch = prevFetch;
    }
  });
});
