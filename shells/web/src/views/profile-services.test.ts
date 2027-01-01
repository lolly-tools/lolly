// SPDX-License-Identifier: MPL-2.0
/**
 * Settings > Connected services, drawn and pressed (views/profile-connections.ts with the
 * sync entry from views/profile-sync.ts). Each service is one row that says everything it
 * does in this copy of Lolly, and a row never offers a button that could only fail. Sync
 * runs here against in-memory stores, so a move between services, a first join and a
 * passphrase that is missing are the real flows.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="b"></div></body></html>', { url: 'https://lolly.tools/' });
const g = globalThis as unknown as Record<string, unknown>;
const win = dom.window as unknown as Record<string, unknown>;
for (const key of ['window', 'document', 'location', 'localStorage', 'Element', 'HTMLElement', 'HTMLDialogElement', 'HTMLDetailsElement', 'HTMLInputElement', 'Event', 'KeyboardEvent', 'MouseEvent', 'Node', 'CustomEvent', 'MutationObserver']) {
  g[key] = key === 'window' ? dom.window : win[key];
}
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
g.CSS = { escape: (s: string) => s };
g.requestAnimationFrame = (fn: () => void) => setTimeout(fn, 0);
dom.window.HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
dom.window.HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new dom.window.Event('close')); };
dom.window.Element.prototype.scrollIntoView = () => {};

/** The site's own policy header; the connector rules read nothing else. */
let policy: string | null = "connect-src 'self'";
g.fetch = async () => { if (policy === null) throw new Error('offline'); return new Response('', { headers: { 'Content-Security-Policy': policy } }); };

const { mountConnectionsBody } = await import('./profile-connections.ts');
const { saveConnection, resetConnectionsForTests } = await import('../lib/provider-connections.ts');
const { getSyncConfig, saveSyncConfig, resetSyncConfigForTests } = await import('../lib/sync-config.ts');
const { setSyncRemoteForTests, resetSyncServiceForTests } = await import('../lib/sync-service.ts');
const { resetSyncChangesForTests } = await import('../lib/sync-changes.ts');
const { MemoryRemote } = await import('../lib/sync-remote.ts');

type Remote = InstanceType<typeof MemoryRemote>;
const body = document.querySelector<HTMLElement>('#b')!;

function makeHost(sessions: Record<string, unknown> = {}) {
  const kept = new Map(Object.entries(sessions));
  let me: Record<string, unknown> = {};
  return {
    kept,
    host: {
      profile: { async get() { return me; }, async set(p: Record<string, unknown>) { me = p; } },
      state: {
        async list() { return [...kept.keys()].map((slot) => ({ slot })); },
        async load(slot: string) { return kept.get(slot) ?? null; },
        async save(slot: string, data: unknown) { kept.set(slot, data); },
        async delete(slot: string) { kept.delete(slot); },
      },
      assets: { async _exportUserAssets() { return []; }, async _importUserAsset() {}, async _listUserAssets() { return []; }, async _deleteUserAsset() {} },
      log() {},
    } as never,
  };
}

/** In-memory stores for one service, one per path. */
function store(kind: string): Map<string, Remote> {
  const paths = new Map<string, Remote>();
  setSyncRemoteForTests(kind, (path) => {
    const key = path ?? 'snapshot';
    if (!paths.has(key)) paths.set(key, new MemoryRemote());
    return paths.get(key)!;
  });
  return paths;
}
const connect = (kind: string, persist = true) => saveConnection({ kind, account: `${kind}@example.org`, scopes: [], persist, connectedAt: '2026-12-30T00:00:00Z' } as never);

async function until(check: () => boolean | Promise<boolean>, what: string): Promise<void> {
  for (let i = 0; i < 600; i++) { if (await check()) return; await new Promise((r) => setTimeout(r, 2)); }
  assert.fail(`timed out waiting for ${what}; the page says: ${[...body.querySelectorAll('[data-sync-status], [role="alert"]')].map((el) => el.textContent?.trim()).filter(Boolean).join(' | ')}`);
}
const row = (kind: string) => body.querySelector<HTMLDetailsElement>(`[data-pconn="${kind}"]`);
const state = (kind: string): string => row(kind)?.querySelector('[data-pconn-state]')?.textContent?.trim() ?? '';
const entry = (kind: string) => body.querySelector<HTMLElement>(`[data-service-sync="${kind}"]`)!;
const toggle = (kind: string) => entry(kind).querySelector<HTMLInputElement>('[data-sync-enabled]')!;
const flip = (kind: string): void => { const input = toggle(kind); input.checked = !input.checked; input.dispatchEvent(new dom.window.Event('change', { bubbles: true })); };
/** This device is in step with an older copy than the one the store holds, and has nothing to send. */
async function behindTheStore(paths: Map<string, Remote>): Promise<void> {
  const { syncNow } = await import('../lib/sync-service.ts');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox' });
  await syncNow({ host: makeHost({ a: { v: 1 } }).host, storage: localStorage });
  await paths.get('snapshot')!.put((await paths.get('snapshot')!.get())!.bytes);
  await saveSyncConfig({ enabled: false });
}
async function answer(act: 'ok' | 'cancel'): Promise<string> {
  await until(() => !!document.querySelector('.modal-msg'), 'a question');
  const said = document.querySelector('.modal-msg')!.closest('dialog, .modal, .modal-overlay')?.textContent ?? '';
  document.querySelector<HTMLElement>(`[data-act="${act}"]`)!.click();
  await until(() => !document.querySelector('.modal-msg'), 'the question to close');
  return said;
}

beforeEach(async () => {
  delete win.__TAURI_INTERNALS__; delete g.__TAURI_INTERNALS__;
  policy = "connect-src 'self'";
  body.innerHTML = '';
  resetConnectionsForTests(); resetSyncConfigForTests(); resetSyncServiceForTests(); resetSyncChangesForTests();
  for (const kind of ['dropbox', 'webdav']) setSyncRemoteForTests(kind, null);
});

test('a connected service says everything it does in its own row', async () => {
  await connect('dropbox');
  let summary = '';
  await mountConnectionsBody(body, makeHost().host, { onSummary: (text) => { summary = text; } });
  assert.equal(summary, 'Dropbox');
  assert.equal(state('dropbox'), 'Connected');
  const text = row('dropbox')!.textContent!;
  for (const said of ['Keep my devices in step', 'Save every export here', 'Send one file, or make a share link', 'Disconnect']) assert.ok(text.includes(said), said);
  assert.equal(body.querySelectorAll('[data-pconn-group]').length, 2, 'Storage and Design apps; no sync section');
  assert.equal(body.querySelector<HTMLDetailsElement>('[data-pconn-group="storage"]')!.open, true, 'storage is open to begin with');
  assert.equal(body.querySelector<HTMLDetailsElement>('[data-pconn-group="design"]')!.open, false);
});

test('a sign-in for one visit offers neither standing use, and one press makes it last', async () => {
  store('dropbox');
  await connect('dropbox', false);
  await mountConnectionsBody(body, makeHost().host);
  assert.equal(body.querySelector('[data-pconn-home]'), null);
  assert.equal(entry('dropbox'), null, 'sync would stop without a word on the next visit');
  assert.match(row('dropbox')!.textContent!, /Both need a connection that lasts longer than this visit/);
  const stay = row('dropbox')!.querySelector<HTMLButtonElement>('[data-pconn-stay]')!;
  assert.equal(stay.textContent, 'Stay connected');
  assert.equal(stay.dataset.pconnConnect, 'dropbox');
  assert.equal(stay.closest('label'), null, 'only the button itself signs in');
});

test('the row says when sync does not run, and names the way on', async () => {
  const paths = store('dropbox');
  await connect('dropbox');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', lastSyncedRev: 'r1', lastSyncedAt: '2026-12-29T00:00:00Z', lastError: 'No connection' });
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  assert.equal(state('dropbox'), 'Not synced');
  assert.match(entry('dropbox').querySelector('[role="alert"]')!.textContent!, /No connection/);

  // The sign-in ended: the button says what the press does.
  await saveSyncConfig({ lastError: null });
  setSyncRemoteForTests('dropbox', () => Object.assign(paths.get('snapshot') ?? new MemoryRemote(), { canSyncSilently: async () => false }));
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  assert.equal(state('dropbox'), 'Sync paused');
  assert.match(entry('dropbox').textContent!, /Sync is paused\. Sign in to Dropbox to continue/);
  assert.equal(entry('dropbox').querySelector('[data-sync-now]')!.textContent, 'Sign in and sync');
});

test('while a sync runs the row says so, and nothing in the row still asks for a sign-in', async () => {
  const paths = store('dropbox');
  await connect('dropbox');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', lastSyncedRev: null });
  let go!: () => void;
  const gate = new Promise<void>((r) => { go = r; });
  setSyncRemoteForTests('dropbox', () => {
    const remote = paths.get('snapshot') ?? new MemoryRemote();
    const head = remote.head.bind(remote);
    return Object.assign(remote, { canSyncSilently: async () => false, head: async () => { await gate; return head(); } });
  });
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  assert.equal(entry('dropbox').hasAttribute('data-sync-busy'), false);
  entry('dropbox').querySelector<HTMLButtonElement>('[data-sync-now]')!.click();
  await until(() => entry('dropbox').hasAttribute('data-sync-busy'), 'the sync to start');
  const line = entry('dropbox').querySelector('[data-sync-status]')!;
  assert.ok(line.querySelector('.lolly-spin'), 'the spin shows beside the words');
  assert.match(state('dropbox'), /^Syncing/, 'the tag agrees');
  assert.match(line.textContent!, /Syncing/);
  assert.ok(line.compareDocumentPosition(entry('dropbox').querySelector('[data-sync-now]')!) & 4, 'above the buttons, not under the passphrase');
  const css = (await import('node:fs')).readFileSync(new URL('../styles/parts/profile.css', import.meta.url), 'utf8');
  assert.match(css, /\[data-sync-busy\] \.pconn-sync-state \{ display: none; \}/);
  go();
  await until(() => !entry('dropbox').hasAttribute('data-sync-busy'), 'the sync to finish');
  assert.match(entry('dropbox').querySelector('.pconn-sync-state')!.textContent!, /Last synced/);
  assert.equal(state('dropbox'), 'Sync paused', 'the tag is the settled state again');
  assert.equal(entry('dropbox').querySelector('.lolly-spin'), null, 'gone when the sync is done');
});

test('a service that cannot be reached leaves sync where it is, and the row says why', async () => {
  const paths = store('dropbox');
  await connect('dropbox'); await connect('webdav');
  setSyncRemoteForTests('webdav', () => { const off = async (): Promise<never> => { throw new Error('No connection to the server'); }; return { kind: 'webdav', head: off, get: off, put: off }; });
  const { host } = makeHost({ a: { v: 1 } });
  await mountConnectionsBody(body, host);
  flip('dropbox');
  await until(async () => !!(await getSyncConfig()).lastSyncedRev && state('dropbox') === 'Sync on', 'sync through Dropbox');
  flip('webdav');
  await answer('ok');
  await until(() => /No connection to the server/.test(entry('webdav').textContent!), 'the reason');
  assert.equal(toggle('webdav').checked, false);
  assert.equal(state('dropbox'), 'Sync on');
  assert.ok(await paths.get('snapshot')!.head());
});

test('a copy that cannot be opened says why on top of an older failure, and opens the passphrase field', async () => {
  store('dropbox');
  await connect('dropbox');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', passphrase: 'pw' });
  const { syncNow } = await import('../lib/sync-service.ts');
  await syncNow({ host: makeHost({ x: { v: 1 } }).host, storage: localStorage });
  resetSyncConfigForTests();
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', lastError: 'No connection' });

  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  entry('dropbox').querySelector<HTMLElement>('[data-sync-now]')!.click();
  await until(() => !!entry('dropbox').querySelector('[data-sync-join="bring"]'), 'the first-join question');
  assert.equal(entry('dropbox').querySelector('[role="alert"]'), null, 'the store answered, so the old failure is over');
  entry('dropbox').querySelector<HTMLElement>('[data-sync-join="bring"]')!.click();
  await until(() => /enter its passphrase/.test(entry('dropbox').querySelector('[data-sync-status]')!.textContent!), 'the reason');
  assert.equal(entry('dropbox').querySelector<HTMLDetailsElement>('[data-sync-pass-fold]')!.open, true);
  assert.equal(document.querySelector('dialog'), null, 'the dialog that holds the page is gone');
});

test('leaving a newer version alone still redraws every row, so the next move is asked about', async () => {
  const paths = store('dropbox'); store('webdav');
  await connect('dropbox'); await connect('webdav');
  await behindTheStore(paths);
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  flip('dropbox');
  assert.match(await answer('cancel'), /Apply the newer version/);
  await until(() => state('dropbox') === 'Sync on', 'the row to say so');
  assert.match(entry('webdav').textContent!, /sync through Dropbox now/);
  flip('webdav');
  assert.match(await answer('cancel'), /through one service at a time/);
  assert.equal((await getSyncConfig()).providerKind, 'dropbox');
});

test('a move away from an open choice says what stays behind', async () => {
  store('dropbox'); store('webdav');
  await connect('dropbox'); await connect('webdav');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', lastSyncedRev: 'r1', conflict: { rev: 'r2', updatedAt: '2026-12-29T00:00:00Z', size: 3 } });
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  assert.equal(state('dropbox'), 'Sync paused');
  flip('webdav');
  assert.match(await answer('cancel'), /Dropbox also holds changes from another device that are not here yet/);
});

const toast = (): string => document.querySelector('.undo-toast-msg')?.textContent ?? '';

test('each visit says once that sync waits: for a choice, or for a sign-in', async () => {
  const { maybeApplyNewerAtBoot } = await import('../lib/sync-service.ts');
  const deps = { host: makeHost({ a: { v: 1 } }).host, storage: localStorage };
  store('dropbox');
  await connect('dropbox');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', lastSyncedRev: 'r1', conflict: { rev: 'r2', updatedAt: '', size: 0 } });
  await maybeApplyNewerAtBoot(deps);
  assert.match(toast(), /changed on another device/);
  document.querySelector('.undo-toast')!.remove();
  await maybeApplyNewerAtBoot(deps);
  assert.equal(toast(), '', 'once a visit');

  resetSyncServiceForTests();                            // the next visit
  await saveSyncConfig({ conflict: null });
  setSyncRemoteForTests('dropbox', () => Object.assign(new MemoryRemote(), { canSyncSilently: async () => false }));
  await maybeApplyNewerAtBoot(deps);
  assert.match(toast(), /Sign in to Dropbox to sync/);
  document.querySelector('.undo-toast')!.remove();
});

test('back online with nothing to send, a newer copy is offered as a line, not a dialog over the work', async () => {
  const { initSyncAutoPush, syncNow } = await import('../lib/sync-service.ts');
  const paths = store('dropbox');
  await connect('dropbox');
  const deps = { host: makeHost({ a: { v: 1 } }).host, storage: localStorage };
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox' });
  await syncNow(deps);
  await paths.get('snapshot')!.put((await paths.get('snapshot')!.get())!.bytes);   // another device
  initSyncAutoPush(() => deps);
  dom.window.dispatchEvent(new dom.window.Event('online'));
  await until(() => /Another device synced newer changes/.test(toast()), 'the offer');
  assert.equal(document.querySelector('dialog'), null);
  document.querySelector<HTMLElement>('.undo-toast-btn')!.click();
  assert.match(await answer('cancel'), /Apply the newer version/);
  document.querySelector('.undo-toast')?.remove();
});

test('the first switch-on sends a copy at once, so the next device finds one', async () => {
  const paths = store('dropbox');
  await connect('dropbox');
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  flip('dropbox');
  await until(() => state('dropbox') === 'Sync on' && !!entry('dropbox').querySelector('[data-sync-now]'), 'sync on');
  await until(async () => !!(await getSyncConfig()).lastSyncedRev, 'a synced copy');
  assert.ok(await paths.get('snapshot')!.head(), 'the store holds the copy');
});

test('moving to another service asks, keeps everything on Cancel, and starts clean on yes', async () => {
  store('dropbox'); const dav = store('webdav');
  await connect('dropbox'); await connect('webdav');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox', lastSyncedRev: 'old', lastSyncedAt: '2026-12-29T00:00:00Z', passphrase: 'kept words' });
  await mountConnectionsBody(body, makeHost({ a: { v: 1 } }).host);
  assert.match(entry('webdav').textContent!, /sync through Dropbox now/);
  assert.equal(entry('webdav').querySelector('[data-sync-pass]'), null, 'one passphrase, shown where sync is');

  flip('webdav');
  assert.match(await answer('cancel'), /through one service at a time/);
  await until(() => !toggle('webdav').checked, 'the switch to go back');
  assert.deepEqual([(await getSyncConfig()).providerKind, (await getSyncConfig()).lastSyncedRev], ['dropbox', 'old']);

  flip('webdav');
  await answer('ok');
  await until(() => state('webdav') === 'Sync on' && state('dropbox') === 'Connected', 'the move');
  await until(async () => !!(await dav.get('snapshot')?.head()), 'a first copy in the new place');
  const cfg = await getSyncConfig();
  assert.equal(cfg.providerKind, 'webdav');
  assert.notEqual(cfg.lastSyncedRev, 'old', 'what was synced to the old place is not taken for the new one');
  assert.equal(cfg.passphrase, 'kept words', 'a move never drops the encryption');
});

test('a service that already holds a copy shows the choice in place, and sync waits', async () => {
  const paths = store('dropbox');
  await connect('dropbox');
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox' });
  const { syncNow } = await import('../lib/sync-service.ts');
  await syncNow({ host: makeHost({ laptop: { v: 1 } }).host, storage: localStorage });
  const held = (await paths.get('snapshot')!.head())!.rev;
  resetSyncConfigForTests();                               // another device
  await saveSyncConfig({ enabled: false, providerKind: '' , lastSyncedRev: null, conflict: null });

  await mountConnectionsBody(body, makeHost({ phone: { v: 2 } }).host);
  flip('dropbox');
  await until(() => !!entry('dropbox').querySelector('[data-sync-join="bring"]'), 'the choice');
  assert.equal(state('dropbox'), 'Sync paused');
  assert.equal(entry('dropbox').querySelector('[data-sync-now]'), null, 'the choice comes first');
  assert.equal((await paths.get('snapshot')!.head())!.rev, held, 'the copy from the other device is untouched');
});

test('disconnecting the service that syncs says so first, and turns sync off', async () => {
  store('webdav'); await connect('webdav');
  await saveSyncConfig({ enabled: true, providerKind: 'webdav' });
  await mountConnectionsBody(body, makeHost().host);
  body.querySelector<HTMLElement>('[data-pconn-disconnect="webdav"]')!.click();
  assert.match(await answer('cancel'), /stops syncing/);
  assert.equal((await getSyncConfig()).enabled, true);
  assert.ok(entry('webdav'), 'still connected');
  body.querySelector<HTMLElement>('[data-pconn-disconnect="webdav"]')!.click();
  await answer('ok');
  await until(async () => !(await getSyncConfig()).enabled && !body.querySelector('[data-pconn-disconnect="webdav"]'), 'sync off and disconnected');
});

test('a sync that lost its sign-in says what brings sync back', async () => {
  await saveSyncConfig({ enabled: true, providerKind: 'dropbox' });
  await mountConnectionsBody(body, makeHost().host, { openSync: true });
  assert.equal(state('dropbox'), 'Sync paused');
  assert.match(row('dropbox')!.textContent!, /syncs through Dropbox\. Connect again to continue/);
  assert.equal(row('dropbox')!.open, true, 'a sync notice opens this row');
  row('dropbox')!.querySelector<HTMLElement>('[data-pconn-sync-off]')!.click();
  await until(async () => !(await getSyncConfig()).enabled && state('dropbox') === 'Set up', 'sync to turn off');
});

test('a waiting sync keeps its row where the site no longer approves its address', async () => {
  await saveSyncConfig({ enabled: true, providerKind: 'webdav' });
  await mountConnectionsBody(body, makeHost().host);
  assert.equal(state('webdav'), 'Sync paused');
  assert.ok(row('webdav')!.querySelector('[data-pconn-sync-off]'), 'sync can still be turned off');
  assert.equal(row('webdav')!.querySelector('input'), null, 'no credentials requested for an unapproved host');
  assert.equal(row('s3'), null);
});

test('a provider link opens its group and shows the next action before a connection exists', async () => {
  await mountConnectionsBody(body, makeHost().host, { service: 'gdrive' });
  assert.equal(state('gdrive'), 'Set up');
  assert.ok(row('gdrive')!.open);
  assert.equal(row('gdrive')!.querySelector('[data-pconn-connect]')?.textContent, 'Sign in with Google Drive');
  assert.equal(row('dropbox')!.open, false);
  await mountConnectionsBody(body, makeHost().host, { service: 'penpot' });
  assert.ok(row('penpot')!.open);
  assert.ok(row('penpot')!.closest<HTMLDetailsElement>('[data-pconn-group]')!.open);
  await mountConnectionsBody(body, makeHost().host, { service: 's3' });
  assert.equal(state('s3'), 'Needs approval');
  assert.equal(row('s3')!.querySelector('input'), null);
  assert.ok(row('s3')!.querySelector('a[href="#/docs/connector-origins"]'));
  await mountConnectionsBody(body, makeHost().host, { service: 'icloud' });
  assert.equal(state('icloud'), 'Unavailable');
  assert.doesNotMatch(row('icloud')!.textContent!, /sign in|save to files/i);
});

test('iCloud keeps file exports separate from sync and checks the device after sign-in', async () => {
  let cloud = 'unsupported';
  win.__TAURI_INTERNALS__ = g.__TAURI_INTERNALS__ = { invoke: async (cmd: string) => cmd === 'icloud_status' ? cloud : null };
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (iPhone)', language: 'en', languages: ['en'], platform: 'iPhone', maxTouchPoints: 5 }, configurable: true });
  try {
    const { host } = makeHost();
    let summary = '';
    await saveSyncConfig({ enabled: true, providerKind: 'icloud' });
    await mountConnectionsBody(body, host, { openSync: true, onSummary: s => { summary = s; } });
    assert.equal(summary, 'None connected');
    assert.ok(row('icloud')!.open);
    assert.equal(state('icloud'), 'Files only');
    assert.match(row('icloud')!.textContent!, /Save to Files/);
    assert.doesNotMatch(row('icloud')!.textContent!, /sign in/i);
    assert.ok(row('icloud')!.querySelector('[data-pconn-sync-off]'));
    assert.equal(row('icloud')!.querySelector('[data-pconn-icloud-check]'), null);
    await saveSyncConfig({ enabled: false });
    cloud = 'signed-out';
    await mountConnectionsBody(body, host, { service: 'icloud' });
    assert.equal(state('icloud'), 'Signed out');
    assert.match(row('icloud')!.textContent!, /Tap Apple Account/);
    const draft = row('dropbox')!.querySelector<HTMLInputElement>('[data-field="clientId"]')!;
    draft.value = 'keep my draft';
    const check = () => row('icloud')!.querySelector<HTMLButtonElement>('[data-pconn-icloud-check]')!.click();
    cloud = 'restricted';
    check();
    await until(() => state('icloud') === 'Restricted', 'managed account restriction');
    assert.match(row('icloud')!.textContent!, /administrator/);
    assert.doesNotMatch(row('icloud')!.textContent!, /sign in|save to files/i);
    cloud = 'unavailable';
    check();
    await until(() => state('icloud') === 'Unavailable', 'a temporary iCloud outage');
    cloud = 'ready';
    check();
    await until(() => state('icloud') === 'Ready' && !!entry('icloud')?.querySelector('[data-sync-enabled]'), 'iCloud ready');
    assert.equal(toggle('icloud').checked, false, 'checking does not enable sync');
    assert.ok(draft.isConnected && draft.value === 'keep my draft');
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
    delete win.__TAURI_INTERNALS__; delete g.__TAURI_INTERNALS__;
  }
});

test('a service this site may not contact is named once, not offered as a form', async () => {
  await mountConnectionsBody(body, makeHost().host);
  assert.equal(row('s3'), null);
  assert.equal(row('webdav'), null);
  assert.match(body.textContent!, /S3 bucket, Nextcloud \/ WebDAV.* need a Lolly that your team sets up/);
});

test('the iPhone app lists iCloud first, and says how an export reaches a service it cannot sign in to', async () => {
  win.__TAURI_INTERNALS__ = g.__TAURI_INTERNALS__ = { invoke: async (cmd: string) => (cmd === 'icloud_status' ? 'ready' : null) };
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X)', language: 'en', languages: ['en'], platform: 'iPhone', maxTouchPoints: 5 }, configurable: true });
  try {
    await mountConnectionsBody(body, makeHost().host);
    assert.equal(body.querySelector('[data-pconn]')!.getAttribute('data-pconn'), 'icloud');
    assert.ok(entry('icloud'), 'iCloud keeps devices in step');
    assert.match(row('icloud')!.textContent!, /does not show in iCloud Drive or Files/);
    assert.match(row('icloud')!.textContent!, /Save to Files/);
    assert.equal(state('gdrive'), 'Through Share');
    assert.match(row('gdrive')!.textContent!, /choose Google Drive in the Share menu/);
    assert.equal(row('gdrive')!.querySelector('button'), null, 'no button that could only fail');
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  }
});
