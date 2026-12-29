// SPDX-License-Identifier: MPL-2.0
/**
 * lib/icloud-sync.ts against a stand-in for the app's icloud_* commands
 * (shells/tauri-mobile/src-tauri/src/icloud.rs), with the framing and the condition
 * headers that file reads. The suite every sync store passes runs here too.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { icloudAccount, icloudReady, icloudState, icloudSyncRemote, readFrame } from './icloud-sync.ts';
import { SyncConflictError } from './sync-remote.ts';
import { runSyncRemoteConformance } from './sync-remote-conformance.ts';
import { availableSyncProviders, currentSyncConfig, readICloud, resetSyncServiceForTests, startSync } from './sync-service.ts';
import { resetSyncConfigForTests, saveSyncConfig } from './sync-config.ts';

const page = globalThis as unknown as Record<string, unknown>;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'iPhone', maxTouchPoints: 5 } });

interface Row { rev: string; updatedAt: number; bytes: Uint8Array }
let rows = new Map<string, Row>(), seq = 0, status = 'ready', fault = '', account = '_one';
const metaOf = (row: Row) => ({ rev: row.rev, updatedAt: row.updatedAt, size: row.bytes.length });

function app(): void {
  rows = new Map(); seq = 0; status = 'ready'; fault = ''; account = '_one';
  const internals = { invoke: async (cmd: string, args: unknown, options?: { headers: Record<string, string> }): Promise<unknown> => {
    if (cmd === 'icloud_status') return status;
    if (cmd === 'icloud_account') return account;
    // The app rejects with a plain string.
    if (fault) return Promise.reject(fault);
    if (cmd === 'icloud_put') {
      assert.ok(args instanceof Uint8Array, 'the bytes are the body, not a list of numbers');
      const path = decodeURIComponent(options!.headers['x-path']!), when = options!.headers['x-if-rev'], old = rows.get(path);
      if (when !== undefined && when !== (old?.rev ?? '')) return Promise.reject('conflict');
      const row = { rev: `k${++seq}`, updatedAt: 1_700_000_000_000 + seq, bytes: args.slice() };
      rows.set(path, row);
      return metaOf(row);
    }
    const { path } = args as { path: string }, row = rows.get(path);
    if (cmd === 'icloud_remove') { rows.delete(path); return null; }
    if (cmd === 'icloud_head') return row ? metaOf(row) : null;
    if (!row) return new ArrayBuffer(0);
    const head = new TextEncoder().encode(JSON.stringify(metaOf(row)));
    const out = new Uint8Array(4 + head.length + row.bytes.length);
    new DataView(out.buffer).setUint32(0, head.length);
    out.set(head, 4); out.set(row.bytes, 4 + head.length);
    return out.buffer;
  } };
  page.__TAURI_INTERNALS__ = internals;
  page.window = { __TAURI_INTERNALS__: internals };
}
afterEach(() => { delete page.__TAURI_INTERNALS__; delete page.window; });

runSyncRemoteConformance('iCloud', (path) => icloudSyncRemote(path), { preconditions: 'store', setup: app });

test('a browser, and an app without iCloud, answer unsupported', async () => {
  assert.equal(await icloudState(), 'unsupported');
  app(); status = 'something new';
  assert.equal(await icloudState(), 'unsupported');
  status = 'ready';
  assert.equal(await icloudState(), 'ready');
  assert.equal(icloudReady(), true);
  status = 'signed-out';
  assert.equal(await icloudState(), 'signed-out');
  assert.equal(await icloudSyncRemote().canSyncSilently!(), false, 'no automatic sync while signed out');
});

test('another Apple Account is another place: what was synced under the first one is no history for it', async () => {
  resetSyncConfigForTests(); resetSyncServiceForTests();
  assert.equal(await icloudAccount(), '', 'a browser has none');
  app();
  await startSync('icloud');
  await saveSyncConfig({ lastSyncedRev: 'k1', dirty: false });
  assert.equal((await currentSyncConfig()).lastSyncedRev, 'k1');
  account = '';                                          // the app could not say
  assert.equal((await currentSyncConfig()).lastSyncedRev, 'k1', 'not knowing is not a change');
  account = '_two';
  const cfg = await currentSyncConfig();
  assert.equal(cfg.lastSyncedRev, null);
  assert.equal(cfg.dirty, true);
  resetSyncConfigForTests(); resetSyncServiceForTests();
});

test('each refusal is said in words, and only a changed copy is a conflict', async () => {
  app();
  const remote = icloudSyncRemote();
  for (const [word, said] of [['full', /storage is full/], ['offline', /online/], ['signed-out', /Sign in to iCloud/], ['whatever', /could not finish/]] as const) {
    fault = word;
    await assert.rejects(() => remote.put(new Uint8Array(1)), (error: unknown) => error instanceof Error && !(error instanceof SyncConflictError) && said.test(error.message));
  }
  fault = 'conflict';
  await assert.rejects(() => remote.put(new Uint8Array(1), { ifRev: 'k1' }), SyncConflictError);
});

test('an empty frame is nothing stored', () => { assert.equal(readFrame(new ArrayBuffer(0)), null); });

test('sync offers iCloud only while the app says iCloud is ready', async () => {
  const offered = async () => { const state = await readICloud(); return { state, listed: availableSyncProviders().some((p) => p.kind === 'icloud') }; };
  assert.deepEqual(await offered(), { state: 'unsupported', listed: false }, 'a browser is not asked');
  app();
  assert.deepEqual(await offered(), { state: 'ready', listed: true });
  for (const answer of ['signed-out', 'unavailable'] as const) {
    status = answer;
    assert.deepEqual(await offered(), { state: answer, listed: false });
  }
  status = 'an app without the entitlement';
  assert.deepEqual(await offered(), { state: 'unsupported', listed: false });
});
