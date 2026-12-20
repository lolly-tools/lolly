// SPDX-License-Identifier: MPL-2.0
/**
 * Bridge from a saved Repeat Setup (Plan 425) to a Guided Sharing draft (Plan 427).
 *
 * Converts only approved, non-private reusable settings and unlocked manifest fields
 * into candidate recipient fields with friendly labels. Personal row values, file
 * handles, per-row overrides, and private profile/meta/conditional bindings are
 * strictly excluded. Plan 426 locked/required rules keep protected fields fixed so
 * they cannot be made editable. Saving a private reusable setup stays device-local
 * (account-scoped and excluded from device sync), never publishes as a team tool,
 * and previewing or reopening never runs a batch or delivers files.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { parseColor } from '../../../../engine/src/css-color.ts';
import type { InputSpec } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { isUnit } from '../../../../engine/src/units.ts';
import {
  isKnownConstraintKind,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import { tRaw } from '../i18n.ts';
import { currentAccountScopeKey } from './account-scope.ts';
import { GUIDED_SETUP_SLOT_PREFIX } from './batch-slots.ts';
import { fieldProblem, raster, type GuidedField, type GuidedRequest } from './guided-sharing.ts';
import {
  sanitizeRequiredRule,
  type OutputShape,
  type SanitizedRequiredRule,
  type SanitizedRuleAuthority,
  type Setup,
  type SetupProtections,
} from './repeat-production.ts';

const GUIDED_ID_RE = /^[a-zA-Z][\w-]{0,79}$/;
const FORMAT_RE = /^[a-z0-9][a-z0-9.+-]{0,23}$/i;
const IMAGE_ACCEPT_RE = /image\/|\.(png|jpe?g|webp)\b/i;
const IMAGE_ASSET_TYPE_RE = /^(image|photo|raster|picture|artwork|logo)$/i;
export const MAX_GUIDED_SELECTION = 24;
const MAX_PRIVATE_GUIDED_SETUPS = 20;

export interface LockedGuidedField {
  id: string;
  label: string;
  reason: string;
  authority?: SanitizedRuleAuthority;
}

export interface GuidedSelectionInput {
  id: string;
  label?: string;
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
    id: string;
    kind: 'private-reusable-setup';
    publishesAsTeamTool: false;
    teamReviewRequired: true;
    sourceSetupName: string;
    digest?: string;
    output: OutputShape;
    fixedSettings: Record<string, string | number | boolean>;
    lockedFieldIds: string[];
    requiredConstraints: SanitizedRequiredRule[];
    fields: PrivateGuidedSetupField[];
  };
  [key: string]: unknown;
}

export interface SetupToGuidedOptions {
  /** Plan 426 protection constraints; required rules lock matching fields. */
  constraints?: readonly (ProtectionConstraintV1 | SanitizedRequiredRule)[];
  /** Explicit field ids that must remain fixed and cannot be made editable. */
  lockedFieldIds?: ReadonlySet<string>;
  /** Artifact digest from the loaded tool, checked against setup.digest whenever either side has one. */
  expectedDigest?: string;
}

export interface SetupGuidedDraft {
  readonly sourceSetupName: string;
  readonly toolId: string;
  readonly version: string;
  readonly digest?: string;
  readonly output: OutputShape;
  readonly fixedSettings: Record<string, string | number | boolean>;
  readonly fields: GuidedField[];
  readonly initial: GuidedField[];
  readonly lockedFields: LockedGuidedField[];
  readonly fixedSummary: string[];
  readonly strippedIds: string[];
  readonly publishesAsTeamTool: false;
  readonly autoRunsBatch: false;
  check(changes: Record<string, string>, selectedIds?: ReadonlySet<string>): string;
  buildPreviewRequest(
    selectedFields: readonly GuidedSelectionInput[],
    opts?: { requester?: string; recipient?: string; ttlMs?: number; includeLocked?: boolean },
  ): GuidedRequest & { omittedLockedCount: number };
  buildPrivateReusableSetup(selectedFields: readonly GuidedSelectionInput[], label?: string): PrivateGuidedSetupRecord;
}

function cloneField(field: Readonly<GuidedField>): GuidedField {
  return {
    id: field.id,
    label: field.label,
    value: field.value,
    editable: field.editable,
    type: field.type,
    ...(field.required !== undefined ? { required: field.required } : {}),
    ...(field.maxLength !== undefined ? { maxLength: field.maxLength } : {}),
    ...(field.width !== undefined ? { width: field.width } : {}),
    ...(field.height !== undefined ? { height: field.height } : {}),
    ...(field.fontSize !== undefined ? { fontSize: field.fontSize } : {}),
    ...(field.minWidth !== undefined ? { minWidth: field.minWidth } : {}),
    ...(field.minHeight !== undefined ? { minHeight: field.minHeight } : {}),
    ...(field.formats ? { formats: [...field.formats] } : {}),
  };
}

function cloneLockedField(field: Readonly<LockedGuidedField>): LockedGuidedField {
  return {
    id: field.id,
    label: field.label,
    reason: field.reason,
    ...(field.authority ? { authority: structuredClone(field.authority) } : {}),
  };
}

function cloneOutput(output: Readonly<OutputShape>): OutputShape {
  return {
    format: output.format,
    unit: output.unit,
    dpi: output.dpi,
    ...(output.outWidth !== undefined ? { outWidth: output.outWidth } : {}),
    ...(output.outHeight !== undefined ? { outHeight: output.outHeight } : {}),
  };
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
  if (input.type === 'asset') {
    if (input.allowUpload === false) return false;
    const assetType = typeof input.assetType === 'string' ? input.assetType.trim() : '';
    return !assetType || IMAGE_ASSET_TYPE_RE.test(assetType);
  }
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
  constraints: readonly SanitizedRequiredRule[],
): SanitizedRequiredRule | undefined {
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

function normalizeFormat(format: string): string {
  return format.toLowerCase() === 'jpg' ? 'jpeg' : format.toLowerCase();
}

function validateOutputShape(setup: unknown, manifest: ToolManifest): OutputShape {
  if (!setup || typeof setup !== 'object') {
    throw new Error(tRaw('Saved setup has invalid output settings.'));
  }
  const raw = setup as Record<string, unknown>;
  if (typeof raw.format !== 'string' || !FORMAT_RE.test(raw.format)) {
    throw new Error(tRaw('Saved setup has an invalid output format.'));
  }
  const allowedFormats = manifest.render?.formats;
  if (Array.isArray(allowedFormats) && allowedFormats.length) {
    const want = normalizeFormat(raw.format);
    if (!allowedFormats.some(fmt => normalizeFormat(fmt) === want)) {
      throw new Error(tRaw('Saved setup has an unsupported output format.'));
    }
  }
  if (typeof raw.unit !== 'string' || !isUnit(raw.unit)) {
    throw new Error(tRaw('Saved setup has an invalid output unit.'));
  }
  if (typeof raw.dpi !== 'number' || !Number.isFinite(raw.dpi) || raw.dpi <= 0 || raw.dpi > 2400) {
    throw new Error(tRaw('Saved setup has an invalid DPI value.'));
  }
  const out: OutputShape = {
    format: raw.format,
    unit: raw.unit,
    dpi: raw.dpi,
  };
  if (raw.outWidth !== undefined) {
    if (typeof raw.outWidth !== 'number' || !Number.isFinite(raw.outWidth) || raw.outWidth <= 0) {
      throw new Error(tRaw('Saved setup has an invalid output width.'));
    }
    out.outWidth = raw.outWidth;
  }
  if (raw.outHeight !== undefined) {
    if (typeof raw.outHeight !== 'number' || !Number.isFinite(raw.outHeight) || raw.outHeight <= 0) {
      throw new Error(tRaw('Saved setup has an invalid output height.'));
    }
    out.outHeight = raw.outHeight;
  }
  return out;
}

function validateReusableSettingValue(input: InputSpec, value: unknown): string | number | boolean | undefined {
  if (input.type === 'boolean') {
    return typeof value === 'boolean' ? value : undefined;
  }
  if (input.type === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
    if (typeof input.min === 'number' && value < input.min) return undefined;
    if (typeof input.max === 'number' && value > input.max) return undefined;
    return value;
  }
  if (input.type === 'select') {
    if (typeof value !== 'string') return undefined;
    if (Array.isArray(input.options) && input.options.length) {
      const allowed = input.options.some(option =>
        option.value === value || (Array.isArray(option.aliases) && option.aliases.includes(value)),
      );
      if (!allowed) return undefined;
    }
    return value;
  }
  if (input.type === 'color') {
    if (typeof value !== 'string' || !value.trim() || value.length > 120) return undefined;
    return parseColor(value) ? value : undefined;
  }
  return undefined;
}

function validateStoredProtections(raw: unknown): SetupProtections {
  if (raw === undefined) return { requiredConstraints: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(tRaw('Could not verify required protections for this setup.'));
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.requiredConstraints)) {
    throw new Error(tRaw('Could not verify required protections for this setup.'));
  }
  const requiredConstraints: SanitizedRequiredRule[] = [];
  for (const item of obj.requiredConstraints) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(tRaw('Could not verify required protections for this setup.'));
    }
    const clean = sanitizeRequiredRule(item as ProtectionConstraintV1 | SanitizedRequiredRule);
    if (!clean) {
      throw new Error(tRaw('Could not verify required protections for this setup.'));
    }
    requiredConstraints.push(clean);
  }
  const lockedFieldIds: string[] = [];
  if (obj.lockedFieldIds !== undefined) {
    if (!Array.isArray(obj.lockedFieldIds) || obj.lockedFieldIds.some(id => typeof id !== 'string' || !id.trim())) {
      throw new Error(tRaw('Could not verify required protections for this setup.'));
    }
    lockedFieldIds.push(...obj.lockedFieldIds);
  }
  return { requiredConstraints, ...(lockedFieldIds.length ? { lockedFieldIds } : {}) };
}

function digestsMatch(setupDigest: string | undefined, expectedDigest: string | undefined): boolean {
  const left = typeof setupDigest === 'string' && setupDigest ? setupDigest : undefined;
  const right = typeof expectedDigest === 'string' && expectedDigest ? expectedDigest : undefined;
  return left === right;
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
  if (!setup || typeof setup !== 'object' || typeof setup.name !== 'string') {
    throw new Error(tRaw('Saved setup is invalid.'));
  }
  if (setup.toolId !== manifest.id) {
    throw new Error(tRaw('This setup belongs to a different template.'));
  }
  if (setup.version !== manifest.version || !digestsMatch(setup.digest, opts.expectedDigest)) {
    throw new Error(tRaw('Template changed. Review and save a new setup.'));
  }

  const canonicalOutput = validateOutputShape(setup, manifest);
  const storedProtections = validateStoredProtections(setup.protections);
  const privateInputIds = new Set(
    manifest.inputs
      .filter(input => Boolean(input.sharePrivacy || input.bindToProfile || input.bindToMeta))
      .map(input => input.id),
  );
  const constraints: SanitizedRequiredRule[] = [];
  const seenRules = new Set<string>();
  for (const rawRule of [...storedProtections.requiredConstraints, ...(opts.constraints ?? [])]) {
    const clean = sanitizeRequiredRule(rawRule);
    if (!clean || privateInputIds.has(clean.objectId)) continue;
    const key = `${clean.objectId}\0${clean.kind}\0${clean.id}`;
    if (seenRules.has(key)) continue;
    seenRules.add(key);
    constraints.push(clean);
  }
  const explicitLocked = new Set<string>([
    ...(storedProtections.lockedFieldIds ?? []),
    ...(opts.lockedFieldIds ?? []),
  ]);

  const rawSettings = setup.settings && typeof setup.settings === 'object' && !Array.isArray(setup.settings)
    ? setup.settings as Record<string, unknown>
    : {};

  const canonicalFixedSettings: Record<string, string | number | boolean> = {};
  const strippedSet = new Set<string>();
  const canonicalFields: GuidedField[] = [];
  const canonicalFieldsById = new Map<string, Readonly<GuidedField>>();
  const canonicalLockedFields: LockedGuidedField[] = [];
  const canonicalLockedSamples = new Map<string, Readonly<GuidedField>>();
  const canonicalFixedSummary: string[] = [];
  const seenIds = new Set<string>();

  for (const input of manifest.inputs) {
    if (input.bindToProfile || input.sharePrivacy || input.bindToMeta || input.showIf || !GUIDED_ID_RE.test(input.id)) {
      strippedSet.add(input.id);
      continue;
    }
    if (seenIds.has(input.id)) continue;
    seenIds.add(input.id);

    const label = friendlyLabel(input);

    if (['color', 'number', 'select', 'boolean'].includes(input.type)) {
      if (Object.hasOwn(rawSettings, input.id)) {
        const validated = validateReusableSettingValue(input, rawSettings[input.id]);
        if (validated !== undefined) {
          canonicalFixedSettings[input.id] = validated;
          canonicalFixedSummary.push(label + ': ' + String(validated));
        } else {
          strippedSet.add(input.id);
        }
      }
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
      const reason = lockedRule?.authority?.source
        ? tRaw('Locked by {source}.', { source: lockedRule.authority.source })
        : tRaw('Protected by a required rule.');
      canonicalLockedFields.push({
        id: input.id,
        label,
        reason,
        ...(lockedRule?.authority ? { authority: { ...lockedRule.authority } } : {}),
      });
      canonicalLockedSamples.set(input.id, Object.freeze({
        id: input.id,
        label,
        type: kind,
        editable: false,
        value: safeSampleValue(input, kind),
        required: input.required,
        maxLength: kind === 'text' ? input.maxLength : undefined,
        formats: kind === 'image' ? ['png', 'jpeg', 'webp'] : undefined,
      }));
      continue;
    }

    const field: GuidedField = Object.freeze({
      id: input.id,
      label,
      type: kind,
      editable: true,
      value: safeSampleValue(input, kind),
      required: input.required,
      maxLength: kind === 'text' ? input.maxLength : undefined,
      formats: kind === 'image' ? ['png', 'jpeg', 'webp'] : undefined,
    });
    canonicalFields.push(field);
    canonicalFieldsById.set(field.id, field);
  }

  for (const key of Object.keys(rawSettings)) {
    if (!Object.hasOwn(canonicalFixedSettings, key)) strippedSet.add(key);
  }

  const lockedIdSet = new Set(canonicalLockedFields.map(field => field.id));
  const canonicalStrippedIds = [...strippedSet];
  const canonicalRequiredConstraints = constraints.map(c => ({
    ...c,
    ...(c.authority ? { authority: { ...c.authority } } : {}),
  }));
  const sourceSetupName = setup.name.trim().slice(0, 80);
  const canonicalDigest = typeof setup.digest === 'string' && setup.digest ? setup.digest : undefined;

  function check(changes: Record<string, string>, selectedIds?: ReadonlySet<string>): string {
    for (const [id, value] of Object.entries(changes)) {
      if (lockedIdSet.has(id)) return tRaw('This field is fixed.');
      const candidate = canonicalFieldsById.get(id);
      if (!candidate || (selectedIds && !selectedIds.has(id))) return tRaw('This field is fixed.');
      const issue = fieldProblem(candidate, value);
      if (issue) return issue;
    }
    return '';
  }

  function resolveSelected(selectedFields: readonly GuidedSelectionInput[]): GuidedField[] {
    const out: GuidedField[] = [];
    const used = new Set<string>();
    for (const entry of selectedFields) {
      if (!entry || typeof entry.id !== 'string' || used.has(entry.id) || lockedIdSet.has(entry.id)) continue;
      const base = canonicalFieldsById.get(entry.id);
      if (!base) continue;
      used.add(base.id);
      const customLabel = typeof entry.label === 'string' ? entry.label.trim().slice(0, 80) : '';
      out.push({
        ...cloneField(base),
        label: customLabel || base.label,
        editable: true,
      });
    }
    if (out.length > MAX_GUIDED_SELECTION) {
      throw new Error(tRaw('Choose up to {max} fields for a guided form.', { max: MAX_GUIDED_SELECTION }));
    }
    return out;
  }

  function buildPreviewRequest(
    selectedFields: readonly GuidedSelectionInput[],
    previewOpts: { requester?: string; recipient?: string; ttlMs?: number; includeLocked?: boolean } = {},
  ): GuidedRequest & { omittedLockedCount: number } {
    const editable = resolveSelected(selectedFields);
    const allLocked = previewOpts.includeLocked ? [...canonicalLockedSamples.values()].map(cloneField) : [];
    const lockedLimit = Math.max(0, MAX_GUIDED_SELECTION - editable.length);
    const shownLocked = allLocked.slice(0, lockedLimit);
    return {
      requester: previewOpts.requester ?? tRaw('Sample designer'),
      recipient: previewOpts.recipient ?? tRaw('Sample designer'),
      expiresAt: Date.now() + (previewOpts.ttlMs ?? 86400000),
      fields: [...editable, ...shownLocked],
      omittedLockedCount: allLocked.length - shownLocked.length,
    };
  }

  function buildPrivateReusableSetup(selectedFields: readonly GuidedSelectionInput[], label?: string): PrivateGuidedSetupRecord {
    const editable = resolveSelected(selectedFields);
    if (!editable.length) {
      throw new Error(tRaw('Choose at least one field before saving a private setup.'));
    }
    const baseName = (label ?? sourceSetupName).trim() || manifest.name || manifest.id;
    const finalLabel = tRaw('{name} (private setup)', { name: baseName });
    return {
      ...canonicalFixedSettings,
      __toolId: manifest.id,
      __toolVersion: manifest.version,
      __label: finalLabel,
      __guidedSetup: {
        id: crypto.randomUUID(),
        kind: 'private-reusable-setup',
        publishesAsTeamTool: false,
        teamReviewRequired: true,
        sourceSetupName,
        ...(canonicalDigest ? { digest: canonicalDigest } : {}),
        output: cloneOutput(canonicalOutput),
        fixedSettings: { ...canonicalFixedSettings },
        lockedFieldIds: [...lockedIdSet],
        requiredConstraints: canonicalRequiredConstraints.map(c => structuredClone(c)),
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
    get sourceSetupName() { return sourceSetupName; },
    get toolId() { return manifest.id; },
    get version() { return manifest.version; },
    get digest() { return canonicalDigest; },
    get output() { return cloneOutput(canonicalOutput); },
    get fixedSettings() { return { ...canonicalFixedSettings }; },
    get fields() { return canonicalFields.map(cloneField); },
    get initial() { return canonicalFields.slice(0, 2).map(cloneField); },
    get lockedFields() { return canonicalLockedFields.map(cloneLockedField); },
    get fixedSummary() { return [...canonicalFixedSummary]; },
    get strippedIds() { return [...canonicalStrippedIds]; },
    publishesAsTeamTool: false,
    autoRunsBatch: false,
    check,
    buildPreviewRequest,
    buildPrivateReusableSetup,
  };
}

/**
 * Account-scoped, sync-excluded storage for device-local private guided setups.
 * Uses GUIDED_SETUP_SLOT_PREFIX so entries stay hidden from ordinary session
 * lists and are excluded from device sync.
 */
export function privateGuidedSetupHistory(state: HostV1['state']) {
  const scope = currentAccountScopeKey();
  const key = GUIDED_SETUP_SLOT_PREFIX + 'v1:' + encodeURIComponent(scope);
  return {
    key,
    async read(): Promise<PrivateGuidedSetupRecord[]> {
      if (scope !== currentAccountScopeKey()) return [];
      const data = await state.load(key);
      if (!data || typeof data !== 'object' || !('setups' in data) || !Array.isArray(data.setups)) return [];
      return data.setups
        .filter((item): item is PrivateGuidedSetupRecord =>
          Boolean(
            item
            && typeof item === 'object'
            && '__guidedSetup' in item
            && (item as PrivateGuidedSetupRecord).__guidedSetup?.kind === 'private-reusable-setup',
          ),
        )
        .slice(0, MAX_PRIVATE_GUIDED_SETUPS)
        .map(item => structuredClone(item));
    },
    async write(setups: PrivateGuidedSetupRecord[]) {
      if (scope !== currentAccountScopeKey()) throw new Error(tRaw('Account changed.'));
      const bounded = setups.slice(0, MAX_PRIVATE_GUIDED_SETUPS).map(item => {
        const meta = item.__guidedSetup;
        const cleanRules = Array.isArray(meta?.requiredConstraints)
          ? meta.requiredConstraints
            .map(rule => sanitizeRequiredRule(rule))
            .filter((rule): rule is SanitizedRequiredRule => rule !== null)
          : [];
        const cleanLocks = Array.isArray(meta?.lockedFieldIds)
          ? [...new Set(meta.lockedFieldIds.filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()))]
          : [];
        return {
          ...item,
          __guidedSetup: {
            ...meta,
            lockedFieldIds: cleanLocks,
            requiredConstraints: cleanRules,
          },
        };
      });
      if (bounded.length) await state.save(key, { setups: bounded });
      else await state.delete(key);
    },
  };
}

/**
 * Persist a private reusable guided setup via host.state under a sync-excluded,
 * account-scoped slot (never localStorage). Never publishes as a team tool and
 * never triggers export or delivery.
 */
export async function savePrivateGuidedSetup(
  state: HostV1['state'],
  draft: SetupGuidedDraft,
  selectedFields: readonly GuidedSelectionInput[],
  label?: string,
): Promise<{ key: string; record: PrivateGuidedSetupRecord }> {
  if (selectedFields.some(f => typeof f.label === 'string' && !f.label.trim())) {
    throw new Error(tRaw('Give each selected field a label.'));
  }
  const record = draft.buildPrivateReusableSetup(selectedFields, label);
  const history = privateGuidedSetupHistory(state);
  const existing = await history.read();
  const next = [record, ...existing.filter(item => item.__label !== record.__label)].slice(0, MAX_PRIVATE_GUIDED_SETUPS);
  await history.write(next);
  const verified = await history.read();
  if (!verified.some(item => item.__guidedSetup.id === record.__guidedSetup.id)) {
    throw new Error(tRaw('Could not save a private setup on this device.'));
  }
  return { key: history.key, record };
}

/**
 * Reopen and revalidate a saved private reusable guided setup against the
 * current manifest, artifact digest, and Plan 426 protections. Fails closed on
 * template/digest drift or malformed records and never triggers batch or export.
 */
export function reopenPrivateGuidedSetup(
  record: PrivateGuidedSetupRecord,
  manifest: ToolManifest,
  opts: SetupToGuidedOptions = {},
): { draft: SetupGuidedDraft; initialSelection: GuidedSelectionInput[] } {
  if (!record || typeof record !== 'object' || !record.__guidedSetup || record.__guidedSetup.kind !== 'private-reusable-setup') {
    throw new Error(tRaw('Saved private guided setup is invalid.'));
  }
  const meta = record.__guidedSetup;
  if (meta.publishesAsTeamTool !== false || !Array.isArray(meta.fields) || !meta.fields.length) {
    throw new Error(tRaw('Saved private guided setup is invalid.'));
  }
  const savedProtections = validateStoredProtections({
    requiredConstraints: meta.requiredConstraints ?? [],
    lockedFieldIds: meta.lockedFieldIds ?? [],
  });
  const reconstructed: Setup = {
    name: meta.sourceSetupName,
    toolId: record.__toolId,
    version: record.__toolVersion,
    ...(meta.digest ? { digest: meta.digest } : {}),
    pinned: false,
    format: meta.output?.format,
    unit: meta.output?.unit,
    dpi: meta.output?.dpi,
    ...(meta.output?.outWidth !== undefined ? { outWidth: meta.output.outWidth } : {}),
    ...(meta.output?.outHeight !== undefined ? { outHeight: meta.output.outHeight } : {}),
    settings: meta.fixedSettings && typeof meta.fixedSettings === 'object' ? { ...meta.fixedSettings } : {},
    protections: savedProtections,
  };
  const draft = setupToGuidedDraft(reconstructed, manifest, opts);
  const eligible = new Set(draft.fields.map(field => field.id));
  const initialSelection: GuidedSelectionInput[] = [];
  const seen = new Set<string>();
  for (const field of meta.fields) {
    if (!field || typeof field.id !== 'string' || seen.has(field.id) || !eligible.has(field.id)) continue;
    seen.add(field.id);
    initialSelection.push({
      id: field.id,
      label: typeof field.label === 'string' && field.label.trim() ? field.label.trim().slice(0, 80) : undefined,
    });
  }
  if (!initialSelection.length) {
    throw new Error(tRaw('No editable fields from this saved setup remain unlocked.'));
  }
  return { draft, initialSelection };
}
