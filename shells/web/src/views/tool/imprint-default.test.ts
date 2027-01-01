// SPDX-License-Identifier: MPL-2.0
/**
 * A tool can start its exports without the Lolly Imprint (`render.imprint: false`,
 * engine 1.416), and a person can still ask for the mark.
 *
 * Driven through the real functions, from the link to the export options: the view's
 * export defaults (exporting.ts `resolveExportFormat`), the export panel
 * (tool-actions.ts `renderActions`), what a copied link says (shared.ts
 * `collectExportParams`) and the export a link asks for (exporting.ts `linkExport`).
 * The runtime is a stub that records the options it is handed.
 *
 * Run: node --test shells/web/src/views/tool/imprint-default.test.ts
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { parseUrlState } from '../../../../../engine/src/url-mode.ts';

// Vite resolves the shell's browser-style '.js' specifiers to '.ts'; Node does not.
registerHooks({
  resolve(spec: string, ctx: { parentURL?: string }, next: (s: string, c: unknown) => unknown) {
    if (spec.endsWith('.js') && spec.startsWith('.') && ctx.parentURL) {
      const ts = new URL(spec.replace(/\.js$/, '.ts'), ctx.parentURL);
      if (!existsSync(fileURLToPath(new URL(spec, ctx.parentURL))) && existsSync(fileURLToPath(ts)))
        return { url: ts.href, format: 'module-typescript', shortCircuit: true };
    }
    return next(spec, ctx);
  },
  load(url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) {
    return url.endsWith('.css') ? { format: 'module', shortCircuit: true, source: 'export default {};' } : next(url, ctx);
  },
} as Parameters<typeof registerHooks>[0]);

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true, url: 'https://example.test/' });
for (const k of ['window', 'document', 'HTMLElement', 'HTMLCanvasElement', 'Element', 'Node', 'Event', 'CustomEvent',
  'MouseEvent', 'getComputedStyle', 'MutationObserver', 'customElements', 'Blob', 'location', 'localStorage']) {
  try { (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[k]; }
  catch { /* getter-only global */ }
}
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => dom.window.requestAnimationFrame(cb)) as typeof requestAnimationFrame;
// jsdom has neither: a link export waits for fonts, and the TIFF probe asks for a 2D context.
Object.defineProperty(dom.window.document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
(dom.window.HTMLCanvasElement.prototype as unknown as { getContext: () => null }).getContext = () => null;

const { renderActions } = await import('../tool-actions.ts');
const { linkExport, resolveExportFormat } = await import('./exporting.ts');
const { collectExportParams } = await import('./shared.ts');

const STARTS_WITHOUT = { imprint: false };

/** A tool opened from `query`, as views/tool/setup.ts holds it when the export panel mounts. */
function open(render: Record<string, unknown>, query = '', more: Record<string, unknown> = {}) {
  const manifest = { id: 'mark-tool', name: 'Mark Tool', version: '1.0.0', inputs: [],
    render: { width: 400, height: 300, formats: ['png', 'svg'], ...render }, ...more };
  const url = parseUrlState(query, manifest as never);
  const exported: Array<{ format: string; opts: Record<string, unknown> }> = [];
  const runtime = {
    getModel: () => [], subscribe: () => () => {}, refresh: () => {}, isLive: () => false, hasFrameHook: false,
    whenSettled: async () => {}, onEmojiChange: () => () => {}, droppedAssets: [],
    export: async (_node: unknown, format: string, opts: Record<string, unknown>) => {
      exported.push({ format, opts: { ...opts } });
      return new dom.window.Blob(['x'], { type: 'image/png' });
    },
  };
  const host = { assets: { query: async () => [] }, state: { save: async () => {}, load: async () => null },
    export: { download: async () => {} }, log: () => {} };
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  doc.body.append(panel, canvas);
  const tview = {
    toolId: manifest.id, tool: { manifest }, runtime, host, initialValues: {}, openedSession: { url },
    urlFormat: url.format, urlImprint: url.imprint, urlC2pa: url.c2pa, urlDepth: url.depth, urlVideo: url.video,
    urlFlags: new Set<string>(), nativeW: 400, nativeH: 300, contentEl: canvas, exportSourceNode: canvas,
    // The stage is not under test: with no scaled artboard an export runs on the node as it is.
    canvasEl: null, outerEl: null, exportChain: Promise.resolve(), render: { flushRender: () => {} },
    mountLifecycle: new AbortController(), rafId: 0,
  } as unknown as Parameters<typeof resolveExportFormat>[0];
  resolveExportFormat(tview);
  return { tview, manifest, runtime, host, panel, canvas, exported };
}

/** The export panel over that tool, with the Imprint box and what a link would say. */
function mountPanel(opened: ReturnType<typeof open>) {
  const { tview, manifest, runtime, host, panel, canvas, exported } = opened;
  const actions = renderActions(panel as never, manifest as never, runtime as never, canvas, host as never, () => {},
    (async (fn: () => unknown) => fn()) as never, tview.exportDefaults as never, null, () => {}, null, '/', null, false, {});
  const box = () => panel.querySelector<HTMLInputElement>('[data-action="imprint"]');
  return {
    box,
    /** Whether the "Content claims" section, which holds the box, is unfolded. */
    unfolded: () => panel.querySelector('[data-protection-section]')!.classList.contains('is-open'),
    tick(on: boolean) {
      box()!.checked = on;
      box()!.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    },
    link: () => collectExportParams(panel as unknown as HTMLElement).filter((part) => part.startsWith('imprint')),
    /** The Imprint option of the downloaded file. */
    async download(): Promise<unknown> {
      exported.length = 0;
      panel.querySelector<HTMLElement>('[data-action="download"]')!.click();
      // The download reports progress; the thumbnail taken for export history does not.
      const file = () => exported.find((e) => typeof e.opts.onProgress === 'function');
      for (let i = 0; i < 100 && !file(); i++) await new Promise((r) => setTimeout(r, 10));
      assert.ok(file(), 'the download reached the export bridge');
      return file()!.opts.imprint ?? false;
    },
    dispose: () => actions?.dispose?.(),
  };
}

test('a tool that starts without the Imprint opens with the box unticked, and its link says nothing', async () => {
  const p = mountPanel(open(STARTS_WITHOUT));
  assert.equal(p.box()!.checked, false);
  assert.equal(p.unfolded(), false, 'the tool\'s own default does not open the section');
  assert.deepEqual(p.link(), [], 'nor is it a choice, so the link does not state it');
  assert.equal(await p.download(), false);
  p.dispose();
});

test('ticking the box adds the Imprint, and the link carries that choice to the next person', async () => {
  const p = mountPanel(open(STARTS_WITHOUT));
  p.tick(true);
  assert.deepEqual(p.link(), ['imprint=1']);
  assert.equal(await p.download(), true);
  p.dispose();

  const next = mountPanel(open(STARTS_WITHOUT, 'imprint=1'));
  assert.equal(next.box()!.checked, true);
  assert.equal(next.unfolded(), true, 'a link that set the box shows it');
  assert.deepEqual(next.link(), ['imprint=1'], 'the address keeps the choice it was opened with');
  next.tick(false);
  assert.deepEqual(next.link(), []);
  next.dispose();
});

test('every other tool is as before: ticked, silent, and imprint=0 when someone unticks the box', async () => {
  const p = mountPanel(open({}));
  assert.equal(p.box()!.checked, true);
  assert.deepEqual(p.link(), []);
  assert.equal(await p.download(), true);
  p.tick(false);
  assert.deepEqual(p.link(), ['imprint=0']);
  assert.equal(await p.download(), false);
  p.dispose();

  const opted = mountPanel(open({}, 'imprint=0'));
  assert.equal(opted.box()!.checked, false);
  assert.deepEqual(opted.link(), ['imprint=0']);
  opted.dispose();
});

for (const [render, more] of [[{ c2pa: false }, {}], [{}, { privacy: 'on-device' }]] as const) {
  test(`web links keep the Imprint on without credentials for ${JSON.stringify({ render, ...more })}`, async () => {
    const { tview, exported } = open(render, 'format=png&export', more);
    await linkExport(tview);
    assert.equal(exported[0]!.opts.imprint, true);
    assert.equal(exported[0]!.opts.c2pa, undefined);

    const p = mountPanel(open(render, '', more));
    assert.equal(p.box()!.checked, true);
    assert.deepEqual(p.link(), []);
    p.tick(false);
    assert.deepEqual(p.link(), ['imprint=0']);
    p.dispose();
  });
}

test('the panel never offers an Imprint box for a vector tool', () => {
  const vector = mountPanel(open({ ...STARTS_WITHOUT, formats: ['svg'] }));
  assert.equal(vector.box(), null);
  assert.deepEqual(vector.link(), [], 'no box is not a choice');
  vector.dispose();
});

test('starting without the Imprint leaves Content Credentials on', () => {
  const { tview } = open(STARTS_WITHOUT);
  assert.equal(tview.exportDefaults.imprint, false);
  assert.equal(tview.exportDefaults.c2pa, undefined, 'nobody said, so the credential card reads its own default');
  assert.equal(open({}).tview.exportDefaults.imprint, undefined, 'and a tool that says nothing is untouched');
});

for (const [render, query, imprint] of [
  [STARTS_WITHOUT, '', undefined],
  [STARTS_WITHOUT, '&imprint=1', true],
  [{}, '', true],
  [{}, '&imprint=0', undefined],
] as const) {
  test(`a link export of a tool with render ${JSON.stringify(render)} and "${query}" has imprint ${imprint}`, async () => {
    const { tview, exported } = open(render, `format=png&export${query}`);
    await linkExport(tview);
    assert.equal(exported.length, 1);
    assert.equal(exported[0]!.opts.imprint, imprint);
    assert.equal(exported[0]!.opts.c2pa, true, 'the file is signed either way');
  });
}
