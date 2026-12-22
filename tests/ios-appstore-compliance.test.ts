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
  _setBaseForTests,
  _setProfileDbForTests,
  getInstanceBase,
  initInstanceBase,
  instancePath,
  setInstanceBase,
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

test('iOS App Store shell forces bundled catalog base and blocks remote instance configuration', async () => {
  const kv = new Map<string, unknown>([['instance-base', 'https://persisted.example.com']]);
  _setProfileDbForTests(async () => ({
    get: async (_store, key) => kv.get(String(key)),
    put: async (_store, val, key) => {
      const k = String(key ?? '');
      kv.set(k, val);
      return k;
    },
    delete: async (_store, key) => { kv.delete(String(key)); },
  }));

  _setIosAppStoreForTests(true);
  assert.equal(isIosAppStoreShell(), true);

  await assert.rejects(
    () => setInstanceBase('https://example.com'),
    /Remote tool catalogs are disabled on iOS\./,
  );
  _setBaseForTests('https://example.com');
  assert.equal(getInstanceBase(), '');
  assert.equal(instancePath('/tools/qr-code/tool.json'), '/tools/qr-code/tool.json');

  await initInstanceBase();
  assert.equal(getInstanceBase(), '');

  // Clearing null/empty remains safe.
  await setInstanceBase(null);
  assert.equal(getInstanceBase(), '');

  // Non-iOS builds retain normal remote instance behaviour.
  _setIosAppStoreForTests(false);
  await setInstanceBase('https://example.com/');
  assert.equal(getInstanceBase(), 'https://example.com');
  assert.equal(instancePath('/tools/qr-code/tool.json'), 'https://example.com/tools/qr-code/tool.json');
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

test('iOS App Store UI and governance hygiene: no remote instance sheet, clean preferences label, no desktop download button', async () => {
  Object.assign(dom.window, { __TAURI_INTERNALS__: { invoke() {} } });
  setOrgGovernanceResolver((id) => {
    if (id === PRIVATE_COLLAB_FLAG.id) return { default: false, hidden: true };
    if (id === JELLY_FLAG.id) return { default: true, hidden: true };
    return null;
  });

  // Non-iOS honours remote governance and shows Tauri sections.
  _setIosAppStoreForTests(false);
  assert.equal(flagHidden(PRIVATE_COLLAB_FLAG.id), true);
  assert.equal(isFlagOn(null, JELLY_FLAG), true);
  const desktopSections = visibleProfileSections();
  assert.ok(desktopSections.some((s) => s.id === 'instance-section'));
  assert.ok(desktopSections.some((s) => s.id === 'hotfolder-section'));
  assert.equal(desktopSections.find((s) => s.id === 'feature-flags-section')?.label, 'Additional options');

  // iOS ignores remote governance, hides instance + hotfolder sections, renames heading, and suppresses instance sheet.
  _setIosAppStoreForTests(true);
  assert.equal(flagHidden(PRIVATE_COLLAB_FLAG.id), false);
  assert.equal(flagEnabled(null, PRIVATE_COLLAB_FLAG.id), true);
  assert.equal(flagEnabledSync(PRIVATE_COLLAB_FLAG.id), true);
  assert.equal(isFlagOn(null, JELLY_FLAG), false);
  assert.equal(isFlagOnSync(JELLY_FLAG), false);

  const iosSections = visibleProfileSections();
  assert.equal(iosSections.some((s) => s.id === 'instance-section'), false);
  assert.equal(iosSections.some((s) => s.id === 'hotfolder-section'), false);
  assert.equal(iosSections.find((s) => s.id === 'feature-flags-section')?.label, 'Additional options');

  await openInstanceSheet({ log() {} });
  assert.equal(dom.window.document.querySelector('.instance-sheet'), null, 'instance sheet never mounts on iOS');

  const err = await createWebGpuDeviceService(() => undefined, 1000).check().then(
    () => { throw new Error('expected WebGpuError'); },
    (e) => e,
  );
  const gate = webGpuGate(err);
  const actionLabels = [...gate.querySelectorAll('.webgpu-gate-actions > *')].map((el) => el.textContent);
  assert.deepEqual(actionLabels, ['Read why', 'Reload']);
  assert.equal(gate.querySelector('a[href*="install.html"]'), null);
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
  writeFileSync(join(dir, 'info/about.html'), '<p>About Lolly</p>');

  pruneIosUnlistedTools(dir);
  pruneEmbeddedDownloads({ outDirDefault: dir, iosAppStore: true }).writeBundle({});
  assertDistState({ outDirDefault: dir, mode: 'profile', iosAppStore: true }).writeBundle({});

  assert.equal(existsSync(join(dir, 'tools/qr-code/tool.json')), true);
  assert.equal(existsSync(join(dir, 'tools/retired-hidden')), false);
  assert.equal(existsSync(join(dir, 'tools/profile-unlisted')), false);
  assert.equal(existsSync(join(dir, 'info/install.html')), false);
  assert.equal(existsSync(join(dir, 'info/start/install.html')), false);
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

test('the Xcode project compiles every source file in the app folder', () => {
  // The release builds the committed project, so a file it does not list fails at the link.
  const apple = new URL('../shells/tauri-mobile/src-tauri/gen/apple/', import.meta.url);
  const project = readFileSync(new URL('lolly-mobile.xcodeproj/project.pbxproj', apple), 'utf8');
  const sources = readdirSync(new URL('Sources/lolly-mobile/', apple)).filter((name) => /\.(swift|mm?|c)$/.test(name));
  assert.ok(sources.length > 3);
  assert.deepEqual(sources.filter((name) => !project.includes(`/* ${name} in Sources */,`)), []);
});
