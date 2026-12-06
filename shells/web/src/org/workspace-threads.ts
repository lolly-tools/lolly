// SPDX-License-Identifier: MPL-2.0
/**
 * Lolly Work REST + real-time push adapter for unified workspace threads,
 * 1:1 teammate and agent DMs, anchored review pins, and project activity.
 */
import {
  COMMENT_BODY_LIMIT,
  COMMENT_MENTION_LIMIT,
  COMMENT_WORK_REF_LIMIT,
  commentId,
  readCommentThread,
  readWorkItemRef,
  readWorkItemRefs,
  type CommentThread,
} from '@lolly-tools/core/canvas-review-v1';
import { interactionKey } from '@lolly-tools/core/canvas-interaction-v1';
import { getInstanceBase, instanceFetch, instancePath } from '../lib/instance.ts';
import {
  isDmThread,
  localThreadsAdapter,
  type CreateUnifiedThreadInput,
  type MentionCandidate,
  type ReplyUnifiedThreadInput,
  type WorkspaceActivityItem,
  type WorkspacePeer,
  type WorkspaceThreadsAdapter,
} from '../lib/workspace-social.ts';

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function parseThreadsPayload(body: unknown): CommentThread[] {
  if (!isRecord(body)) return [];
  const rawList = Array.isArray(body.threads) ? body.threads : (Array.isArray(body.items) ? body.items : []);
  const out: CommentThread[] = [];
  for (const item of rawList) {
    const parsed = readCommentThread(item);
    if (parsed) out.push(parsed);
  }
  return out;
}

function parseSingleThread(body: unknown): CommentThread | null {
  if (!isRecord(body)) return null;
  return readCommentThread(body.thread ?? body);
}

function mergeThreadSets(groups: ReadonlyArray<readonly CommentThread[]>): CommentThread[] {
  const byId = new Map<string, CommentThread>();
  for (const group of groups) {
    for (const thread of group) {
      const existing = byId.get(thread.id);
      if (!existing || thread.revision >= existing.revision) {
        byId.set(thread.id, thread);
      }
    }
  }
  return [...byId.values()];
}

function cleanMentionIds(ids: readonly string[] | undefined): string[] | undefined {
  if (!ids?.length) return undefined;
  const valid = [...new Set(ids.filter(interactionKey))].slice(0, COMMENT_MENTION_LIMIT);
  return valid.length ? valid : undefined;
}

function shapeActivityItem(raw: unknown): WorkspaceActivityItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const summary = typeof raw.summary === 'string' && raw.summary.trim()
    ? raw.summary.trim().slice(0, 280)
    : (typeof raw.message === 'string' && raw.message.trim() ? raw.message.trim().slice(0, 280) : '');
  if (!summary) return null;
  const actorName = typeof raw.actorName === 'string' && raw.actorName.trim()
    ? raw.actorName.trim().slice(0, 120)
    : 'Member';
  const actorId = typeof raw.actorId === 'string' && raw.actorId ? raw.actorId : 'member';
  const createdAt = typeof raw.createdAt === 'string' && Number.isFinite(Date.parse(raw.createdAt))
    ? raw.createdAt
    : new Date().toISOString();
  const workRef = readWorkItemRef(raw.workRef);
  return {
    id: raw.id,
    kind: typeof raw.kind === 'string' ? raw.kind : 'event',
    actorId,
    actorName,
    ...(raw.actorKind === 'agent' || raw.actorKind === 'person' ? { actorKind: raw.actorKind } : {}),
    summary,
    createdAt,
    ...(typeof raw.routeHash === 'string' && raw.routeHash.startsWith('#/') ? { routeHash: raw.routeHash } : {}),
    ...(workRef ? { workRef } : {}),
  };
}

function isLocalOnlyThread(thread: CommentThread): boolean {
  return thread.id.startsWith('lthr_') || thread.sessionId === 'local';
}

function threadWriteTarget(thread: CommentThread): { path: string; bodyPrefix: Record<string, unknown> } {
  if (isDmThread(thread)) {
    return { path: '/api/v1/me/threads', bodyPrefix: { threadId: thread.id } };
  }
  if (thread.projectId && (!thread.sessionId || (thread.anchor.kind !== 'canvas' && thread.anchor.kind !== 'object'))) {
    return {
      path: `/api/v1/projects/${encodeURIComponent(thread.projectId)}/threads/${encodeURIComponent(thread.id)}`,
      bodyPrefix: {},
    };
  }
  if (thread.sessionId && thread.sessionId !== 'local') {
    return {
      path: `/api/v1/sessions/${encodeURIComponent(thread.sessionId)}/comments/${encodeURIComponent(thread.id)}`,
      bodyPrefix: {},
    };
  }
  return { path: '/api/v1/me/threads', bodyPrefix: { threadId: thread.id } };
}

function createRoutePath(input: CreateUnifiedThreadInput): string | null {
  if ((input.anchor.kind === 'general' && input.anchor.channel === 'dm') || input.subjectKind === 'dm') {
    return '/api/v1/me/threads';
  }
  if (input.projectId && (!input.sessionId || (input.anchor.kind !== 'canvas' && input.anchor.kind !== 'object'))) {
    return `/api/v1/projects/${encodeURIComponent(input.projectId)}/threads`;
  }
  if (input.sessionId && input.sessionId !== 'local') {
    return `/api/v1/sessions/${encodeURIComponent(input.sessionId)}/comments`;
  }
  return null;
}

export function createOrgThreadsAdapter(opts: {
  principal: () => string | undefined;
  getPeers: () => readonly WorkspacePeer[];
}): WorkspaceThreadsAdapter {
  const base = getInstanceBase();
  const isValid = (): boolean => Boolean(opts.principal()) && getInstanceBase() === base;
  const knownThreads = new Map<string, CommentThread>();
  const rememberThread = (thread: CommentThread): CommentThread => {
    if (!isLocalOnlyThread(thread)) knownThreads.set(thread.id, thread);
    return thread;
  };

  async function safeJsonGet(path: string): Promise<unknown> {
    if (!isValid()) return null;
    try {
      const res = await instanceFetch(instancePath(path), { credentials: 'include' });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async function postJson(path: string, payload: Record<string, unknown>): Promise<{ status: number; body: unknown }> {
    if (!isValid()) return { status: 403, body: null };
    try {
      const res = await instanceFetch(instancePath(path), {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      return { status: res.status, body };
    } catch {
      return { status: 0, body: null };
    }
  }

  return {
    async listThreads(scope) {
      const requests: Array<Promise<readonly CommentThread[]>> = [
        safeJsonGet('/api/v1/me/threads').then(parseThreadsPayload),
        localThreadsAdapter.listThreads(scope),
      ];
      if (scope.projectId) {
        requests.push(safeJsonGet(`/api/v1/projects/${encodeURIComponent(scope.projectId)}/threads`).then(parseThreadsPayload));
      }
      if (scope.sessionId && scope.sessionId !== 'local') {
        requests.push(safeJsonGet(`/api/v1/sessions/${encodeURIComponent(scope.sessionId)}/comments`).then(parseThreadsPayload));
      }
      const results = await Promise.all(requests);
      const merged = mergeThreadSets(results);
      for (const th of merged) rememberThread(th);
      return merged;
    },

    async createThread(input: CreateUnifiedThreadInput) {
      const path = createRoutePath(input);
      if (!path) return localThreadsAdapter.createThread(input);
      const id = crypto.randomUUID();
      const messageId = crypto.randomUUID();
      const mentions = cleanMentionIds(input.mentions);
      const workRefs = readWorkItemRefs((input.workRefs ?? []).slice(0, COMMENT_WORK_REF_LIMIT));
      const { status, body } = await postJson(path, {
        id,
        messageId,
        anchor: input.anchor,
        body: input.body.trim().slice(0, COMMENT_BODY_LIMIT),
        ...(mentions ? { mentions } : {}),
        ...(workRefs.length ? { workRefs } : {}),
        ...(input.subjectKind ? { subjectKind: input.subjectKind } : {}),
        ...(input.subjectId ? { subjectId: input.subjectId } : {}),
        ...(input.projectId !== undefined ? { projectId: input.projectId } : {}),
      });
      if (status === 404 || status === 0) {
        return localThreadsAdapter.createThread(input);
      }
      const saved = parseSingleThread(body);
      if (!saved) throw new Error('Could not save thread. Try again.');
      return rememberThread(saved);
    },

    async replyThread(thread: CommentThread, input: ReplyUnifiedThreadInput) {
      if (isLocalOnlyThread(thread)) {
        return localThreadsAdapter.replyThread(thread, input);
      }
      const mentions = cleanMentionIds(input.mentions);
      const workRefs = readWorkItemRefs((input.workRefs ?? []).slice(0, COMMENT_WORK_REF_LIMIT));
      const target = threadWriteTarget(thread);
      const { status, body } = await postJson(target.path, {
        ...target.bodyPrefix,
        revision: thread.revision,
        action: 'reply',
        messageId: crypto.randomUUID(),
        body: input.body.trim().slice(0, COMMENT_BODY_LIMIT),
        ...(mentions ? { mentions } : {}),
        ...(workRefs.length ? { workRefs } : {}),
      });
      if (status === 404 || status === 0) {
        return localThreadsAdapter.replyThread(thread, input);
      }
      const saved = parseSingleThread(body);
      if (!saved) throw new Error('Could not send reply. Refresh and try again.');
      return rememberThread(saved);
    },

    async setResolved(thread: CommentThread, resolved: boolean) {
      if (isLocalOnlyThread(thread) || isDmThread(thread)) {
        return localThreadsAdapter.setResolved(thread, resolved);
      }
      const target = threadWriteTarget(thread);
      const { status, body } = await postJson(target.path, {
        ...target.bodyPrefix,
        revision: thread.revision,
        action: resolved ? 'resolve' : 'reopen',
      });
      if (status === 404 || status === 0) {
        return localThreadsAdapter.setResolved(thread, resolved);
      }
      const saved = parseSingleThread(body);
      if (!saved) throw new Error('Could not update thread status.');
      return rememberThread(saved);
    },

    async deleteMessage(thread: CommentThread, messageId: string) {
      const target = threadWriteTarget(thread);
      const { body } = await postJson(target.path, {
        ...target.bodyPrefix,
        revision: thread.revision,
        action: 'delete',
        messageId,
      });
      const saved = parseSingleThread(body);
      if (!saved) throw new Error('Could not delete message.');
      return rememberThread(saved);
    },

    async markRead(threadIds: readonly string[]) {
      const clean = [...new Set(threadIds.filter(id => commentId(id) && !id.startsWith('lthr_')))];
      if (!clean.length) return;
      const byProject = new Map<string, string[]>();
      const bySession = new Map<string, string[]>();
      const personalIds: string[] = [];
      for (const id of clean) {
        const known = knownThreads.get(id);
        if (known && isLocalOnlyThread(known)) continue;
        if (known?.projectId && !isDmThread(known)) {
          const list = byProject.get(known.projectId) ?? [];
          list.push(id);
          byProject.set(known.projectId, list);
        } else if (known?.sessionId && known.sessionId !== 'local' && !isDmThread(known)) {
          const list = bySession.get(known.sessionId) ?? [];
          list.push(id);
          bySession.set(known.sessionId, list);
        } else {
          personalIds.push(id);
        }
      }
      const writes: Array<Promise<unknown>> = [];
      for (const [projectId, ids] of byProject) {
        writes.push(postJson(`/api/v1/projects/${encodeURIComponent(projectId)}/thread-reads`, { threadIds: ids }));
      }
      for (const [sessionId, ids] of bySession) {
        writes.push(postJson(`/api/v1/sessions/${encodeURIComponent(sessionId)}/comments/reads`, { threadIds: ids }));
      }
      if (personalIds.length) {
        writes.push(postJson('/api/v1/me/thread-reads', { threadIds: personalIds }));
      }
      await Promise.all(writes);
    },

    async suggestMentions(query: string, projectId?: string | null): Promise<readonly MentionCandidate[]> {
      const q = query.trim().toLowerCase();
      const map = new Map<string, MentionCandidate>();
      for (const peer of opts.getPeers()) {
        if (!q || peer.name.toLowerCase().includes(q)) {
          map.set(peer.userId, { id: peer.userId, name: peer.name, kind: peer.kind });
        }
      }
      const meAgents = await safeJsonGet('/api/v1/me/agents');
      if (isRecord(meAgents) && Array.isArray(meAgents.agents)) {
        for (const ag of meAgents.agents) {
          if (isRecord(ag) && typeof ag.id === 'string' && typeof ag.label === 'string' && !ag.revokedAt) {
            if (!q || ag.label.toLowerCase().includes(q)) {
              map.set(ag.id, { id: ag.id, name: ag.label, kind: 'agent' });
            }
          }
        }
      }
      if (projectId) {
        const projPeople = await safeJsonGet(`/api/v1/projects/${encodeURIComponent(projectId)}/members`);
        if (isRecord(projPeople) && Array.isArray(projPeople.members)) {
          for (const m of projPeople.members) {
            if (isRecord(m) && typeof m.userId === 'string' && typeof m.name === 'string') {
              if (!q || m.name.toLowerCase().includes(q)) {
                map.set(m.userId, { id: m.userId, name: m.name, kind: 'person' });
              }
            }
          }
        }
      }
      return [...map.values()].slice(0, 12);
    },

    async listActivity(projectId: string): Promise<readonly WorkspaceActivityItem[]> {
      const body = await safeJsonGet(`/api/v1/projects/${encodeURIComponent(projectId)}/activity`);
      if (!isRecord(body)) return [];
      const raw = Array.isArray(body.activity) ? body.activity : (Array.isArray(body.items) ? body.items : []);
      return raw.map(shapeActivityItem).filter((item): item is WorkspaceActivityItem => item !== null);
    },
  };
}
