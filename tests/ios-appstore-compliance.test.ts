// SPDX-License-Identifier: MPL-2.0
import './css-stub.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { parse } from 'yaml';

import type { ToolManifest } from '../engine/src/loader.ts';
import { parseReleaseArgs } from '../scripts/build-release-web.ts';
import { verifyReleaseCatalog } from '../scripts/verify-release-catalog.ts';
import { exportBrandPack, importBrandPack, type BrandTransferHost } from '../shells/web/src/brand-transfer.ts';
import {
  JELLY_FLAG,
  PRIVATE_COLLAB_FLAG,
  flagEnabled,
  flagEnabledSync,
  flagHidden,
  isFlagOn,
  isFlagOnSync,
} from '../shells/web/src/feature-flags.ts';
import type { BeamAssetRecord, BeamPackHost, BeamSessionRow } from '../shells/web/src/lib/beam-pack.ts';
import {
  UnsupportedToolError,
  getInstalledTool,
  installTool,
  installedFetchFile,
  installedToolIds,
  installedToolMetas,
  isToolInstalled,
} from '../shells/web/src/lib/installed-tools.ts';
import {
  _setProfileDbForTests,
  getInstanceBase,
  initInstanceBase,
  instanceFetch,
  instancePath,
  setInstanceBase,
  toolsAreBundled,
} from '../shells/web/src/lib/instance.ts';
import { buildLollyFile, ingestLollyFile, readLollyFile } from '../shells/web/src/lib/lolly-pack.ts';
import { _setIosAppStoreForTests, isIosAppStoreShell } from '../shells/web/src/lib/native-shell.ts';
import {
  _resetPackStoreForTests,
  _setDbForTests,
  getPackMeta,
  importInstancePackParts,
  initPackStore,
  packActive,
} from '../shells/web/src/lib/pack-store.ts';
import { setOrgGovernanceResolver } from '../shells/web/src/org/governance.ts';

const dom = new JSDOM('<!doctype html><html><body><main id="view"></main></body></html>', {
  url: 'https://lolly.tools/',
});
const savedGlobals = new Map<string, PropertyDescriptor | undefined>();
for (const key of [
  'window', 'document', 'HTMLElement', 'Element', 'Node',
  'history', 'location', 'localStorage', 'navigator',
  'CustomEvent', 'Event', 'MutationObserver', 'getComputedStyle',
]) {
  savedGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, {
    configurable: true,
    writable: true,
    value: (dom.window as unknown as Record<string, unknown>)[key],
  });
}
const dialogProto = dom.window.HTMLDialogElement.prototype as unknown as Record<string, unknown>;
globalThis.requestAnimationFrame ??= ((run: FrameRequestCallback) => setTimeout(() => run(0), 0)) as unknown as typeof requestAnimationFrame;
dialogProto.showModal = function showModal(this: { open: boolean }): void { this.open = true; };
dialogProto.close = function close(this: { open: boolean }): void { this.open = false; };

afterEach(() => {
  _setIosAppStoreForTests(null);
  _setProfileDbForTests(null);
  _setDbForTests(null);
  _resetPackStoreForTests();
  setOrgGovernanceResolver(null);
  dom.window.localStorage.clear();
  Reflect.deleteProperty(dom.window as unknown as Record<string, unknown>, '__TAURI_INTERNALS__');
  for (const d of dom.window.document.querySelectorAll('dialog')) d.remove();
});

after(() => {
  for (const [key, desc] of savedGlobals) {
    if (desc) Object.defineProperty(globalThis, key, desc);
    else delete (globalThis as Record<string, unknown>)[key];
  }
  dom.window.close();
});

const { openInstanceSheet } = await import('../shells/web/src/components/instance-sheet.ts');
const { webGpuGate } = await import('../shells/web/src/lib/boot-error.ts');
const { createWebGpuDeviceService } = await import('../shells/web/src/lib/webgpu/device.ts');
const { visibleProfileSections } = await import('../shells/web/src/views/profile/shared.ts');

test('compile-time and CLI release flags detect iOS App Store builds exclusively', async () => {
  const { isIosAppStoreBuild } = await import(new URL('../shells/tauri-shared/vite-embed.mjs', import.meta.url).href);
  assert.equal(isIosAppStoreBuild({}), false);
  assert.equal(isIosAppStoreBuild({ TAURI_ENV_PLATFORM: 'android' }), false);
  assert.equal(isIosAppStoreBuild({ LOLLY_RELEASE_PLATFORM: 'macos' }), false);
  assert.equal(isIosAppStoreBuild({ LOLLY_RELEASE_PLATFORM: 'ios' }), true);
  assert.equal(isIosAppStoreBuild({ TAURI_ENV_PLATFORM: 'ios' }), true);
  assert.equal(isIosAppStoreBuild({ VITE_LOLLY_IOS_APP_STORE: '1' }), true);

  assert.deepEqual(parseReleaseArgs(['tauri-mobile', '--platform=ios']), {
    target: 'tauri-mobile',
    platform: 'ios',
  });
  assert.deepEqual(parseReleaseArgs(['tauri-mobile', '--platform', 'ios']), {
    target: 'tauri-mobile',
    platform: 'ios',
  });
  assert.deepEqual(parseReleaseArgs(['web']), { target: 'web' });
});

const memoryDb = (kv: Map<string, unknown>) => async () => ({
  get: async (_store: string, key: unknown) => kv.get(String(key)),
  put: async (_store: string, val: unknown, key?: unknown) => { const k = String(key ?? ''); kv.set(k, val); return k; },
  delete: async (_store: string, key: unknown) => { kv.delete(String(key)); },
}) as never;

// Guideline 2.5.2 is about downloaded code. A workspace's sign-in, projects, assets and
// design system are data, so the app connects to one; its tool files never come from there.
test('iOS App Store shell connects to a workspace and keeps every tool path on its own bundle', async () => {
  const kv = new Map<string, unknown>([['instance-base', 'https://persisted.example.com']]);
  _setProfileDbForTests(memoryDb(kv));
  _setIosAppStoreForTests(true);
  assert.equal(isIosAppStoreShell(), true);
  assert.equal(toolsAreBundled(), true);

  await initInstanceBase();
  assert.equal(getInstanceBase(), 'https://persisted.example.com', 'the workspace chosen before survives a start');
  await setInstanceBase('Work.example.com/lolly/');
  assert.equal(getInstanceBase(), 'https://work.example.com/lolly');

  for (const path of ['/tools/qr-code/tool.json', '/tools/qr-code@0123456789abcdef/hooks.js', 'tools/qr-code/hooks.js',
    '/catalog/tools/index.json', '/catalog/tools/index.sig.json', '/catalog/previews/covers.json']) {
    assert.equal(instancePath(path), path, `${path} stays on the app`);
  }
  for (const path of ['/api/auth/session', '/api/v1/projects', '/catalog/assets/index.json', '/catalog/fonts/a.ttf', '/toolshed/x']) {
    assert.equal(instancePath(path), `https://work.example.com/lolly${path}`, `${path} is the workspace's`);
  }

  // Elsewhere the connected instance supplies the tools too, as before.
  _setIosAppStoreForTests(false);
  assert.equal(instancePath('/tools/qr-code/tool.json'), 'https://work.example.com/lolly/tools/qr-code/tool.json');
});

test('iOS App Store shell refuses a tool file asked of the workspace by its full address', async () => {
  _setProfileDbForTests(memoryDb(new Map()));
  await setInstanceBase('https://work.example.com/lolly');
  const asked: string[] = [];
  const priorFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => { asked.push(String(input)); return new Response('{}'); }) as typeof fetch;
  try {
    _setIosAppStoreForTests(true);
    await assert.rejects(() => instanceFetch('https://work.example.com/lolly/tools/qr-code/hooks.js'), /Tools come only from this app on iOS/);
    assert.deepEqual(asked, [], 'the request is never made');
    await instanceFetch('https://work.example.com/lolly/catalog/assets/index.json');
    await instanceFetch('https://elsewhere.example.com/tools/photo.png');
    assert.equal(asked.length, 2, 'assets, and other sites, are untouched');
    _setIosAppStoreForTests(false);
    await instanceFetch('https://work.example.com/lolly/tools/qr-code/hooks.js');
    assert.equal(asked.length, 3);
  } finally { globalThis.fetch = priorFetch; }
});

test('a workspace decides which of the app\'s own tools a person gets, and names the rest', async () => {
  const { keepOffered, notInThisApp, offeredTools, rememberOfferedTools, rememberedOfferedTools } = await import('../shells/web/src/lib/workspace-tools.ts');
  const held = [{ id: 'qr-code' }, { id: 'design' }, { id: 'chart' }];
  const offered = offeredTools(JSON.stringify({ tools: [{ id: 'qr-code', name: 'QR Code' }, { id: 'design' }, { id: 'poster', name: 'Poster' }, { id: 'old', listed: false }, { id: 7 }, null] }));
  assert.deepEqual(offered, [{ id: 'qr-code', name: 'QR Code' }, { id: 'design', name: 'design' }, { id: 'poster', name: 'Poster' }]);
  assert.deepEqual(keepOffered(held, offered).map((t) => t.id), ['qr-code', 'design']);
  assert.deepEqual(notInThisApp(held, offered), [{ id: 'poster', name: 'Poster' }]);
  assert.deepEqual(keepOffered(held, null), held, 'no list keeps every tool');
  for (const text of ['', 'null', '{}', '{"tools":{}}']) assert.equal(offeredTools(text), null, text);
  rememberOfferedTools('https://a.example', offered);
  assert.deepEqual(rememberedOfferedTools('https://a.example'), offered);
  assert.equal(rememberedOfferedTools('https://b.example'), null, 'never another workspace\'s list');
  rememberOfferedTools('https://a.example', null);
  assert.equal(rememberedOfferedTools('https://a.example'), null);
});

test('iOS App Store shell blocks executable custom tool and remote instance-pack installs', async () => {
  _setIosAppStoreForTests(true);

  const enc = (s: string) => new TextEncoder().encode(s);
  const manifest = {
    id: 'custom-hooked-tool',
    name: 'Custom Hooked Tool',
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'community',
    inputs: [],
    render: { formats: ['svg'], width: 100, height: 100 },
  } as unknown as ToolManifest;

  await assert.rejects(
    () => installTool({
      manifest,
      trust: 'custom',
      files: {
        'tool.json': enc(JSON.stringify(manifest)),
        'template.html': enc('<svg></svg>'),
        'hooks.js': enc('export function onInit() { return {}; }'),
      },
    }),
    (err: unknown) => err instanceof UnsupportedToolError
      && err.code === 'ios-app-store'
      && /disabled on iOS/i.test(err.message),
  );

  assert.equal(await isToolInstalled('custom-hooked-tool'), false);
  assert.equal((await installedToolIds()).size, 0);
  assert.deepEqual(await installedToolMetas(), []);
  assert.equal(await getInstalledTool('custom-hooked-tool'), null);
  await assert.rejects(() => installedFetchFile('custom-hooked-tool')('custom-hooked-tool/tool.json'), /tool-not-found/);

  let beforeIngestCalled = false;
  let installerCalled = false;
  await assert.rejects(
    () => importInstancePackParts(
      {
        'instance.json': enc(JSON.stringify({ kind: 'instance-pack', name: 'Remote Pack', instance: 'https://example.com' })),
        'tools.json': enc(JSON.stringify({ tools: [{ id: 'custom-hooked-tool' }], files: { 'custom-hooked-tool': ['tool.json'] } })),
        'tools/custom-hooked-tool/tool.json': enc(JSON.stringify(manifest)),
      },
      {
        async installTool() { installerCalled = true; },
        async uninstallTool() {},
      },
      () => { beforeIngestCalled = true; },
    ),
    /Remote tool packs are disabled on iOS\./,
  );
  assert.equal(beforeIngestCalled, false);
  assert.equal(installerCalled, false);

  await initPackStore();
  assert.equal(packActive(), false);
  assert.equal(getPackMeta(), null);
});

test('iOS App Store shell keeps .lolly saved design sessions and user brand/token imports 100% intact', async () => {
  _setIosAppStoreForTests(true);

  // 1. Saved design session (.lolly) round-trip
  const userStore = new Map<string, BeamAssetRecord>();
  const slots = new Map<string, { data: unknown; thumb?: string | null }>();
  const sessionHost: BeamPackHost = {
    state: {
      list: async (): Promise<BeamSessionRow[]> => [...slots.keys()].map((slot) => ({ slot })),
      load: async (slot: string) => slots.get(slot)?.data ?? null,
      save: async (slot: string, data: unknown, thumb?: string | null) => { slots.set(slot, { data, thumb }); },
      delete: async (slot: string) => { slots.delete(slot); },
    },
    assets: {
      _exportUserAssets: async () => [...userStore.values()],
      _uploadUserAsset: async (rec: BeamAssetRecord) => { userStore.set(rec.id, rec); },
      _getUserRecord: async (id: string) => userStore.get(id) ?? null,
      _deleteUserAsset: async (id: string) => { userStore.delete(id); },
    },
  };
  const builtSession = await buildLollyFile({
    toolId: 'qr-code',
    name: 'Event Pass QR',
    session: { __toolId: 'qr-code', __label: 'Event Pass QR', url: 'https://lolly.tools' },
    userAssets: [],
  });
  const parsedSession = await readLollyFile(new Uint8Array(await builtSession.blob.arrayBuffer()));
  const ingested = await ingestLollyFile(parsedSession, sessionHost);
  assert.equal(ingested.toolId, 'qr-code');
  assert.ok(slots.has(ingested.slot), 'saved design session lands in device state on iOS');

  // 2. Design tokens / brand pack (.lolly without instance.json) round-trip
  const makeBrandHost = (): BrandTransferHost & { store: Map<string, Record<string, unknown>> } => {
    const store = new Map<string, Record<string, unknown>>();
    return {
      store,
      assets: {
        async _uploadUserAsset(record: Record<string, unknown>) { store.set(String(record.id), record); },
        async _deleteUserAsset(id: string) { store.delete(id); },
        async _exportUserAssets() { return [...store.values()] as never; },
        async _getBlob(id: string) { return (store.get(id)?.blob as Blob | undefined) ?? null; },
        async _findMetaByType() { return null; },
      } as BrandTransferHost['assets'],
      profile: { async get() { return {}; } },
    };
  };
  const makeStorage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => { m.set(k, v); },
    };
  };

  const srcBrand = makeBrandHost();
  const tokensDoc = { color: { semantic: { primary: { $type: 'color', $value: '#0a7ea4' } } } };
  await srcBrand.assets._uploadUserAsset({
    id: 'user/tokens/brand',
    type: 'tokens',
    format: 'json',
    blob: new Blob([JSON.stringify(tokensDoc)], { type: 'application/json' }),
  } as never);
  const exportedBrand = await exportBrandPack({ host: srcBrand, storage: makeStorage() });
  const dstBrand = makeBrandHost();
  const importedSummary = await importBrandPack(
    { host: dstBrand, storage: makeStorage() },
    await exportedBrand.blob.arrayBuffer(),
  );
  assert.equal(importedSummary.tokens, true);
  assert.ok(dstBrand.store.has('user/tokens/brand'), 'user design tokens import cleanly on iOS');
});

test('iOS App Store UI: the workspace tab and connect sheet work, workspace policy applies, no desktop download button', async () => {
  Object.assign(dom.window, { __TAURI_INTERNALS__: { invoke() {} } });
  setOrgGovernanceResolver((id) => {
    if (id === PRIVATE_COLLAB_FLAG.id) return { default: false, hidden: true };
    if (id === JELLY_FLAG.id) return { default: true, hidden: true };
    return null;
  });
  // The phone app is not a way round an organisation's policy.
  for (const ios of [false, true]) {
    _setIosAppStoreForTests(ios);
    assert.equal(flagHidden(PRIVATE_COLLAB_FLAG.id), true);
    assert.equal(flagEnabled(null, PRIVATE_COLLAB_FLAG.id), false);
    assert.equal(flagEnabledSync(PRIVATE_COLLAB_FLAG.id), false);
    assert.equal(isFlagOn(null, JELLY_FLAG), true);
    assert.equal(isFlagOnSync(JELLY_FLAG), true);
  }

  _setIosAppStoreForTests(false);
  assert.ok(visibleProfileSections().some((s) => s.id === 'hotfolder-section'));
  _setIosAppStoreForTests(true);
  assert.equal(visibleProfileSections().some((s) => s.id === 'hotfolder-section'), false);
  const { settingsNavHtml } = await import('../shells/web/src/components/settings-nav.ts');
  assert.match(settingsNavHtml('workspace'), /href="#\/settings\?tab=workspace" aria-current="page">Workspace</);

  void openInstanceSheet({ log() {} }, { start: 'connect' });
  const sheet = dom.window.document.querySelector('.instance-sheet')!;
  assert.ok(sheet.querySelector('#instance-url'), 'the address step opens');
  assert.match(sheet.textContent!, /Tools always come from this app\./);
  assert.doesNotMatch(sheet.textContent!, /Its tools run with the same trust/, 'that sentence is not true here');
  sheet.querySelector<HTMLButtonElement>('[data-act="connect-back"]')!.click();

  const err = await createWebGpuDeviceService(() => undefined, 1000).check().then(
    () => { throw new Error('expected WebGpuError'); },
    (e) => e,
  );
  const gate = webGpuGate(err);
  const actionLabels = [...gate.querySelectorAll('.webgpu-gate-actions > *')].map((el) => el.textContent);
  assert.deepEqual(actionLabels, ['Read why', 'Reload']);
  assert.equal(gate.querySelector('a[href*="install.html"]'), null);
});

test('a Sandbox piece shared through a workspace never runs in the app, by any route', async () => {
  const { keepOffered, leftToBrowser } = await import('../shells/web/src/lib/workspace-tools.ts');
  const { getTool } = await import('../shells/web/src/bridge/tool-loader.ts');
  _setProfileDbForTests(memoryDb(new Map()));
  _setIosAppStoreForTests(true);
  const tools = [{ id: 'sandbox' }, { id: 'design' }];
  assert.equal(leftToBrowser('sandbox'), false, 'without a workspace Sandbox is an ordinary tool');
  assert.equal(keepOffered(tools, null).length, 2);
  await setInstanceBase('https://work.example.com');
  assert.equal(leftToBrowser('sandbox'), true);
  assert.deepEqual(keepOffered(tools, null).map((t) => t.id), ['design']);
  assert.deepEqual(keepOffered(tools, [{ id: 'sandbox', name: 'Sandbox' }, { id: 'design', name: 'Design' }]).map((t) => t.id), ['design']);
  // The one loader every view, thumbnail, web box and composed image goes through.
  await assert.rejects(() => getTool('sandbox'), /tool-not-found/);
  // A frame inside a shared document starts the app again, before the saved choice is read.
  _setProfileDbForTests(memoryDb(new Map([['instance-base', 'https://work.example.com']])));
  assert.equal(getInstanceBase(), '');
  await assert.rejects(() => getTool('sandbox'), /tool-not-found/);
  _setIosAppStoreForTests(false);
  assert.equal(leftToBrowser('sandbox'), false, 'other apps are unchanged');
});

test('an organisation\'s setup file opened on iOS leads to the connect step, and installs nothing', async () => {
  const { strToU8, zipSync } = await import('fflate');
  const { openLollyFile } = await import('../shells/web/src/lib/drop-router.ts');
  _setIosAppStoreForTests(true);
  const manifest = { format: 'lolly-brand', label: 'Studio', counts: { tokens: true }, pack: { kind: 'instance-pack', name: 'Studio', toolCount: 8, assetCount: 42, instance: 'https://studio.example' } };
  const bytes = zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)) });
  const opening = openLollyFile(new File([bytes as BlobPart], 'studio.lolly', { type: 'application/vnd.lolly+zip' }), { log() {} } as unknown as Parameters<typeof openLollyFile>[1]);
  const sheet = (): Element | null => dom.window.document.querySelector('.instance-sheet');
  for (let i = 0; i < 200 && !sheet(); i++) await new Promise((done) => setTimeout(done, 5));
  assert.equal(sheet()?.querySelector<HTMLInputElement>('#instance-url')?.value, 'https://studio.example');
  assert.equal(getInstanceBase(), '', 'nothing is connected until the person says so');
  sheet()!.querySelector<HTMLButtonElement>('[data-act="connect-back"]')!.click();
  await opening;
  assert.equal((await installedToolIds()).size, 0);
});

test('iOS embedded dist prunes unlisted tools and binary installer pages while passing release catalog verification', async (t) => {
  const { assertDistState, pruneEmbeddedDownloads, pruneIosUnlistedTools } = await import(
    new URL('../shells/tauri-shared/vite-embed.mjs', import.meta.url).href
  );
  const dir = mkdtempSync(join(tmpdir(), 'lolly-ios-dist-compliance-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  for (const sub of [
    'catalog/tools', 'catalog/assets', 'tools/qr-code', 'tools/retired-hidden', 'tools/profile-unlisted',
    'viz-presets', 'info/start', 'info/og', 'models',
  ]) {
    mkdirSync(join(dir, sub), { recursive: true });
  }
  writeFileSync(join(dir, 'tools/qr-code/tool.json'), JSON.stringify({ id: 'qr-code', name: 'QR Code' }));
  writeFileSync(join(dir, 'tools/qr-code/template.html'), '<svg></svg>');
  writeFileSync(join(dir, 'tools/retired-hidden/tool.json'), JSON.stringify({ id: 'retired-hidden', listed: false }));
  writeFileSync(join(dir, 'tools/retired-hidden/template.html'), '<svg></svg>');
  writeFileSync(join(dir, 'tools/profile-unlisted/tool.json'), JSON.stringify({ id: 'profile-unlisted' }));
  writeFileSync(join(dir, 'tools/profile-unlisted/template.html'), '<svg></svg>');

  const toolEntries = [
    { id: 'qr-code', name: 'QR Code' },
    { id: 'retired-hidden', name: 'Retired Hidden', listed: false },
    { id: 'profile-unlisted', name: 'Profile Unlisted', listed: false },
  ];
  writeFileSync(join(dir, 'catalog/tools/index.json'), JSON.stringify({ version: '1', tools: toolEntries }, null, 2) + '\n');
  writeFileSync(join(dir, 'catalog/tools/index.slim.json'), JSON.stringify({ version: '1', tools: toolEntries }) + '\n');
  writeFileSync(join(dir, 'catalog/assets/index.json'), JSON.stringify({ version: '1', assets: [] }, null, 2) + '\n');
  writeFileSync(join(dir, 'viz-presets/index.json'), JSON.stringify([{ id: 'geiss-collide' }]));
  writeFileSync(join(dir, 'viz-presets/geiss-collide.json'), '{}');
  writeFileSync(join(dir, 'info/install.html'), '<a href="Lolly.dmg">dmg</a>');
  writeFileSync(join(dir, 'info/start/install.html'), '<a href="Lolly.apk">apk</a>');
  for (const slug of ['android', 'mac', 'windows', 'linux']) writeFileSync(join(dir, `info/start/${slug}.html`), '<a href="Lolly.exe">download</a>');
  writeFileSync(join(dir, 'info/start/iphone.html'), '<p>Lolly on iPhone</p>');
  writeFileSync(join(dir, 'info/about.html'), '<p>About Lolly</p>');

  pruneIosUnlistedTools(dir);
  pruneEmbeddedDownloads({ outDirDefault: dir, iosAppStore: true }).writeBundle({});
  assertDistState({ outDirDefault: dir, mode: 'profile', iosAppStore: true }).writeBundle({});

  assert.equal(existsSync(join(dir, 'tools/qr-code/tool.json')), true);
  assert.equal(existsSync(join(dir, 'tools/retired-hidden')), false);
  assert.equal(existsSync(join(dir, 'tools/profile-unlisted')), false);
  assert.equal(existsSync(join(dir, 'info/install.html')), false);
  assert.equal(existsSync(join(dir, 'info/start/install.html')), false);
  for (const slug of ['android', 'mac', 'windows', 'linux']) assert.equal(existsSync(join(dir, `info/start/${slug}.html`)), false, `${slug} offers a download for another platform`);
  assert.equal(existsSync(join(dir, 'info/start/iphone.html')), true);
  assert.equal(existsSync(join(dir, 'info/about.html')), true);

  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const privJwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey));
  const pubJwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey));

  const signed = spawnSync(process.execPath, [
    fileURLToPath(new URL('../scripts/sign-catalog.ts', import.meta.url)),
    '--tools', join(dir, 'tools'),
    '--index', join(dir, 'catalog/tools/index.json'),
    '--out', join(dir, 'catalog/tools/index.sig.json'),
    '--materialize',
  ], {
    encoding: 'utf8',
    env: {
      ...process.env,
      LOLLY_CATALOG_SIGNING_KEY: privJwk,
      VITE_CATALOG_PUBLIC_KEY_JWK: pubJwk,
    },
  });
  assert.equal(signed.status, 0, signed.stderr);

  const verified = await verifyReleaseCatalog(dir, pubJwk);
  assert.equal(verified.verified, true);
  assert.equal(verified.tools, 1);
});

test('Apple project.yml and Info.plist NSLocalNetworkUsageDescription describe nearby peer collab with zero dev-server wording', () => {
  const expected = 'Lolly uses your local network only when you choose to discover and collaborate directly with a nearby Lolly device on the same Wi-Fi network.';
  const projectYmlText = readFileSync(
    new URL('../shells/tauri-mobile/src-tauri/gen/apple/project.yml', import.meta.url),
    'utf8',
  );
  const projectYml = parse(projectYmlText) as {
    targets: { 'lolly-mobile_iOS': { info: { properties: { NSLocalNetworkUsageDescription: string } } } };
  };
  const ymlDesc = projectYml.targets['lolly-mobile_iOS'].info.properties.NSLocalNetworkUsageDescription;
  assert.equal(ymlDesc, expected);
  assert.doesNotMatch(ymlDesc, /development server|development builds/i);
  assert.doesNotMatch(projectYmlText, /development server/i);

  const infoPlist = readFileSync(
    new URL('../shells/tauri-mobile/src-tauri/gen/apple/lolly-mobile_iOS/Info.plist', import.meta.url),
    'utf8',
  );
  const match = infoPlist.match(/<key>NSLocalNetworkUsageDescription<\/key>\s*<string>([^<]+)<\/string>/);
  assert.ok(match, 'Info.plist declares NSLocalNetworkUsageDescription');
  assert.equal(match[1], expected);
  assert.doesNotMatch(infoPlist, /development server|development builds/i);
});

test('no build carries dormant CloudKit code: the condition, the entitlement and the container name go in together', () => {
  // Guideline 2.3.1 allows no dormant feature.
  const apple = new URL('../shells/tauri-mobile/src-tauri/gen/apple/', import.meta.url);
  const read = (rel: string): string => readFileSync(new URL(rel, apple), 'utf8');
  const bridge = read('Sources/lolly-mobile/ICloudBridge.swift');
  const without = bridge.slice(0, bridge.indexOf('#if LOLLY_ICLOUD')) + bridge.slice(bridge.indexOf('#else'));
  assert.ok(bridge.includes('#if LOLLY_ICLOUD'));
  assert.doesNotMatch(without.replace(/^\s*\/\/.*$/gm, ''), /import CloudKit|CKContainer/);
  const built = [
    /SWIFT_ACTIVE_COMPILATION_CONDITIONS[^\n]*LOLLY_ICLOUD/.test(read('lolly-mobile.xcodeproj/project.pbxproj')),
    read('lolly-mobile_iOS/lolly-mobile_iOS.entitlements').includes('icloud-container-identifiers'),
    read('lolly-mobile_iOS/Info.plist').includes('LollyICloudContainer'),
  ];
  assert.equal(new Set(built).size, 1, `all or none: ${built.join(', ')}`);
});

test('both iOS app configurations and XcodeGen use the same private CloudKit container', () => {
  const apple = new URL('../shells/tauri-mobile/src-tauri/gen/apple/', import.meta.url);
  const read = (rel: string): string => readFileSync(new URL(rel, apple), 'utf8');
  const project = read('lolly-mobile.xcodeproj/project.pbxproj');
  const spec = read('project.yml');
  const container = 'iCloud.tools.lolly.mobile';
  const entitlements = read('lolly-mobile_iOS/lolly-mobile_iOS.entitlements');
  assert.equal(project.match(/SWIFT_ACTIVE_COMPILATION_CONDITIONS[^\n]*LOLLY_ICLOUD/g)?.length, 2);
  assert.match(spec, /SWIFT_ACTIVE_COMPILATION_CONDITIONS[^\n]*LOLLY_ICLOUD/);
  assert.ok(spec.includes('LollyICloudContainer: ' + container));
  assert.match(spec, /com\.apple\.developer\.icloud-container-identifiers:\s*- iCloud\.tools\.lolly\.mobile\b/);
  assert.match(spec, /com\.apple\.developer\.icloud-services:\s*- CloudKit\b/);
  assert.match(entitlements, /icloud-services<\/key>\s*<array>\s*<string>CloudKit<\/string>/);
  assert.ok(entitlements.includes(`<string>${container}</string>`));
  assert.equal(read('lolly-mobile_iOS/Info.plist').match(/LollyICloudContainer<\/key>\s*<string>([^<]+)</)?.[1], container);
  assert.doesNotMatch(entitlements, /icloud-container-environment/, 'export signing selects Development or Production');
});

test('the Xcode project compiles every source file in the app folder', () => {
  // The release builds the committed project, so a file it does not list fails at the link.
  const apple = new URL('../shells/tauri-mobile/src-tauri/gen/apple/', import.meta.url);
  const project = readFileSync(new URL('lolly-mobile.xcodeproj/project.pbxproj', apple), 'utf8');
  const sources = readdirSync(new URL('Sources/lolly-mobile/', apple)).filter((name) => /\.(swift|mm?|c)$/.test(name));
  assert.ok(sources.length > 3);
  assert.deepEqual(sources.filter((name) => !project.includes(`/* ${name} in Sources */,`)), []);
});
