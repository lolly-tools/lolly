// SPDX-License-Identifier: MPL-2.0
/**
 * Shared named Design fields for Multi-Edit (plan 377).
 *
 * Reads the named fields that two or more Design sessions declare in their
 * `__designTool` rules draft (`sharedDesignFields`), builds sidebar controls
 * through `buildInputModel`, and fans edits out into each session's layers and
 * text recipes through `fillDesignSession` (whether the session's runtime is
 * already live or still buffered in `member.values`).
 *
 * Pure seam module: no DOM, no host, no storage.
 */
import { buildInputModel } from '@lolly/engine';
import type { InputModelItem, InputSpec, InputValue } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import {
  checkDesignSessionFields,
  fillDesignSession,
  sharedDesignFields,
  type SharedDesignField,
} from './design-session-fields.ts';

type Row = Record<string, unknown>;

export interface MultiEditDesignMember {
  tool: { manifest: { id: string } };
  data: Readonly<Row>;
  values: Record<string, InputValue>;
  runtime: Pick<Runtime, 'getModel' | 'applyPatch'> | null;
  dirty: boolean;
}

/** Combine a member's live or buffered values with its saved `__designTool` draft. */
export function memberDesignSnapshot(member: MultiEditDesignMember): Row {
  const live: Row = member.runtime
    ? Object.fromEntries(member.runtime.getModel().map((item) => [item.id, item.value]))
    : { ...member.values };
  if (member.data.__designTool !== undefined && live.__designTool === undefined) {
    return { ...live, __designTool: member.data.__designTool };
  }
  return live;
}

/** Named Design fields shared by two or more Design members, excluding ids already handled as tool inputs. */
export function findSharedDesignFields(
  members: readonly MultiEditDesignMember[],
  excludeIds: ReadonlySet<string> = new Set(),
): SharedDesignField[] {
  const snapshots = members.map((m) => (m.tool.manifest.id === 'design' ? memberDesignSnapshot(m) : null));
  return sharedDesignFields(snapshots).filter((field) => !excludeIds.has(field.id));
}

/** Build `InputModelItem[]` entries for the Shared card from shared Design fields. */
export function sharedDesignFieldModel(
  members: readonly MultiEditDesignMember[],
  fields: readonly SharedDesignField[],
): InputModelItem[] {
  if (!fields.length) return [];
  const snapshots = members.map((m) => (m.tool.manifest.id === 'design' ? memberDesignSnapshot(m) : null));
  const live = sharedDesignFields(snapshots);
  const byId = new Map(live.map((f) => [f.id, f]));
  const initial: Record<string, InputValue> = {};
  const specs: InputSpec[] = [];
  for (const field of fields) {
    const current = byId.get(field.id) ?? field;
    const leadIndex = current.sessions[0];
    const leadValue = leadIndex !== undefined ? current.values[leadIndex] : undefined;
    if (leadValue !== undefined) initial[field.id] = leadValue as InputValue;
    specs.push({ ...(field.input as InputSpec), showIf: undefined });
  }
  const manifest: ToolManifest = {
    id: 'design-fields',
    name: 'Design fields',
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'community',
    description: '',
    render: { width: 1, height: 1, formats: [] },
    inputs: specs,
  };
  return buildInputModel(manifest, { initial }).map((item) => ({ ...item, showIf: undefined }));
}

export interface SharedDesignEditResult {
  ok: boolean;
  error?: string;
}

/** Fan one shared Design field edit out to every member that declares the field. */
export async function applySharedDesignFieldEdit(
  members: readonly MultiEditDesignMember[],
  field: SharedDesignField,
  value: InputValue,
): Promise<SharedDesignEditResult> {
  const patches: Array<{ member: MultiEditDesignMember; patch: Record<string, InputValue> }> = [];
  for (const index of field.sessions) {
    const member = members[index];
    if (!member) continue;
    const snap = memberDesignSnapshot(member);
    const findings = checkDesignSessionFields(snap, { [field.id]: value }, false);
    if (findings.length) return { ok: false, error: findings[0]!.message };
    const filled = fillDesignSession(snap, { [field.id]: value });
    const patch: Record<string, InputValue> = { boxes: filled.boxes as InputValue };
    if (filled.textDocument !== undefined) patch.textDocument = filled.textDocument as InputValue;
    patches.push({ member, patch });
  }
  for (const { member, patch } of patches) {
    if (member.runtime) {
      await member.runtime.applyPatch(patch);
    } else {
      member.values = { ...member.values, ...patch };
    }
    member.dirty = true;
  }
  return { ok: true };
}
