// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { readBoxConstraints, type ConstrainedObject, type ProtectionConstraintV1 } from '../../../../engine/src/what-stays.ts';
import { XPREFS_SLOT_PREFIX } from './batch-slots.ts';
import { currentAccountScopeKey } from './account-scope.ts';

export interface OutputShape { format: string; unit: string; dpi: number; outWidth?: number; outHeight?: number }
export interface SetupProtections {
  requiredConstraints: ProtectionConstraintV1[];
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

function parseBoxesValue(raw: unknown): ConstrainedObject[] {
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return []; }
  }
  return Array.isArray(raw) ? raw as ConstrainedObject[] : [];
}

/** Extract Plan 426 required protection constraints from a row's values. */
export function extractRowRequiredProtections(
  values: Record<string, unknown>,
  extra?: SetupProtections,
): SetupProtections {
  const requiredConstraints: ProtectionConstraintV1[] = [];
  const seen = new Set<string>();
  const addRule = (rule: ProtectionConstraintV1) => {
    if (rule?.tier !== 'required' || typeof rule.objectId !== 'string' || !rule.objectId) return;
    const key = `${rule.objectId}\0${rule.kind}\0${rule.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    requiredConstraints.push(structuredClone(rule));
  };
  const boxes = parseBoxesValue(values.boxes);
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box || typeof box !== 'object') continue;
    const id = typeof box.id === 'string' && box.id ? box.id : String(i);
    for (const item of readBoxConstraints(box, id).items) addRule(item);
  }
  for (const rule of extra?.requiredConstraints ?? []) addRule(rule);
  const lockedFieldIds = [...new Set((extra?.lockedFieldIds ?? []).filter(id => typeof id === 'string' && id.trim()))];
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
  values: Record<string, unknown>, approved: Set<string>, protections?: SetupProtections): Setup {
  const settings = reusableSettings(manifest, values, approved);
  const { format, unit, dpi, outWidth, outHeight } = shape;
  const captured = extractRowRequiredProtections(values, protections);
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
      if (setups.length) await state.save(key, { setups });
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
