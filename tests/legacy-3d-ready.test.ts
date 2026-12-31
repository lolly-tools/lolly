// SPDX-License-Identifier: MPL-2.0
/**
 * Flythrough three.js bundle isolation and ready/failed signaling (plan 265 milestone 2, E3 and E4).
 *
 * Run with:
 *   node --test tests/legacy-3d-ready.test.ts
 *
 * `flythrough` vendors the WebGL three.js build, which publishes itself as `LollyThreeGl`
 * so a WebGPU build on the same page (`LollyThreeGpu` or a legacy `LollyThree` global) is
 * ignored rather than crashing with "3D library failed to load."
 *
 * Failure paths dispatch `tool:failed` with the message, mark the wrapper `data-export-error`
 * (which `host.export.render` refuses), and never fire `tool:ready`.
 *
 * The template runs for real here, in a jsdom window, with stub three builds and a stub 2D
 * context.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = {
  flythrough: readFileSync(resolve(root, 'community/flythrough/template.html'), 'utf8'),
};

/** The state the template reads out of its JSON <script>, small but complete enough. */
const STATE = {
  flythrough: {
    shotUrl: '/x.svg', width: 240, height: 180, move: 'none', duration: 3, poses: [{}],
  },
};

/** Split one template into its markup and its single behaviour script. */
function parts(id: keyof typeof TEMPLATES): { html: string; script: string } {
  const raw = TEMPLATES[id];
  const match = /<script>\n([\s\S]*?)<\/script>/.exec(raw);
  assert.ok(match, `${id}: one plain <script> block`);
  return {
    html: raw.replace(match[0], '').replace('{{{_state}}}', JSON.stringify(STATE[id])),
    script: match[1]!,
  };
}

interface Run {
  window: Window & typeof globalThis & Record<string, unknown>;
  /** What the tool said, in order: ready, or failed with its message. */
  events: string[];
  /** Which stub renderer each template actually constructed. */
  built: string[];
  /** The script tags the loader asked for. */
  requested: string[];
  run(id: keyof typeof TEMPLATES): void;
  panel(): string | null;
  exportBlock(): string | null;
}

/**
 * One page that can host both tools. `bundles` says which globals are already present
 * when the template runs; the loader's own <script> insertion is intercepted, and
 * `onLoad` decides what appears (or does not) before it reports success.
 */
function page(bundles: Record<string, unknown>, onLoad?: (w: Record<string, unknown>) => boolean): Run {
  const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { runScripts: 'outside-only' });
  const w = dom.window as unknown as Run['window'];
  const events: string[] = [];
  const built: string[] = [];
  const requested: string[] = [];

  w.document.addEventListener('tool:ready', () => { events.push('ready'); });
  w.document.addEventListener('tool:failed', (e: Event) => {
    events.push(`failed: ${(e as CustomEvent<{ message?: string }>).detail?.message ?? ''}`);
  });

  // jsdom draws nothing, so hand both templates a 2D context and let them get as far
  // as their renderer. Their own WebGL/WebGPU objects are the stubs below.
  (w.HTMLCanvasElement.prototype as unknown as { getContext: () => unknown }).getContext =
    () => ({ drawImage() {}, clearRect() {}, fillRect() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }), canvas: null });

  for (const [name, value] of Object.entries(bundles)) w[name] = value;

  // The loader appends a <script src>; nothing is fetched here, so the stub decides
  // what the "bundle" published and whether it loaded at all.
  const head = w.document.head;
  const realAppend = head.appendChild.bind(head);
  (head as unknown as { appendChild: (el: Element) => Element }).appendChild = (el: Element) => {
    if (el.tagName !== 'SCRIPT') return realAppend(el);
    requested.push(el.getAttribute('src') ?? '');
    const script = el as HTMLScriptElement & { onload?: () => void; onerror?: () => void };
    setTimeout(() => {
      const ok = onLoad ? onLoad(w) : false;
      if (ok) script.onload?.();
      else script.onerror?.();
    }, 0);
    return el;
  };

  return {
    window: w,
    events,
    built,
    requested,
    run(id) {
      const { html, script } = parts(id);
      w.document.getElementById('host')!.innerHTML = html;
      w.eval(script);
    },
    panel: () => w.document.querySelector('.fly-msg')?.textContent ?? null,
    exportBlock: () => w.document.querySelector('[data-export-error]')?.getAttribute('data-export-error') ?? null,
  };
}

/** A three.js stand-in: the class the template checks for, and enough of the rest. */
function stubThree(kind: 'gpu' | 'gl', built: string[], gltf?: { result?: unknown; error?: boolean }) {
  const anyClass = (impl: Record<string, unknown> = {}) => function Any(this: Record<string, unknown>) { Object.assign(this, impl); return this; };
  const vec = () => ({ x: 0, y: 0, z: 0, set() {}, copy() {}, setScalar() {}, clone() { return vec(); }, addScalar() {} });
  const renderer = function Renderer(this: Record<string, unknown>) {
    built.push(kind);
    this.shadowMap = {};
    this.backend = { isWebGPUBackend: kind === 'gpu' };
    this.init = () => Promise.resolve(this);
    this.setPixelRatio = () => {};
    this.setSize = () => {};
    this.setClearColor = () => {};
    this.render = () => {};
    this.dispose = () => {};
    this.renderAsync = () => Promise.resolve();
    return this;
  };
  const three: Record<string, unknown> = {
    Scene: anyClass({ add() {}, traverse() {} }),
    Group: anyClass({ add() {}, position: vec(), rotation: { set() {} }, scale: { setScalar() {} } }),
    PerspectiveCamera: anyClass({ position: vec(), lookAt() {}, updateProjectionMatrix() {} }),
    OrthographicCamera: anyClass({ position: vec(), lookAt() {}, updateProjectionMatrix() {} }),
    PMREMGenerator: anyClass({ fromScene: () => ({ texture: {} }), dispose() {} }),
    RoomEnvironment: anyClass(),
    Euler: anyClass(),
    Clock: anyClass({ getDelta: () => 0, getElapsedTime: () => 0 }),
    Vector2: anyClass(vec()),
    Vector3: anyClass(vec()),
    Box3: anyClass({ setFromObject() { return this; }, isEmpty: () => true, getSize() {}, getCenter() {}, min: vec(), max: vec() }),
    Color: anyClass({ set() {}, getHex: () => 0 }),
    AmbientLight: anyClass({ position: vec() }),
    HemisphereLight: anyClass({ position: vec() }),
    DirectionalLight: anyClass({ position: vec(), shadow: { mapSize: { set() {} }, camera: {} }, target: { position: vec() } }),
    Mesh: anyClass({ position: vec(), rotation: { set() {}, x: 0, y: 0, z: 0 }, scale: vec(), receiveShadow: false, castShadow: false }),
    PlaneGeometry: anyClass(),
    BoxGeometry: anyClass(),
    SphereGeometry: anyClass(),
    ExtrudeGeometry: anyClass({ computeBoundingBox() {}, boundingBox: { min: vec(), max: vec() } }),
    ShapePath: anyClass({ toShapes: () => [] }),
    Shape: anyClass(),
    MeshBasicMaterial: anyClass(),
    MeshStandardMaterial: anyClass(),
    ShadowMaterial: anyClass(),
    CanvasTexture: anyClass({ dispose() {} }),
    TextureLoader: anyClass({ load: () => ({}) }),
    Raycaster: anyClass({ setFromCamera() {}, intersectObjects: () => [] }),
    ACESFilmicToneMapping: 1,
    SRGBColorSpace: 'srgb',
    PCFSoftShadowMap: 2,
    DoubleSide: 2,
    FrontSide: 0,
    GLTFLoader: function Loader(this: Record<string, unknown>) {
      this.load = (_url: string, onDone: (g: unknown) => void, _progress: unknown, onError: (e: Error) => void) => {
        queueMicrotask(() => {
          if (gltf?.error) onError(new Error('404'));
          else onDone(gltf?.result ?? { scene: null });
        });
      };
      return this;
    },
  };
  three[kind === 'gpu' ? 'WebGPURenderer' : 'WebGLRenderer'] = renderer;
  return three;
}

const settle = () => new Promise((r) => setTimeout(r, 5));

test('E3: flythrough takes its WebGL three build when a WebGPU build is also on the page', async () => {
  const built: string[] = [];
  const gpu = stubThree('gpu', built), gl = stubThree('gl', built);
  const p = page({ LollyThreeGpu: gpu, LollyThreeGl: gl, LollyThree: gpu });

  p.run('flythrough');
  await settle();
  assert.deepEqual(built, ['gl'], 'flythrough found the WebGL build beside it, not the WebGPU one');
  assert.deepEqual(p.requested, [], 'it did not have to fetch a bundle');
  assert.ok(!p.events.some((e) => e.includes('library failed')), `no library failure: ${p.events.join(' | ')}`);
});

test('E3: flythrough refuses a WebGPU-only global the same way', async () => {
  const built: string[] = [];
  const gl = stubThree('gl', built);
  const p = page({ LollyThree: stubThree('gpu', built), LollyThreeGpu: stubThree('gpu', built) }, (w) => { w.LollyThreeGl = gl; return true; });

  p.run('flythrough');
  await settle();
  assert.deepEqual(p.requested, ['/tools/flythrough/lib/three.min.js']);
  assert.deepEqual(built, ['gl']);
});

// ── E4: no failure path says "ready" ────────────────────────────────────────

test('E4 (flythrough): the bundle carrying no WebGL renderer fails, and never says ready', async () => {
  const p = page({}, (w) => { w.LollyThreeGl = { notARenderer: true }; return true; });
  p.run('flythrough');
  await settle();
  assert.deepEqual(p.events, ['failed: 3D library failed to load.']);
  assert.equal(p.exportBlock(), '3D library failed to load.');
});

test('E4 (flythrough): a bundle that will not load fails', async () => {
  const p = page({}, () => false);
  p.run('flythrough');
  await settle();
  assert.deepEqual(p.events, ['failed: 3D library failed to load.']);
});

test('E4 (flythrough): an init error fails with its own message', async () => {
  const built: string[] = [];
  const broken = stubThree('gl', built);
  broken.Scene = function Broken() { throw new Error('scene refused'); };
  const p = page({ LollyThreeGl: broken });
  p.run('flythrough');
  await settle();
  assert.deepEqual(p.events, ['failed: scene refused']);
});

test('E4: every failure site in the flythrough template calls fail(), and only the success path says ready', () => {
  for (const [id, source] of Object.entries(TEMPLATES)) {
    // One call, on the path where a frame was actually drawn.
    assert.equal((source.match(/fireReady\(\);/g) ?? []).length, 1, `${id}: one fireReady() call site`);
    assert.match(source, /new CustomEvent\('tool:failed'/, `${id}: dispatches tool:failed`);
    assert.match(source, /setAttribute\('data-export-error', txt\)/, `${id}: marks the wrapper`);
    assert.ok(!/message\([^)]*\);\s*fireReady\(\)/.test(source), `${id}: no error path reports ready`);
  }
});

// ── E4: the shell half, waitForQuiescence ───────────────────────────────────

test('E4: waitForQuiescence resolves on tool:ready and rejects on tool:failed', async () => {
  const { waitForQuiescence } = await import('../shells/web/src/lib/render-lifecycle.ts');
  const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>');
  const g = globalThis as Record<string, unknown>;
  const saved = { doc: g.document, win: g.window, mo: g.MutationObserver };
  // jsdom ships no FontFaceSet, and the wait starts by awaiting document.fonts.ready.
  Object.defineProperty(dom.window.document, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
  g.document = dom.window.document;
  g.window = dom.window;
  g.MutationObserver = dom.window.MutationObserver;
  try {
    const node = dom.window.document.getElementById('host')!;

    (dom.window as unknown as { __toolHasReadySignal?: boolean }).__toolHasReadySignal = true;
    const ready = waitForQuiescence(node, { silenceMs: 5, timeoutMs: 4000 });
    await settle();                                   // the wait registers its listeners first
    dom.window.document.dispatchEvent(new dom.window.CustomEvent('tool:ready'));
    await ready;

    (dom.window as unknown as { __toolHasReadySignal?: boolean }).__toolHasReadySignal = true;
    const failed = waitForQuiescence(node, { silenceMs: 5, timeoutMs: 4000 });
    await settle();
    dom.window.document.dispatchEvent(
      new dom.window.CustomEvent('tool:failed', { detail: { message: 'Could not load the model.' } }),
    );
    await assert.rejects(failed, /Could not load the model\./, 'the batch and export paths see a failure, not a settled panel');

    // A tool that says nothing about readiness is untouched: silence still settles it.
    await waitForQuiescence(node, { silenceMs: 5, timeoutMs: 2000 });
  } finally {
    g.document = saved.doc; g.window = saved.win; g.MutationObserver = saved.mo;
  }
});
