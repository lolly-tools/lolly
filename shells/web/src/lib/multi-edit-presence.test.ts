// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MULTI_EDIT_PRESENCE_TTL_MS,
  createMultiEditPresence,
  type PresenceChannelLike,
  type SavedNotice,
} from './multi-edit-presence.ts';

function makeFakeBus() {
  const listeners = new Set<(ev: { data: unknown }) => void>();
  const makeChannel = (): PresenceChannelLike => {
    const mine = new Set<(ev: { data: unknown }) => void>();
    return {
      postMessage(msg) {
        for (const fn of listeners) {
          if (!mine.has(fn)) fn({ data: msg });
        }
      },
      addEventListener(_type, fn) {
        mine.add(fn);
        listeners.add(fn);
      },
      removeEventListener(_type, fn) {
        mine.delete(fn);
        listeners.delete(fn);
      },
      close() {
        for (const fn of mine) listeners.delete(fn);
        mine.clear();
      },
    };
  };
  return makeChannel;
}

test('two tabs editing overlapping sessions exchange active slot, field focus, and dirty conflicts', () => {
  const makeChannel = makeFakeBus();
  let clock = 1000;
  const tabA = createMultiEditPresence({
    clientId: 'tab-a',
    name: 'Priya Patel',
    projectId: 'proj-1',
    slots: ['card:1', 'card:2'],
    now: () => clock,
    channel: makeChannel(),
  });
  const tabB = createMultiEditPresence({
    clientId: 'tab-b',
    name: 'Sam Lee',
    projectId: 'proj-1',
    slots: ['card:2', 'card:3'],
    now: () => clock,
    channel: makeChannel(),
  });

  const savedNotices: SavedNotice[] = [];
  tabB.subscribeSaved(n => savedNotices.push(n));

  tabA.setLocal({ activeSlot: 'card:2', activeField: 'headline', dirtySlots: ['card:2'] });
  assert.equal(tabB.peers().length, 1);
  assert.equal(tabB.peersOnSlot('card:2')[0]?.name, 'Priya Patel');
  assert.equal(tabB.peersOnField('card:2', 'headline')[0]?.clientId, 'tab-a');
  assert.equal(tabB.conflictingPeers('card:2')[0]?.name, 'Priya Patel');
  assert.deepEqual(tabB.conflictingPeers('card:3'), []);

  tabA.notifySaved('card:2');
  assert.equal(savedNotices.length, 1);
  assert.equal(savedNotices[0]?.slot, 'card:2');
  assert.equal(savedNotices[0]?.name, 'Priya Patel');

  // Unrelated slot saves are ignored.
  tabA.notifySaved('card:999');
  assert.equal(savedNotices.length, 1);

  // TTL expiry drops silent peers.
  clock += MULTI_EDIT_PRESENCE_TTL_MS + 1;
  assert.equal(tabB.prune(), true);
  assert.equal(tabB.peers().length, 0);

  tabA.destroy();
  tabB.destroy();
});

test('leave frame removes peer immediately', () => {
  const makeChannel = makeFakeBus();
  const tabA = createMultiEditPresence({
    clientId: 'tab-a',
    name: 'Alex',
    slots: ['s1'],
    channel: makeChannel(),
  });
  const tabB = createMultiEditPresence({
    clientId: 'tab-b',
    name: 'Jamie',
    slots: ['s1'],
    channel: makeChannel(),
  });
  tabA.setLocal({ activeSlot: 's1' });
  assert.equal(tabB.peers().length, 1);
  tabA.destroy();
  assert.equal(tabB.peers().length, 0);
  tabB.destroy();
});

test('a peer colour that is not a plain hex value falls back to the palette', () => {
  const makeChannel = makeFakeBus();
  const mine = createMultiEditPresence({ clientId: 'me', name: 'Me', slots: ['s1'], channel: makeChannel() });
  const palette = /^#[0-9a-f]{6}$/i;
  for (const [clientId, color, kept] of [['ok', '#12ab9F', true], ['odd', 'url(https://example.org/x)', false], ['name', 'red', false]] as const) {
    const peer = createMultiEditPresence({ clientId, name: clientId, slots: ['s1'], color, channel: makeChannel() });
    peer.announce();
    const seen = mine.peers().find(entry => entry.clientId === clientId)!;
    assert.match(seen.color, palette);
    assert.equal(seen.color === color, kept);
    peer.destroy();
  }
  mine.destroy();
});
