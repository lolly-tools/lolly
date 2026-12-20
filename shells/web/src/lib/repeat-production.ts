// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import {
  WHAT_STAYS_BOX_FIELD,
  readBoxConstraints,
  type ConstrainedObject,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import { XPREFS_SLOT_PREFIX } from './batch-slots.ts';
import { currentAccountScopeKey } from './account-scope.ts';

export interface OutputShape { format: string; unit: string; dpi: number; outWidth?: number; outHeight?: number }
export interface SanitizedRuleAuthority {
  source: string;
  sourceKind: string;
  whoMayChange: string;
  ruleId: string;
}
export interface SanitizedRequiredRule {
  id: string;
  objectId: string;
  kind: string;
  tier: 'required';
  authority?: SanitizedRuleAuthority;
}
export interface SetupProtections {
  requiredConstraints: SanitizedRequiredRule[];
  lockedFieldIds?: string[];
}
export interface Setup extends OutputShape {
  name: string;
  toolId: string;
  version: string;
  digest?: string;
  pinned: boolean;
  settings: Record<string, string | number | boolean>;
  protections?: SetupProtections;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function parseBoxesValueStrict(raw: unknown): ConstrainedObject[] {
  if (raw === undefined || raw === null || raw === '') return [];
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Could not verify required protections: malformed boxes payload.');
    }
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Could not verify required protections: malformed boxes payload.');
  }
  for (const box of parsed) {
    if (!isPlainObject(box)) {
      throw new Error('Could not verify required protections: malformed box entry.');
    }
    const env = box[WHAT_STAYS_BOX_FIELD];
    if (env !== undefined && env !== null) {
      if (!isPlainObject(env) || !Array.isArray(env.items)) {
        throw new Error('Could not verify required protections: malformed constraint payload.');
      }
      for (const item of env.items) {
        if (
          !isPlainObject(item)
          || (item.tier !== 'personal' && item.tier !== 'required')
          || typeof item.id !== 'string' || !item.id.trim()
          || typeof item.kind !== 'string' || !item.kind.trim()
        ) {
          throw new Error('Could not verify required protections: malformed constraint item.');
        }
      }
    }
  }
  return parsed as ConstrainedObject[];
}

/**
 * Strip personal text (`expected`, `label`) and arbitrary nested metadata (`extra`,
 * unknown authority fields) so persisted protection metadata contains only
 * privacy-safe enforcement fields.
 */
export function sanitizeRequiredRule(
  rule: ProtectionConstraintV1 | SanitizedRequiredRule,
): SanitizedRequiredRule | null {
  if (rule?.tier !== 'required' || typeof rule.id !== 'string' || !rule.id.trim()
    || typeof rule.objectId !== 'string' || !rule.objectId.trim()
    || typeof rule.kind !== 'string' || !rule.kind.trim()) {
    return null;
  }
  const out: SanitizedRequiredRule = {
    id: rule.id.trim().slice(0, 120),
    objectId: rule.objectId.trim().slice(0, 120),
    kind: rule.kind.trim().slice(0, 80),
    tier: 'required',
  };
  const auth = rule.authority;
  if (auth && isPlainObject(auth)
    && typeof auth.source === 'string'
    && typeof auth.sourceKind === 'string'
    && typeof auth.whoMayChange === 'string'
    && typeof auth.ruleId === 'string') {
    out.authority = {
      source: auth.source.trim().slice(0, 120),
      sourceKind: auth.sourceKind.trim().slice(0, 80),
      whoMayChange: auth.whoMayChange.trim().slice(0, 120),
      ruleId: auth.ruleId.trim().slice(0, 120),
    };
  }
  return out;
}

/**
 * Extract privacy-safe Plan 426 required protections from a row's values.
 * Fails closed (throws) when serialized boxes or constraint envelopes are malformed.
 */
export function extractRowRequiredProtections(
  values: Record<string, unknown>,
  extra?: { requiredConstraints?: readonly (ProtectionConstraintV1 | SanitizedRequiredRule)[]; lockedFieldIds?: readonly string[] },
  manifest?: ToolManifest,
): SetupProtections {
  const privateFieldIds = new Set(
    (manifest?.inputs ?? [])
      .filter(input => Boolean(input.sharePrivacy || input.bindToProfile || input.bindToMeta))
      .map(input => input.id),
  );
  const requiredConstraints: SanitizedRequiredRule[] = [];
  const seen = new Set<string>();
  const addRule = (rule: ProtectionConstraintV1 | SanitizedRequiredRule) => {
    const clean = sanitizeRequiredRule(rule);
    if (!clean || privateFieldIds.has(clean.objectId)) return;
    const key = `${clean.objectId}\0${clean.kind}\0${clean.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    requiredConstraints.push(clean);
  };
  const boxes = parseBoxesValueStrict(values.boxes);
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i]!;
    const id = typeof box.id === 'string' && box.id ? box.id : String(i);
    for (const item of readBoxConstraints(box, id).items) addRule(item);
  }
  for (const rule of extra?.requiredConstraints ?? []) addRule(rule);
  const lockedFieldIds = [...new Set(
    (extra?.lockedFieldIds ?? [])
      .filter(id => typeof id === 'string' && id.trim() && !privateFieldIds.has(id.trim()))
      .map(id => id.trim()),
  )];
  return {
    requiredConstraints,
    ...(lockedFieldIds.length ? { lockedFieldIds } : {}),
  };
}

export function reusableSettings(manifest: ToolManifest, values: Record<string, unknown>, approved?: Set<string>) {
  const settings: Setup['settings'] = {};
  for (const field of manifest.inputs) {
    if ((approved && !approved.has(field.id)) || field.bindToProfile || field.sharePrivacy || field.bindToMeta || !['color', 'number', 'select', 'boolean'].includes(field.type)) continue;
    const value = values[field.id];
    if (typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number') settings[field.id] = value;
  }
  return settings;
}

export function singleRun<A extends unknown[]>(run: (...args: A) => Promise<void>) {
  let busy = false;
  return async (...args: A) => {
    if (busy) return;
    busy = true;
    try { await run(...args); } finally { busy = false; }
  };
}

export function setupFor(name: string, manifest: ToolManifest, digest: string | undefined, shape: OutputShape,
  values: Record<string, unknown>, approved: Set<string>,
  protections?: { requiredConstraints?: readonly (ProtectionConstraintV1 | SanitizedRequiredRule)[]; lockedFieldIds?: readonly string[] }): Setup {
  const settings = reusableSettings(manifest, values, approved);
  const { format, unit, dpi, outWidth, outHeight } = shape;
  const captured = extractRowRequiredProtections(values, protections, manifest);
  const hasProtections = captured.requiredConstraints.length > 0 || (captured.lockedFieldIds?.length ?? 0) > 0;
  return { name: name.trim().slice(0, 80), toolId: manifest.id, version: manifest.version, digest, pinned: false,
    format, unit, dpi, outWidth, outHeight, settings, ...(hasProtections ? { protections: captured } : {}) };
}

export function remember(list: Setup[], setup: Setup): Setup[] {
  const next = [setup, ...list.filter(entry => entry.name !== setup.name)];
  const pins = next.filter(entry => entry.pinned);
  if (pins.length > 10) throw new Error('Unpin a setup first.');
  return [...pins, ...next.filter(entry => !entry.pinned).slice(0, 10)];
}

function sanitizePersistedProtections(protections: SetupProtections | undefined): SetupProtections | undefined {
  if (!protections || !isPlainObject(protections)) return undefined;
  const requiredConstraints = Array.isArray(protections.requiredConstraints)
    ? protections.requiredConstraints
      .map(rule => sanitizeRequiredRule(rule))
      .filter((rule): rule is SanitizedRequiredRule => rule !== null)
    : [];
  const lockedFieldIds = Array.isArray(protections.lockedFieldIds)
    ? [...new Set(protections.lockedFieldIds.filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()))]
    : [];
  if (!requiredConstraints.length && !lockedFieldIds.length) return undefined;
  return {
    requiredConstraints,
    ...(lockedFieldIds.length ? { lockedFieldIds } : {}),
  };
}

export function setupHistory(state: HostV1['state']) {
  const scope = currentAccountScopeKey();
  const key = XPREFS_SLOT_PREFIX + 'repeat-v1:' + encodeURIComponent(scope);
  return {
    async read(): Promise<Setup[]> {
      const data = await state.load(key);
      return data && 'setups' in data && Array.isArray(data.setups) ? data.setups.slice(0, 20) : [];
    },
    async write(setups: Setup[]) {
      if (scope !== currentAccountScopeKey()) throw new Error('Account changed.');
      const sanitized = setups.slice(0, 20).map(entry => {
        const cleanProtections = sanitizePersistedProtections(entry.protections);
        const { protections: _drop, ...rest } = entry;
        return cleanProtections ? { ...rest, protections: cleanProtections } : rest;
      });
      if (sanitized.length) await state.save(key, { setups: sanitized });
      else await state.delete(key);
    },
  };
}

function longest(value: unknown): number {
  if (typeof value === 'string') return /^(data:|blob:)/.test(value) ? 0 : value.length;
  if (!value || typeof value !== 'object' || ArrayBuffer.isView(value)) return 0;
  let length = 0;
  for (const child of Object.values(value)) length = Math.max(length, longest(child));
  return length;
}

export function samples<R extends { values: Record<string, unknown> }>(rows: R[]): R[] {
  if (!rows.length) return rows;
  let max = -1, index = 0;
  rows.forEach((row, i) => {
    const length = longest(row.values);
    if (length > max) { max = length; index = i; }
  });
  return [...new Set([index, 0, rows.length - 1, Math.floor(rows.length / 2)])].slice(0, 3).map(i => rows[i]!);
}

export function collisions(entries: { uid: string; name: string }[]): Set<string> {
  const seen = new Map<string, string>();
  const conflicts = new Set<string>();
  for (const { uid, name } of entries) {
    const key = name.normalize('NFC').toLowerCase();
    const other = seen.get(key);
    if (other !== undefined) { conflicts.add(other); conflicts.add(uid); }
    seen.set(key, uid);
  }
  return conflicts;
}

/** Limit additional references to full raster outputs retained by a finished tray group. */
export function posterBudget() {
  let count = 0, bytes = 0;
  return (blob: Blob) => {
    if (count >= 3 || bytes + blob.size > 12 * 1024 * 1024) return false;
    count++;
    bytes += blob.size;
    return true;
  };
}

export function productionRows<R extends { uid: string; toolId: string; sourceAssetId?: string; filename?: string }>(rows: R[], correction?: string) {
  return rows.filter(row => correction ? row.uid === correction : row.toolId || row.sourceAssetId || row.filename);
}
