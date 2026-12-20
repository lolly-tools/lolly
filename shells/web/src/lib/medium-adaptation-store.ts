// SPDX-License-Identifier: MPL-2.0
/**
 * Offline state storage, durable session-to-event identity, tool-session
 * extraction, Batch seed handoff, and Plan 431 lineage adapter for linked
 * medium-specific outputs (Plan 428).
 *
 * Persists stories through host.state only (never localStorage), serializes
 * concurrent writes per state instance, evicts dropped story records cleanly,
 * and loads existing stories before creating or saving so reopening never
 * overwrites prior overrides, detached copies, or delivery records.
 */

import type { HostV1 } from '@lolly-tools/core/host-v1';
import {
  DEFAULT_DESIGN_TEMPLATE_VERSION,
  buildBatchSeedForDestination,
  buildCreativeHistoryEdges,
  buildPatchFromSourceDiff,
  compareSemanticOutputs,
  createLinkedStory,
  detectTextDirection,
  parseLinkedStory,
  protectedFieldsFromBoxes,
  serializeLinkedStory,
  type AdaptedDestinationV1,
  type DestinationPresetInput,
  type EventPhotoRefV1,
  type EventStoryPatch,
  type EventStorySourceV1,
  type EventZonedDatesV1,
  type LinkedStoryV1,
  type ProtectedFieldPolicyV1,
  type SemanticComparisonResult,
} from '../../../../engine/src/medium-adaptation.ts';
import {
  extractObjectText,
  type ConstrainedObject,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { primeToolIndexSync, readFullToolIndexJson } from '../catalog/tool-index-cache.ts';
import { BATCH_SEED_MAX_BYTES, BATCH_SEED_STORAGE_KEY } from '../pro/batch-seed.ts';
import type { HistoryEdge } from './creative-history.ts';

const STORY_KEY_PREFIX = 'medium-adaptation:v1:story:';
const SESSION_BINDING_PREFIX = 'medium-adaptation:v1:session:';
const STORY_INDEX_KEY = 'medium-adaptation:v1:index';
const MAX_STORED_STORIES = 32;

const CSS_COLOR_RE = /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\(.*\))$/i;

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

interface SessionBindingRecord {
  version: 1;
  eventId: string;
  toolId: string;
  createdAt: number;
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

export interface ExtractStoryOptions {
  eventId?: string;
  language?: string;
  destinations?: readonly DestinationPresetInput[];
  inheritedRequired?: readonly ProtectionConstraintV1[];
  toolVersions?: Readonly<Record<string, string>>;
}

export interface OpenOrCreateStoryResult {
  story: LinkedStoryV1;
  existed: boolean;
  incomingSourcePatch: EventStoryPatch | null;
}

// Per-host.state write serializer so concurrent saves never lose index updates.
const writeQueues = new WeakMap<object, Promise<void>>();
// In-memory durable ID fallback for unsaved runtime objects (same tab before slot save).
const runtimeDurableIds = new WeakMap<object, string>();
let idCounter = 0;

function enqueueWrite<T>(state: HostV1['state'], task: () => Promise<T>): Promise<T> {
  const prev = writeQueues.get(state) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  const marker = next.then(() => undefined, () => undefined);
  writeQueues.set(state, marker);
  return next;
}

/** Wait for any pending serialized writes on `state` to settle before reading. */
export async function awaitPendingWrites(state: HostV1['state']): Promise<void> {
  const pending = writeQueues.get(state);
  if (pending) await pending;
}

/**
 * Discover actually available catalog tool IDs from the web shell's tool index
 * cache (without fabricating unlisted tools such as `design`).
 */
export async function discoverAvailableCatalogToolIds(currentToolId?: string): Promise<string[]> {
  const ids = new Set<string>();
  if (currentToolId?.trim()) ids.add(currentToolId.trim());
  try {
    const fullJson = await readFullToolIndexJson();
    if (fullJson) {
      const parsed: unknown = JSON.parse(fullJson);
      if (isRecord(parsed) && Array.isArray(parsed.tools)) {
        for (const entry of parsed.tools) {
          if (isRecord(entry) && typeof entry.id === 'string' && entry.id.trim()) {
            ids.add(entry.id.trim());
          }
        }
        return [...ids];
      }
    }
  } catch {
    /* fall through to slim cache */
  }
  const { full, slim } = primeToolIndexSync();
  const tools = full?.tools ?? slim?.tools ?? [];
  for (const entry of tools) {
    if (entry && typeof entry.id === 'string' && entry.id.trim()) {
      ids.add(entry.id.trim());
    }
  }
  return [...ids];
}

function storyKey(eventId: string): string {
  return `${STORY_KEY_PREFIX}${encodeURIComponent(eventId.trim() || 'event-1')}`;
}

function sessionBindingKey(sessionKey: string): string {
  return `${SESSION_BINDING_PREFIX}${encodeURIComponent(sessionKey.trim())}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function readStringValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Generate a collision-free opaque event ID (never derived from an ASCII title slug). */
export function allocateDurableEventId(prefix = 'evt'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${rand}`;
}

/**
 * Resolve or allocate a durable eventId bound to an originating session key
 * (such as a saved slot ID, document ID, or runtime handle). Identical titles,
 * non-ASCII titles, and subsequent renames keep distinct, stable identities.
 */
export async function resolveDurableEventId(
  state: HostV1['state'],
  opts: {
    explicitEventId?: string;
    sessionKey?: string | null;
    runtimeToken?: object | null;
    toolId: string;
  },
): Promise<string> {
  if (opts.explicitEventId?.trim()) return opts.explicitEventId.trim();

  if (opts.sessionKey?.trim()) {
    const key = sessionBindingKey(`${opts.toolId}:${opts.sessionKey.trim()}`);
    return enqueueWrite(state, async () => {
      const existing = await state.load(key);
      if (isRecord(existing) && typeof existing.eventId === 'string' && existing.eventId.trim()) {
        const id = existing.eventId.trim();
        if (opts.runtimeToken) runtimeDurableIds.set(opts.runtimeToken, id);
        return id;
      }
      // If this runtime already created a story before saving to its first slot,
      // promote and persist THAT exact eventId under the new slot binding!
      const runtimeExisting = opts.runtimeToken ? runtimeDurableIds.get(opts.runtimeToken) : undefined;
      const allocated = runtimeExisting ?? allocateDurableEventId('evt');
      if (opts.runtimeToken) runtimeDurableIds.set(opts.runtimeToken, allocated);
      const binding: SessionBindingRecord = {
        version: 1,
        eventId: allocated,
        toolId: opts.toolId,
        createdAt: Date.now(),
      };
      await state.save(key, binding);
      return allocated;
    });
  }

  if (opts.runtimeToken) {
    const existing = runtimeDurableIds.get(opts.runtimeToken);
    if (existing) return existing;
    const allocated = allocateDurableEventId('evt');
    runtimeDurableIds.set(opts.runtimeToken, allocated);
    return allocated;
  }

  return allocateDurableEventId('evt');
}

/**
 * Persist an unsaved runtime's durable eventId under its newly saved session slot
 * so closing the tool and reopening that saved slot with a fresh runtime keeps the
 * same linked story. No-op when the runtime never created a linked story.
 */
export async function bindRuntimeEventIdToSlot(
  state: HostV1['state'],
  runtimeToken: object | null | undefined,
  toolId: string,
  slot: string | null | undefined,
): Promise<string | null> {
  if (!runtimeToken || !slot?.trim()) return null;
  const runtimeEventId = runtimeDurableIds.get(runtimeToken);
  if (!runtimeEventId) return null;
  const key = sessionBindingKey(`${toolId}:${slot.trim()}`);
  return enqueueWrite(state, async () => {
    const existing = await state.load(key);
    if (isRecord(existing) && typeof existing.eventId === 'string' && existing.eventId.trim()) {
      return existing.eventId.trim();
    }
    const binding: SessionBindingRecord = {
      version: 1,
      eventId: runtimeEventId,
      toolId,
      createdAt: Date.now(),
    };
    await state.save(key, binding);
    return runtimeEventId;
  });
}

function readPhotoFromValue(value: unknown): EventPhotoRefV1 | undefined {
  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (CSS_COLOR_RE.test(trimmed)) return undefined;
    if (/^(?:https?:|data:|blob:|\/)/i.test(trimmed)) return { src: trimmed };
    if (/^[a-z0-9_-]+\/[a-z0-9_./-]+$/i.test(trimmed)) return { assetId: trimmed };
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  const assetId = readStringValue(value.id ?? value.assetId);
  const src = readStringValue(value.src ?? value.url);
  const alt = readStringValue(value.alt);
  if (assetId && CSS_COLOR_RE.test(assetId)) return undefined;
  if (!assetId && !src) return undefined;
  return {
    ...(assetId ? { assetId } : {}),
    ...(src ? { src } : {}),
    ...(alt ? { alt } : {}),
  };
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

/**
 * Infer a story field from a Design box's name, role, or ID.
 * Checks `subtitle` strictly BEFORE `title` so `"subtitle"` never matches `"title"`.
 */
function inferFieldForBox(box: ConstrainedObject, index: number): keyof EventStorySourceV1 | null {
  const hint = `${String(box.name ?? '')} ${String(box.role ?? '')} ${box.id}`.toLowerCase();
  if (/\b(subtitle|subhead|subheading|kicker)\b/.test(hint)) return 'subtitle';
  if (/\b(headline|title|heading)\b/.test(hint)) return 'title';
  if (/\b(venue|location|place|hall|room|address)\b/.test(hint)) return 'venue';
  if (/\b(credit|photo\s*credit|attribution|byline)\b/.test(hint)) return 'credit';
  if (/\b(caption|body|copy|description|summary)\b/.test(hint)) return 'caption';
  if (index === 0 && box.kind === 'text') return 'title';
  return null;
}

/**
 * Extract a LinkedStoryV1 from a mounted tool's manifest and input model,
 * respecting manifest input types (never mistaking color inputs for photos),
 * reading composed Design `textDocument` stories, and carrying both box-embedded
 * and inherited Plan 426 protection constraints.
 */
export function extractStoryFromToolSession(
  manifest: Pick<ToolManifest, 'id' | 'name' | 'version'> & { inputs?: ToolManifest['inputs'] },
  model: readonly ToolModelEntryLike[],
  opts: ExtractStoryOptions = {},
): LinkedStoryV1 {
  const manifestInputTypes = new Map<string, string>();
  for (const spec of manifest.inputs ?? []) {
    manifestInputTypes.set(spec.id, spec.type);
  }

  const byId = new Map<string, ToolModelEntryLike>();
  for (const item of model) {
    byId.set(item.id, item);
  }

  const inputTypeOf = (item: ToolModelEntryLike): string | undefined =>
    item.type ?? manifestInputTypes.get(item.id);

  const isTextLikeInput = (item: ToolModelEntryLike): boolean => {
    const tp = inputTypeOf(item);
    return !tp || tp === 'text' || tp === 'textarea' || tp === 'select' || tp === 'url' || tp === 'date';
  };

  const pickExactText = (exactIds: readonly string[]): string => {
    for (const id of exactIds) {
      const entry = byId.get(id);
      if (!entry || !isTextLikeInput(entry)) continue;
      const val = readStringValue(entry.value);
      if (val) return val;
    }
    for (const item of model) {
      if (!isTextLikeInput(item)) continue;
      const idLower = item.id.toLowerCase();
      if (exactIds.includes(idLower)) {
        const val = readStringValue(item.value);
        if (val) return val;
      }
    }
    return '';
  };

  let title = pickExactText(['title', 'headline', 'eventtitle', 'heading']);
  let subtitle = pickExactText(['subtitle', 'subhead', 'subheading', 'kicker']);
  let caption = pickExactText(['caption', 'body', 'description', 'copy', 'summary', 'quote', 'text']);
  let venue = pickExactText(['venue', 'location', 'place', 'address']);
  const url = pickExactText(['url', 'ctaurl', 'link', 'registrationurl', 'website']);
  let credit = pickExactText(['credit', 'photocredit', 'attribution', 'photographer']);
  const language = readStringValue(
    opts.language ?? byId.get('language')?.value ?? byId.get('locale')?.value ?? byId.get('lang')?.value,
  ) || 'en';

  const start = pickExactText(['start', 'startdate', 'eventstart', 'startdatetime']);
  const end = pickExactText(['end', 'enddate', 'eventend', 'enddatetime']);
  const timeZone = pickExactText(['timezone', 'tz', 'iana']);

  // Extract Design boxes (including composed textDocument stories) and real image boxes FIRST.
  const boxes = readDesignBoxes(byId.get('boxes')?.value);
  const textDocument = byId.get('textDocument')?.value;
  let photo: EventPhotoRefV1 | undefined;
  let protections: ProtectedFieldPolicyV1[] = [];

  if (boxes.length > 0) {
    const objectFieldMap: Record<string, string> = {};
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i]!;
      const inferred = inferFieldForBox(box, i);
      if (inferred) objectFieldMap[box.id] = inferred;
      const boxText = extractObjectText(box, textDocument).trim();
      if (inferred === 'title' && !title && boxText) title = boxText;
      if (inferred === 'subtitle' && !subtitle && boxText) subtitle = boxText;
      if (inferred === 'caption' && !caption && boxText) caption = boxText;
      if (inferred === 'venue' && !venue && boxText) venue = boxText;
      if (inferred === 'credit' && !credit && boxText) credit = boxText;
      if (!photo && box.kind === 'image') {
        photo = readPhotoFromValue(box.image ?? box.imageSrc);
      }
    }
    protections = protectedFieldsFromBoxes(
      boxes,
      objectFieldMap,
      opts.inheritedRequired ?? [],
      textDocument,
    );
  }

  // Only inspect declared asset/file inputs for non-Design tools (never color/text inputs like `background`!).
  if (!photo) {
    for (const item of model) {
      const tp = inputTypeOf(item);
      if (tp !== 'asset' && tp !== 'file') continue;
      const candidate = readPhotoFromValue(item.value);
      if (candidate) {
        photo = candidate;
        break;
      }
    }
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

  const eventId = opts.eventId?.trim() || allocateDurableEventId('evt');
  const designVersion = opts.toolVersions?.design
    ?? (manifest.id === 'design' && manifest.version ? manifest.version : DEFAULT_DESIGN_TEMPLATE_VERSION);

  const destinations: readonly DestinationPresetInput[] = opts.destinations ?? [
    { id: 'print-piece', medium: 'print', label: 'Print piece', mode: 'linked', toolId: 'design', templateVersion: designVersion },
    { id: 'phone-story', medium: 'phone-story', label: 'Phone vertical story', mode: 'linked', toolId: 'design', templateVersion: designVersion },
    { id: 'calendar-invite', medium: 'calendar', label: 'Calendar invitation', mode: 'linked' },
  ];

  return createLinkedStory(
    {
      eventId,
      sourceToolId: manifest.id,
      sourceTemplateVersion: manifest.version || designVersion,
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
    destinations,
  );
}

/**
 * Load an existing saved story for this tool session BEFORE creating or saving.
 * When a saved story already exists, preserves all overrides, detached copies,
 * delivery records, and lineage, returning any source edits from the live tool
 * as `incomingSourcePatch` so they reconcile through the Change-impact review.
 */
export async function openOrCreateStoryForSession(
  state: HostV1['state'],
  manifest: Pick<ToolManifest, 'id' | 'name' | 'version'> & { inputs?: ToolManifest['inputs'] },
  model: readonly ToolModelEntryLike[],
  opts: ExtractStoryOptions & {
    sessionKey?: string | null;
    runtimeToken?: object | null;
  } = {},
): Promise<OpenOrCreateStoryResult> {
  const eventId = await resolveDurableEventId(state, {
    explicitEventId: opts.eventId,
    sessionKey: opts.sessionKey,
    runtimeToken: opts.runtimeToken,
    toolId: manifest.id,
  });

  const existing = await loadLinkedStory(state, eventId);
  const extracted = extractStoryFromToolSession(manifest, model, { ...opts, eventId });

  if (existing) {
    const patch = buildPatchFromSourceDiff(existing.source, extracted.source);
    const hasDiff = Object.keys(patch).length > 0;
    return {
      story: existing,
      existed: true,
      incomingSourcePatch: hasDiff ? patch : null,
    };
  }

  return {
    story: extracted,
    existed: false,
    incomingSourcePatch: null,
  };
}

/** Save a LinkedStoryV1 offline via serialized host.state writes, evicting dropped index records cleanly. */
export async function saveLinkedStory(
  state: HostV1['state'],
  story: LinkedStoryV1,
): Promise<void> {
  await enqueueWrite(state, async () => {
    const payload = serializeLinkedStory(story);
    await state.save(storyKey(story.source.eventId), payload);

    const existing = await readIndexUnsafe(state);
    const summary: StoredStorySummary = {
      eventId: story.source.eventId,
      title: story.source.title || story.source.eventId,
      revision: story.source.revision,
      updatedAt: Date.now(),
      destinationCount: story.destinations.length,
    };
    const combined = [
      summary,
      ...existing.filter((item) => item.eventId !== story.source.eventId),
    ];
    const retained = combined.slice(0, MAX_STORED_STORIES);
    const evicted = combined.slice(MAX_STORED_STORIES);

    const indexRecord: StoredStoryIndex = { version: 1, items: retained };
    await state.save(STORY_INDEX_KEY, indexRecord);

    for (const stale of evicted) {
      await state.delete(storyKey(stale.eventId));
    }
  });
}

async function readIndexUnsafe(state: HostV1['state']): Promise<StoredStorySummary[]> {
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

/** Load a LinkedStoryV1 offline from host.state after flushing any pending writes. */
export async function loadLinkedStory(
  state: HostV1['state'],
  eventId: string,
): Promise<LinkedStoryV1 | null> {
  await awaitPendingWrites(state);
  const raw = await state.load(storyKey(eventId));
  if (!raw) return null;
  return parseLinkedStory(raw);
}

/** List stored linked stories from host.state after flushing any pending writes. */
export async function listLinkedStories(
  state: HostV1['state'],
): Promise<StoredStorySummary[]> {
  await awaitPendingWrites(state);
  return readIndexUnsafe(state);
}

/** Delete a stored linked story from host.state. */
export async function deleteLinkedStory(
  state: HostV1['state'],
  eventId: string,
): Promise<void> {
  await enqueueWrite(state, async () => {
    await state.delete(storyKey(eventId));
    const existing = await readIndexUnsafe(state);
    const nextItems = existing.filter((item) => item.eventId !== eventId);
    await state.save(STORY_INDEX_KEY, { version: 1, items: nextItems });
  });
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

/**
 * Stash an adapted Print or Phone destination's Design document and physical
 * settings into `lolly:batch-seed-v1` so Batch receives the adapted output
 * instead of discarding the adapted fields.
 */
export function stashAdaptedDestinationBatchSeed(
  dest: AdaptedDestinationV1,
  storage?: Pick<Storage, 'setItem'> | null,
): string | null {
  const payload = buildBatchSeedForDestination(dest);
  if (!payload) return null;
  const json = JSON.stringify(payload);
  if (new TextEncoder().encode(json).byteLength > BATCH_SEED_MAX_BYTES) return null;
  const target = storage !== undefined
    ? storage
    : (typeof globalThis.sessionStorage !== 'undefined' ? globalThis.sessionStorage : null);
  try {
    target?.setItem(BATCH_SEED_STORAGE_KEY, json);
  } catch {
    return null;
  }
  return `#/pro?tool=${encodeURIComponent(payload.toolId)}&seed=1`;
}

/** Map a LinkedStoryV1 into Plan 431 creativeHistory HistoryEdge records. */
export function linkedStoryHistoryEdges(
  story: LinkedStoryV1,
  opts: { at?: number; actorName?: string } = {},
): HistoryEdge[] {
  return buildCreativeHistoryEdges(story, opts);
}
