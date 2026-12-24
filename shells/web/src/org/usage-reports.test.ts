// SPDX-License-Identifier: MPL-2.0
/**
 * Usage counts for a connected workspace: nothing without one, only labels with one, and
 * nothing to any other address once the workspace is left.
 *
 * Run directly:  node --test shells/web/src/org/usage-reports.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://work.test/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location as unknown as Location;
globalThis.localStorage = dom.window.localStorage;
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => { cb(0); return 0; }) as typeof requestAnimationFrame;

interface Sent { url: string; keepalive?: boolean; events: Array<{ event: string; at: string; attrs: Record<string, string> }> }
let sent: Sent[] = [];
let status = 202;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  sent.push({ url: String(input), keepalive: init?.keepalive, ...JSON.parse(String(init?.body)) });
  return new Response('{}', { status, headers: { 'content-type': 'application/json' } });
}) as typeof fetch;

const { startUsageReports, wantsUsage, USAGE_PATH } = await import('./usage-reports.ts');
const { noteUsage, noteToolView, noteAssetUsage, noteBatchExport, usageReported } = await import('../lib/usage-events.ts');
const { mountUsageSettings } = await import('./usage-settings.ts');
const { _setBaseForTests } = await import('../lib/instance.ts');

const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
let visibility = 'visible';
Object.defineProperty(document, 'visibilityState', { get: () => visibility });
const show = (state: 'visible' | 'hidden'): void => { visibility = state; document.dispatchEvent(new dom.window.Event('visibilitychange')); };
const flush = async (): Promise<Sent['events']> => { show('hidden'); await settle(); show('visible'); return sent.flatMap(s => s.events); };
const fresh = (): void => {
  sent = []; status = 202; visibility = 'visible'; noteToolView(null); _setBaseForTests('');
  (window as unknown as Record<string, unknown>).__toolIndex = { tools: [{ id: 'qr-code' }] };
};

test('with no workspace, nothing is kept or sent', async () => {
  fresh();
  noteToolView('qr-code');
  noteUsage({ event: 'render.export', attrs: { toolId: 'qr-code', format: 'png', destination: 'download' } });
  assert.equal(usageReported(), false);
  await flush();
  assert.deepEqual(sent, []);
});

test('only a level that asks for counts turns them on', () => {
  for (const level of ['aggregate', 'standard']) assert.equal(wantsUsage({ level }), true, level);
  for (const telemetry of [null, undefined, {}, { level: 'off' }, { level: 'everything' }]) assert.equal(wantsUsage(telemetry), false);
});

test('a connected workspace gets labels for what was used, at its own address', async () => {
  fresh();
  noteToolView('qr-code');
  const stop = startUsageReports();
  assert.equal(usageReported(), true);
  noteUsage({ event: 'render.export', attrs: { toolId: 'qr-code', format: 'PNG', destination: 'download' } });
  noteBatchExport(['Secret client name.pdf', 'Secretclient']);
  noteAssetUsage('direct', { id: 'lolly/logo/main' });
  const events = await flush();
  stop();
  assert.ok(sent.every(s => s.url === USAGE_PATH));
  assert.equal(sent.at(-1)?.keepalive, true, 'the batch outlives a page that is closing');
  assert.deepEqual(events.map(e => [e.event, e.attrs]).filter(([name]) => name !== 'app.boot'), [
    ['tool.open', { toolId: 'qr-code' }],
    ['render.export', { toolId: 'qr-code', format: 'png', destination: 'download' }],
    ['render.export', { format: 'pdf', destination: 'batch' }],
    ['catalog.asset-download', { assetId: 'lolly/logo/main', via: 'direct' }],
  ]);
  assert.ok(!JSON.stringify(sent).includes('Secret'));
  assert.equal(usageReported(), false, 'stopping removes the reporter');
});

test('a tool installed on this device is counted with no id', async () => {
  fresh();
  const stop = startUsageReports();
  noteToolView('my-private-tool');
  const events = await flush();
  stop();
  assert.deepEqual(events.find(e => e.event === 'tool.open')?.attrs, {});
  assert.ok(!JSON.stringify(sent).includes('my-private-tool'));
});

test('uploads, team files and anything made on the device are never counted as assets', async () => {
  fresh();
  const stop = startUsageReports();
  for (const ref of [{ id: 'user/abc' }, { id: 'baked/xyz' }, { id: 'capture:https://intranet.test/salaries' }, { id: 'compose:qr-code?url=x' },
    { id: 'data:image/png;base64,AA' }, { id: 'lolly/a', meta: { projectId: 'p1' } }, { id: 'lolly/a', meta: { projectFileId: 'f1' } }]) {
    for (const how of ['use', 'direct', 'zip'] as const) noteAssetUsage(how, ref);
  }
  const events = await flush();
  stop();
  assert.deepEqual(events.map(e => e.event), ['app.boot']);
});

test('leaving the workspace drops what is waiting instead of sending it elsewhere', async () => {
  fresh();
  _setBaseForTests('https://acme.test');
  const stop = startUsageReports();
  noteToolView('qr-code');
  _setBaseForTests('');
  await flush();
  noteToolView('qr-code');
  await flush();
  stop();
  assert.deepEqual(sent, []);
  assert.equal(usageReported(), false);
});

test('a refusal ends the counts, and one busy answer does not', async () => {
  fresh();
  let stop = startUsageReports();
  status = 503;
  await flush();
  assert.equal(usageReported(), true);
  stop();
  fresh();
  stop = startUsageReports();
  status = 401;
  await flush();
  assert.equal(usageReported(), false);
  noteToolView('qr-code');
  await flush();
  assert.equal(sent.length, 1);
  stop();
});

test('time counts only while on screen, and a glance is not a stretch', async () => {
  fresh();
  const now = Date.now;
  let clock = 1_000_000_000_000;
  Date.now = () => clock;
  try {
    const stop = startUsageReports();
    noteToolView('qr-code');
    clock += 90_000;
    show('hidden');
    clock += 3_600_000;
    show('visible');
    clock += 2_000;
    show('hidden');
    await settle();
    stop();
  } finally { Date.now = now; }
  const events = sent.flatMap(s => s.events);
  assert.deepEqual(events.filter(e => e.event.startsWith('session.')).map(e => [e.event, e.attrs]), [
    ['session.tool', { toolId: 'qr-code', seconds: '90' }], ['session.shell', { shell: 'web', seconds: '90' }],
  ]);
});

test('the settings card asks for the name only where the workspace leaves that to the person', async () => {
  fresh();
  const mount = (settings: Record<string, unknown>): HTMLElement => {
    const into = document.createElement('div');
    document.body.append(into);
    mountUsageSettings(into, { workspace: 'Acme', saved() {}, ...settings });
    return into;
  };
  const aggregate = mount({ level: 'aggregate', attribution: 'opt-in' });
  assert.match(aggregate.textContent ?? '', /Acme receives counts of the tools you use/);
  assert.equal(aggregate.querySelector('input'), null);
  const named = mount({ level: 'standard', attribution: 'default' });
  assert.match(named.textContent ?? '', /Your name is included\. Acme chose this for everyone\./);
  assert.equal(named.querySelector('input'), null);

  const saved: boolean[] = [];
  const asked = mount({ level: 'standard', attribution: 'opt-in', consented: false, saved: (v: boolean) => saved.push(v) });
  const input = asked.querySelector('input')!;
  assert.equal(input.checked, false, 'off until the person turns it on');
  input.checked = true;
  input.dispatchEvent(new dom.window.Event('change'));
  await settle();
  assert.deepEqual(saved, [true]);
  assert.equal(sent.at(-1)?.url, '/api/v1/telemetry/consent');
  status = 500;
  input.checked = false;
  input.dispatchEvent(new dom.window.Event('change'));
  await settle();
  assert.equal(input.checked, true, 'a choice that was not stored goes back');
  assert.match(asked.querySelector('[role="status"]')?.textContent ?? '', /not saved/);
  assert.deepEqual(saved, [true]);
});
