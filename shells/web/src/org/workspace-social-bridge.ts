// SPDX-License-Identifier: MPL-2.0
/**
 * Connects `org/workspace-socket.ts`, `org/workspace-threads.ts`, and
 * `lib/workspace-follow.ts` to the neutral `lib/workspace-social.ts` registry
 * whenever a member session is active on a Lolly Work instance.
 */
import { getHostRef } from '../lib/host-ref.ts';
import { getSessionSource, getSessionWriter } from '../lib/session-source.ts';
import { createWorkspaceFollowController } from '../lib/workspace-follow.ts';
import {
  notifyWorkspaceSocialChanged,
  registerWorkspaceSocialProvider,
  type OpenAgentSheetOptions,
} from '../lib/workspace-social.ts';
import { startWorkspaceSocket } from './workspace-socket.ts';
import { createOrgThreadsAdapter } from './workspace-threads.ts';

export interface StartOrgWorkspaceSocialOptions {
  principal: string;
  userName: string;
  workspaceName: () => string;
  livePresence?: boolean;
  onInboxBadge?: (unread: number) => void;
}

function isLocalUnsavedToolRoute(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hash.startsWith('#/team/')) return false;
  return location.hash.startsWith('#/tool/')
    || location.pathname === '/design'
    || location.pathname.startsWith('/t/');
}

function currentProjectIdFromHash(): string | null {
  if (typeof location === 'undefined') return null;
  if (location.hash.startsWith('#/p?')) {
    return new URLSearchParams(location.hash.slice('#/p?'.length)).get('team');
  }
  return null;
}

export function startOrgWorkspaceSocial(opts: StartOrgWorkspaceSocialOptions): () => void {
  let unreadThreads = 0;
  let socketHandle: ReturnType<typeof startWorkspaceSocket> | null = null;

  const followController = createWorkspaceFollowController({
    getPeers: () => socketHandle?.peers() ?? [],
    onFollowChanged: (userId) => {
      socketHandle?.setFollowing(userId);
      notifyWorkspaceSocialChanged();
    },
  });

  socketHandle = opts.livePresence === false ? null : startWorkspaceSocket({
    principal: opts.principal,
    getFollowingUserId: () => followController.state().peer?.userId,
    onPeersChanged: (peers) => {
      followController.syncPeers(peers);
      notifyWorkspaceSocialChanged();
    },
    onThreadEvent: (ev) => {
      if (typeof ev.unreadCount === 'number') {
        unreadThreads = Math.max(0, ev.unreadCount);
      } else {
        unreadThreads += 1;
      }
      notifyWorkspaceSocialChanged();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('lolly:workspace-thread-event', { detail: ev }));
      }
    },
    onActivityEvent: (ev) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('lolly:workspace-activity-event', { detail: ev }));
      }
    },
    onInboxBadge: (unread) => {
      opts.onInboxBadge?.(unread);
    },
  });

  const baseThreads = createOrgThreadsAdapter({
    principal: () => opts.principal,
    getPeers: () => socketHandle?.peers() ?? [],
  });

  const threads = {
    ...baseThreads,
    async markRead(threadIds: readonly string[]) {
      unreadThreads = Math.max(0, unreadThreads - threadIds.length);
      notifyWorkspaceSocialChanged();
      await baseThreads.markRead?.(threadIds);
    },
  };

  const unregister = registerWorkspaceSocialProvider({
    isConnected: () => true,
    workspaceName: opts.workspaceName,
    currentUser: () => ({ id: opts.principal, name: opts.userName || 'Member' }),
    peers: () => socketHandle?.peers() ?? [],
    unreadCount: () => unreadThreads,
    followingPeerId: () => followController.state().followingPeerId,
    followPeer: (peerId) => followController.follow(peerId),
    canSaveLocalToShared: () => isLocalUnsavedToolRoute() && Boolean(getSessionWriter()),
    openConnectSheet: () => {
      void import('../components/instance-sheet.ts').then(m =>
        m.openInstanceSheet(getHostRef() ?? { log: () => {} }, { start: 'connect' }),
      );
    },
    openInvitePeople: (inviteOpts) => {
      if (typeof document !== 'undefined') {
        const inTeamSession = typeof location !== 'undefined' && location.hash.startsWith('#/team/');
        if (inviteOpts?.saveLocalFirst || inTeamSession) {
          const shareBtn = document.querySelector<HTMLElement>('[data-action="share"]');
          if (shareBtn) { shareBtn.click(); return; }
        }
      }
      const projId = inviteOpts?.projectId ?? currentProjectIdFromHash();
      if (projId && typeof location !== 'undefined') {
        location.hash = `#/p?team=${encodeURIComponent(projId)}&tab=people`;
        return;
      }
      if (getSessionSource() && typeof location !== 'undefined') {
        const focusSharedSection = (): boolean => {
          if (typeof document === 'undefined') return false;
          const sharedSec = document.querySelector<HTMLElement>('.projects-shared');
          if (!sharedSec) return false;
          sharedSec.scrollIntoView({ block: 'start' });
          const firstAction = sharedSec.querySelector<HTMLElement>(
            'a.tile-primary, [data-browse-team], [data-new-team-project], button',
          );
          firstAction?.focus({ preventScroll: true });
          return true;
        };
        if (location.hash === '#/p' || location.hash.startsWith('#/p?')) {
          if (!focusSharedSection()) {
            document.querySelector<HTMLElement>('[data-new-team-project]')?.focus();
          }
          return;
        }
        location.hash = '#/p';
        setTimeout(() => { focusSharedSection(); }, 80);
      }
    },
    openAgentSheet: (agentOpts?: OpenAgentSheetOptions) => {
      void import('./document-agents.ts').then(m => m.openUnifiedAgentSheet(agentOpts));
    },
    threads,
  });

  const unsubFollow = followController.subscribe(() => notifyWorkspaceSocialChanged());

  return () => {
    unsubFollow();
    unregister();
    followController.dispose();
    socketHandle?.close();
    socketHandle = null;
  };
}
