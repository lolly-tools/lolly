// SPDX-License-Identifier: MPL-2.0
/**
 * One-shot `sessionStorage` bridge (`lolly:batch-seed-v1`) carrying a single-tool
 * editor's live input values into Row 1 of `/pro` Batch (`#/pro?tool=<id>&seed=1`).
 */

import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { SOCIAL_SCHEDULE_KEY_SET } from './model.ts';

export const BATCH_SEED_STORAGE_KEY = 'lolly:batch-seed-v1';
export const BATCH_SEED_MAX_BYTES = 64 * 1024;

const ALLOWED_META_KEYS = new Set(['__tokenSelection', '__tokenLinks', '__partnerKit']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_UNITS = new Set(['px', 'mm', 'cm', 'in', 'pt']);

export interface BatchSeedPayloadV1 {
  schema: 'lolly/batch-seed-v1';
  toolId: string;
  values: Record<string, unknown>;
  format?: string;
  filename?: string;
  width?: number;
  height?: number;
  unit?: string;
  dpi?: number;
  bleed?: string;
  marks?: string;
  profile?: string;
  createdAt: number;
}

export interface SeedTargetRow {
  toolId: string;
  manifest: ToolManifest | null;
  values: Record<string, unknown>;
  format?: string;
  filename?: string;
  outWidth?: number;
  outHeight?: number;
  unit?: string;
  dpi?: number;
  bleed?: string;
  marks?: string;
  profile?: string;
}

export interface SeedRunPrintSettings {
  bleed?: string;
  marks?: string;
  profile?: string;
}

function defaultSessionStorage(): Pick<Storage, 'getItem' | 'removeItem'> | null {
  try {
    return typeof globalThis.sessionStorage !== 'undefined' ? globalThis.sessionStorage : null;
  } catch {
    return null;
  }
}

export function hasBatchSeedQueryFlag(hash: string): boolean {
  const qIdx = hash.indexOf('?');
  if (qIdx < 0) return false;
  return new URLSearchParams(hash.slice(qIdx + 1)).get('seed') === '1';
}

/**
 * Read and immediately clear `lolly:batch-seed-v1` from `sessionStorage`.
 * Returns a validated payload only when `seed=1` (if `hash` is supplied), byte size
 * is `<= 64 KiB`, and `toolId` matches `expectedToolId`.
 */
export function consumeBatchSeed(
  expectedToolId: string,
  opts?: {
    storage?: Pick<Storage, 'getItem' | 'removeItem'> | null;
    hash?: string;
  },
): BatchSeedPayloadV1 | null {
  const storage = opts?.storage !== undefined ? opts.storage : defaultSessionStorage();
  if (!storage) return null;

  let raw: string | null = null;
  try {
    raw = storage.getItem(BATCH_SEED_STORAGE_KEY);
    storage.removeItem(BATCH_SEED_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw || !expectedToolId) return null;
  if (opts?.hash !== undefined && !hasBatchSeedQueryFlag(opts.hash)) return null;
  if (new TextEncoder().encode(raw).byteLength > BATCH_SEED_MAX_BYTES) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const rec = parsed as Record<string, unknown>;
  if (rec.schema !== 'lolly/batch-seed-v1' || rec.toolId !== expectedToolId) return null;
  if (!rec.values || typeof rec.values !== 'object' || Array.isArray(rec.values)) return null;

  const cleanValues: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec.values as Record<string, unknown>)) {
    if (!FORBIDDEN_KEYS.has(k) && v !== undefined) cleanValues[k] = v;
  }

  return {
    schema: 'lolly/batch-seed-v1',
    toolId: expectedToolId,
    values: cleanValues,
    ...(typeof rec.format === 'string' && rec.format ? { format: rec.format } : {}),
    ...(typeof rec.filename === 'string' && rec.filename ? { filename: rec.filename } : {}),
    ...(typeof rec.width === 'number' && Number.isFinite(rec.width) && rec.width > 0 ? { width: rec.width } : {}),
    ...(typeof rec.height === 'number' && Number.isFinite(rec.height) && rec.height > 0 ? { height: rec.height } : {}),
    ...(typeof rec.unit === 'string' && ALLOWED_UNITS.has(rec.unit) ? { unit: rec.unit } : {}),
    ...(typeof rec.dpi === 'number' && Number.isFinite(rec.dpi) && rec.dpi > 0 ? { dpi: rec.dpi } : {}),
    ...(typeof rec.bleed === 'string' && rec.bleed.trim() ? { bleed: rec.bleed.trim() } : {}),
    ...(typeof rec.marks === 'string' && rec.marks.trim() ? { marks: rec.marks.trim() } : {}),
    ...(typeof rec.profile === 'string' && rec.profile.trim() ? { profile: rec.profile.trim() } : {}),
    createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : 0,
  };
}

/**
 * Apply a validated `BatchSeedPayloadV1` onto `row`, expanding any seeded input
 * columns out of `collapsed` so the creator sees their values right away.
 */
export function applyBatchSeedToRow(
  row: SeedTargetRow,
  seed: BatchSeedPayloadV1,
  collapsed?: Set<string>,
  runSettings?: SeedRunPrintSettings,
): boolean {
  if (!row.toolId || row.toolId !== seed.toolId) return false;
  const declaredIds = row.manifest
    ? new Set((row.manifest.inputs ?? []).map((inp) => inp.id))
    : null;

  for (const [k, v] of Object.entries(seed.values)) {
    if (FORBIDDEN_KEYS.has(k) || v === undefined) continue;
    const isAllowed = !declaredIds
      || declaredIds.has(k)
      || ALLOWED_META_KEYS.has(k)
      || SOCIAL_SCHEDULE_KEY_SET.has(k);
    if (!isAllowed) continue;
    row.values[k] = structuredClone(v);
    if (!declaredIds || declaredIds.has(k)) collapsed?.delete(k);
  }

  if (seed.format) {
    const supported = row.manifest?.render?.formats;
    if (!supported || supported.includes(seed.format)) row.format = seed.format;
  }
  if (seed.filename) row.filename = seed.filename;
  if (seed.width !== undefined) row.outWidth = seed.width;
  if (seed.height !== undefined) row.outHeight = seed.height;
  if (seed.unit && ALLOWED_UNITS.has(seed.unit)) row.unit = seed.unit;
  if (seed.dpi !== undefined) row.dpi = seed.dpi;
  if (seed.bleed) {
    row.bleed = seed.bleed;
    if (runSettings) runSettings.bleed = seed.bleed;
  }
  if (seed.marks) {
    row.marks = seed.marks;
    if (runSettings) runSettings.marks = seed.marks;
  }
  if (seed.profile) {
    row.profile = seed.profile;
    if (runSettings) runSettings.profile = seed.profile;
  }

  return true;
}
