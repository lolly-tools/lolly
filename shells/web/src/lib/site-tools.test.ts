// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { readDeepPng } from '../../../../engine/src/deep-png.ts';
import { buildInputModel, updateInput, type InputNoticeMap, type InputValue } from '../../../../engine/src/inputs.ts';
import type { LoadedTool } from '../../../../engine/src/loader.ts';
import { packPng } from '../../../../engine/src/png.ts';
import { AiPolicyError, aiPolicy } from './ai-policy.ts';
import { resetOsAiFastpathCacheForTest } from './os-ai-fastpath.ts';
import {
  hasSiteModelContext, resolveModelContext,
  type SiteModelContext, type SiteToolDefinition, type SiteToolsDocument,
} from './site-model-context.ts';
import { registerSiteTools } from './site-tools.ts';
import { clearSiteToolSources, publishSiteEditor, publishSiteInspection, publishSiteTool, siteToolSources } from './site-tools-context.ts';
import { siteAsset, siteData, sitePage } from './site-tools-data.ts';

function fixture() {
  const doc: SiteToolsDocument = new JSDOM('').window.document;
  const tools = new Map<string, SiteToolDefinition>();
  doc.modelContext = { registerTool(tool) { tools.set(tool.name, tool); }, unregisterTool(name) { tools.delete(name); } };
  return { doc, tools };
}

test('site tools register only in a supported top-level document and dispose their handlers', async () => {
  const { doc, tools } = fixture();
  const calls: string[] = [];
  const dispose = await registerSiteTools(doc, async name => { calls.push(name); return { read: true }; });
  const read = tools.get('lolly_read_context')!;
  assert.deepEqual(await read.execute({}), { read: true });
  assert.deepEqual(calls, ['lolly_read_context']);
  assert.equal(tools.get('lolly_apply_document_changes')!.annotations.readOnlyHint, false);
  assert.equal(tools.get('lolly_apply_document_changes')!.annotations.destructiveHint, true);
  assert.equal(tools.get('lolly_search_assets')!.annotations.readOnlyHint, true);
  // Creation feedback is read-only, and both document tools tell a model it is guidance, not a gate.
  const check = tools.get('lolly_check_document')!;
  assert.deepEqual(check.annotations, { readOnlyHint: true, destructiveHint: false });
  assert.match(check.description, /never blocks export/);
  assert.match(check.description, /signal, not a verdict or a probability/);
  assert.match(tools.get('lolly_apply_document_changes')!.description, /guidance to act on, not a gate/);
  dispose(); assert.equal(tools.size, 0);
  await assert.rejects(read.execute({}), /ended/);
  delete doc.modelContext;
  await registerSiteTools(doc, async () => { throw new Error('Unsupported browser called a tool'); });
  const framed: SiteToolsDocument = { defaultView: { top: {} }, modelContext: { registerTool() { throw new Error('Iframe registration'); } } };
  await registerSiteTools(framed, async () => null);
});

test('registration failure rolls back already registered actions', async () => {
  const { doc, tools } = fixture();
  doc.modelContext!.registerTool = tool => {
    if (tool.name === 'lolly_describe_tool') throw new Error('Registration failed');
    tools.set(tool.name, tool);
  };
  await assert.rejects(registerSiteTools(doc, async () => null), /Registration failed/);
  assert.equal(tools.size, 0);
});

test('schemas and execution both reject missing scopes, unknown fields and unbounded requests', async () => {
  const { doc, tools } = fixture(); let calls = 0;
  await registerSiteTools(doc, async () => { calls++; return null; });
  const search = tools.get('lolly_search_assets')!;
  for (const args of [{}, { scope: 'other' }, { scope: 'catalog', limit: 101 }, { scope: 'project', offset: -1 }, { scope: 'uploads', invitation: 'secret' }]) {
    await assert.rejects(search.execute(args));
  }
  const apply = tools.get('lolly_apply_document_changes')!;
  await assert.rejects(apply.execute({ documentId: 'doc', ifRevision: 'revision', label: 'Move' }), /transactionId/);
  await assert.rejects(apply.execute({ documentId: 'doc', ifRevision: 'revision', transactionId: 'txn', label: 'Move', layerPatches: Array.from({ length: 101 }, () => ({ id: 'title', set: { x: 1 } })) }), /array/);
  assert.equal(calls, 0);
});

test('view teardown closes document actions and old inspection cleanup cannot clear a newer asset', () => {
  clearSiteToolSources({ name: 'tool' }); let closed = 0;
  publishSiteEditor({ request: async () => null, close() { closed++; }, state: () => ({ closed: false, connected: false, paused: false }) });
  const first = publishSiteInspection(() => ({ source: 'user', id: 'first', type: 'raster', format: 'png', url: 'blob:first' }));
  publishSiteInspection(() => ({ source: 'user', id: 'second', type: 'raster', format: 'png', url: 'blob:second' }));
  first(); assert.equal(siteToolSources().asset?.id, 'second');
  const before = siteToolSources().generation;
  clearSiteToolSources({ name: 'projects', folderId: 'next' });
  assert.equal(closed, 1); assert.equal(siteToolSources().editor, null); assert.equal(siteToolSources().asset, null);
  assert.ok(siteToolSources().generation > before);
});

test('asset summaries preserve declarations and rights without claiming credential verification', () => {
  const asset = siteAsset({ source: 'user', id: 'user/image', type: 'raster', format: 'png', url: 'blob:private', meta: {
    name: 'Portrait', aiGenerated: 'partial', aiOriginsDeclared: true, license: 'CC-BY-4.0', attribution: 'Source artist', rights: { creator: 'Source artist' },
    authorDeclaration: { name: 'Person', assertedBy: 'user', declaredAt: '2026-10-06T10:00:00Z' },
  } }, 'uploads');
  assert.equal(asset.authorDeclaration?.assertedBy, 'user');
  assert.deepEqual(asset.aiDisclosure, { kind: 'partial', declaredByUser: true });
  assert.deepEqual(asset.rights, { creator: 'Source artist' });
  assert.equal(asset.credentials.verification, 'not-checked');
  assert.ok(!JSON.stringify(asset).includes('blob:private'));
});

test('metadata responses are paged and cannot carry binary or inline file contents', () => {
  assert.deepEqual(sitePage(['one', 'two', 'three'], { offset: 1, limit: 1 }), { items: ['two'], total: 3, nextOffset: 2 });
  const data = siteData({ bytes: new Uint8Array([1, 2]), preview: 'data:image/png;base64,private', text: 'a'.repeat(100_000) }) as Record<string, unknown>;
  assert.equal(data.bytes, '[file on device]'); assert.equal(data.preview, '[file on device]');
  assert.ok(JSON.stringify(data).length < 5000);
});

test('navigator.modelContext is preferred over document.modelContext while keeping document fallback and top-frame isolation', async () => {
  const dom = new JSDOM('', { url: 'https://lolly.test/' });
  const doc: SiteToolsDocument = dom.window.document;
  const navTools = new Map<string, SiteToolDefinition>();
  const docTools = new Map<string, SiteToolDefinition>();
  const navContext: SiteModelContext = {
    registerTool(tool) { navTools.set(tool.name, tool); },
    unregisterTool(name) { navTools.delete(name); },
  };
  const docContext: SiteModelContext = {
    registerTool(tool) { docTools.set(tool.name, tool); },
    unregisterTool(name) { docTools.delete(name); },
  };
  Object.defineProperty(dom.window.navigator, 'modelContext', { value: navContext, configurable: true });
  doc.modelContext = docContext;

  assert.equal(resolveModelContext(doc), navContext);
  assert.equal(hasSiteModelContext(doc), true);
  const dispose = await registerSiteTools(doc, async (name) => ({ tool: name }));
  assert.ok(navTools.has('lolly_resolve_intent'));
  assert.ok(navTools.has('lolly_open_tool'));
  assert.ok(navTools.has('lolly_render_tool'));
  assert.ok(navTools.has('lolly_run_utility'));
  assert.equal(docTools.size, 0, 'navigator.modelContext takes precedence over document.modelContext');
  dispose();
  assert.equal(navTools.size, 0);

  // Removing navigator.modelContext falls back cleanly to document.modelContext.
  Reflect.deleteProperty(dom.window.navigator, 'modelContext');
  assert.equal(resolveModelContext(doc), docContext);
  const disposeDoc = await registerSiteTools(doc, async () => null);
  assert.ok(docTools.has('lolly_open_tool'));
  disposeDoc();
  assert.equal(docTools.size, 0);

  // An iframe must never register tools even when navigator.modelContext is present.
  const framed: SiteToolsDocument = { defaultView: { top: {} } };
  assert.equal(hasSiteModelContext(framed, { modelContext: navContext }), false);
});

test('lolly_resolve_intent and lolly_open_tool resolve catalog intents and navigate to canonical prefilled tool links', async () => {
  const dom = new JSDOM('', { url: 'https://lolly.test/#/' });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  const prevStorage = globalThis.localStorage;
  const prevSession = globalThis.sessionStorage;
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    location: dom.window.location,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
  });
  try {
    Reflect.set(dom.window, '__toolIndex', {
      tools: [
        {
          id: 'social-card',
          name: 'Social Card',
          version: '1.2.0',
          inputs: [
            { id: 'headline', type: 'text', label: 'Headline', default: 'Default headline', maxLength: 80 },
            { id: 'cta', type: 'text', label: 'Call to action', default: 'Learn more', maxLength: 40 },
            { id: 'theme', type: 'select', label: 'Theme', default: 'light', options: [{ value: 'light' }, { value: 'dark' }] },
          ],
          render: { width: 1080, height: 1080, formats: ['png', 'svg', 'webp'] },
          intents: [
            {
              purpose: 'promote',
              needs: ['heading'],
              roles: { heading: 'headline', cta: 'cta' },
              surfaces: { 'social-square': {} },
            },
          ],
        },
      ],
    });
    clearSiteToolSources({ name: 'gallery' });
    const { createSiteToolCall } = await import('./site-tools-discovery.ts');
    const stubHost: HostV1 = {
      version: '1',
      shell: 'web',
      profile: {
        get: async () => ({}),
        subscribe: () => () => {},
      },
      assets: {
        get: async () => { throw new Error('unused'); },
        query: async () => [],
        pick: async () => null,
        isAvailable: async () => false,
      },
      state: {
        save: async () => {},
        load: async () => null,
        delete: async () => {},
        list: async () => [],
      },
      clipboard: {
        writeText: async () => {},
        writeImage: async () => ({ method: 'clipboard' }),
      },
      export: {
        render: async () => new Blob(),
        download: async () => {},
        file: async () => {},
        imprint: async (bytes) => bytes,
      },
      log: () => {},
      capabilities: [],
    };
    const call = createSiteToolCall(stubHost);

    const resolved = await call('lolly_resolve_intent', {
      purpose: 'promote',
      surface: 'social-square',
      content: { heading: 'Launch day', cta: 'Try Lolly' },
      format: 'png',
    }) as {
      ok: boolean;
      outcome: string;
      href: string;
      toolUrl: string;
      surfaces: Array<{ chosen: { toolId: string; inputs: Record<string, string>; gaps: unknown[] }; candidates: Array<{ toolId: string }> }>;
    };
    assert.equal(resolved.ok, true);
    assert.equal(resolved.outcome, 'ready');
    assert.equal(resolved.surfaces[0]!.chosen.toolId, 'social-card');
    assert.deepEqual(resolved.surfaces[0]!.chosen.inputs, { cta: 'Try Lolly', headline: 'Launch day' });
    assert.equal(resolved.surfaces[0]!.chosen.gaps.length, 0);
    assert.equal(resolved.surfaces[0]!.candidates[0]!.toolId, 'social-card');
    assert.match(resolved.href, /^#\/tool\/social-card\?/);
    assert.match(resolved.href, /headline=Launch\+day/);
    assert.match(resolved.toolUrl, /^https:\/\/lolly\.tools\/t\/social-card\?/);

    const missingGap = await call('lolly_resolve_intent', {
      purpose: 'promote',
      surface: 'social-square',
      content: {},
    }) as { outcome: string; surfaces: Array<{ chosen: { gaps: Array<{ role: string }> } }> };
    assert.equal(missingGap.outcome, 'needs-content');
    assert.equal(missingGap.surfaces[0]!.chosen.gaps[0]!.role, 'heading');

    const opened = await call('lolly_open_tool', {
      toolId: 'social-card',
      inputs: { headline: 'Ship faster', theme: 'dark', unknownField: 'ignored' },
      format: 'webp',
    }) as { ok: boolean; toolId: string; href: string; appliedInputs: Record<string, unknown>; ignoredInputs: string[] };
    assert.equal(opened.ok, true);
    assert.equal(opened.toolId, 'social-card');
    assert.deepEqual(opened.appliedInputs, { headline: 'Ship faster', theme: 'dark' });
    assert.deepEqual(opened.ignoredInputs, ['unknownField']);
    assert.equal(dom.window.location.hash, opened.href);
    assert.match(opened.href, /headline=Ship\+faster/);
    assert.match(opened.href, /theme=dark/);
    assert.match(opened.href, /format=webp/);

    const utilityRes = await call('lolly_run_utility', {
      utility: 'detect-ai',
      text: 'Quarterly revenue grew 14 percent across European renewals.',
      deterministic: true,
    }) as { ok: boolean; utility: string; onDevice: boolean; band: string };
    assert.equal(utilityRes.ok, true);
    assert.equal(utilityRes.utility, 'detect-ai');
    assert.equal(utilityRes.onDevice, true);
    assert.equal(typeof utilityRes.band, 'string');
  } finally {
    Object.assign(globalThis, {
      window: prevWin,
      document: prevDoc,
      location: prevLoc,
      localStorage: prevStorage,
      sessionStorage: prevSession,
    });
  }
});

function stubSiteHost(overrides: Partial<HostV1> = {}): HostV1 {
  return {
    version: '1',
    shell: 'web',
    profile: { get: async () => ({}), subscribe: () => () => {} },
    assets: {
      get: async () => { throw new Error('unused'); },
      query: async () => [],
      pick: async () => null,
      isAvailable: async () => false,
    },
    state: {
      save: async () => {},
      load: async () => null,
      delete: async () => {},
      list: async () => [],
    },
    clipboard: {
      writeText: async () => {},
      writeImage: async () => ({ method: 'clipboard' }),
    },
    export: {
      render: async () => new Blob(),
      download: async () => {},
      file: async () => {},
      imprint: async (bytes) => bytes,
    },
    log: () => {},
    capabilities: [],
    ...overrides,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

test('lolly_set_tool_inputs updates a mounted tool live in place without reloading the hash and returns notices', async () => {
  const dom = new JSDOM('', { url: 'https://lolly.test/#/tool/qr-code?url=https%3A%2F%2Fsuse.com' });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  const prevStorage = globalThis.localStorage;
  const prevSession = globalThis.sessionStorage;
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    location: dom.window.location,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
  });
  try {
    const { doc, tools } = fixture();
    const disposeReg = await registerSiteTools(doc, async () => null);
    assert.deepEqual(tools.get('lolly_set_tool_inputs')!.annotations, { readOnlyHint: false, destructiveHint: false });
    assert.deepEqual(tools.get('lolly_read_ai_capabilities')!.annotations, { readOnlyHint: true, destructiveHint: false });
    disposeReg();

    clearSiteToolSources({ name: 'tool' });
    const host = stubSiteHost();
    const { createSiteToolCall } = await import('./site-tools-discovery.ts');
    const call = createSiteToolCall(host);

    await assert.rejects(
      call('lolly_set_tool_inputs', { inputs: { url: 'https://lolly.tools' } }),
      /Open a tool in this tab first/,
    );

    const qrTool: LoadedTool = {
      trustClass: 'builtin-verified',
      manifest: {
        id: 'qr-code',
        name: 'QR Code',
        version: '1.4.0',
        engineVersion: '>=1.0.0',
        status: 'community',
        description: 'Generate a QR code',
        inputs: [
          { id: 'url', type: 'text', label: 'URL', default: 'https://suse.com', maxLength: 500 },
          { id: 'caption', type: 'text', label: 'Caption', default: 'Scan me', maxLength: 60 },
        ],
        render: { width: 800, height: 800, formats: ['svg', 'png'] },
      },
      template: '<svg/>',
      styles: null,
      hooksSource: null,
      hooksUrl: null,
      textTemplates: {},
      textTemplateErrors: {},
    };
    let model = buildInputModel(qrTool.manifest);
    let notices: InputNoticeMap = {};
    let readOnly = false;
    const initialHash = dom.window.location.hash;

    const unpublish = publishSiteTool({
      tool: qrTool,
      host,
      model: () => model,
      setInput: async (id: string, value: InputValue) => {
        model = updateInput(model, id, value);
        const currentUrl = String(model.find((item) => item.id === 'url')?.value ?? '');
        notices = currentUrl.length > 40
          ? { url: { tone: 'info', text: 'Long link increases QR density.' } }
          : {};
      },
      notices: () => notices,
      slot: () => 'draft-qr',
      folder: () => null,
      readOnly: () => readOnly,
      current: () => true,
    });

    try {
      const updated = await call('lolly_set_tool_inputs', {
        inputs: {
          url: 'https://lolly.tools/docs/collaborating-with-agents',
          caption: 'Try WebMCP live',
          extraUnknown: 'skipped',
        },
      }) as {
        ok: boolean;
        toolId: string;
        inPlace: boolean;
        appliedInputs: Record<string, string>;
        ignoredInputs: string[];
        values: Record<string, string>;
        notices: Record<string, { tone: string; text: string }>;
      };
      assert.equal(updated.ok, true);
      assert.equal(updated.toolId, 'qr-code');
      assert.equal(updated.inPlace, true);
      assert.equal(dom.window.location.hash, initialHash, 'live input updates never force a destructive hash reload');
      assert.deepEqual(updated.appliedInputs, {
        url: 'https://lolly.tools/docs/collaborating-with-agents',
        caption: 'Try WebMCP live',
      });
      assert.deepEqual(updated.ignoredInputs, ['extraUnknown']);
      assert.equal(updated.values.caption, 'Try WebMCP live');
      assert.deepEqual(updated.notices, {
        url: { tone: 'info', text: 'Long link increases QR density.' },
      });

      await assert.rejects(
        call('lolly_set_tool_inputs', { toolId: 'social-card', inputs: { caption: 'Wrong tool' } }),
        /currently has "qr-code" mounted, not "social-card"/,
      );

      readOnly = true;
      await assert.rejects(
        call('lolly_set_tool_inputs', { toolId: 'qr-code', inputs: { caption: 'Blocked' } }),
        /read-only/,
      );
    } finally {
      unpublish();
    }
  } finally {
    Object.assign(globalThis, {
      window: prevWin,
      document: prevDoc,
      location: prevLoc,
      localStorage: prevStorage,
      sessionStorage: prevSession,
    });
  }
});

test('lolly_read_ai_capabilities reports zero-byte built-in AI, WebGPU, workspace policy and permitted utilities', async () => {
  const dom = new JSDOM('', { url: 'https://lolly.test/' });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevNav = globalThis.navigator;
  const prevStorage = globalThis.localStorage;
  const prevSession = globalThis.sessionStorage;
  const globals = globalThis as typeof globalThis & { __LOLLY_OS_AI__?: unknown };
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
  });
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  Object.defineProperty(dom.window.navigator, 'gpu', { value: { requestAdapter: async () => ({}) }, configurable: true });
  globals.__LOLLY_OS_AI__ = {
    capabilities: { reword: true, summarize: true, routeIntent: false, matte: true, ocr: true },
  };
  resetOsAiFastpathCacheForTest();
  aiPolicy.setManaged(false);
  try {
    clearSiteToolSources({ name: 'gallery' });
    const { createSiteToolCall } = await import('./site-tools-discovery.ts');
    const call = createSiteToolCall(stubSiteHost());

    const caps = await call('lolly_read_ai_capabilities', {}) as {
      ok: boolean;
      onDevice: boolean;
      webgpu: boolean;
      wasm: boolean;
      builtInAi: { platform: string; available: boolean; downloadBytes: number; capabilities: Record<string, boolean> };
      policy: Record<string, boolean>;
      utilities: Record<string, { permitted: boolean; builtInFastPath?: boolean }>;
      permittedUtilities: string[];
    };
    assert.equal(caps.ok, true);
    assert.equal(caps.onDevice, true);
    assert.equal(caps.webgpu, true);
    assert.equal(caps.wasm, true);
    assert.equal(caps.builtInAi.platform, 'apple');
    assert.equal(caps.builtInAi.available, true);
    assert.equal(caps.builtInAi.downloadBytes, 0);
    assert.equal(caps.builtInAi.capabilities.matte, true);
    assert.equal(caps.builtInAi.capabilities.ocr, true);
    assert.equal(caps.utilities.matte!.builtInFastPath, true);
    assert.deepEqual(caps.permittedUtilities.sort(), ['detect-ai', 'matte', 'ocr', 'reword', 'synopsis']);

    aiPolicy.apply({ version: 1, enabled: true, capabilities: ['ocr'], maxAgeSeconds: 60 });
    const restricted = await call('lolly_read_ai_capabilities', {}) as {
      policy: Record<string, boolean>;
      utilities: Record<string, { permitted: boolean; builtInFastPath?: boolean }>;
      permittedUtilities: string[];
    };
    assert.equal(restricted.policy.ocr, true);
    assert.equal(restricted.policy.matte, false);
    assert.equal(restricted.policy.reword, false);
    assert.equal(restricted.utilities.ocr!.permitted, true);
    assert.equal(restricted.utilities.matte!.permitted, false);
    assert.equal(restricted.utilities.matte!.builtInFastPath, false);
    assert.deepEqual(restricted.permittedUtilities.sort(), ['detect-ai', 'ocr']);
  } finally {
    delete globals.__LOLLY_OS_AI__;
    resetOsAiFastpathCacheForTest();
    aiPolicy.setManaged(false);
    Object.defineProperty(globalThis, 'navigator', { value: prevNav, configurable: true });
    Object.assign(globalThis, {
      window: prevWin,
      document: prevDoc,
      localStorage: prevStorage,
      sessionStorage: prevSession,
    });
  }
});

test('lolly_run_utility supports on-device matte cutouts for base64 and scoped assets while enforcing AI policy', async () => {
  const dom = new JSDOM('', { url: 'https://lolly.test/' });
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevStorage = globalThis.localStorage;
  const prevSession = globalThis.sessionStorage;
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    localStorage: dom.window.localStorage,
    sessionStorage: dom.window.sessionStorage,
  });
  aiPolicy.setManaged(false);
  try {
    clearSiteToolSources({ name: 'gallery' });
    // Build a 2x2 opaque RGBA PNG completely in memory.
    const rgba = new Uint8ClampedArray([
      240, 40, 40, 255,   20, 200, 60, 255,
      30, 80, 220, 255,   250, 250, 250, 255,
    ]);
    const inputPng = packPng(rgba, { width: 2, height: 2, channels: 4, depth: 8 });
    const dataUrl = `data:image/png;base64,${bytesToBase64(inputPng)}`;

    const host = stubSiteHost({
      assets: {
        get: async () => { throw new Error('unused'); },
        query: async () => [],
        pick: async () => null,
        isAvailable: async () => true,
        bytes: async (id: string) => {
          assert.equal(id, 'user/product');
          return inputPng;
        },
        ...({
          _listUserAssets: async () => [
            { source: 'user' as const, id: 'user/product', type: 'raster' as const, format: 'png', url: 'blob:product' },
          ],
        }),
      },
      matte: {
        isAvailable: () => true,
        backend: () => 'wasm',
        models: () => [],
        modelBytes: () => 0,
        cached: async () => true,
        canRun: async () => ({ ok: true }),
        run: async (frame) => {
          const out = new Uint8ClampedArray(frame.data);
          // Zero alpha on the bottom-right background pixel.
          out[15] = 0;
          return { width: frame.width, height: frame.height, data: out };
        },
      },
    });

    const { createSiteToolCall } = await import('./site-tools-discovery.ts');
    const call = createSiteToolCall(host);

    const fromDataUrl = await call('lolly_run_utility', {
      utility: 'matte',
      image: dataUrl,
    }) as {
      ok: boolean;
      utility: string;
      onDevice: boolean;
      provider: string;
      width: number;
      height: number;
      mimeType: string;
      byteLength: number;
      dataUrl: string;
    };
    assert.equal(fromDataUrl.ok, true);
    assert.equal(fromDataUrl.utility, 'matte');
    assert.equal(fromDataUrl.onDevice, true);
    assert.equal(fromDataUrl.provider, 'local-onnx');
    assert.equal(fromDataUrl.width, 2);
    assert.equal(fromDataUrl.height, 2);
    assert.equal(fromDataUrl.mimeType, 'image/png');
    assert.match(fromDataUrl.dataUrl, /^data:image\/png;base64,/);
    const comma = fromDataUrl.dataUrl.indexOf(',');
    const outBytes = Uint8Array.from(atob(fromDataUrl.dataUrl.slice(comma + 1)), (c) => c.charCodeAt(0));
    const decodedOut = readDeepPng(outBytes);
    assert.ok(decodedOut);
    assert.equal(decodedOut.width, 2);
    assert.equal(decodedOut.height, 2);
    assert.equal(decodedOut.data[15], 0, 'cutout alpha channel is preserved in the returned PNG');

    const fromScopedAsset = await call('lolly_run_utility', {
      utility: 'matte',
      image: 'user/product',
      scope: 'uploads',
    }) as { ok: boolean; width: number; height: number; dataUrl: string };
    assert.equal(fromScopedAsset.ok, true);
    assert.equal(fromScopedAsset.width, 2);
    assert.match(fromScopedAsset.dataUrl, /^data:image\/png;base64,/);

    await assert.rejects(
      call('lolly_run_utility', { utility: 'matte', image: 'https://example.com/photo.png' }),
      /base64 data:image/,
    );

    aiPolicy.apply({ version: 1, enabled: true, capabilities: ['ocr'], maxAgeSeconds: 60 });
    await assert.rejects(
      call('lolly_run_utility', { utility: 'matte', image: dataUrl }),
      AiPolicyError,
    );
  } finally {
    aiPolicy.setManaged(false);
    Object.assign(globalThis, {
      window: prevWin,
      document: prevDoc,
      localStorage: prevStorage,
      sessionStorage: prevSession,
    });
  }
});
