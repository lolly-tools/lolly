// SPDX-License-Identifier: MPL-2.0
/**
 * Neutral registry and pure helpers for workspace presence, cross-view follow,
 * and unified right-hand threads (General Chat, 1:1 DMs, and universal anchors).
 *
 * Views and components talk only to this module. Optional control-plane modules
 * under `org/` register live providers when a member session is active; offline
 * and single-player sessions automatically fall back to local device threads.
 */
import {
  COMMENT_BODY_LIMIT,
  COMMENT_WORK_REF_LIMIT,
  readCommentAnchor,
  readWorkItemRefs,
  type CommentAnchor,
  type CommentMessage,
  type CommentSubjectKind,
  type CommentThread,
  type WorkItemRefV1,
} from '@lolly-tools/core/canvas-review-v1';
import type { BrowsePresence } from '@lolly-tools/core/collab-browse-v1';

export type UnifiedThreadFilter = 'all' | 'general' | 'anchored' | 'unresolved' | 'involving';
export type AgentSheetScope = 'workspace' | 'project' | 'document' | 'device';

export interface WorkspacePeer {
  readonly id: string;
  readonly userId: string;
  readonly name: string;
  readonly kind: 'person' | 'agent';
  readonly color?: string;
  readonly away?: boolean;
  readonly working?: boolean;
  readonly activity?: string;
  readonly sponsorId?: string;
  readonly sponsorName?: string;
  readonly locationLabel?: string;
  readonly routeHash?: string;
  readonly browse?: BrowsePresence | null;
}

export interface WorkspaceActivityItem {
  readonly id: string;
  readonly kind: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly actorKind?: 'person' | 'agent';
  readonly summary: string;
  readonly createdAt: string;
  readonly routeHash?: string;
  readonly workRef?: WorkItemRefV1;
}

export interface OpenThreadsOptions {
  readonly filter?: UnifiedThreadFilter;
  readonly threadId?: string;
  readonly projectId?: string | null;
  readonly sessionId?: string;
  readonly draftAnchor?: CommentAnchor;
  readonly draftSubjectKind?: CommentSubjectKind;
  readonly draftSubjectId?: string;
  readonly draftWorkRef?: WorkItemRefV1;
  readonly targetAgentId?: string;
  readonly targetAgentName?: string;
  readonly targetUserId?: string;
  readonly targetUserName?: string;
  readonly showActivity?: boolean;
}

export interface OpenAgentSheetOptions {
  readonly scope?: AgentSheetScope;
  readonly projectId?: string | null;
  readonly sessionId?: string | null;
}

export interface MentionCandidate {
  readonly id: string;
  readonly name: string;
  readonly kind: 'person' | 'agent';
}

export interface CreateUnifiedThreadInput {
  readonly anchor: CommentAnchor;
  readonly body: string;
  readonly mentions?: readonly string[];
  readonly workRefs?: readonly WorkItemRefV1[];
  readonly projectId?: string | null;
  readonly sessionId?: string;
  readonly subjectKind?: CommentSubjectKind;
  readonly subjectId?: string;
}

export interface ReplyUnifiedThreadInput {
  readonly body: string;
  readonly mentions?: readonly string[];
  readonly workRefs?: readonly WorkItemRefV1[];
}

export interface WorkspaceThreadsAdapter {
  listThreads(scope: { projectId?: string | null; sessionId?: string | null }): Promise<readonly CommentThread[]>;
  createThread(input: CreateUnifiedThreadInput): Promise<CommentThread>;
  replyThread(thread: CommentThread, input: ReplyUnifiedThreadInput): Promise<CommentThread>;
  setResolved(thread: CommentThread, resolved: boolean): Promise<CommentThread>;
  deleteMessage?(thread: CommentThread, messageId: string): Promise<CommentThread>;
  markRead?(threadIds: readonly string[]): Promise<void>;
  suggestMentions?(query: string, projectId?: string | null): Promise<readonly MentionCandidate[]>;
  listActivity?(projectId: string): Promise<readonly WorkspaceActivityItem[]>;
}

export interface WorkspaceSocialProvider {
  isConnected(): boolean;
  workspaceName(): string;
  currentUser(): { id: string; name: string } | null;
  peers(): readonly WorkspacePeer[];
  unreadCount(): number;
  followingPeerId(): string | null;
  followPeer(peerId: string | null): void;
  openConnectSheet?(): void;
  openInvitePeople?(opts?: { projectId?: string | null; sessionId?: string | null; saveLocalFirst?: boolean }): void;
  canSaveLocalToShared?(): boolean;
  openAgentSheet?(opts?: OpenAgentSheetOptions): void;
  readonly threads?: WorkspaceThreadsAdapter;
}

export interface WorkspaceSocialSnapshot {
  readonly connected: boolean;
  readonly workspaceName: string;
  readonly currentUser: { id: string; name: string } | null;
  readonly peers: readonly WorkspacePeer[];
  readonly unreadCount: number;
  readonly followingPeerId: string | null;
  readonly canSaveLocalToShared: boolean;
}

let activeProvider: WorkspaceSocialProvider | null = null;
let localFollowingPeerId: string | null = null;
let threadsOpener: ((opts?: OpenThreadsOptions) => void) | null = null;
let pendingOpenOptions: OpenThreadsOptions | undefined;
const socialListeners = new Set<(snapshot: WorkspaceSocialSnapshot) => void>();
const workContextReaders = new Set<() => WorkItemRefV1 | null>();
const anchorJumpers = new Set<(thread: CommentThread) => boolean>();

export function getWorkspaceSocialSnapshot(): WorkspaceSocialSnapshot {
  if (!activeProvider) {
    return {
      connected: false,
      workspaceName: '',
      currentUser: null,
      peers: [],
      unreadCount: 0,
      followingPeerId: localFollowingPeerId,
      canSaveLocalToShared: false,
    };
  }
  return {
    connected: activeProvider.isConnected(),
    workspaceName: activeProvider.workspaceName(),
    currentUser: activeProvider.currentUser(),
    peers: activeProvider.peers(),
    unreadCount: activeProvider.unreadCount(),
    followingPeerId: activeProvider.followingPeerId(),
    canSaveLocalToShared: activeProvider.canSaveLocalToShared?.() ?? false,
  };
}

export function notifyWorkspaceSocialChanged(): void {
  const snapshot = getWorkspaceSocialSnapshot();
  for (const listener of [...socialListeners]) {
    try { listener(snapshot); } catch { /* isolate UI subscribers */ }
  }
}

export function registerWorkspaceSocialProvider(provider: WorkspaceSocialProvider): () => void {
  activeProvider = provider;
  notifyWorkspaceSocialChanged();
  return () => {
    if (activeProvider === provider) {
      activeProvider = null;
      notifyWorkspaceSocialChanged();
    }
  };
}

export function getWorkspaceSocialProvider(): WorkspaceSocialProvider | null {
  return activeProvider;
}

export function getWorkspacePeers(): readonly WorkspacePeer[] {
  return activeProvider ? activeProvider.peers() : [];
}

export function subscribeWorkspaceSocial(listener: (snapshot: WorkspaceSocialSnapshot) => void): () => void {
  socialListeners.add(listener);
  return () => { socialListeners.delete(listener); };
}

export function followWorkspacePeer(peerId: string | null): void {
  if (activeProvider) {
    activeProvider.followPeer(peerId);
    notifyWorkspaceSocialChanged();
    return;
  }
  localFollowingPeerId = peerId;
  notifyWorkspaceSocialChanged();
}

export function registerUnifiedThreadsOpener(opener: (opts?: OpenThreadsOptions) => void): () => void {
  threadsOpener = opener;
  if (pendingOpenOptions !== undefined) {
    const queued = pendingOpenOptions;
    pendingOpenOptions = undefined;
    opener(queued);
  }
  return () => {
    if (threadsOpener === opener) threadsOpener = null;
  };
}

export function openUnifiedThreadsDrawer(opts?: OpenThreadsOptions): void {
  if (threadsOpener) {
    threadsOpener(opts);
    return;
  }
  pendingOpenOptions = opts ?? {};
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lolly:open-threads', { detail: pendingOpenOptions }));
  }
}

export function registerWorkContextReader(reader: () => WorkItemRefV1 | null): () => void {
  workContextReaders.add(reader);
  return () => { workContextReaders.delete(reader); };
}

export function deriveRouteWorkRef(hash: string, pageTitle = ''): WorkItemRefV1 | null {
  const cleanTitle = pageTitle.replace(/\s*[·-]\s*Lolly.*$/i, '').trim();
  if (hash.startsWith('#/team/')) {
    const rawId = hash.slice('#/team/'.length).split('?')[0] ?? '';
    const id = decodeURIComponent(rawId);
    if (!id) return null;
    return { kind: 'session', id, label: cleanTitle || `Session ${id.slice(0, 8)}`, routeHash: `#/team/${encodeURIComponent(id)}` };
  }
  if (hash.startsWith('#/p?')) {
    const params = new URLSearchParams(hash.slice('#/p?'.length));
    const projectId = params.get('team') ?? undefined;
    const assetId = params.get('asset');
    const folderId = params.get('folder');
    if (assetId) {
      return { kind: 'file', id: assetId, ...(projectId ? { projectId } : {}), label: cleanTitle || `File ${assetId.slice(0, 8)}`, routeHash: hash };
    }
    if (folderId) {
      return { kind: 'folder', id: folderId, ...(projectId ? { projectId } : {}), label: cleanTitle || `Folder ${folderId.slice(0, 8)}`, routeHash: hash };
    }
    if (projectId) {
      return { kind: 'folder', id: projectId, projectId, label: cleanTitle || `Project ${projectId.slice(0, 8)}`, routeHash: hash };
    }
  }
  if (hash.startsWith('#/tool/')) {
    const rest = hash.slice('#/tool/'.length);
    const toolId = decodeURIComponent(rest.split('?')[0] ?? '');
    if (toolId) return { kind: 'tool', id: toolId, label: cleanTitle || toolId, routeHash: hash };
  }
  if (hash.startsWith('#/pro') || hash.startsWith('#/batch')) {
    return { kind: 'cell', id: 'batch-sheet', label: cleanTitle || 'Batch sheet', routeHash: hash };
  }
  if (hash.startsWith('#/a')) {
    return { kind: 'asset', id: 'catalog', label: cleanTitle || 'Assets', routeHash: hash };
  }
  return null;
}

export function readCurrentWorkContext(): WorkItemRefV1 | null {
  for (const reader of workContextReaders) {
    try {
      const ref = reader();
      if (ref) return ref;
    } catch { /* ignore reader error */ }
  }
  if (typeof location === 'undefined') return null;
  const docTitle = typeof document !== 'undefined' ? document.title : '';
  return deriveRouteWorkRef(location.hash || '', docTitle);
}

export function registerAnchorJumper(jumper: (thread: CommentThread) => boolean): () => void {
  anchorJumpers.add(jumper);
  return () => { anchorJumpers.delete(jumper); };
}

export function threadRouteHash(thread: CommentThread): string | null {
  if (thread.anchor.kind === 'cell') return '#/pro';
  if (thread.subjectKind === 'file' && thread.subjectId && thread.projectId) {
    return `#/p?team=${encodeURIComponent(thread.projectId)}&asset=${encodeURIComponent(thread.subjectId)}`;
  }
  if (thread.sessionId && (thread.subjectKind === 'session' || thread.anchor.kind === 'canvas' || thread.anchor.kind === 'object' || thread.anchor.kind === 'input')) {
    if (thread.projectId) return `#/team/${encodeURIComponent(thread.sessionId)}`;
  }
  const firstRef = thread.messages[0]?.workRefs?.[0];
  if (firstRef?.routeHash?.startsWith('#/')) return firstRef.routeHash;
  return null;
}

export function jumpToCommentThread(thread: CommentThread): void {
  for (const jumper of anchorJumpers) {
    try { if (jumper(thread)) return; } catch { /* continue */ }
  }
  const targetHash = threadRouteHash(thread);
  if (typeof window !== 'undefined') {
    if (targetHash && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('lolly:jump-anchor', { detail: thread }));
      }, 120);
      return;
    }
    window.dispatchEvent(new CustomEvent('lolly:jump-anchor', { detail: thread }));
  }
}

export function formatMediaTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatAnchorBadge(anchor: CommentAnchor): string {
  if (anchor.kind === 'general') {
    if (anchor.channel === 'dm') return 'Direct message';
    if (anchor.channel === 'folder') return 'Folder chat';
    if (anchor.channel === 'session') return 'Session chat';
    return 'General chat';
  }
  if (anchor.kind === 'object') {
    return `Object · ${anchor.objectId}`;
  }
  if (anchor.kind === 'input') {
    return `Input · ${anchor.label || anchor.field || anchor.inputId}`;
  }
  if (anchor.kind === 'file') {
    if (typeof anchor.timeSec === 'number') return `Video · ${formatMediaTimestamp(anchor.timeSec)}`;
    if (typeof anchor.page === 'number') return `PDF · p.${anchor.page}`;
    if (typeof anchor.w === 'number' && typeof anchor.h === 'number') return `Region · ${anchor.surface}`;
    return `File · ${anchor.surface}`;
  }
  if (anchor.kind === 'cell') {
    return `Cell · ${anchor.cellCoordinate}`;
  }
  return `Canvas · ${Math.round(anchor.x)}, ${Math.round(anchor.y)}`;
}

export function isGeneralOrDmThread(thread: CommentThread): boolean {
  return thread.anchor.kind === 'general' || thread.subjectKind === 'dm';
}

export function isDmThread(thread: CommentThread): boolean {
  return (thread.anchor.kind === 'general' && thread.anchor.channel === 'dm') || thread.subjectKind === 'dm';
}

export function isProjectGeneralThread(thread: CommentThread): boolean {
  return thread.anchor.kind === 'general' && thread.anchor.channel !== 'dm' && thread.subjectKind !== 'dm';
}

function threadTier(thread: CommentThread): number {
  if (isProjectGeneralThread(thread)) return 0;
  if (isDmThread(thread)) return 1;
  return 2;
}

export function threadInvolvesUser(thread: CommentThread, userId: string): boolean {
  if (!userId) return false;
  if (thread.authorId === userId) return true;
  if (thread.anchor.kind === 'general' && (thread.anchor.targetUserId === userId || thread.anchor.targetAgentId === userId)) return true;
  return thread.messages.some(msg =>
    msg.authorId === userId || (msg.mentions?.some(m => m.id === userId) ?? false),
  );
}

export function filterUnifiedThreads(
  threads: readonly CommentThread[],
  filter: UnifiedThreadFilter,
  currentUserId = '',
): CommentThread[] {
  const matched = threads.filter((thread) => {
    if (filter === 'general') return isGeneralOrDmThread(thread);
    if (filter === 'anchored') return !isGeneralOrDmThread(thread);
    if (filter === 'unresolved') return !isGeneralOrDmThread(thread) && !thread.resolvedAt;
    if (filter === 'involving') return threadInvolvesUser(thread, currentUserId);
    return true;
  });
  return [...matched].sort((a, b) => {
    const tierDiff = threadTier(a) - threadTier(b);
    if (tierDiff !== 0) return tierDiff;
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });
}

// ── Offline / Local Device Threads Fallback ──────────────────────────────────

export function isLocalOnlyThread(thread: CommentThread): boolean {
  return thread.id.startsWith('lthr_') || thread.sessionId === 'local';
}

const LOCAL_THREADS_KEY = 'local-social-threads-v1';
let memoryThreads: CommentThread[] = [];
let localLoaded = false;

async function readStoredLocalThreads(): Promise<CommentThread[]> {
  if (localLoaded) return memoryThreads;
  localLoaded = true;
  try {
    if (typeof indexedDB !== 'undefined') {
      const { openDB } = await import('../bridge/db.ts');
      const db = await openDB();
      const raw = await db.get('profile', LOCAL_THREADS_KEY);
      if (Array.isArray(raw)) {
        memoryThreads = raw as CommentThread[];
      }
    }
  } catch { /* fallback to in-memory store */ }
  return memoryThreads;
}

async function writeStoredLocalThreads(next: CommentThread[]): Promise<void> {
  memoryThreads = next;
  localLoaded = true;
  try {
    if (typeof indexedDB !== 'undefined') {
      const { openDB } = await import('../bridge/db.ts');
      const db = await openDB();
      await db.put('profile', next, LOCAL_THREADS_KEY);
    }
  } catch { /* in-memory copy stands */ }
}

function makeLocalId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export const localThreadsAdapter: WorkspaceThreadsAdapter = {
  async listThreads(scope) {
    const all = await readStoredLocalThreads();
    return all.filter((th) => {
      if (scope.projectId && th.projectId && th.projectId !== scope.projectId) return false;
      if (scope.sessionId && th.sessionId && th.sessionId !== scope.sessionId && !isGeneralOrDmThread(th)) return false;
      return true;
    });
  },
  async createThread(input) {
    const anchor = readCommentAnchor(input.anchor);
    if (!anchor) throw new Error('Invalid comment anchor');
    const body = input.body.trim().slice(0, COMMENT_BODY_LIMIT);
    if (!body) throw new Error('Comment body cannot be empty');
    const now = new Date().toISOString();
    const user = activeProvider?.currentUser() ?? { id: 'local-user', name: 'You' };
    const workRefs = readWorkItemRefs((input.workRefs ?? []).slice(0, COMMENT_WORK_REF_LIMIT));
    const msg: CommentMessage = {
      id: makeLocalId('msg'),
      authorId: user.id,
      authorName: user.name,
      authorKind: 'person',
      body,
      createdAt: now,
      ...(workRefs.length ? { workRefs } : {}),
    };
    const created: CommentThread = {
      id: makeLocalId('lthr'),
      sessionId: input.sessionId || 'local',
      anchor,
      authorId: user.id,
      authorName: user.name,
      revision: 1,
      createdAt: now,
      updatedAt: now,
      ...(input.subjectKind ? { subjectKind: input.subjectKind } : {}),
      ...(input.subjectId ? { subjectId: input.subjectId } : {}),
      ...(input.projectId !== undefined ? { projectId: input.projectId } : {}),
      messages: [msg],
    };
    const existing = await readStoredLocalThreads();
    await writeStoredLocalThreads([created, ...existing]);
    return created;
  },
  async replyThread(thread, input) {
    const body = input.body.trim().slice(0, COMMENT_BODY_LIMIT);
    if (!body) throw new Error('Reply body cannot be empty');
    const now = new Date().toISOString();
    const user = activeProvider?.currentUser() ?? { id: 'local-user', name: 'You' };
    const workRefs = readWorkItemRefs((input.workRefs ?? []).slice(0, COMMENT_WORK_REF_LIMIT));
    const msg: CommentMessage = {
      id: makeLocalId('msg'),
      authorId: user.id,
      authorName: user.name,
      authorKind: 'person',
      body,
      createdAt: now,
      ...(workRefs.length ? { workRefs } : {}),
    };
    const existing = await readStoredLocalThreads();
    let updated: CommentThread = {
      ...thread,
      revision: thread.revision + 1,
      updatedAt: now,
      messages: [...thread.messages, msg],
    };
    const next = existing.some(t => t.id === thread.id)
      ? existing.map((t) => {
          if (t.id !== thread.id) return t;
          updated = { ...t, revision: t.revision + 1, updatedAt: now, messages: [...t.messages, msg] };
          return updated;
        })
      : [updated, ...existing];
    await writeStoredLocalThreads(next);
    return updated;
  },
  async setResolved(thread, resolved) {
    const now = new Date().toISOString();
    const user = activeProvider?.currentUser() ?? { id: 'local-user', name: 'You' };
    const existing = await readStoredLocalThreads();
    let updated: CommentThread = {
      ...thread,
      revision: thread.revision + 1,
      updatedAt: now,
      ...(resolved ? { resolvedAt: now, resolvedBy: user.id } : {}),
    };
    if (!resolved) {
      const { resolvedAt: _ra, resolvedBy: _rb, ...clean } = updated;
      updated = clean;
    }
    const next = existing.map(t => (t.id === thread.id ? updated : t));
    await writeStoredLocalThreads(next);
    return updated;
  },
};

export function activeThreadsAdapter(): WorkspaceThreadsAdapter {
  return activeProvider?.threads ?? localThreadsAdapter;
}

/** TEST-ONLY: reset module state between test cases. */
export function _resetWorkspaceSocialForTests(): void {
  activeProvider = null;
  localFollowingPeerId = null;
  threadsOpener = null;
  pendingOpenOptions = undefined;
  socialListeners.clear();
  workContextReaders.clear();
  anchorJumpers.clear();
  memoryThreads = [];
  localLoaded = false;
}
