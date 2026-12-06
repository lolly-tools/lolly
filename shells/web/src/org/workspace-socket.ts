// SPDX-License-Identifier: MPL-2.0
/**
 * Workspace-wide presence socket (`/ws/workspace`) with ticket auth, HTTP
 * presence fallback for serverless deployments, `BrowsePresence` broadcast
 * throttled under 15 Hz, and instant `CollabTileProvider` updates on `#/p`.
 */
import { BROWSE_PRESENCE_VERSION, readBrowsePresence, type BrowsePresence } from '@lolly-tools/core/collab-browse-v1';
import {
  registerCollabTileProvider,
  renderCollabBadge,
  type CollabTilePeer,
  type CollabTileProvider,
} from '../lib/collab-tile-state.ts';
import { getInstanceBase, hasInstanceSession, instanceFetch, instancePath } from '../lib/instance.ts';
import { isTauriShell } from '../lib/native-shell.ts';
import { NAV_EVENTS } from '../utils.ts';
import { collabSocketUrl, isCrossOriginSocket, SOCKET_OPEN, type CollabSocket, type CollabSocketCtor } from './collab-protocol.ts';
import type { WorkspacePeer } from '../lib/workspace-social.ts';

/** 75 ms floor keeps outbound `BrowsePresence` frames at <= 13.3 Hz (under the 15 Hz cap). */
export const WORKSPACE_PRESENCE_MIN_MS = 75;
const FALLBACK_POLL_MS = 12_000;
const RECONNECT_BASE_MS = 1_500;
const RECONNECT_MAX_MS = 30_000;

export interface WorkspaceThreadPushEvent {
  readonly threadId?: string;
  readonly projectId?: string | null;
  readonly sessionId?: string;
  readonly revision?: number;
  readonly unreadCount?: number;
}

export interface WorkspaceActivityPushEvent {
  readonly projectId?: string;
  readonly id?: string;
}

export interface WorkspaceSocketCallbacks {
  onPeersChanged?(peers: readonly WorkspacePeer[]): void;
  onThreadEvent?(event: WorkspaceThreadPushEvent): void;
  onActivityEvent?(event: WorkspaceActivityPushEvent): void;
  onInboxBadge?(unread: number): void;
}

export interface WorkspaceSocketOptions extends WorkspaceSocketCallbacks {
  principal: string;
  getFollowingUserId?: () => string | undefined;
  SocketCtor?: CollabSocketCtor | null;
}

export interface WorkspaceSocketHandle {
  peers(): readonly WorkspacePeer[];
  publishRouteNow(): void;
  setFollowing(userId: string | undefined): void;
  close(): void;
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Derive a `BrowsePresence` frame from the browser's current hash address. */
export function deriveBrowsePresenceFromHash(hash: string, following?: string): BrowsePresence | null {
  let projectId = 'workspace';
  let folderId: string | null = null;
  let open: BrowsePresence['open'] | undefined;

  if (hash.startsWith('#/p?')) {
    const params = new URLSearchParams(hash.slice('#/p?'.length));
    projectId = params.get('team') || 'projects';
    folderId = params.get('folder') || null;
    const asset = params.get('asset') || params.get('file');
    if (asset) {
      open = { kind: 'file', id: asset, mode: 'view' };
    } else if (folderId) {
      open = { kind: 'folder', id: folderId, mode: 'view' };
    }
  } else if (hash === '#/p' || hash.startsWith('#/p/')) {
    projectId = 'projects';
  } else if (hash.startsWith('#/team/')) {
    const sid = decodeURIComponent(hash.slice('#/team/'.length).split('?')[0] ?? '');
    if (sid) {
      projectId = 'team';
      open = { kind: 'session', id: sid, mode: 'edit' };
    }
  } else if (hash.startsWith('#/tool/')) {
    const tid = decodeURIComponent(hash.slice('#/tool/'.length).split('?')[0] ?? '');
    if (tid) {
      projectId = 'tools';
      open = { kind: 'session', id: tid, mode: 'edit' };
    }
  } else if (hash.startsWith('#/pro') || hash.startsWith('#/batch')) {
    projectId = 'batch';
  } else if (!hash || hash === '#' || hash === '#/') {
    projectId = 'tools';
  }

  return readBrowsePresence({
    v: BROWSE_PRESENCE_VERSION,
    projectId,
    folderId,
    ...(open ? { open } : {}),
    ...(following ? { following } : {}),
  });
}

function formatPeerLocation(browse: BrowsePresence | null, rawLocation?: unknown): string {
  if (typeof rawLocation === 'string' && rawLocation.trim()) return rawLocation.trim().slice(0, 120);
  if (!browse) return '';
  if (browse.open?.kind === 'session') return `Session · ${browse.open.id.slice(0, 12)}`;
  if (browse.open?.kind === 'file') return `File · ${browse.open.id.slice(0, 12)}`;
  if (browse.projectId === 'batch') return 'Batch';
  if (browse.folderId) return `Folder · ${browse.folderId.slice(0, 12)}`;
  if (browse.projectId && browse.projectId !== 'workspace') return `Project · ${browse.projectId.slice(0, 12)}`;
  return '';
}

function shapeWorkspacePeer(raw: unknown, selfUserId: string): WorkspacePeer | null {
  if (!isRecord(raw)) return null;
  const userId = typeof raw.userId === 'string' && raw.userId ? raw.userId : (typeof raw.id === 'string' ? raw.id : '');
  const id = typeof raw.id === 'string' && raw.id ? raw.id : userId;
  if (!id || !userId || userId === selfUserId) return null;
  const browse = readBrowsePresence(raw.presence ?? raw.browse);
  const isAgent = raw.kind === 'agent' || Boolean(browse?.agent);
  const name = typeof raw.name === 'string' && raw.name.trim()
    ? raw.name.trim().slice(0, 120)
    : (typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim().slice(0, 120) : (isAgent ? 'Agent' : 'Member'));
  const activity = typeof raw.activity === 'string' && raw.activity.trim()
    ? raw.activity.trim().slice(0, 120)
    : browse?.agent?.activity;
  const routeHash = typeof raw.routeHash === 'string' && raw.routeHash.startsWith('#/')
    ? raw.routeHash
    : (browse?.open?.kind === 'session'
      ? `#/team/${encodeURIComponent(browse.open.id)}`
      : (browse?.projectId && browse.projectId !== 'workspace' && browse.projectId !== 'projects' && browse.projectId !== 'tools'
        ? (browse.projectId === 'batch' ? '#/pro' : `#/p?team=${encodeURIComponent(browse.projectId)}${browse.folderId ? `&folder=${encodeURIComponent(browse.folderId)}` : ''}`)
        : undefined));

  return {
    id,
    userId,
    name,
    kind: isAgent ? 'agent' : 'person',
    ...(typeof raw.color === 'string' && raw.color ? { color: raw.color } : {}),
    ...(raw.away === true ? { away: true } : {}),
    ...(isAgent && (raw.working === true || Boolean(activity)) ? { working: true } : {}),
    ...(activity ? { activity } : {}),
    ...(browse?.agent?.sponsorId ? { sponsorId: browse.agent.sponsorId } : {}),
    locationLabel: formatPeerLocation(browse, raw.locationLabel),
    ...(routeHash ? { routeHash } : {}),
    browse,
  };
}

/** Build a `CollabTileProvider` indexing peers across projects, folders, sessions, and files. */
export function buildWorkspaceTileProvider(getPeers: () => readonly WorkspacePeer[]): CollabTileProvider {
  return {
    peersFor(slot: string): readonly CollabTilePeer[] {
      if (!slot) return [];
      const [prefix, rest] = slot.includes(':') ? (slot.split(':', 2) as [string, string]) : ['', slot];
      const targetId = rest || slot;
      const matched: CollabTilePeer[] = [];
      const seenUsers = new Set<string>();

      for (const peer of getPeers()) {
        const b = peer.browse;
        let hit = false;
        if (prefix === 'team-project') {
          hit = b?.projectId === targetId;
        } else if (prefix === 'team-folder') {
          hit = b?.folderId === targetId || (b?.open?.kind === 'folder' && b.open.id === targetId);
        } else if (prefix === 'team-session' || prefix === 'session') {
          hit = b?.open?.kind === 'session' && b.open.id === targetId;
        } else if (prefix === 'team-asset') {
          hit = b?.open?.kind === 'file' && b.open.id === targetId;
        } else {
          hit = b?.projectId === targetId
            || b?.folderId === targetId
            || b?.open?.id === targetId;
        }
        if (!hit || seenUsers.has(peer.userId)) continue;
        seenUsers.add(peer.userId);
        matched.push({
          id: peer.id,
          name: peer.kind === 'agent' ? `${peer.name} (AI)` : peer.name,
          ...(peer.color ? { color: peer.color } : {}),
          ...(peer.away ? { away: true } : {}),
        });
      }
      return matched;
    },
  };
}

function paintLiveTilesInDom(provider: CollabTileProvider): void {
  if (typeof document === 'undefined') return;
  const tiles = document.querySelectorAll<HTMLElement>(
    '.folder-tile[data-kind="team-project"], .folder-tile[data-kind="team-folder"], .folder-tile[data-kind="team-session"], .folder-tile[data-kind="team-asset"]',
  );
  for (const tile of tiles) {
    const ref = tile.dataset.ref || tile.dataset.slot || '';
    const kind = tile.dataset.kind ?? '';
    if (!ref) continue;
    const keyed = provider.peersFor(`${kind}:${ref}`);
    renderCollabBadge(tile, keyed.length > 0 ? keyed : provider.peersFor(ref));
  }
}

async function fetchWorkspaceTicket(base: string): Promise<string[] | null> {
  try {
    const url = base ? `${base}/api/v1/collab/workspace/socket-ticket` : instancePath('/api/v1/collab/workspace/socket-ticket');
    const res = await instanceFetch(url, { method: 'POST', credentials: 'include' });
    if (!res.ok) return null;
    const body = await res.json() as { ticket?: unknown };
    if (typeof body.ticket !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(body.ticket)) return null;
    return ['lolly-workspace-v1', `lolly-ticket.${body.ticket}`];
  } catch {
    return null;
  }
}

function handleInboundWorkspaceFrame(
  rawData: unknown,
  principal: string,
  peerMap: Map<string, WorkspacePeer>,
  callbacks: WorkspaceSocketCallbacks,
  notifyPeers: () => void,
): void {
  if (typeof rawData !== 'string') return;
  let frame: unknown;
  try { frame = JSON.parse(rawData); } catch { return; }
  if (!isRecord(frame) || typeof frame.t !== 'string') return;

  if (frame.t === 'welcome' || frame.t === 'join-ack' || frame.t === 'roster' || frame.t === 'presence-snapshot') {
    peerMap.clear();
    const rawPeers = Array.isArray(frame.peers) ? frame.peers : (Array.isArray(frame.roster) ? frame.roster : []);
    for (const item of rawPeers) {
      const p = shapeWorkspacePeer(item, principal);
      if (p) peerMap.set(p.id, p);
    }
    if (typeof frame.unreadThreads === 'number') callbacks.onThreadEvent?.({ unreadCount: frame.unreadThreads });
    if (typeof frame.inboxUnread === 'number') callbacks.onInboxBadge?.(frame.inboxUnread);
    notifyPeers();
    return;
  }
  if (frame.t === 'peer-join' || frame.t === 'peer-presence' || frame.t === 'browse') {
    const candidate = isRecord(frame.peer) ? frame.peer : {
      id: frame.from ?? frame.id,
      userId: frame.userId ?? frame.from,
      name: frame.name,
      kind: frame.kind,
      color: frame.color,
      presence: frame.presence ?? frame.browse,
    };
    const p = shapeWorkspacePeer(candidate, principal);
    if (p) { peerMap.set(p.id, p); notifyPeers(); }
    return;
  }
  if (frame.t === 'peer-leave') {
    const leaveId = typeof frame.id === 'string' ? frame.id : (typeof frame.from === 'string' ? frame.from : '');
    if (leaveId && peerMap.delete(leaveId)) notifyPeers();
    return;
  }
  if (frame.t === 'thread-event') {
    callbacks.onThreadEvent?.({
      ...(typeof frame.threadId === 'string' ? { threadId: frame.threadId } : {}),
      ...(frame.projectId === null || typeof frame.projectId === 'string' ? { projectId: frame.projectId } : {}),
      ...(typeof frame.sessionId === 'string' ? { sessionId: frame.sessionId } : {}),
      ...(typeof frame.revision === 'number' ? { revision: frame.revision } : {}),
      ...(typeof frame.unreadCount === 'number' ? { unreadCount: frame.unreadCount } : {}),
    });
    return;
  }
  if (frame.t === 'activity-event') {
    callbacks.onActivityEvent?.({
      ...(typeof frame.projectId === 'string' ? { projectId: frame.projectId } : {}),
      ...(typeof frame.id === 'string' ? { id: frame.id } : {}),
    });
    return;
  }
  if (frame.t === 'inbox-badge') {
    const count = typeof frame.unread === 'number' ? frame.unread : (typeof frame.count === 'number' ? frame.count : undefined);
    if (count !== undefined) callbacks.onInboxBadge?.(Math.max(0, count));
  }
}

export function startWorkspaceSocket(opts: WorkspaceSocketOptions): WorkspaceSocketHandle {
  const base = getInstanceBase();
  const peerMap = new Map<string, WorkspacePeer>();
  let followingUserId = opts.getFollowingUserId?.();
  let socket: CollabSocket | null = null;
  let closed = false;
  let pollingFallback = false;
  let pollStopped = false;
  let reconnectAttempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let throttleTimer: ReturnType<typeof setTimeout> | undefined;
  let lastSentAt = -Infinity;
  let queuedPresence: BrowsePresence | null = null;

  const currentPeers = (): readonly WorkspacePeer[] => [...peerMap.values()];
  const tileProvider = buildWorkspaceTileProvider(currentPeers);
  const unregisterTileProvider = registerCollabTileProvider(tileProvider);

  function notifyPeers(): void {
    const list = currentPeers();
    paintLiveTilesInDom(tileProvider);
    opts.onPeersChanged?.(list);
  }

  function flushPresence(presence: BrowsePresence): void {
    if (!socket || socket.readyState !== SOCKET_OPEN) return;
    lastSentAt = Date.now();
    try {
      socket.send(JSON.stringify({ t: 'browse', presence }));
    } catch { /* socket closing */ }
  }

  function schedulePresenceBroadcast(): void {
    if (closed || typeof location === 'undefined') return;
    const next = deriveBrowsePresenceFromHash(location.hash || '', followingUserId);
    if (!next) return;
    const elapsed = Date.now() - lastSentAt;
    if (elapsed >= WORKSPACE_PRESENCE_MIN_MS && !throttleTimer) {
      flushPresence(next);
      return;
    }
    queuedPresence = next;
    if (!throttleTimer) {
      const wait = Math.max(10, WORKSPACE_PRESENCE_MIN_MS - elapsed);
      throttleTimer = setTimeout(() => {
        throttleTimer = undefined;
        if (queuedPresence && !closed) {
          const pending = queuedPresence;
          queuedPresence = null;
          flushPresence(pending);
        }
      }, wait);
    }
  }

  async function pollFallbackOnce(): Promise<void> {
    if (closed || pollStopped) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    try {
      const res = await instanceFetch(instancePath('/api/v1/workspace/presence'), { credentials: 'include' });
      if (closed) return;
      if (!res.ok) {
        if ([401, 403, 404].includes(res.status)) {
          pollStopped = true;
          if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined; }
        }
        return;
      }
      const body = await res.json() as { peers?: unknown[]; unreadThreads?: unknown; inboxUnread?: unknown };
      if (closed) return;
      peerMap.clear();
      for (const raw of Array.isArray(body.peers) ? body.peers : []) {
        const p = shapeWorkspacePeer(raw, opts.principal);
        if (p) peerMap.set(p.id, p);
      }
      if (typeof body.unreadThreads === 'number') opts.onThreadEvent?.({ unreadCount: body.unreadThreads });
      if (typeof body.inboxUnread === 'number') opts.onInboxBadge?.(body.inboxUnread);
      notifyPeers();
    } catch { /* transient offline */ }
  }

  function startHttpFallback(): void {
    if (closed || pollingFallback || pollStopped) return;
    pollingFallback = true;
    void pollFallbackOnce();
    pollTimer = setInterval(() => { void pollFallbackOnce(); }, FALLBACK_POLL_MS);
  }

  async function connectSocket(): Promise<void> {
    if (closed || base !== getInstanceBase()) return;
    const Ctor = opts.SocketCtor !== undefined
      ? opts.SocketCtor
      : ((globalThis as { WebSocket?: CollabSocketCtor }).WebSocket ?? null);
    if (!Ctor || typeof location === 'undefined') {
      startHttpFallback();
      return;
    }
    const wsUrl = collabSocketUrl(instancePath('/ws/workspace'), location.href);
    const needsTicket = (isTauriShell() && hasInstanceSession()) || isCrossOriginSocket(wsUrl, location.href);
    const protocols = needsTicket ? await fetchWorkspaceTicket(base) : null;
    if (closed) return;
    if (needsTicket && !protocols) {
      startHttpFallback();
      return;
    }

    let opened = false;
    try {
      socket = protocols ? new Ctor(wsUrl, protocols) : new Ctor(wsUrl);
    } catch {
      startHttpFallback();
      return;
    }
    socket.onopen = () => {
      if (closed) { socket?.close(1000); return; }
      opened = true;
      reconnectAttempt = 0;
      schedulePresenceBroadcast();
    };
    socket.onmessage = ev => handleInboundWorkspaceFrame(ev.data, opts.principal, peerMap, opts, notifyPeers);
    socket.onerror = () => { /* handled in onclose */ };
    socket.onclose = (ev) => {
      socket = null;
      if (closed) return;
      if (!opened || ev.code === 4001 || ev.code === 4004 || ev.code === 1008) {
        startHttpFallback();
        return;
      }
      const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** reconnectAttempt++);
      reconnectTimer = setTimeout(() => { reconnectTimer = undefined; void connectSocket(); }, delay);
    };
  }

  const onRouteChange = (): void => schedulePresenceBroadcast();
  if (typeof window !== 'undefined') {
    for (const ev of NAV_EVENTS) window.addEventListener(ev, onRouteChange);
  }
  void connectSocket();

  return {
    peers: currentPeers,
    publishRouteNow: schedulePresenceBroadcast,
    setFollowing(userId) {
      followingUserId = userId;
      schedulePresenceBroadcast();
    },
    close() {
      if (closed) return;
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (throttleTimer) clearTimeout(throttleTimer);
      if (typeof window !== 'undefined') {
        for (const ev of NAV_EVENTS) window.removeEventListener(ev, onRouteChange);
      }
      if (socket) {
        socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
        try { socket.close(1000); } catch { /* ignore */ }
        socket = null;
      }
      peerMap.clear();
      paintLiveTilesInDom(tileProvider);
      unregisterTileProvider();
    },
  };
}
