// SPDX-License-Identifier: MPL-2.0
/**
 * Offline state storage, tool-session extraction, and Plan 431 lineage adapter
 * for linked medium-specific outputs (Plan 428).
 *
 * Persists stories through host.state only (never localStorage) so linked
 * stories and independent copies reopen identically offline.
 */

import type { HostV1 } from '@lolly-tools/core/host-v1';
import {
  buildCreativeHistoryEdges,
  compareSemanticOutputs,
  createLinkedStory,
  detectTextDirection,
  parseLinkedStory,
  protectedFieldsFromBoxes,
  serializeLinkedStory,
  type DestinationPresetInput,
  type EventPhotoRefV1,
  type EventStorySourceV1,
  type EventZonedDatesV1,
  type LinkedStoryV1,
  type ProtectedFieldPolicyV1,
  type SemanticComparisonResult,
} from '../../../../engine/src/medium-adaptation.ts';
import type { ConstrainedObject } from '../../../../engine/src/what-stays.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { HistoryEdge } from './creative-history.ts';

const STORY_KEY_PREFIX = 'medium-adaptation:v1:story:';
const STORY_INDEX_KEY = 'medium-adaptation:v1:index';
const MAX_STORED_STORIES = 32;

export interface StoredStorySummary {
  eventId: string;
  title: string;
  revision: number;
  updatedAt: number;
  destinationCount: number;
}

interface StoredStoryIndex {
  version: 1;
  items: StoredStorySummary[];
}

export interface OfflineReopenResult {
  story: LinkedStoryV1 | null;
  comparison?: SemanticComparisonResult;
}

export interface ToolModelEntryLike {
  id: string;
  type?: string;
  label?: string;
  value: unknown;
}

function storyKey(eventId: string): string {
  return `${STORY_KEY_PREFIX}${encodeURIComponent(eventId.trim() || 'event-1')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function readStringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readPhotoFromValue(value: unknown): EventPhotoRefV1 | undefined {
  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (/^(?:https?:|data:|blob:|\/)/i.test(trimmed)) return { src: trimmed };
    return { assetId: trimmed };
  }
  if (!isRecord(value)) return undefined;
  const assetId = readStringValue(value.id ?? value.assetId);
  const src = readStringValue(value.src ?? value.url);
  const alt = readStringValue(value.alt);
  if (!assetId && !src) return undefined;
  return {
    ...(assetId ? { assetId } : {}),
    ...(src ? { src } : {}),
    ...(alt ? { alt } : {}),
  };
}

function slugId(raw: string, fallback: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return cleaned || fallback;
}

function readDesignBoxes(value: unknown): ConstrainedObject[] {
  if (!Array.isArray(value)) return [];
  const out: ConstrainedObject[] = [];
  for (let i = 0; i < value.length; i++) {
    const row = value[i];
    if (!isRecord(row)) continue;
    const id = readStringValue(row.id) || `box-${i + 1}`;
    out.push({ ...row, id });
  }
  return out;
}

function inferFieldForBox(box: ConstrainedObject, index: number): keyof EventStorySourceV1 | null {
  const hint = `${String(box.name ?? '')} ${String(box.role ?? '')} ${box.id}`.toLowerCase();
  if (/(headline|title|heading)/.test(hint)) return 'title';
  if (/(subtitle|subhead|kicker)/.test(hint)) return 'subtitle';
  if (/(venue|location|place|hall|room|address)/.test(hint)) return 'venue';
  if (/(credit|photo\s*credit|attribution|byline)/.test(hint)) return 'credit';
  if (/(caption|body|copy|description|summary)/.test(hint)) return 'caption';
  if (index === 0 && box.kind === 'text') return 'title';
  return null;
}

/**
 * Extract a LinkedStoryV1 from a mounted tool's manifest and input model,
 * carrying any Plan 426 protection constraints found on Design boxes.
 */
export function extractStoryFromToolSession(
  manifest: Pick<ToolManifest, 'id' | 'name' | 'version'>,
  model: readonly ToolModelEntryLike[],
  opts: {
    eventId?: string;
    language?: string;
    destinations?: readonly DestinationPresetInput[];
  } = {},
): LinkedStoryV1 {
  const byId = new Map<string, unknown>();
  for (const item of model) {
    byId.set(item.id, item.value);
  }

  const pickText = (keys: readonly string[]): string => {
    for (const k of keys) {
      const direct = readStringValue(byId.get(k));
      if (direct) return direct;
    }
    for (const item of model) {
      const lower = `${item.id} ${item.label ?? ''}`.toLowerCase();
      if (keys.some((k) => lower.includes(k))) {
        const val = readStringValue(item.value);
        if (val) return val;
      }
    }
    return '';
  };

  let title = pickText(['title', 'headline', 'eventtitle', 'heading', 'name']);
  let subtitle = pickText(['subtitle', 'subhead', 'kicker']);
  let caption = pickText(['caption', 'body', 'description', 'copy', 'summary', 'quote', 'text']);
  let venue = pickText(['venue', 'location', 'place', 'address']);
  const url = pickText(['url', 'ctaurl', 'link', 'registrationurl', 'website']);
  let credit = pickText(['credit', 'photocredit', 'attribution', 'photographer']);
  const language = readStringValue(opts.language ?? byId.get('language') ?? byId.get('locale') ?? byId.get('lang')) || 'en';

  const start = pickText(['start', 'startdate', 'eventstart', 'datetime', 'date']);
  const end = pickText(['end', 'enddate', 'eventend']);
  const timeZone = pickText(['timezone', 'tz', 'iana']);

  let photo: EventPhotoRefV1 | undefined;
  for (const key of ['photo', 'image', 'hero', 'background', 'picture', 'media']) {
    const candidate = readPhotoFromValue(byId.get(key));
    if (candidate) {
      photo = candidate;
      break;
    }
  }
  if (!photo) {
    for (const item of model) {
      if (item.type === 'asset' || item.type === 'file') {
        const candidate = readPhotoFromValue(item.value);
        if (candidate) {
          photo = candidate;
          break;
        }
      }
    }
  }

  // Extract Design boxes text and Plan 426 protection constraints when adapting a Design document.
  const boxes = readDesignBoxes(byId.get('boxes'));
  let protections: ProtectedFieldPolicyV1[] = [];
  if (boxes.length > 0) {
    const objectFieldMap: Record<string, string> = {};
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i]!;
      const inferred = inferFieldForBox(box, i);
      if (inferred) objectFieldMap[box.id] = inferred;
      const boxText = readStringValue(box.text);
      if (inferred === 'title' && !title && boxText) title = boxText;
      if (inferred === 'subtitle' && !subtitle && boxText) subtitle = boxText;
      if (inferred === 'caption' && !caption && boxText) caption = boxText;
      if (inferred === 'venue' && !venue && boxText) venue = boxText;
      if (inferred === 'credit' && !credit && boxText) credit = boxText;
      if (!photo && box.kind === 'image') {
        photo = readPhotoFromValue(box.image ?? box.imageSrc);
      }
    }
    protections = protectedFieldsFromBoxes(boxes, objectFieldMap, [], byId.get('textDocument'));
  }

  if (!title) {
    title = manifest.name || 'Untitled event';
  }

  const zonedDates: EventZonedDatesV1 | undefined = start || end || timeZone
    ? {
        start,
        ...(end ? { end } : {}),
        ...(timeZone ? { timeZone } : {}),
      }
    : undefined;

  const eventId = opts.eventId?.trim() || `${slugId(manifest.id, 'piece')}-${slugId(title, 'event')}`;

  return createLinkedStory(
    {
      eventId,
      sourceToolId: manifest.id,
      sourceTemplateVersion: manifest.version || '1.0.0',
      title,
      ...(subtitle ? { subtitle } : {}),
      ...(caption ? { caption } : {}),
      ...(venue ? { venue } : {}),
      ...(zonedDates ? { zonedDates } : {}),
      ...(url ? { url } : {}),
      ...(photo ? { photo } : {}),
      ...(credit ? { credit } : {}),
      language,
      direction: detectTextDirection(language, `${title} ${caption}`),
      ...(protections.length > 0 ? { protections } : {}),
    },
    opts.destinations,
  );
}

/** Save a LinkedStoryV1 offline via host.state and update the bounded story index. */
export async function saveLinkedStory(
  state: HostV1['state'],
  story: LinkedStoryV1,
): Promise<void> {
  const payload = serializeLinkedStory(story);
  await state.save(storyKey(story.source.eventId), payload);

  const existing = await listLinkedStories(state);
  const summary: StoredStorySummary = {
    eventId: story.source.eventId,
    title: story.source.title || story.source.eventId,
    revision: story.source.revision,
    updatedAt: Date.now(),
    destinationCount: story.destinations.length,
  };
  const nextItems = [
    summary,
    ...existing.filter((item) => item.eventId !== story.source.eventId),
  ].slice(0, MAX_STORED_STORIES);

  const indexRecord: StoredStoryIndex = { version: 1, items: nextItems };
  await state.save(STORY_INDEX_KEY, indexRecord);
}

/** Load a LinkedStoryV1 offline from host.state, tolerating older clients and unknown mediums. */
export async function loadLinkedStory(
  state: HostV1['state'],
  eventId: string,
): Promise<LinkedStoryV1 | null> {
  const raw = await state.load(storyKey(eventId));
  if (!raw) return null;
  return parseLinkedStory(raw);
}

/** List stored linked stories from host.state. */
export async function listLinkedStories(
  state: HostV1['state'],
): Promise<StoredStorySummary[]> {
  const raw = await state.load(STORY_INDEX_KEY);
  if (!isRecord(raw) || !Array.isArray(raw.items)) return [];
  const items: StoredStorySummary[] = [];
  for (const entry of raw.items) {
    if (!isRecord(entry) || typeof entry.eventId !== 'string') continue;
    items.push({
      eventId: entry.eventId,
      title: typeof entry.title === 'string' ? entry.title : entry.eventId,
      revision: typeof entry.revision === 'number' ? entry.revision : 1,
      updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : 0,
      destinationCount: typeof entry.destinationCount === 'number' ? entry.destinationCount : 0,
    });
  }
  return items;
}

/** Delete a stored linked story from host.state. */
export async function deleteLinkedStory(
  state: HostV1['state'],
  eventId: string,
): Promise<void> {
  await state.delete(storyKey(eventId));
  const existing = await listLinkedStories(state);
  const nextItems = existing.filter((item) => item.eventId !== eventId);
  await state.save(STORY_INDEX_KEY, { version: 1, items: nextItems });
}

/**
 * Reopen a linked story offline from host.state and optionally compare its
 * restored outputs semantically against a prior in-memory snapshot.
 */
export async function reopenLinkedStoryOffline(
  state: HostV1['state'],
  eventId: string,
  priorSnapshot?: LinkedStoryV1,
): Promise<OfflineReopenResult> {
  const story = await loadLinkedStory(state, eventId);
  if (!story) return { story: null };
  if (!priorSnapshot) return { story };
  return {
    story,
    comparison: compareSemanticOutputs(priorSnapshot, story),
  };
}

/** Map a LinkedStoryV1 into Plan 431 creativeHistory HistoryEdge records. */
export function linkedStoryHistoryEdges(
  story: LinkedStoryV1,
  opts: { at?: number; actorName?: string } = {},
): HistoryEdge[] {
  return buildCreativeHistoryEdges(story, opts);
}
