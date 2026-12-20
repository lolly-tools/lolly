// SPDX-License-Identifier: MPL-2.0
/**
 * Portable, versioned protection constraints and deterministic constrained
 * variant evaluation shared across web, Tauri, and CLI shells (Plan 426).
 *
 * Separates personal creative pins ("Keep" words, proportions, position, or
 * focal subject; undoable and conferring no access control) from inherited or
 * managed required policy rules (carrying source and who may change them,
 * resolved before personal choices, and blocking only invalid operations).
 * Pure and DOM-free: legacy designs read unchanged and unknown constraint
 * kinds survive every round-trip untouched.
 */

export const WHAT_STAYS_SCHEMA_VERSION = 1 as const;
export const WHAT_STAYS_BOX_FIELD = 'keepConstraints' as const;

export const KNOWN_CONSTRAINT_KINDS = [
  'words',
  'proportions',
  'position',
  'focal-subject',
] as const;

export type KnownConstraintKind = (typeof KNOWN_CONSTRAINT_KINDS)[number];
export type ConstraintKind = KnownConstraintKind | (string & {});
export type ConstraintTier = 'personal' | 'required';
export type ConstraintValidationStage = 'edit' | 'variation' | 'save' | 'share' | 'render';
export type ConstraintActorRole = 'author' | 'editor' | 'recipient';

export interface ManagedRuleAuthority {
  /** Human-readable origin, e.g. "Brand policy" or "Legal template". */
  source: string;
  sourceKind: 'brand-policy' | 'template' | 'managed' | 'recipient-policy';
  /** Plain-English owner who may alter this required rule. */
  whoMayChange: string;
  ruleId: string;
  note?: string;
}

export interface FocalSubjectRegion {
  /** Horizontal focal centre in percent (0..100). */
  x: number;
  /** Vertical focal centre in percent (0..100). */
  y: number;
  /** Safe percentage radius around the focal point (default 12). */
  radius?: number;
}

export interface ConstraintExpectation {
  text?: string;
  aspectRatio?: number;
  disallowStretch?: boolean;
  position?: { x: number; y: number };
  focalSubject?: FocalSubjectRegion;
  minWidth?: number;
  minHeight?: number;
  minFontSize?: number;
  [extra: string]: unknown;
}

export interface ProtectionConstraintV1 {
  id: string;
  objectId: string;
  kind: ConstraintKind;
  tier: ConstraintTier;
  /** Personal pins are creative guides and never enforce access control. */
  enforcesAccessControl?: boolean;
  label?: string;
  expected?: ConstraintExpectation;
  authority?: ManagedRuleAuthority;
  /** Unknown fields preserved verbatim for forward compatibility. */
  extra?: Record<string, unknown>;
}

export interface BoxConstraintsEnvelopeV1 {
  version: number;
  items: ProtectionConstraintV1[];
  /** Unknown top-level envelope properties preserved verbatim. */
  extra?: Record<string, unknown>;
}

export interface ConstraintSetV1 {
  version: number;
  /** Ordered strictly with required rules before personal constraints. */
  constraints: ProtectionConstraintV1[];
  /** Subset of constraints whose kind is unknown to this reader, preserved untouched. */
  preservedUnknowns: ProtectionConstraintV1[];
  warnings: string[];
}

export interface PageBounds {
  width: number;
  height: number;
}

export interface ImageFramingValue {
  x: number;
  y: number;
  zoom: number;
}

export interface ConstrainedObject {
  id: string;
  kind?: string;
  name?: string;
  role?: string;
  text?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  fontSize?: number;
  lineHeight?: number;
  color?: string;
  fg?: string;
  bg?: string;
  fill?: string;
  weight?: string | number;
  image?: unknown;
  imageSrc?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  fit?: string;
  imgpos?: string;
  imageFraming?: ImageFramingValue | null;
  locked?: boolean;
  hidden?: boolean;
  keepConstraints?: unknown;
  [key: string]: unknown;
}

export type ConstraintFindingCode =
  | 'missing-object'
  | 'words-changed'
  | 'proportions-changed'
  | 'proportions-stretched'
  | 'position-moved'
  | 'focal-subject-clipped'
  | 'minimum-size'
  | 'layout-overflow'
  | 'constraint-conflict'
  | 'unknown-preserved';

export interface ConstraintFinding {
  code: ConstraintFindingCode;
  severity: 'error' | 'warning' | 'info';
  blocking: boolean;
  stage: ConstraintValidationStage;
  tier: ConstraintTier;
  constraintId: string;
  kind: ConstraintKind;
  objectId: string;
  objectName: string;
  message: string;
  authority?: ManagedRuleAuthority;
  conflictingObjectIds?: readonly string[];
  conflictingConstraintIds?: readonly string[];
}

export interface ConstraintValidationResult {
  valid: boolean;
  stage: ConstraintValidationStage;
  findings: ConstraintFinding[];
  blockingFindings: ConstraintFinding[];
  preservedUnknowns: ProtectionConstraintV1[];
}

export interface ObjectOperation {
  opId: string;
  objectId: string;
  action: 'update' | 'move' | 'resize' | 'delete';
  patch?: Readonly<Record<string, unknown>>;
}

export interface BlockedOperationReport {
  opId: string;
  objectId: string;
  objectName: string;
  constraintId: string;
  kind: ConstraintKind;
  tier: ConstraintTier;
  reason: string;
  authority?: ManagedRuleAuthority;
}

export interface OperationValidationResult {
  valid: boolean;
  allowedOperations: ObjectOperation[];
  blockedOperations: BlockedOperationReport[];
  findings: ConstraintFinding[];
  resultingObjects: ConstrainedObject[];
}

export interface ProtectionSummaryEntry {
  constraint: ProtectionConstraintV1;
  objectId: string;
  objectName: string;
  kindLabel: string;
  description: string;
  canReleasePersonal: boolean;
  source?: string;
  whoMayChange?: string;
}

export interface ActiveProtectionsSummary {
  personal: ProtectionSummaryEntry[];
  required: ProtectionSummaryEntry[];
  unknown: ProtectionSummaryEntry[];
  totalCount: number;
  plainSummary: string;
  ariaSummary: string;
}

export interface VariantChangeEntry {
  objectId: string;
  objectName: string;
  summary: string;
}

export interface ConstrainedVariant {
  id: string;
  label: string;
  description: string;
  direction: string;
  round: number;
  seed: string;
  targetIds: string[];
  boxPatches: Record<string, Record<string, unknown>>;
  movedSummary: string;
  changes: VariantChangeEntry[];
  validation: ConstraintValidationResult;
}

export interface ConstraintConflict {
  id: string;
  objectIds: string[];
  objectNames: string[];
  constraintIds: string[];
  tiers: ConstraintTier[];
  message: string;
  authorities: ManagedRuleAuthority[];
}

export type SafeAlternativeKind =
  | 'larger-page'
  | 'adjust-crop'
  | 'fit-unconstrained-text'
  | 'release-personal';

export interface SafeAlternative {
  id: string;
  kind: SafeAlternativeKind;
  label: string;
  description: string;
  /** True only when releasing a personal pin (never true for required rules). */
  undoable: boolean;
  /** Always true: every safe alternative keeps all required rules intact. */
  keepsRequiredIntact: true;
  proposedPage?: PageBounds;
  boxPatches?: Record<string, Record<string, unknown>>;
  releasePersonal?: { objectId: string; kind: ConstraintKind };
}

export interface EvaluateVariantsRequest {
  objects: readonly ConstrainedObject[];
  constraints?: ConstraintSetV1;
  inheritedRequired?: readonly ProtectionConstraintV1[];
  page: PageBounds;
  seed: string | number;
  focusObjectIds?: readonly string[];
  direction?: string;
  round?: number;
  limit?: number;
}

export interface EvaluateVariantsResult {
  status: 'ok' | 'conflict';
  seed: string;
  round: number;
  constraints: ConstraintSetV1;
  summary: ActiveProtectionsSummary;
  variants: ConstrainedVariant[];
  conflicts: ConstraintConflict[];
  safeAlternatives: SafeAlternative[];
}

// ── Constants & small helpers ────────────────────────────────────────────────

const KNOWN_KIND_SET = new Set<string>(KNOWN_CONSTRAINT_KINDS);
const ASPECT_REL_TOLERANCE = 0.015;
const POSITION_PX_TOLERANCE = 0.5;
const MIN_LEGIBLE_FONT_PX = 14;
const MAX_CONSTRAINTS_PER_BOX = 64;
const KNOWN_ENVELOPE_KEYS = new Set(['version', 'v', 'items']);
const KNOWN_ITEM_KEYS = new Set([
  'id',
  'objectId',
  'kind',
  'tier',
  'enforcesAccessControl',
  'label',
  'expected',
  'authority',
  'extra',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function finiteNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

function optionalFinite(value: unknown): number | undefined {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function objectLabel(obj: ConstrainedObject | undefined, fallbackId: string): string {
  const name = typeof obj?.name === 'string' ? obj.name.trim() : '';
  if (name) return name;
  const text = typeof obj?.text === 'string' ? obj.text.trim() : '';
  if (text) return text.length > 32 ? `${text.slice(0, 31)}...` : text;
  return fallbackId;
}

function objectTextOf(obj: ConstrainedObject | undefined): string {
  return typeof obj?.text === 'string' ? obj.text : '';
}

function objectColorOf(obj: ConstrainedObject | undefined): string {
  if (typeof obj?.fg === 'string' && obj.fg.trim()) return obj.fg.trim();
  if (typeof obj?.color === 'string' && obj.color.trim()) return obj.color.trim();
  return '#0c322c';
}

function normalizeFraming(raw: unknown): ImageFramingValue | null {
  if (!isRecord(raw)) return null;
  const x = optionalFinite(raw.x);
  const y = optionalFinite(raw.y);
  const zoom = optionalFinite(raw.zoom);
  if (x === undefined || y === undefined || zoom === undefined) return null;
  return { x: clamp(x, 0, 100), y: clamp(y, 0, 100), zoom: Math.max(10, zoom) };
}

function cloneExpectation(exp: ConstraintExpectation | undefined): ConstraintExpectation | undefined {
  if (!exp) return undefined;
  const out: ConstraintExpectation = { ...exp };
  if (exp.position) out.position = { x: exp.position.x, y: exp.position.y };
  if (exp.focalSubject) out.focalSubject = { ...exp.focalSubject };
  return out;
}

function cloneConstraint(c: ProtectionConstraintV1): ProtectionConstraintV1 {
  return {
    id: c.id,
    objectId: c.objectId,
    kind: c.kind,
    tier: c.tier,
    ...(c.tier === 'personal' ? { enforcesAccessControl: false } : {}),
    ...(c.label ? { label: c.label } : {}),
    ...(c.expected ? { expected: cloneExpectation(c.expected) } : {}),
    ...(c.authority ? { authority: { ...c.authority } } : {}),
    ...(c.extra ? { extra: { ...c.extra } } : {}),
  };
}

function cloneObject(obj: ConstrainedObject): ConstrainedObject {
  const copy: ConstrainedObject = { ...obj };
  if (isRecord(obj.imageFraming)) {
    copy.imageFraming = {
      x: finiteNumber(obj.imageFraming.x, 50),
      y: finiteNumber(obj.imageFraming.y, 50),
      zoom: finiteNumber(obj.imageFraming.zoom, 100),
    };
  }
  if (isRecord(obj[WHAT_STAYS_BOX_FIELD])) {
    const env = readBoxConstraints(obj, obj.id);
    copy[WHAT_STAYS_BOX_FIELD] = serializeBoxConstraints(env);
  }
  return copy;
}

// ── Kind helpers & meaningful property filtering ─────────────────────────────

/** True when `kind` is understood by this engine version. */
export function isKnownConstraintKind(kind: string): kind is KnownConstraintKind {
  return KNOWN_KIND_SET.has(kind);
}

/** Detect logo-like objects so Keep offers proportions and position rather than photo crops. */
export function isLogoLikeObject(obj: Pick<ConstrainedObject, 'kind' | 'name' | 'role' | 'imageSrc'>): boolean {
  const role = String(obj.role ?? '').trim().toLowerCase();
  if (role === 'logo' || role === 'mark' || role === 'brand-mark' || role === 'wordmark') return true;
  const name = String(obj.name ?? '').trim();
  if (/\b(logo|wordmark|logotype|emblem|brand\s*mark)\b/i.test(name)) return true;
  const src = String(obj.imageSrc ?? '').trim().toLowerCase();
  if (src.includes('logo') && src.endsWith('.svg')) return true;
  return false;
}

/**
 * Return only the protection properties that make sense for `obj`.
 * Text offers words and position; logos and boxes offer proportions and position;
 * photos offer proportions, focal subject, and position.
 */
export function meaningfulConstraintsForObject(
  obj: Pick<ConstrainedObject, 'kind' | 'name' | 'role' | 'imageSrc'>,
): readonly KnownConstraintKind[] {
  const kind = String(obj.kind ?? 'other').trim().toLowerCase();
  if (kind === 'text') return ['words', 'position'];
  if (kind === 'image') {
    return isLogoLikeObject(obj)
      ? ['proportions', 'position']
      : ['proportions', 'focal-subject', 'position'];
  }
  if (kind === 'box' || kind === 'path' || kind === 'frame' || kind === 'shape') {
    return ['proportions', 'position'];
  }
  return ['position'];
}

/** Plain-English label for one constraint kind. */
export function constraintKindLabel(kind: ConstraintKind): string {
  switch (kind) {
    case 'words':
      return 'Words';
    case 'proportions':
      return 'Proportions';
    case 'position':
      return 'Position';
    case 'focal-subject':
      return 'Focal subject';
    default:
      return String(kind);
  }
}

// ── Versioned reading, writing, and forward-compatible round-trip ────────────

function parseAuthority(raw: unknown): ManagedRuleAuthority | undefined {
  if (!isRecord(raw)) return undefined;
  const source = typeof raw.source === 'string' && raw.source.trim() ? raw.source.trim() : '';
  const whoMayChange = typeof raw.whoMayChange === 'string' && raw.whoMayChange.trim()
    ? raw.whoMayChange.trim()
    : '';
  if (!source && !whoMayChange) return undefined;
  const skRaw = typeof raw.sourceKind === 'string' ? raw.sourceKind : 'managed';
  const sourceKind: ManagedRuleAuthority['sourceKind'] =
    skRaw === 'brand-policy' || skRaw === 'template' || skRaw === 'managed' || skRaw === 'recipient-policy'
      ? skRaw
      : 'managed';
  const ruleId = typeof raw.ruleId === 'string' && raw.ruleId.trim() ? raw.ruleId.trim() : 'required-rule';
  const note = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined;
  return {
    source: source || 'Managed policy',
    sourceKind,
    whoMayChange: whoMayChange || 'Policy owner',
    ruleId,
    ...(note ? { note } : {}),
  };
}

function parseExpectation(raw: unknown): ConstraintExpectation | undefined {
  if (!isRecord(raw)) return undefined;
  const out: ConstraintExpectation = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'text' && typeof v === 'string') {
      out.text = v;
    } else if (k === 'aspectRatio') {
      const n = optionalFinite(v);
      if (n !== undefined && n > 0) out.aspectRatio = n;
    } else if (k === 'disallowStretch' && typeof v === 'boolean') {
      out.disallowStretch = v;
    } else if (k === 'position' && isRecord(v)) {
      const x = optionalFinite(v.x);
      const y = optionalFinite(v.y);
      if (x !== undefined && y !== undefined) out.position = { x, y };
    } else if (k === 'focalSubject' && isRecord(v)) {
      const x = optionalFinite(v.x);
      const y = optionalFinite(v.y);
      const radius = optionalFinite(v.radius);
      if (x !== undefined && y !== undefined) {
        out.focalSubject = {
          x: clamp(x, 0, 100),
          y: clamp(y, 0, 100),
          ...(radius !== undefined ? { radius: clamp(radius, 0, 50) } : {}),
        };
      }
    } else if (k === 'minWidth' || k === 'minHeight' || k === 'minFontSize') {
      const n = optionalFinite(v);
      if (n !== undefined && n > 0) out[k] = n;
    } else {
      // Preserve unknown expectation fields verbatim for forward compatibility.
      out[k] = v;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function parseConstraintEntry(raw: unknown, fallbackObjectId: string, index: number): ProtectionConstraintV1 | null {
  if (!isRecord(raw)) return null;
  const kind = typeof raw.kind === 'string' && raw.kind.trim() ? raw.kind.trim() : '';
  if (!kind) return null;
  const tier: ConstraintTier = raw.tier === 'required' ? 'required' : 'personal';
  const rawObjId = typeof raw.objectId === 'string' && raw.objectId.trim() ? raw.objectId.trim() : '';
  const objectId = rawObjId || fallbackObjectId;
  const id = typeof raw.id === 'string' && raw.id.trim()
    ? raw.id.trim()
    : `${tier}:${objectId}:${kind}:${index}`;
  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : undefined;
  const expected = parseExpectation(raw.expected);
  const authority = tier === 'required'
    ? (parseAuthority(raw.authority) ?? {
      source: 'Inherited policy',
      sourceKind: 'managed',
      whoMayChange: 'Template owner',
      ruleId: id,
    })
    : undefined;

  const extra: Record<string, unknown> = {};
  if (isRecord(raw.extra)) Object.assign(extra, raw.extra);
  for (const [k, v] of Object.entries(raw)) {
    if (!KNOWN_ITEM_KEYS.has(k)) extra[k] = v;
  }

  return {
    id,
    objectId,
    kind,
    tier,
    ...(tier === 'personal' ? { enforcesAccessControl: false } : {}),
    ...(label ? { label } : {}),
    ...(expected ? { expected } : {}),
    ...(authority ? { authority } : {}),
    ...(Object.keys(extra).length ? { extra } : {}),
  };
}

/**
 * Read the versioned constraint envelope embedded on a single box row.
 * Legacy boxes without `keepConstraints` return an empty v1 envelope.
 * Unknown constraint kinds and newer schema versions are preserved untouched.
 */
export function readBoxConstraints(
  box: Record<string, unknown> | null | undefined,
  fallbackObjectId?: string,
): BoxConstraintsEnvelopeV1 {
  const raw = box ? box[WHAT_STAYS_BOX_FIELD] : undefined;
  const boxId = fallbackObjectId ?? (typeof box?.id === 'string' ? box.id : '');
  if (!raw || typeof raw !== 'object') {
    return { version: WHAT_STAYS_SCHEMA_VERSION, items: [] };
  }
  if (Array.isArray(raw)) {
    const items = raw
      .slice(0, MAX_CONSTRAINTS_PER_BOX)
      .map((entry, idx) => parseConstraintEntry(entry, boxId, idx))
      .filter((entry): entry is ProtectionConstraintV1 => entry !== null);
    return { version: WHAT_STAYS_SCHEMA_VERSION, items };
  }
  const env = raw as Record<string, unknown>;
  const rawVersion = optionalFinite(env.version ?? env.v);
  const version = rawVersion && rawVersion >= 1 ? Math.floor(rawVersion) : WHAT_STAYS_SCHEMA_VERSION;
  const rawItems = Array.isArray(env.items) ? env.items : [];
  const items = rawItems
    .slice(0, MAX_CONSTRAINTS_PER_BOX)
    .map((entry, idx) => {
      const parsed = parseConstraintEntry(entry, boxId, idx);
      if (!parsed) return null;
      // Box-embedded constraints bind to their owning box even after a generic duplicate.
      return boxId ? { ...parsed, objectId: boxId } : parsed;
    })
    .filter((entry): entry is ProtectionConstraintV1 => entry !== null);

  const extra: Record<string, unknown> = {};
  if (isRecord(env.extra)) Object.assign(extra, env.extra);
  for (const [k, v] of Object.entries(env)) {
    if (!KNOWN_ENVELOPE_KEYS.has(k) && k !== 'extra') extra[k] = v;
  }

  return {
    version,
    items,
    ...(Object.keys(extra).length ? { extra } : {}),
  };
}

/** Serialize a box constraint envelope cleanly while retaining unknown fields. */
export function serializeBoxConstraints(envelope: BoxConstraintsEnvelopeV1): Record<string, unknown> {
  const items = envelope.items.map((item) => {
    const record: Record<string, unknown> = {
      ...(item.extra ?? {}),
      id: item.id,
      objectId: item.objectId,
      kind: item.kind,
      tier: item.tier,
    };
    if (item.tier === 'personal') record.enforcesAccessControl = false;
    if (item.label) record.label = item.label;
    if (item.expected) record.expected = cloneExpectation(item.expected);
    if (item.authority) record.authority = { ...item.authority };
    return record;
  });
  return {
    ...(envelope.extra ?? {}),
    version: Math.max(WHAT_STAYS_SCHEMA_VERSION, Math.floor(envelope.version || WHAT_STAYS_SCHEMA_VERSION)),
    items,
  };
}

/** Order constraints deterministically: required rules strictly before personal pins. */
function sortConstraintsPrecedence(items: readonly ProtectionConstraintV1[]): ProtectionConstraintV1[] {
  const rank = (tier: ConstraintTier): number => (tier === 'required' ? 0 : 1);
  return [...items]
    .map(cloneConstraint)
    .sort((a, b) =>
      (rank(a.tier) - rank(b.tier))
      || a.objectId.localeCompare(b.objectId)
      || a.kind.localeCompare(b.kind)
      || a.id.localeCompare(b.id),
    );
}

/**
 * Collect every constraint across a document's boxes plus any inherited or
 * managed required policy rules. Required rules are always ordered before
 * personal choices, and unknown constraint kinds are preserved untouched.
 */
export function collectDocumentConstraints(
  boxes: readonly ConstrainedObject[],
  inheritedRequired: readonly ProtectionConstraintV1[] = [],
): ConstraintSetV1 {
  const collected: ProtectionConstraintV1[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];
  let maxVersion: number = WHAT_STAYS_SCHEMA_VERSION;

  const pushUnique = (entry: ProtectionConstraintV1): void => {
    const key = `${entry.tier}\0${entry.objectId}\0${entry.kind}\0${entry.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(cloneConstraint(entry));
  };

  // 1. Inherited / managed required rules FIRST.
  for (let i = 0; i < inheritedRequired.length; i++) {
    const raw = inheritedRequired[i];
    if (!raw) continue;
    const parsed = parseConstraintEntry(
      { ...raw, tier: 'required' },
      raw.objectId || '',
      i,
    );
    if (parsed) pushUnique(parsed);
  }

  // 2. Box-embedded constraints (required items and personal pins).
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box) continue;
    const id = typeof box.id === 'string' && box.id ? box.id : String(i);
    const env = readBoxConstraints(box, id);
    if (env.version > maxVersion) {
      maxVersion = env.version;
      warnings.push(
        `Object "${objectLabel(box, id)}" carries constraints from format v${env.version}; unknown entries are preserved untouched.`,
      );
    }
    for (const item of env.items) pushUnique(item);
  }

  const ordered = sortConstraintsPrecedence(collected);
  const preservedUnknowns = ordered.filter((c) => !isKnownConstraintKind(c.kind));
  return {
    version: maxVersion,
    constraints: ordered,
    preservedUnknowns,
    warnings,
  };
}

/** Build a baseline expectation snapshot from a live object for a known constraint kind. */
export function captureConstraintExpectation(
  obj: ConstrainedObject,
  kind: KnownConstraintKind,
  overrides: Partial<ConstraintExpectation> = {},
): ConstraintExpectation {
  if (kind === 'words') {
    return {
      text: overrides.text ?? objectTextOf(obj),
      ...overrides,
    };
  }
  if (kind === 'proportions') {
    const w = Math.max(1, finiteNumber(obj.w, 100));
    const h = Math.max(1, finiteNumber(obj.h, 100));
    return {
      aspectRatio: overrides.aspectRatio ?? round1((w / h) * 1000) / 1000,
      disallowStretch: overrides.disallowStretch ?? true,
      ...overrides,
    };
  }
  if (kind === 'position') {
    return {
      position: overrides.position ?? { x: finiteNumber(obj.x, 0), y: finiteNumber(obj.y, 0) },
      ...overrides,
    };
  }
  const framing = normalizeFraming(obj.imageFraming);
  return {
    focalSubject: overrides.focalSubject ?? {
      x: framing?.x ?? 50,
      y: framing?.y ?? 50,
      radius: 12,
    },
    ...overrides,
  };
}

/**
 * Add or update a personal creative constraint on `box` without mutating the
 * input object. Preserves all required rules and unknown constraints untouched.
 */
export function setPersonalConstraint(
  box: ConstrainedObject,
  kind: KnownConstraintKind,
  opts: { expected?: Partial<ConstraintExpectation>; label?: string } = {},
): { box: ConstrainedObject; constraint: ProtectionConstraintV1; changed: boolean } {
  const objectId = String(box.id || '');
  const env = readBoxConstraints(box, objectId);
  const expected = captureConstraintExpectation(box, kind, opts.expected);
  const constraint: ProtectionConstraintV1 = {
    id: `personal:${objectId}:${kind}`,
    objectId,
    kind,
    tier: 'personal',
    enforcesAccessControl: false,
    ...(opts.label ? { label: opts.label } : {}),
    expected,
  };

  const remaining = env.items.filter((item) => !(item.tier === 'personal' && item.kind === kind));
  const existed = env.items.find((item) => item.tier === 'personal' && item.kind === kind);
  const nextItems = sortConstraintsPrecedence([...remaining, constraint]);
  const nextBox = cloneObject(box);
  nextBox[WHAT_STAYS_BOX_FIELD] = serializeBoxConstraints({
    ...env,
    items: nextItems,
  });

  const changed = !existed || JSON.stringify(existed.expected ?? {}) !== JSON.stringify(constraint.expected ?? {});
  return { box: nextBox, constraint, changed };
}

/**
 * Deliberately release a personal constraint on `box` (designed to be committed
 * through normal undo history so release is undoable). Required rules and
 * unknown constraints are NEVER removed by this call.
 */
export function releasePersonalConstraint(
  box: ConstrainedObject,
  kind: ConstraintKind,
  inheritedRequired: readonly ProtectionConstraintV1[] = [],
): {
  box: ConstrainedObject;
  changed: boolean;
  blockedByRequired?: ProtectionConstraintV1;
} {
  const objectId = String(box.id || '');
  const env = readBoxConstraints(box, objectId);
  const requiredMatch =
    env.items.find((item) => item.tier === 'required' && item.kind === kind)
    ?? inheritedRequired.find((item) => item.tier === 'required' && item.objectId === objectId && item.kind === kind);

  const personalMatches = env.items.filter((item) => item.tier === 'personal' && item.kind === kind);
  if (!personalMatches.length) {
    return {
      box: cloneObject(box),
      changed: false,
      ...(requiredMatch ? { blockedByRequired: cloneConstraint(requiredMatch) } : {}),
    };
  }

  const nextItems = env.items.filter((item) => !(item.tier === 'personal' && item.kind === kind));
  const nextBox = cloneObject(box);
  if (nextItems.length > 0 || (env.extra && Object.keys(env.extra).length > 0)) {
    nextBox[WHAT_STAYS_BOX_FIELD] = serializeBoxConstraints({ ...env, items: nextItems });
  } else {
    delete nextBox[WHAT_STAYS_BOX_FIELD];
  }

  return {
    box: nextBox,
    changed: true,
    ...(requiredMatch ? { blockedByRequired: cloneConstraint(requiredMatch) } : {}),
  };
}

/**
 * Remap a duplicated box's embedded constraints to `newObjectId`, preserving
 * personal pins, required rules, and unknown constraint types cleanly.
 */
export function remapBoxConstraintsForDuplicate(
  box: ConstrainedObject,
  newObjectId: string,
): ConstrainedObject {
  const nextBox = cloneObject(box);
  nextBox.id = newObjectId;
  const env = readBoxConstraints(box, box.id);
  if (!env.items.length && !env.extra) return nextBox;
  const remapped: BoxConstraintsEnvelopeV1 = {
    ...env,
    items: env.items.map((item) => ({
      ...cloneConstraint(item),
      id: item.tier === 'personal' ? `personal:${newObjectId}:${item.kind}` : `${item.id}:copy:${newObjectId}`,
      objectId: newObjectId,
    })),
  };
  nextBox[WHAT_STAYS_BOX_FIELD] = serializeBoxConstraints(remapped);
  return nextBox;
}

// ── Plain-English explanations & accessible summary ──────────────────────────

/** Describe one constraint in plain, ordinary English. */
export function explainConstraint(constraint: ProtectionConstraintV1, objectName?: string): string {
  const target = objectName?.trim() || constraint.objectId || 'this item';
  if (!isKnownConstraintKind(constraint.kind)) {
    return `Preserved constraint "${constraint.kind}" on "${target}" from a newer version (kept untouched).`;
  }
  const actionPhrase =
    constraint.kind === 'words'
      ? `keep words unchanged on "${target}"`
      : constraint.kind === 'proportions'
        ? `keep proportions on "${target}"`
        : constraint.kind === 'position'
          ? `keep position of "${target}"`
          : `keep focal subject visible in "${target}"`;

  if (constraint.tier === 'required') {
    const source = constraint.authority?.source || 'Managed policy';
    const who = constraint.authority?.whoMayChange || 'Policy owner';
    return `Required by ${source}: ${actionPhrase}. ${who} may change this rule.`;
  }
  return `Personal pin: ${actionPhrase}.`;
}

/** Build an accessible summary of all active constraints before Try another. */
export function summarizeActiveProtections(
  objects: readonly ConstrainedObject[],
  constraintSet: ConstraintSetV1,
): ActiveProtectionsSummary {
  const byId = new Map<string, ConstrainedObject>();
  for (const obj of objects) {
    if (obj?.id) byId.set(obj.id, obj);
  }

  const personal: ProtectionSummaryEntry[] = [];
  const required: ProtectionSummaryEntry[] = [];
  const unknown: ProtectionSummaryEntry[] = [];

  for (const c of constraintSet.constraints) {
    const obj = byId.get(c.objectId);
    const name = objectLabel(obj, c.objectId);
    const entry: ProtectionSummaryEntry = {
      constraint: cloneConstraint(c),
      objectId: c.objectId,
      objectName: name,
      kindLabel: constraintKindLabel(c.kind),
      description: explainConstraint(c, name),
      canReleasePersonal: c.tier === 'personal' && isKnownConstraintKind(c.kind),
      ...(c.authority?.source ? { source: c.authority.source } : {}),
      ...(c.authority?.whoMayChange ? { whoMayChange: c.authority.whoMayChange } : {}),
    };
    if (!isKnownConstraintKind(c.kind)) unknown.push(entry);
    else if (c.tier === 'required') required.push(entry);
    else personal.push(entry);
  }

  const totalCount = personal.length + required.length + unknown.length;
  const parts: string[] = [];
  if (required.length) {
    parts.push(`${required.length} required ${required.length === 1 ? 'rule' : 'rules'}`);
  }
  if (personal.length) {
    parts.push(`${personal.length} personal ${personal.length === 1 ? 'pin' : 'pins'}`);
  }
  if (unknown.length) {
    parts.push(`${unknown.length} preserved newer ${unknown.length === 1 ? 'constraint' : 'constraints'}`);
  }

  const plainSummary = totalCount === 0
    ? 'No items are pinned yet.'
    : `Keeping ${parts.join(' and ')} while exploring.`;

  const ariaItems = [...required, ...personal, ...unknown].map((e) => e.description).join(' ');
  const ariaSummary = totalCount === 0
    ? 'No active protection constraints.'
    : `${plainSummary} ${ariaItems}`;

  return {
    personal,
    required,
    unknown,
    totalCount,
    plainSummary,
    ariaSummary,
  };
}

// ── Geometry & photo framing checks ──────────────────────────────────────────

function resolveImgPosPercent(imgpos: unknown): { x: number; y: number } {
  const s = String(imgpos ?? 'center').trim().toLowerCase();
  let x = 50;
  let y = 50;
  if (s.includes('left')) x = 0;
  else if (s.includes('right')) x = 100;
  if (s.includes('top')) y = 0;
  else if (s.includes('bottom')) y = 100;
  return { x, y };
}

/**
 * Compute the visible window [minX, maxX] x [minY, maxY] (0..100 image %)
 * inside a photo frame under `fit`, `imgpos`, and `imageFraming`.
 */
export function visibleImageWindowPercent(obj: ConstrainedObject): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const fit = String(obj.fit ?? 'contain').trim().toLowerCase();
  const framing = normalizeFraming(obj.imageFraming);
  const zoom = framing ? Math.max(100, framing.zoom) / 100 : 1;
  const anchor = framing ? { x: framing.x, y: framing.y } : resolveImgPosPercent(obj.imgpos);

  let visibleSpanX = 100;
  let visibleSpanY = 100;

  if (fit === 'cover') {
    const frameW = Math.max(1, finiteNumber(obj.w, 400));
    const frameH = Math.max(1, finiteNumber(obj.h, 300));
    const frameAspect = frameW / frameH;
    const natW = optionalFinite(obj.naturalWidth);
    const natH = optionalFinite(obj.naturalHeight);
    const imgAspect = natW && natH && natW > 0 && natH > 0 ? natW / natH : 1.5;

    if (imgAspect > frameAspect) {
      visibleSpanX = (frameAspect / imgAspect) * 100;
    } else if (frameAspect > imgAspect) {
      visibleSpanY = (imgAspect / frameAspect) * 100;
    }
  }

  visibleSpanX = clamp(visibleSpanX / zoom, 1, 100);
  visibleSpanY = clamp(visibleSpanY / zoom, 1, 100);

  const minX = clamp(anchor.x - visibleSpanX * (anchor.x / 100), 0, 100 - visibleSpanX);
  const minY = clamp(anchor.y - visibleSpanY * (anchor.y / 100), 0, 100 - visibleSpanY);
  return {
    minX,
    maxX: minX + visibleSpanX,
    minY,
    maxY: minY + visibleSpanY,
  };
}

/** True when the focal subject point and safe radius sit inside the visible photo window. */
export function isFocalSubjectVisible(obj: ConstrainedObject, focal: FocalSubjectRegion): boolean {
  const win = visibleImageWindowPercent(obj);
  const radius = clamp(focal.radius ?? 12, 0, 45);
  const needMinX = clamp(focal.x - radius, 0, 100);
  const needMaxX = clamp(focal.x + radius, 0, 100);
  const needMinY = clamp(focal.y - radius, 0, 100);
  const needMaxY = clamp(focal.y + radius, 0, 100);
  const eps = 0.5;
  return (
    needMinX >= win.minX - eps
    && needMaxX <= win.maxX + eps
    && needMinY >= win.minY - eps
    && needMaxY <= win.maxY + eps
  );
}

/** Deterministic wrapped text height estimate for layout-fit and conflict detection. */
export function estimateWrappedTextHeight(
  text: string,
  widthPx: number,
  fontSizePx: number,
  lineHeight = 1.2,
): number {
  const clean = text.trim();
  if (!clean) return Math.ceil(fontSizePx * lineHeight);
  const safeW = Math.max(40, widthPx);
  const avgCharW = Math.max(4, fontSizePx * 0.56);
  const maxCharsPerLine = Math.max(4, Math.floor(safeW / avgCharW));
  let totalLines = 0;

  for (const para of clean.split(/\r?\n/)) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      totalLines += 1;
      continue;
    }
    let lines = 1;
    let currentLen = 0;
    for (const word of words) {
      if (word.length > maxCharsPerLine) {
        if (currentLen > 0) {
          lines += 1;
          currentLen = 0;
        }
        const extraLines = Math.ceil(word.length / maxCharsPerLine);
        lines += extraLines - 1;
        currentLen = word.length % maxCharsPerLine || maxCharsPerLine;
        continue;
      }
      const nextLen = currentLen === 0 ? word.length : currentLen + 1 + word.length;
      if (nextLen > maxCharsPerLine) {
        lines += 1;
        currentLen = word.length;
      } else {
        currentLen = nextLen;
      }
    }
    totalLines += lines;
  }

  return Math.ceil(totalLines * fontSizePx * lineHeight);
}

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function effectiveRect(obj: ConstrainedObject): BoxRect {
  const x = finiteNumber(obj.x, 0);
  const y = finiteNumber(obj.y, 0);
  const w = Math.max(1, finiteNumber(obj.w, 100));
  let h = Math.max(1, finiteNumber(obj.h, 40));
  if (obj.kind === 'text' && typeof obj.text === 'string' && obj.text.trim()) {
    const fs = Math.max(8, finiteNumber(obj.fontSize, 24));
    const lh = finiteNumber(obj.lineHeight, 1.2);
    const measured = estimateWrappedTextHeight(obj.text, w, fs, lh);
    h = Math.max(h, measured);
  }
  return { x, y, w, h };
}

function rectsOverlap(a: BoxRect, b: BoxRect, margin = 0): boolean {
  return !(
    a.x + a.w + margin <= b.x
    || b.x + b.w + margin <= a.x
    || a.y + a.h + margin <= b.y
    || b.y + b.h + margin <= a.y
  );
}

// ── Core validation (save, variation, share, render, edit) ───────────────────

export interface ValidateConstraintsOpts {
  stage: ConstraintValidationStage;
  beforeObjects?: readonly ConstrainedObject[];
  page?: PageBounds;
  actor?: { role: ConstraintActorRole; canOverrideRequired?: boolean };
  inheritedRequired?: readonly ProtectionConstraintV1[];
}

/**
 * Validate a document's objects against all active required rules and personal
 * constraints. Required rules are ALWAYS evaluated before personal choices.
 * Unknown constraint kinds are preserved untouched and never silently dropped.
 */
export function validateConstraints(
  afterObjects: readonly ConstrainedObject[],
  constraintSetOrInherited?: ConstraintSetV1 | readonly ProtectionConstraintV1[],
  opts: ValidateConstraintsOpts = { stage: 'save' },
): ConstraintValidationResult {
  const stage = opts.stage;
  const beforeMap = new Map<string, ConstrainedObject>();
  for (const b of opts.beforeObjects ?? []) {
    if (b?.id) beforeMap.set(b.id, b);
  }
  const afterMap = new Map<string, ConstrainedObject>();
  for (const a of afterObjects) {
    if (a?.id) afterMap.set(a.id, a);
  }

  let constraintSet: ConstraintSetV1;
  if (constraintSetOrInherited && !Array.isArray(constraintSetOrInherited)) {
    constraintSet = constraintSetOrInherited as ConstraintSetV1;
  } else {
    const inherited = Array.isArray(constraintSetOrInherited)
      ? constraintSetOrInherited
      : (opts.inheritedRequired ?? []);
    const sourceBoxes = opts.beforeObjects?.length ? opts.beforeObjects : afterObjects;
    const baseSet = collectDocumentConstraints(sourceBoxes, inherited);
    const afterSet = collectDocumentConstraints(afterObjects, inherited);
    const merged: ProtectionConstraintV1[] = [];
    const seen = new Set<string>();
    for (const c of [...baseSet.constraints, ...afterSet.constraints]) {
      const key = `${c.tier}\0${c.objectId}\0${c.kind}\0${c.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(c);
      }
    }
    const ordered = sortConstraintsPrecedence(merged);
    constraintSet = {
      version: Math.max(baseSet.version, afterSet.version),
      constraints: ordered,
      preservedUnknowns: ordered.filter((c) => !isKnownConstraintKind(c.kind)),
      warnings: [...baseSet.warnings, ...afterSet.warnings],
    };
  }

  const findings: ConstraintFinding[] = [];
  const actorRole = opts.actor?.role ?? 'author';
  const canOverrideRequired = opts.actor?.canOverrideRequired === true;

  // Enforce strict precedence: required rules first, personal constraints second.
  const ordered = sortConstraintsPrecedence(constraintSet.constraints);

  for (const c of ordered) {
    const afterObj = afterMap.get(c.objectId);
    const beforeObj = beforeMap.get(c.objectId);
    const objName = objectLabel(afterObj ?? beforeObj, c.objectId);
    const isRequired = c.tier === 'required';
    const blocks = isRequired
      ? !canOverrideRequired
      : stage === 'variation';
    const authoritySuffix = isRequired && c.authority
      ? ` Required by ${c.authority.source} (${c.authority.whoMayChange} may change this rule).`
      : '';

    if (!isKnownConstraintKind(c.kind)) {
      findings.push({
        code: 'unknown-preserved',
        severity: 'info',
        blocking: false,
        stage,
        tier: c.tier,
        constraintId: c.id,
        kind: c.kind,
        objectId: c.objectId,
        objectName: objName,
        message: `Preserved unknown constraint "${c.kind}" on "${objName}" without modification.`,
        ...(c.authority ? { authority: c.authority } : {}),
      });
      continue;
    }

    if (!afterObj) {
      findings.push({
        code: 'missing-object',
        severity: isRequired ? 'error' : 'warning',
        blocking: isRequired && !canOverrideRequired,
        stage,
        tier: c.tier,
        constraintId: c.id,
        kind: c.kind,
        objectId: c.objectId,
        objectName: objName,
        message: isRequired
          ? `Required object "${objName}" (${c.objectId}) is missing.${authoritySuffix}`
          : `Pinned object "${objName}" (${c.objectId}) is no longer in this piece.`,
        ...(c.authority ? { authority: c.authority } : {}),
      });
      continue;
    }

    if (c.kind === 'words') {
      const expectedText = c.expected?.text ?? (beforeObj ? objectTextOf(beforeObj) : undefined);
      const actualText = objectTextOf(afterObj);
      if (expectedText !== undefined && actualText !== expectedText) {
        const blocksWords = isRequired
          ? !canOverrideRequired
          : (stage === 'variation' || actorRole === 'author');
        findings.push({
          code: 'words-changed',
          severity: isRequired ? 'error' : 'warning',
          blocking: isRequired ? !canOverrideRequired : (stage === 'variation' && blocksWords),
          stage,
          tier: c.tier,
          constraintId: c.id,
          kind: c.kind,
          objectId: c.objectId,
          objectName: objName,
          message: `Words on "${objName}" changed from the kept wording.${authoritySuffix}`,
          ...(c.authority ? { authority: c.authority } : {}),
        });
      }
      if (c.expected?.minFontSize !== undefined) {
        const fs = finiteNumber(afterObj.fontSize, 24);
        if (fs + 0.01 < c.expected.minFontSize) {
          findings.push({
            code: 'minimum-size',
            severity: isRequired ? 'error' : 'warning',
            blocking: blocks,
            stage,
            tier: c.tier,
            constraintId: c.id,
            kind: c.kind,
            objectId: c.objectId,
            objectName: objName,
            message: `Text size on "${objName}" (${fs}px) is below the minimum ${c.expected.minFontSize}px.${authoritySuffix}`,
            ...(c.authority ? { authority: c.authority } : {}),
          });
        }
      }
      continue;
    }

    if (c.kind === 'proportions') {
      const w = finiteNumber(afterObj.w, 0);
      const h = finiteNumber(afterObj.h, 0);
      const beforeW = beforeObj ? finiteNumber(beforeObj.w, 0) : 0;
      const beforeH = beforeObj ? finiteNumber(beforeObj.h, 0) : 0;
      const expectedRatio = c.expected?.aspectRatio ?? (beforeW > 0 && beforeH > 0 ? beforeW / beforeH : undefined);
      if (expectedRatio !== undefined && w > 0 && h > 0) {
        const actualRatio = w / h;
        const relDiff = Math.abs(actualRatio - expectedRatio) / Math.max(0.0001, expectedRatio);
        if (relDiff > ASPECT_REL_TOLERANCE) {
          findings.push({
            code: 'proportions-changed',
            severity: isRequired ? 'error' : 'warning',
            blocking: blocks,
            stage,
            tier: c.tier,
            constraintId: c.id,
            kind: c.kind,
            objectId: c.objectId,
            objectName: objName,
            message: `Proportions of "${objName}" changed (expected ${round1(expectedRatio)}:1, got ${round1(actualRatio)}:1).${authoritySuffix}`,
            ...(c.authority ? { authority: c.authority } : {}),
          });
        }
      }
      if (c.expected?.disallowStretch !== false && String(afterObj.fit ?? '').toLowerCase() === 'fill') {
        findings.push({
          code: 'proportions-stretched',
          severity: isRequired ? 'error' : 'warning',
          blocking: blocks,
          stage,
          tier: c.tier,
          constraintId: c.id,
          kind: c.kind,
          objectId: c.objectId,
          objectName: objName,
          message: `"${objName}" uses stretch fit ("fill"), which distorts its kept proportions.${authoritySuffix}`,
          ...(c.authority ? { authority: c.authority } : {}),
        });
      }
      if (c.expected?.minWidth !== undefined && w > 0 && w + 0.01 < c.expected.minWidth) {
        findings.push({
          code: 'minimum-size',
          severity: isRequired ? 'error' : 'warning',
          blocking: blocks,
          stage,
          tier: c.tier,
          constraintId: c.id,
          kind: c.kind,
          objectId: c.objectId,
          objectName: objName,
          message: `"${objName}" is narrower (${w}px) than its minimum width (${c.expected.minWidth}px).${authoritySuffix}`,
          ...(c.authority ? { authority: c.authority } : {}),
        });
      }
      if (c.expected?.minHeight !== undefined && h > 0 && h + 0.01 < c.expected.minHeight) {
        findings.push({
          code: 'minimum-size',
          severity: isRequired ? 'error' : 'warning',
          blocking: blocks,
          stage,
          tier: c.tier,
          constraintId: c.id,
          kind: c.kind,
          objectId: c.objectId,
          objectName: objName,
          message: `"${objName}" is shorter (${h}px) than its minimum height (${c.expected.minHeight}px).${authoritySuffix}`,
          ...(c.authority ? { authority: c.authority } : {}),
        });
      }
      continue;
    }

    if (c.kind === 'position') {
      const expPos = c.expected?.position ?? (beforeObj
        ? { x: finiteNumber(beforeObj.x, 0), y: finiteNumber(beforeObj.y, 0) }
        : undefined);
      if (expPos) {
        const ax = finiteNumber(afterObj.x, 0);
        const ay = finiteNumber(afterObj.y, 0);
        if (Math.abs(ax - expPos.x) > POSITION_PX_TOLERANCE || Math.abs(ay - expPos.y) > POSITION_PX_TOLERANCE) {
          findings.push({
            code: 'position-moved',
            severity: isRequired ? 'error' : 'warning',
            blocking: blocks,
            stage,
            tier: c.tier,
            constraintId: c.id,
            kind: c.kind,
            objectId: c.objectId,
            objectName: objName,
            message: `Position of "${objName}" moved from (${round1(expPos.x)}, ${round1(expPos.y)}) to (${round1(ax)}, ${round1(ay)}).${authoritySuffix}`,
            ...(c.authority ? { authority: c.authority } : {}),
          });
        }
      }
      continue;
    }

    if (c.kind === 'focal-subject') {
      const focal: FocalSubjectRegion = c.expected?.focalSubject ?? { x: 50, y: 50, radius: 12 };
      if (!isFocalSubjectVisible(afterObj, focal)) {
        findings.push({
          code: 'focal-subject-clipped',
          severity: isRequired ? 'error' : 'warning',
          blocking: blocks,
          stage,
          tier: c.tier,
          constraintId: c.id,
          kind: c.kind,
          objectId: c.objectId,
          objectName: objName,
          message: `The focal subject of "${objName}" (${focal.x}%, ${focal.y}%) is cropped out of view.${authoritySuffix}`,
          ...(c.authority ? { authority: c.authority } : {}),
        });
      }
    }
  }

  // Page-fit and constrained-object collision checks when page dimensions are supplied.
  if (opts.page && opts.page.width > 0 && opts.page.height > 0) {
    const page = opts.page;
    const constraintsByObj = new Map<string, ProtectionConstraintV1[]>();
    for (const c of ordered) {
      if (!isKnownConstraintKind(c.kind)) continue;
      const list = constraintsByObj.get(c.objectId) ?? [];
      list.push(c);
      constraintsByObj.set(c.objectId, list);
    }

    const activeObjs = afterObjects.filter((o) => !o.hidden && o.kind !== 'frame');
    const rectById = new Map<string, BoxRect>();
    for (const obj of activeObjs) {
      rectById.set(obj.id, effectiveRect(obj));
    }

    // 1. Check page overflow on constrained or long text objects.
    for (const obj of activeObjs) {
      const rect = rectById.get(obj.id)!;
      const objConstraints = constraintsByObj.get(obj.id) ?? [];
      const hasReq = objConstraints.some((c) => c.tier === 'required');
      const primary = objConstraints[0];
      const overflowsPage =
        rect.x < -0.5
        || rect.y < -0.5
        || rect.x + rect.w > page.width + 0.5
        || rect.y + rect.h > page.height + 0.5;
      if (overflowsPage && (objConstraints.length > 0 || obj.kind === 'text')) {
        const name = objectLabel(obj, obj.id);
        findings.push({
          code: 'layout-overflow',
          severity: hasReq ? 'error' : 'warning',
          blocking: hasReq ? !canOverrideRequired : stage === 'variation',
          stage,
          tier: hasReq ? 'required' : 'personal',
          constraintId: primary?.id ?? `page-fit:${obj.id}`,
          kind: primary?.kind ?? 'position',
          objectId: obj.id,
          objectName: name,
          message: `"${name}" extends past the ${page.width}x${page.height} page edge.`,
          ...(primary?.authority ? { authority: primary.authority } : {}),
        });
      }
    }

    // 2. Check collisions involving constrained objects (e.g. long headline hitting pinned logo or legal line).
    for (let i = 0; i < activeObjs.length; i++) {
      const a = activeObjs[i]!;
      const ca = constraintsByObj.get(a.id) ?? [];
      for (let j = i + 1; j < activeObjs.length; j++) {
        const b = activeObjs[j]!;
        const cb = constraintsByObj.get(b.id) ?? [];
        if (!ca.length && !cb.length) continue;
        // Skip background shapes that intentionally span the canvas behind content.
        const ra = rectById.get(a.id)!;
        const rb = rectById.get(b.id)!;
        const isBackdrop = (o: ConstrainedObject, r: BoxRect): boolean =>
          (o.kind === 'box' || o.role === 'background')
          && r.w >= page.width * 0.9
          && r.h >= page.height * 0.9;
        if (isBackdrop(a, ra) || isBackdrop(b, rb)) continue;
        if (!rectsOverlap(ra, rb, 0)) continue;

        const both = [...ca, ...cb];
        const req = both.find((c) => c.tier === 'required');
        const primary = req ?? both[0]!;
        const nameA = objectLabel(a, a.id);
        const nameB = objectLabel(b, b.id);
        findings.push({
          code: 'constraint-conflict',
          severity: req ? 'error' : 'warning',
          blocking: req ? !canOverrideRequired : stage === 'variation',
          stage,
          tier: req ? 'required' : 'personal',
          constraintId: primary.id,
          kind: primary.kind,
          objectId: primary.objectId,
          objectName: primary.objectId === a.id ? nameA : nameB,
          message: `"${nameA}" overlaps "${nameB}" under active constraints on the ${page.width}x${page.height} page.`,
          ...(req?.authority ? { authority: req.authority } : {}),
          conflictingObjectIds: [a.id, b.id],
          conflictingConstraintIds: both.map((c) => c.id),
        });
      }
    }
  }

  const blockingFindings = findings.filter((f) => f.blocking);
  return {
    valid: blockingFindings.length === 0,
    stage,
    findings,
    blockingFindings,
    preservedUnknowns: constraintSet.preservedUnknowns,
  };
}

/**
 * Validate a batch of individual edits/operations (such as recipient edits).
 * Blocks ONLY the invalid operation(s) that break required rules, identifies
 * the exact failing object, source, and who may change the rule, and applies
 * all valid operations cleanly. Personal cosmetic pins never act as ACL blocks
 * on recipient edits (cosmetic locks confer no access control).
 */
export function validateOperations(
  objects: readonly ConstrainedObject[],
  operations: readonly ObjectOperation[],
  opts: {
    inheritedRequired?: readonly ProtectionConstraintV1[];
    page?: PageBounds;
    actor?: { role: ConstraintActorRole; canOverrideRequired?: boolean };
  } = {},
): OperationValidationResult {
  const actor = opts.actor ?? { role: 'recipient', canOverrideRequired: false };
  const inherited = opts.inheritedRequired ?? [];
  const working = objects.map(cloneObject);
  const allowedOperations: ObjectOperation[] = [];
  const blockedOperations: BlockedOperationReport[] = [];
  const allFindings: ConstraintFinding[] = [];

  for (const op of operations) {
    const beforeSnap = working.map(cloneObject);
    const candidate = working.map(cloneObject);
    const idx = candidate.findIndex((o) => o.id === op.objectId);
    const targetBefore = idx >= 0 ? candidate[idx] : undefined;

    if (op.action === 'delete') {
      if (idx >= 0) candidate.splice(idx, 1);
    } else if (idx >= 0 && op.patch) {
      const merged: ConstrainedObject = { ...candidate[idx]!, ...op.patch };
      candidate[idx] = merged;
    }

    const baseSet = collectDocumentConstraints(beforeSnap, inherited);
    const res = validateConstraints(candidate, baseSet, {
      stage: 'edit',
      beforeObjects: beforeSnap,
      page: opts.page,
      actor,
      inheritedRequired: inherited,
    });

    // Only required-rule blocking findings targeting this operation stop execution.
    const relevantBlocking = res.blockingFindings.filter(
      (f) => f.tier === 'required' && (
        f.objectId === op.objectId
        || f.conflictingObjectIds?.includes(op.objectId)
      ),
    );

    allFindings.push(...res.findings);

    if (relevantBlocking.length > 0) {
      const first = relevantBlocking[0]!;
      blockedOperations.push({
        opId: op.opId,
        objectId: op.objectId,
        objectName: objectLabel(targetBefore, op.objectId),
        constraintId: first.constraintId,
        kind: first.kind,
        tier: first.tier,
        reason: first.message,
        ...(first.authority ? { authority: first.authority } : {}),
      });
      continue;
    }

    // Operation is valid: commit it to the working set while leaving blocked ops untouched.
    working.length = 0;
    working.push(...candidate);
    allowedOperations.push(op);
  }

  return {
    valid: blockedOperations.length === 0,
    allowedOperations,
    blockedOperations,
    findings: allFindings,
    resultingObjects: working,
  };
}

// ── Deterministic seeded variant evaluation & safe alternatives ──────────────

function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stateFingerprint(
  objects: readonly ConstrainedObject[],
  constraintSet: ConstraintSetV1,
  page: PageBounds,
): string {
  const parts: string[] = [`page:${page.width}x${page.height}`];
  for (const o of objects) {
    parts.push(
      `${o.id}|${o.kind ?? ''}|${o.x ?? ''}|${o.y ?? ''}|${o.w ?? ''}|${o.h ?? ''}|${o.fontSize ?? ''}|${o.text ?? ''}|${o.fit ?? ''}|${o.imgpos ?? ''}|${JSON.stringify(o.imageFraming ?? null)}`,
    );
  }
  for (const c of constraintSet.constraints) {
    parts.push(`${c.tier}:${c.objectId}:${c.kind}:${JSON.stringify(c.expected ?? null)}`);
  }
  return parts.join('||');
}

function isPinned(
  constraints: readonly ProtectionConstraintV1[],
  objectId: string,
  kind: KnownConstraintKind,
): ProtectionConstraintV1 | undefined {
  // Required rules win over personal pins due to sort order.
  return constraints.find((c) => c.objectId === objectId && c.kind === kind);
}

function applyPatchesToObjects(
  objects: readonly ConstrainedObject[],
  boxPatches: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): ConstrainedObject[] {
  return objects.map((obj) => {
    const patch = boxPatches[obj.id];
    if (!patch) return cloneObject(obj);
    const next = cloneObject(obj);
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'imageFraming' && v === null) delete next.imageFraming;
      else next[k] = v;
    }
    return next;
  });
}

function describePatchChanges(
  beforeObjects: readonly ConstrainedObject[],
  boxPatches: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
  keptSummary: ActiveProtectionsSummary,
): { changes: VariantChangeEntry[]; movedSummary: string } {
  const byId = new Map(beforeObjects.map((o) => [o.id, o]));
  const changes: VariantChangeEntry[] = [];

  for (const [id, patch] of Object.entries(boxPatches)) {
    const before = byId.get(id);
    if (!before) continue;
    const name = objectLabel(before, id);
    const notes: string[] = [];

    const dx = patch.x !== undefined ? round1(finiteNumber(patch.x) - finiteNumber(before.x)) : 0;
    const dy = patch.y !== undefined ? round1(finiteNumber(patch.y) - finiteNumber(before.y)) : 0;
    if (dx !== 0 || dy !== 0) {
      const dirs: string[] = [];
      if (dy < 0) dirs.push(`up ${Math.abs(dy)}px`);
      else if (dy > 0) dirs.push(`down ${dy}px`);
      if (dx < 0) dirs.push(`left ${Math.abs(dx)}px`);
      else if (dx > 0) dirs.push(`right ${dx}px`);
      notes.push(`moved ${dirs.join(' and ')}`);
    }

    if (patch.w !== undefined || patch.h !== undefined) {
      const nw = round1(finiteNumber(patch.w, finiteNumber(before.w, 100)));
      const nh = round1(finiteNumber(patch.h, finiteNumber(before.h, 100)));
      if (nw !== round1(finiteNumber(before.w, nw)) || nh !== round1(finiteNumber(before.h, nh))) {
        notes.push(`resized to ${nw}x${nh}px`);
      }
    }

    if (patch.fontSize !== undefined && patch.fontSize !== before.fontSize) {
      notes.push(`text sized to ${String(patch.fontSize)}px`);
    }
    if (patch.weight !== undefined && patch.weight !== before.weight) {
      notes.push(`weight set to ${String(patch.weight)}`);
    }
    const patchColor = patch.fg ?? patch.color;
    if (typeof patchColor === 'string' && patchColor !== objectColorOf(before)) {
      notes.push(`colour set to ${patchColor}`);
    }
    if (patch.fit !== undefined && patch.fit !== before.fit) {
      notes.push(`fit set to ${String(patch.fit)}`);
    }
    if (patch.imageFraming !== undefined) {
      const fr = normalizeFraming(patch.imageFraming);
      if (fr) notes.push(`reframed around (${fr.x}%, ${fr.y}%) at ${fr.zoom}%`);
      else notes.push('framing reset');
    }

    if (notes.length) {
      changes.push({
        objectId: id,
        objectName: name,
        summary: `${name} ${notes.join(', ')}.`,
      });
    }
  }

  const movedPart = changes.length
    ? changes.map((c) => c.summary).join(' ')
    : 'Adjusted layout balance.';

  const keptItems = [...keptSummary.required, ...keptSummary.personal];
  const keptPart = keptItems.length
    ? ` Kept ${keptItems.slice(0, 3).map((k) => `${k.objectName} (${k.kindLabel.toLowerCase()})`).join(', ')} intact.`
    : '';

  return {
    changes,
    movedSummary: `${movedPart}${keptPart}`.trim(),
  };
}

function buildSafeAlternatives(
  objects: readonly ConstrainedObject[],
  constraintSet: ConstraintSetV1,
  page: PageBounds,
  baseValidation: ConstraintValidationResult,
): SafeAlternative[] {
  const alts: SafeAlternative[] = [];
  const byId = new Map(objects.map((o) => [o.id, o]));

  // 1. Focal subject clipped -> propose safe crop adjustment (contain or focal-centred).
  const focalFinding = baseValidation.findings.find((f) => f.code === 'focal-subject-clipped');
  if (focalFinding) {
    const obj = byId.get(focalFinding.objectId);
    const c = constraintSet.constraints.find((x) => x.id === focalFinding.constraintId);
    const focal = c?.expected?.focalSubject ?? { x: 50, y: 50, radius: 12 };
    if (obj) {
      alts.push({
        id: `alt-adjust-crop-${obj.id}`,
        kind: 'adjust-crop',
        label: `Reframe "${focalFinding.objectName}" around focal subject`,
        description: `Switches "${focalFinding.objectName}" to contain framing centred on (${focal.x}%, ${focal.y}%) so the subject stays visible while keeping required rules intact.`,
        undoable: true,
        keepsRequiredIntact: true,
        boxPatches: {
          [obj.id]: {
            fit: 'contain',
            imgpos: 'center',
            imageFraming: { x: focal.x, y: focal.y, zoom: 100 },
          },
        },
      });
    }
  }

  // 2. Overflow or collision -> compute an exact larger page that fits every object cleanly.
  const layoutFindings = baseValidation.findings.filter(
    (f) => f.code === 'layout-overflow' || f.code === 'constraint-conflict' || f.code === 'minimum-size',
  );
  if (layoutFindings.length > 0) {
    let neededW = page.width;
    let neededH = page.height;
    let cursorY = 32;
    const reflowPatches: Record<string, Record<string, unknown>> = {};

    const movable = objects.filter((o) => !o.hidden && o.kind !== 'frame');
    // Place pinned-position objects first so we know occupied bands.
    const pinnedRects: BoxRect[] = [];
    for (const o of movable) {
      const r = effectiveRect(o);
      neededW = Math.max(neededW, Math.ceil(r.x + r.w + 32));
      neededH = Math.max(neededH, Math.ceil(r.y + r.h + 32));
      if (isPinned(constraintSet.constraints, o.id, 'position')) {
        pinnedRects.push(r);
      }
    }

    // Stack any colliding non-position-pinned objects cleanly below pinned regions.
    for (const o of movable) {
      if (isPinned(constraintSet.constraints, o.id, 'position')) continue;
      const r = effectiveRect(o);
      const collides = pinnedRects.some((pr) => rectsOverlap(r, pr, 12));
      if (collides) {
        const lowestPinned = pinnedRects.reduce((acc, pr) => Math.max(acc, pr.y + pr.h), 0);
        const targetY = Math.max(cursorY, lowestPinned + 24);
        reflowPatches[o.id] = { y: targetY };
        cursorY = targetY + r.h + 24;
        neededH = Math.max(neededH, Math.ceil(targetY + r.h + 32));
      }
    }

    // Ensure at least a meaningful page expansion when overflow/collision occurred.
    if (neededW <= page.width && neededH <= page.height) {
      neededH = Math.ceil(page.height * 1.35);
    } else {
      neededW = Math.ceil(neededW / 10) * 10;
      neededH = Math.ceil(neededH / 10) * 10;
    }

    alts.push({
      id: `alt-larger-page-${neededW}x${neededH}`,
      kind: 'larger-page',
      label: `Use a larger page (${neededW}x${neededH}px)`,
      description: `Expands the page to ${neededW}x${neededH}px so every kept object fits cleanly without breaking any required rule.`,
      undoable: true,
      keepsRequiredIntact: true,
      proposedPage: { width: neededW, height: neededH },
      ...(Object.keys(reflowPatches).length ? { boxPatches: reflowPatches } : {}),
    });

    // Also offer tightening unconstrained text if a text object caused overflow without a minFontSize lock.
    for (const o of movable) {
      if (o.kind !== 'text') continue;
      const fs = finiteNumber(o.fontSize, 24);
      const wordsPin = isPinned(constraintSet.constraints, o.id, 'words');
      const minFs = wordsPin?.expected?.minFontSize ?? MIN_LEGIBLE_FONT_PX;
      if (fs > minFs) {
        const smallerFs = Math.max(minFs, Math.round(fs * 0.78));
        if (smallerFs < fs) {
          const testPatches = { [o.id]: { fontSize: smallerFs } };
          const testObjs = applyPatchesToObjects(objects, testPatches);
          const testVal = validateConstraints(testObjs, constraintSet, {
            stage: 'variation',
            beforeObjects: objects,
            page,
          });
          if (testVal.valid) {
            alts.push({
              id: `alt-tighten-text-${o.id}`,
              kind: 'fit-unconstrained-text',
              label: `Fit "${objectLabel(o, o.id)}" at ${smallerFs}px`,
              description: `Reduces "${objectLabel(o, o.id)}" to ${smallerFs}px while keeping every word and required rule intact.`,
              undoable: true,
              keepsRequiredIntact: true,
              boxPatches: testPatches,
            });
          }
        }
      }
    }
  }

  // 3. Offer undoable release ONLY for conflicting PERSONAL constraints (NEVER required rules).
  const seenPersonal = new Set<string>();
  for (const f of baseValidation.findings) {
    if (!f.blocking && f.severity === 'info') continue;
    const candidateIds = f.conflictingConstraintIds?.length ? f.conflictingConstraintIds : [f.constraintId];
    for (const cid of candidateIds) {
      const c = constraintSet.constraints.find((item) => item.id === cid);
      if (c?.tier !== 'personal' || !isKnownConstraintKind(c.kind)) continue;
      const key = `${c.objectId}:${c.kind}`;
      if (seenPersonal.has(key)) continue;
      seenPersonal.add(key);
      const name = objectLabel(byId.get(c.objectId), c.objectId);
      alts.push({
        id: `alt-release-personal-${c.objectId}-${c.kind}`,
        kind: 'release-personal',
        label: `Release personal "${constraintKindLabel(c.kind)}" pin on "${name}"`,
        description: `Removes only your personal ${constraintKindLabel(c.kind).toLowerCase()} pin on "${name}" (undoable) while keeping all required rules intact.`,
        undoable: true,
        keepsRequiredIntact: true,
        releasePersonal: { objectId: c.objectId, kind: c.kind },
      });
    }
  }

  return alts;
}

function buildConflicts(
  objects: readonly ConstrainedObject[],
  constraintSet: ConstraintSetV1,
  validation: ConstraintValidationResult,
): ConstraintConflict[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const conflicts: ConstraintConflict[] = [];
  const seen = new Set<string>();

  for (const f of validation.findings) {
    if (!f.blocking && f.severity !== 'error') continue;
    const objIds = f.conflictingObjectIds?.length ? [...f.conflictingObjectIds] : [f.objectId];
    const cIds = f.conflictingConstraintIds?.length ? [...f.conflictingConstraintIds] : [f.constraintId];
    const key = `${f.code}:${objIds.join(',')}:${cIds.join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const matched = cIds
      .map((id) => constraintSet.constraints.find((c) => c.id === id))
      .filter((c): c is ProtectionConstraintV1 => Boolean(c));
    const tiers = [...new Set(matched.length ? matched.map((c) => c.tier) : [f.tier])];
    const authorities = matched
      .map((c) => c.authority)
      .filter((a): a is ManagedRuleAuthority => Boolean(a));
    if (f.authority && !authorities.some((a) => a.ruleId === f.authority?.ruleId)) {
      authorities.push(f.authority);
    }

    conflicts.push({
      id: `conflict-${conflicts.length + 1}`,
      objectIds: objIds,
      objectNames: objIds.map((id) => objectLabel(byId.get(id), id)),
      constraintIds: cIds,
      tiers,
      message: f.message,
      authorities,
    });
  }

  return conflicts;
}

/**
 * Deterministically evaluate up to `limit` (default 3) layout and style variants
 * against the exact same state and seed. Respects all required rules first,
 * then personal pins, explains what moved in plain English, and on conflict
 * identifies the exact conflicting objects and constraints with safe fallback options.
 */
export function evaluateConstrainedVariants(req: EvaluateVariantsRequest): EvaluateVariantsResult {
  const limit = Math.max(1, Math.min(3, req.limit ?? 3));
  const round = Math.max(0, Math.floor(req.round ?? 0));
  const seedStr = String(req.seed);
  const constraintSet = req.constraints ?? collectDocumentConstraints(req.objects, req.inheritedRequired);
  const summary = summarizeActiveProtections(req.objects, constraintSet);

  const fingerprint = stateFingerprint(req.objects, constraintSet, req.page);
  const prng = mulberry32(fnv1a32(`${fingerprint}|seed:${seedStr}|dir:${req.direction ?? ''}|r:${round}`));

  const baseValidation = validateConstraints(req.objects, constraintSet, {
    stage: 'variation',
    beforeObjects: req.objects,
    page: req.page,
  });

  // Identify candidate objects to vary (focused selection, else all non-hidden non-frame objects).
  const focusSet = req.focusObjectIds?.length ? new Set(req.focusObjectIds) : null;
  const targets = req.objects.filter(
    (o) => !o.hidden && o.kind !== 'frame' && (!focusSet || focusSet.has(o.id)),
  );

  interface RawCandidate {
    id: string;
    label: string;
    description: string;
    direction: string;
    boxPatches: Record<string, Record<string, unknown>>;
  }

  const rawCandidates: RawCandidate[] = [];
  const stepNudge = (round + 1) * 16 + Math.round(prng() * 8);
  const accentPalette = ['#0f5132', '#1d4ed8', '#111827', '#7c2d12', '#1e3a8a'];
  const pickAccent = (offset: number): string =>
    accentPalette[(Math.floor(prng() * accentPalette.length) + offset) % accentPalette.length]!;

  // Build candidate strategy 1: Shift / resize unconstrained elements cleanly.
  const buildBalancedShift = (
    id: string,
    label: string,
    description: string,
    direction: string,
    dyFactor: number,
    fontScale: number,
    scaleFactor: number,
  ): RawCandidate => {
    const patches: Record<string, Record<string, unknown>> = {};
    for (const obj of targets) {
      const p: Record<string, unknown> = {};
      const posPin = isPinned(constraintSet.constraints, obj.id, 'position');
      const propPin = isPinned(constraintSet.constraints, obj.id, 'proportions');
      const focalPin = isPinned(constraintSet.constraints, obj.id, 'focal-subject');
      const wordsPin = isPinned(constraintSet.constraints, obj.id, 'words');

      if (obj.kind === 'text') {
        const curFs = Math.max(MIN_LEGIBLE_FONT_PX, finiteNumber(obj.fontSize, 36));
        const minFs = wordsPin?.expected?.minFontSize ?? MIN_LEGIBLE_FONT_PX;
        const nextFs = Math.max(minFs, Math.round(curFs * fontScale));
        if (nextFs !== curFs) p.fontSize = nextFs;
        if (!posPin) {
          const curY = finiteNumber(obj.y, 0);
          const nextY = clamp(Math.round(curY + dyFactor * stepNudge), 16, Math.max(16, req.page.height - 48));
          if (nextY !== curY) p.y = nextY;
        }
      } else if (obj.kind === 'image') {
        if (focalPin) {
          const focal = focalPin.expected?.focalSubject ?? { x: 50, y: 50, radius: 12 };
          const zoom = direction === 'focal-crop' ? 112 + round * 4 : 100;
          const fitMode = propPin ? 'contain' : (direction === 'fill-frame' ? 'cover' : 'contain');
          p.fit = fitMode;
          p.imgpos = 'center';
          p.imageFraming = { x: focal.x, y: focal.y, zoom };
        } else if (!propPin) {
          p.fit = direction === 'fill-frame' ? 'cover' : 'contain';
          p.imgpos = direction === 'focal-crop' ? 'top' : 'center';
        } else if (!posPin) {
          // Uniform proportional scale preserves exact aspect ratio.
          const curW = Math.max(20, finiteNumber(obj.w, 120));
          const curH = Math.max(20, finiteNumber(obj.h, 80));
          const nextW = Math.max(propPin.expected?.minWidth ?? 20, Math.round(curW * scaleFactor));
          const ratio = curW / curH;
          const nextH = Math.max(propPin.expected?.minHeight ?? 20, Math.round(nextW / ratio));
          if (nextW !== curW && nextH !== curH) {
            p.w = nextW;
            p.h = nextH;
          }
        }
      } else if (!posPin) {
        const curY = finiteNumber(obj.y, 0);
        const nextY = clamp(Math.round(curY + dyFactor * stepNudge), 16, Math.max(16, req.page.height - 48));
        if (nextY !== curY) p.y = nextY;
      }

      if (Object.keys(p).length > 0) patches[obj.id] = p;
    }
    return { id, label, description, direction, boxPatches: patches };
  };

  // Strategy A: Stronger hierarchy / balanced shift.
  rawCandidates.push(
    buildBalancedShift(
      `ws-hierarchy-${seedStr}-r${round}`,
      'Focused hierarchy',
      'Gives primary copy stronger emphasis while honouring every kept item.',
      'bold-scale',
      1,
      1.14,
      1.08,
    ),
  );

  // Strategy B: Compact fit (helpful for long headlines).
  rawCandidates.push(
    buildBalancedShift(
      `ws-compact-${seedStr}-r${round}`,
      'Compact balance',
      'Tightens unconstrained typography for extra breathing room around kept items.',
      'compact-fit',
      -1,
      0.86,
      0.92,
    ),
  );

  // Strategy C: Contrast & framing refresh (never moves pinned positions or changes words).
  {
    const patches: Record<string, Record<string, unknown>> = {};
    const ink = pickAccent(round);
    for (const obj of targets) {
      if (obj.kind === 'text') {
        const curInk = objectColorOf(obj).toLowerCase();
        const nextInk = curInk === ink.toLowerCase() ? pickAccent(round + 1) : ink;
        patches[obj.id] = { fg: nextInk, color: nextInk };
      } else if (obj.kind === 'image') {
        const focalPin = isPinned(constraintSet.constraints, obj.id, 'focal-subject');
        const propPin = isPinned(constraintSet.constraints, obj.id, 'proportions');
        if (focalPin) {
          const focal = focalPin.expected?.focalSubject ?? { x: 50, y: 50, radius: 12 };
          patches[obj.id] = {
            fit: propPin ? 'contain' : 'cover',
            imgpos: 'center',
            imageFraming: { x: focal.x, y: focal.y, zoom: 105 },
          };
        } else if (!propPin) {
          patches[obj.id] = { fit: obj.fit === 'cover' ? 'contain' : 'cover', imgpos: 'center' };
        }
      }
    }
    rawCandidates.push({
      id: `ws-contrast-${seedStr}-r${round}`,
      label: 'Crisp contrast',
      description: 'Refreshes tone and safe framing without disturbing kept positions or wording.',
      direction: 'high-contrast',
      boxPatches: patches,
    });
  }

  // Strategy D: Focal-safe photo reframing when photos are targeted.
  {
    const patches: Record<string, Record<string, unknown>> = {};
    for (const obj of targets) {
      if (obj.kind !== 'image') continue;
      const focalPin = isPinned(constraintSet.constraints, obj.id, 'focal-subject');
      const focal = focalPin?.expected?.focalSubject ?? { x: 50, y: 50, radius: 12 };
      patches[obj.id] = {
        fit: 'contain',
        imgpos: 'center',
        imageFraming: { x: focal.x, y: focal.y, zoom: 100 },
      };
    }
    if (Object.keys(patches).length > 0) {
      rawCandidates.push({
        id: `ws-safe-frame-${seedStr}-r${round}`,
        label: 'Safe full frame',
        description: 'Keeps the full subject comfortably visible inside its frame.',
        direction: 'fit-whole',
        boxPatches: patches,
      });
    }
  }

  // Prioritize requested direction when user clicked "More like this".
  const orderedRaw = req.direction
    ? [
      ...rawCandidates.filter((c) => c.direction === req.direction),
      ...rawCandidates.filter((c) => c.direction !== req.direction),
    ]
    : rawCandidates;

  const validVariants: ConstrainedVariant[] = [];
  const seenSignatures = new Set<string>();

  for (const cand of orderedRaw) {
    if (validVariants.length >= limit) break;
    if (!Object.keys(cand.boxPatches).length) continue;

    const patchedObjects = applyPatchesToObjects(req.objects, cand.boxPatches);
    const sig = JSON.stringify(cand.boxPatches);
    if (seenSignatures.has(sig)) continue;

    // Ensure at least one real change occurred.
    const { changes, movedSummary } = describePatchChanges(req.objects, cand.boxPatches, summary);
    if (!changes.length) continue;

    const validation = validateConstraints(patchedObjects, constraintSet, {
      stage: 'variation',
      beforeObjects: req.objects,
      page: req.page,
    });
    if (!validation.valid) continue;

    seenSignatures.add(sig);
    validVariants.push({
      id: cand.id,
      label: cand.label,
      description: cand.description,
      direction: cand.direction,
      round,
      seed: seedStr,
      targetIds: Object.keys(cand.boxPatches),
      boxPatches: cand.boxPatches,
      movedSummary,
      changes,
      validation,
    });
  }

  // If no valid variant fits (or the base layout already has unresolvable conflicts), report conflicts + safe alternatives.
  if (validVariants.length === 0) {
    const conflicts = buildConflicts(req.objects, constraintSet, baseValidation);
    if (conflicts.length === 0) {
      // Every generated variation was blocked by active constraints on the targeted items.
      const targetConstraints = constraintSet.constraints.filter(
        (c) => targets.some((t) => t.id === c.objectId) && isKnownConstraintKind(c.kind),
      );
      const primary = targetConstraints[0];
      const names = targets.map((t) => objectLabel(t, t.id));
      conflicts.push({
        id: 'conflict-overconstrained',
        objectIds: targets.map((t) => t.id),
        objectNames: names,
        constraintIds: targetConstraints.map((c) => c.id),
        tiers: [...new Set(targetConstraints.map((c) => c.tier))],
        message: primary
          ? `No variation fits while keeping all active constraints on ${names.map((n) => `"${n}"`).join(', ')}.`
          : `No valid variations are available for ${names.map((n) => `"${n}"`).join(', ')} at ${req.page.width}x${req.page.height}px.`,
        authorities: targetConstraints
          .map((c) => c.authority)
          .filter((a): a is ManagedRuleAuthority => Boolean(a)),
      });
    }

    const safeAlternatives = buildSafeAlternatives(req.objects, constraintSet, req.page, baseValidation);
    // Guarantee at least one safe alternative (e.g. larger page) when nothing fits.
    if (safeAlternatives.length === 0) {
      const nextW = Math.ceil((req.page.width * 1.25) / 10) * 10;
      const nextH = Math.ceil((req.page.height * 1.25) / 10) * 10;
      safeAlternatives.push({
        id: `alt-larger-page-${nextW}x${nextH}`,
        kind: 'larger-page',
        label: `Use a larger page (${nextW}x${nextH}px)`,
        description: `Expands the page to ${nextW}x${nextH}px to give constrained items room without breaking any required rule.`,
        undoable: true,
        keepsRequiredIntact: true,
        proposedPage: { width: nextW, height: nextH },
      });
    }

    return {
      status: 'conflict',
      seed: seedStr,
      round,
      constraints: constraintSet,
      summary,
      variants: [],
      conflicts,
      safeAlternatives,
    };
  }

  return {
    status: 'ok',
    seed: seedStr,
    round,
    constraints: constraintSet,
    summary,
    variants: validVariants,
    conflicts: [],
    safeAlternatives: [],
  };
}
