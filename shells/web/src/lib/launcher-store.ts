// SPDX-License-Identifier: MPL-2.0
/**
 * Pure personal launcher layout store and profile persistence for the Tools and
 * Utilities grids.
 *
 * Each item reference (`LauncherItemRef`, either a tool id such as `'qr-code'` or a
 * utility view ref such as `'view:verify'`) belongs to at most one group or one
 * top-level slot. Unknown refs from other brand profiles stay intact in the stored
 * layout while `resolveLauncherGrid` filters rendered output to the active catalog
 * and appends newly shipped tools at the end without mutating stored data.
 */

import type {
  LauncherGroupV1,
  LauncherItemRef,
  LauncherSlotV1,
  Profile,
  ToolLauncherLayoutV1,
} from '@lolly-tools/core/host-v1';

export type { LauncherGroupV1, LauncherItemRef, LauncherSlotV1, ToolLauncherLayoutV1 };

export type LauncherSurface = 'tools' | 'utilities';

export type LauncherSlotTarget = LauncherSlotV1 | string;

export type ResolvedLauncherSlot =
  | { kind: 'item'; ref: LauncherItemRef }
  | { kind: 'group'; group: LauncherGroupV1; visibleItems: LauncherItemRef[] };

export interface CreateLauncherGroupOptions {
  id?: string;
  name?: string;
  color?: string;
  emoji?: string;
  now?: string;
}

export interface LauncherGroupAccent {
  color?: string;
  emoji?: string;
}

export interface LauncherProfileHost {
  profile: {
    get(): Promise<Profile>;
    set?(p: Profile): Promise<void>;
    subscribe?(fn: (p: Profile) => void): () => void;
  };
}

const FALLBACK_TIMESTAMP = '1970-01-01T00:00:00.000Z';
const DEFAULT_GROUP_NAME = 'Folder';

/** The group a profile with no layout of its own starts with on the Tools grid. */
export const DEFAULT_OTHER_GROUP_ID = 'lolly-default-other';
/**
 * The tools that start inside it (Andy, 10 December 2026): the specialist ones, so
 * the first screen leads with the tools most people come for and the group itself
 * shows that tiles can be grouped. A pack that ships none of them shows no group.
 */
declare const __LOLLY_LAUNCHER_OTHER__: readonly string[] | null;
export const DEFAULT_OTHER_TOOL_REFS: readonly LauncherItemRef[] = [
  'booth-studio', 'deck-studio', 'doc-studio', 'finish-preview', 'flythrough', 'frame', 'growth', 'icon', 'lottie-digi-ad',
  'multi-page-pdf', 'print-sheet', 'record', 'signature', 'wordmark', 'card', 'card-deck', 'captions',
];

/**
 * The Tools layout used while a profile has saved none: one group, named by the
 * caller in the reader's language, and nothing else placed. Every other tool keeps
 * the gallery's own order ahead of it (see `beforeTrailingDefaultGroup`). It is
 * never written on its own; the first edit saves it with that edit, and from then
 * on the group is an ordinary one to rename, reorder, empty or dissolve.
 */
export function defaultToolLauncherLayout(name: string): ToolLauncherLayoutV1 {
  const items = typeof __LOLLY_LAUNCHER_OTHER__ === 'undefined' ? DEFAULT_OTHER_TOOL_REFS : __LOLLY_LAUNCHER_OTHER__ ?? DEFAULT_OTHER_TOOL_REFS;
  return {
    order: [{ kind: 'group', id: DEFAULT_OTHER_GROUP_ID }],
    groups: [{ id: DEFAULT_OTHER_GROUP_ID, name, items: [...items], createdAt: FALLBACK_TIMESTAMP, updatedAt: FALLBACK_TIMESTAMP }],
  };
}

/** Where tools with no place of their own go: the end, or just ahead of the default
 *  group while that still closes the order, so a new tool is never placed after "Other". */
function beforeTrailingDefaultGroup<T extends { kind: string }>(slots: T[], idOf: (slot: T) => string | undefined, extra: T[]): T[] {
  const last = slots.at(-1);
  if (!extra.length || !last || last.kind !== 'group' || idOf(last) !== DEFAULT_OTHER_GROUP_ID) return [...slots, ...extra];
  return [...slots.slice(0, -1), ...extra, last];
}

type PlainObject = Record<string, unknown>;

function isPlainObject(v: unknown): v is PlainObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function cleanRef(v: unknown): LauncherItemRef | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanText(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function newGroupId(): string {
  const c: { randomUUID?(): string } | undefined = globalThis.crypto;
  const raw = c?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `lgrp-${raw}`;
}

/** Stable string key for a launcher slot (`'item:<ref>'` or `'group:<id>'`). */
export function launcherSlotKey(slot: LauncherSlotV1 | ResolvedLauncherSlot): string {
  if (slot.kind === 'group') {
    const id = 'id' in slot ? slot.id : slot.group.id;
    return `group:${id}`;
  }
  return `item:${slot.ref}`;
}

/** Find the group id currently holding `itemRef`, or `null` when top-level / absent. */
export function findItemGroupId(
  layout: ToolLauncherLayoutV1 | undefined,
  itemRef: LauncherItemRef,
): string | null {
  const ref = cleanRef(itemRef);
  if (!ref || !layout) return null;
  const norm = normalizeLauncherLayout(layout);
  for (const g of norm.groups) {
    if (g.items.includes(ref)) return g.id;
  }
  return null;
}

/**
 * Validate and deduplicate an arbitrary launcher layout payload.
 *
 * Guarantees:
 * - Each `LauncherItemRef` belongs to at most one group OR one top-level item slot.
 * - Group membership wins over a stale duplicate top-level item slot.
 * - Groups with zero valid items are dropped.
 * - Each surviving `group.id` is unique and appears once in `order`.
 * - Dangling `{ kind: 'group', id }` entries in `order` with no matching group are dropped.
 */
export function normalizeLauncherLayout(raw: unknown): ToolLauncherLayoutV1 {
  if (!isPlainObject(raw)) return { order: [], groups: [] };

  const rawGroups = Array.isArray(raw.groups) ? raw.groups : [];
  const rawOrder = Array.isArray(raw.order) ? raw.order : [];

  const claimedRefs = new Set<LauncherItemRef>();
  const groupsById = new Map<string, LauncherGroupV1>();

  for (const entry of rawGroups) {
    if (!isPlainObject(entry)) continue;
    const id = cleanText(entry.id);
    if (!id || groupsById.has(id)) continue;

    const rawItems = Array.isArray(entry.items) ? entry.items : [];
    const items: LauncherItemRef[] = [];
    for (const item of rawItems) {
      const ref = cleanRef(item);
      if (!ref || claimedRefs.has(ref)) continue;
      claimedRefs.add(ref);
      items.push(ref);
    }
    if (items.length === 0) continue;

    const name = cleanText(entry.name) ?? DEFAULT_GROUP_NAME;
    const createdAt = cleanText(entry.createdAt) ?? cleanText(entry.updatedAt) ?? FALLBACK_TIMESTAMP;
    const updatedAt = cleanText(entry.updatedAt) ?? createdAt;
    const color = cleanText(entry.color);
    const emoji = cleanText(entry.emoji);

    const group: LauncherGroupV1 = { id, name, items, createdAt, updatedAt };
    if (color !== undefined) group.color = color;
    if (emoji !== undefined) group.emoji = emoji;
    groupsById.set(id, group);
  }

  const order: LauncherSlotV1[] = [];
  const placedTopRefs = new Set<LauncherItemRef>();
  const placedGroupIds = new Set<string>();

  for (const slot of rawOrder) {
    if (!isPlainObject(slot)) continue;
    if (slot.kind === 'item') {
      const ref = cleanRef(slot.ref);
      if (!ref || claimedRefs.has(ref) || placedTopRefs.has(ref)) continue;
      placedTopRefs.add(ref);
      order.push({ kind: 'item', ref });
    } else if (slot.kind === 'group') {
      const id = cleanText(slot.id);
      if (!id || !groupsById.has(id) || placedGroupIds.has(id)) continue;
      placedGroupIds.add(id);
      order.push({ kind: 'group', id });
    }
  }

  for (const id of groupsById.keys()) {
    if (!placedGroupIds.has(id)) {
      placedGroupIds.add(id);
      order.push({ kind: 'group', id });
    }
  }

  const orderedGroups: LauncherGroupV1[] = [];
  for (const slot of order) {
    if (slot.kind === 'group') {
      const g = groupsById.get(slot.id);
      if (g) orderedGroups.push(g);
    }
  }

  return { order, groups: orderedGroups };
}

/**
 * Resolve the visible launcher grid for the active catalog without mutating or pruning
 * unknown brand refs from the stored layout.
 */
export function resolveLauncherGrid(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
  hiddenRefs?: ReadonlySet<string>,
): ResolvedLauncherSlot[] {
  const norm = normalizeLauncherLayout(layout);
  const groupsById = new Map(norm.groups.map((g) => [g.id, g]));

  const orderedVisibleAvailable: LauncherItemRef[] = [];
  const visibleSet = new Set<LauncherItemRef>();
  for (const rawRef of availableRefs) {
    const ref = cleanRef(rawRef);
    if (!ref || hiddenRefs?.has(ref) || visibleSet.has(ref)) continue;
    visibleSet.add(ref);
    orderedVisibleAvailable.push(ref);
  }

  const placed = new Set<LauncherItemRef>();
  const out: ResolvedLauncherSlot[] = [];

  for (const slot of norm.order) {
    if (slot.kind === 'item') {
      if (!visibleSet.has(slot.ref) || placed.has(slot.ref)) continue;
      placed.add(slot.ref);
      out.push({ kind: 'item', ref: slot.ref });
    } else {
      const group = groupsById.get(slot.id);
      if (!group) continue;
      const visibleItems: LauncherItemRef[] = [];
      for (const ref of group.items) {
        if (!visibleSet.has(ref) || placed.has(ref)) continue;
        placed.add(ref);
        visibleItems.push(ref);
      }
      if (visibleItems.length > 0) {
        out.push({ kind: 'group', group, visibleItems });
      }
    }
  }

  const unplaced: ResolvedLauncherSlot[] = [];
  for (const ref of orderedVisibleAvailable) {
    if (!placed.has(ref)) {
      placed.add(ref);
      unplaced.push({ kind: 'item', ref });
    }
  }

  return beforeTrailingDefaultGroup(out, (slot) => (slot.kind === 'group' ? slot.group.id : undefined), unplaced);
}

/** Normalize `layout` and append any `availableRefs` not yet present in `order` or `groups`. */
function seedLayoutWithAvailable(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
): ToolLauncherLayoutV1 {
  const norm = normalizeLauncherLayout(layout);
  const known = new Set<LauncherItemRef>();
  for (const g of norm.groups) {
    for (const ref of g.items) known.add(ref);
  }
  for (const slot of norm.order) {
    if (slot.kind === 'item') known.add(slot.ref);
  }

  const added: LauncherSlotV1[] = [];
  for (const rawRef of availableRefs) {
    const ref = cleanRef(rawRef);
    if (!ref || known.has(ref)) continue;
    known.add(ref);
    added.push({ kind: 'item', ref });
  }
  const nextOrder = beforeTrailingDefaultGroup(norm.order, (slot) => (slot.kind === 'group' ? slot.id : undefined), added);

  return {
    order: nextOrder,
    groups: norm.groups.map((g) => ({ ...g, items: [...g.items] })),
  };
}

function matchesSlotTarget(
  slot: LauncherSlotV1,
  target: LauncherSlotTarget,
  groupIds: ReadonlySet<string>,
): boolean {
  if (typeof target !== 'string') {
    return slot.kind === 'item'
      ? target.kind === 'item' && slot.ref === target.ref
      : target.kind === 'group' && slot.id === target.id;
  }
  const trimmed = target.trim();
  if (trimmed.startsWith('item:')) {
    return slot.kind === 'item' && slot.ref === trimmed.slice(5);
  }
  if (trimmed.startsWith('group:')) {
    return slot.kind === 'group' && slot.id === trimmed.slice(6);
  }
  if (groupIds.has(trimmed)) {
    return slot.kind === 'group' && slot.id === trimmed;
  }
  return slot.kind === 'item' && slot.ref === trimmed;
}

function isSlotActiveForAvailable(
  slot: LauncherSlotV1,
  availableSet: ReadonlySet<string>,
  groupsById: ReadonlyMap<string, LauncherGroupV1>,
): boolean {
  if (availableSet.size === 0) return true;
  if (slot.kind === 'item') return availableSet.has(slot.ref);
  const group = groupsById.get(slot.id);
  return group ? group.items.some((ref) => availableSet.has(ref)) : false;
}

function insertSlotAtVisibleIndex(
  remainingOrder: readonly LauncherSlotV1[],
  movingSlot: LauncherSlotV1,
  toIndex: number,
  availableRefs: readonly LauncherItemRef[],
  groups: readonly LauncherGroupV1[],
): LauncherSlotV1[] {
  const availableSet = new Set<string>();
  for (const raw of availableRefs) {
    const ref = cleanRef(raw);
    if (ref) availableSet.add(ref);
  }
  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const activeIndices: number[] = [];
  for (let i = 0; i < remainingOrder.length; i++) {
    if (isSlotActiveForAvailable(remainingOrder[i]!, availableSet, groupsById)) {
      activeIndices.push(i);
    }
  }

  const out = [...remainingOrder];
  if (activeIndices.length === 0) {
    out.push(movingSlot);
    return out;
  }

  const clamped = Math.max(0, Math.min(toIndex, activeIndices.length));
  if (clamped >= activeIndices.length) {
    const afterLastActive = activeIndices[activeIndices.length - 1]! + 1;
    out.splice(afterLastActive, 0, movingSlot);
  } else {
    out.splice(activeIndices[clamped]!, 0, movingSlot);
  }
  return out;
}

/** Dissolve any group in `groups` that now holds `<= 1` items back into its top-level slot. */
function autoDissolveSingletonGroups(
  order: LauncherSlotV1[],
  groups: LauncherGroupV1[],
  candidateIds: ReadonlySet<string>,
): { order: LauncherSlotV1[]; groups: LauncherGroupV1[] } {
  if (candidateIds.size === 0) return { order, groups };
  const dissolved = new Map<string, LauncherItemRef[]>();
  const keptGroups: LauncherGroupV1[] = [];
  for (const g of groups) {
    if (candidateIds.has(g.id) && g.items.length <= 1) {
      dissolved.set(g.id, g.items);
    } else {
      keptGroups.push(g);
    }
  }
  if (dissolved.size === 0) return { order, groups };

  const nextOrder: LauncherSlotV1[] = [];
  for (const slot of order) {
    if (slot.kind === 'group' && dissolved.has(slot.id)) {
      const survivors = dissolved.get(slot.id) ?? [];
      for (const ref of survivors) nextOrder.push({ kind: 'item', ref });
    } else {
      nextOrder.push(slot);
    }
  }
  return { order: nextOrder, groups: keptGroups };
}

/**
 * Reorder a top-level launcher slot (`item` or `group`) to visible index `toIndex`.
 * Works even when `layout` was previously empty or `undefined` by seeding `order`
 * from `availableRefs` first, while keeping unknown brand refs intact.
 */
export function reorderLauncherSlot(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
  fromKey: LauncherSlotTarget,
  toIndex: number,
): ToolLauncherLayoutV1 {
  const seeded = seedLayoutWithAvailable(layout, availableRefs);
  const groupIds = new Set(seeded.groups.map((g) => g.id));
  const fromIdx = seeded.order.findIndex((slot) => matchesSlotTarget(slot, fromKey, groupIds));
  if (fromIdx < 0) return normalizeLauncherLayout(seeded);

  const moving = seeded.order[fromIdx]!;
  const remaining = seeded.order.filter((_, idx) => idx !== fromIdx);
  const nextOrder = insertSlotAtVisibleIndex(remaining, moving, toIndex, availableRefs, seeded.groups);
  return normalizeLauncherLayout({ order: nextOrder, groups: seeded.groups });
}

/**
 * Group `firstRef` (the dragged or carried item) with `secondRef` (the stationary
 * target item), placing the new group at `secondRef`'s top-level slot and dissolving
 * any source group reduced to `<= 1` item.
 */
export function createLauncherGroup(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
  firstRef: LauncherItemRef,
  secondRef: LauncherItemRef,
  opts?: CreateLauncherGroupOptions,
): ToolLauncherLayoutV1 {
  const a = cleanRef(firstRef);
  const b = cleanRef(secondRef);
  if (!a || !b || a === b) {
    return normalizeLauncherLayout(seedLayoutWithAvailable(layout, availableRefs));
  }

  const seeded = seedLayoutWithAvailable(layout, [
    ...availableRefs,
    secondRef,
    firstRef,
  ]);
  const ts = cleanText(opts?.now) ?? new Date().toISOString();
  const existingIds = new Set(seeded.groups.map((g) => g.id));
  let id = cleanText(opts?.id) ?? newGroupId();
  while (existingIds.has(id)) id = newGroupId();

  const touchedGroupIds = new Set<string>();
  let order = [...seeded.order];
  const groups = seeded.groups.map((g) => ({ ...g, items: [...g.items] }));

  // Anchor the new group at secondRef's slot before removing firstRef.
  const bTopIdx = order.findIndex((s) => s.kind === 'item' && s.ref === b);
  if (bTopIdx >= 0) {
    order[bTopIdx] = { kind: 'group', id };
  } else {
    const bGroup = groups.find((g) => g.items.includes(b));
    if (bGroup) {
      bGroup.items = bGroup.items.filter((ref) => ref !== b);
      bGroup.updatedAt = ts;
      touchedGroupIds.add(bGroup.id);
      const gIdx = order.findIndex((s) => s.kind === 'group' && s.id === bGroup.id);
      if (gIdx >= 0) order.splice(gIdx + 1, 0, { kind: 'group', id });
      else order.push({ kind: 'group', id });
    } else {
      order.push({ kind: 'group', id });
    }
  }

  // Remove firstRef from its prior top-level slot or prior group.
  order = order.filter((s) => !(s.kind === 'item' && s.ref === a));
  for (const g of groups) {
    if (g.items.includes(a)) {
      g.items = g.items.filter((ref) => ref !== a);
      g.updatedAt = ts;
      touchedGroupIds.add(g.id);
    }
  }

  const newGroup: LauncherGroupV1 = {
    id,
    name: cleanText(opts?.name) ?? DEFAULT_GROUP_NAME,
    items: [b, a],
    createdAt: ts,
    updatedAt: ts,
  };
  const color = cleanText(opts?.color);
  const emoji = cleanText(opts?.emoji);
  if (color !== undefined) newGroup.color = color;
  if (emoji !== undefined) newGroup.emoji = emoji;

  groups.push(newGroup);
  const settled = autoDissolveSingletonGroups(order, groups, touchedGroupIds);
  return normalizeLauncherLayout(settled);
}

/**
 * Group two or more selected item refs into a single new launcher group anchored at the
 * first item's position, preserving the supplied `itemRefs` order and dissolving any
 * source group reduced to `<= 1` item.
 */
export function createLauncherGroupFromItems(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
  itemRefs: readonly LauncherItemRef[],
  opts?: CreateLauncherGroupOptions,
): { layout: ToolLauncherLayoutV1; groupId: string | null } {
  const uniqueRefs: LauncherItemRef[] = [];
  const seen = new Set<LauncherItemRef>();
  for (const raw of itemRefs) {
    const ref = cleanRef(raw);
    if (ref && !seen.has(ref)) {
      seen.add(ref);
      uniqueRefs.push(ref);
    }
  }
  if (uniqueRefs.length < 2) {
    return {
      layout: normalizeLauncherLayout(seedLayoutWithAvailable(layout, availableRefs)),
      groupId: null,
    };
  }

  const seeded = seedLayoutWithAvailable(layout, [...availableRefs, ...uniqueRefs]);
  const ts = cleanText(opts?.now) ?? new Date().toISOString();
  const existingIds = new Set(seeded.groups.map((g) => g.id));
  let id = cleanText(opts?.id) ?? newGroupId();
  while (existingIds.has(id)) id = newGroupId();

  const anchorRef = uniqueRefs[0]!;
  const memberSet = new Set(uniqueRefs);
  const touchedGroupIds = new Set<string>();
  let order = [...seeded.order];
  const groups = seeded.groups.map((g) => ({ ...g, items: [...g.items] }));

  const anchorTopIdx = order.findIndex((s) => s.kind === 'item' && s.ref === anchorRef);
  if (anchorTopIdx >= 0) {
    order[anchorTopIdx] = { kind: 'group', id };
  } else {
    const anchorGroup = groups.find((g) => g.items.includes(anchorRef));
    if (anchorGroup) {
      const gIdx = order.findIndex((s) => s.kind === 'group' && s.id === anchorGroup.id);
      if (gIdx >= 0) order.splice(gIdx + 1, 0, { kind: 'group', id });
      else order.push({ kind: 'group', id });
    } else {
      order.push({ kind: 'group', id });
    }
  }

  order = order.filter((s) => !(s.kind === 'item' && memberSet.has(s.ref)));
  for (const g of groups) {
    if (g.items.some((r) => memberSet.has(r))) {
      g.items = g.items.filter((r) => !memberSet.has(r));
      g.updatedAt = ts;
      touchedGroupIds.add(g.id);
    }
  }

  const newGroup: LauncherGroupV1 = {
    id,
    name: cleanText(opts?.name) ?? DEFAULT_GROUP_NAME,
    items: uniqueRefs,
    createdAt: ts,
    updatedAt: ts,
  };
  const color = cleanText(opts?.color);
  const emoji = cleanText(opts?.emoji);
  if (color !== undefined) newGroup.color = color;
  if (emoji !== undefined) newGroup.emoji = emoji;

  groups.push(newGroup);
  const settled = autoDissolveSingletonGroups(order, groups, touchedGroupIds);
  return {
    layout: normalizeLauncherLayout(settled),
    groupId: id,
  };
}

/**
 * Move `itemRef` into an existing launcher group at `insertIndex` (or appended at the
 * end when `insertIndex` is omitted). Dissolves any source group reduced to `<= 1` item.
 */
export function addItemToLauncherGroup(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
  itemRef: LauncherItemRef,
  groupId: string,
  insertIndex?: number,
  now?: string,
): ToolLauncherLayoutV1 {
  const ref = cleanRef(itemRef);
  const targetId = cleanText(groupId);
  const seeded = seedLayoutWithAvailable(layout, availableRefs);
  if (!ref || !targetId) return normalizeLauncherLayout(seeded);

  const groups = seeded.groups.map((g) => ({ ...g, items: [...g.items] }));
  const targetGroup = groups.find((g) => g.id === targetId);
  if (!targetGroup) return normalizeLauncherLayout(seeded);

  const ts = cleanText(now) ?? new Date().toISOString();
  const existingIdx = targetGroup.items.indexOf(ref);
  if (existingIdx >= 0) {
    if (insertIndex === undefined) return normalizeLauncherLayout(seeded);
    return reorderWithinLauncherGroup(seeded, targetId, existingIdx, insertIndex, ts);
  }

  const order = seeded.order.filter((s) => !(s.kind === 'item' && s.ref === ref));
  const touchedGroupIds = new Set<string>();
  for (const g of groups) {
    if (g.id !== targetId && g.items.includes(ref)) {
      g.items = g.items.filter((r) => r !== ref);
      g.updatedAt = ts;
      touchedGroupIds.add(g.id);
    }
  }

  const at =
    insertIndex === undefined
      ? targetGroup.items.length
      : Math.max(0, Math.min(insertIndex, targetGroup.items.length));
  targetGroup.items.splice(at, 0, ref);
  targetGroup.updatedAt = ts;

  const settled = autoDissolveSingletonGroups(order, groups, touchedGroupIds);
  return normalizeLauncherLayout(settled);
}

/** Move a selection together, preserving the order captured when the drag began. */
export function placeLauncherItems(
  layout: ToolLauncherLayoutV1,
  available: readonly string[],
  refs: readonly string[],
  destination: { groupId?: string; anchor?: LauncherSlotV1; after?: boolean },
): ToolLauncherLayoutV1 {
  const next = seedLayoutWithAvailable(layout, available);
  const moved = new Set(refs);
  const { groupId, anchor, after } = destination;
  const group = groupId ? next.groups.find(g => g.id === groupId) : undefined;
  if (!moved.size || (groupId && !group) || (anchor?.kind === 'item' && moved.has(anchor.ref))) return layout;
  const touched = new Set<string>();
  const now = new Date().toISOString();
  for (const g of next.groups) {
    if (!g.items.some(ref => moved.has(ref))) continue;
    g.items = g.items.filter(ref => !moved.has(ref));
    g.updatedAt = now;
    if (g !== group) touched.add(g.id);
  }
  next.order = next.order.filter(slot => slot.kind !== 'item' || !moved.has(slot.ref));
  if (group) {
    const index = anchor?.kind === 'item' ? group.items.indexOf(anchor.ref) : -1;
    group.items.splice(index < 0 ? group.items.length : index + Number(!!after), 0, ...moved);
    group.updatedAt = now;
  } else {
    const index = anchor ? next.order.findIndex(slot => launcherSlotKey(slot) === launcherSlotKey(anchor)) : -1;
    const slots = Array.from(moved, ref => ({ kind: 'item' as const, ref }));
    next.order.splice(index < 0 ? next.order.length : index + Number(!!after), 0, ...slots);
  }
  return normalizeLauncherLayout(autoDissolveSingletonGroups(next.order, next.groups, touched));
}

/** Reorder an item inside `groupId` from `fromIndex` to `toIndex`. */
export function reorderWithinLauncherGroup(
  layout: ToolLauncherLayoutV1 | undefined,
  groupId: string,
  fromIndex: number,
  toIndex: number,
  now?: string,
): ToolLauncherLayoutV1 {
  const norm = normalizeLauncherLayout(layout);
  const id = cleanText(groupId);
  if (!id) return norm;

  const groups = norm.groups.map((g) => ({ ...g, items: [...g.items] }));
  const group = groups.find((g) => g.id === id);
  if (!group || fromIndex < 0 || fromIndex >= group.items.length) return norm;

  const clampedTo = Math.max(0, Math.min(toIndex, group.items.length - 1));
  if (fromIndex === clampedTo) return norm;

  const [moved] = group.items.splice(fromIndex, 1);
  if (!moved) return norm;
  group.items.splice(clampedTo, 0, moved);
  group.updatedAt = cleanText(now) ?? new Date().toISOString();

  return normalizeLauncherLayout({ order: norm.order, groups });
}

/**
 * Remove `itemRef` from its folder back onto the top-level grid (at `targetTopIndex`,
 * or immediately after the folder when omitted). Auto-dissolves the folder into its
 * single remaining item when only 1 item is left.
 */
export function removeItemFromLauncherGroup(
  layout: ToolLauncherLayoutV1 | undefined,
  availableRefs: readonly LauncherItemRef[],
  itemRef: LauncherItemRef,
  targetTopIndex?: number,
  now?: string,
): ToolLauncherLayoutV1 {
  const ref = cleanRef(itemRef);
  const seeded = seedLayoutWithAvailable(layout, availableRefs);
  if (!ref) return normalizeLauncherLayout(seeded);

  const groups = seeded.groups.map((g) => ({ ...g, items: [...g.items] }));
  const sourceGroup = groups.find((g) => g.items.includes(ref));
  if (!sourceGroup) return normalizeLauncherLayout(seeded);

  const ts = cleanText(now) ?? new Date().toISOString();
  sourceGroup.items = sourceGroup.items.filter((r) => r !== ref);
  sourceGroup.updatedAt = ts;

  const groupSlotIdx = seeded.order.findIndex(
    (s) => s.kind === 'group' && s.id === sourceGroup.id,
  );
  let remainingOrder = [...seeded.order];
  let nextGroups = groups;

  if (sourceGroup.items.length <= 1) {
    nextGroups = groups.filter((g) => g.id !== sourceGroup.id);
    const survivors: LauncherSlotV1[] = sourceGroup.items.map((r) => ({ kind: 'item', ref: r }));
    if (groupSlotIdx >= 0) {
      remainingOrder.splice(groupSlotIdx, 1, ...survivors);
    } else {
      remainingOrder.push(...survivors);
    }
    if (targetTopIndex === undefined) {
      const insertAt = groupSlotIdx >= 0 ? groupSlotIdx + survivors.length : remainingOrder.length;
      remainingOrder.splice(insertAt, 0, { kind: 'item', ref });
    } else {
      remainingOrder = insertSlotAtVisibleIndex(
        remainingOrder,
        { kind: 'item', ref },
        targetTopIndex,
        availableRefs,
        nextGroups,
      );
    }
  } else if (targetTopIndex === undefined) {
    const insertAt = groupSlotIdx >= 0 ? groupSlotIdx + 1 : remainingOrder.length;
    remainingOrder.splice(insertAt, 0, { kind: 'item', ref });
  } else {
    remainingOrder = insertSlotAtVisibleIndex(
      remainingOrder,
      { kind: 'item', ref },
      targetTopIndex,
      availableRefs,
      nextGroups,
    );
  }

  return normalizeLauncherLayout({ order: remainingOrder, groups: nextGroups });
}

/** Rename `groupId` and optionally update or clear its `color` / `emoji` accent. */
export function renameLauncherGroup(
  layout: ToolLauncherLayoutV1 | undefined,
  groupId: string,
  name: string,
  accent?: LauncherGroupAccent,
  now?: string,
): ToolLauncherLayoutV1 {
  const norm = normalizeLauncherLayout(layout);
  const id = cleanText(groupId);
  if (!id) return norm;

  const groups = norm.groups.map((g) => ({ ...g, items: [...g.items] }));
  const group = groups.find((g) => g.id === id);
  if (!group) return norm;

  const nextName = cleanText(name) ?? group.name;
  group.name = nextName;
  if (accent !== undefined) {
    if ('color' in accent) {
      const nextColor = cleanText(accent.color);
      if (nextColor !== undefined) group.color = nextColor;
      else delete group.color;
    }
    if ('emoji' in accent) {
      const nextEmoji = cleanText(accent.emoji);
      if (nextEmoji !== undefined) group.emoji = nextEmoji;
      else delete group.emoji;
    }
  }
  group.updatedAt = cleanText(now) ?? new Date().toISOString();

  return normalizeLauncherLayout({ order: norm.order, groups });
}

/** Expand all member items of `groupId` back into the group's top-level position. */
export function dissolveLauncherGroup(
  layout: ToolLauncherLayoutV1 | undefined,
  groupId: string,
): ToolLauncherLayoutV1 {
  const norm = normalizeLauncherLayout(layout);
  const id = cleanText(groupId);
  if (!id) return norm;

  const group = norm.groups.find((g) => g.id === id);
  if (!group) return norm;

  const expanded: LauncherSlotV1[] = group.items.map((ref) => ({ kind: 'item', ref }));
  const nextOrder: LauncherSlotV1[] = [];
  let inserted = false;
  for (const slot of norm.order) {
    if (slot.kind === 'group' && slot.id === id) {
      nextOrder.push(...expanded);
      inserted = true;
    } else {
      nextOrder.push(slot);
    }
  }
  if (!inserted) nextOrder.push(...expanded);

  const nextGroups = norm.groups.filter((g) => g.id !== id);
  return normalizeLauncherLayout({ order: nextOrder, groups: nextGroups });
}

function profileFieldFor(surface: LauncherSurface): 'toolLauncher' | 'utilityLauncher' {
  return surface === 'utilities' ? 'utilityLauncher' : 'toolLauncher';
}

/** Synchronous normalized read of a profile's launcher layout (undefined when empty). */
export function loadLauncherLayout(
  profile: Profile | null | undefined,
  surface: LauncherSurface,
): ToolLauncherLayoutV1 | undefined {
  const raw = profile?.[profileFieldFor(surface)];
  if (!raw) return undefined;
  const norm = normalizeLauncherLayout(raw);
  return norm.order.length === 0 && norm.groups.length === 0 ? undefined : norm;
}

/** Read and normalize the active profile's launcher layout for `surface`. */
export async function readLauncherLayout(
  host: LauncherProfileHost,
  surface: LauncherSurface,
): Promise<ToolLauncherLayoutV1> {
  const profile = await host.profile.get();
  return normalizeLauncherLayout(profile?.[profileFieldFor(surface)]);
}

const launcherWriteChains = new WeakMap<LauncherProfileHost, Promise<unknown>>();

/**
 * Normalize and persist `layout` onto `profile.toolLauncher` or `profile.utilityLauncher`
 * via `host.profile.set(profile)` (participating in `bridge/profile.ts` three-way rebase),
 * serialized per host so rapid create-then-rename gestures never race out of order.
 */
export function writeLauncherLayout(
  host: LauncherProfileHost,
  surface: LauncherSurface,
  layout: ToolLauncherLayoutV1 | undefined,
): Promise<ToolLauncherLayoutV1> {
  const norm = normalizeLauncherLayout(layout);
  const prev = launcherWriteChains.get(host) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(async () => {
    const profile = await host.profile.get();
    const field = profileFieldFor(surface);
    if (norm.order.length === 0 && norm.groups.length === 0) {
      delete profile[field];
    } else {
      profile[field] = norm;
    }
    try {
      await host.profile.set?.(profile);
    } catch {
      /* storage off or quota exceeded */
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        window.dispatchEvent(new CustomEvent('lolly:launcher-changed', { detail: { surface, layout: norm } }));
      } catch {
        /* non-DOM test host */
      }
    }
    return norm;
  });
  launcherWriteChains.set(host, next);
  return next;
}
