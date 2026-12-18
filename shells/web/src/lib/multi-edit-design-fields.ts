// SPDX-License-Identifier: MPL-2.0
/**
 * Named Design fields for Multi-Edit (plan 377 + bulk-editor localization).
 *
 * Reads the named fields that Design sessions declare in their `__designTool`
 * rules draft (`designSessionFields` / `sharedDesignFields`), builds sidebar
 * controls through `buildInputModel`, maps `[data-box-id]` canvas layers back
 * to their driving named field or text recipe, and writes edits into each
 * session's layers and text recipes through `fillDesignSession`.
 *
 * Pure seam module: no DOM, no host, no storage.
 */
import { buildInputModel } from '@lolly/engine';
import type { InputModelItem, InputSpec, InputValue } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import {
  checkDesignSessionFields,
  designSessionDraft,
  designSessionFields,
  fillDesignSession,
  sharedDesignFields,
  type DesignSessionField,
  type SharedDesignField,
} from './design-session-fields.ts';

type Row = Record<string, unknown>;

export interface MultiEditDesignMember {
  tool: { manifest: { id: string } };
  data: Readonly<Row>;
  values: Record<string, InputValue>;
  runtime: (Pick<Runtime, 'getModel' | 'applyPatch'> & Partial<Pick<Runtime, 'resolveRefs'>>) | null;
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

function modelFromSpecs(specs: InputSpec[], initial: Record<string, InputValue>): InputModelItem[] {
  if (!specs.length) return [];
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

/** Named Design fields declared on a single Design member, in draft order. */
export function memberDesignFields(member: MultiEditDesignMember): DesignSessionField[] {
  if (member.tool.manifest.id !== 'design') return [];
  return designSessionFields(memberDesignSnapshot(member));
}

/** Build `InputModelItem[]` entries for a single Design member's card from its `__designTool` fields. */
export function memberDesignFieldModel(member: MultiEditDesignMember): InputModelItem[] {
  const fields = memberDesignFields(member);
  if (!fields.length) return [];
  const initial: Record<string, InputValue> = {};
  const specs: InputSpec[] = [];
  for (const field of fields) {
    if (field.value !== undefined) initial[field.id] = field.value as InputValue;
    specs.push({ ...(field.input as InputSpec), showIf: undefined });
  }
  return modelFromSpecs(specs, initial);
}

/**
 * Resolve a clicked Design layer (`[data-box-id="<layerId>"]`) to the first active
 * `__designTool` named field or recipe input that targets `layerId`, or null when
 * no named field drives that layer.
 */
export function designFieldForLayerId(member: MultiEditDesignMember, layerId: string): string | null {
  if (!layerId || member.tool.manifest.id !== 'design') return null;
  const snap = memberDesignSnapshot(member);
  const draft = designSessionDraft(snap);
  if (!draft) return null;
  const activeIds = new Set(designSessionFields(snap).map((f) => f.id));
  if (!activeIds.size) return null;

  for (const field of draft.inputs) {
    const id = field?.input?.id;
    if (typeof id !== 'string' || !activeIds.has(id)) continue;
    if (Array.isArray(field.targets) && field.targets.some((t) => t.layerId === layerId)) {
      return id;
    }
    const choice = draft.choices.find((c) => c.inputId === id);
    if (choice?.options.some((opt) => opt.writes.some((w) => w.layerId === layerId))) {
      return id;
    }
  }

  for (const recipe of draft.recipes) {
    if (recipe.target?.layerId !== layerId) continue;
    for (const part of recipe.parts) {
      if ('inputId' in part && activeIds.has(part.inputId)) return part.inputId;
    }
  }
  return null;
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
  return modelFromSpecs(specs, initial);
}

export interface SharedDesignEditResult {
  ok: boolean;
  error?: string;
}

async function writeDesignPatch(
  member: MultiEditDesignMember,
  patch: Record<string, InputValue>,
): Promise<void> {
  if (member.runtime) {
    await member.runtime.applyPatch(patch);
    await member.runtime.resolveRefs?.();
  } else {
    member.values = { ...member.values, ...patch };
  }
  member.dirty = true;
}

/** Write one named Design field edit into a single Design member's session. */
export async function applyMemberDesignFieldEdit(
  member: MultiEditDesignMember,
  fieldId: string,
  value: InputValue,
): Promise<SharedDesignEditResult> {
  if (member.tool.manifest.id !== 'design') return { ok: false, error: 'Not a Design session.' };
  const snap = memberDesignSnapshot(member);
  const findings = checkDesignSessionFields(snap, { [fieldId]: value }, false);
  if (findings.length) return { ok: false, error: findings[0]!.message };
  let filled: Row;
  try {
    filled = fillDesignSession(snap, { [fieldId]: value });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  const patch: Record<string, InputValue> = { boxes: filled.boxes as InputValue };
  if (filled.textDocument !== undefined) patch.textDocument = filled.textDocument as InputValue;
  await writeDesignPatch(member, patch);
  return { ok: true };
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
    let filled: Row;
    try {
      filled = fillDesignSession(snap, { [field.id]: value });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    const patch: Record<string, InputValue> = { boxes: filled.boxes as InputValue };
    if (filled.textDocument !== undefined) patch.textDocument = filled.textDocument as InputValue;
    patches.push({ member, patch });
  }
  for (const { member, patch } of patches) {
    await writeDesignPatch(member, patch);
  }
  return { ok: true };
}
