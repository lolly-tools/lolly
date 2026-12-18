// SPDX-License-Identifier: MPL-2.0
/**
 * tool-actions (export bar) - the SEQUENCE duration contract.
 *
 * A timed composition's artboard carries [data-sequence] + data-seq-ms="<derived
 * length>". The export bar must take its Duration from THAT, keep following it as
 * the timeline changes, stop following it the moment the user types their own
 * value, and flag that user value out to the export opts as `durationUserSet` so
 * the tool hook leaves it alone. "Record live" is SUPPRESSED for a sequence - the
 * compositor is the only motion path there - and untouched for every other tool;
 * there are guards below for both halves of that.
 *
 * Section 5 covers the other half of the sequence export bar: the "Frames" contact
 * sheet control (spec section 4.6) - present only for a timed composition on a still
 * format, and the sole source of `opts.cuts`.
 *
 * Everything here is driven through the REAL renderActions against a jsdom canvas:
 * the assertions read the rendered DOM and the opts object the export actually
 * receives. The runtime/host stubs are inputs to the subject, not the subject -
 * nothing asserts that a stub was called.
 *
 * NOT covered here (needs a browser): the live-capture path itself, MediaRecorder,
 * and whether bridge/export.ts + the sequence-studio hook consume durationUserSet
 * the way the contract says (that's the sibling module's coverage).
 *
 * Run directly:  node --test shells/web/src/views/tool-actions.test.ts
 */

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

// The web shell writes browser-style '.js' specifiers that Vite resolves to the
// '.ts' source. Node doesn't, so map them here (and stub CSS module imports the
// same way the timeline-panel suite does).
registerHooks({
  resolve(spec: string, ctx: { parentURL?: string }, next: (s: string, c: unknown) => unknown) {
    if (spec.endsWith('.js') && spec.startsWith('.') && ctx.parentURL) {
      const js = new URL(spec, ctx.parentURL);
      if (!existsSync(fileURLToPath(js))) {
        const ts = new URL(spec.replace(/\.js$/, '.ts'), ctx.parentURL);
        if (existsSync(fileURLToPath(ts)))
          return { url: ts.href, format: 'module-typescript', shortCircuit: true };
      }
    }
    return next(spec, ctx);
  },
  load(url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) {
    if (url.endsWith('.css'))
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    return next(url, ctx);
  },
} as Parameters<typeof registerHooks>[0]);

const dom = new JSDOM('<!DOCTYPE html><body></body>', {
  pretendToBeVisual: true,
  url: 'https://example.test/',
});
for (const k of [
  'window',
  'document',
  'HTMLElement',
  'HTMLCanvasElement',
  'Element',
  'Node',
  'Event',
  'CustomEvent',
  'MouseEvent',
  'getComputedStyle',
  'MutationObserver',
  'customElements',
  'Blob',
  'location',
  'localStorage',
]) {
  try {
    (globalThis as Record<string, unknown>)[k] = (dom.window as unknown as Record<string, unknown>)[
      k
    ];
  } catch {
    /* getter-only global */
  }
}
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) =>
  dom.window.requestAnimationFrame(cb)) as typeof requestAnimationFrame;
// jsdom ships Blob.arrayBuffer() from 26 on, but did not before, and the line
// above puts the jsdom Blob on the global. Without it any export path that reads
// bytes back out of a finished blob threw, and the download handler's catch
// swallowed it: the multi-page fan-out zipped nothing, printed "Export failed:
// f.blob.arrayBuffer is not a function", and the tests around it still passed.
// The fill-in below is conditional, so on a jsdom that has the reader it is a
// no-op and the fan-out runs against the platform's own.
{
  const proto = dom.window.Blob.prototype as unknown as {
    arrayBuffer?: () => Promise<ArrayBuffer>;
  };
  if (!proto.arrayBuffer) {
    proto.arrayBuffer = function (this: Blob): Promise<ArrayBuffer> {
      return new Promise((resolve, reject) => {
        const reader = new dom.window.FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error ?? new Error('blob read failed'));
        reader.readAsArrayBuffer(this as unknown as Parameters<FileReader['readAsArrayBuffer']>[0]);
      });
    };
  }
}

// tool-actions.ts probes recording support ONCE at module load (the VIDEO const)
// and gates the whole animated-params row on it, so the probes have to answer
// before the import below. This is capability plumbing, not the code under test.
class FakeRecorder {
  static isTypeSupported(): boolean {
    return true;
  }
}
(globalThis as Record<string, unknown>).MediaRecorder = FakeRecorder;
(dom.window as unknown as Record<string, unknown>).MediaRecorder = FakeRecorder;
(
  dom.window.HTMLCanvasElement.prototype as unknown as { captureStream: () => unknown }
).captureStream = () => ({});
// jsdom has no 2D context; the TIFF probe (also module-load) calls getContext and
// logs a "not implemented" wall of text otherwise. Returning null is the honest
// answer - no readback - and only affects the TIFF format option, not this suite.
(dom.window.HTMLCanvasElement.prototype as unknown as { getContext: () => null }).getContext = () =>
  null;
// liveCaptureSupport() also needs a display-capture source, else the "Record live"
// toggle is never rendered at all and test 4 would pass vacuously. Node has its own
// read-only `navigator`, so the jsdom one has to be installed with defineProperty.
Object.defineProperty(dom.window.navigator, 'mediaDevices', {
  value: { getDisplayMedia: () => Promise.resolve({}) },
  configurable: true,
});
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });

const { renderActions, extFor } = await import('./tool-actions.ts');

// ── harness ──────────────────────────────────────────────────────────────────

interface Harness {
  licence: () => string | null;
  /** The runtime's design-system record switch (plans/319), when the mount gave it one. */
  madeWith: () => boolean | null;
  /** How many times the panel asked the runtime for the record's preview. */
  madeWithReads: () => number;
  panel: HTMLElement;
  canvas: HTMLElement;
  stage: HTMLElement | null;
  duration: () => HTMLInputElement;
  liveLabel: () => HTMLElement | null;
  /** Only the exports that carry the video params - the thumbnail capture the
   *  export-history record takes is a second, unrelated runtime.export call. */
  exports: () => Array<{ format: string; opts: Record<string, unknown> }>;
  /** Every exportUnscaled(fn, opts) call, with the formats exported INSIDE it - the
   *  export-history thumbnail capture also wraps itself, so the shutter decision can
   *  only be judged against the call that produced the actual format. */
  unscaled: () => Array<{ shutter?: boolean; formats: string[] }>;
  /** Every DOWNLOAD export, any format. `onProgress` is the discriminator: the
   *  download builds it, the export-history thumbnail capture doesn't. */
  downloads: () => Array<{ format: string; opts: Record<string, unknown> }>;
  /** Every runtime export, including a provider send. */
  renders: () => Array<{ format: string; opts: Record<string, unknown> }>;
  /** The "Frames" (contact sheet) row, or null when it isn't in the panel at all. */
  framesRow: () => HTMLElement | null;
  framesInput: () => HTMLInputElement | null;
  setFormat: (f: string) => void;
  download: () => void;
  /** The post-export "add your details" line, or null when it wasn't offered. */
  ask: () => HTMLElement | null;
  /** Every file handed to host.export.download, in order - name included, because
   *  the sidecar-caption option changes it from `<name>.mp4` to `<name>.zip`. */
  saved: () => Array<{ name: string; blob: Blob }>;
  /** Every profile the panel wrote back, in order. */
  profileWrites: () => Array<Record<string, unknown>>;
  /** Every runtime.setInput(id, value) the panel made, in order. */
  inputWrites: () => Array<{ id: string; value: unknown }>;
  /** Every host.state.save(slot, data) the panel made, in order. */
  stateWrites: () => Array<{ slot: string; data: Record<string, unknown> }>;
  /** Change a model value the way the sidebar would, then notify the panel. */
  setModel: (id: string, value: unknown) => void;
  /** What renderActions returned to the tool view. */
  api: ReturnType<typeof renderActions>;
  dispose: () => void;
}

/** Mount the export bar over a canvas that is (or isn't) a timed composition.
 *  `profile` installs a profile store on the host (absent by default, the way a
 *  host without one behaves). */
function mount({
  seqMs,
  clipMs = null,
  videoDuration = 12,
  formats = ['webm', 'mp4', 'png'],
  profile,
  model = [],
  toolId = 'sequence-studio',
  exportDefaults = {},
  portable = false,
  licence,
  inputs = [],
  state,
  experience = {},
  madeWith,
  privacy,
  render,
}: {
  /** The render block in effect, as the engine's runtime answers (`render.when`). */
  render?: (manifestRender: Record<string, unknown>) => Record<string, unknown>;
  seqMs: number | null /** A bed's own length stamped as data-clip-ms (the audiogram). */;
  clipMs?: number | null;
  videoDuration?: number;
  formats?: string[];
  profile?: Record<string, unknown>;
  /** The URL-driven defaults tool.ts passes (a link's ?fps=/?seconds=/... arrive as `video`). */ exportDefaults?: Record<
    string,
    unknown
  >;
  /** The runtime's input model - only the tests that read it pass one. */
  model?: Array<Record<string, unknown>>;
  toolId?: string;
  portable?: boolean;
  /** Give the runtime the declared-licence pair, holding this initial value. */
  licence?: string | null;
  /** The manifest's inputs (none by default). */
  inputs?: Array<Record<string, unknown>>;
  /** A real state bridge in place of the recording stub (the history tests). */
  state?: unknown;
  /** More of the experience tool.ts passes (history participation). */
  experience?: Record<string, unknown>;
  /** Give the runtime the design-system record pair (plans/319): what its preview
   *  returns, and the switch's starting state. */
  madeWith?: { preview: Record<string, unknown> | null; on?: boolean };
  /** The manifest's privacy class (`on-device` for a utility). */
  privacy?: string;
}): Harness {
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  doc.body.append(panel, canvas);

  let stage: HTMLElement | null = null;
  if (seqMs != null) {
    stage = doc.createElement('div');
    stage.setAttribute('data-sequence', '');
    stage.setAttribute('data-seq-ms', String(seqMs));
    canvas.appendChild(stage);
  } else if (clipMs != null) {
    stage = doc.createElement('div');
    stage.setAttribute('data-clip-ms', String(clipMs));
    canvas.appendChild(stage);
  }

  const seen: Array<{ format: string; opts: Record<string, unknown> }> = [];
  const manifest = {
    id: toolId,
    name: 'Sequence Studio',
    version: '1.0.0',
    inputs,
    render: { width: 1920, height: 1080, formats, video: { wait: 0, duration: videoDuration } },
    ...(privacy ? { privacy } : {}),
  };
  const live = model.map((i) => ({ ...i }));
  const subscribers: Array<() => void> = [];
  const inputWrites: Array<{ id: string; value: unknown }> = [];
  let held: string | null = licence ?? null;
  let madeWithOn = madeWith?.on ?? true;
  let madeWithReads = 0;
  const runtime = {
    ...(licence !== undefined ? {
      setOutputLicence: (id: string | null) => { held = id; },
      outputLicence: () => held,
    } : {}),
    ...(madeWith ? {
      madeWith: () => madeWithOn,
      setMadeWith: (on: boolean) => { madeWithOn = on; },
      madeWithPreview: async () => { madeWithReads++; return madeWith.preview; },
    } : {}),
    ...(render ? { getRender: () => render(manifest.render) } : {}),
    getModel: () => live,
    setInput: async (id: string, value: unknown) => {
      inputWrites.push({ id, value });
      const item = live.find((i) => i.id === id);
      if (item) item.value = value;
      subscribers.forEach((fn) => fn());
    },
    setInputNoHistory: async () => {},
    subscribe: (fn: () => void) => {
      subscribers.push(fn);
      return () => { const i = subscribers.indexOf(fn); if (i >= 0) subscribers.splice(i, 1); };
    },
    refresh: () => {},
    hasFrameHook: false,
    isLive: () => false,
    // The emoji feed automatic history listens to; only the history test mounts history.
    onEmojiChange: () => () => {},
    export: async (_node: unknown, format: string, opts: Record<string, unknown>) => {
      seen.push({ format, opts: { ...opts } });
      return new dom.window.Blob(['x'], { type: 'video/webm' });
    },
  };
  const profileWrites: Array<Record<string, unknown>> = [];
  const stateWrites: Array<{ slot: string; data: Record<string, unknown> }> = [];
  // What actually reached the user, in order: the sidecar-caption path turns one
  // file into a zip, and the name is the only place that shows.
  const saved: Array<{ name: string; blob: Blob }> = [];
  const host = {
    assets: { query: async () => [] },
    state: state ?? {
      save: async (slot: string, data: Record<string, unknown>) => {
        stateWrites.push({ slot, data });
      },
      load: async () => null,
    },
    export: {
      download: async (blob: Blob, name: string) => {
        saved.push({ name, blob });
      },
    },
    ...(profile
      ? {
          profile: {
            get: async () => ({ ...profile }),
            set: async (p: Record<string, unknown>) => {
              profileWrites.push(p);
            },
          },
        }
      : {}),
  };

  const unscaledCalls: Array<{ shutter?: boolean; formats: string[] }> = [];
  const actions = renderActions(
    panel as never,
    manifest as never,
    runtime as never,
    canvas,
    host as never,
    () => {},
    (async (fn: () => unknown, o: { shutter?: boolean } = {}) => {
      const before = seen.length;
      try {
        return await fn();
      } finally {
        unscaledCalls.push({ ...o, formats: seen.slice(before).map((e) => e.format) });
      }
    }) as never,
    exportDefaults as never, null, () => {}, null, '/', null, false, { portable, ...experience }
  );

  return {
    panel,
    canvas,
    stage,
    exports: () => seen.filter((e) => 'durationUserSet' in e.opts),
    unscaled: () => unscaledCalls,
    downloads: () => seen.filter((e) => typeof e.opts.onProgress === 'function'),
    renders: () => seen,
    duration: () => panel.querySelector('[data-action="video-duration"]') as HTMLInputElement,
    liveLabel: () => panel.querySelector('[data-live-capture]') as HTMLElement | null,
    framesRow: () => panel.querySelector('[data-seq-still-only]') as HTMLElement | null,
    framesInput: () =>
      panel.querySelector('[data-action="export-cuts"]') as HTMLInputElement | null,
    setFormat: (f: string) => {
      const sel = panel.querySelector('[data-action="format"]') as HTMLSelectElement;
      sel.value = f;
      sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    },
    download: () =>
      (panel.querySelector('[data-action="download"]') as HTMLElement).dispatchEvent(
        new dom.window.MouseEvent('click', { bubbles: true })
      ),
    ask: () => panel.querySelector('.export-details-ask') as HTMLElement | null,
    licence: () => held,
    madeWith: () => (madeWith ? madeWithOn : null),
    madeWithReads: () => madeWithReads,
    saved: () => saved,
    profileWrites: () => profileWrites,
    inputWrites: () => inputWrites,
    stateWrites: () => stateWrites,
    setModel: (id: string, value: unknown) => {
      const item = live.find((i) => i.id === id);
      if (item) item.value = value;
      subscribers.forEach((fn) => fn());
    },
    api: actions,
    dispose: () => actions?.dispose?.(),
  };
}

/** Let the MutationObserver callback (a microtask) run. */
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

// Render settings that follow an input (`render.when`): the bar is built from the block
// in effect, so the mount after a mode flip holds the other mode's controls and none of
// the first one's. The flip itself is a new mount (views/tool-render-mode.ts).
test('the export bar is built from the render block in effect, not from the manifest block', () => {
  const inputs = [{ id: 'mode', type: 'select' }];
  const make = mount({ seqMs: null, formats: ['png', 'svg'], inputs, toolId: 'two-modes', render: (own) => own });
  assert.ok(make.panel.querySelector('[data-action="format"]'), 'make mode: the format picker');
  assert.ok(make.panel.querySelector('[data-action="download"]'), 'make mode: Download');
  assert.ok(make.panel.querySelector('[data-action="copy"]'), 'make mode: Copy');
  make.dispose();

  // The same manifest, mounted while the keyed input holds the other value.
  const scan = mount({ seqMs: null, formats: ['png', 'svg'], inputs, toolId: 'two-modes',
    render: (own) => ({ ...own, export: false, webPreview: true, actions: [] }) });
  assert.equal(scan.panel.innerHTML, '', 'scan mode: no bar, no sheet');
  assert.equal(scan.panel.querySelector('[data-action="download"], [data-action="copy"], [data-action="format"], [data-action="save"]'), null);
  scan.dispose();

  // No export, the default actions: the document is still kept, so Save stays.
  const kept = mount({ seqMs: null, formats: ['png', 'svg'], inputs, toolId: 'two-modes',
    render: (own) => ({ ...own, export: false }) });
  assert.ok(kept.panel.querySelector('[data-action="save"]'));
  assert.equal(kept.panel.querySelector('[data-action="download"], [data-action="format"]'), null);
  kept.dispose();
});

test('the actions under `set` choose the buttons of an exporting mode', () => {
  const only = mount({ seqMs: null, formats: ['png'], toolId: 'two-modes',
    render: (own) => ({ ...own, actions: ['download'] }) });
  assert.ok(only.panel.querySelector('[data-action="download"]'));
  assert.equal(only.panel.querySelector('[data-action="copy"]'), null);
  assert.equal(only.panel.querySelector('[data-action="save"]'), null);
  only.dispose();
});

test('the portable mount offers .lolly for a single-format tool and never sends that choice to the renderer', async () => {
  const h = mount({ seqMs: null, formats: ['png'], portable: true });
  assert.ok(h.panel.querySelector('option[value="lolly"]'));
  h.setFormat('lolly'); h.download(); await settle();
  assert.equal(h.renders().length, 0);
  h.setFormat('png'); h.download(); await settle();
  assert.equal(h.downloads()[0]?.format, 'png');
  h.dispose();
});

test('portable exports honour withheld downloads and a format allowlist', async () => {
  const { setExportPolicy } = await import('../lib/export-policy.ts');
  try {
    for (const policy of [
      { canDownload: false, canRequestApproval: false },
      { canDownload: true, canRequestApproval: false, formats: { 'sequence-studio': ['png'] } },
    ]) {
      setExportPolicy(policy);
      const h = mount({ seqMs: null, formats: ['png'], portable: true });
      assert.equal(h.panel.querySelector('option[value="lolly"]'), null);
      h.dispose();
    }
  } finally { setExportPolicy(undefined); }
});

test('Design runs mounted assurance only while Export is open', async () => {
  const h = mount({
    seqMs: null,
    formats: ['png'],
    toolId: 'design',
    model: [
      {
        id: 'boxes',
        value: [
          {
            id: 'title',
            kind: 'text',
            name: 'Headline',
            text: 'A long headline',
            x: 0,
            y: 0,
            w: 100,
            h: 30,
          },
        ],
      },
    ],
  });
  const box = document.createElement('div');
  box.className = 'lolly-box';
  box.dataset.boxId = 'title';
  box.style.backgroundColor = 'rgb(255, 255, 255)';
  const text = document.createElement('div');
  text.className = 'lolly-box-text';
  text.style.color = 'rgb(0, 0, 0)';
  text.style.fontFamily = 'sans-serif';
  text.textContent = 'A long headline';
  box.appendChild(text);
  h.canvas.appendChild(box);
  Object.defineProperties(box, {
    clientWidth: { configurable: true, value: 100 },
    clientHeight: { configurable: true, value: 30 },
  });
  Object.defineProperties(text, {
    scrollWidth: { configurable: true, value: 180 },
    scrollHeight: { configurable: true, value: 30 },
  });

  const card = h.panel.querySelector<HTMLElement>('[data-preflight-section]')!;
  assert.ok(card, 'Design gets the assurance affordance without the generic preflight flag');
  assert.equal(
    card.style.display,
    'none',
    'mounted checks do not run behind a closed Export surface'
  );

  h.panel.dispatchEvent(new dom.window.CustomEvent('lolly:export-open'));
  for (let attempt = 0; attempt < 50 && !card.querySelector('[data-preflight-verdict]')!.textContent!.includes('to fix'); attempt++) {
    await settle();
  }
  assert.equal(card.style.display, 'flex');
  assert.match(card.querySelector('[data-preflight-verdict]')!.textContent!, /to fix/);

  h.panel.dispatchEvent(new dom.window.CustomEvent('lolly:export-close'));
  assert.equal(card.style.display, 'none', 'closing Export clears the mounted audit result');
  h.dispose();
});

test('fidelity warnings scan only an open Export panel and follow the painted canvas', () => {
  const h = mount({ seqMs: null, formats: ['png', 'svg', 'pdf'] });
  const effect = document.createElement('div');
  effect.style.backdropFilter = 'blur(5px)';
  h.canvas.appendChild(effect);
  const warning = h.panel.querySelector<HTMLElement>('[data-fidelity-warning-text]')!.parentElement!;
  const computedStyle = globalThis.getComputedStyle;
  let reads = 0;
  globalThis.getComputedStyle = (node, pseudo) => {
    if (node === h.canvas || h.canvas.contains(node)) reads++;
    const style = computedStyle(node, pseudo);
    // jsdom does not compute backdrop-filter yet; preserve the live test value.
    if (node === effect) Object.defineProperty(style, 'backdropFilter', { value: effect.style.backdropFilter });
    return style;
  };
  const paint = () => h.canvas.dispatchEvent(new dom.window.CustomEvent('lolly-canvas-painted'));
  try {
    h.setModel('boxes', []);
    paint();
    h.setFormat('pdf');
    assert.equal(reads, 0, 'closed Export does no canvas style scans');
    h.panel.dispatchEvent(new dom.window.CustomEvent('lolly:export-open'));
    assert.ok(reads > 0);
    assert.equal(warning.hidden, false);
    assert.match(warning.textContent!, /frosted glass/);
    const beforeInput = reads;
    h.setModel('boxes', []);
    assert.equal(reads, beforeInput, 'model notification must not read the old canvas');
    effect.style.backdropFilter = 'none';
    paint();
    assert.equal(warning.hidden, true, 'warning clears after the new canvas is painted');
    effect.style.backdropFilter = 'blur(5px)';
    paint();
    assert.equal(warning.hidden, false);
    h.setFormat('svg');
    assert.equal(warning.hidden, true, 'SVG keeps the blur');
    effect.style.transform = 'matrix3d(1,0,0,-0.002,0,1,0,0,0,0,1,0,0,0,0,1)';
    paint();
    assert.match(warning.textContent!, /Tilted layers/);
    assert.equal(warning.hidden, false);
    h.panel.dispatchEvent(new dom.window.CustomEvent('lolly:export-close'));
    const beforeClose = reads;
    paint();
    assert.equal(reads, beforeClose);
    assert.equal(warning.hidden, true);
    h.panel.dispatchEvent(new dom.window.CustomEvent('lolly:export-open'));
    assert.equal(warning.hidden, false, 'reopening refreshes the warning');
    h.dispose();
    const beforeDispose = reads;
    h.panel.dispatchEvent(new dom.window.CustomEvent('lolly:export-open'));
    paint();
    assert.equal(reads, beforeDispose, 'disposed panels release their listeners');
  } finally {
    globalThis.getComputedStyle = computedStyle;
    h.dispose();
  }
});

// ── 1. the field is seeded from the timeline, not the manifest ───────────────

test('sequence: Duration is seeded from data-seq-ms, not render.video.duration', () => {
  const h = mount({ seqMs: 6000, videoDuration: 12 });
  assert.equal(h.duration().value, '6', 'a 6s timeline must show 6s, not the manifest 12');
});

test('sequence: sub-second timelines keep centisecond precision', () => {
  assert.equal(mount({ seqMs: 9500 }).duration().value, '9.5');
  assert.equal(mount({ seqMs: 1234 }).duration().value, '1.23');
});

test('no sequence: Duration still comes from the manifest, unchanged', () => {
  const h = mount({ seqMs: null, videoDuration: 12 });
  assert.equal(h.duration().value, '12');
});

// ── 1b. a bed's own length (data-clip-ms, the audiogram) ─────────────────────

test('clip: Duration is seeded from data-clip-ms so the field shows what the export runs to', () => {
  const h = mount({ seqMs: null, clipMs: 84886, videoDuration: 8 });
  assert.equal(h.duration().value, '84.89', 'an 85s bed must show 85s, not the manifest 8');
  assert.equal(h.duration().max, '3600', 'the 60s ceiling yields to a long bed');
});

test('clip: a nonsense data-clip-ms leaves the manifest default alone', () => {
  const h = mount({ seqMs: null, clipMs: null, videoDuration: 8 });
  const stray = dom.window.document.createElement('div');
  stray.setAttribute('data-clip-ms', 'soon');
  h.canvas.appendChild(stray);
  assert.equal(h.duration().value, '8');
});

test('clip: a bed is not a timed composition - Record live stays offered', () => {
  const h = mount({ seqMs: null, clipMs: 84886 });
  assert.equal(h.liveLabel()!.style.display, 'flex');
  assert.equal(h.liveLabel()!.dataset.suppressed, undefined);
});

test('clip: a user edit wins over the bed length and reaches the export as durationUserSet', async () => {
  const h = mount({ seqMs: null, clipMs: 84886 });
  h.duration().value = '6';
  h.duration().dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  h.stage!.setAttribute('data-clip-ms', '90000');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(h.duration().value, '6', 'the typed value is not re-seeded by a re-stamp');
});

// ── 1c. a link's video controls (?fps= ?seconds= ?wait= ?codec= ?vq=) ────────

test('video params: a link seeds Duration, Start after and the Pro selects', () => {
  const h = mount({
    seqMs: 6000,
    videoDuration: 12,
    exportDefaults: { video: { fps: 60, seconds: 4, wait: 2, codec: 'h264', quality: 'best' } },
  });
  assert.equal(
    h.duration().value,
    '4',
    'seconds= beats the timeline-derived length: it is a deliberate instruction'
  );
  assert.equal(h.panel.querySelector<HTMLInputElement>('[data-action="video-wait"]')!.value, '2');
  assert.equal(h.panel.querySelector<HTMLSelectElement>('[data-action="video-fps"]')!.value, '60');
  assert.equal(
    h.panel.querySelector<HTMLSelectElement>('[data-action="video-codec"]')!.value,
    'avc1.640033'
  );
  assert.equal(
    h.panel.querySelector<HTMLSelectElement>('[data-action="video-quality"]')!.value,
    'best'
  );
});

test('video params: a seconds= link counts as user-set, so a re-stamped timeline does not re-seed it', async () => {
  const h = mount({ seqMs: 6000, exportDefaults: { video: { seconds: 4 } } });
  h.stage!.setAttribute('data-seq-ms', '9000');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(h.duration().value, '4');
});

test('video params: an fps the select does not offer leaves the select on Auto', () => {
  const h = mount({ seqMs: null, exportDefaults: { video: { fps: 45 } } });
  assert.equal(h.panel.querySelector<HTMLSelectElement>('[data-action="video-fps"]')!.value, '');
});

// ── 2. the ceiling ───────────────────────────────────────────────────────────

test('sequence: the 60s recording ceiling is raised to the timeline ceiling', () => {
  assert.equal(mount({ seqMs: 6000 }).duration().max, '3600');
  assert.equal(mount({ seqMs: null }).duration().max, '60', 'other tools keep 60s');
});

test('sequence: a timeline longer than 60s seeds its real length', async () => {
  const h = mount({ seqMs: 6000 });
  h.stage!.setAttribute('data-seq-ms', '125000');
  await settle();
  assert.equal(h.duration().value, '125');
});

// ── 3. re-sync, and the user-intervention flag that stops it ─────────────────

test('sequence: trimming the timeline re-syncs the Duration field', async () => {
  const h = mount({ seqMs: 12000 });
  assert.equal(h.duration().value, '12');
  h.stage!.setAttribute('data-seq-ms', '6000');
  await settle();
  assert.equal(h.duration().value, '6', 'a trim must pull the export duration down with it');
});

test('sequence: an artboard replaced wholesale by a re-render still re-syncs', async () => {
  const h = mount({ seqMs: 12000 });
  h.stage!.remove();
  const fresh = dom.window.document.createElement('div');
  fresh.setAttribute('data-sequence', '');
  fresh.setAttribute('data-seq-ms', '4000');
  h.canvas.appendChild(fresh);
  await settle();
  assert.equal(h.duration().value, '4');
});

test('sequence: a user edit stops the re-sync for good', async () => {
  const h = mount({ seqMs: 12000 });
  const d = h.duration();
  d.value = '20';
  d.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  h.stage!.setAttribute('data-seq-ms', '6000');
  await settle();
  assert.equal(d.value, '20', 'the timeline must not overwrite a deliberate user value');
});

test('sequence ranges own export duration even when an old hidden duration control changes', async () => {
  const h = mount({ seqMs: 12000 });
  const download = h.panel.querySelector('[data-action="download"]') as HTMLElement;

  download.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  await settle();
  assert.equal(h.exports().length, 1);
  assert.equal(
    h.exports()[0]!.opts.durationUserSet,
    false,
    'an auto-derived duration is NOT a user value'
  );
  assert.equal(h.exports()[0]!.opts.duration, 12);

  const d = h.duration();
  d.value = '20';
  d.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  download.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  await settle();
  assert.equal(h.exports().length, 2);
  assert.equal(h.exports()[1]!.opts.durationUserSet, false);
  assert.equal(h.exports()[1]!.opts.duration, 20);
});

// ── 4. Record live is hidden for a sequence, offered everywhere else ─────────
// Andy, 2026-07-27, after testing a real take: "live record mode doesn't play or
// work but this method is fast". Screen-recording a sequence in real time has no
// upside over the compositor (same output, deterministic, ~30x realtime) and did
// not actually animate, so the control is suppressed for a timed composition
// rather than shipped slower and wrong. Every OTHER tool keeps it untouched.

test('Record live is hidden for a sequence and offered for every other tool', () => {
  const seq = mount({ seqMs: 6000 });
  const plain = mount({ seqMs: null });
  assert.equal(seq.liveLabel()!.style.display, 'none', 'suppressed for a timed composition');
  assert.equal(seq.liveLabel()!.dataset.suppressed, '1');
  assert.equal(plain.liveLabel()!.style.display, 'flex', 'untouched for an ordinary video tool');
  assert.equal(plain.liveLabel()!.dataset.suppressed, undefined);
});

test('a format switch does not hand Record live back on a sequence', () => {
  // The format-change handler re-shows every [data-video-only] control; without the
  // data-suppressed check it would undo the hide on the first format change.
  const h = mount({ seqMs: 6000 });
  const fmt = h.panel.querySelector('[data-action="format"]') as HTMLSelectElement;
  fmt.value = 'mp4';
  fmt.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(h.liveLabel()!.style.display, 'none');
});

test('a box ticked before the tool became a sequence cannot leave opts.live set', async () => {
  // The suppression un-ticks on the way out: a hidden control must not still be
  // steering the export away from the compositor.
  const h = mount({ seqMs: null });
  (h.panel.querySelector('[data-action="video-live"]') as HTMLInputElement).checked = true;
  // The canvas only BECOMES a timed composition now - the harness builds no stage
  // for a non-sequence tool, so this is what the MutationObserver has to notice.
  const stage = dom.window.document.createElement('div');
  stage.setAttribute('data-sequence', '');
  stage.setAttribute('data-seq-ms', '7000');
  h.canvas.appendChild(stage);
  await settle();
  assert.equal(
    (h.panel.querySelector('[data-action="video-live"]') as HTMLInputElement).checked,
    false
  );
  (h.panel.querySelector('[data-action="download"]') as HTMLElement).dispatchEvent(
    new dom.window.MouseEvent('click', { bubbles: true })
  );
  await settle();
  assert.notEqual(h.exports()[0]!.opts.live, true, 'the compositor must get the export');
  assert.equal(h.exports()[0]!.opts.duration, 7, 'and it still renders the timeline length');
});

// ── 5. "Frames" - the contact sheet (plans/51-fable-timeline-editing.md section 4.6) ────
// A still export of a sequence renders the playhead frame. `cuts=N` instead samples
// N stills at equal midpoint intervals across the timeline - a zip for raster/SVG,
// N pages for PDF. The control belongs to timed compositions on still formats ONLY,
// and `opts.cuts` is the pinned name the export bridge reads.

const STILL = { formats: ['png', 'pdf', 'webm'] };

test('Frames is absent for a tool that is not a timed composition', () => {
  const h = mount({ seqMs: null, ...STILL });
  assert.equal(h.framesRow(), null, 'no sequence, no contact sheet');
  assert.equal(h.framesInput(), null);
});

test('Frames is hidden for a sequence on a motion format', () => {
  const h = mount({ seqMs: 6000, formats: ['webm', 'png'] }); // initial format = webm
  assert.equal(h.framesRow()!.style.display, 'none', 'a video has frames by definition');
});

test('Frames is shown for a sequence on a still format, defaulting to 1', () => {
  const h = mount({ seqMs: 6000, ...STILL }); // initial format = png
  assert.equal(h.framesRow()!.style.display, 'flex');
  assert.equal(h.framesInput()!.value, '1', 'the default is the playhead frame');
  assert.equal(h.framesInput()!.min, '1');
  assert.equal(h.framesInput()!.max, '64', 'bounded - a contact sheet is for human review');
});

test('Frames appears and disappears across a format switch', () => {
  const h = mount({ seqMs: 6000, ...STILL });
  h.setFormat('webm');
  assert.equal(h.framesRow()!.style.display, 'none');
  h.setFormat('pdf');
  assert.equal(h.framesRow()!.style.display, 'flex', 'PDF takes N pages');
  h.setFormat('png');
  assert.equal(h.framesRow()!.style.display, 'flex');
});

test('Frames appears when a plain canvas BECOMES a timed composition, and goes when it stops', async () => {
  const h = mount({ seqMs: null, ...STILL });
  assert.equal(h.framesRow(), null);
  const stage = dom.window.document.createElement('div');
  stage.setAttribute('data-sequence', '');
  stage.setAttribute('data-seq-ms', '8000');
  h.canvas.appendChild(stage);
  await settle();
  assert.equal(h.framesRow()!.style.display, 'flex', 'the same observer that re-seeds Duration');
  stage.remove();
  await settle();
  assert.equal(h.framesRow(), null, 'every clip deleted - no contact sheet either');
});

test('the Frames value reaches the export opts as opts.cuts', async () => {
  const h = mount({ seqMs: 6000, ...STILL });
  h.framesInput()!.value = '6';
  h.download();
  await settle();
  assert.equal(h.downloads().length, 1);
  assert.equal(h.downloads()[0]!.format, 'png');
  assert.equal(h.downloads()[0]!.opts.cuts, 6);
});

test('a nonsense Frames value coerces to 1, and the ceiling clamps', async () => {
  for (const [typed, want] of [
    ['', 1],
    ['0', 1],
    ['-3', 1],
    ['2.7', 2],
    ['999', 64],
  ] as Array<[string, number]>) {
    const h = mount({ seqMs: 6000, ...STILL });
    h.framesInput()!.value = typed;
    h.download();
    await settle();
    assert.equal(h.downloads()[0]!.opts.cuts, want, `"${typed}" → ${want}`);
  }
});

test('the default sequence export asks for a single frame', async () => {
  const h = mount({ seqMs: 6000, ...STILL });
  h.download();
  await settle();
  assert.equal(h.downloads()[0]!.opts.cuts, 1, 'the playhead frame - the untouched default path');
});

test('cuts never reaches the opts for a motion format or a non-sequence tool', async () => {
  const seq = mount({ seqMs: 6000, ...STILL });
  seq.setFormat('webm');
  seq.download();
  await settle();
  assert.equal('cuts' in seq.downloads()[0]!.opts, false, 'a video export has no contact sheet');

  const plain = mount({ seqMs: null, ...STILL });
  plain.download();
  await settle();
  assert.equal('cuts' in plain.downloads()[0]!.opts, false, 'ordinary tools are untouched');
});

// ── 6. the download extension follows the BYTES, not the requested format ─────
// A contact sheet (cuts > 1) of a still format returns a ZIP of N members while the
// format id still says png/pdf/svg. Without this the user downloads "sheet.png" that
// is really an archive and nothing will open it.

test('a zipped contact sheet downloads as .zip, not the still extension', () => {
  const z = new dom.window.Blob(['x'], { type: 'application/zip' });
  assert.equal(extFor('png', z), 'zip');
  assert.equal(extFor('pdf', z), 'zip');
  assert.equal(extFor('svg', z), 'zip');
});

test('a single-cut still keeps its own extension', () => {
  assert.equal(extFor('png', new dom.window.Blob(['x'], { type: 'image/png' })), 'png');
  // A multi-page PDF sheet is ONE pdf, not a zip - it must stay .pdf.
  assert.equal(extFor('pdf', new dom.window.Blob(['x'], { type: 'application/pdf' })), 'pdf');
});

test('the video container fallback still wins over the requested format', () => {
  assert.equal(extFor('mp4', new dom.window.Blob(['x'], { type: 'video/webm' })), 'webm');
});

// ── 7. the export shutter covers ANIMATED exports too ────────────────────────
// It used to be gated `shutter: !isAnimated`, on the reasoning that an animated
// format records the live canvas. That is true only of a LIVE take, which never
// reaches exportUnscaled at all - every other motion path composites off-screen,
// and `.export-shutter` is a sibling of #tool-canvas-outer so it is outside the
// captured subtree regardless. Meanwhile the resize shake is just as visible for
// video. A regression here puts a camera-iris inside someone's exported file, or
// puts the shake back on screen - neither is something a type checker will catch.

test('an animated export runs behind the shutter', async () => {
  const h = mount({ seqMs: 6000 });
  h.setFormat('mp4');
  h.download();
  await settle();
  assert.ok(
    h.unscaled().some((o) => o.shutter === true && o.formats.includes('mp4')),
    'the mp4 export itself must run inside a closed shutter'
  );
});

test('a still export still runs behind the shutter', async () => {
  const h = mount({ seqMs: null, formats: ['png', 'mp4'] });
  h.setFormat('png');
  h.download();
  await settle();
  assert.ok(
    h.unscaled().some((o) => o.shutter === true && o.formats.includes('png')),
    'png keeps the behaviour it always had'
  );
});

test('a LIVE take bypasses exportUnscaled entirely - the shutter would be filmed', async () => {
  const h = mount({ seqMs: null, formats: ['webm', 'png'] });
  h.setFormat('webm');
  const live = h.panel.querySelector('[data-action="video-live"]') as HTMLInputElement | null;
  if (!live) return; // liveCaptureSupport() false in this env
  live.checked = true;
  h.download();
  await settle();
  // A live take keeps the fit-to-stage scale AND films the screen, so the webm
  // itself must not be produced inside a wrapper. (Other wrapped calls may exist -
  // the export-history thumbnail capture wraps its own png.)
  assert.equal(
    h.unscaled().some((o) => o.formats.includes('webm')),
    false,
    'the live take must not run inside exportUnscaled at all'
  );
});

// ── the pro float formats (exr/hdr) open only for a deep-capable tool ─────────
// A tool that owns a float-compose exportStill hook and has host.codec can
// originate exr/hdr on-device (runtime.export routes those to exportStill before
// the 8-bit DOM path) - so the format picker opens the Pro <optgroup> for it even
// though the generic Node float rasteriser (proFormatSupport) is absent on the web.

/** Mount just the export bar and return the format <select>'s option values. */
function formatOptionValues(opts: {
  formats: string[];
  hooks?: Record<string, boolean>;
  codec?: boolean;
}): string[] {
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  doc.body.append(panel, canvas);
  const manifest = {
    id: 'darkroom',
    name: 'Darkroom',
    version: '1.0.0',
    inputs: [],
    ...(opts.hooks ? { hooks: opts.hooks } : {}),
    render: { width: 1080, height: 1080, formats: opts.formats },
  };
  const runtime = {
    getModel: () => [],
    setInput: async () => {},
    setInputNoHistory: async () => {},
    subscribe: () => {},
    refresh: () => {},
    hasFrameHook: false,
    isLive: () => false,
    export: async () => new dom.window.Blob(['x']),
  };
  const host: Record<string, unknown> = {
    assets: { query: async () => [] },
    state: { save: async () => {} },
    export: { download: async () => {} },
  };
  if (opts.codec) host.codec = { exr: async () => new Uint8Array() };
  renderActions(
    panel as never,
    manifest as never,
    runtime as never,
    canvas,
    host as never,
    () => {},
    (async (fn: () => unknown) => fn()) as never,
    {}
  );
  return [...panel.querySelectorAll('[data-action="format"] option')].map(
    (o) => (o as HTMLOptionElement).value
  );
}

test('exr/hdr are hidden for a plain tool (no exportStill hook)', () => {
  // Two ordinary survivors so a <select> renders (a single format needs no dropdown).
  const vals = formatOptionValues({ formats: ['png', 'jpg', 'exr', 'hdr'], codec: true });
  assert.ok(vals.includes('png') && vals.includes('jpg'), 'ordinary formats survive');
  assert.ok(
    !vals.includes('exr') && !vals.includes('hdr'),
    'a tool with no float master must not offer float formats'
  );
});

test('exr/hdr are hidden when the shell has no host.codec, even with the hook', () => {
  const vals = formatOptionValues({
    formats: ['png', 'jpg', 'exr', 'hdr'],
    hooks: { exportStill: true },
    codec: false,
  });
  assert.ok(!vals.includes('exr') && !vals.includes('hdr'), 'no float producer → no float options');
});

test('exr/hdr open for a tool with exportStill + host.codec (Bitmap Studio on the web)', () => {
  const vals = formatOptionValues({
    formats: ['png', 'exr', 'hdr'],
    hooks: { exportStill: true },
    codec: true,
  });
  assert.ok(vals.includes('exr'), 'EXR is offered');
  assert.ok(vals.includes('hdr'), 'Radiance HDR is offered');
  assert.ok(vals.includes('png'), 'ordinary formats are unaffected');
});

// ── 8. the canvas layout box on a dimension change: artboard vs preview thumbnail ─
// A dimension change resizes #tool-canvas via refreshCanvasPreview. For a preview
// tool the canvas is a thumbnail and is CLAMPED so its longest side never exceeds
// the native render size (fitCanvas's transform then does the on-screen fit). For a
// freeform EDITOR (render.layout:'editor') the canvas IS the artboard - its box
// coordinates are absolute pixels in its own space - so it must take the TRUE export
// px with no clamp, or a bigger export size shrinks the artboard under fixed boxes
// and pushes them off the frame (thread B). Both drive through the same input event.

/** Mount the export bar over a canvas and return the width/height fields + canvas. */
function mountDims(
  layout?: string,
  render: Record<string, unknown> = {},
  inputs: unknown[] = []
): { canvas: HTMLElement; wField: HTMLInputElement; hField: HTMLInputElement } {
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  canvas.style.width = '1080px';
  canvas.style.height = '1080px';
  doc.body.append(panel, canvas);
  const manifest = {
    id: 'dims-probe',
    name: 'Dims Probe',
    version: '1.0.0',
    inputs,
    render: {
      width: 1080,
      height: 1080,
      formats: ['png', 'svg'],
      ...(layout ? { layout } : {}),
      ...render,
    },
  };
  const runtime = {
    getModel: () => [],
    setInput: async () => {},
    setInputNoHistory: async () => {},
    subscribe: () => {},
    refresh: () => {},
    hasFrameHook: false,
    isLive: () => false,
    export: async () => new dom.window.Blob(['x']),
  };
  const host = {
    assets: { query: async () => [] },
    state: { save: async () => {} },
    export: { download: async () => {} },
  };
  renderActions(
    panel as never,
    manifest as never,
    runtime as never,
    canvas,
    host as never,
    () => {},
    (async (fn: () => unknown) => fn()) as never,
    {}
  );
  return {
    canvas,
    wField: panel.querySelector('[data-action="export-width"]') as HTMLInputElement,
    hField: panel.querySelector('[data-action="export-height"]') as HTMLInputElement,
  };
}

test('editor: a wider export size makes the artboard that exact size (no clamp)', () => {
  const { canvas, wField } = mountDims('editor');
  wField.value = '1920';
  wField.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(canvas.style.width, '1920px', 'the artboard takes the true export width');
  assert.equal(
    canvas.style.height,
    '1080px',
    'the untouched height stays put - no aspect distortion'
  );
});

test('preview tool: the same change is CLAMPED to the native render size', () => {
  const { canvas, wField } = mountDims(); // no layout → preview thumbnail
  wField.value = '1920';
  wField.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  // previewScale = min(1, 1080/1920, 1080/1080) = 0.5625 → 1920*0.5625=1080, 1080*0.5625=608
  assert.equal(canvas.style.width, '1080px', 'the thumbnail longest side is capped at native');
  assert.equal(
    canvas.style.height,
    '608px',
    'the thumbnail keeps the requested aspect, scaled down'
  );
});

test('fixed-canvas editor (Org Chart): artboard stays native-locked - keeps the clamp', () => {
  // canvas.fixedCanvas keeps connector geometry 1:1 with box coords, so the artboard must
  // NOT grow to the export size even though it is layout:'editor'. Same clamp as a preview.
  const { canvas, wField } = mountDims('editor', {}, [
    { id: 'boxes', type: 'blocks', canvas: { fixedCanvas: true } },
  ]);
  wField.value = '1920';
  wField.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(
    canvas.style.width,
    '1080px',
    'a fixed-canvas editor is clamped, not resized to the export width'
  );
});

test('carousel editor (render.pages): the page strip owns the size - no 1:1 resize', () => {
  // A carousel editor sets render.pages; the canvas is the page strip, owned by syncStrip.
  // (Real carousel tools also set render.dims:false so the fields are hidden; here we prove
  // the sizing branch alone excludes them.) It must take the clamp, not the artboard path.
  const { canvas, wField } = mountDims(
    'editor',
    { pages: { count: 'n', width: 'w', height: 'h' } },
    [{ id: 'boxes', type: 'blocks', canvas: {} }]
  );
  wField.value = '1920';
  wField.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(
    canvas.style.width,
    '1080px',
    'a carousel editor is clamped, not resized to the export width'
  );
});

// ── 9. per-artboard still fan-out for the Design frame primitive ──────────────
// A multi-artboard Design doc - render.layout:'editor' with a boxes
// input declaring canvas.frameField - emits one [data-pdf-page] per frame box. A STILL
// export must fan out ONE image per artboard (a zip for several, a single file for one),
// matching carousel-maker (render.pages). The gate is the ONLY [data-pdf-page] fanout in
// the export path; render.paged (multi-page-pdf / doc-studio) must stay a single flat file,
// and a no-frames Design doc (single .artboard, zero page els) must stay a single flat file.

/** Mount the export bar over a canvas holding `pages` [data-pdf-page] els. Captures every
 *  runtime.export call's target node so we can tell a per-artboard fanout (calls that land
 *  on a [data-pdf-page]) from a single flat export (call lands on the whole canvas). */
function mountPaged(opts: {
  pages: number;
  render?: Record<string, unknown>;
  inputs?: unknown[];
  toolId?: string;
  /** Frame ids to stamp as `data-frame-id`, page by page - what `?s=<id>` addresses.
   *  Omitted ⇒ unstamped pages, exactly as a plain render.pages carousel emits them. */
  ids?: Array<string | null>;
  /** Export defaults, i.e. the link: `{ slide }` is the `?s=` state address. */
  exportDefaults?: Record<string, unknown>;
}): {
  panel: HTMLElement;
  canvas: HTMLElement;
  pageExports: () => Array<{ format: string; opts: Record<string, unknown> }>;
  handoutExports: () => Array<{ node: HTMLElement; opts: Record<string, unknown> }>;
  /** The `data-frame-id` of each per-page export target, in the order they ran. */
  pageIds: () => Array<string | null>;
  /** Filenames handed to host.export.download. */
  downloads: () => string[];
  download: () => void;
  setFormat: (f: string) => void;
} {
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  doc.body.append(panel, canvas);
  for (let i = 0; i < opts.pages; i++) {
    const p = doc.createElement('div');
    p.setAttribute('data-pdf-page', '');
    const id = opts.ids?.[i];
    if (id != null) p.setAttribute('data-frame-id', id);
    canvas.appendChild(p);
  }
  const pageExports: Array<{ format: string; opts: Record<string, unknown> }> = [];
  const handoutExports: Array<{ node: HTMLElement; opts: Record<string, unknown> }> = [];
  const pageIds: Array<string | null> = [];
  const downloads: string[] = [];
  const manifest = {
    id: opts.toolId ?? 'design',
    name: 'Design',
    version: '1.0.0',
    inputs: opts.inputs ?? [],
    render: { width: 1080, height: 1080, formats: ['png', 'svg', 'pdf'], ...(opts.render ?? {}) },
  };
  const runtime = {
    getModel: () => [],
    setInput: async () => {},
    setInputNoHistory: async () => {},
    subscribe: () => {},
    refresh: () => {},
    hasFrameHook: false,
    isLive: () => false,
    export: async (node: unknown, format: string, o: Record<string, unknown>) => {
      // Count only DOWNLOAD per-page exports, not the export-history thumbnail capture,
      // which (for render.paged) also targets the first [data-pdf-page] but sets thumbnail:true.
      if ((node as HTMLElement)?.matches?.('[data-pdf-page]') && o.thumbnail !== true) {
        pageExports.push({ format, opts: { ...o } });
        pageIds.push((node as HTMLElement).getAttribute('data-frame-id'));
      }
      if (
        format === 'pdf' &&
        (node as HTMLElement)?.matches?.('[data-design-notes-handout]') &&
        o.thumbnail !== true
      ) {
        handoutExports.push({ node: node as HTMLElement, opts: { ...o } });
      }
      return new dom.window.Blob(['x'], { type: 'image/png' });
    },
  };
  const host = {
    assets: { query: async () => [] },
    state: { save: async () => {} },
    export: {
      download: async (_b: Blob, name: string) => {
        downloads.push(name);
      },
    },
  };
  renderActions(
    panel as never,
    manifest as never,
    runtime as never,
    canvas,
    host as never,
    () => {},
    (async (fn: () => unknown) => fn()) as never,
    (opts.exportDefaults ?? {}) as never
  );
  const setFormat = (f: string) => {
    const sel = panel.querySelector('[data-action="format"]') as HTMLSelectElement | null;
    if (sel) {
      sel.value = f;
      sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    }
  };
  setFormat('png');
  return {
    panel,
    canvas,
    setFormat,
    pageExports: () => pageExports,
    handoutExports: () => handoutExports,
    pageIds: () => pageIds,
    downloads: () => downloads,
    download: () =>
      (panel.querySelector('[data-action="download"]') as HTMLElement).dispatchEvent(
        new dom.window.MouseEvent('click', { bubbles: true })
      ),
  };
}

const FRAME_INPUT = [{ id: 'boxes', type: 'blocks', canvas: { frameField: 'frame' } }];

test('Design frame primitive: a multi-artboard doc fans a PNG out to one still per artboard', async () => {
  const h = mountPaged({ pages: 3, render: { layout: 'editor' }, inputs: FRAME_INPUT });
  h.download();
  await settle();
  assert.equal(
    h.pageExports().length,
    3,
    'three artboards → three per-page still exports (zipped downstream)'
  );
  for (const e of h.pageExports()) assert.equal(e.format, 'png');
});

test('Design frame primitive: a single-artboard doc exports one flat still (still fans, one file)', async () => {
  const h = mountPaged({ pages: 1, render: { layout: 'editor' }, inputs: FRAME_INPUT });
  h.download();
  await settle();
  assert.equal(
    h.pageExports().length,
    1,
    'one artboard → a single per-page still (no zip downstream)'
  );
});

test('Design with NO frames (zero page els) stays a single flat export', async () => {
  const h = mountPaged({ pages: 0, render: { layout: 'editor' }, inputs: FRAME_INPUT });
  h.download();
  await settle();
  assert.equal(
    h.pageExports().length,
    0,
    'no [data-pdf-page] → the flat whole-canvas path, never the fanout'
  );
});

test('the frame arm requires canvas.frameField, not merely a boxes canvas (Org Chart is excluded)', async () => {
  // A fixed-canvas editor (org-chart) declares canvas but NO frameField. Even if page els
  // were somehow present, the gate must not fan out - it renders a single .artboard.
  const h = mountPaged({
    pages: 2,
    render: { layout: 'editor' },
    inputs: [{ id: 'boxes', type: 'blocks', canvas: { fixedCanvas: true } }],
  });
  h.download();
  await settle();
  assert.equal(
    h.pageExports().length,
    0,
    'no frameField → hasFrames false → no per-artboard fanout'
  );
});

test('render.paged (Battlecards, Booklet, Print Sheet, Doc Studio) fans its stills out per page', async () => {
  // A paged document's single-image export used to be one whole-canvas file: the first page
  // only, cropped to the export size, with nothing said about the rest. It now writes one
  // file per [data-pdf-page], as a page strip and Design frames always have.
  const h = mountPaged({ pages: 4, render: { layout: 'document', paged: true }, inputs: [] });
  h.download();
  await settle();
  assert.equal(h.pageExports().length, 4, 'one still per page');
  assert.deepEqual(h.pageExports().map((e) => e.format), ['png', 'png', 'png', 'png']);
});

test('a paged document with one page box writes one file, cropped to the page box', async () => {
  const h = mountPaged({ pages: 1, render: { paged: true }, inputs: [] });
  h.download();
  await settle();
  assert.equal(h.pageExports().length, 1, 'the page box, not the whole canvas');
  assert.equal(h.downloads().filter((n) => n.endsWith('.zip')).length, 0, 'not a ZIP of one');
});

test("a paged document's PDF and its text formats stay one file", async () => {
  for (const fmt of ['pdf', 'md']) {
    const h = mountPaged({
      pages: 3,
      render: { paged: true, formats: ['png', 'svg', 'pdf', 'md'] },
      inputs: [],
    });
    h.setFormat(fmt);
    h.download();
    await settle();
    assert.equal(h.pageExports().length, 0, `${fmt} carries every page in one file`);
  }
});

test('carousel-maker (render.pages) keeps fanning out unchanged', async () => {
  const h = mountPaged({
    pages: 2,
    render: { pages: { count: 'n', width: 'w', height: 'h' } },
    inputs: [{ id: 'slides', type: 'blocks', canvas: {} }],
  });
  h.download();
  await settle();
  assert.equal(
    h.pageExports().length,
    2,
    'render.pages fans out per page exactly as before the frame arm was added'
  );
});

test('a framed still fanout drops the inert cuts opt from the per-page render', async () => {
  // A framed timed doc still-export routes to per-artboard fanout (precedence over the
  // whole-timeline cuts contact sheet, which only applies to a [data-sequence] stage). The
  // per-page opts must not carry a stray cuts value.
  const h = mountPaged({ pages: 2, render: { layout: 'editor' }, inputs: FRAME_INPUT });
  h.download();
  await settle();
  for (const e of h.pageExports())
    assert.equal('cuts' in e.opts, false, 'cuts is deleted from the per-artboard opts');
});

test('Design offers speaker-note handouts only for standard PDF artboard documents', () => {
  const h = mountPaged({
    pages: 2,
    render: { layout: 'editor', formats: ['png', 'pdf', 'pdf-cmyk'] },
    inputs: FRAME_INPUT,
  });
  const row = h.panel.querySelector<HTMLElement>('[data-notes-handout-only]')!;
  assert.ok(row);
  assert.equal(row.style.display, 'none', 'PNG does not show a PDF layout option');
  h.setFormat('pdf');
  assert.equal(row.style.display, 'flex');
  h.setFormat('pdf-cmyk');
  assert.equal(
    row.style.display,
    'none',
    'the single-page CMYK renderer must not promise a handout'
  );

  const flat = mountPaged({ pages: 0, render: { layout: 'editor' }, inputs: FRAME_INPUT });
  flat.setFormat('pdf');
  assert.equal(
    flat.panel.querySelector<HTMLElement>('[data-notes-handout-only]')?.style.display,
    'none',
    'a frame-less canvas has no slides to lay out'
  );

  const other = mountPaged({
    pages: 2,
    toolId: 'carousel-maker',
    render: { pages: { count: 'n', width: 'w', height: 'h' } },
  });
  other.setFormat('pdf');
  assert.equal(other.panel.querySelector('[data-notes-handout-only]'), null);
});

test('checked speaker-note handout routes one temporary multi-page document through PDF export', async () => {
  const h = mountPaged({ pages: 2, render: { layout: 'editor' }, inputs: FRAME_INPUT });
  const pages = [...h.canvas.querySelectorAll<HTMLElement>('[data-pdf-page]')];
  pages[0]!.style.cssText = 'width:1600px;height:900px';
  pages[0]!.setAttribute('data-frame-name', 'Opening');
  pages[0]!.setAttribute('data-frame-notes', 'Pause after the title.');
  pages[1]!.style.cssText = 'width:1600px;height:900px';
  pages[1]!.setAttribute('data-frame-name', 'Close');
  h.setFormat('pdf');
  const toggle = h.panel.querySelector<HTMLInputElement>('[data-action="pdf-notes-handout"]')!;
  assert.equal(toggle.checked, false, 'ordinary PDF export is unchanged by default');
  toggle.checked = true;
  h.download();
  await settle();
  const exports = h.handoutExports();
  assert.equal(exports.length, 1);
  assert.equal(exports[0]!.node.querySelectorAll('[data-design-notes-handout-page]').length, 2);
  assert.match(exports[0]!.node.textContent!, /Pause after the title\./);
  assert.match(exports[0]!.node.textContent!, /No speaker notes\./);
  assert.equal(exports[0]!.node.isConnected, false, 'temporary export DOM is disposed in finally');
  assert.equal('width' in exports[0]!.opts, false, 'handout pages own their A4 dimensions');
  assert.equal('height' in exports[0]!.opts, false);
  assert.ok(h.downloads().some((name) => name.endsWith('-speaker-notes.pdf')));
});

// ── 10. print marks & bleed are OFF by default for RGB vector output ──────────
// PRINT_MARK_FORMATS says which formats CAN carry marks (pdf/svg/eps included);
// print INTENT is only the separating press formats (pdf-cmyk / cmyk-tiff /
// eps-cmyk), an explicit ?bleed=/?marks= (or saved) setting, a manual toggle, or
// a manifest that declares render.printMarks: true. An everyday PDF or SVG must
// export trim-sized with no marks - and physical units (mm + dpi) are a size
// statement, never print intent.

interface PrintDefaults {
  format?: string;
  bleed?: string;
  marks?: Record<string, boolean> | null;
  unit?: string;
  dpi?: number;
}

/** Mount the export bar for a plain (non-sequence) tool and expose the print card. */
function mountPrintCard({
  formats = ['png', 'pdf', 'svg', 'pdf-cmyk'],
  exportDefaults = {},
  printMarks,
}: {
  formats?: string[];
  exportDefaults?: PrintDefaults;
  printMarks?: boolean;
} = {}) {
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  doc.body.append(panel, canvas);

  const seen: Array<{ format: string; opts: Record<string, unknown> }> = [];
  const manifest = {
    id: 'qr-code',
    name: 'QR Code',
    version: '1.0.0',
    inputs: [],
    render: {
      width: 800,
      height: 600,
      formats,
      ...(printMarks === undefined ? {} : { printMarks }),
    },
  };
  const runtime = {
    getModel: () => [],
    setInput: async () => {},
    setInputNoHistory: async () => {},
    subscribe: () => {},
    refresh: () => {},
    hasFrameHook: false,
    isLive: () => false,
    export: async (_node: unknown, format: string, opts: Record<string, unknown>) => {
      seen.push({ format, opts: { ...opts } });
      return new dom.window.Blob(['x'], { type: 'application/pdf' });
    },
  };
  const host = {
    assets: { query: async () => [] },
    state: { save: async () => {} },
    export: { download: async () => {} },
  };
  renderActions(
    panel as never,
    manifest as never,
    runtime as never,
    canvas,
    host as never,
    () => {},
    (async (fn: () => unknown) => fn()) as never,
    exportDefaults as never
  );
  return {
    panel,
    enable: () => panel.querySelector('[data-action="print-enable"]') as HTMLInputElement | null,
    card: () => panel.querySelector('.export-print') as HTMLElement | null,
    mark: (a: string) => panel.querySelector(`[data-action="${a}"]`) as HTMLInputElement,
    downloads: () => seen.filter((e) => typeof e.opts.onProgress === 'function'),
    setFormat: (f: string) => {
      const sel = panel.querySelector('[data-action="format"]') as HTMLSelectElement;
      sel.value = f;
      sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    },
    toggleEnable: (on: boolean) => {
      const en = panel.querySelector('[data-action="print-enable"]') as HTMLInputElement;
      en.checked = on;
      en.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    },
    download: () =>
      (panel.querySelector('[data-action="download"]') as HTMLElement).dispatchEvent(
        new dom.window.MouseEvent('click', { bubbles: true })
      ),
  };
}

test('an everyday PDF starts with the print card OFF and exports no bleed and no marks', async () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf' } });
  assert.ok(h.card(), 'the card is still OFFERED for pdf - capability is not the question');
  assert.equal(h.enable()!.checked, false, 'but its master toggle starts off');
  h.download();
  await settle();
  assert.equal(h.downloads().length, 1);
  assert.equal(h.downloads()[0]!.format, 'pdf');
  const opts = h.downloads()[0]!.opts;
  for (const k of [
    'bleed',
    'cropMarks',
    'registrationMarks',
    'bleedMarks',
    'colorBars',
    'provenance',
  ]) {
    assert.equal(k in opts, false, `a default pdf export must not carry ${k}`);
  }
});

test('SVG starts with the print card OFF and exports no bleed and no marks', async () => {
  const h = mountPrintCard({ exportDefaults: { format: 'svg' } });
  assert.equal(h.enable()!.checked, false);
  h.download();
  await settle();
  const opts = h.downloads()[0]!.opts;
  assert.equal(h.downloads()[0]!.format, 'svg');
  for (const k of ['bleed', 'cropMarks', 'registrationMarks', 'bleedMarks']) {
    assert.equal(k in opts, false, `a default svg export must not carry ${k}`);
  }
});

test('a separating press format still defaults the card ON - PDF/X behaviour unchanged', async () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf-cmyk' } });
  assert.equal(h.enable()!.checked, true, 'Print PDF is print intent by definition');
  h.download();
  await settle();
  const opts = h.downloads()[0]!.opts;
  assert.equal(opts.cropMarks, true);
  assert.equal(opts.registrationMarks, true);
  assert.equal(opts.bleedMarks, true);
  assert.equal(opts.colorBars, true, 'colour bars default on for a CMYK press format');
  assert.equal(opts.bleed, '3mm', 'the print-standard default bleed');
  assert.equal(opts.barStyle, 'cmyk-verify');
});

test('format switches re-apply the intent default in both directions', () => {
  const h = mountPrintCard({ exportDefaults: { format: 'png' } });
  h.setFormat('pdf');
  assert.equal(h.enable()!.checked, false, 'pdf: card shown, toggle off');
  h.setFormat('pdf-cmyk');
  assert.equal(h.enable()!.checked, true, 'press format: toggle on');
  h.setFormat('svg');
  assert.equal(h.enable()!.checked, false, 'svg: back off');
});

test('a manual toggle is an explicit request - it exports marks and survives format switches', async () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf' } });
  h.toggleEnable(true);
  h.setFormat('svg');
  assert.equal(
    h.enable()!.checked,
    true,
    'the user asked; the per-format auto-close must stand down'
  );
  h.download();
  await settle();
  const opts = h.downloads()[0]!.opts;
  assert.equal(opts.cropMarks, true);
  assert.equal(opts.bleed, '3mm');
  assert.equal(
    opts.barStyle,
    'rgb-swatches',
    'RGB output paints brand swatches, not a CMYK verify bar'
  );
});

test('an explicit marks (link/save) default turns the card on for a plain pdf', () => {
  const h = mountPrintCard({
    exportDefaults: {
      format: 'pdf',
      marks: { crop: true, registration: false, bleed: false, colorBars: false, provenance: false },
    },
  });
  assert.equal(h.enable()!.checked, true, '?marks= is an explicit request');
  assert.equal(h.mark('mark-crop').checked, true);
  assert.equal(h.mark('mark-reg').checked, false, 'the linked mark set restores exactly');
});

test('an explicit bleed (link/save) default turns the card on for a plain pdf', () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf', bleed: '5mm' } });
  assert.equal(h.enable()!.checked, true, '?bleed= is an explicit request');
  assert.equal(
    (h.panel.querySelector('[data-action="print-bleed"]') as HTMLInputElement).value,
    '5'
  );
});

test('physical units + dpi are NOT print intent', () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf', unit: 'mm', dpi: 300 } });
  assert.equal(h.enable()!.checked, false, 'an A4 pdf is a size statement, not a print order');
  const s = mountPrintCard({ exportDefaults: { format: 'svg', unit: 'in', dpi: 150 } });
  assert.equal(s.enable()!.checked, false);
});

test('a manifest declaring render.printMarks: true IS print intent - the card defaults on', () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf' }, printMarks: true });
  assert.equal(
    h.enable()!.checked,
    true,
    'declared intent covers the RGB print-capable formats too'
  );
  h.setFormat('svg');
  assert.equal(h.enable()!.checked, true);
  h.setFormat('png');
  assert.equal(h.enable()!.checked, false, 'png cannot carry marks - never on');
});

test('render.printMarks: false still hides the card entirely', () => {
  const h = mountPrintCard({ exportDefaults: { format: 'pdf' }, printMarks: false });
  assert.equal(h.card(), null);
  assert.equal(h.enable(), null);
});

// ── 10. the `?s=` still-export filter (plan 112 section 10) ───────────────────
// A framed document exports one still PER PAGE. `?s=` narrows that fan-out to the one
// addressed slide - which is what makes `?s=2&format=png` a per-slide image link (and buys
// per-slide embeds/OG later). WHAT an address means is the engine's (frame-address.ts, so
// the CLI's `--s=` picks the same page from the same string); what is guarded here is the
// wiring: the pick reaches the fan-out, one page downloads as one clean file rather than a
// zip, and - the part that matters most - an address naming nothing never quietly becomes
// slide 1. A wrong slide under the right filename is the failure mode this must not have.

const SLIDE_IDS = ['intro', 'pricing', 'thanks'];

test('?s= absent: every page still fans out, exactly as before the filter existed', async () => {
  const h = mountPaged({
    pages: 3,
    render: { layout: 'editor' },
    inputs: FRAME_INPUT,
    ids: SLIDE_IDS,
  });
  h.download();
  await settle();
  assert.deepEqual(h.pageIds(), SLIDE_IDS);
});

test('?s=2 exports ONLY that slide, as a single clean file (not a zip of one)', async () => {
  const h = mountPaged({
    pages: 3,
    render: { layout: 'editor' },
    inputs: FRAME_INPUT,
    ids: SLIDE_IDS,
    exportDefaults: { format: 'png', filename: 'deck', slide: '2' },
  });
  h.download();
  await settle();
  assert.deepEqual(h.pageIds(), ['pricing'], 'a positional address counts pages from 1');
  assert.deepEqual(h.downloads(), ['deck.png'], 'one page → one file under the plain name');
});

test('?s=<frame id> addresses a slide wherever it sits (reorder-proof)', async () => {
  const h = mountPaged({
    pages: 3,
    render: { layout: 'editor' },
    inputs: FRAME_INPUT,
    ids: SLIDE_IDS,
    exportDefaults: { format: 'png', slide: 'thanks' },
  });
  h.download();
  await settle();
  assert.deepEqual(h.pageIds(), ['thanks']);
});

test('?s=2.3 - the build suffix still exports that whole slide (builds are presenter-only)', async () => {
  const h = mountPaged({
    pages: 3,
    render: { layout: 'editor' },
    inputs: FRAME_INPUT,
    ids: SLIDE_IDS,
    exportDefaults: { format: 'png', slide: '2.3' },
  });
  h.download();
  await settle();
  assert.deepEqual(h.pageIds(), ['pricing']);
});

test('an ?s= that names nothing exports the WHOLE deck - never a silent slide 1', async () => {
  for (const bad of ['9', '0', 'nope']) {
    const h = mountPaged({
      pages: 3,
      render: { layout: 'editor' },
      inputs: FRAME_INPUT,
      ids: SLIDE_IDS,
      exportDefaults: { format: 'png', slide: bad },
    });
    h.download();
    await settle();
    assert.deepEqual(h.pageIds(), SLIDE_IDS, `?s=${bad} names no slide - the deck exports whole`);
  }
});

test('?s= on an unstamped paged tool still works positionally', async () => {
  // A carousel (render.pages) emits [data-pdf-page] without frame ids: a number is the
  // only address it can answer, and it must still answer it.
  const h = mountPaged({
    pages: 3,
    render: { pages: { count: 'n' } },
    exportDefaults: { format: 'png', slide: '3' },
  });
  h.download();
  await settle();
  assert.equal(h.pageExports().length, 1, 'the third page, and only it');
});

// ── 6. Cancel - the abort signal the shutter's button trips ──────────────────
// Audit finding T1: the status block could only ever offer Hide because no export
// carried a way to stop. Every shuttered export now creates one controller, passes
// its signal in the export opts, and hands the abort to the shutter as onCancel -
// so the two are the SAME controller, which is the half that could silently break.

test('a shuttered export passes an abort signal, and its onCancel aborts THAT signal', async () => {
  const h = mount({ seqMs: 6000 });
  h.download();
  await settle();
  const exp = h.downloads()[0]!;
  const signal = exp.opts.signal as AbortSignal;
  assert.ok(signal instanceof AbortSignal, 'the export must be cancellable at all');
  assert.equal(signal.aborted, false);

  const call = h.unscaled().find((c) => c.shutter) as { onCancel?: () => void } | undefined;
  assert.equal(
    typeof call?.onCancel,
    'function',
    'the shutter needs the abort to label its button Cancel'
  );
  call!.onCancel!();
  assert.equal(signal.aborted, true, 'the button and the export must share one controller');
  assert.equal(
    (signal.reason as { name?: string })?.name,
    'AbortError',
    'the one shape every cancelled export path arrives in'
  );
});

// ── 7. The provenance ask after a real export (plans/137 WP-E) ───────────────
// "Add your details to what you make?" belongs to the moment a file has actually
// been made, not to a cold gallery visit. The panel asks once per profile and
// writes the same flag the gallery toast reads, so the two can never both ask.

test('a finished export offers the details ask once, and spends the flag', async () => {
  const h = mount({ seqMs: null, formats: ['png'], profile: { firstname: 'Ada' } });
  h.download();
  await settle();
  const ask = h.ask();
  assert.ok(ask, 'the line must appear after the file has gone');
  assert.equal(ask!.querySelector('a')?.getAttribute('href'), '#/profile?focus=use-details');
  assert.deepEqual(
    h.profileWrites(),
    [{ firstname: 'Ada', personalizeNudgeDismissed: true }],
    'showing it retires the gallery toast for this profile - and keeps the rest of the profile'
  );

  h.download();
  await settle();
  assert.equal(h.panel.querySelectorAll('.export-details-ask').length, 1, 'never a second line');
  assert.equal(h.profileWrites().length, 1, 'and never a second write');
});

test('no ask for someone already opted in, or who already answered it', async () => {
  for (const profile of [{ useDetails: true }, { personalizeNudgeDismissed: true }]) {
    const h = mount({ seqMs: null, formats: ['png'], profile });
    h.download();
    await settle();
    assert.equal(h.ask(), null, JSON.stringify(profile));
    assert.deepEqual(h.profileWrites(), [], 'nothing to ask means nothing to write');
  }
});

test('a host with no profile store exports exactly as before', async () => {
  const h = mount({ seqMs: null, formats: ['png'] });
  h.download();
  await settle();
  assert.equal(h.ask(), null);
  assert.equal(h.downloads().length, 1, 'the export itself is untouched');
});

// ── 11. sheet order: timing sits with size, not at the bottom of the chip strip ──
// plans/163 F17. "Start after" / Duration used to be the last child of the unlabeled
// settings chip strip, below the audio card - so for a video the length of the clip
// ranked under the music bed's ducking level. They are a size-like decision, so the
// row belongs directly under the dimensions and above every format card.

test('the timing row follows dims and precedes format options and delivery', () => {
  const h = mount({ seqMs: null, formats: ['webm', 'mp4', 'png'] });
  const dims = h.panel.querySelector('.export-dims');
  const timing = h.panel.querySelector('[data-anim-params]');
  assert.ok(dims && timing, 'both rows are present');
  assert.equal(dims.nextElementSibling, timing, 'timing immediately follows the dimensions');
  for (const selector of ['.export-hdr', '.export-protection', '.export-audio', '.export-settings', '.export-actions-dock']) {
    const later = h.panel.querySelector(selector);
    if (later) assert.ok(timing.compareDocumentPosition(later) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING, `${selector} follows the timing controls`);
  }
  assert.equal(h.panel.querySelector('.export-settings [data-anim-params]'), null);
});

test('deliverable labels follow the selected format and retain counts for their intended format', async () => {
  const { formatExperience } = await import('./tool-actions/shared.ts');
  const outcome = { recommendedFormats: ['pptx', 'pdf'], summary: '8 slides · PowerPoint keeps every artboard as an editable slide.', downloadLabel: 'Download PowerPoint' };
  assert.equal(formatExperience(outcome, 'pdf').downloadLabel, 'Download PDF');
  assert.equal(formatExperience(outcome, 'pdf').summary, '');
  assert.equal(formatExperience(outcome, 'pptx').summary, '8 slides');
  assert.equal(formatExperience(outcome, 'pptx').downloadLabel, 'Download PowerPoint');
});

test('a completed export keeps the label responsive to later format changes', async () => {
  const h = mount({ seqMs: null, formats: ['png', 'svg'] });
  h.download();
  const button = h.panel.querySelector<HTMLButtonElement>('[data-action="download"]')!;
  for (let attempt = 0; attempt < 100 && button.disabled; attempt++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(button.disabled, false, 'the export completed');
  assert.ok(h.downloads().length);
  h.setFormat('svg');
  assert.equal(button.querySelector('[data-download-label]')?.textContent, 'Download SVG');
});

test('the timing labels read as words, with a help tip on the pair', () => {
  const h = mount({ seqMs: null, formats: ['webm', 'png'] });
  const row = h.panel.querySelector('[data-anim-params]') as HTMLElement;
  assert.match(
    row.textContent ?? '',
    /Start after/,
    '"Wait" was jargon for a hold before recording'
  );
  assert.doesNotMatch(row.textContent ?? '', /\bWait\b/);
  assert.ok(row.querySelector('.help-tip-host .help-tip-btn'), 'the pair carries the standard (i)');
  const live = h.liveLabel()!;
  assert.ok(live.querySelector('.help-tip-btn'), 'Record live had only a title= - now a real tip');
  assert.equal(
    live.getAttribute('title'),
    null,
    'and the title is not left behind as a second copy'
  );
});

// ── 12. Vector text choices retain accessible help ──────────
// engine/src/inputs.ts injects the export-option inputs WITH a `help` string. The
// chip renderer dropped it, which made the one piece of jargon in the sheet the one
// with an unreadable answer attached.

test('vector text choices render their help as the standard (i)', () => {
  const doc = dom.window.document;
  doc.body.innerHTML = '';
  const panel = doc.createElement('div');
  const canvas = doc.createElement('div');
  doc.body.append(panel, canvas);
  const model = [
    {
      id: 'convertPaths',
      label: 'Convert paths',
      type: 'boolean',
      group: 'export',
      control: 'checkbox',
      value: true,
      help: 'Outline text as vector paths so SVG/PDF render identically.',
    },
    {
      id: 'transparent',
      label: 'Transparent',
      type: 'boolean',
      group: 'export',
      control: 'checkbox',
      value: false,
    },
  ];
  const runtime = {
    getModel: () => model,
    setInput: async () => {},
    setInputNoHistory: async () => {},
    subscribe: () => {},
    refresh: () => {},
    hasFrameHook: false,
    isLive: () => false,
    export: async () => new dom.window.Blob(['x']),
  };
  const host = {
    assets: { query: async () => [] },
    state: { save: async () => {} },
    export: { download: async () => {} },
  };
  renderActions(
    panel as never,
    {
      id: 't',
      name: 'T',
      version: '1.0.0',
      inputs: [],
      render: { width: 8, height: 8, formats: ['svg', 'png'] },
    } as never,
    runtime as never,
    canvas,
    host as never,
    () => {},
    (async (fn: () => unknown) => fn()) as never,
    {}
  );
  const chip = panel.querySelector(
    '.export-text-mode:has([data-input-id="convertPaths"])'
  ) as HTMLElement;
  assert.ok(chip, 'the text setting renders');
  assert.match(chip.textContent ?? '', /Text/);
  assert.deepEqual(Array.from(chip.querySelectorAll('option'), option => option.textContent), ['Outline', 'Keep text']);
  assert.ok(chip.classList.contains('help-tip-host'), 'the setting anchors its own tip');
  assert.equal(chip.querySelector('.help-tip-btn')?.closest('label'), null, 'changing text mode cannot implicitly activate the info button');
  assert.equal(chip.querySelector<HTMLSelectElement>('select')?.value, 'outline', 'an existing outline choice is retained');
  assert.match(
    chip.querySelector('.help-tip-pop')?.textContent ?? '',
    /Embeds supported fonts when possible/
  );
  const plain = panel.querySelector(
    '.export-option:has([data-input-id="transparent"])'
  ) as HTMLElement;
  assert.equal(
    plain.querySelector('.help-tip-btn'),
    null,
    'an option with no help gets no empty (i)'
  );
});

// ── 13. Destinations are ONE row, not a card per provider (F23) ───────────────
// Every registered target used to paint a full .section-card with an icon head and a
// full-width button - the same weight as Content protection, and heavier than
// Download, for someone who has never connected a cloud.

test('every send destination shares one "Send to" row', async () => {
  const { registerSendTarget, unregisterSendTarget } = await import('../lib/send-target.ts');
  const mk = (kind: string, label: string) => ({
    kind,
    label,
    available: () => true,
    actionLabel: () => `Send to ${label}`,
    send: async () => ({ label: 'done' }),
  });
  registerSendTarget(mk('testcloud', 'Test Cloud'));
  registerSendTarget(mk('testdrive', 'Test Drive'));
  try {
    const h = mount({ seqMs: null, formats: ['png'] });
    const cards = h.panel.querySelectorAll('.export-send');
    assert.equal(cards.length, 1, 'one card for the whole destination list');
    const head = cards[0]!.querySelector('[data-action="send-toggle"]') as HTMLButtonElement;
    assert.match(head?.textContent ?? '', /Send to/, 'the head names the job once');
    // Collapsed by default, the Content protection idiom: destinations are an
    // occasional capability, so the closed header is the resting state.
    assert.equal(head.getAttribute('aria-expanded'), 'false', 'collapsed by default');
    const bodyEl = cards[0]!.querySelector('[data-send-body]') as HTMLElement;
    assert.equal(bodyEl.style.display, 'none', 'the row is hidden until opened');
    head.click();
    assert.equal(head.getAttribute('aria-expanded'), 'true', 'the header opens it');
    assert.equal(bodyEl.style.display, 'flex');
    const btns = [...cards[0]!.querySelectorAll('[data-send-kind]')];
    assert.deepEqual(
      btns.map((b) => b.getAttribute('data-send-kind')),
      ['testcloud', 'testdrive'],
      'the click delegation still keys off data-send-kind'
    );
    assert.deepEqual(
      btns.map((b) => b.querySelector('span')?.textContent),
      ['Test Cloud', 'Test Drive'],
      'each button is the provider NAME - the head already said "Send to"'
    );
    assert.equal(cards[0]!.querySelectorAll('.export-send-row').length, 1, 'they wrap in one row');
    assert.equal(
      cards[0]!.querySelectorAll('[data-send-status]').length,
      2,
      'and each keeps its own outcome line'
    );
  } finally {
    unregisterSendTarget('testcloud');
    unregisterSendTarget('testdrive');
  }
});

test('an organisation send credentials the exact export without changing a personal send', async () => {
  const { registerSendTarget, unregisterSendTarget } = await import('../lib/send-target.ts');
  let orgSent = 0;
  let personalSent = 0;
  registerSendTarget({
    id: 'org:archive',
    kind: 's3',
    scope: 'organization',
    sources: ['export'],
    requiresCredential: true,
    label: 'Archive',
    available: () => true,
    send: async () => {
      orgSent++;
      return { label: 'done' };
    },
  });
  registerSendTarget({
    id: 'personal:test',
    kind: 's3-personal-test',
    label: 'My storage',
    available: () => true,
    send: async () => {
      personalSent++;
      return { label: 'done' };
    },
  });
  try {
    const h = mount({ seqMs: null, formats: ['png'] });
    h.panel.querySelector<HTMLButtonElement>('[data-send-kind="org:archive"]')!.click();
    for (let i = 0; i < 5 && !orgSent; i++) await settle();
    assert.equal(orgSent, 1);
    assert.equal(h.renders()[0]!.opts.c2pa, true, 'governed route gets a Content Credential');

    h.panel.querySelector<HTMLButtonElement>('[data-send-kind="personal:test"]')!.click();
    for (let i = 0; i < 5 && !personalSent; i++) await settle();
    assert.equal(personalSent, 1);
    assert.equal(
      h.renders()[1]!.opts.c2pa,
      undefined,
      "personal route keeps the person's export choice"
    );
  } finally {
    unregisterSendTarget('org:archive');
    unregisterSendTarget('personal:test');
  }
});

// ── 14. compact credential lifetime with an explicit accessible name ─────────

test('the compact credential lifetime keeps its context and accessible name', () => {
  const h = mount({ seqMs: null, formats: ['png'] });
  const row = h.panel.querySelector('.export-c2pa')!;
  assert.equal(row.querySelector('.c2pa-head')!.textContent, 'C2PA');
  assert.equal(row.querySelector('.c2pa-life-label')!.textContent, 'for');
  const select = row.querySelector<HTMLSelectElement>('[data-action="c2pa-days"]')!;
  assert.equal(select.getAttribute('aria-label'), 'Credential lifetime');
  assert.deepEqual([...select.options].map(option => option.value), ['7', '30', '90', '365']);
});

// ── 15. transparency, mirrored from the sidebar (F22) ─────────────────────────
// `transparentBg` is a SIDEBAR input (the engine synthesises it that way, and the
// engine is not changing), but people go looking for it while they are exporting a
// PNG. The sheet gets a second view of the same input - never a second setting - and
// only for a format with an alpha channel to keep.

const TRANSPARENT_INPUT = {
  id: 'transparentBg',
  label: 'Transparent background',
  type: 'boolean',
  control: 'checkbox',
  value: false,
  help: 'Remove the background fill so alpha-supporting formats keep transparency.',
};

const mirror = (h: Harness): HTMLInputElement | null =>
  h.panel.querySelector('[data-action="transparent-bg"]');

test('the transparency mirror renders only for a tool that has the input', () => {
  assert.ok(
    mirror(mount({ seqMs: null, formats: ['png'], model: [TRANSPARENT_INPUT] })),
    'a tool with render.transparentBg gets the chip'
  );
  assert.equal(
    mirror(mount({ seqMs: null, formats: ['png'] })),
    null,
    'a tool without the input gets nothing'
  );
});

test('the mirror wears the engine label and its help tip', () => {
  const h = mount({ seqMs: null, formats: ['png'], model: [TRANSPARENT_INPUT] });
  const chip = mirror(h)!.closest('label') as HTMLElement;
  assert.match(chip.textContent ?? '', /Transparent background/);
  assert.ok(
    chip.classList.contains('help-tip-host'),
    'the engine help text is offered, not dropped'
  );
});

test('the mirror is shown for alpha formats and hidden for the rest', () => {
  const h = mount({
    seqMs: null,
    formats: ['png', 'jpg', 'svg', 'pdf'],
    model: [TRANSPARENT_INPUT],
  });
  const chip = mirror(h)!.closest('label') as HTMLElement;
  assert.equal(chip.style.display, 'flex', 'png opens on it');
  h.setFormat('jpg');
  assert.equal(chip.style.display, 'none', 'a JPEG has no alpha to keep');
  h.setFormat('svg');
  assert.equal(chip.style.display, 'flex');
  h.setFormat('pdf');
  assert.equal(chip.style.display, 'none');
});

test('ticking the mirror writes through to the one input it reflects', () => {
  const h = mount({ seqMs: null, formats: ['png'], model: [TRANSPARENT_INPUT] });
  const box = mirror(h)!;
  box.checked = true;
  box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.deepEqual(
    h.inputWrites(),
    [{ id: 'transparentBg', value: true }],
    'the sheet sets the input - it does not keep a second copy of the setting'
  );
});

test('the sidebar moving the input re-syncs the mirror', () => {
  const h = mount({ seqMs: null, formats: ['png'], model: [TRANSPARENT_INPUT] });
  assert.equal(mirror(h)!.checked, false);
  h.setModel('transparentBg', true); // the sidebar toggle, from the panel's side
  assert.equal(mirror(h)!.checked, true, 'the two views must agree');
  h.setModel('transparentBg', false);
  assert.equal(mirror(h)!.checked, false);
});

// ── 16. the export shape is remembered per tool (L3) ──────────────────────────
// A successful Download writes {format, width, height, unit, dpi} through
// host.state - never localStorage - under the hidden `__xprefs__:` slot, so the
// next fresh mount of the tool opens on it. See lib/export-prefs.test.ts for the
// precedence rule on the way back in.

test('a finished download remembers the shape it was exported at', async () => {
  const h = mount({ seqMs: null, formats: ['png'], toolId: 'qr-code' });
  (h.panel.querySelector('[data-action="export-width"]') as HTMLInputElement).value = '1080';
  (h.panel.querySelector('[data-action="export-height"]') as HTMLInputElement).value = '1080';
  h.download();
  await settle();

  const write = h.stateWrites().find((w) => w.slot.startsWith('__xprefs__:'));
  assert.ok(write, 'the download path writes the remembered shape');
  assert.equal(write.slot, '__xprefs__:qr-code', 'one slot per tool');
  assert.deepEqual(write.data, { format: 'png', width: 1080, height: 1080, unit: 'px', dpi: 300 });
});

test('nothing is remembered when nothing was downloaded', () => {
  const h = mount({ seqMs: null, formats: ['png'], toolId: 'qr-code' });
  assert.deepEqual(
    h.stateWrites().filter((w) => w.slot.startsWith('__xprefs__:')),
    []
  );
});

// ── 17. Captions on a moving export (plans/180 section 4, M-B) ────────────────
// Three layers, and the row says which is which. Burned-in caption boxes are part
// of the picture and cannot be switched off from here. The EMBEDDED WebVTT track
// follows the container until the user has an opinion (WebM reads it everywhere;
// MP4 stores it as `wvtt`, which several players ignore - hence the note). The
// SIDECAR turns the single download into a zip carrying the film plus a .vtt and
// a .srt. Both options are read off ONE cue set, collected from the caption boxes
// on the stage, so the track inside the file and the files beside it always agree.

/** A caption box as the design hook renders one: a `.lolly-box` carrying the
 *  preset's `caption` class, its timeline window, and the text in the usual child. */
function addCaptionBox(
  stage: HTMLElement,
  startMs: number,
  durMs: number,
  text: string,
  opts: { ignored?: boolean; cls?: string } = {}
): HTMLElement {
  const box = dom.window.document.createElement('div');
  box.className = `lolly-box ${opts.cls ?? 'caption'}`.trim();
  box.setAttribute('data-t-start', String(startMs));
  box.setAttribute('data-t-dur', String(durMs));
  if (opts.ignored) box.setAttribute('data-t-ignored', '1');
  const inner = dom.window.document.createElement('div');
  inner.className = 'lolly-box-text';
  inner.textContent = text;
  box.appendChild(inner);
  stage.appendChild(box);
  return box;
}

/** The stem every download in this section is saved under - typed into the panel's own
 *  filename field, so the assertions read a name the test chose rather than the
 *  auto-derived one. The stub render hands back a webm blob, and extFor reads the
 *  blob, so the extension is `.webm` whatever format the picker is showing. */
const STEM = 'deck';
const named = (h: Harness): Harness => {
  (h.panel.querySelector('[data-action="filename"]') as HTMLInputElement).value = STEM;
  return h;
};

/** Wait for the export to finish handing a file over (the download path awaits a
 *  render, a zip and two dynamic imports, so one macrotask is not enough). */
async function settleDownload(h: Harness): Promise<void> {
  for (let i = 0; i < 200 && !h.saved().length; i++) await new Promise((r) => setTimeout(r, 5));
  await settle();
}

const CAPTIONED = (seqMs = 8000): Harness => {
  const h = named(mount({ seqMs, formats: ['mp4', 'webm'] }));
  addCaptionBox(h.stage!, 500, 1800, 'Slide one, spoken.');
  addCaptionBox(h.stage!, 2600, 2000, 'And the second line.');
  return h;
};

test('captions: live in the video Pro settings and stay hidden with nothing to caption', async () => {
  const h = mount({ seqMs: null, formats: ['mp4', 'webm', 'png'] });
  const block = h.panel.querySelector('[data-captions-block]') as HTMLElement;
  assert.ok(block, 'a tool that can export video gets the captions settings');
  assert.ok(block.closest('[data-prosettings-body]'), 'they sit inside the Pro settings fold');
  assert.ok(!block.textContent?.includes('Burned in'), 'no disabled tick for the layer nobody can switch off');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(block.hidden, true, 'no caption boxes and no spoken-word text, so nothing to choose');
  const note = h.panel.querySelector('[data-captions-mp4-note]') as HTMLElement;
  assert.equal(note.style.display, 'block', 'the note is up, MP4 being the first format offered');
  h.setFormat('webm');
  assert.equal(note.style.display, 'none', 'WebM carries the track properly - no warning');
  h.setFormat('png');
  const quality = block.closest('[data-video-only]') as HTMLElement;
  assert.equal(quality.style.display, 'none', 'a still has nothing to embed captions in');
});

test('captions: the settings appear once the film has caption text', async () => {
  const h = CAPTIONED();
  (h.panel.querySelector('[data-action="format"]') as HTMLSelectElement)?.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const block = h.panel.querySelector('[data-captions-block]') as HTMLElement;
  for (let i = 0; i < 60 && block.hidden; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(block.hidden, false, 'caption boxes on the timeline are text the export can carry');
});

test('captions: the embedded track follows the container until the user touches it', () => {
  const h = mount({ seqMs: null, formats: ['mp4', 'webm'] });
  const embed = h.panel.querySelector('[data-action="captions-embed"]') as HTMLInputElement;
  assert.equal(embed.checked, false, 'MP4 is opt-in');
  h.setFormat('webm');
  assert.equal(embed.checked, true, 'WebM is safe, so it is on');
  // One deliberate click ends the following, in both directions.
  embed.checked = false;
  embed.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  h.setFormat('mp4');
  h.setFormat('webm');
  assert.equal(embed.checked, false, 'a user decision is never overwritten by a format switch');
});

test('captions: nothing is embedded and nothing is zipped when neither option is on', async () => {
  const h = CAPTIONED();
  h.download();
  await settleDownload(h);
  assert.equal(h.downloads().length, 1);
  assert.equal(
    h.downloads()[0]!.opts.subtitlesVtt,
    undefined,
    'the byte-identical guard: no track unless asked'
  );
  assert.equal(h.saved()[0]!.name, `${STEM}.webm`, 'and one plain file, not a zip');
});

test('captions: the embedded track is the VTT of the caption boxes on the stage', async () => {
  const h = CAPTIONED();
  (h.panel.querySelector('[data-action="captions-embed"]') as HTMLInputElement).checked = true;
  h.download();
  await settleDownload(h);
  const vtt = h.downloads()[0]!.opts.subtitlesVtt as string;
  assert.ok(vtt.startsWith('WEBVTT'), 'a real WebVTT document');
  assert.match(
    vtt,
    /00:00:00\.500 --> 00:00:02\.300\nSlide one, spoken\./,
    'first cue: start and start+dur, in film seconds'
  );
  assert.match(vtt, /00:00:02\.600 --> 00:00:04\.600\nAnd the second line\./, 'second cue');
  assert.equal(
    h.saved()[0]!.name,
    `${STEM}.webm`,
    'embedding alone leaves the download a single file'
  );
});

test('captions: sidecar on ⇒ the download is a zip of the film, the .vtt and the .srt', async () => {
  const h = CAPTIONED();
  (h.panel.querySelector('[data-action="captions-sidecar"]') as HTMLInputElement).checked = true;
  h.download();
  await settleDownload(h);
  const file = h.saved()[0]!;
  const stem = STEM;
  assert.equal(file.name, `${stem}.zip`, 'one download, so the sidecars ride a zip');
  const { unzipAsync } = await import('../lib/zip.ts');
  const entries = await unzipAsync(new Uint8Array(await file.blob.arrayBuffer()));
  assert.deepEqual(
    Object.keys(entries).sort(),
    [`${stem}.srt`, `${stem}.vtt`, `${stem}.webm`],
    'the film keeps its own name and extension; the captions sit beside it'
  );
  const text = (name: string): string => new TextDecoder().decode(entries[name]!);
  assert.ok(text(`${stem}.vtt`).startsWith('WEBVTT'));
  assert.match(
    text(`${stem}.srt`),
    /^1\n00:00:00,500 --> 00:00:02,300\nSlide one, spoken\./,
    'SubRip: comma decimals, numbered'
  );
  assert.equal(text(`${stem}.webm`), 'x', 'the rendered bytes go in verbatim');
});

test('captions: both options read ONE cue set - the track and the sidecar cannot disagree', async () => {
  const h = CAPTIONED();
  (h.panel.querySelector('[data-action="captions-embed"]') as HTMLInputElement).checked = true;
  (h.panel.querySelector('[data-action="captions-sidecar"]') as HTMLInputElement).checked = true;
  h.download();
  await settleDownload(h);
  const { unzipAsync } = await import('../lib/zip.ts');
  const stem = STEM;
  const entries = await unzipAsync(new Uint8Array(await h.saved()[0]!.blob.arrayBuffer()));
  assert.equal(
    new TextDecoder().decode(entries[`${stem}.vtt`]!),
    h.downloads()[0]!.opts.subtitlesVtt,
    'the same WebVTT document inside the file and beside it'
  );
});

test('captions: a document with no caption boxes asks for nothing and ships nothing extra', async () => {
  const h = named(mount({ seqMs: 8000, formats: ['mp4', 'webm'] })); // a stage, but no captions on it
  (h.panel.querySelector('[data-action="captions-embed"]') as HTMLInputElement).checked = true;
  (h.panel.querySelector('[data-action="captions-sidecar"]') as HTMLInputElement).checked = true;
  h.download();
  await settleDownload(h);
  assert.equal(h.downloads()[0]!.opts.subtitlesVtt, undefined, 'no cues, no track');
  assert.equal(
    h.saved()[0]!.name,
    `${STEM}.webm`,
    'and no zip around a file with nothing beside it'
  );
});

// The collector itself: what counts as a caption box, and how a cue is bounded.

test('stageCaptionCues reads the caption boxes and only those', async () => {
  const { stageCaptionCues } = await import('../bridge/sequence-render.ts');
  const h = mount({ seqMs: 10000, formats: ['mp4'] });
  addCaptionBox(h.stage!, 1000, 1000, 'One');
  addCaptionBox(h.stage!, 3000, 1000, 'Two', { ignored: true }); // struck through - not drawn, not captioned
  addCaptionBox(h.stage!, 5000, 1000, 'Three', { cls: 'callout' }); // an ordinary text box, not a caption
  const plain = dom.window.document.createElement('div'); // a caption class with no timing at all
  plain.className = 'lolly-box caption';
  h.stage!.appendChild(plain);
  assert.deepEqual(stageCaptionCues(h.canvas), [{ start: 1, end: 2, text: 'One' }]);
});

test('stageCaptionCues collapses line breaks - a blank line would break the cue block', async () => {
  const { stageCaptionCues } = await import('../bridge/sequence-render.ts');
  const h = mount({ seqMs: 10000, formats: ['mp4'] });
  addCaptionBox(h.stage!, 0, 2000, '  Two lines\n\n  of caption  ');
  assert.deepEqual(stageCaptionCues(h.canvas), [
    { start: 0, end: 2, text: 'Two lines of caption' },
  ]);
});

test('stageCaptionCues bounds every cue by the film, and sorts them', async () => {
  const { stageCaptionCues } = await import('../bridge/sequence-render.ts');
  const h = mount({ seqMs: 4000, formats: ['mp4'] });
  addCaptionBox(h.stage!, 3000, 5000, 'Runs past the end');
  addCaptionBox(h.stage!, 1000, 500, 'Earlier');
  const open = addCaptionBox(h.stage!, 2000, 500, 'Open ended');
  open.removeAttribute('data-t-dur'); // no authored length ⇒ runs to the end, as drawn
  assert.deepEqual(stageCaptionCues(h.canvas), [
    { start: 1, end: 1.5, text: 'Earlier' },
    { start: 2, end: 4, text: 'Open ended' },
    { start: 3, end: 4, text: 'Runs past the end' },
  ]);
  // A shorter export truncates the film, so it truncates the captions with it.
  assert.deepEqual(stageCaptionCues(h.canvas, { totalMs: 1400 }), [
    { start: 1, end: 1.4, text: 'Earlier' },
  ]);
  // And a cue the truncation leaves too short to read is dropped, not flashed.
  assert.deepEqual(stageCaptionCues(h.canvas, { totalMs: 1020 }), []);
});

test('stageCaptionCues answers nothing for a canvas that is not a timed stage', async () => {
  const { stageCaptionCues } = await import('../bridge/sequence-render.ts');
  const h = mount({ seqMs: null, formats: ['mp4'] });
  assert.deepEqual(stageCaptionCues(h.canvas), []);
  assert.deepEqual(stageCaptionCues(null), []);
});


test('sequence export discloses audio settings without replacing controls or losing values', () => {
  const h = mount({ seqMs: 6000 });
  const options = h.panel.querySelector<HTMLDetailsElement>('[data-video-options]')!;
  assert.equal(options.open, false);
  const volume = options.querySelector<HTMLInputElement>('[data-action="audio-volume"]')!;
  volume.value = '65';
  options.open = true;
  h.setFormat('png');
  assert.equal(options.open, true);
  assert.equal(options.querySelector('summary')?.hidden, true);
  h.setFormat('mp4');
  assert.equal(options.open, false);
  assert.equal(options.querySelector('[data-action="audio-volume"]'), volume);
  assert.equal(volume.value, '65');
});


test('sequence export timing shows the project range and observes marker changes', async () => {
  const h = mount({ seqMs: 12000 });
  const stage = h.canvas.querySelector<HTMLElement>('[data-sequence]')!;
  stage.dataset.seqMarks = 'v1|i,2000|o,6000'; stage.dataset.seqFps = '25';
  await settle();
  assert.equal(h.panel.querySelector('[data-seq-range]')?.textContent, 'Range: 2.00–6.00 s · 25 fps');
  assert.equal((h.panel.querySelector('[data-seq-wait]') as HTMLElement).hidden, true);
  assert.equal((h.panel.querySelector('[data-seq-duration]') as HTMLElement).hidden, true);
});

test('licence: the dropdown sits in Content protection and sets the runtime declaration', () => {
  const h = mount({ seqMs: null, formats: ['png', 'mp4'], licence: null });
  const select = h.panel.querySelector('[data-action="export-licence"]') as HTMLSelectElement;
  assert.ok(select, 'a stamping tool offers the licence');
  assert.ok(select.closest('[data-protection-body]'), 'inside Content protection');
  assert.ok(h.panel.querySelector('[data-protection-body] [data-rights-section]'), 'the source credits live there too');
  assert.equal(select.value, '', 'none by default');
  assert.equal(select.options[0]!.textContent, 'None (all rights reserved)');
  select.value = 'CC-BY-NC-4.0';
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(h.licence(), 'CC-BY-NC-4.0');
  select.value = '';
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(h.licence(), null, 'going back to none clears it');
});

test('licence: a declared licence opens Content protection so it is visible', () => {
  const h = mount({ seqMs: null, formats: ['png'], licence: 'CC0-1.0' });
  const select = h.panel.querySelector('[data-action="export-licence"]') as HTMLSelectElement;
  assert.equal(select.value, 'CC0-1.0');
  assert.equal((h.panel.querySelector('[data-protection-body]') as HTMLElement).style.display, 'flex');
});

test('course export controls and SCORM choices appear only after training opt-in', async () => {
  const { LEARNING_FLAG, setFlagMirror } = await import('../feature-flags.ts');
  setFlagMirror(LEARNING_FLAG.id, false);
  try {
    const off = mount({ seqMs: null, formats: ['png', 'scorm'] });
    assert.equal(off.panel.querySelector('[data-course-export]'), null);
    assert.equal(off.panel.querySelector('option[value="scorm"]'), null);
    setFlagMirror(LEARNING_FLAG.id, true);
    const on = mount({ seqMs: null, formats: ['png', 'scorm'] });
    assert.ok(on.panel.querySelector('[data-course-export]'));
    assert.ok(on.panel.querySelector('option[value="scorm"]'));
  } finally {
    setFlagMirror(LEARNING_FLAG.id, false);
  }
});

test('History compares a checkpoint with the kept snapshot, so a loaded file is no change and its bytes stay out of the compare', async () => {
  const { memoryDb } = await import('../bridge/idb-memory.test-utils.ts');
  const { createStateAPI } = await import('../bridge/state.ts');
  const { createRevisionStore } = await import('../bridge/revision-history.ts');
  const { historyComparisonSource } = await import('../components/history-comparison.ts');
  const { compareSources } = await import('../../../../engine/src/compare.ts');
  const { db: memory } = memoryDb();
  const state = createStateAPI(memory as never, createRevisionStore(memory as never));
  const lut = { __file: true, name: 'warm.cube', mime: 'text/plain', size: 4, bytes: Uint8Array.from([1, 2, 3, 4]), url: null };
  const h = mount({
    seqMs: null, formats: ['png'], toolId: 'darkroom', state,
    inputs: [{ id: 'lutFile', type: 'file', label: 'LUT' }, { id: 'exposure', type: 'number', label: 'Exposure' }],
    model: [{ id: 'lutFile', type: 'file', value: lut }, { id: 'exposure', type: 'number', value: 1 }],
    experience: { localHistory: true, notKept: ['lutFile'] },
  });
  try {
    const api = h.api!;
    assert.ok(api.history && api.keptSnapshot && api.sessionState, 'history mounts and both snapshots are offered');
    api.history.changed();
    await api.history.flush();
    const slot = api.getSlot?.();
    assert.ok(slot);
    const [entry] = (await state.history!.list({ slot })).entries;
    assert.ok(entry, 'a checkpoint was written');
    // What the History panel's Compare with current does with the snapshot it is given.
    const before = await historyComparisonSource(state.history!, entry);
    const fileChanges = (current: () => Record<string, unknown>) => compareSources({ version: 1, before,
      after: { identity: { id: `current:${slot}`, kind: 'state', label: 'Current creation' }, content: { kind: 'structure', value: structuredClone(current()) } },
      options: { ignoreRootMetadata: true } }).changes.filter(change => (change.before?.path ?? change.after?.path)?.[0] === 'lutFile');
    assert.deepEqual(fileChanges(api.keptSnapshot), [], 'straight after a checkpoint the file slot is unchanged');
    assert.notDeepEqual(fileChanges(api.sessionState), [], 'the full snapshot still holds the bytes, so History must not compare with it');
    // The tool view hands History the kept snapshot whenever history is mounted.
    const dir = fileURLToPath(new URL('./tool/', import.meta.url));
    const view = [fileURLToPath(new URL('./tool.ts', import.meta.url)), ...readdirSync(dir).filter(f => f.endsWith('.ts')).map(f => `${dir}${f}`)]
      .map(f => readFileSync(f, 'utf8')).join('\n');
    assert.match(view, /currentSnapshot: actionsApi\?\.history \? actionsApi\.keptSnapshot : actionsApi\?\.sessionState/);
  } finally { h.dispose(); }
});

// ── The design-system record card (plans/319 A7) ─────────────────────────────
//
// Approved on the condition that the record is visible at the moment of export: a
// pre-checked card OUTSIDE the collapsed Protection group, showing the exact words
// it writes and the description as it will read.

const PERSIMMON_PREVIEW = {
  record: {
    designSystem: { id: 'acme', label: 'Acme <Client>' },
    themes: [{ group: 'colourway', kind: 'colourway', id: 'persimmon', name: 'Persimmon' }],
  },
  description: 'Made with https://lolly.tools : Chart (Persimmon colourway)',
  plainDescription: 'Made with https://lolly.tools : Chart',
};

test('the Design system card is pre-checked, inside Content claims, and shows the exact words the export writes', async () => {
  const h = mount({ seqMs: null, formats: ['png'], madeWith: { preview: PERSIMMON_PREVIEW } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  assert.ok(card, 'the card is rendered');
  assert.equal(card.hidden, false);
  const fold = card.closest('[data-protection-section]') as HTMLElement;
  assert.ok(fold, 'the card is inside the Content claims fold');
  assert.equal(fold.style.display, 'flex', 'the fold shows while the card applies');
  assert.equal(card.querySelector('[data-madewith-description]'), null, 'no description line; the help tip explains');
  const toggle = card.querySelector('[data-action="madewith"]') as HTMLInputElement;
  assert.equal(toggle.checked, true, 'pre-checked');
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records: Acme <Client> · Colourway: Persimmon',
    'the label is typed text, shown exactly as it will be written');
  h.dispose();
});

test('a recorded brand page shows on the card in the same line, and unticking the card takes the address out', async () => {
  const preview = { ...PERSIMMON_PREVIEW, record: { ...PERSIMMON_PREVIEW.record, brandPage: 'https://acme.example/brand/acme/' } };
  const h = mount({ seqMs: null, formats: ['png'], madeWith: { preview } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records: Acme <Client> · Colourway: Persimmon · Brand page: https://acme.example/brand/acme/');
  const toggle = card.querySelector('[data-action="madewith"]') as HTMLInputElement;
  toggle.checked = false;
  toggle.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records nothing about the design system.');
  h.dispose();
});

test('unticking the card turns the runtime switch off and shows the plain description', async () => {
  const h = mount({ seqMs: null, formats: ['png'], madeWith: { preview: PERSIMMON_PREVIEW } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  const toggle = card.querySelector('[data-action="madewith"]') as HTMLInputElement;
  toggle.checked = false;
  toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(h.madeWith(), false);
  assert.equal(card.hidden, false, 'still visible, so it can be ticked again');
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records nothing about the design system.');
  h.dispose();
});

test('a record that names brand skills shows them as Guided by, and unticking removes them with the rest', async () => {
  // The web shell has no agent, so nothing sets brand skills here yet (plan 323);
  // a preview that carries them is still shown in the card's own words.
  const preview = {
    ...PERSIMMON_PREVIEW,
    record: { ...PERSIMMON_PREVIEW.record, brandSkills: [{ id: 'acme/skill/brand', name: 'acme-brand', revision: '1.0', sha256: '0f'.repeat(32) }] },
  };
  const h = mount({ seqMs: null, formats: ['png'], madeWith: { preview } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records: Acme <Client> · Colourway: Persimmon · Guided by: acme-brand 1.0');
  const toggle = card.querySelector('[data-action="madewith"]') as HTMLInputElement;
  toggle.checked = false;
  toggle.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records nothing about the design system.');
  h.dispose();
});

test('a link that turned the record off opens the card unticked', async () => {
  const h = mount({ seqMs: null, formats: ['png'], madeWith: { preview: PERSIMMON_PREVIEW, on: false } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  assert.equal((card.querySelector('[data-action="madewith"]') as HTMLInputElement).checked, false);
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records nothing about the design system.');
  h.dispose();
});

test('nothing to record keeps the card hidden; an on-device utility never gets one', async () => {
  const none = mount({ seqMs: null, formats: ['png'], madeWith: { preview: null } });
  await settle();
  assert.equal((none.panel.querySelector('[data-madewith-section]') as HTMLElement).hidden, true);
  none.dispose();
  const utility = mount({ seqMs: null, formats: ['png'], madeWith: { preview: PERSIMMON_PREVIEW }, privacy: 'on-device' });
  await settle();
  assert.equal(utility.panel.querySelector('[data-madewith-section]'), null);
  utility.dispose();
});

test('an edit repaints the card from a fresh read, and a disposed panel reads nothing more', async () => {
  const h = mount({ seqMs: null, formats: ['png'], madeWith: { preview: PERSIMMON_PREVIEW } });
  await settle();
  const first = h.madeWithReads();
  assert.ok(first >= 1, 'the card read the record when it was drawn');
  h.setModel('none', 1);
  await new Promise((r) => setTimeout(r, 350));
  assert.ok(h.madeWithReads() > first, 'a change the runtime announces reads the record again');
  const settled = h.madeWithReads();
  h.dispose();
  h.setModel('none', 2);
  await new Promise((r) => setTimeout(r, 350));
  assert.equal(h.madeWithReads(), settled, 'no timer or subscription outlives the panel');
});

test('the Design system card follows the format: hidden for one that carries no metadata', async () => {
  const h = mount({ seqMs: null, formats: ['png', 'csv'], madeWith: { preview: PERSIMMON_PREVIEW } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  const select = h.panel.querySelector('[data-action="format"]') as HTMLSelectElement;
  assert.equal(select.value, 'png');
  assert.equal(card.hidden, false);
  select.value = 'csv';
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(card.hidden, true, 'a CSV carries no metadata, so the card names nothing it would write');
  select.value = 'png';
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(card.hidden, false, 'back on a format whose metadata carries the record');
  h.dispose();
});

test('on HTML the record reaches only the credential: no description line, and no card with the credential off', async () => {
  const h = mount({ seqMs: null, formats: ['html'], madeWith: { preview: PERSIMMON_PREVIEW } });
  await settle();
  const card = h.panel.querySelector('[data-madewith-section]') as HTMLElement;
  const c2pa = h.panel.querySelector('[data-action="pdf-c2pa"]') as HTMLInputElement;
  assert.ok(c2pa, 'HTML can carry a Content Credential');
  assert.equal(c2pa.checked, true, 'on by default');
  assert.equal(card.hidden, false);
  assert.equal(card.querySelector('[data-madewith-record]')!.textContent, 'Records: Acme <Client> · Colourway: Persimmon');
  c2pa.checked = false;
  c2pa.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(card.hidden, true, 'with the credential off, an HTML file carries none of the record');
  h.dispose();
});

test('Save to Assets renders Darkroom and QR Code outputs into Assets and mounts Use in Design', async () => {
  const { registerBlobAssetSaver } = await import('../lib/return-to-shelf.ts');
  const savedNames: string[] = [];
  registerBlobAssetSaver(async (_host, file) => {
    savedNames.push(file.name);
    return {
      id: `user/upload/1700000009000-${file.name}`,
      source: 'user',
      type: file.name.endsWith('.svg') ? 'vector' : 'raster',
      format: file.name.endsWith('.svg') ? 'svg' : 'png',
      url: `blob:${file.name}`,
      meta: { name: file.name },
    };
  });
  try {
    for (const [toolId, formats] of [['darkroom', ['png', 'jpg']], ['qr-code', ['svg', 'png']]] as const) {
      const h = mount({ seqMs: null, formats: [...formats], toolId });
      const saveAsset = h.panel.querySelector<HTMLButtonElement>('[data-action="save-asset"]');
      assert.ok(saveAsset, `${toolId} offers Save to Assets`);
      saveAsset.click();
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(h.saved().length, 0, 'Save to Assets does not trigger a browser file download');
      const delivery = h.panel.querySelector<HTMLElement>('[data-export-delivery]')!;
      assert.equal(delivery.hidden, false);
      assert.match(delivery.textContent ?? '', /to Assets\./);
      assert.ok(delivery.querySelector('[data-return-to-design]'), `${toolId} mounts Use in Design`);
      h.dispose();
    }
    assert.equal(savedNames.length, 2);

    const design = mount({ seqMs: null, formats: ['png', 'svg'], toolId: 'design' });
    assert.equal(design.panel.querySelector('[data-action="save-asset"]'), null, 'Design itself omits redundant Save to Assets');
    design.dispose();
  } finally {
    registerBlobAssetSaver(null);
  }
});

test('Quick Export leads with Download {FORMAT}, everyday Copy / Keep editable row, More ways disclosure, and retains filename after download', async () => {
  const h = mount({
    seqMs: null,
    formats: ['png', 'svg'],
    toolId: 'qr-code',
    inputs: [{ id: 'url', label: 'URL', type: 'url', default: 'https://lolly.tools' }],
    exportDefaults: { filename: 'harbour-qr' },
  });
  const dock = h.panel.querySelector<HTMLElement>('.export-actions-dock')!;
  const downloadBtn = dock.querySelector<HTMLButtonElement>('[data-action="download"]')!;
  assert.equal(downloadBtn.querySelector('[data-download-label]')?.textContent, 'Download PNG');

  const saveBtn = dock.querySelector<HTMLButtonElement>('[data-action="save"]')!;
  assert.equal(saveBtn.querySelector('[data-save-label]')?.textContent, 'Keep editable');
  assert.equal(saveBtn.getAttribute('title'), 'Save editable copy to Projects');

  const more = dock.querySelector<HTMLDetailsElement>('details.export-more-actions[data-export-more]')!;
  assert.ok(more, 'groups secondary library and batch actions inside More ways disclosure');
  assert.equal(more.open, false);
  assert.equal(more.querySelector('summary')?.textContent, 'More ways to save and reuse');
  assert.ok(more.querySelector('[data-action="save-asset"]'));
  assert.ok(more.querySelector('[data-action="open-in-batch"]'));

  h.download();
  await new Promise((r) => setTimeout(r, 40));
  const actualName = h.saved()[0]?.name ?? '';
  assert.ok(actualName.startsWith('harbour-qr.'), 'downloads with the configured base filename');
  const delivery = dock.querySelector<HTMLElement>('[data-export-delivery]')!;
  assert.equal(delivery.hidden, false);
  assert.ok((delivery.textContent ?? '').includes(actualName), 'keeps the exported filename visible after download');
  h.dispose();
});
