// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for the personal launcher layout engine and profile persistence
 * (`shells/web/src/lib/launcher-store.ts`).
 *
 * Run directly:  node --test shells/web/src/lib/launcher-store.test.ts
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Profile, ToolLauncherLayoutV1 } from '@lolly-tools/core/host-v1';
import {
  addItemToLauncherGroup,
  createLauncherGroup,
  createLauncherGroupFromItems,
  dissolveLauncherGroup,
  findItemGroupId,
  launcherSlotKey,
  loadLauncherLayout,
  normalizeLauncherLayout,
  placeLauncherItems,
  readLauncherLayout,
  removeItemFromLauncherGroup,
  renameLauncherGroup,
  reorderLauncherSlot,
  reorderWithinLauncherGroup,
  resolveLauncherGrid,
  writeLauncherLayout,
  type LauncherProfileHost,
} from './launcher-store.ts';

test('normalizeLauncherLayout rejects malformed input, deduplicates refs, and appends orphaned groups to order', () => {
  assert.deepEqual(normalizeLauncherLayout(null), { order: [], groups: [] });
  assert.deepEqual(normalizeLauncherLayout('invalid'), { order: [], groups: [] });

  const raw = {
    groups: [
      {
        id: 'g1',
        name: '  Marketing  ',
        color: ' #00aa88 ',
        emoji: ' 🚀 ',
        items: ['qr-code', 'qr-code', '  social-card ', '', 42, null],
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      // Duplicate group id is ignored; qr-code already claimed by g1 cannot also join g2.
      {
        id: 'g1',
        name: 'Duplicate',
        items: ['street-map'],
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'g2',
        name: '',
        items: ['qr-code', 'view:verify'],
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
      // Group with zero valid items after deduplication is dropped.
      {
        id: 'g-empty',
        name: 'Empty',
        items: ['qr-code'],
        createdAt: '2026-12-02T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
    ],
    order: [
      // Stale top-level copy of qr-code loses to group membership in g1.
      { kind: 'item', ref: 'qr-code' },
      { kind: 'item', ref: 'street-map' },
      { kind: 'item', ref: 'street-map' },
      // Dangling group id with no matching group is dropped.
      { kind: 'group', id: 'missing-group' },
      { kind: 'group', id: 'g-empty' },
      { kind: 'group', id: 'g1' },
      { kind: 'group', id: 'g1' },
      // g2 was omitted from raw.order and should be appended once.
    ],
  };

  const norm = normalizeLauncherLayout(raw);
  assert.deepEqual(norm.order, [
    { kind: 'item', ref: 'street-map' },
    { kind: 'group', id: 'g1' },
    { kind: 'group', id: 'g2' },
  ]);
  assert.equal(norm.groups.length, 2);
  assert.deepEqual(norm.groups[0], {
    id: 'g1',
    name: 'Marketing',
    color: '#00aa88',
    emoji: '🚀',
    items: ['qr-code', 'social-card'],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  });
  assert.deepEqual(norm.groups[1]?.items, ['view:verify']);
  assert.equal(norm.groups[1]?.name, 'Folder');
});

test('resolveLauncherGrid filters hidden and absent tools without pruning stored brand-specific refs', () => {
  const layout: ToolLauncherLayoutV1 = {
    order: [
      { kind: 'group', id: 'g-suse' },
      { kind: 'group', id: 'g-mixed' },
      { kind: 'item', ref: 'suse-only-badge' },
      { kind: 'item', ref: 'chart-creator' },
      { kind: 'item', ref: 'hidden-tool' },
    ],
    groups: [
      {
        id: 'g-suse',
        name: 'Brand Only',
        items: ['suse-deck', 'suse-card'],
        createdAt: 't0',
        updatedAt: 't0',
      },
      {
        id: 'g-mixed',
        name: 'Shared',
        items: ['suse-poster', 'qr-code', 'hidden-in-group'],
        createdAt: 't0',
        updatedAt: 't0',
      },
    ],
  };
  const snapshot = structuredClone(layout);

  const resolved = resolveLauncherGrid(
    layout,
    ['qr-code', 'chart-creator', 'hidden-tool', 'hidden-in-group', 'street-map', 'new-tool'],
    new Set(['hidden-tool', 'hidden-in-group']),
  );

  // g-suse has 0 visible items so it collapses; g-mixed shows only qr-code; newly shipped tools append in catalog order.
  assert.deepEqual(
    resolved.map((slot) =>
      slot.kind === 'item'
        ? { kind: 'item', ref: slot.ref }
        : { kind: 'group', id: slot.group.id, visibleItems: slot.visibleItems },
    ),
    [
      { kind: 'group', id: 'g-mixed', visibleItems: ['qr-code'] },
      { kind: 'item', ref: 'chart-creator' },
      { kind: 'item', ref: 'street-map' },
      { kind: 'item', ref: 'new-tool' },
    ],
  );
  // Stored layout is untouched and still holds all SUSE-only entries.
  assert.deepEqual(layout, snapshot);
});

test('reorderLauncherSlot seeds from availableRefs when empty and respects visible indices around absent brand tools', () => {
  const available = ['qr-code', 'chart-creator', 'street-map', 'filter'];

  // Starting from undefined layout.
  const seededMove = reorderLauncherSlot(undefined, available, 'filter', 1);
  assert.deepEqual(
    seededMove.order.map((s) => launcherSlotKey(s)),
    ['item:qr-code', 'item:filter', 'item:chart-creator', 'item:street-map'],
  );

  // Layout holding an absent brand tool between visible slots.
  const withAbsent: ToolLauncherLayoutV1 = {
    order: [
      { kind: 'item', ref: 'qr-code' },
      { kind: 'item', ref: 'suse-only-tool' },
      { kind: 'item', ref: 'chart-creator' },
      { kind: 'item', ref: 'street-map' },
    ],
    groups: [],
  };
  const activeCatalog = ['qr-code', 'chart-creator', 'street-map'];
  const movedAcrossAbsent = reorderLauncherSlot(withAbsent, activeCatalog, 'qr-code', 1);
  assert.deepEqual(
    resolveLauncherGrid(movedAcrossAbsent, activeCatalog).map((s) => (s.kind === 'item' ? s.ref : s.group.id)),
    ['chart-creator', 'qr-code', 'street-map'],
  );
  // The absent brand tool is still preserved in stored order.
  assert.ok(movedAcrossAbsent.order.some((s) => s.kind === 'item' && s.ref === 'suse-only-tool'));
});

test('createLauncherGroup, addItemToLauncherGroup, reorderWithinLauncherGroup, rename, remove, and auto-dissolve', () => {
  const catalog = ['a', 'b', 'c', 'd'];
  let layout = createLauncherGroup(undefined, catalog, 'a', 'b', {
    id: 'g1',
    name: 'Pair',
    now: '2026-12-08T10:00:00.000Z',
  });

  // Placed at b's top-level slot (before c and d), containing [b, a].
  assert.deepEqual(layout.order, [
    { kind: 'group', id: 'g1' },
    { kind: 'item', ref: 'c' },
    { kind: 'item', ref: 'd' },
  ]);
  assert.deepEqual(layout.groups[0]?.items, ['b', 'a']);
  assert.equal(findItemGroupId(layout, 'a'), 'g1');
  assert.equal(findItemGroupId(layout, 'c'), null);

  // Add item c at index 1 inside g1.
  layout = addItemToLauncherGroup(layout, catalog, 'c', 'g1', 1, '2026-12-08T10:01:00.000Z');
  assert.deepEqual(layout.groups[0]?.items, ['b', 'c', 'a']);
  assert.deepEqual(layout.order, [
    { kind: 'group', id: 'g1' },
    { kind: 'item', ref: 'd' },
  ]);

  // Reorder inside g1.
  layout = reorderWithinLauncherGroup(layout, 'g1', 2, 0, '2026-12-08T10:02:00.000Z');
  assert.deepEqual(layout.groups[0]?.items, ['a', 'b', 'c']);
  assert.equal(layout.groups[0]?.updatedAt, '2026-12-08T10:02:00.000Z');

  // Rename and accent update, then clear color.
  layout = renameLauncherGroup(
    layout,
    'g1',
    'Essentials',
    { color: '#118866', emoji: '✨' },
    '2026-12-08T10:03:00.000Z',
  );
  assert.equal(layout.groups[0]?.name, 'Essentials');
  assert.equal(layout.groups[0]?.color, '#118866');
  assert.equal(layout.groups[0]?.emoji, '✨');
  layout = renameLauncherGroup(layout, 'g1', 'Essentials', { color: '' }, '2026-12-08T10:04:00.000Z');
  assert.equal(layout.groups[0]?.color, undefined);
  assert.equal(layout.groups[0]?.emoji, '✨');

  // Remove one item from a 3-item group: group stays alive with 2 items.
  layout = removeItemFromLauncherGroup(layout, catalog, 'b', undefined, '2026-12-08T10:05:00.000Z');
  assert.deepEqual(layout.groups[0]?.items, ['a', 'c']);
  assert.deepEqual(layout.order, [
    { kind: 'group', id: 'g1' },
    { kind: 'item', ref: 'b' },
    { kind: 'item', ref: 'd' },
  ]);

  // Removing a second item leaves 1 item ('a'), so g1 auto-dissolves at its top-level slot!
  layout = removeItemFromLauncherGroup(layout, catalog, 'c', 3, '2026-12-08T10:06:00.000Z');
  assert.deepEqual(layout.groups, []);
  assert.deepEqual(layout.order, [
    { kind: 'item', ref: 'a' },
    { kind: 'item', ref: 'b' },
    { kind: 'item', ref: 'd' },
    { kind: 'item', ref: 'c' },
  ]);
});

test('moving an item out of a 2-item group into another group auto-dissolves the source group', () => {
  const catalog = ['a', 'b', 'c', 'd'];
  let layout = createLauncherGroup(undefined, catalog, 'a', 'b', { id: 'g1', name: 'One', now: 't0' });
  layout = createLauncherGroup(layout, catalog, 'c', 'd', { id: 'g2', name: 'Two', now: 't1' });
  assert.equal(layout.groups.length, 2);

  // Move 'a' from g1 ([b, a]) into g2 ([d, c]): g1 shrinks to 1 item ('b') and dissolves in place.
  layout = addItemToLauncherGroup(layout, catalog, 'a', 'g2', undefined, 't2');
  assert.equal(layout.groups.length, 1);
  assert.equal(layout.groups[0]?.id, 'g2');
  assert.deepEqual(layout.groups[0]?.items, ['d', 'c', 'a']);
  assert.deepEqual(layout.order, [
    { kind: 'item', ref: 'b' },
    { kind: 'group', id: 'g2' },
  ]);
});

test('dissolveLauncherGroup expands all members into the group top-level position', () => {
  const catalog = ['a', 'b', 'c', 'd', 'e'];
  let layout = createLauncherGroup(undefined, catalog, 'c', 'b', { id: 'g1', name: 'Mid', now: 't0' });
  layout = addItemToLauncherGroup(layout, catalog, 'd', 'g1', undefined, 't1');

  const dissolved = dissolveLauncherGroup(layout, 'g1');
  assert.deepEqual(dissolved.groups, []);
  assert.deepEqual(
    dissolved.order.map((s) => (s.kind === 'item' ? s.ref : s.id)),
    ['a', 'b', 'c', 'd', 'e'],
  );
});

test('readLauncherLayout and writeLauncherLayout persist tools and utilities independently on host.profile', async () => {
  let savedCount = 0;
  const record: Profile = { firstname: 'Ada', favourites: ['qr-code'] };
  const host: LauncherProfileHost = {
    profile: {
      async get() {
        return record;
      },
      async set(next) {
        savedCount += 1;
        Object.assign(record, next);
      },
    },
  };

  assert.equal(loadLauncherLayout(record, 'tools'), undefined);
  assert.deepEqual(await readLauncherLayout(host, 'tools'), { order: [], groups: [] });

  const toolsLayout = createLauncherGroup(undefined, ['qr-code', 'street-map'], 'qr-code', 'street-map', {
    id: 'g-tools',
    name: 'Generators',
    now: 't0',
  });
  const utilLayout = reorderLauncherSlot(undefined, ['view:verify', 'view:convert'], 'view:convert', 0);

  await writeLauncherLayout(host, 'tools', toolsLayout);
  await writeLauncherLayout(host, 'utilities', utilLayout);

  assert.equal(savedCount, 2);
  assert.deepEqual(record.favourites, ['qr-code'], 'sibling profile fields remain untouched');
  assert.deepEqual(await readLauncherLayout(host, 'tools'), toolsLayout);
  assert.deepEqual(await readLauncherLayout(host, 'utilities'), utilLayout);

  // Writing an empty layout clears the optional field back to undefined.
  await writeLauncherLayout(host, 'tools', { order: [], groups: [] });
  assert.equal(record.toolLauncher, undefined);
  assert.deepEqual(record.utilityLauncher, utilLayout);
});

test('the default Tools layout holds one group, placed after every other tool', async () => {
  const { DEFAULT_OTHER_GROUP_ID, DEFAULT_OTHER_TOOL_REFS, defaultToolLauncherLayout } = await import('./launcher-store.ts');
  const layout = defaultToolLauncherLayout('Other');
  const available = ['design', 'booth-studio', 'chart', 'captions', 'qr-code'];
  const grid = resolveLauncherGrid(layout, available);
  assert.deepEqual(grid.map(slot => slot.kind === 'item' ? slot.ref : `group:${slot.group.id}`), ['design', 'chart', 'qr-code', `group:${DEFAULT_OTHER_GROUP_ID}`]);
  const group = grid.at(-1);
  assert.ok(group?.kind === 'group');
  assert.deepEqual(group.visibleItems, ['booth-studio', 'captions'], 'only the tools this pack ships, in the listed order');
  assert.equal(group.group.name, 'Other');
  assert.ok(DEFAULT_OTHER_TOOL_REFS.includes('captions'));
  // A pack with none of them shows no group at all.
  assert.deepEqual(resolveLauncherGrid(layout, ['design', 'chart']).map(slot => slot.kind), ['item', 'item']);
  // Once the group is moved off the end it is an ordinary group: new tools go last.
  const moved = { order: [{ kind: 'group' as const, id: DEFAULT_OTHER_GROUP_ID }, { kind: 'item' as const, ref: 'design' }], groups: layout.groups };
  assert.deepEqual(resolveLauncherGrid(moved, available).map(slot => slot.kind === 'item' ? slot.ref : 'group'), ['group', 'design', 'chart', 'qr-code']);
});

test('moving a selection out of a folder keeps its order and releases the remaining card', () => {
  const available = ['one', 'two', 'three', 'four'];
  const { layout, groupId } = createLauncherGroupFromItems(undefined, available, available.slice(0, 3), { name: 'Other' });
  assert.ok(groupId);
  const next = placeLauncherItems(layout, available, ['two', 'one'], {
    anchor: { kind: 'group', id: groupId }, after: true,
  });
  assert.deepEqual(next.groups, []);
  assert.deepEqual(next.order, ['three', 'two', 'one', 'four'].map(ref => ({ kind: 'item', ref })));
  assert.deepEqual(layout.groups[0]?.items, ['one', 'two', 'three']);
});
