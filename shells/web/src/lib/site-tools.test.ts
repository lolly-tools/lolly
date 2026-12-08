// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import {
  hasSiteModelContext, registerSiteTools, resolveModelContext,
  type SiteModelContext, type SiteToolDefinition, type SiteToolsDocument,
} from './site-tools.ts';
import { clearSiteToolSources, publishSiteEditor, publishSiteInspection, siteToolSources } from './site-tools-context.ts';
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
