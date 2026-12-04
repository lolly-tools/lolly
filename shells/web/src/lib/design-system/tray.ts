// SPDX-License-Identifier: MPL-2.0
/**
 * The persistent candidate tray (plan 97 SS8) - what a Source scan or a group-add
 * lands in before anything is committed to the design system. Model + persistence
 * only; the dockable panel / bottom sheet lives elsewhere.
 *
 * Candidates never overwrite each other silently: `add()` dedupes on type+value
 * (case-insensitive) so a rescanned source doesn't pile up duplicates, and a
 * previously-dismissed candidate coming back in a new scan is treated as live
 * information again - it revives to pending rather than staying buried.
 */

import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { DesignCensus } from './census.ts';

export type CandidateType = 'color' | 'font' | 'logo' | 'asset' | 'name';

export interface Candidate {
  id: string;
  type: CandidateType;
  value: string;
  label?: string;
  /** Print CMYK percentages (0 to 100) from a standards colour table (plan 380 M7). */
  cmyk?: [number, number, number, number];
  /** Named spot/Pantone ink from a standards colour table (plan 380 M7). */
  spot?: string;
  /** Self-contained SVG markup for a waiting `logo` candidate kept in host.state (D4). */
  svg?: string;
  /** Catalog asset id when a candidate came from the organisation library (plan 387 M2). */
  assetId?: string;
  /** Separates standards colour-table swatches from fills lifted off chosen marks. */
  group?: 'table' | 'mark-fills';
  provenance: { kind: string; label: string; detail?: string; page?: number };
  state: 'pending' | 'added' | 'dismissed';
}

const TRAY_KEY = 'start.tray.v1';

interface StoredTray {
  candidates: Candidate[];
}

/** Deterministic id for a (type, value) pair, stable across sessions and
 *  independent of a value's original casing or surrounding whitespace - this is
 *  the same key `add()` dedupes on, so a candidate always lands on the same slot. */
function candidateId(type: CandidateType, value: string): string {
  const norm = value.trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < norm.length; i++) {
    h ^= norm.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${type}-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function dedupeKey(type: CandidateType, value: string): string {
  return `${type}:${value.trim().toLowerCase()}`;
}

/** Max byte length of one SVG mark kept in host.state tray (matches pending-files 4 MB cap). */
export const TRAY_LOGO_MAX_BYTES = 4 * 1024 * 1024;

/** Build persistent `logo` tray candidates from chosen marks (plan 380 D4). */
export function logoCandidatesFromMarks(
  marks: ReadonlyArray<{ svg: string; name: string; page?: number; assetId?: string }>,
  sourceLabel: string,
  sourceKind = 'pdf',
): Candidate[] {
  const out: Candidate[] = [];
  for (const m of marks) {
    if (!m.svg || m.svg.length > TRAY_LOGO_MAX_BYTES) continue;
    const name = m.name.trim() || 'Mark';
    const page = typeof m.page === 'number' && m.page >= 0 ? m.page + 1 : undefined;
    out.push({
      id: candidateId('logo', `${name}|${m.svg.slice(0, 256)}|${m.svg.length}`),
      type: 'logo',
      value: name,
      label: name,
      svg: m.svg,
      ...(m.assetId ? { assetId: m.assetId } : {}),
      provenance: { kind: sourceKind, label: sourceLabel, ...(page ? { page } : {}), ...(m.assetId ? { detail: m.assetId } : {}) },
      state: 'pending',
    });
  }
  return out;
}

/** Turns a scanned census into tray candidates: table swatches with their own
 *  names and print values, fills from chosen marks in their own group, one
 *  candidate per font family, and the source's name when present. */
export function candidatesFromCensus(
  census: DesignCensus,
  opts?: { maxColors?: number },
): Candidate[] {
  const maxColors = opts?.maxColors ?? 12;
  const out: Candidate[] = [];

  const tableRows = census.colors.filter((c) => c.group === 'table');
  const markFillRows = census.colors.filter((c) => c.group === 'mark-fills');
  const plainRows = census.colors.filter((c) => !c.group);

  const pushColor = (c: DesignCensus['colors'][number], group?: 'table' | 'mark-fills'): void => {
    out.push({
      id: candidateId('color', c.hex),
      type: 'color',
      value: c.hex,
      ...(c.name ? { label: c.name } : {}),
      ...(c.cmyk ? { cmyk: c.cmyk } : {}),
      ...(c.spot ? { spot: c.spot } : {}),
      ...(group ? { group } : {}),
      provenance: {
        kind: census.source.kind,
        label: census.source.label,
        detail: c.kind,
        ...(c.page ? { page: c.page } : {}),
      },
      state: 'pending',
    });
  };

  if (tableRows.length) {
    for (const c of tableRows) pushColor(c, 'table');
    const seenTable = new Set(tableRows.map((c) => c.hex.trim().toLowerCase()));
    const fills = [...markFillRows]
      .filter((c) => !seenTable.has(c.hex.trim().toLowerCase()))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, maxColors);
    for (const c of fills) pushColor(c, 'mark-fills');
  } else {
    const colors = [...markFillRows, ...plainRows]
      .sort((a, b) => b.weight - a.weight)
      .slice(0, maxColors);
    for (const c of colors) pushColor(c, c.group);
  }

  // One candidate per family - usage/label come from whichever entry has the
  // highest individual count (the family's dominant role wins ties left-to-right).
  const byFamily = new Map<string, { family: string; usage: string; bestCount: number }>();
  for (const f of census.fonts) {
    const key = f.family.trim().toLowerCase();
    const existing = byFamily.get(key);
    if (!existing) {
      byFamily.set(key, { family: f.family, usage: f.usage, bestCount: f.count });
    } else if (f.count > existing.bestCount) {
      existing.usage = f.usage;
      existing.bestCount = f.count;
    }
  }
  for (const f of byFamily.values()) {
    out.push({
      id: candidateId('font', f.family),
      type: 'font',
      value: f.family,
      provenance: { kind: census.source.kind, label: census.source.label, detail: f.usage },
      state: 'pending',
    });
  }

  if (census.name) {
    out.push({
      id: candidateId('name', census.name),
      type: 'name',
      value: census.name,
      provenance: { kind: census.source.kind, label: census.source.label },
      state: 'pending',
    });
  }

  return out;
}

export interface Tray {
  load(): Promise<void>;
  list(): Candidate[];
  add(candidates: Candidate[]): Promise<number>;
  markAdded(id: string): Promise<void>;
  dismiss(id: string): Promise<void>;
  dismissAll?(type?: CandidateType): Promise<void>;
  clearSource(label: string): Promise<void>;
  subscribe(cb: () => void): () => void;
}

export function createTray(host: HostV1): Tray {
  let candidates: Candidate[] = [];
  const listeners = new Set<() => void>();

  const notify = () => { for (const cb of listeners) cb(); };

  const persist = async () => {
    await host.state.save(TRAY_KEY, { candidates } satisfies StoredTray);
  };

  return {
    async load() {
      const stored = (await host.state.load(TRAY_KEY)) as StoredTray | null;
      candidates = Array.isArray(stored?.candidates) ? stored.candidates : [];
    },

    list() {
      return candidates;
    },

    async add(incoming) {
      let added = 0;
      for (const c of incoming) {
        const key = dedupeKey(c.type, c.value);
        const existing = candidates.find((x) => dedupeKey(x.type, x.value) === key);
        if (!existing) {
          candidates.push({ ...c, state: 'pending' });
          added++;
        } else if (existing.state === 'dismissed') {
          Object.assign(existing, c, { state: 'pending' });
          added++;
        }
        // already pending or added - a genuine duplicate, nothing to do.
      }
      await persist();
      notify();
      return added;
    },

    async markAdded(id) {
      const c = candidates.find((x) => x.id === id);
      if (!c) return;
      c.state = 'added';
      await persist();
      notify();
    },

    async dismiss(id) {
      const c = candidates.find((x) => x.id === id);
      if (!c) return;
      c.state = 'dismissed';
      await persist();
      notify();
    },

    async dismissAll(type) {
      let changed = false;
      for (const c of candidates) {
        if (c.state !== 'pending') continue;
        if (type && c.type !== type) continue;
        c.state = 'dismissed';
        changed = true;
      }
      if (!changed) return;
      await persist();
      notify();
    },

    async clearSource(label) {
      candidates = candidates.filter((c) => !(c.provenance.label === label && c.state === 'pending'));
      await persist();
      notify();
    },

    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
