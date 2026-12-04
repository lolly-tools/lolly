// SPDX-License-Identifier: MPL-2.0
/**
 * Hook worker core - the transport-agnostic half of running a tool's hooks.js
 * OFF the thread that owns the host bridge (plans/86 M2, moved here from the
 * web shell's hook-worker.worker.ts so a Node `worker_threads` executor and the
 * browser Worker executor share one protocol and one proxy policy).
 *
 * A hook is compiled in the worker realm with `new Function('host', src)`
 * exactly as the in-realm path does, but the `host` it receives is a PROXY:
 *   - Bucket A (color, geom, tokens, log) is CO-LOCATED - built right here from
 *     the pure engine modules + a snapshot of the brand token doc, so a hook's
 *     `host.color.distinct(...)` / `host.tokens.resolve(...)` never leaves the
 *     worker (the whole point - sync APIs cost ~0 across the boundary). A theme
 *     switch sends a `tokens` message with a new snapshot (the executor's
 *     `tokensChanged`), so the co-located tokens follow the runtime's choice.
 *   - Bucket B (assets, profile, state, export, net, …) is PROXIED: each call
 *     posts a `host-call` to the owning thread and awaits the reply, so the
 *     hook's `await host.assets.get(id)` is unchanged.
 *   - Bucket C (media/recorder/audio/viz.isAvailable, …) is SEEDED with the
 *     value the owning thread computed, because those read globals a worker
 *     lacks.
 *
 * `createHookWorkerCore` takes an injected `port` and never touches
 * `postMessage`/`addEventListener`/`parentPort`, so it is unit-testable in
 * plain Node with a stub port and identical under both transports. Realm
 * probes a worker must answer locally (`raster.canRaster`) are injected too,
 * which is what keeps this module DOM-free.
 */
import { makeColorApi } from './color-tools.ts';
import { makeConnectorsApi } from './connectors.ts';
import { makeGeomApi } from './geom-api.ts';
import { inspectTokenDocument } from './token-inspect.ts';
import { tokenSelectionKey } from './token-selection.ts';
import { tokenAxesOf, tokenFamily } from './token-context.ts';
import { createTokenSet, aliasPath } from './tokens.ts';
import { tokenRulesOf } from './brand-rules.ts';
import type { HostV1, TokenSet, TokenResolveOptions } from './bridge/host-v1.ts';

// ── Wire protocol ────────────────────────────────────────────────────────────
// Every message carries `runId` (one per mounted tool). The owning side creates
// a dedicated worker per mount so untrusted globals cannot observe another
// run's messages. `callId`/`hostCallId` correlate the two RPC directions.

/** The introspected structure of the owning-thread host: which methods actually
 *  exist, so an ABSENT optional method stays absent on the proxy (a hook's
 *  `host.pdf?.redact` feature-detection keeps working). */
export interface HostShape { [ns: string]: string[] }

/** Sync feature-detect answers the worker can't compute (worker-unsafe globals),
 *  keyed `ns.method` → value (or, for recorder.isAvailable, a by-kind object). */
export type HostSeeds = Record<string, unknown>;

export interface HookInitMsg {
  t: 'init';
  runId: number;
  hooksSource: string;
  tokenDoc: unknown | null;
  tokenExcluded: string[];
  hostShape: HostShape;
  seeds: HostSeeds;
  shell: string;
  capabilities: readonly string[];
  /** Strict mounts are untrusted and receive no ambient storage/network APIs. */
  strict?: boolean;
}
export interface HookInvokeMsg { t: 'invoke'; runId: number; callId: number; name: string; ctx: Record<string, unknown> }
export interface HookHostReplyMsg { t: 'host-reply'; runId: number; hostCallId: number; ok: boolean; value?: unknown; error?: string }
export interface HookDisposeMsg { t: 'dispose'; runId: number }
/**
 * The owning thread's token document changed under a mounted run (plans/319): the
 * document's theme choices moved (`Runtime.setTokenSelection`, the executor's
 * `tokensChanged`), or the design system was edited. The run's co-located tokens
 * answer from this snapshot from now on, so an isolated hook reads the new choices
 * exactly as an in-realm hook does. The owner posts it BEFORE the invoke that
 * needs it, and messages arrive in order.
 */
export interface HookTokensMsg { t: 'tokens'; runId: number; tokenDoc: unknown | null; tokenExcluded: string[] }
export type HookWorkerIn = HookInitMsg | HookInvokeMsg | HookHostReplyMsg | HookDisposeMsg | HookTokensMsg;

export const WORKER_HOOK_NAMES = ['onInit', 'onInput', 'onFrame', 'onLevel', 'exportFile'] as const;
export type WorkerHookName = (typeof WORKER_HOOK_NAMES)[number];
export const IN_REALM_ONLY_HOOK_NAMES = ['beforeExport', 'afterExport', 'exportStill'] as const;
export type InRealmOnlyHookName = (typeof IN_REALM_ONLY_HOOK_NAMES)[number];

export interface HookInitDoneMsg {
  t: 'init-done';
  runId: number;
  declared: WorkerHookName[];
  inRealmOnlyDeclared: InRealmOnlyHookName[];
  compileError?: string;
}
export interface HookInvokeDoneMsg { t: 'invoke-done'; runId: number; callId: number; ok: boolean; patch?: unknown; error?: string }
export interface HookReportMsg { t: 'report'; runId: number; callId: number; patch: Record<string, unknown>; ready?: boolean }
export interface HookHostCallMsg { t: 'host-call'; runId: number; hostCallId: number; method: string; args: unknown[] }
export interface HookLogMsg { t: 'log'; runId: number; entries: { level: string; msg: string; ctx?: unknown }[] }
export type HookWorkerOut = HookInitDoneMsg | HookInvokeDoneMsg | HookReportMsg | HookHostCallMsg | HookLogMsg;

/** A transport the core posts through - a Worker's `postMessage`, a
 *  `parentPort`, or a stub in a test. */
export interface HookWorkerPort { post(msg: HookWorkerOut, transfer?: unknown[]): void }

/** Ambient same-origin APIs that bypass the HostV1 capability proxy. A strict
 * worker is dedicated to one untrusted mount, so these can be permanently
 * removed before hooks.js is compiled without affecting another tool. */
export const STRICT_AMBIENT_GLOBALS = [
  'fetch',
  'WebSocket',
  'WebSocketStream',
  'WebTransport',
  'EventSource',
  'XMLHttpRequest',
  'indexedDB',
  'caches',
  'BroadcastChannel',
  'Worker',
  'SharedWorker',
  'RTCPeerConnection',
  'localStorage',
  'sessionStorage',
  'cookieStore',
  'importScripts',
  // Tauri injects these into its main webview. They are absent in a normal
  // Worker, but locking them makes the native-boundary invariant explicit.
  '__TAURI__',
  '__TAURI_INTERNALS__',
] as const;

export const STRICT_NAVIGATOR_PROPERTIES = [
  'storage',
  'locks',
  'credentials',
  'mediaDevices',
  'clipboard',
  'usb',
  'serial',
  'bluetooth',
] as const;

/** Lock an ambient API on the receiver and on every prototype defining the API.
 * Browser APIs can be inherited accessors, so shadowing the receiver alone
 * leaves the original capability reachable through its prototype descriptor. */
function lockAmbientProperty(receiver: object, name: string): boolean {
  let locked = true;
  for (let owner: object | null = receiver; owner; owner = Object.getPrototypeOf(owner)) {
    if (owner !== receiver && !Object.hasOwn(owner, name)) continue;
    try {
      Object.defineProperty(owner, name, { value: undefined, writable: false, configurable: false });
    } catch { /* Check the descriptor even when replacement was refused. */ }
    const descriptor = Object.getOwnPropertyDescriptor(owner, name);
    if (!descriptor || !('value' in descriptor) || descriptor.value !== undefined || descriptor.writable || descriptor.configurable) locked = false;
  }
  return locked;
}

/** Remove bypass channels before any untrusted hook runs in its dedicated realm.
 * `extra` lets a Node host add its own ambient APIs. */
export function lockDownAmbientCapabilities(scope: Record<string, unknown>, extra: readonly string[] = []): void {
  const names = [...STRICT_AMBIENT_GLOBALS, ...extra];
  const live = names.filter(name => !lockAmbientProperty(scope, name));
  const navigator = scope.navigator;
  const liveNavigator = navigator && typeof navigator === 'object'
    ? STRICT_NAVIGATOR_PROPERTIES.filter(name => !lockAmbientProperty(navigator, name))
    : [];
  if (live.length || liveNavigator.length) {
    throw new Error(`strict hook worker could not disable ambient capabilities: ${[
      ...live,
      ...liveNavigator.map(name => `navigator.${name}`),
    ].join(', ')}`);
  }
}

// ── Bucket policy ────────────────────────────────────────────────────────────
// Which host namespaces are co-located (never proxied), and which methods are
// seeded / omitted rather than turned into an RPC stub.
const COLOCATED_NS = new Set(['color', 'geom', 'connectors', 'tokens', 'raster']); // raster: only canRaster is local (below)
// Sync feature-detects that MUST come from a seed (they read worker-absent globals).
const SEED_METHODS = new Set([
  'media.isAvailable', 'recorder.isAvailable', 'audio.isAvailable', 'viz.isAvailable',
  'speech.isAvailable', 'speech.transcribeAvailable', 'upscale.isAvailable', 'matte.isAvailable',
]);
// Methods that must never be a hook-facing RPC: the runtime drives these itself
// (it stays owner-resident and PUSHES frames/levels into the worker), and
// export.render carries a live DOM node.
const OMIT_METHODS = new Set([
  'media.start', 'media.stop', 'media.subscribe',
  'recorder.meter', 'profile.subscribe', 'export.render',
  // Sync feature-detects that are NOT the isAvailable family and are NOT yet
  // seeded: omit them so they can't be mis-proxied as a truthy Promise a hook
  // branches on synchronously. A tool that actually reads these must not opt
  // into isolation until they seed.
  'upscale.backend', 'upscale.models', 'upscale.modelBytes',
  'matte.backend', 'matte.models', 'matte.modelBytes',
  'speech.modelBytes', 'speech.transcribeModelBytes',
  // The token doc snapshot travels in the init message; the raw accessor is an
  // owner-side seam, never a hook-facing call.
  'tokens.raw',
]);

/** The methods a correctly-built worker proxy can ask the owning thread to run.
 * The owner's dispatcher uses this same derivation as an authorization check,
 * so a hook cannot bypass OMIT/seed/co-located policy by forging its own
 * `postMessage({t:'host-call', ...})`. */
export function workerRpcMethods(shape: HostShape): Set<string> {
  const out = new Set<string>();
  for (const [ns, methods] of Object.entries(shape)) {
    for (const method of methods) {
      const full = `${ns}.${method}`;
      if (COLOCATED_NS.has(ns) || OMIT_METHODS.has(full) || SEED_METHODS.has(full)) continue;
      out.add(full);
    }
  }
  return out;
}

/** The live host's shape: namespace → its own function-valued method names. An
 *  absent optional method is simply not listed, so the worker never builds a
 *  stub for it and a hook's `host.x?.y` feature-detect keeps working. */
export function introspectHost(host: object): HostShape {
  const shape: HostShape = {};
  for (const [ns, val] of Object.entries(host as Record<string, unknown>)) {
    if (val && typeof val === 'object') {
      // Leading-underscore methods are shell internals, never part of HostV1's
      // tool-facing contract.
      const methods = Object.keys(val).filter(k =>
        !k.startsWith('_') && typeof (val as Record<string, unknown>)[k] === 'function');
      if (methods.length) shape[ns] = methods;
    }
  }
  return shape;
}

/** Compute the sync feature-detect answers the worker can't (worker-absent globals). */
export function gatherHostSeeds(host: object): HostSeeds {
  const h = host as Record<string, Record<string, (...a: unknown[]) => unknown>>;
  const call = (ns: string, method: string, ...args: unknown[]): unknown => {
    try { const o = h[ns]; return o && typeof o[method] === 'function' ? o[method](...args) : undefined; }
    catch { return undefined; }
  };
  return {
    'media.isAvailable': call('media', 'isAvailable'),
    'recorder.isAvailable': { audio: call('recorder', 'isAvailable', 'audio'), video: call('recorder', 'isAvailable', 'video'), screen: call('recorder', 'isAvailable', 'screen') },
    'audio.isAvailable': call('audio', 'isAvailable'),
    'viz.isAvailable': call('viz', 'isAvailable'),
    'speech.isAvailable': call('speech', 'isAvailable'),
    'speech.transcribeAvailable': call('speech', 'transcribeAvailable'),
    'upscale.isAvailable': call('upscale', 'isAvailable'),
    'matte.isAvailable': call('matte', 'isAvailable'),
  };
}

// ── The pure, testable core ───────────────────────────────────────────────────

interface Run {
  host: HostV1;
  mod: Partial<Record<WorkerHookName, (ctx: unknown) => unknown>>;
  /** pending worker→owner host-calls, by hostCallId. */
  waiters: Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>;
  logBuf: { level: string; msg: string; ctx?: unknown }[];
  flushTimer: ReturnType<typeof setTimeout> | null;
  /** Swap the co-located tokens' document (a `tokens` message); absent when the
   *  run was mounted with no token document. */
  setTokens?: (doc: unknown, excluded: string[]) => void;
}

/** Build the singleton color/geom/connectors once (shared across all runs in this worker). */
function makeColocatedApis(geom?: HostV1['geom']) {
  return { color: makeColorApi(), geom: geom ?? makeGeomApi(), connectors: makeConnectorsApi() };
}

/** The time an isolated hook has left to run. See `createHookBudget`. */
export interface HookBudget {
  /** The hook asked the owner for something: stop counting until the answer is sent. */
  hostCallStarted(): void;
  /** The owner answered: count again from the time that was left. */
  hostCallEnded(): void;
  /** The hook finished or its worker is gone: never expire. */
  clear(): void;
}

/**
 * A hook's execution budget for a worker executor, counted only while the hook's
 * own code can be running.
 *
 * The budget exists to stop a wedged hook: a synchronous loop the owner cannot
 * interrupt any other way than by ending the worker. Time the hook spends
 * waiting on a `host.*` call is the owner's own work (decoding a clip, rendering
 * a tune, a fetch), so that wait is not charged. Charging it ended the worker of
 * any tool whose first host call took longer than the budget, and an ended
 * worker cannot deliver the late result the runtime would still have applied.
 * Calls nest: the count resumes when the last one in flight is answered.
 */
export function createHookBudget(ms: number, onExpire: () => void): HookBudget {
  let left = ms;
  let inFlight = 0;
  let since = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let done = false;
  const run = (): void => {
    since = Date.now();
    timer = setTimeout(() => { timer = null; if (!done) { done = true; onExpire(); } }, Math.max(0, left));
  };
  run();
  return {
    hostCallStarted(): void {
      if (done) return;
      if (inFlight++ > 0 || timer === null) return;
      clearTimeout(timer);
      timer = null;
      left -= Date.now() - since;
    },
    hostCallEnded(): void {
      if (done || inFlight === 0) return;
      if (--inFlight === 0) run();
    },
    clear(): void {
      done = true;
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}

export interface HookWorkerCoreOpts {
  /** A shell-prepared synchronous numerical API for this worker realm. */
  geom?: HostV1['geom'];
  hostCallSeq?: () => number;
  /** The worker realm's own answer to `host.raster.canRaster()` - whether a
   *  bitmap can be decoded/drawn here. A browser Worker probes
   *  createImageBitmap/OffscreenCanvas; a Node thread answers false. */
  canRaster?: () => boolean;
}

/**
 * The worker's message handler + host-proxy construction, with the transport
 * injected. Returns `{ handle }` - feed it every inbound message.
 */
export function createHookWorkerCore(port: HookWorkerPort, opts: HookWorkerCoreOpts = {}) {
  const runs = new Map<number, Run>();
  const apis = makeColocatedApis(opts.geom);
  let hostCallCounter = 0;
  const nextHostCallId = opts.hostCallSeq ?? (() => ++hostCallCounter);
  const canRaster = opts.canRaster ?? (() => false);

  function scheduleFlush(runId: number, run: Run): void {
    if (run.flushTimer != null) return;
    run.flushTimer = setTimeout(() => {
      run.flushTimer = null;
      if (run.logBuf.length) { port.post({ t: 'log', runId, entries: run.logBuf.splice(0) }); }
    }, 250);
  }

  /** Build the co-located tokens surface from the snapshotted doc - a local
   *  per-theme TokenSet cache; the async signatures just wrap the sync result.
   *  `swap` replaces the document under the same object, so a hook that kept a
   *  reference to `host.tokens` reads the new theme too. `axes` and `family`
   *  (plans/319) are built only when the owning host has them, so an isolated
   *  hook feature-detects exactly what an in-realm one would. */
  function makeTokens(initialDoc: unknown, excluded: string[], members: readonly string[] = []): { tokens: NonNullable<HostV1['tokens']>; swap: (doc: unknown, excluded: string[]) => void } {
    let doc = initialDoc;
    const byTheme = new Map<string, TokenSet>();
    let excl = new Set(excluded);
    const swap = (next: unknown, nextExcluded: string[]): void => {
      doc = next;
      excl = new Set(nextExcluded);
      byTheme.clear();
    };
    const ensure = (opts: TokenResolveOptions = {}): TokenSet => {
      const key = tokenSelectionKey(opts);
      let set = byTheme.get(key);
      if (!set) { set = createTokenSet(doc, opts); if (byTheme.size >= 64) byTheme.delete(byTheme.keys().next().value!); byTheme.set(key, set); }
      return set;
    };
    const tokens: NonNullable<HostV1['tokens']> = {
      get: async (o = {}) => ensure(o),
      inspect: async (o = {}) => inspectTokenDocument(doc, o),
      resolve: async (ref, o = {}) => ensure(o).resolve(ref),
      themes: async () => ensure().themes(),
      ...(members.includes('axes') ? { axes: async () => tokenAxesOf(doc) } : {}),
      ...(members.includes('family') ? { family: async (role?: string, o: TokenResolveOptions = {}) => tokenFamily(doc, role, o, ensure) } : {}),
      ...(members.includes('rules') ? { rules: async (filter?: { kind?: string; toolId?: string; mode?: string }) => tokenRulesOf(doc, filter) } : {}),
      colors: async (o = {}) => {
        const list = ensure(o).colors();
        if (!excl.size) return list;
        return list.filter(c => {
          const p = aliasPath(c.ref) ?? c.ref;
          return !excl.has(p) && !excl.has(p.startsWith('color.') ? p : `color.${p}`);
        });
      },
    };
    return { tokens, swap };
  }

  /** Assemble the proxy `host` a hook sees inside the worker. */
  function buildHost(runId: number, msg: HookInitMsg, owner: Run): HostV1 {
    const run = () => runs.get(runId)!;
    const host: Record<string, unknown> = {
      version: '1',
      shell: msg.shell,
      capabilities: msg.capabilities,
      log: (level: string, m: string, ctx?: unknown) => {
        const r = run();
        r.logBuf.push({ level, msg: m, ctx });
        scheduleFlush(runId, r);
      },
      color: apis.color,
      geom: apis.geom,
      ...(msg.hostShape.connectors ? { connectors: apis.connectors } : {}),
    };
    if (msg.tokenDoc != null) {
      const made = makeTokens(msg.tokenDoc, msg.tokenExcluded, msg.hostShape.tokens ?? []);
      host.tokens = made.tokens;
      owner.setTokens = made.swap;
    }

    // Bucket B/C: build stubs from the introspected shape.
    for (const [ns, methods] of Object.entries(msg.hostShape)) {
      if (COLOCATED_NS.has(ns) && ns !== 'raster') continue; // color/geom/tokens handled above
      const nsObj: Record<string, unknown> = (host[ns] as Record<string, unknown>) ?? {};
      for (const method of methods) {
        const full = `${ns}.${method}`;
        if (OMIT_METHODS.has(full)) continue;
        if (ns === 'raster' && method === 'canRaster') {
          // Recomputed locally - realm-portable by design.
          nsObj[method] = () => canRaster();
          continue;
        }
        if (SEED_METHODS.has(full)) {
          const seeded = msg.seeds[full];
          if (full === 'recorder.isAvailable') {
            // seeded is a by-kind map { audio, video, screen }
            const map = (seeded ?? {}) as Record<string, boolean>;
            nsObj[method] = (kind: string = 'audio') => Boolean(map[kind]);
          } else {
            nsObj[method] = () => seeded;
          }
          continue;
        }
        // Default: an async RPC to the owning-thread host.
        nsObj[method] = (...args: unknown[]) => rpcHostCall(runId, full, args);
      }
      if (Object.keys(nsObj).length) host[ns] = nsObj;
    }
    return host as unknown as HostV1;
  }

  function rpcHostCall(runId: number, method: string, args: unknown[]): Promise<unknown> {
    const r = runs.get(runId);
    if (!r) return Promise.reject(new Error(`host-call after dispose (${method})`));
    const hostCallId = nextHostCallId();
    return new Promise((resolve, reject) => {
      r.waiters.set(hostCallId, { resolve, reject });
      port.post({ t: 'host-call', runId, hostCallId, method, args });
    });
  }

  /** Compile hooks.js in this realm - same factory shape as engine getHookFactory. */
  function compile(host: HostV1, source: string): {
    mod: Partial<Record<WorkerHookName, (ctx: unknown) => unknown>>;
    inRealmOnlyDeclared: InRealmOnlyHookName[];
  } {
    const factory = new Function(
      'host',
      `${source}; return {` +
      [...WORKER_HOOK_NAMES, ...IN_REALM_ONLY_HOOK_NAMES]
        .map(n => `${n}: typeof ${n} !== 'undefined' ? ${n} : null`).join(',') +
      `};`,
    ) as (h: HostV1) => Record<string, unknown>;
    const raw = factory(host);
    const mod: Partial<Record<WorkerHookName, (ctx: unknown) => unknown>> = {};
    for (const n of WORKER_HOOK_NAMES) {
      if (typeof raw[n] === 'function') mod[n] = raw[n] as (ctx: unknown) => unknown;
    }
    return {
      mod,
      inRealmOnlyDeclared: IN_REALM_ONLY_HOOK_NAMES.filter(n => typeof raw[n] === 'function'),
    };
  }

  function handle(msg: HookWorkerIn): void {
    if (msg.t === 'init') {
      const run: Run = { host: null as unknown as HostV1, mod: {}, waiters: new Map(), logBuf: [], flushTimer: null };
      runs.set(msg.runId, run);
      let declared: WorkerHookName[] = [];
      let inRealmOnlyDeclared: InRealmOnlyHookName[] = [];
      let compileError: string | undefined;
      try {
        run.host = buildHost(msg.runId, msg, run);
        const compiled = compile(run.host, msg.hooksSource);
        run.mod = compiled.mod;
        inRealmOnlyDeclared = compiled.inRealmOnlyDeclared;
        declared = WORKER_HOOK_NAMES.filter(n => run.mod[n] != null);
      } catch (e) {
        // A hooks.js that throws AT COMPILE TIME can't run here. Report it so the
        // owner REJECTS the mount and falls back to the in-realm executor -
        // matching in-realm loudness (a syntax error there fails createRuntime),
        // not a silent all-null-hooks mount. Drop the dead run so it can't leak.
        compileError = (e as Error).message;
        runs.delete(msg.runId);
      }
      port.post({ t: 'init-done', runId: msg.runId, declared, inRealmOnlyDeclared, compileError });
      return;
    }
    if (msg.t === 'invoke') {
      const run = runs.get(msg.runId);
      const fn = run?.mod[msg.name as WorkerHookName];
      if (!run || !fn) {
        port.post({ t: 'invoke-done', runId: msg.runId, callId: msg.callId, ok: false, error: `no hook '${msg.name}'` });
        return;
      }
      // Re-attach the worker's host proxy - ctx crossed the wire WITHOUT it.
      const ctx = { ...msg.ctx, host: run.host,
        ...((msg.name === 'onInit' || msg.name === 'onInput') ? {
          report: (patch: Record<string, unknown>, opts?: { ready?: boolean }) => port.post({ t: 'report', runId: msg.runId, callId: msg.callId, patch, ...(opts?.ready ? { ready: true } : {}) }),
        } : {}),
      };
      Promise.resolve()
        .then(() => fn(ctx))
        .then(
          (patch) => port.post({ t: 'invoke-done', runId: msg.runId, callId: msg.callId, ok: true, patch }),
          (err: unknown) => port.post({ t: 'invoke-done', runId: msg.runId, callId: msg.callId, ok: false, error: err instanceof Error ? err.message : String(err) }),
        );
      return;
    }
    if (msg.t === 'host-reply') {
      const w = runs.get(msg.runId)?.waiters;
      const waiter = w?.get(msg.hostCallId);
      if (waiter) {
        w!.delete(msg.hostCallId);
        if (msg.ok) waiter.resolve(msg.value);
        else waiter.reject(new Error(msg.error ?? 'host call failed'));
      }
      return;
    }
    if (msg.t === 'tokens') {
      // A run mounted with no tokens has none to follow, and a failed snapshot
      // (null) keeps the theme the hooks already read rather than blanking the tokens.
      if (msg.tokenDoc != null) runs.get(msg.runId)?.setTokens?.(msg.tokenDoc, Array.isArray(msg.tokenExcluded) ? msg.tokenExcluded : []);
      return;
    }
    if (msg.t === 'dispose') {
      const run = runs.get(msg.runId);
      if (run) {
        if (run.flushTimer != null) clearTimeout(run.flushTimer);
        for (const wtr of run.waiters.values()) wtr.reject(new Error('mount disposed'));
        runs.delete(msg.runId);
      }
      return;
    }
  }

  return { handle, _runs: runs };
}
