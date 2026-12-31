// SPDX-License-Identifier: MPL-2.0
/**
 * createDeterministicTestHost - a hermetic test double built on createMockHost.
 *
 * Supplies a controllable clock, a seeded PRNG (Mulberry32), deep-cloned state
 * inspection, and a hard-refusing `host.net` so pure tools and hooks can be
 * tested reproducibly without jsdom, Chromium, wall-clock drift or network I/O.
 */
import type { HostV1 } from './host-v1.ts';
import { createMockHost, type CreateMockHostOpts, type MockHost, type MockHostInspection } from './mock-host.ts';

export interface DeterministicTestHostOpts extends CreateMockHostOpts {
  /** Initial wall clock instant (epoch ms or ISO string). Default: 2027-01-01T00:00:00.000Z. */
  now?: number | string;
  /** 32-bit unsigned seed for `random()`. Default: 0x5eed1234. */
  seed?: number;
  /** Refuse `host.net.fetch` calls loudly instead of leaving `host.net` absent. Default: true. */
  refuseNetwork?: boolean;
}

export interface DeterministicSnapshot extends MockHostInspection {
  nowMs: number;
  nowIso: string;
  clockReads: number;
  randomDraws: number;
  deniedNetworkUrls: readonly string[];
}

export type DeterministicTestHost = MockHost & {
  /** Deterministic clock instant (increments `clockReads`). */
  now(): number;
  /** Deterministic ISO-8601 timestamp for `now()`. */
  nowIso(): string;
  /** Advance the fake clock by `ms` milliseconds. */
  advanceClock(ms: number): number;
  /** Seeded deterministic float in [0, 1) (Mulberry32). */
  random(): number;
  /** Deep-cloned read-only snapshot of everything recorded by the host. */
  snapshot(): DeterministicSnapshot;
};

const DEFAULT_EPOCH_MS = Date.parse('2027-01-01T00:00:00.000Z');

function mulberry32(initialSeed: number): () => number {
  let state = initialSeed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cloneValue<T>(value: T): T {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}

export function createDeterministicTestHost(opts: DeterministicTestHostOpts = {}): DeterministicTestHost {
  const base = createMockHost(opts);
  let currentMs = typeof opts.now === 'number'
    ? opts.now
    : typeof opts.now === 'string'
      ? Date.parse(opts.now)
      : DEFAULT_EPOCH_MS;
  if (!Number.isFinite(currentMs)) throw new Error(`Invalid deterministic host clock: ${String(opts.now)}`);

  const nextRandom = mulberry32(opts.seed ?? 0x5eed1234);
  let clockReads = 0;
  let randomDraws = 0;
  const deniedNetworkUrls: string[] = [];

  const host = base as DeterministicTestHost;
  const baseState = base.state;
  const savedState = new Map<string, object>();

  // Wrap state so callers cannot mutate stored slots through returned references.
  host.state = {
    async save(slot, data) {
      const cloned = cloneValue(data);
      savedState.set(slot, cloned);
      await baseState.save(slot, cloned);
    },
    async load(slot) {
      const found = savedState.get(slot);
      return found ? cloneValue(found) : null;
    },
    async list() {
      const entries = await baseState.list();
      return entries.map((entry) => ({ ...entry, updatedAt: new Date(currentMs).toISOString() }));
    },
    async delete(slot) {
      savedState.delete(slot);
      await baseState.delete(slot);
    },
  };

  if (opts.refuseNetwork !== false) {
    (host as HostV1).net = {
      async fetch(url: string) {
        deniedNetworkUrls.push(String(url));
        throw new Error(`Deterministic test host refused network call to ${url}`);
      },
      async isAllowed() {
        return false;
      },
    } as HostV1['net'];
  }

  host.now = () => {
    clockReads++;
    return currentMs;
  };
  host.nowIso = () => {
    clockReads++;
    return new Date(currentMs).toISOString();
  };
  host.advanceClock = (ms: number) => {
    if (!Number.isFinite(ms)) throw new Error(`Invalid clock advance: ${String(ms)}`);
    currentMs += ms;
    return currentMs;
  };
  host.random = () => {
    randomDraws++;
    return nextRandom();
  };
  host.snapshot = () => {
    const inspected = base.inspect;
    const stateCopy = new Map<string, object>();
    for (const [k, v] of savedState) stateCopy.set(k, cloneValue(v));
    return {
      state: stateCopy,
      clipboardText: [...inspected.clipboardText],
      exports: inspected.exports.map((e) => ({ ...e })),
      logs: inspected.logs.map((l) => ({ ...l })),
      nowMs: currentMs,
      nowIso: new Date(currentMs).toISOString(),
      clockReads,
      randomDraws,
      deniedNetworkUrls: [...deniedNetworkUrls],
    };
  };

  return host;
}
