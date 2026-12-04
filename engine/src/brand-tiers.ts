// SPDX-License-Identifier: MPL-2.0
/**
 * Sponsor and partner tier definitions (plan 386 M8).
 *
 * Reads `$extensions["com.suse.lolly"].tiers` with field-by-field diagnostics,
 * and reads approved `tool-table` rules whose `parameters.table` is `"presence"`.
 * Each tier's `presence` is a share of the lead mark's area (0 < presence <= 1),
 * never pixels, and optional `minSize` holds a minimum drawn size floor.
 *
 * Pure: no filesystem, no network, no clock.
 */
import type { BrandRuleV1 } from '@lolly-tools/core/brand-system-v1';
import { TOOL_TABLE_RULE_KIND, toolTableParameters } from './brand-system.ts';
import { tokenRulesOf } from './brand-rules.ts';
import { TOKEN_EXT } from './token-ext.ts';

export const MAX_BRAND_TIERS = 16;
export const PRESENCE_TABLE_NAME = 'presence' as const;

export interface BrandTierMinSizeV1 {
  px?: number;
  pt?: number;
  mm?: number;
}

export interface BrandTierV1 {
  id: string;
  label: string;
  /** Share of the lead mark's area: 0 < presence <= 1. */
  presence: number;
  minSize?: BrandTierMinSizeV1;
}

export interface BrandTierProblem {
  pointer: string;
  found: unknown;
  message: string;
}

export type BrandTiersReading =
  | { state: 'absent'; tiers: []; problems: [] }
  | { state: 'readable'; tiers: BrandTierV1[]; problems: [] }
  | { state: 'unreadable'; tiers: []; problems: BrandTierProblem[] };

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => !!value && typeof value === 'object' && !Array.isArray(value);

function parseMinSize(
  value: unknown,
  pointer: string,
  problems: BrandTierProblem[],
): BrandTierMinSizeV1 | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    problems.push({ pointer, found: value, message: `${pointer} must be an object with positive px, pt, or mm values.` });
    return undefined;
  }
  const out: BrandTierMinSizeV1 = {};
  const allowed = ['px', 'pt', 'mm'] as const;
  for (const key of Object.keys(value)) {
    if (!(allowed as readonly string[]).includes(key)) {
      problems.push({ pointer: `${pointer}/${key}`, found: value[key], message: `${pointer}/${key} is not a recognised minimum-size unit.` });
      continue;
    }
    const n = value[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) {
      problems.push({ pointer: `${pointer}/${key}`, found: n, message: `${pointer}/${key} must be a positive finite number.` });
      continue;
    }
    out[key as keyof BrandTierMinSizeV1] = n;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Validate a standalone tiers array with field-by-field diagnostics. */
export function brandTiersReading(value: unknown): BrandTiersReading {
  if (value === undefined) return { state: 'absent', tiers: [], problems: [] };
  if (!Array.isArray(value)) {
    return {
      state: 'unreadable',
      tiers: [],
      problems: [{ pointer: '', found: value, message: 'tiers must be an array of tier definitions.' }],
    };
  }
  if (value.length > MAX_BRAND_TIERS) {
    return {
      state: 'unreadable',
      tiers: [],
      problems: [{ pointer: '', found: value.length, message: `tiers takes at most ${MAX_BRAND_TIERS} entries.` }],
    };
  }

  const problems: BrandTierProblem[] = [];
  const tiers: BrandTierV1[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < value.length; i++) {
    const entry = value[i];
    const base = `/${i}`;
    if (!isRecord(entry)) {
      problems.push({ pointer: base, found: entry, message: `tiers[${i}] must be an object.` });
      continue;
    }
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!id || [...id].length > 160) {
      problems.push({ pointer: `${base}/id`, found: entry.id, message: `tiers[${i}].id must be a non-empty string up to 160 characters.` });
    } else if (seenIds.has(id.toLowerCase())) {
      problems.push({ pointer: `${base}/id`, found: entry.id, message: `tiers[${i}].id "${id}" must be unique.` });
    } else {
      seenIds.add(id.toLowerCase());
    }

    const label = typeof entry.label === 'string' ? entry.label.trim() : '';
    if (!label || [...label].length > 500) {
      problems.push({ pointer: `${base}/label`, found: entry.label, message: `tiers[${i}].label must be a non-empty string up to 500 characters.` });
    }

    const presence = entry.presence;
    if (typeof presence !== 'number' || !Number.isFinite(presence) || presence <= 0 || presence > 1) {
      problems.push({ pointer: `${base}/presence`, found: presence, message: `tiers[${i}].presence must be a number greater than 0 and at most 1.` });
    }

    const minSize = parseMinSize(entry.minSize, `${base}/minSize`, problems);

    if (id && label && typeof presence === 'number' && Number.isFinite(presence) && presence > 0 && presence <= 1) {
      tiers.push({ id, label, presence, ...(minSize ? { minSize } : {}) });
    }
  }

  if (problems.length > 0) return { state: 'unreadable', tiers: [], problems };
  return { state: 'readable', tiers, problems: [] };
}

/** Read `$extensions["com.suse.lolly"].tiers` from a token document. */
export function brandTiersOf(doc: unknown): BrandTiersReading {
  const ext = isRecord(doc) && isRecord(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return brandTiersReading(isRecord(ext) ? ext.tiers : undefined);
}

/** Extract an ordered presence tier list from approved `tool-table` rules (`parameters.table === "presence"`). */
export function presenceTiersFromRules(rules: readonly BrandRuleV1[]): BrandTierV1[] | null {
  for (const rule of rules) {
    if (rule?.kind !== TOOL_TABLE_RULE_KIND || rule?.review?.state !== 'approved') continue;
    const params = toolTableParameters(rule.parameters);
    if (!params || params.table !== PRESENCE_TABLE_NAME) continue;
    const mapped: unknown[] = params.rows.slice(0, MAX_BRAND_TIERS).map((row, idx) => {
      const label = typeof row.label === 'string' && row.label.trim()
        ? row.label.trim()
        : typeof row.tier === 'string' && row.tier.trim()
          ? row.tier.trim()
          : typeof row.id === 'string' && row.id.trim()
            ? row.id.trim()
            : '';
      const id = typeof row.id === 'string' && row.id.trim()
        ? row.id.trim()
        : label ? label.toLowerCase().replace(/\s+/g, '-') : `tier-${idx + 1}`;
      return {
        id,
        label: label || id,
        presence: row.presence,
        ...(row.minSize !== undefined ? { minSize: row.minSize } : {}),
      };
    });
    const reading = brandTiersReading(mapped);
    if (reading.state === 'readable' && reading.tiers.length > 0) return reading.tiers;
  }
  return null;
}

/**
 * Effective presence tiers for a tool (default `logo-wall`):
 * prefers an approved `tool-table` rule with `table: "presence"`, then falls back
 * to `$extensions["com.suse.lolly"].tiers`. Returns null when neither is present.
 */
export function effectivePresenceTiers(doc: unknown, toolId = 'logo-wall'): BrandTierV1[] | null {
  const rules = tokenRulesOf(doc, { kind: TOOL_TABLE_RULE_KIND, toolId });
  const fromRules = presenceTiersFromRules(rules);
  if (fromRules) return fromRules;
  const reading = brandTiersOf(doc);
  return reading.state === 'readable' && reading.tiers.length > 0 ? reading.tiers : null;
}
