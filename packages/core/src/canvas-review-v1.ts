// SPDX-License-Identifier: MPL-2.0
import { interactionKey } from './canvas-interaction-v1.ts';

export const COMMENT_THREAD_LIMIT = 100;
export const COMMENT_MESSAGE_LIMIT = 50;
export const COMMENT_BODY_LIMIT = 4_000;
export const COMMENT_THREAD_BYTES = 64_000;
export const COMMENT_MENTION_LIMIT = 10;
export const COMMENT_WORK_REF_LIMIT = 8;
export const COMMENT_LABEL_LIMIT = 200;
export const COMMENT_ROUTE_HASH_LIMIT = 512;

export const COMMENT_CHANNELS = ['project', 'folder', 'session', 'dm'] as const;
export type CommentChannel = (typeof COMMENT_CHANNELS)[number];

export const WORK_ITEM_REF_KINDS = ['session', 'file', 'folder', 'asset', 'tool', 'cell'] as const;
export type WorkItemRefKindV1 = (typeof WORK_ITEM_REF_KINDS)[number];

export const COMMENT_SUBJECT_KINDS = ['session', 'file', 'folder', 'project', 'campaign-cell', 'dm'] as const;
export type CommentSubjectKind = (typeof COMMENT_SUBJECT_KINDS)[number];

export type CommentAuthorKind = 'person' | 'agent';

export interface CommentMention { id: string; name: string }

export interface WorkItemRefV1 {
  kind: WorkItemRefKindV1;
  id: string;
  projectId?: string;
  label: string;
  routeHash?: string;
}

export type CommentAnchor =
  | { kind: 'canvas'; surface: string; x: number; y: number }
  // `at`: the document-space point where the pin was placed (±1e6), kept so a
  // thread whose object was deleted can still be shown where it was.
  | { kind: 'object'; surface: string; collection: string; objectId: string; x: number; y: number; at?: { x: number; y: number } }
  | { kind: 'general'; channel?: CommentChannel; targetAgentId?: string; targetUserId?: string }
  | { kind: 'input'; surface: string; inputId: string; blockId?: string; field?: string; label?: string }
  | { kind: 'file'; surface: string; page?: number; x?: number; y?: number; w?: number; h?: number; timeSec?: number }
  | { kind: 'cell'; surface: string; cellCoordinate: string; stepId?: string };

export interface CommentMessage {
  id: string; authorId: string; authorName: string; body: string; createdAt: string;
  editedAt?: string; deletedAt?: string;
  /** People mentioned in this message. Names are set by the server from its own records. */
  mentions?: CommentMention[];
  workRefs?: WorkItemRefV1[];
  authorKind?: CommentAuthorKind;
}

export interface CommentThread {
  id: string; sessionId: string; anchor: CommentAnchor; authorId: string; authorName: string;
  revision: number; createdAt: string; updatedAt: string; resolvedAt?: string; resolvedBy?: string;
  subjectKind?: CommentSubjectKind;
  subjectId?: string;
  projectId?: string | null;
  messages: CommentMessage[];
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const date = (value: unknown): value is string => typeof value === 'string' && value.length <= 32 && Number.isFinite(Date.parse(value));
export const commentId = (value: unknown): value is string => interactionKey(value) && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
const documentCoordinate = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e6;
const unitCoordinate = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

function hasControlChar(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0)!;
    if (code < 32 || (code >= 127 && code <= 159)) return true;
  }
  return false;
}

function cleanText(value: unknown, limit: number): string | null {
  if (typeof value !== 'string' || hasControlChar(value)) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= limit ? trimmed : null;
}

function cleanRouteHash(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > COMMENT_ROUTE_HASH_LIMIT || hasControlChar(value)) return null;
  const trimmed = value.trim();
  return trimmed.startsWith('#/') ? trimmed : null;
}

/** Rebuild mentions as `{ id, name }`, dropping invalid or repeated people; never a reason to reject a message. */
function readCommentMentions(value: unknown): CommentMention[] {
  const mentions: CommentMention[] = [];
  if (!Array.isArray(value)) return mentions;
  for (const entry of value) {
    if (mentions.length >= COMMENT_MENTION_LIMIT) break;
    if (!record(entry) || !interactionKey(entry.id) || typeof entry.name !== 'string' || !entry.name.length || entry.name.length > 256
      || mentions.some(mention => mention.id === entry.id)) continue;
    mentions.push({ id: entry.id, name: entry.name });
  }
  return mentions;
}

/** Validate one attached work reference chip. */
export function readWorkItemRef(value: unknown): WorkItemRefV1 | null {
  if (!record(value) || typeof value.kind !== 'string' || !WORK_ITEM_REF_KINDS.includes(value.kind as WorkItemRefKindV1)) return null;
  if (!interactionKey(value.id)) return null;
  const label = cleanText(value.label, 256);
  if (!label) return null;
  if (value.projectId !== undefined && !interactionKey(value.projectId)) return null;
  let routeHash: string | undefined;
  if (value.routeHash !== undefined) {
    const cleaned = cleanRouteHash(value.routeHash);
    if (!cleaned) return null;
    routeHash = cleaned;
  }
  return {
    kind: value.kind as WorkItemRefKindV1,
    id: value.id,
    ...(interactionKey(value.projectId) ? { projectId: value.projectId } : {}),
    label,
    ...(routeHash ? { routeHash } : {}),
  };
}

/** Rebuild `workRefs` up to `COMMENT_WORK_REF_LIMIT`, dropping invalid or duplicate entries. */
export function readWorkItemRefs(value: unknown): WorkItemRefV1[] {
  const refs: WorkItemRefV1[] = [];
  if (!Array.isArray(value)) return refs;
  for (const entry of value) {
    if (refs.length >= COMMENT_WORK_REF_LIMIT) break;
    const parsed = readWorkItemRef(entry);
    if (!parsed || refs.some(existing => existing.kind === parsed.kind && existing.id === parsed.id)) continue;
    refs.push(parsed);
  }
  return refs;
}

function readGeneralAnchor(value: Record<string, unknown>): CommentAnchor | null {
  let channel: CommentChannel | undefined;
  if (value.channel !== undefined) {
    if (typeof value.channel !== 'string' || !COMMENT_CHANNELS.includes(value.channel as CommentChannel)) return null;
    channel = value.channel as CommentChannel;
  }
  if (value.targetAgentId !== undefined && !interactionKey(value.targetAgentId)) return null;
  if (value.targetUserId !== undefined && !interactionKey(value.targetUserId)) return null;
  return {
    kind: 'general',
    ...(channel ? { channel } : {}),
    ...(interactionKey(value.targetAgentId) ? { targetAgentId: value.targetAgentId } : {}),
    ...(interactionKey(value.targetUserId) ? { targetUserId: value.targetUserId } : {}),
  };
}

function readInputAnchor(value: Record<string, unknown>): CommentAnchor | null {
  if (!interactionKey(value.surface) || !interactionKey(value.inputId)) return null;
  if (value.blockId !== undefined && !interactionKey(value.blockId)) return null;
  if (value.field !== undefined && !interactionKey(value.field)) return null;
  let label: string | undefined;
  if (value.label !== undefined && value.label !== '') {
    const cleaned = cleanText(value.label, COMMENT_LABEL_LIMIT);
    if (!cleaned) return null;
    label = cleaned;
  }
  return {
    kind: 'input',
    surface: value.surface,
    inputId: value.inputId,
    ...(interactionKey(value.blockId) ? { blockId: value.blockId } : {}),
    ...(interactionKey(value.field) ? { field: value.field } : {}),
    ...(label ? { label } : {}),
  };
}

function readFileAnchor(value: Record<string, unknown>): CommentAnchor | null {
  if (!interactionKey(value.surface)) return null;
  if (value.page !== undefined && (!Number.isSafeInteger(value.page) || (value.page as number) < 1 || (value.page as number) > 100_000)) return null;
  const hasX = value.x !== undefined, hasY = value.y !== undefined;
  if (hasX !== hasY || (hasX && (!unitCoordinate(value.x) || !unitCoordinate(value.y)))) return null;
  const hasW = value.w !== undefined, hasH = value.h !== undefined;
  if (hasW !== hasH || (hasW && (!hasX || !unitCoordinate(value.w) || !unitCoordinate(value.h)))) return null;
  if (value.timeSec !== undefined && (typeof value.timeSec !== 'number' || !Number.isFinite(value.timeSec) || value.timeSec < 0 || value.timeSec > 864_000)) return null;
  return {
    kind: 'file',
    surface: value.surface,
    ...(typeof value.page === 'number' ? { page: value.page } : {}),
    ...(unitCoordinate(value.x) && unitCoordinate(value.y) ? { x: value.x, y: value.y } : {}),
    ...(unitCoordinate(value.w) && unitCoordinate(value.h) ? { w: value.w, h: value.h } : {}),
    ...(typeof value.timeSec === 'number' ? { timeSec: value.timeSec } : {}),
  };
}

function readCellAnchor(value: Record<string, unknown>): CommentAnchor | null {
  if (!interactionKey(value.surface) || !interactionKey(value.cellCoordinate)) return null;
  if (value.stepId !== undefined && !interactionKey(value.stepId)) return null;
  return {
    kind: 'cell',
    surface: value.surface,
    cellCoordinate: value.cellCoordinate,
    ...(interactionKey(value.stepId) ? { stepId: value.stepId } : {}),
  };
}

export function readCommentAnchor(value: unknown): CommentAnchor | null {
  if (!record(value) || typeof value.kind !== 'string') return null;
  if (value.kind === 'general') return readGeneralAnchor(value);
  if (value.kind === 'input') return readInputAnchor(value);
  if (value.kind === 'file') return readFileAnchor(value);
  if (value.kind === 'cell') return readCellAnchor(value);
  if (!interactionKey(value.surface) || !['canvas', 'object'].includes(value.kind)
    || typeof value.x !== 'number' || typeof value.y !== 'number' || !Number.isFinite(value.x) || !Number.isFinite(value.y)) return null;
  if (value.kind === 'object') {
    if (!interactionKey(value.collection) || !interactionKey(value.objectId) || value.x < 0 || value.x > 1 || value.y < 0 || value.y > 1) return null;
    const at = record(value.at) && documentCoordinate(value.at.x) && documentCoordinate(value.at.y) ? { x: value.at.x, y: value.at.y } : undefined;
    return { kind: 'object', collection: value.collection, objectId: value.objectId, surface: value.surface, x: value.x, y: value.y, ...(at ? { at } : {}) };
  }
  if (Math.abs(value.x) > 1e6 || Math.abs(value.y) > 1e6) return null;
  return { kind: 'canvas', surface: value.surface, x: value.x, y: value.y };
}

export const sanitizeCommentAnchor = readCommentAnchor;

export function readCommentThread(value: unknown): CommentThread | null {
  if (!record(value)) return null;
  const anchor = readCommentAnchor(value.anchor);
  if (!anchor || !commentId(value.id) || !interactionKey(value.authorId)
    || typeof value.authorName !== 'string' || value.authorName.length > 256 || !date(value.createdAt) || !date(value.updatedAt)
    || typeof value.revision !== 'number' || !Number.isSafeInteger(value.revision) || value.revision < 1
    || !Array.isArray(value.messages) || !value.messages.length || value.messages.length > COMMENT_MESSAGE_LIMIT
    || JSON.stringify(value).length > COMMENT_THREAD_BYTES) return null;
  const sessionId = interactionKey(value.sessionId)
    ? value.sessionId
    : (anchor.kind !== 'canvas' && anchor.kind !== 'object' && (value.sessionId === '' || value.sessionId === undefined)
      ? (typeof value.sessionId === 'string' ? '' : (interactionKey(value.subjectId) ? value.subjectId : ''))
      : null);
  if (sessionId === null) return null;
  if (value.subjectKind !== undefined && (typeof value.subjectKind !== 'string' || !COMMENT_SUBJECT_KINDS.includes(value.subjectKind as CommentSubjectKind))) return null;
  if (value.subjectId !== undefined && !interactionKey(value.subjectId)) return null;
  if (value.projectId !== undefined && value.projectId !== null && !interactionKey(value.projectId)) return null;
  const messages: CommentMessage[] = [];
  for (const message of value.messages) {
    if (!record(message) || !commentId(message.id) || !interactionKey(message.authorId) || typeof message.authorName !== 'string'
      || message.authorName.length > 256 || typeof message.body !== 'string' || message.body.length > COMMENT_BODY_LIMIT
      || (!message.deletedAt && !message.body.trim()) || !date(message.createdAt)
      || (message.editedAt !== undefined && !date(message.editedAt)) || (message.deletedAt !== undefined && !date(message.deletedAt))) return null;
    const mentions = readCommentMentions(message.mentions);
    const workRefs = readWorkItemRefs(message.workRefs);
    const authorKind = message.authorKind === 'person' || message.authorKind === 'agent' ? message.authorKind : undefined;
    messages.push({
      id: message.id, authorId: message.authorId, authorName: message.authorName, body: message.body, createdAt: message.createdAt,
      ...(date(message.editedAt) ? { editedAt: message.editedAt } : {}),
      ...(date(message.deletedAt) ? { deletedAt: message.deletedAt } : {}),
      ...(mentions.length ? { mentions } : {}),
      ...(workRefs.length ? { workRefs } : {}),
      ...(authorKind ? { authorKind } : {}),
    });
  }
  if (new Set(messages.map(message => message.id)).size !== messages.length
    || (value.resolvedAt !== undefined && !date(value.resolvedAt)) || (value.resolvedBy !== undefined && !interactionKey(value.resolvedBy))) return null;
  return {
    id: value.id, sessionId, anchor, authorId: value.authorId, authorName: value.authorName,
    revision: value.revision, createdAt: value.createdAt, updatedAt: value.updatedAt, messages,
    ...(typeof value.subjectKind === 'string' ? { subjectKind: value.subjectKind as CommentSubjectKind } : {}),
    ...(interactionKey(value.subjectId) ? { subjectId: value.subjectId } : {}),
    ...(value.projectId === null || interactionKey(value.projectId) ? { projectId: value.projectId } : {}),
    ...(date(value.resolvedAt) ? { resolvedAt: value.resolvedAt } : {}),
    ...(interactionKey(value.resolvedBy) ? { resolvedBy: value.resolvedBy } : {}),
  };
}
