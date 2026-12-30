// SPDX-License-Identifier: MPL-2.0
/**
 * lib/sync-service.ts (plans/138 Tier D): the person-facing rules over the engine,
 * run against in-memory stores. A new device never overwrites an existing copy by
 * itself; a device with its own changes is never replaced without a choice; every
 * apply leaves an undo copy; restore makes the device and the store match an
 * earlier copy; a local change marks the device as waiting.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { MemoryRemote } from './sync-remote.ts';
import {
  syncNow, applyNewer, joinBringHere, keepThisDevice, listRestorePoints, restoreFrom,
  existingCopyForFirstJoin, initSyncAutoPush, markSyncDirty, startSync, saveSyncPassphrase, syncHealth,
  setSyncRemoteForTests, resetSyncServiceForTests, type SyncSlot,
} from './sync-service.ts';
import {
  chooseSyncHome, countLocalChange, getSyncConfig, saveSyncConfig, getSyncBase, saveSyncBase, resetSyncConfigForTests,
} from './sync-config.ts';
import { importSnapshotFile } from './sync-engine.ts';
import { resetConnectionsForTests, saveConnection } from './provider-connections.ts';
import type { BackupIds } from '../data-transfer.ts';
import { resetSyncChangesForTests } from './sync-changes.ts';

function makeHost(sessions: Record<string, unknown> = {}, profile: Record<string, unknown> = {}) {
  const sess = new Map<string, unknown>(Object.entries(sessions));
  const store = new Map<string, string>();
  const me = { value: profile };
  const host = {
    profile: { async get() { return me.value; }, async set(p: Record<string, unknown>) { me.value = p; } },
    state: {
      async list() { return [...sess.keys()].map((slot) => ({ slot })); },
      async load(slot: string) { return sess.get(slot) ?? null; },
      async save(slot: string, data: unknown) { sess.set(slot, data); },
      async delete(slot: string) { sess.delete(slot); },
    },
    assets: {
      async _exportUserAssets() { return []; },
      async _importUserAsset() {},
      async _listUserAssets() { return []; },
      async _deleteUserAsset() {},
    },
    log() {},
  };
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  return { deps: { host: host as never, storage }, sess, keys: () => [...sess.keys()].sort(), profile: () => me.value };
}

/** One in-memory store per path, shared by every "device" in a test. */
function memoryStores(kind = 'mem'): Map<string, MemoryRemote> {
  const stores = new Map<string, MemoryRemote>();
  let tick = 0;
  // Each write gets a later timestamp on a fixed day, so daily copies stay on one slot.
  const now = () => new Date(Date.UTC(2026, 8, 16, 8, 0, tick++)).toISOString();
  setSyncRemoteForTests(kind, (path) => {
    const key = path ?? 'snapshot';
    if (!stores.has(key)) stores.set(key, new MemoryRemote(now));
    return stores.get(key)!;
  });
  return stores;
}

/** Everything one device keeps locally about sync. */
interface DeviceSync { cfg: Awaited<ReturnType<typeof getSyncConfig>>; base: BackupIds | null }

async function current(): Promise<DeviceSync> {
  return { cfg: await getSyncConfig(), base: await getSyncBase() };
}

/** Switch "devices": each device has its own device-local sync settings. */
async function asDevice(device: DeviceSync | null): Promise<void> {
  resetSyncConfigForTests();
  resetSyncServiceForTests();
  if (!device) { await saveSyncConfig({ enabled: true, providerKind: 'mem' }); return; }
  await saveSyncConfig(device.cfg);
  if (device.base) await saveSyncBase(device.base);
}

/** The path of this device's own safety copy. */
const ownCopy = async (slot: SyncSlot): Promise<string> => `lolly-backup/${slot}-${(await getSyncConfig()).deviceId}.lolly`;

/** What a stored copy holds: the sessions of a new device that opens the copy. */
async function sessionsIn(stores: Map<string, MemoryRemote>, path: string, passphrase?: string): Promise<Record<string, unknown>> {
  const stored = await stores.get(path)?.get();
  assert.ok(stored, `there is a copy at ${path}`);
  const reader = makeHost();
  await importSnapshotFile(reader.deps, stored.bytes, { passphrase });
  return Object.fromEntries(reader.sess);
}

/** Run `during` once, inside the next write to one store, before the bytes land. */
function duringNextPut(remote: MemoryRemote, during: () => Promise<unknown>): void {
  const put = remote.put.bind(remote);
  remote.put = async (bytes, opts) => { remote.put = put; await during(); return put(bytes, opts); };
}

/** A phone in step with a laptop through `mem`, and each device's own settings. */
async function twoDevicesInStep(sessions: Record<string, unknown> = { a: { v: 1 } }) {
  const stores = memoryStores();
  const laptop = makeHost(sessions);
  await syncNow(laptop.deps);
  const laptopSettings = await current();
  await asDevice(null);
  const phone = makeHost();
  await joinBringHere(phone.deps);
  const phoneSettings = await current();
  await asDevice(laptopSettings);
  await applyNewer(laptop.deps);
  return { stores, laptop, phone, laptopSettings: await current(), phoneSettings };
}

beforeEach(async () => {
  resetSyncChangesForTests();
  resetConnectionsForTests();
  await asDevice(null);
});

test('a new device meets the existing copy as a choice, never an overwrite', async () => {
  const stores = memoryStores();
  const laptop = makeHost({ a: { v: 1 } });
  assert.equal((await syncNow(laptop.deps)).status, 'pushed');
  const laptopSettings = await current();

  await asDevice(null);                                  // the phone
  const phone = makeHost();
  assert.ok(await existingCopyForFirstJoin(), 'the phone is asked first');
  const result = await syncNow(phone.deps);
  assert.equal(result.status, 'conflict');
  const cfg = await getSyncConfig();
  assert.ok(cfg.conflict, 'the conflict is recorded');
  assert.equal(cfg.conflictCount, 1);

  // "Bring it here": the phone gets the laptop's work, then the store gets the union.
  phone.sess.set('p', { phone: true });
  await joinBringHere(phone.deps);
  assert.deepEqual(phone.keys(), ['a', 'p']);
  assert.equal((await getSyncConfig()).conflict, null);

  await asDevice(laptopSettings);
  const check = makeHost();
  await applyNewer(check.deps, { useSynced: true });
  assert.deepEqual(check.keys(), ['a', 'p']);
  assert.ok(stores.get(await ownCopy('before-apply')), 'an undo copy was written');
});

test('a device with its own changes is not replaced without a choice', async () => {
  memoryStores();
  const laptop = makeHost({ a: { v: 1 } });
  await syncNow(laptop.deps);
  const laptopSettings = await current();

  await asDevice(null);
  const phone = makeHost();
  await joinBringHere(phone.deps);
  const phoneSettings = await current();

  // The laptop first takes the phone's join (which pushed), then deletes `a` and adds `b`.
  await asDevice(laptopSettings);
  assert.equal((await syncNow(laptop.deps)).status, 'newer', 'the laptop has not seen the phone’s push, and has nothing of its own');
  assert.equal((await getSyncConfig()).conflict, null, 'that is not a conflict');
  assert.deepEqual(await applyNewer(laptop.deps), { status: 'applied' });
  laptop.sess.delete('a');
  laptop.sess.set('b', { v: 2 });
  await countLocalChange();
  assert.equal((await syncNow(laptop.deps)).status, 'pushed');

  // The phone has an unsynced change: applying is refused and recorded.
  await asDevice({ ...phoneSettings, cfg: { ...phoneSettings.cfg, dirty: true } });
  phone.sess.set('c', { v: 3 });
  assert.deepEqual(await applyNewer(phone.deps), { status: 'conflict' });
  assert.deepEqual(phone.keys(), ['a', 'c']);
  assert.ok((await getSyncConfig()).conflict);

  // The person chooses the synced copy: `a` goes, `b` arrives, `c` (never synced) stays.
  assert.deepEqual(await applyNewer(phone.deps, { useSynced: true }), { status: 'applied' });
  assert.deepEqual(phone.keys(), ['b', 'c']);
  const after = await getSyncConfig();
  assert.equal(after.dirty, false);
  assert.equal(after.conflict, null);
  assert.deepEqual((await getSyncBase())!.sessions, ['b']);
});

test('"Keep this device" replaces the synced copy and clears the conflict', async () => {
  memoryStores();
  await syncNow(makeHost({ a: 1 }).deps);
  await asDevice(null);
  const phone = makeHost({ mine: { v: 1 } });
  assert.equal((await syncNow(phone.deps)).status, 'conflict');
  await keepThisDevice(phone.deps);
  const cfg = await getSyncConfig();
  assert.equal(cfg.conflict, null);
  assert.ok(cfg.lastSyncedRev);

  await asDevice(null);
  const third = makeHost();
  await joinBringHere(third.deps);
  assert.deepEqual(third.keys(), ['mine']);
});

test('restore lists the copies and makes the device and the store match one', async () => {
  memoryStores();
  const laptop = makeHost({ a: { v: 1 } });
  await syncNow(laptop.deps);
  const laptopSettings = await current();

  await asDevice(null);
  const phone = makeHost({ old: { v: 0 } });
  await joinBringHere(phone.deps);                       // writes the before-apply copy (just `old`)
  assert.deepEqual(phone.keys(), ['a', 'old']);

  const points = await listRestorePoints();
  const slots = points.map((p) => p.slot).sort();
  assert.ok(slots.includes('before-apply'));
  assert.ok(slots.includes('day-3'), '16 Sep 2026 is a Wednesday');

  await restoreFrom(phone.deps, 'before-apply');
  assert.deepEqual(phone.keys(), ['old']);

  await asDevice(laptopSettings);
  const check = makeHost();
  await applyNewer(check.deps, { useSynced: true });
  assert.deepEqual(check.keys(), ['old'], 'the restored state is now the synced copy');
});

// plans/277 P7: "Bring it to this device" merges the profile record, so the
// joining device keeps its folders, favourites and templates; the ordinary apply
// that keeps devices in step still takes the synced record.
test('"Bring it to this device" keeps this device’s folders, favourites and templates; a later apply converges', async () => {
  memoryStores();
  const folder = (id: string, ref: string) => ({ id, name: id, parentId: null, items: [{ type: 'session', ref }], createdAt: 'a', updatedAt: 'a' });
  const laptop = makeHost({ a: { v: 1 } }, {
    firstname: 'Ada', favourites: ['chart'], folders: [folder('laptop-folder', 'a')],
    userTemplates: [{ id: 'tpl-laptop' }],
  });
  await syncNow(laptop.deps);
  const laptopSettings = await current();

  await asDevice(null);
  const phone = makeHost({ p: { phone: true } }, {
    firstname: 'Grace', favourites: ['qr-code'], folders: [folder('phone-folder', 'p')],
    userTemplates: [{ id: 'tpl-phone' }],
  });
  await joinBringHere(phone.deps);
  const joined = phone.profile() as Record<string, any>;
  assert.equal(joined.firstname, 'Grace');
  assert.deepEqual(joined.favourites, ['qr-code', 'chart']);
  assert.deepEqual(joined.folders.map((f: { id: string }) => f.id), ['phone-folder', 'laptop-folder']);
  assert.deepEqual(joined.userTemplates.map((t: { id: string }) => t.id), ['tpl-phone', 'tpl-laptop']);

  // The join pushed the union; the laptop's ordinary apply takes that record whole.
  await asDevice(laptopSettings);
  assert.deepEqual(await applyNewer(laptop.deps), { status: 'applied' });
  const applied = laptop.profile() as Record<string, any>;
  assert.equal(applied.firstname, 'Grace', 'keeping devices in step takes the synced record');
  assert.deepEqual(applied.folders.map((f: { id: string }) => f.id), ['phone-folder', 'laptop-folder']);
});

test('"Bring it to this device" keeps this device’s copy of a shared session; Restore still goes back in time', async () => {
  memoryStores();
  await syncNow(makeHost({ doc: { from: 'laptop' } }).deps);
  await asDevice(null);
  const phone = makeHost({ doc: { from: 'phone' } });
  await joinBringHere(phone.deps);                       // no readable times: this device's copy stays
  assert.deepEqual(phone.sess.get('doc'), { from: 'phone' });

  phone.sess.set('doc', { from: 'phone, edited later' });
  await restoreFrom(phone.deps, 'before-apply');         // the copy saved before the join
  assert.deepEqual(phone.sess.get('doc'), { from: 'phone' }, 'a restore replaces newer work on purpose');
});

test('moving sync to a service that holds another device’s copy asks first, and loses nothing here', async () => {
  memoryStores();
  const next = memoryStores('next');
  const laptop = makeHost({ a: { v: 1 } });
  await chooseSyncHome('next');
  await syncNow(laptop.deps);
  const laptopCopy = (await next.get('snapshot')!.head())!;

  // The phone is in step with its own service and has nothing waiting there. The two
  // copies carry the same rev, which a store is free to do: a rev means nothing elsewhere.
  await asDevice(null);
  const phone = makeHost({ p: { v: 1 }, q: { v: 1 } });
  assert.equal((await syncNow(phone.deps)).status, 'pushed');
  const before = await getSyncConfig();
  assert.equal(before.dirty, false);
  assert.equal(before.lastSyncedRev, laptopCopy.rev);

  await chooseSyncHome('next');
  assert.ok(await existingCopyForFirstJoin(), 'the move is a first join');
  assert.equal((await syncNow(phone.deps)).status, 'conflict', 'not a newer copy to apply, and not an upload over that copy');
  assert.deepEqual(await next.get('snapshot')!.head(), laptopCopy, 'the laptop’s copy is untouched');

  await joinBringHere(phone.deps);
  assert.deepEqual(phone.keys(), ['a', 'p', 'q']);
  assert.equal((await getSyncConfig()).conflict, null);
});

test('a first copy that could not be sent stays waiting, and goes when the device is online again', async () => {
  memoryStores();
  const laptop = makeHost({ a: { v: 1 } });
  await syncNow(laptop.deps);
  assert.equal((await getSyncConfig()).dirty, false);

  // The new service cannot be reached when the person turns the switch on.
  await chooseSyncHome('next');
  setSyncRemoteForTests('next', () => {
    const offline = async (): Promise<never> => { throw new Error('offline'); };
    return { kind: 'next', head: offline, get: offline, put: offline };
  });
  await assert.rejects(syncNow(laptop.deps), /offline/);
  const failed = await getSyncConfig();
  assert.equal(failed.lastError, 'offline');
  assert.equal(failed.dirty, true, 'the status can say that changes are waiting');

  const next = memoryStores('next');
  const page = globalThis as unknown as Record<string, unknown>;
  const window = new EventTarget();
  page.window = window;
  try {
    initSyncAutoPush(() => laptop.deps);
    window.dispatchEvent(new Event('online'));
    for (let i = 0; i < 200 && (await getSyncConfig()).dirty; i++) await new Promise((r) => setTimeout(r, 5));
    assert.ok(await next.get('snapshot')?.head(), 'sent with no edit in between');
    const sent = await getSyncConfig();
    assert.equal(sent.dirty, false);
    assert.equal(sent.lastError, null);
  } finally { resetSyncServiceForTests(); delete page.window; }
});

test('a local change marks the device as waiting once sync is wired', async () => {
  memoryStores();
  const host = makeHost();
  initSyncAutoPush(() => host.deps);
  markSyncDirty();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal((await getSyncConfig()).dirty, true);
  resetSyncServiceForTests();
});

// ── What a review of device sync found on 2026-12-30 ────────────────────────────
// Each test plays the steps that lost work, or said something untrue, before the fix.

test('an upload still running when the person moves to another service leaves that service’s record alone', async () => {
  const stores = memoryStores();
  const next = memoryStores('next');
  const laptop = makeHost({ x: { v: 1 } });
  await startSync('next');
  await syncNow(laptop.deps);

  await asDevice(null);
  const phone = makeHost({ one: { v: 1 }, two: { v: 1 } });
  await syncNow(phone.deps);
  await countLocalChange();
  let moved: Promise<unknown> = Promise.resolve();
  duringNextPut(stores.get('snapshot')!, async () => {
    moved = startSync('next');                           // pressed while the upload runs
    await new Promise((r) => setTimeout(r, 10));
    assert.equal((await getSyncConfig()).providerKind, 'mem', 'the move waits for the upload');
  });
  await syncNow(phone.deps);
  await moved;
  const cfg = await getSyncConfig();
  assert.equal(cfg.providerKind, 'next');
  assert.equal(cfg.lastSyncedRev, null, 'nothing was ever synced with the new service');
  assert.equal((await syncNow(phone.deps)).status, 'conflict', 'the copy there is a question, not a newer version');
  assert.deepEqual(phone.keys(), ['one', 'two']);
  assert.deepEqual(Object.keys(await sessionsIn(next, 'snapshot')), ['x']);
});

test('the same service with another account is a first join; the same account again is not', async () => {
  const account = async (name: string) => {
    await saveConnection({ kind: 'dropbox', account: name, persist: true, connectedAt: '2026-09-16T08:00:00Z' });
    return memoryStores('dropbox');
  };
  const other = await account('team@example.org');
  await startSync('dropbox');
  await syncNow(makeHost({ x: { v: 1 } }).deps);

  await asDevice(null);
  const own = await account('ada@example.org');
  await startSync('dropbox');
  const phone = makeHost({ one: { v: 1 } });
  await syncNow(phone.deps);
  await saveSyncConfig({ enabled: false });              // what Disconnect does
  const before = await getSyncConfig();

  setSyncRemoteForTests('dropbox', (path) => own.get(path ?? 'snapshot') ?? new MemoryRemote());
  await saveConnection({ kind: 'dropbox', account: 'ada@example.org', persist: true, connectedAt: '2026-09-17T08:00:00Z' });
  await startSync('dropbox');
  assert.equal((await getSyncConfig()).lastSyncedRev, before.lastSyncedRev, 'the same account keeps its record');
  assert.equal((await syncNow(phone.deps)).status, 'current');

  setSyncRemoteForTests('dropbox', (path) => other.get(path ?? 'snapshot') ?? new MemoryRemote());
  await saveConnection({ kind: 'dropbox', account: 'team@example.org', persist: true, connectedAt: '2026-09-18T08:00:00Z' });
  assert.equal((await syncNow(phone.deps)).status, 'conflict', 'even with no new switch-on');
  assert.deepEqual(phone.keys(), ['one']);
});

test('a record from before places were named keeps its place', async () => {
  memoryStores('dropbox');
  await saveConnection({ kind: 'dropbox', account: 'ada@example.org', persist: true, connectedAt: '2026-09-16T08:00:00Z' });
  await saveSyncConfig({ providerKind: 'dropbox', lastSyncedRev: 'r7', dirty: false });
  await startSync('dropbox');
  const cfg = await getSyncConfig();
  assert.equal(cfg.lastSyncedRev, 'r7', 'an update of Lolly is not a first join');
  assert.ok(cfg.homeId);
});

test('"Keep this device" keeps the copy it replaces, and replaces nothing when that fails', async () => {
  const { stores, laptop, phone, phoneSettings } = await twoDevicesInStep();
  laptop.sess.set('laptop-work', { v: 1 });
  await countLocalChange();
  await syncNow(laptop.deps);

  await asDevice(phoneSettings);
  phone.sess.set('phone-work', { v: 1 });
  await countLocalChange();
  assert.equal((await syncNow(phone.deps)).status, 'conflict');

  const kept = await ownCopy('replaced');
  stores.set(kept, new MemoryRemote());
  duringNextPut(stores.get(kept)!, async () => { throw new Error('storage full'); });
  await assert.rejects(keepThisDevice(phone.deps), /Nothing was replaced.*storage full/);
  assert.ok('laptop-work' in await sessionsIn(stores, 'snapshot'), 'the synced copy is still there');

  assert.equal((await keepThisDevice(phone.deps)).status, 'pushed');
  assert.deepEqual(Object.keys(await sessionsIn(stores, 'snapshot')).sort(), ['a', 'phone-work']);
  assert.deepEqual(Object.keys(await sessionsIn(stores, kept)).sort(), ['a', 'laptop-work']);
  assert.ok((await listRestorePoints()).some((p) => p.slot === 'replaced'), 'and it can be restored');
});

test('"Keep this device" asks again when the synced copy moved on after the question', async () => {
  const { stores, laptop, phone, laptopSettings, phoneSettings } = await twoDevicesInStep();
  const laptopWrites = async (name: string) => { laptop.sess.set(name, { v: 1 }); await countLocalChange(); await syncNow(laptop.deps); };
  await asDevice(laptopSettings);
  await laptopWrites('first');
  const laptopLater = await current();

  await asDevice(phoneSettings);
  phone.sess.set('mine', { v: 1 });
  await countLocalChange();
  await syncNow(phone.deps);
  const phoneAsked = await current();

  await asDevice(laptopLater);
  await laptopWrites('second');
  await asDevice(phoneAsked);
  assert.equal((await keepThisDevice(phone.deps)).status, 'conflict');
  assert.ok('second' in await sessionsIn(stores, 'snapshot'), 'work the person was not told about is not replaced');
  assert.equal(stores.has(await ownCopy('replaced')) && await stores.get(await ownCopy('replaced'))!.head() !== null, false, 'and nothing was kept in its name');
  assert.equal((await getSyncConfig()).conflict!.rev, (await stores.get('snapshot')!.head())!.rev, 'the question now names the copy that is there');
  assert.equal((await keepThisDevice(phone.deps)).status, 'pushed');
});

test('another device’s apply does not overwrite this device’s safety copy', async () => {
  const { stores, laptop, phone, laptopSettings, phoneSettings } = await twoDevicesInStep();
  await asDevice(phoneSettings);
  phone.sess.set('a', { v: 'phone edit' });
  await countLocalChange();
  await applyNewer(phone.deps, { useSynced: true });
  const phoneCopy = await ownCopy('before-apply');
  phone.sess.set('b', { v: 1 });
  await countLocalChange();
  await syncNow(phone.deps);

  await asDevice(laptopSettings);
  assert.deepEqual(await applyNewer(laptop.deps), { status: 'applied' });
  assert.notEqual(await ownCopy('before-apply'), phoneCopy);
  assert.deepEqual((await sessionsIn(stores, phoneCopy)).a, { v: 'phone edit' });
});

test('work done while the safety copy is on its way is never lost', async () => {
  const { stores, laptop, phone, laptopSettings, phoneSettings } = await twoDevicesInStep();
  await asDevice(laptopSettings);
  laptop.sess.set('a', { v: 'laptop' });
  await countLocalChange();
  await syncNow(laptop.deps);

  // A routine apply: the device had nothing of its own when it began, and now it has.
  await asDevice(phoneSettings);
  const type = (v: string) => async () => { phone.sess.set('a', { v }); await countLocalChange(); };
  const own = await ownCopy('before-apply');
  duringNextPut(stores.get(own)!, type('typed'));
  assert.deepEqual(await applyNewer(phone.deps), { status: 'conflict' });
  assert.deepEqual(phone.sess.get('a'), { v: 'typed' }, 'nothing was written over the edit');
  assert.ok((await getSyncConfig()).conflict);

  // The person chose the synced copy: the edit goes, but into the safety copy first.
  duringNextPut(stores.get(own)!, type('typed again'));
  assert.deepEqual(await applyNewer(phone.deps, { useSynced: true }), { status: 'applied' });
  assert.deepEqual(phone.sess.get('a'), { v: 'laptop' });
  assert.deepEqual((await sessionsIn(stores, own)).a, { v: 'typed again' });
});

test('an edit made while an upload runs stays waiting', async () => {
  const { stores, laptop } = await twoDevicesInStep();
  await countLocalChange();
  duringNextPut(stores.get('snapshot')!, async () => { laptop.sess.set('late', { v: 1 }); await countLocalChange(); });
  assert.equal((await syncNow(laptop.deps)).status, 'pushed');
  assert.equal((await getSyncConfig()).dirty, true);
  assert.equal((await syncNow(laptop.deps)).status, 'pushed');
  assert.ok('late' in await sessionsIn(stores, 'snapshot'));
  assert.equal((await getSyncConfig()).dirty, false);
});

test('a restore whose upload fails is done here, and the work it replaced is kept', async () => {
  const { stores, laptop } = await twoDevicesInStep();
  laptop.sess.set('week', { v: 1 });
  await countLocalChange();
  duringNextPut(stores.get('snapshot')!, async () => { throw new Error('No connection'); });
  assert.deepEqual(await restoreFrom(laptop.deps, 'day-3'), { status: 'applied' }, 'the page reloads instead of offering a second restore');
  assert.deepEqual(laptop.keys(), ['a']);
  assert.ok('week' in await sessionsIn(stores, await ownCopy('before-restore')));
  const cfg = await getSyncConfig();
  assert.equal(cfg.dirty, true, 'automatic sync sends it later');
  assert.equal(cfg.lastError, 'No connection');
});

test('a restore that fails part way leaves the copy it was restoring', async () => {
  const { stores, laptop, laptopSettings, phone, phoneSettings } = await twoDevicesInStep();
  await asDevice(phoneSettings);
  phone.sess.set('a', { v: 'mine' });
  await countLocalChange();
  await applyNewer(phone.deps, { useSynced: true });
  const own = await ownCopy('before-apply');
  const host = phone.deps.host as unknown as { state: { save(slot: string, data: unknown): Promise<void> } };
  const save = host.state.save;
  host.state.save = async () => { throw new Error('quota'); };
  await assert.rejects(restoreFrom(phone.deps, 'before-apply'));
  host.state.save = save;
  assert.deepEqual((await sessionsIn(stores, own)).a, { v: 'mine' });
  assert.deepEqual(await restoreFrom(phone.deps, 'before-apply'), { status: 'applied' });
  assert.deepEqual(phone.sess.get('a'), { v: 'mine' });
  assert.ok(laptop && laptopSettings);
});

test('two syncs at once do not meet each other as another device', async () => {
  const { laptop } = await twoDevicesInStep();
  await countLocalChange();
  const both = await Promise.all([syncNow(laptop.deps), syncNow(laptop.deps)]);
  assert.deepEqual(both.map((r) => r.status), ['pushed', 'current']);
  assert.equal((await getSyncConfig()).conflict, null);
});

test('a sync with nothing to send writes nothing', async () => {
  const { stores, laptop } = await twoDevicesInStep();
  const before = await stores.get('snapshot')!.head();
  await saveSyncConfig({ lastError: 'No connection' });
  assert.equal((await syncNow(laptop.deps)).status, 'current');
  assert.deepEqual(await stores.get('snapshot')!.head(), before, 'other devices are not offered a newer copy');
  assert.equal((await getSyncConfig()).lastError, null, 'and an old failure is over');
});

test('a new passphrase sends the copy again, and is no reason to ask on the next device', async () => {
  const { stores, laptop, phone, phoneSettings } = await twoDevicesInStep();
  await saveSyncPassphrase('pw');
  assert.equal((await getSyncConfig()).dirty, false, 'a passphrase is not work');
  assert.equal((await syncNow(laptop.deps)).status, 'pushed');
  assert.ok('a' in await sessionsIn(stores, 'snapshot', 'pw'));
  await assert.rejects(sessionsIn(stores, 'snapshot'), /encrypted/);
  assert.equal((await syncNow(laptop.deps)).status, 'current');

  await asDevice(phoneSettings);
  await assert.rejects(applyNewer(phone.deps), /enter its passphrase/);
  assert.match((await getSyncConfig()).lastError ?? '', /enter its passphrase/, 'the row can say why');
  await saveSyncPassphrase('pw');
  assert.equal((await syncNow(phone.deps)).status, 'newer');
  assert.deepEqual(await applyNewer(phone.deps), { status: 'applied' });
  assert.equal((await syncNow(phone.deps)).status, 'current', 'the copy already opens with this passphrase');
});

test('a plain copy where a passphrase is set names the way out', async () => {
  memoryStores();
  await syncNow(makeHost({ a: { v: 1 } }).deps);
  await asDevice(null);
  await saveSyncPassphrase('pw');
  await assert.rejects(joinBringHere(makeHost().deps), (err: Error) => {
    assert.equal(err.name, 'SnapshotPassphraseError', 'the page opens the passphrase field');
    assert.match(err.message, /not encrypted.*Clear the passphrase/);
    return true;
  });
});

test('a join takes in a copy that another device writes meanwhile', async () => {
  const { stores, laptop, laptopSettings } = await twoDevicesInStep();
  await asDevice(null);
  const tablet = makeHost({ t: { v: 1 } });
  const snapshot = stores.get('snapshot')!;
  const put = snapshot.put.bind(snapshot);
  let once = true;
  snapshot.put = async (bytes, opts) => {
    if (once) {
      once = false;
      // The laptop writes between the tablet's download and its upload.
      const from = makeHost(Object.fromEntries(laptop.sess));
      from.sess.set('between', { v: 1 });
      const { buildSnapshot } = await import('./sync-engine.ts');
      await put((await buildSnapshot(from.deps)).bytes);
    }
    return put(bytes, opts);
  };
  assert.deepEqual(await joinBringHere(tablet.deps), { status: 'applied' });
  assert.deepEqual(tablet.keys(), ['a', 'between', 't']);
  assert.deepEqual(Object.keys(await sessionsIn(stores, 'snapshot')).sort(), ['a', 'between', 't']);
  const cfg = await getSyncConfig();
  assert.equal(cfg.conflict, null);
  assert.equal(cfg.dirty, false);
  assert.ok(laptopSettings);
});

test('a join whose upload fails keeps this device’s work waiting', async () => {
  const { stores } = await twoDevicesInStep();
  await asDevice(null);
  const tablet = makeHost({ t: { v: 1 } });
  duringNextPut(stores.get('snapshot')!, async () => { throw new Error('No connection'); });
  assert.deepEqual(await joinBringHere(tablet.deps), { status: 'applied' });
  assert.deepEqual(tablet.keys(), ['a', 't']);
  assert.equal((await getSyncConfig()).dirty, true);
});

test('a service that cannot be reached does not cost the one that works', async () => {
  const { laptop } = await twoDevicesInStep();
  setSyncRemoteForTests('next', () => {
    const refused = async (): Promise<never> => { throw new Error('Sign-in was cancelled.'); };
    return { kind: 'next', head: refused, get: refused, put: refused };
  });
  const before = await getSyncConfig();
  await assert.rejects(startSync('next'), /cancelled/);
  assert.deepEqual(await getSyncConfig(), before);
  assert.equal((await syncNow(laptop.deps)).status, 'current');
});

test('the health of sync names the one thing that keeps it from running', async () => {
  const { stores } = await twoDevicesInStep();
  const health = async (patch: object) => syncHealth({ ...await getSyncConfig(), ...patch });
  assert.equal(await health({ enabled: false }), 'off');
  assert.equal(await health({}), 'on');
  assert.equal(await health({ lastError: 'No connection' }), 'failed');
  assert.equal(await health({ lastError: 'No connection', conflict: { rev: 'r9', updatedAt: '', size: 0 } }), 'choose');
  setSyncRemoteForTests('mem', () => Object.assign(Object.create(stores.get('snapshot')!), { canSyncSilently: async () => false }));
  assert.equal(await health({}), 'sign-in');
  assert.equal(await health({ providerKind: 'webdav' }), 'sign-in', 'the connection is gone');
});
