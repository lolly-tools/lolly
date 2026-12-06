// SPDX-License-Identifier: MPL-2.0
/**
 * App-wide cross-view Follow controller (`plans/198` + Social Workspace S2).
 *
 * Follows an online teammate or active agent across Projects, shared folders,
 * file views, Batch (`/pro`), and `#/team/<sessionId>` live tool sessions,
 * handing off into `views/tool-follow.ts` for in-tool camera/surface following.
 * Any local click or keypress outside the follow chrome exits Follow cleanly.
 */
import type { BrowsePresence } from '@lolly-tools/core/collab-browse-v1';
import { injectStyleOnce } from './inject-style.ts';
import type { WorkspacePeer } from './workspace-social.ts';

const STYLE_ID = 'workspace-follow-banner-styles';
const ECHO_GUARD_MS = 120;

const BANNER_CSS = `
.workspace-follow-banner {
  position: fixed;
  top: calc(var(--chrome-top, 8px) + var(--vv-top, 0px));
  inset-inline: 0;
  margin-inline: auto;
  width: fit-content;
  max-width: calc(100vw - 24px);
  z-index: var(--z-toast, 90);
  display: inline-flex;
  align-items: center;
  gap: var(--sp-3, 10px);
  padding: 6px 10px 6px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid hsl(var(--primary));
  background: hsl(var(--card) / 0.96);
  color: hsl(var(--foreground));
  box-shadow: var(--ui-elevation-floating);
  font-size: var(--fs-xs);
  line-height: 1.2;
}
.workspace-follow-banner[hidden] {
  display: none;
}
.workspace-follow-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-round);
  background: hsl(var(--primary));
  flex: none;
}
.workspace-follow-text {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: min(440px, 65vw);
}
.workspace-follow-stop {
  flex: none;
}
`;

export type FollowPauseReason = 'access-fenced' | 'offline' | null;
export type FollowStopReason = 'button' | 'local-input' | 'replaced' | 'dispose';

export interface WorkspaceFollowState {
  readonly followingPeerId: string | null;
  readonly peer: WorkspacePeer | null;
  readonly pausedReason: FollowPauseReason;
  readonly targetRoute: string | null;
  readonly inToolFollowUserId: string | null;
}

export interface WorkspaceFollowOptions {
  getPeers(): readonly WorkspacePeer[];
  canAccessProject?(projectId: string): boolean;
  currentHash?(): string;
  navigate?(hash: string): void;
  onFollowChanged?(followingUserId: string | undefined): void;
  mountBanner?: boolean;
  doc?: Document | null;
  now?: () => number;
}

export interface WorkspaceFollowController {
  state(): WorkspaceFollowState;
  follow(peerId: string | null): void;
  syncPeers(peers?: readonly WorkspacePeer[]): void;
  stop(reason?: FollowStopReason): void;
  subscribe(listener: (state: WorkspaceFollowState) => void): () => void;
  dispose(): void;
}

let currentInToolUserId: string | null = null;
const inToolListeners = new Set<(userId: string | null) => void>();

function setInToolFollowUserId(userId: string | null): void {
  if (currentInToolUserId === userId) return;
  currentInToolUserId = userId;
  for (const fn of [...inToolListeners]) {
    try { fn(userId); } catch { /* isolate */ }
  }
}

export function activeInToolFollowUserId(): string | null {
  return currentInToolUserId;
}

export function subscribeInToolFollow(fn: (userId: string | null) => void): () => void {
  inToolListeners.add(fn);
  return () => { inToolListeners.delete(fn); };
}

/** Map a peer's `BrowsePresence` into a navigable workspace route hash. */
export function routeForBrowsePresence(
  presence: BrowsePresence | null | undefined,
  fallbackRouteHash?: string,
): string | null {
  if (presence) {
    if (presence.open?.kind === 'session' && presence.open.id) {
      return `#/team/${encodeURIComponent(presence.open.id)}`;
    }
    if (presence.open?.kind === 'file' && presence.open.id && presence.projectId) {
      const folderPart = presence.folderId ? `&folder=${encodeURIComponent(presence.folderId)}` : '';
      return `#/p?team=${encodeURIComponent(presence.projectId)}&asset=${encodeURIComponent(presence.open.id)}${folderPart}`;
    }
    if (presence.open?.kind === 'folder' && presence.open.id && presence.projectId) {
      return `#/p?team=${encodeURIComponent(presence.projectId)}&folder=${encodeURIComponent(presence.open.id)}`;
    }
    if (presence.projectId === 'batch') {
      return '#/pro';
    }
    if (presence.projectId) {
      const folderPart = presence.folderId ? `&folder=${encodeURIComponent(presence.folderId)}` : '';
      return `#/p?team=${encodeURIComponent(presence.projectId)}${folderPart}`;
    }
  }
  if (fallbackRouteHash?.startsWith('#/')) {
    return fallbackRouteHash;
  }
  return null;
}

export function formatFollowBannerLabel(peer: WorkspacePeer, pausedReason: FollowPauseReason): string {
  if (pausedReason === 'access-fenced') {
    return `Following ${peer.name} · Paused (private project)`;
  }
  if (pausedReason === 'offline') {
    return `Following ${peer.name} · Offline`;
  }
  const detail = [peer.locationLabel, peer.activity].filter(Boolean).join(' · ');
  return detail ? `Following ${peer.name} · ${detail}` : `Following ${peer.name}`;
}

export function createWorkspaceFollowController(opts: WorkspaceFollowOptions): WorkspaceFollowController {
  const now = opts.now ?? (() => Date.now());
  const readHash = opts.currentHash ?? (() => (typeof location !== 'undefined' ? location.hash : ''));
  const goHash = opts.navigate ?? ((hash: string) => { if (typeof location !== 'undefined') location.hash = hash; });
  const doc = opts.doc === undefined ? (typeof document !== 'undefined' ? document : null) : opts.doc;
  const shouldMountBanner = opts.mountBanner !== false && Boolean(doc?.body);

  let followingId: string | null = null;
  let lastNavEchoUntil = -Infinity;
  let disposed = false;
  let detachInputGuard: (() => void) | null = null;
  let bannerEl: HTMLElement | null = null;
  let bannerTextEl: HTMLElement | null = null;

  let state: WorkspaceFollowState = {
    followingPeerId: null,
    peer: null,
    pausedReason: null,
    targetRoute: null,
    inToolFollowUserId: null,
  };
  const listeners = new Set<(next: WorkspaceFollowState) => void>();

  function emit(): void {
    syncBanner();
    setInToolFollowUserId(state.inToolFollowUserId);
    for (const fn of [...listeners]) {
      try { fn(state); } catch { /* isolate */ }
    }
  }

  function ensureBanner(): void {
    if (!shouldMountBanner || !doc || bannerEl) return;
    injectStyleOnce(STYLE_ID, BANNER_CSS, doc);
    bannerEl = doc.createElement('div');
    bannerEl.className = 'workspace-follow-banner';
    bannerEl.setAttribute('role', 'status');
    bannerEl.setAttribute('aria-live', 'polite');
    bannerEl.hidden = true;

    const dot = doc.createElement('span');
    dot.className = 'workspace-follow-dot';
    dot.setAttribute('aria-hidden', 'true');

    bannerTextEl = doc.createElement('span');
    bannerTextEl.className = 'workspace-follow-text';

    const stopBtn = doc.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'btn btn--sm btn--ghost workspace-follow-stop';
    stopBtn.dataset.act = 'stop-workspace-follow';
    stopBtn.textContent = 'Stop';
    stopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stop('button');
    });

    bannerEl.append(dot, bannerTextEl, stopBtn);
    doc.body.appendChild(bannerEl);
  }

  function syncBanner(): void {
    if (!shouldMountBanner) return;
    if (!state.followingPeerId || !state.peer) {
      if (bannerEl) bannerEl.hidden = true;
      return;
    }
    ensureBanner();
    if (bannerEl && bannerTextEl) {
      bannerTextEl.textContent = formatFollowBannerLabel(state.peer, state.pausedReason);
      bannerEl.hidden = false;
    }
  }

  function attachInputGuards(): void {
    if (detachInputGuard || !doc) return;
    const win = doc.defaultView;
    const onPointerDown = (e: Event): void => {
      if (now() < lastNavEchoUntil) return;
      const target = e.target instanceof doc.defaultView!.Element ? e.target : null;
      if (target?.closest('.workspace-follow-banner, .workspace-pill, .workspace-team-popover, .workspace-team-sheet')) return;
      stop('local-input');
    };
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Shift' || e.key === 'CapsLock' || e.key === 'Tab') return;
      if (e.key === 'Escape') e.preventDefault();
      stop('local-input');
    };
    doc.addEventListener('pointerdown', onPointerDown, true);
    win?.addEventListener('keydown', onKeyDown, true);
    detachInputGuard = () => {
      doc.removeEventListener('pointerdown', onPointerDown, true);
      win?.removeEventListener('keydown', onKeyDown, true);
    };
  }

  function applyPeerState(peers: readonly WorkspacePeer[]): void {
    if (!followingId || disposed) return;
    const peer = peers.find(p => p.id === followingId || p.userId === followingId) ?? null;
    if (!peer) {
      state = {
        followingPeerId: followingId,
        peer: state.peer,
        pausedReason: 'offline',
        targetRoute: null,
        inToolFollowUserId: null,
      };
      emit();
      return;
    }
    const projectId = peer.browse?.projectId;
    if (projectId && projectId !== 'batch' && opts.canAccessProject && !opts.canAccessProject(projectId)) {
      state = {
        followingPeerId: peer.id,
        peer,
        pausedReason: 'access-fenced',
        targetRoute: null,
        inToolFollowUserId: null,
      };
      emit();
      return;
    }
    const targetRoute = routeForBrowsePresence(peer.browse, peer.routeHash);
    const inTool = targetRoute?.startsWith('#/team/') ? peer.userId : null;
    state = {
      followingPeerId: peer.id,
      peer,
      pausedReason: null,
      targetRoute,
      inToolFollowUserId: inTool,
    };
    if (targetRoute && readHash() !== targetRoute) {
      lastNavEchoUntil = now() + ECHO_GUARD_MS;
      goHash(targetRoute);
    }
    emit();
  }

  function stop(_reason: FollowStopReason = 'button'): void {
    if (!followingId && !state.followingPeerId) return;
    followingId = null;
    detachInputGuard?.();
    detachInputGuard = null;
    state = {
      followingPeerId: null,
      peer: null,
      pausedReason: null,
      targetRoute: null,
      inToolFollowUserId: null,
    };
    opts.onFollowChanged?.(undefined);
    emit();
  }

  function follow(peerId: string | null): void {
    if (disposed) return;
    if (!peerId) { stop('button'); return; }
    const peers = opts.getPeers();
    const peer = peers.find(p => p.id === peerId || p.userId === peerId) ?? null;
    followingId = peer ? peer.id : peerId;
    lastNavEchoUntil = now() + ECHO_GUARD_MS;
    attachInputGuards();
    opts.onFollowChanged?.(peer?.userId ?? peerId);
    applyPeerState(peers);
  }

  return {
    state: () => state,
    follow,
    syncPeers(peers) {
      applyPeerState(peers ?? opts.getPeers());
    },
    stop,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop('dispose');
      bannerEl?.remove();
      bannerEl = null;
      bannerTextEl = null;
      listeners.clear();
    },
  };
}
