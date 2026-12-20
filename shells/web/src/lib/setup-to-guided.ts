// SPDX-License-Identifier: MPL-2.0
/**
 * Bridge from a saved Repeat Setup (Plan 425) to a Guided Sharing draft (Plan 427).
 *
 * Converts only approved, non-private reusable settings and unlocked manifest fields
 * into candidate recipient fields with friendly labels. Personal row values, file
 * handles, per-row overrides, and private profile/meta bindings are strictly excluded.
 * Plan 426 locked/required rules keep protected fields fixed so they cannot be made
 * editable. Saving a private reusable setup never publishes as a team tool, and
 * previewing or reopening never runs a batch or delivers files.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { InputSpec } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import {
  isKnownConstraintKind,
  type ManagedRuleAuthority,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import { tRaw } from '../i18n.ts';
import { fieldProblem, raster, type GuidedField, type GuidedRequest } from './guided-sharing.ts';
import { reusableSettings, type OutputShape, type Setup } from './repeat-production.ts';

const GUIDED_ID_RE = /^[a-zA-Z][\w-]{0,79}$/;
const MAX_GUIDED_FIELDS = 24;
const IMAGE_ACCEPT_RE = /image\/|\.(png|jpe?g|webp)\b/i;

export interface LockedGuidedField {
  id: string;
  label: string;
  reason: string;
  authority?: ManagedRuleAuthority;
}

export interface PrivateGuidedSetupField {
  id: string;
  label: string;
  type: 'text' | 'image';
  required?: boolean;
  maxLength?: number;
  formats?: string[];
}

export interface PrivateGuidedSetupRecord {
  __toolId: string;
  __toolVersion: string;
  __label: string;
  __guidedSetup: {
    kind: 'private-reusable-setup';
    publishesAsTeamTool: false;
    teamReviewRequired: true;
    sourceSetupName: string;
    digest?: string;
    output: OutputShape;
    fixedSettings: Record<string, string | number | boolean>;
    lockedFieldIds: string[];
    fields: PrivateGuidedSetupField[];
  };
  [key: string]: unknown;
}

export interface SetupToGuidedOptions {
  /** Plan 426 protection constraints; required rules lock matching fields. */
  constraints?: readonly ProtectionConstraintV1[];
  /** Explicit field ids that must remain fixed and cannot be made editable. */
  lockedFieldIds?: ReadonlySet<string>;
  /** Expected artifact digest from the loaded tool, checked against setup.digest. */
  expectedDigest?: string;
}

export interface SetupGuidedDraft {
  sourceSetupName: string;
  toolId: string;
  version: string;
  digest?: string;
  output: OutputShape;
  fixedSettings: Record<string, string | number | boolean>;
  fields: GuidedField[];
  initial: GuidedField[];
  lockedFields: LockedGuidedField[];
  fixedSummary: string[];
  strippedIds: string[];
  publishesAsTeamTool: false;
  autoRunsBatch: false;
  check(changes: Record<string, string>, selectedIds?: ReadonlySet<string>): string;
  buildPreviewRequest(
    selectedFields: readonly GuidedField[],
    opts?: { requester?: string; recipient?: string; ttlMs?: number; includeLocked?: boolean },
  ): GuidedRequest;
  buildPrivateReusableSetup(selectedFields: readonly GuidedField[], label?: string): PrivateGuidedSetupRecord;
}

function friendlyLabel(input: InputSpec): string {
  const explicit = input.label?.trim();
  if (explicit) return explicit.slice(0, 80);
  const spaced = input.id
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  if (!spaced) return input.id;
  return (spaced[0]!.toUpperCase() + spaced.slice(1)).slice(0, 80);
}

function isImageCandidate(input: InputSpec): boolean {
  if (input.type === 'asset') return input.allowUpload !== false;
  if (input.type === 'file') {
    const accept = input.accept;
    if (!accept || (Array.isArray(accept) && !accept.length)) return true;
    const entries = Array.isArray(accept) ? accept : [String(accept)];
    return entries.some(entry => IMAGE_ACCEPT_RE.test(entry));
  }
  return false;
}

function lockingConstraintFor(
  input: InputSpec,
  kind: 'text' | 'image',
  constraints: readonly ProtectionConstraintV1[],
): ProtectionConstraintV1 | undefined {
  return constraints.find(c =>
    c.objectId === input.id
    && c.tier === 'required'
    && (kind === 'image' || !isKnownConstraintKind(c.kind) || c.kind === 'words' || c.kind === 'focal-subject'),
  );
}

function safeSampleValue(input: InputSpec, kind: 'text' | 'image'): string {
  if (kind === 'text') return typeof input.default === 'string' ? input.default : '';
  return raster(input.default) ? input.default : '';
}

function sanitizeOutputShape(setup: OutputShape): OutputShape {
  const out: OutputShape = {
    format: setup.format,
    unit: setup.unit,
    dpi: setup.dpi,
  };
  if (typeof setup.outWidth === 'number' && Number.isFinite(setup.outWidth) && setup.outWidth > 0) {
    out.outWidth = setup.outWidth;
  }
  if (typeof setup.outHeight === 'number' && Number.isFinite(setup.outHeight) && setup.outHeight > 0) {
    out.outHeight = setup.outHeight;
  }
  return out;
}

/**
 * Convert a saved RepeatSetup and its loaded ToolManifest into a Plan 427
 * guided-sharing draft. Never reads personal batch rows or file handles.
 */
export function setupToGuidedDraft(
  setup: Setup,
  manifest: ToolManifest,
  opts: SetupToGuidedOptions = {},
): SetupGuidedDraft {
  if (setup.toolId !== manifest.id) {
    throw new Error(tRaw('This setup belongs to a different template.'));
  }
  if (setup.version !== manifest.version || (opts.expectedDigest !== undefined && setup.digest !== opts.expectedDigest)) {
    throw new Error(tRaw('Template changed. Review and save a new setup.'));
  }

  const constraints = opts.constraints ?? [];
  const explicitLocked = opts.lockedFieldIds ?? new Set<string>();
  const rawSettings = setup.settings && typeof setup.settings === 'object' ? setup.settings : {};
  const fixedSettings = reusableSettings(manifest, rawSettings, new Set(Object.keys(rawSettings)));

  const strippedSet = new Set<string>();
  for (const key of Object.keys(rawSettings)) {
    if (!Object.hasOwn(fixedSettings, key)) strippedSet.add(key);
  }

  const fields: GuidedField[] = [];
  const lockedFields: LockedGuidedField[] = [];
  const lockedFieldSamples = new Map<string, GuidedField>();
  const fixedSummary: string[] = [];
  const seenIds = new Set<string>();

  for (const input of manifest.inputs) {
    if (input.bindToProfile || input.sharePrivacy || input.bindToMeta || input.showIf || !GUIDED_ID_RE.test(input.id)) {
      strippedSet.add(input.id);
      continue;
    }
    if (seenIds.has(input.id)) continue;
    seenIds.add(input.id);

    const label = friendlyLabel(input);

    if (Object.hasOwn(fixedSettings, input.id)) {
      fixedSummary.push(label + ': ' + String(fixedSettings[input.id]));
      continue;
    }

    const kind: 'text' | 'image' | null =
      input.type === 'text' || input.type === 'longtext'
        ? 'text'
        : isImageCandidate(input)
          ? 'image'
          : null;
    if (!kind) continue;

    const lockedRule = lockingConstraintFor(input, kind, constraints);
    if (explicitLocked.has(input.id) || lockedRule) {
      const reason = lockedRule?.label?.trim()
        || lockedRule?.authority?.note?.trim()
        || (lockedRule?.authority?.source ? tRaw('Locked by {source}.', { source: lockedRule.authority.source }) : tRaw('Protected by a required rule.'));
      lockedFields.push({
        id: input.id,
        label,
        reason,
        ...(lockedRule?.authority ? { authority: lockedRule.authority } : {}),
      });
      lockedFieldSamples.set(input.id, {
        id: input.id,
        label,
        type: kind,
        editable: false,
        value: typeof lockedRule?.expected?.text === 'string' && kind === 'text'
          ? lockedRule.expected.text
          : safeSampleValue(input, kind),
        required: input.required,
        maxLength: kind === 'text' ? input.maxLength : undefined,
        formats: kind === 'image' ? ['png', 'jpeg', 'webp'] : undefined,
      });
      continue;
    }

    if (fields.length >= MAX_GUIDED_FIELDS) continue;
    fields.push({
      id: input.id,
      label,
      type: kind,
      editable: true,
      value: safeSampleValue(input, kind),
      required: input.required,
      maxLength: kind === 'text' ? input.maxLength : undefined,
      formats: kind === 'image' ? ['png', 'jpeg', 'webp'] : undefined,
    });
  }

  const candidateById = new Map(fields.map(field => [field.id, field]));
  const lockedIdSet = new Set(lockedFields.map(field => field.id));
  const output = sanitizeOutputShape(setup);

  function check(changes: Record<string, string>, selectedIds?: ReadonlySet<string>): string {
    for (const [id, value] of Object.entries(changes)) {
      if (lockedIdSet.has(id)) return tRaw('This field is fixed.');
      const candidate = candidateById.get(id);
      if (!candidate || (selectedIds && !selectedIds.has(id))) return tRaw('This field is fixed.');
      const issue = fieldProblem(candidate, value);
      if (issue) return issue;
    }
    return '';
  }

  function resolveSelected(selectedFields: readonly GuidedField[]): GuidedField[] {
    const out: GuidedField[] = [];
    const used = new Set<string>();
    for (const entry of selectedFields) {
      if (used.has(entry.id) || lockedIdSet.has(entry.id)) continue;
      const base = candidateById.get(entry.id);
      if (!base) continue;
      used.add(base.id);
      out.push({
        ...base,
        label: entry.label.trim() || base.label,
        editable: true,
      });
      if (out.length >= MAX_GUIDED_FIELDS) break;
    }
    return out;
  }

  function buildPreviewRequest(
    selectedFields: readonly GuidedField[],
    previewOpts: { requester?: string; recipient?: string; ttlMs?: number; includeLocked?: boolean } = {},
  ): GuidedRequest {
    const editable = resolveSelected(selectedFields);
    const locked = previewOpts.includeLocked
      ? [...lockedFieldSamples.values()].slice(0, Math.max(0, MAX_GUIDED_FIELDS - editable.length))
      : [];
    return {
      requester: previewOpts.requester ?? tRaw('Sample designer'),
      recipient: previewOpts.recipient ?? tRaw('Sample designer'),
      expiresAt: Date.now() + (previewOpts.ttlMs ?? 86400000),
      fields: [...editable, ...locked],
    };
  }

  function buildPrivateReusableSetup(selectedFields: readonly GuidedField[], label?: string): PrivateGuidedSetupRecord {
    const editable = resolveSelected(selectedFields);
    if (!editable.length) {
      throw new Error(tRaw('Choose at least one field before saving a private setup.'));
    }
    const baseName = (label ?? setup.name).trim() || manifest.name || manifest.id;
    const finalLabel = tRaw('{name} (private setup)', { name: baseName });
    return {
      ...fixedSettings,
      __toolId: manifest.id,
      __toolVersion: manifest.version,
      __label: finalLabel,
      __guidedSetup: {
        kind: 'private-reusable-setup',
        publishesAsTeamTool: false,
        teamReviewRequired: true,
        sourceSetupName: setup.name,
        ...(setup.digest ? { digest: setup.digest } : {}),
        output,
        fixedSettings: { ...fixedSettings },
        lockedFieldIds: [...lockedIdSet],
        fields: editable.map(field => ({
          id: field.id,
          label: field.label,
          type: field.type,
          ...(field.required ? { required: true } : {}),
          ...(field.maxLength ? { maxLength: field.maxLength } : {}),
          ...(field.formats ? { formats: [...field.formats] } : {}),
        })),
      },
    };
  }

  return {
    sourceSetupName: setup.name,
    toolId: manifest.id,
    version: manifest.version,
    ...(setup.digest ? { digest: setup.digest } : {}),
    output,
    fixedSettings,
    fields,
    initial: fields.slice(0, 2),
    lockedFields,
    fixedSummary,
    strippedIds: [...strippedSet],
    publishesAsTeamTool: false,
    autoRunsBatch: false,
    check,
    buildPreviewRequest,
    buildPrivateReusableSetup,
  };
}

/**
 * Persist a private reusable guided setup via host.state (never localStorage).
 * Saving a private setup never publishes a team tool and never triggers export.
 */
export async function savePrivateGuidedSetup(
  state: HostV1['state'],
  draft: SetupGuidedDraft,
  selectedFields: readonly GuidedField[],
  label?: string,
): Promise<{ key: string; record: PrivateGuidedSetupRecord }> {
  if (selectedFields.some(f => !f.label.trim())) {
    throw new Error(tRaw('Give each selected field a label.'));
  }
  const record = draft.buildPrivateReusableSetup(selectedFields, label);
  const key = draft.toolId + ':' + crypto.randomUUID();
  await state.save(key, record);
  const verified = await state.load(key);
  if (!verified) throw new Error(tRaw('Could not save a private setup on this device.'));
  return { key, record };
}
