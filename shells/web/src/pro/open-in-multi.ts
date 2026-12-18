// SPDX-License-Identifier: MPL-2.0
/**
 * Bridge from Batch (`/pro`, `#/batch`) to Multi-edit (`#/multi`).
 *
 * Persists 2..50 selected or grouped BatchRows into session slots (reusing
 * `row.sourceSlot` when present so existing project slots update in place, or
 * minting `${toolId}:${stamp + idx}` with a readable label incorporating row note
 * and locale), preserving `row.values`, `__tokenSelection`, `__tokenLinks`, and
 * Design `__designTool` rules, then navigates to `#/multi?s=...`.
 */
import type { StateAPI } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { MULTI_EDIT_MAX, MULTI_EDIT_MIN } from '../lib/multi-edit-limits.ts';
import { navigateTo } from '../nav.ts';
import { rowRenderValues } from './design-fields.ts';

export interface OpenInMultiRow {
  uid?: string;
  toolId: string;
  sourceSlot?: string;
  note?: string;
  artifactDigest?: string;
  manifest?: ToolManifest | null;
  values?: Record<string, unknown>;
  format?: string;
  filename?: string;
  outWidth?: number;
  outHeight?: number;
  unit?: string;
  dpi?: number;
  profile?: string;
  bleed?: string;
  marks?: string;
}

export interface OpenInMultiOptions {
  originFolderId?: string | null;
  now?: () => number;
  navigate?: (hash: string) => void;
}

export interface OpenInMultiResult {
  slots: string[];
  route: string;
}

function firstNonEmpty(record: Readonly<Record<string, unknown>>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return undefined;
}

/** Derive a concise human-readable label for a variation card in `#/multi`. */
export function deriveMultiRowLabel(row: OpenInMultiRow, index: number): string {
  const values = row.values ?? {};
  const note = typeof row.note === 'string' && row.note.trim() ? row.note.trim() : undefined;
  const locale = firstNonEmpty(values, ['locale', 'lang', 'language']);
  const base =
    note ??
    firstNonEmpty(values, ['headline', 'heading', 'title', 'name', 'subject', 'label']) ??
    (typeof row.filename === 'string' && row.filename.trim() ? row.filename.trim() : undefined) ??
    row.manifest?.name ??
    `${row.toolId} ${index + 1}`;

  if (locale && !base.toLowerCase().includes(locale.toLowerCase())) {
    return `${base} (${locale})`;
  }
  return base;
}

export function canOpenInMultiEdit(rows: readonly { toolId?: string }[]): boolean {
  const count = rows.filter((r) => Boolean(r.toolId)).length;
  return count >= MULTI_EDIT_MIN && count <= MULTI_EDIT_MAX;
}

export async function openRowsInMultiEdit(
  rows: readonly OpenInMultiRow[],
  stateApi: Pick<StateAPI, 'save' | 'load'>,
  opts: OpenInMultiOptions = {},
): Promise<OpenInMultiResult | null> {
  const usable = rows.filter((r) => Boolean(r.toolId));
  if (usable.length < MULTI_EDIT_MIN || usable.length > MULTI_EDIT_MAX) {
    return null;
  }

  const stamp = (opts.now ?? Date.now)();
  const usedSlots = new Set<string>();
  const slots: string[] = [];

  for (let idx = 0; idx < usable.length; idx++) {
    const row = usable[idx]!;
    let slot =
      typeof row.sourceSlot === 'string' && row.sourceSlot.trim() && !usedSlots.has(row.sourceSlot.trim())
        ? row.sourceSlot.trim()
        : `${row.toolId}:${stamp + idx}`;
    while (usedSlots.has(slot)) {
      slot = `${row.toolId}:${stamp + idx + usedSlots.size}`;
    }
    usedSlots.add(slot);

    const existingRaw = row.sourceSlot === slot ? await stateApi.load(slot).catch(() => null) : null;
    const existing =
      existingRaw && typeof existingRaw === 'object' && !Array.isArray(existingRaw)
        ? (existingRaw as Record<string, unknown>)
        : null;

    const rawValues = row.values ?? {};
    const renderedValues = rowRenderValues({ toolId: row.toolId, values: rawValues });
    const cleanValues: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(renderedValues)) {
      if (!k.startsWith('__')) cleanValues[k] = v;
    }

    // Preserve __tokenSelection, __tokenLinks, and __designTool explicitly.
    const tokenSelection = rawValues.__tokenSelection ?? existing?.__tokenSelection;
    const tokenLinks = rawValues.__tokenLinks ?? existing?.__tokenLinks;
    const designTool = rawValues.__designTool ?? existing?.__designTool;
    const communication = rawValues.__communication ?? existing?.__communication;

    const existingMeta: Record<string, unknown> = {};
    if (existing) {
      for (const [k, v] of Object.entries(existing)) {
        if (k.startsWith('__') && k !== '__tokenSelection' && k !== '__tokenLinks') {
          existingMeta[k] = v;
        }
      }
    }

    const label =
      (typeof existing?.__label === 'string' && existing.__label.trim()
        ? existing.__label.trim()
        : undefined) ?? deriveMultiRowLabel(row, idx);

    const payload: Record<string, unknown> = {
      ...existingMeta,
      ...cleanValues,
      ...(tokenSelection !== undefined ? { __tokenSelection: structuredClone(tokenSelection) } : {}),
      ...(tokenLinks !== undefined ? { __tokenLinks: structuredClone(tokenLinks) } : {}),
      ...(designTool !== undefined ? { __designTool: structuredClone(designTool) } : {}),
      ...(communication !== undefined ? { __communication: communication } : {}),
      __toolId: row.toolId,
      __toolVersion: row.manifest?.version ?? existing?.__toolVersion ?? '1.0.0',
      ...(row.artifactDigest ? { __toolArtifact: row.artifactDigest } : {}),
      __label: label,
      __export_format: row.format ?? (typeof existing?.__export_format === 'string' ? existing.__export_format : ''),
      __export_filename: row.filename ?? (typeof existing?.__export_filename === 'string' ? existing.__export_filename : ''),
      __export_width: row.outWidth != null ? String(row.outWidth) : (typeof existing?.__export_width === 'string' ? existing.__export_width : ''),
      __export_height: row.outHeight != null ? String(row.outHeight) : (typeof existing?.__export_height === 'string' ? existing.__export_height : ''),
      __export_unit: row.unit ?? (typeof existing?.__export_unit === 'string' ? existing.__export_unit : 'px'),
      __export_dpi: row.dpi != null ? String(row.dpi) : (typeof existing?.__export_dpi === 'string' ? existing.__export_dpi : ''),
      ...(row.profile ? { __export_profile: row.profile } : {}),
      ...(row.bleed ? { __export_bleed: row.bleed } : {}),
      ...(row.marks ? { __export_marks: row.marks } : {}),
    };

    await stateApi.save(slot, payload);
    row.sourceSlot = slot;
    slots.push(slot);
  }

  const sParam = slots.map(encodeURIComponent).join(',');
  const fromSuffix = opts.originFolderId ? `&from=${encodeURIComponent(opts.originFolderId)}` : '';
  const route = `#/multi?s=${sParam}${fromSuffix}`;
  (opts.navigate ?? navigateTo)(route);
  return { slots, route };
}
