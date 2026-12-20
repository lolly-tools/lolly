// SPDX-License-Identifier: MPL-2.0
/**
 * Portable linked-story and medium-specific adaptation model (Plan 428).
 *
 * Maintains one stable event or story source across linked or independent
 * medium destinations (print piece, phone vertical story, calendar invitation,
 * and a spoken summary / transcript hook for Plan 430). Supports zoned dates
 * across daylight-saving transitions, RFC-5545 UTC calendar serialization,
 * RTL and missing-translation honesty, Plan 426 protected copy, field-level
 * overrides with conflict tracking, precise invalidation, unified delivery-hold
 * candidate revisions, detach/relink diffs, Design document & Batch seed
 * adapters, Plan 431 lineage edges, and forward-compatible parsing for older
 * clients and unknown future mediums.
 */

import type { CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';
import {
  collectDocumentConstraints,
  extractObjectText,
  type ConstrainedObject,
  type ConstraintSetV1,
  type ManagedRuleAuthority,
  type ProtectionConstraintV1,
} from './what-stays.ts';

export const MEDIUM_ADAPTATION_FORMAT = 'lolly/medium-adaptation-v1' as const;
export const MEDIUM_ADAPTATION_VERSION = 1 as const;
export const SPOKEN_SUMMARY_HOOK_FORMAT = 'lolly/spoken-summary-hook-v1' as const;
export const DEFAULT_DESIGN_TEMPLATE_VERSION = '1.53.1' as const;

export const MEDIUM_ADAPTATION_LIMITS = {
  maxDestinations: 24,
  maxImportDestinationsHardCap: 128,
  maxChainDepth: 4,
  maxOverridesPerDestination: 64,
  maxTranslations: 32,
  maxTextChars: 8000,
  minDurationMinutes: 15,
  maxDurationMinutes: 525_600,
} as const;

export const KNOWN_MEDIUM_KINDS = [
  'print',
  'phone-story',
  'calendar',
  'spoken-summary',
] as const;

export type KnownMediumKind = (typeof KNOWN_MEDIUM_KINDS)[number];
export type MediumKind = KnownMediumKind | (string & {});
export type DestinationEngineKind = 'catalog-tool' | 'engine-native';

export type StoryFieldKey =
  | 'title'
  | 'subtitle'
  | 'caption'
  | 'venue'
  | 'zonedDates'
  | 'url'
  | 'photo'
  | 'credit'
  | 'language';

export type TranslatableStoryField = 'title' | 'subtitle' | 'caption' | 'venue' | 'credit' | 'photoAlt';

export type TextDirection = 'ltr' | 'rtl';
export type DestinationMode = 'linked' | 'copy';
export type DeliveryStatus =
  | 'draft'
  | 'ready'
  | 'in-review'
  | 'approved'
  | 'queued'
  | 'scheduled'
  | 'published'
  | 'delivered';

export type DeliveryDecisionKind =
  | 'queue-new-revision'
  | 'request-reapproval'
  | 'keep-delivered-as-is'
  | 'detach-copy';

export type DecisionSyncState =
  | 'local-proposal'
  | 'submitted-to-work'
  | 'confirmed'
  | 'detached';

export interface EventZonedDatesV1 {
  /** Wall-clock local ISO timestamp (YYYY-MM-DD[THH:mm[:ss]]) or ISO-8601 instant. */
  start: string;
  /** Optional wall-clock local ISO timestamp or ISO-8601 instant. */
  end?: string;
  /** Named IANA timezone identifier, e.g. "Europe/Berlin" or "America/New_York". */
  timeZone?: string;
  /** True when the event spans whole calendar days without clock times. */
  allDay?: boolean;
  /** Default duration in minutes when end is omitted (15..525600, default 60). */
  defaultDurationMinutes?: number;
  /** Explicit fold disambiguation for repeated fall-back wall times. */
  disambiguation?: 'earlier' | 'later';
}

export interface EventPhotoRefV1 {
  assetId?: string;
  src?: string;
  alt?: string;
  focalPoint?: { x: number; y: number };
}

export interface EventStoryTranslationV1 {
  title?: string;
  subtitle?: string;
  caption?: string;
  venue?: string;
  credit?: string;
  photoAlt?: string;
}

export interface ProtectedFieldPolicyV1 {
  field: StoryFieldKey | string;
  constraintId: string;
  kind: 'words' | 'proportions' | 'position' | 'focal-subject' | (string & {});
  tier: 'personal' | 'required';
  objectId?: string;
  expectedText?: string;
  authority?: ManagedRuleAuthority;
  label?: string;
}

export interface EventStorySourceV1 {
  eventId: string;
  revision: number;
  /** Genuine ISO-8601 UTC timestamp for this source revision (used for ICS DTSTAMP). */
  revisionTimestampIso: string;
  sourceToolId: string;
  sourceTemplateVersion: string;
  title: string;
  subtitle?: string;
  caption?: string;
  venue?: string;
  zonedDates?: EventZonedDatesV1;
  url?: string;
  photo?: EventPhotoRefV1;
  credit?: string;
  language: string;
  direction?: TextDirection;
  translations?: Record<string, EventStoryTranslationV1>;
  protections?: ProtectedFieldPolicyV1[];
  /** Unknown source properties preserved verbatim for forward compatibility. */
  extra?: Record<string, unknown>;
}

export interface FieldMappingEntryV1 {
  targetInput: string;
  sourceField: StoryFieldKey;
  label: string;
  required?: boolean;
  transform?: string;
}

export interface FieldOverrideV1 {
  field: string;
  sourceField?: StoryFieldKey;
  value: unknown;
  baseSourceRevision: number;
  updatedAt?: string;
  actor?: string;
  note?: string;
}

export interface OverrideConflictV1 {
  id: string;
  destinationId: string;
  field: string;
  sourceField?: StoryFieldKey;
  localValue: unknown;
  localActor?: string;
  localUpdatedAt?: string;
  incomingValue: unknown;
  incomingActor?: string;
  incomingUpdatedAt?: string;
  sourceValue?: unknown;
  status: 'unresolved' | 'resolved';
  resolution?: 'keep-local' | 'take-incoming' | 'take-source' | 'manual';
  resolvedValue?: unknown;
}

export interface MissingDataPromptV1 {
  destinationId: string;
  field: string;
  sourceField: StoryFieldKey | string;
  label: string;
  reason: string;
  severity: 'required' | 'recommended';
  inputKind: 'text' | 'datetime' | 'timezone' | 'url' | 'alt-text';
}

export interface TranslationStatusV1 {
  requestedLanguage: string;
  resolvedLanguage: string;
  direction: TextDirection;
  complete: boolean;
  missingFields: TranslatableStoryField[];
  notices: string[];
}

export interface ResolvedZonedDateTime {
  input: string;
  timeZone: string;
  valid: boolean;
  epochMs: number;
  utcIso: string;
  localIso: string;
  offsetMinutes: number;
  offsetLabel: string;
  icsLocalStamp: string;
  icsUtcStamp: string;
  dstTransition: 'none' | 'gap' | 'fold';
  ambiguousOffsets?: readonly [number, number];
  warnings: string[];
}

export interface ResolvedEventDateRange {
  valid: boolean;
  allDay?: boolean;
  timeZone?: string;
  startDate?: string;
  endDateExclusive?: string;
  start?: ResolvedZonedDateTime;
  end?: ResolvedZonedDateTime;
  durationMinutes?: number;
  crossesDstTransition: boolean;
  offsetShiftMinutes: number;
  warnings: string[];
}

export interface PrintMediumOptions {
  unit?: 'mm' | 'in';
  trimWidth?: number;
  trimHeight?: number;
  bleed?: number;
  safeMargin?: number;
  dpi?: number;
  colorSpace?: 'cmyk' | 'srgb';
  format?: 'pdf-cmyk' | 'pdf';
  cropMarks?: boolean;
  paperLabel?: string;
}

export interface PrintAdaptationOutput {
  kind: 'print';
  unit: 'mm' | 'in';
  paperLabel: string;
  trimWidth: number;
  trimHeight: number;
  bleed: number;
  safeMargin: number;
  fullWidth: number;
  fullHeight: number;
  safeArea: { x: number; y: number; width: number; height: number };
  dpi: number;
  pixelWidth: number;
  pixelHeight: number;
  colorSpace: 'cmyk' | 'srgb';
  format: 'pdf-cmyk' | 'pdf';
  cropMarks: boolean;
  direction: TextDirection;
  language: string;
  referenceProof: {
    units: 'mm' | 'in';
    semantics: string;
    deviceConstraints: string[];
    proofTarget: string;
  };
  fields: {
    title: string;
    subtitle: string;
    caption: string;
    venue: string;
    dateSummary: string;
    url: string;
    credit: string;
    photo?: EventPhotoRefV1;
  };
}

export interface PhoneStoryMediumOptions {
  width?: number;
  height?: number;
  safeTopPx?: number;
  safeBottomPx?: number;
  safeSidePx?: number;
  maxCharsPerLine?: number;
  wordsPerSecond?: number;
  includeCredit?: boolean;
}

export interface StorySlideFrame {
  index: number;
  heading: string;
  headingLines: string[];
  lines: string[];
  durationSeconds: number;
}

export interface PhoneStoryAdaptationOutput {
  kind: 'phone-story';
  aspectRatio: '9:16';
  width: number;
  height: number;
  unit: 'px';
  safeAreas: { topPx: number; bottomPx: number; sidePx: number };
  contentBounds: { x: number; y: number; width: number; height: number };
  direction: TextDirection;
  textAlign: 'left' | 'right';
  language: string;
  reflow: {
    headlineLines: string[];
    captionLines: string[];
    headlineFontPx: number;
    bodyFontPx: number;
    fitsSafeBounds: boolean;
    slides: StorySlideFrame[];
  };
  pacing: {
    totalDurationSeconds: number;
    slideCount: number;
    wordsPerSecond: number;
    reducedMotionFallback: 'static-frames';
  };
  warnings: string[];
  fields: {
    title: string;
    caption: string;
    venue: string;
    dateSummary: string;
    url: string;
    photo?: EventPhotoRefV1;
    credit?: string;
  };
}

export interface CalendarMediumOptions {
  defaultDurationMinutes?: number;
  prodId?: string;
}

export interface CalendarIcsFields {
  uid: string;
  sequence: number;
  dtStampUtc: string;
  allDay: boolean;
  summary: string;
  description: string;
  location: string;
  url: string;
  timeZone: string;
  dtStart: string;
  dtEnd: string;
  dtStartUtc: string;
  dtEndUtc: string;
  language: string;
  status: 'CONFIRMED' | 'TENTATIVE';
}

export interface CalendarAdaptationOutput {
  kind: 'calendar';
  direction: TextDirection;
  language: string;
  resolvedRange: ResolvedEventDateRange;
  icsFields: CalendarIcsFields | null;
  icsText: string | null;
  readyForIcs: boolean;
  warnings: string[];
}

export interface SpokenSummaryMediumOptions {
  wordsPerMinute?: number;
}

export interface SpokenSummaryAdaptationOutput {
  kind: 'spoken-summary';
  hookFormat: typeof SPOKEN_SUMMARY_HOOK_FORMAT;
  readyForPlan430: true;
  language: string;
  direction: TextDirection;
  spokenSummary: string;
  transcriptLines: string[];
  estimatedSpeechSeconds: number;
  accessibility: {
    imageAltDescription: string;
    missingImageAlt: boolean;
    localeTag: string;
    direction: TextDirection;
  };
}

export interface UnknownMediumAdaptationOutput {
  kind: string;
  preserved: true;
  note: string;
  rawPayload?: Record<string, unknown>;
}

export type MediumAdaptationOutput =
  | PrintAdaptationOutput
  | PhoneStoryAdaptationOutput
  | CalendarAdaptationOutput
  | SpokenSummaryAdaptationOutput
  | UnknownMediumAdaptationOutput;

/** Type guard for PrintAdaptationOutput. */
export function isPrintAdaptation(output: MediumAdaptationOutput): output is PrintAdaptationOutput {
  return output.kind === 'print' && !('preserved' in output);
}

/** Type guard for PhoneStoryAdaptationOutput. */
export function isPhoneStoryAdaptation(output: MediumAdaptationOutput): output is PhoneStoryAdaptationOutput {
  return output.kind === 'phone-story' && !('preserved' in output);
}

/** Type guard for CalendarAdaptationOutput. */
export function isCalendarAdaptation(output: MediumAdaptationOutput): output is CalendarAdaptationOutput {
  return output.kind === 'calendar' && !('preserved' in output);
}

/** Type guard for SpokenSummaryAdaptationOutput. */
export function isSpokenSummaryAdaptation(output: MediumAdaptationOutput): output is SpokenSummaryAdaptationOutput {
  return output.kind === 'spoken-summary' && !('preserved' in output);
}

/** Type guard for UnknownMediumAdaptationOutput. */
export function isUnknownAdaptation(output: MediumAdaptationOutput): output is UnknownMediumAdaptationOutput {
  return 'preserved' in output && output.preserved === true;
}

/** Immutable candidate revision held separately when a delivered/approved piece changes. */
export interface CandidateRevisionV1 {
  candidateId: string;
  sourceRevision: number;
  sourceRevisionTimestampIso: string;
  createdAt: string;
  reason: 'source-change' | 'override' | 'override-clear' | 'conflict-resolution' | 'relink';
  mode: DestinationMode;
  snapshotPinned?: boolean;
  detachedAtRevision?: number;
  detachedSnapshot?: Record<string, unknown>;
  detachedOverrideKeys?: string[];
  resolvedValues: Record<string, unknown>;
  adaptation: MediumAdaptationOutput;
  overrides: Record<string, FieldOverrideV1>;
  overrideConflicts: OverrideConflictV1[];
  releasedPersonalProtections?: string[];
  translationStatus: TranslationStatusV1;
  semanticDigest: string;
  decision?: DeliveryDecisionKind;
  decisionSyncState: DecisionSyncState;
  workReferenceId?: string;
  note?: string;
}

export interface DestinationDeliveryStateV1 {
  status: DeliveryStatus;
  approvalId?: string;
  approvedRevision?: number;
  approverName?: string;
  scheduledJobId?: string;
  scheduledAt?: string;
  channel?: string;
  destinationName?: string;
  publishedAt?: string;
  publishedUrl?: string;
  queuedRevisionId?: string;
  localProposalId?: string;
  decisionSyncState?: DecisionSyncState;
  pendingSourceRevision?: number;
  pendingDecision?: DeliveryDecisionKind;
  lastDecisionNote?: string;
  candidateRevisions?: CandidateRevisionV1[];
}

export interface DerivedPieceLineageV1 {
  project: string;
  revision: string;
  origin: { project: string; revision: string };
  action: 'derived' | 'edited' | 'delivered';
  medium: MediumKind;
  mode: DestinationMode;
  sourceEventId: string;
  sourceRevision: number;
  templateVersion: string;
  assertion: 'verified' | 'creator-statement' | 'unknown';
  destinationLabel?: string;
}

export interface AdaptedDestinationV1 {
  id: string;
  medium: MediumKind;
  engineKind: DestinationEngineKind;
  kindSupport: 'known' | 'unknown';
  label: string;
  mode: DestinationMode;
  toolId: string;
  templateVersion: string;
  sourceEventId: string;
  sourceRevision: number;
  /** Exact source revision timestamp that this destination's snapshot was evaluated against. */
  sourceRevisionTimestampIso: string;
  /** True when a promoted candidate intentionally stays pinned to an older approved source snapshot. */
  snapshotPinned?: boolean;
  targetLanguage?: string;
  dependsOn?: string[];
  fieldMappings: FieldMappingEntryV1[];
  options?: Record<string, unknown>;
  overrides: Record<string, FieldOverrideV1>;
  overrideConflicts: OverrideConflictV1[];
  /** Highest-precedence policy per field key (kept for backward compatibility). */
  protectedFields: Record<string, ProtectedFieldPolicyV1>;
  /** Full list of destination-scoped protection policies (no overwriting collisions). */
  protectedPolicies?: ProtectedFieldPolicyV1[];
  /** Personal protection constraint IDs explicitly released by the author for this destination. */
  releasedPersonalProtections?: string[];
  delivery: DestinationDeliveryStateV1;
  detachedAtRevision?: number;
  detachedSnapshot?: Record<string, unknown>;
  /** Override keys that already existed at detachment, preserved by default on relink. */
  detachedOverrideKeys?: string[];
  resolvedValues: Record<string, unknown>;
  adaptation: MediumAdaptationOutput;
  missingPrompts: MissingDataPromptV1[];
  translationStatus: TranslationStatusV1;
  lineage: DerivedPieceLineageV1;
  semanticDigest: string;
  /** Unknown destination fields preserved verbatim for forward compatibility. */
  extra?: Record<string, unknown>;
}

export interface LinkedStoryV1 {
  schema: typeof MEDIUM_ADAPTATION_FORMAT;
  version: number;
  source: EventStorySourceV1;
  destinations: AdaptedDestinationV1[];
  /** Unknown top-level properties preserved verbatim for forward compatibility. */
  extra?: Record<string, unknown>;
}

export type ValidationFindingCode =
  | 'duplicate-destination-id'
  | 'dependency-cycle'
  | 'max-depth-exceeded'
  | 'expansion-limit-exceeded'
  | 'unavailable-tool'
  | 'unknown-dependency'
  | 'invalid-timezone'
  | 'invalid-calendar-url'
  | 'missing-destination-data'
  | 'unresolved-override-conflict'
  | 'unknown-medium-preserved';

export interface LinkedStoryValidationFinding {
  code: ValidationFindingCode;
  severity: 'error' | 'warning' | 'info';
  destinationId?: string;
  message: string;
  cyclePath?: string[];
  toolId?: string;
}

export interface LinkedStoryValidationResult {
  valid: boolean;
  findings: LinkedStoryValidationFinding[];
  errors: LinkedStoryValidationFinding[];
  warnings: LinkedStoryValidationFinding[];
}

export interface SkippedOverrideReport {
  targetInput: string;
  sourceField: StoryFieldKey;
  retainedValue: unknown;
  incomingSourceValue: unknown;
  actor?: string;
}

export interface SkippedProtectionReport {
  targetInput: string;
  sourceField: StoryFieldKey;
  constraintId: string;
  tier: 'personal' | 'required';
  preservedValue: unknown;
  incomingSourceValue: unknown;
  authority?: ManagedRuleAuthority;
}

export interface AffectedApprovalNotice {
  destinationId: string;
  destinationLabel: string;
  deliveryStatus: DeliveryStatus;
  approvalId?: string;
  approvedRevision?: number;
  approverName?: string;
  changedFields: StoryFieldKey[];
  actionRequired: string;
}

export interface AffectedQueuedRevisionNotice {
  destinationId: string;
  destinationLabel: string;
  deliveryStatus: DeliveryStatus;
  scheduledJobId?: string;
  scheduledAt?: string;
  channel?: string;
  destinationName?: string;
  publishedUrl?: string;
  changedFields: StoryFieldKey[];
  requiresNewDeliveryDecision: true;
  message: string;
}

export type DestinationImpactStatus =
  | 'invalidated'
  | 'unaffected'
  | 'unchanged-detached'
  | 'skipped-by-protection-or-override'
  | 'requires-delivery-decision'
  | 'preserved-unknown';

export interface DestinationChangeImpactV1 {
  destinationId: string;
  label: string;
  medium: MediumKind;
  mode: DestinationMode;
  status: DestinationImpactStatus;
  deliveryStatus: DeliveryStatus;
  requiresNewDeliveryDecision: boolean;
  readFieldsAffected: StoryFieldKey[];
  updatedFields: StoryFieldKey[];
  skippedOverrides: SkippedOverrideReport[];
  skippedProtected: SkippedProtectionReport[];
  previewBefore: MediumAdaptationOutput;
  previewAfter: MediumAdaptationOutput;
  affectedApproval?: AffectedApprovalNotice;
  affectedQueuedRevision?: AffectedQueuedRevisionNotice;
}

export interface ChangeImpactReportV1 {
  eventId: string;
  fromRevision: number;
  toRevision: number;
  changedFields: StoryFieldKey[];
  destinations: DestinationChangeImpactV1[];
  invalidatedIds: string[];
  unaffectedIds: string[];
  detachedIds: string[];
  requiresDeliveryDecisionIds: string[];
  affectedApprovals: AffectedApprovalNotice[];
  affectedQueuedRevisions: AffectedQueuedRevisionNotice[];
  summary: string;
}

export interface RelinkFieldDiffV1 {
  targetInput: string;
  sourceField: StoryFieldKey;
  label: string;
  localValue: unknown;
  sourceValue: unknown;
  status: 'same' | 'source-changed' | 'local-changed' | 'both-changed' | 'protected';
  recommendedChoice: 'accept-source' | 'keep-as-override';
  protectedBy?: ProtectedFieldPolicyV1;
}

export interface RelinkDiffReportV1 {
  destinationId: string;
  label: string;
  detachedAtRevision?: number;
  currentSourceRevision: number;
  deliveryStatus: DeliveryStatus;
  requiresNewDeliveryDecision: boolean;
  fields: RelinkFieldDiffV1[];
  hasDifferences: boolean;
  summary: string;
}

export interface SemanticDifferenceV1 {
  scope: 'source' | 'destination';
  destinationId?: string;
  field: string;
  before: unknown;
  after: unknown;
  message: string;
}

export interface SemanticComparisonResult {
  equivalent: boolean;
  differences: SemanticDifferenceV1[];
}

export interface CreativeHistoryEdgeInput {
  project: string;
  revision: string;
  scope: 'project';
  origin?: { project: string; revision: string };
  action: 'source' | 'derived' | 'edited' | 'submitted' | 'automated' | 'approved' | 'revoked' | 'exported' | 'delivered';
  actor?: { kind: 'creator' | 'guest' | 'reviewer' | 'service'; name?: string };
  at?: number;
  evidence?: string;
  assertion: 'verified' | 'creator-statement' | 'unknown';
  destination?: string;
}

export interface DestinationPresetInput {
  id?: string;
  medium: MediumKind;
  engineKind?: DestinationEngineKind;
  label?: string;
  mode?: DestinationMode;
  toolId?: string;
  templateVersion?: string;
  targetLanguage?: string;
  dependsOn?: string[];
  fieldMappings?: FieldMappingEntryV1[];
  options?: Record<string, unknown>;
  overrides?: Record<string, FieldOverrideV1>;
  protectedFields?: Record<string, ProtectedFieldPolicyV1>;
  protectedPolicies?: ProtectedFieldPolicyV1[];
  delivery?: Partial<DestinationDeliveryStateV1>;
  extra?: Record<string, unknown>;
}

export interface DesignDocumentPayload {
  toolId: 'design';
  templateVersion: string;
  format: string;
  width: number;
  height: number;
  unit: 'px' | 'mm' | 'in';
  dpi: number;
  bleed?: number;
  cropMarks?: boolean;
  colorSpace?: 'cmyk' | 'srgb';
  values: {
    boxes: Record<string, unknown>[];
    pages: Array<{ id: string; name: string; order: number }>;
  };
}

export interface BatchSeedTransferPayload {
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

// ── Internal helpers ─────────────────────────────────────────────────────────

const KNOWN_MEDIUM_SET = new Set<string>(KNOWN_MEDIUM_KINDS);
const VALID_DELIVERY_STATUSES = new Set<string>([
  'draft',
  'ready',
  'in-review',
  'approved',
  'queued',
  'scheduled',
  'published',
  'delivered',
]);
const DELIVERY_HOLD_STATUSES = new Set<DeliveryStatus>([
  'in-review',
  'approved',
  'queued',
  'scheduled',
  'published',
  'delivered',
]);
const APPROVAL_HOLD_STATUSES = new Set<DeliveryStatus>(['in-review', 'approved']);
const QUEUED_OR_SHIPPED_STATUSES = new Set<DeliveryStatus>([
  'queued',
  'scheduled',
  'published',
  'delivered',
]);
const RTL_LANG_PREFIXES = new Set([
  'ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ks', 'syr',
]);
const RTL_CHAR_RE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const VALID_STORY_FIELDS_SET = new Set<string>([
  'title',
  'subtitle',
  'caption',
  'venue',
  'zonedDates',
  'url',
  'photo',
  'credit',
  'language',
]);
const ALL_STORY_FIELDS: readonly StoryFieldKey[] = [
  'title',
  'subtitle',
  'caption',
  'venue',
  'zonedDates',
  'url',
  'photo',
  'credit',
  'language',
];
function hasControlChar(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}
const STRICT_BCP47_RE = /^[A-Za-z]{2,3}(?:-[A-Za-z]{4})?(?:-(?:[A-Za-z]{2}|[0-9]{3}))?(?:-(?:[A-Za-z0-9]{5,8}|[0-9][A-Za-z0-9]{3}))*$/;
const NAMED_IANA_TZ_RE = /^(?:UTC|GMT|Etc\/[A-Za-z0-9_+-]+|[A-Za-z_]+\/[A-Za-z0-9_+.-]+(?:\/[A-Za-z0-9_+.-]+)?)$/;
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WALL_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const ZONED_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function deepClone<T>(value: T): T {
  return structuredClone(value);
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => stableJson(v)).join(',')}]`;
  const rec = value as Record<string, unknown>;
  const keys = Object.keys(rec).filter((k) => rec[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(rec[k])}`).join(',')}}`;
}

function fnv1aHex(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function cleanString(value: unknown, maxLen: number = MEDIUM_ADAPTATION_LIMITS.maxTextChars): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function pad2(n: number): string {
  return String(Math.abs(Math.trunc(n))).padStart(2, '0');
}

function pad4(n: number): string {
  return String(Math.trunc(n)).padStart(4, '0');
}

function formatOffsetLabel(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return `UTC${sign}${pad2(hh)}:${pad2(mm)}`;
}

function readZonedDates(raw: unknown): EventZonedDatesV1 | undefined {
  if (!isRecord(raw)) return undefined;
  const start = typeof raw.start === 'string' ? raw.start : '';
  const end = typeof raw.end === 'string' ? raw.end : undefined;
  const timeZone = typeof raw.timeZone === 'string' ? raw.timeZone : undefined;
  const allDay = typeof raw.allDay === 'boolean' ? raw.allDay : undefined;
  const defaultDurationMinutes = typeof raw.defaultDurationMinutes === 'number' && Number.isFinite(raw.defaultDurationMinutes)
    ? raw.defaultDurationMinutes
    : undefined;
  const disambiguation = raw.disambiguation === 'earlier' || raw.disambiguation === 'later'
    ? raw.disambiguation
    : undefined;
  if (!start && !end && !timeZone && allDay === undefined) return undefined;
  return {
    start,
    ...(end !== undefined ? { end } : {}),
    ...(timeZone !== undefined ? { timeZone } : {}),
    ...(allDay !== undefined ? { allDay } : {}),
    ...(defaultDurationMinutes !== undefined ? { defaultDurationMinutes } : {}),
    ...(disambiguation !== undefined ? { disambiguation } : {}),
  };
}

function readPhotoRef(raw: unknown): EventPhotoRefV1 | undefined {
  if (!isRecord(raw)) return undefined;
  const assetId = typeof raw.assetId === 'string' ? raw.assetId : undefined;
  const src = typeof raw.src === 'string' ? raw.src : undefined;
  const alt = typeof raw.alt === 'string' ? raw.alt : undefined;
  const focalPoint = isRecord(raw.focalPoint)
    && typeof raw.focalPoint.x === 'number'
    && Number.isFinite(raw.focalPoint.x)
    && typeof raw.focalPoint.y === 'number'
    && Number.isFinite(raw.focalPoint.y)
    ? { x: clamp(raw.focalPoint.x, 0, 100), y: clamp(raw.focalPoint.y, 0, 100) }
    : undefined;
  if (!assetId && !src && !alt && !focalPoint) return undefined;
  return {
    ...(assetId !== undefined ? { assetId } : {}),
    ...(src !== undefined ? { src } : {}),
    ...(alt !== undefined ? { alt } : {}),
    ...(focalPoint ? { focalPoint } : {}),
  };
}

function nowRevisionIso(): string {
  return new Date().toISOString();
}

function sanitizeRevisionIso(raw: unknown): string {
  if (typeof raw === 'string' && !hasControlChar(raw)) {
    const ms = Date.parse(raw);
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  return nowRevisionIso();
}

// ── Language, RTL, and localization helpers ──────────────────────────────────

/** Determine writing direction from a BCP-47 language tag and optional text sample. */
export function detectTextDirection(language?: string, sampleText?: string): TextDirection {
  const raw = (language ?? '').trim().toLowerCase();
  if (raw) {
    if (/(?:^|[-_])(arab|hebr|syrc|thaa|nkoo)(?:$|[-_])/i.test(raw)) return 'rtl';
    const primary = raw.split(/[-_]/)[0] ?? '';
    if (RTL_LANG_PREFIXES.has(primary)) return 'rtl';
  }
  if (sampleText && RTL_CHAR_RE.test(sampleText)) return 'rtl';
  return 'ltr';
}

function normalizeLanguageTag(lang?: string): string {
  const cleaned = (lang ?? '').trim();
  return cleaned || 'en';
}

function sanitizeIcsLanguageParam(lang?: string): string {
  const cleaned = (lang ?? '').trim().replaceAll('_', '-');
  if (STRICT_BCP47_RE.test(cleaned)) return cleaned;
  return 'en';
}

function languageMatchKey(lang: string): string {
  return lang.trim().toLowerCase().replaceAll('_', '-');
}

function findTranslationForLanguage(
  source: EventStorySourceV1,
  requestedLanguage: string,
): EventStoryTranslationV1 | undefined {
  const map = source.translations;
  if (!map) return undefined;
  const reqKey = languageMatchKey(requestedLanguage);
  for (const [k, entry] of Object.entries(map)) {
    if (languageMatchKey(k) === reqKey) return entry;
  }
  const reqPrimary = reqKey.split('-')[0];
  if (!reqPrimary) return undefined;
  for (const [k, entry] of Object.entries(map)) {
    if (languageMatchKey(k).split('-')[0] === reqPrimary) return entry;
  }
  return undefined;
}

interface LocalizedStoryView {
  title: string;
  subtitle: string;
  caption: string;
  venue: string;
  credit: string;
  photo?: EventPhotoRefV1;
  translationStatus: TranslationStatusV1;
}

/** Resolve story fields for a target language, surfacing missing translations honestly. */
export function resolveLocalizedStory(
  source: EventStorySourceV1,
  targetLanguage?: string,
): LocalizedStoryView {
  const sourceLang = normalizeLanguageTag(source.language);
  const requestedLang = normalizeLanguageTag(targetLanguage ?? sourceLang);
  const sameLanguage = languageMatchKey(requestedLang) === languageMatchKey(sourceLang);

  if (sameLanguage) {
    const dir = source.direction ?? detectTextDirection(sourceLang, `${source.title} ${source.caption ?? ''}`);
    return {
      title: source.title,
      subtitle: source.subtitle ?? '',
      caption: source.caption ?? '',
      venue: source.venue ?? '',
      credit: source.credit ?? '',
      ...(source.photo ? { photo: deepClone(source.photo) } : {}),
      translationStatus: {
        requestedLanguage: requestedLang,
        resolvedLanguage: sourceLang,
        direction: dir,
        complete: true,
        missingFields: [],
        notices: [],
      },
    };
  }

  const tr = findTranslationForLanguage(source, requestedLang);
  const missingFields: TranslatableStoryField[] = [];
  const notices: string[] = [];

  const pick = (field: TranslatableStoryField, baseValue: string | undefined, translated: string | undefined): string => {
    const base = baseValue ?? '';
    if (!base.trim()) return translated?.trim() ?? '';
    if (isNonEmptyString(translated)) return translated;
    missingFields.push(field);
    notices.push(`Missing ${requestedLang} translation for ${field}; showing ${sourceLang} fallback.`);
    return base;
  };

  const title = pick('title', source.title, tr?.title);
  const subtitle = pick('subtitle', source.subtitle, tr?.subtitle);
  const caption = pick('caption', source.caption, tr?.caption);
  const venue = pick('venue', source.venue, tr?.venue);
  const credit = pick('credit', source.credit, tr?.credit);

  let photo: EventPhotoRefV1 | undefined;
  if (source.photo) {
    const alt = pick('photoAlt', source.photo.alt, tr?.photoAlt);
    photo = { ...deepClone(source.photo), ...(alt ? { alt } : {}) };
  }

  const hasAnyTranslated = Boolean(
    tr && (isNonEmptyString(tr.title) || isNonEmptyString(tr.caption) || isNonEmptyString(tr.venue)),
  );
  const resolvedLanguage = missingFields.length === 0
    ? requestedLang
    : (hasAnyTranslated ? `${requestedLang} (partial; fallback ${sourceLang})` : sourceLang);
  const direction = detectTextDirection(requestedLang, `${title} ${caption}`);

  return {
    title,
    subtitle,
    caption,
    venue,
    credit,
    ...(photo ? { photo } : {}),
    translationStatus: {
      requestedLanguage: requestedLang,
      resolvedLanguage,
      direction,
      complete: missingFields.length === 0,
      missingFields,
      notices,
    },
  };
}

// ── Calendar URL sanitization & Gregorian / DST timezone resolution ──────────

/** Validate an HTTP/HTTPS calendar URL and reject control characters (CRLF injection guard). */
export function sanitizeCalendarUrl(raw: unknown): { valid: boolean; url: string; warning?: string } {
  if (typeof raw !== 'string') return { valid: true, url: '' };
  if (hasControlChar(raw)) {
    return {
      valid: false,
      url: '',
      warning: 'Calendar URL rejected because it contains control characters or line breaks.',
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, url: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      url: '',
      warning: `Calendar URL "${trimmed}" is not a valid URL.`,
    };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      url: '',
      warning: `Calendar URL scheme "${parsed.protocol}" is not permitted; use http or https.`,
    };
  }
  const serialized = parsed.href;
  if (hasControlChar(serialized)) {
    return {
      valid: false,
      url: '',
      warning: 'Calendar URL serialization contained control characters and was rejected.',
    };
  }
  return { valid: true, url: serialized };
}

function daysInGregorianMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

function isValidGregorianDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 9999) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInGregorianMonth(year, month);
}

function addGregorianDays(year: number, month: number, day: number, deltaDays: number): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

/** True when `timeZone` is a valid named IANA timezone identifier (rejects bare numeric offsets). */
export function isValidIanaTimeZone(timeZone: string | undefined): boolean {
  if (!isNonEmptyString(timeZone)) return false;
  const tz = timeZone.trim();
  if (hasControlChar(tz)) return false;
  if (!NAMED_IANA_TZ_RE.test(tz)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

interface WallDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function partsInZone(epochMs: number, timeZone: string): WallDateParts {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(new Date(epochMs));
  const num = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type)?.value ?? '0';
    return Number.parseInt(found, 10);
  };
  const hour = num('hour');
  return {
    year: num('year'),
    month: num('month'),
    day: num('day'),
    hour: hour === 24 ? 0 : hour,
    minute: num('minute'),
    second: num('second'),
  };
}

function sameWallParts(a: WallDateParts, b: WallDateParts): boolean {
  return a.year === b.year
    && a.month === b.month
    && a.day === b.day
    && a.hour === b.hour
    && a.minute === b.minute
    && a.second === b.second;
}

function offsetMinutesAt(epochMs: number, timeZone: string): number {
  const wholeSecMs = Math.floor(epochMs / 1000) * 1000;
  const p = partsInZone(wholeSecMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - wholeSecMs) / 60_000);
}

function formatLocalIso(p: WallDateParts): string {
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

function formatIcsLocalStamp(p: WallDateParts): string {
  return `${pad4(p.year)}${pad2(p.month)}${pad2(p.day)}T${pad2(p.hour)}${pad2(p.minute)}${pad2(p.second)}`;
}

function formatIcsUtcStamp(epochMs: number): string {
  const d = new Date(epochMs);
  return `${pad4(d.getUTCFullYear())}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

function invalidZonedResult(input: string, timeZone: string, warning: string): ResolvedZonedDateTime {
  return {
    input,
    timeZone,
    valid: false,
    epochMs: Number.NaN,
    utcIso: '',
    localIso: '',
    offsetMinutes: 0,
    offsetLabel: 'UTC+00:00',
    icsLocalStamp: '',
    icsUtcStamp: '',
    dstTransition: 'none',
    warnings: [warning],
  };
}

/**
 * Resolve a wall-clock or ISO date/time string in a named IANA timezone,
 * validating Gregorian dates strictly and handling DST gaps and folds accurately.
 */
export function resolveZonedDateTime(
  input: string,
  timeZone: string,
  opts: { disambiguation?: 'earlier' | 'later' } = {},
): ResolvedZonedDateTime {
  const trimmed = input.trim();
  const tz = timeZone.trim();
  const warnings: string[] = [];

  if (!isValidIanaTimeZone(tz)) {
    return invalidZonedResult(trimmed, tz, `Unknown or unnamed IANA timezone "${tz}".`);
  }

  // Case 1: explicit offset or Z instant -> validate Gregorian components then convert.
  const zonedMatch = ZONED_ISO_RE.exec(trimmed);
  if (zonedMatch) {
    const year = Number.parseInt(zonedMatch[1]!, 10);
    const month = Number.parseInt(zonedMatch[2]!, 10);
    const day = Number.parseInt(zonedMatch[3]!, 10);
    const hour = Number.parseInt(zonedMatch[4]!, 10);
    const minute = Number.parseInt(zonedMatch[5]!, 10);
    const second = zonedMatch[6] ? Number.parseInt(zonedMatch[6], 10) : 0;
    if (!isValidGregorianDate(year, month, day) || hour > 23 || minute > 59 || second > 59) {
      return invalidZonedResult(trimmed, tz, `Invalid calendar date or time in "${trimmed}".`);
    }
    const epochMs = Date.parse(trimmed);
    if (Number.isNaN(epochMs)) {
      return invalidZonedResult(trimmed, tz, `Invalid zoned timestamp "${trimmed}".`);
    }
    const localParts = partsInZone(epochMs, tz);
    const offsetMinutes = offsetMinutesAt(epochMs, tz);
    return {
      input: trimmed,
      timeZone: tz,
      valid: true,
      epochMs,
      utcIso: new Date(epochMs).toISOString(),
      localIso: formatLocalIso(localParts),
      offsetMinutes,
      offsetLabel: formatOffsetLabel(offsetMinutes),
      icsLocalStamp: formatIcsLocalStamp(localParts),
      icsUtcStamp: formatIcsUtcStamp(epochMs),
      dstTransition: 'none',
      warnings,
    };
  }

  // Case 2: wall-clock local time in `timeZone`.
  const match = WALL_ISO_RE.exec(trimmed);
  if (!match) {
    return invalidZonedResult(trimmed, tz, `Unrecognized date/time format "${trimmed}".`);
  }

  const target: WallDateParts = {
    year: Number.parseInt(match[1]!, 10),
    month: Number.parseInt(match[2]!, 10),
    day: Number.parseInt(match[3]!, 10),
    hour: match[4] ? Number.parseInt(match[4], 10) : 0,
    minute: match[5] ? Number.parseInt(match[5], 10) : 0,
    second: match[6] ? Number.parseInt(match[6], 10) : 0,
  };

  if (
    !isValidGregorianDate(target.year, target.month, target.day)
    || target.hour > 23 || target.minute > 59 || target.second > 59
  ) {
    return invalidZonedResult(trimmed, tz, `Invalid Gregorian calendar date or time in "${trimmed}".`);
  }

  const targetAsUtc = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute, target.second);
  const offBefore = offsetMinutesAt(targetAsUtc - 18 * 3600_000, tz);
  const offAfter = offsetMinutesAt(targetAsUtc + 18 * 3600_000, tz);

  const candEarlier = targetAsUtc - offBefore * 60_000;
  const candLater = targetAsUtc - offAfter * 60_000;

  const matchEarlier = sameWallParts(partsInZone(candEarlier, tz), target);
  const matchLater = sameWallParts(partsInZone(candLater, tz), target);

  let resolvedMs: number;
  let dstTransition: 'none' | 'gap' | 'fold' = 'none';
  let ambiguousOffsets: readonly [number, number] | undefined;

  if (matchEarlier && matchLater && candEarlier !== candLater) {
    const firstMs = Math.min(candEarlier, candLater);
    const secondMs = Math.max(candEarlier, candLater);
    resolvedMs = opts.disambiguation === 'later' ? secondMs : firstMs;
    dstTransition = 'fold';
    const firstOff = offsetMinutesAt(firstMs, tz);
    const secondOff = offsetMinutesAt(secondMs, tz);
    ambiguousOffsets = [firstOff, secondOff];
    warnings.push(
      `Local time ${formatLocalIso(target)} occurs twice in ${tz} during daylight-saving fall-back (${formatOffsetLabel(firstOff)} and ${formatOffsetLabel(secondOff)}); using the ${opts.disambiguation === 'later' ? 'second' : 'first'} occurrence.`,
    );
  } else if (matchEarlier) {
    resolvedMs = candEarlier;
  } else if (matchLater) {
    resolvedMs = candLater;
  } else {
    resolvedMs = candEarlier;
    dstTransition = 'gap';
    const shifted = partsInZone(resolvedMs, tz);
    warnings.push(
      `Local time ${formatLocalIso(target)} does not exist in ${tz} due to a daylight-saving spring-forward gap; adjusted to ${formatLocalIso(shifted)}.`,
    );
  }

  const resolvedParts = partsInZone(resolvedMs, tz);
  const offsetMinutes = offsetMinutesAt(resolvedMs, tz);

  return {
    input: trimmed,
    timeZone: tz,
    valid: true,
    epochMs: resolvedMs,
    utcIso: new Date(resolvedMs).toISOString(),
    localIso: formatLocalIso(resolvedParts),
    offsetMinutes,
    offsetLabel: formatOffsetLabel(offsetMinutes),
    icsLocalStamp: formatIcsLocalStamp(resolvedParts),
    icsUtcStamp: formatIcsUtcStamp(resolvedMs),
    dstTransition,
    ...(ambiguousOffsets ? { ambiguousOffsets } : {}),
    warnings,
  };
}

/** Resolve an event's zoned start and end range, including all-day events and DST crossings. */
export function resolveEventDateRange(
  zonedDates?: EventZonedDatesV1,
  fallbackDurationMinutes = 60,
): ResolvedEventDateRange {
  if (!zonedDates || !isNonEmptyString(zonedDates.start)) {
    return {
      valid: false,
      ...(zonedDates?.timeZone ? { timeZone: zonedDates.timeZone } : {}),
      crossesDstTransition: false,
      offsetShiftMinutes: 0,
      warnings: [],
    };
  }

  // All-day event path: RFC-5545 VALUE=DATE with exclusive end date.
  const startDateOnly = DATE_ONLY_RE.exec(zonedDates.start.trim());
  if (zonedDates.allDay === true || (startDateOnly && zonedDates.allDay !== false && !zonedDates.timeZone)) {
    if (!startDateOnly) {
      return {
        valid: false,
        allDay: true,
        crossesDstTransition: false,
        offsetShiftMinutes: 0,
        warnings: [`All-day start "${zonedDates.start}" must use YYYY-MM-DD format.`],
      };
    }
    const sy = Number.parseInt(startDateOnly[1]!, 10);
    const sm = Number.parseInt(startDateOnly[2]!, 10);
    const sd = Number.parseInt(startDateOnly[3]!, 10);
    if (!isValidGregorianDate(sy, sm, sd)) {
      return {
        valid: false,
        allDay: true,
        crossesDstTransition: false,
        offsetShiftMinutes: 0,
        warnings: [`Invalid all-day start date "${zonedDates.start}".`],
      };
    }
    let endExcl = addGregorianDays(sy, sm, sd, 1);
    if (isNonEmptyString(zonedDates.end)) {
      const endDateOnly = DATE_ONLY_RE.exec(zonedDates.end.trim());
      if (!endDateOnly) {
        return {
          valid: false,
          allDay: true,
          crossesDstTransition: false,
          offsetShiftMinutes: 0,
          warnings: [`All-day end "${zonedDates.end}" must use YYYY-MM-DD format.`],
        };
      }
      const ey = Number.parseInt(endDateOnly[1]!, 10);
      const em = Number.parseInt(endDateOnly[2]!, 10);
      const ed = Number.parseInt(endDateOnly[3]!, 10);
      if (!isValidGregorianDate(ey, em, ed)) {
        return {
          valid: false,
          allDay: true,
          crossesDstTransition: false,
          offsetShiftMinutes: 0,
          warnings: [`Invalid all-day end date "${zonedDates.end}".`],
        };
      }
      const startMs = Date.UTC(sy, sm - 1, sd);
      const endMs = Date.UTC(ey, em - 1, ed);
      if (endMs < startMs) {
        return {
          valid: false,
          allDay: true,
          crossesDstTransition: false,
          offsetShiftMinutes: 0,
          warnings: ['All-day end date is earlier than start date.'],
        };
      }
      // Treat inclusive YYYY-MM-DD end date by adding 1 day for RFC-5545 exclusive DTEND.
      endExcl = addGregorianDays(ey, em, ed, 1);
    }
    const startStr = `${pad4(sy)}-${pad2(sm)}-${pad2(sd)}`;
    const endExclStr = `${pad4(endExcl.year)}-${pad2(endExcl.month)}-${pad2(endExcl.day)}`;
    const days = Math.round(
      (Date.UTC(endExcl.year, endExcl.month - 1, endExcl.day) - Date.UTC(sy, sm - 1, sd)) / 86_400_000,
    );
    return {
      valid: true,
      allDay: true,
      ...(zonedDates.timeZone ? { timeZone: zonedDates.timeZone.trim() } : {}),
      startDate: startStr,
      endDateExclusive: endExclStr,
      durationMinutes: days * 1440,
      crossesDstTransition: false,
      offsetShiftMinutes: 0,
      warnings: [],
    };
  }

  if (!isNonEmptyString(zonedDates.timeZone)) {
    return {
      valid: false,
      crossesDstTransition: false,
      offsetShiftMinutes: 0,
      warnings: [],
    };
  }

  const tz = zonedDates.timeZone.trim();
  const start = resolveZonedDateTime(zonedDates.start, tz, {
    disambiguation: zonedDates.disambiguation,
  });
  if (!start.valid) {
    return {
      valid: false,
      timeZone: tz,
      start,
      crossesDstTransition: false,
      offsetShiftMinutes: 0,
      warnings: [...start.warnings],
    };
  }

  let end: ResolvedZonedDateTime;
  const warnings = [...start.warnings];

  if (isNonEmptyString(zonedDates.end)) {
    end = resolveZonedDateTime(zonedDates.end, tz, {
      disambiguation: zonedDates.disambiguation,
    });
    warnings.push(...end.warnings);
    if (!end.valid) {
      return {
        valid: false,
        timeZone: tz,
        start,
        end,
        crossesDstTransition: false,
        offsetShiftMinutes: 0,
        warnings,
      };
    }
  } else {
    const rawDur = zonedDates.defaultDurationMinutes ?? fallbackDurationMinutes;
    if (typeof rawDur !== 'number' || !Number.isFinite(rawDur) || rawDur <= 0) {
      return {
        valid: false,
        timeZone: tz,
        start,
        crossesDstTransition: false,
        offsetShiftMinutes: 0,
        warnings: [...warnings, 'Default event duration must be a finite positive number of minutes.'],
      };
    }
    const durMin = clamp(Math.round(rawDur), MEDIUM_ADAPTATION_LIMITS.minDurationMinutes, MEDIUM_ADAPTATION_LIMITS.maxDurationMinutes);
    const endMs = start.epochMs + durMin * 60_000;
    end = resolveZonedDateTime(new Date(endMs).toISOString(), tz);
  }

  if (end.epochMs <= start.epochMs) {
    warnings.push(
      end.epochMs === start.epochMs
        ? 'Event end time must be later than start time (duration must be positive).'
        : 'Event end time is earlier than start time.',
    );
    return {
      valid: false,
      timeZone: tz,
      start,
      end,
      crossesDstTransition: start.offsetMinutes !== end.offsetMinutes,
      offsetShiftMinutes: end.offsetMinutes - start.offsetMinutes,
      warnings,
    };
  }

  const durationMinutes = Math.round((end.epochMs - start.epochMs) / 60_000);
  const offsetShiftMinutes = end.offsetMinutes - start.offsetMinutes;
  const crossesDstTransition = offsetShiftMinutes !== 0;

  if (crossesDstTransition) {
    warnings.push(
      `Event spans a daylight-saving transition in ${tz} (${start.offsetLabel} to ${end.offsetLabel}; real duration ${durationMinutes} min).`,
    );
  }

  return {
    valid: true,
    allDay: false,
    timeZone: tz,
    start,
    end,
    durationMinutes,
    crossesDstTransition,
    offsetShiftMinutes,
    warnings,
  };
}

// ── Plan 426 protection extraction & strict precedence ───────────────────────

/**
 * Derive protected field policies from Plan 426 What Stays constraints so
 * cross-medium propagation never mutates protected copy silently.
 */
export function extractProtectedFieldsFromConstraints(
  constraints: ConstraintSetV1,
  objectFieldMap: Readonly<Record<string, StoryFieldKey | string>>,
  boxes?: readonly ConstrainedObject[],
  textDocument?: unknown,
): ProtectedFieldPolicyV1[] {
  const byId = new Map<string, ConstrainedObject>();
  for (const box of boxes ?? []) {
    if (box?.id) byId.set(box.id, box);
  }

  const out: ProtectedFieldPolicyV1[] = [];
  for (const c of constraints.constraints) {
    const mappedField = objectFieldMap[c.objectId];
    if (!mappedField) continue;
    const box = byId.get(c.objectId);
    const expectedText = c.expected?.text ?? (box ? extractObjectText(box, textDocument) : undefined);
    out.push({
      field: mappedField,
      constraintId: c.id,
      kind: c.kind,
      tier: c.tier,
      objectId: c.objectId,
      ...(expectedText !== undefined ? { expectedText } : {}),
      ...(c.authority ? { authority: deepClone(c.authority) } : {}),
      ...(c.label ? { label: c.label } : {}),
    });
  }
  return out;
}

/** Collect Plan 426 constraints directly from Design boxes and inherited rules. */
export function protectedFieldsFromBoxes(
  boxes: readonly ConstrainedObject[],
  objectFieldMap: Readonly<Record<string, StoryFieldKey | string>>,
  inheritedRequired: readonly ProtectionConstraintV1[] = [],
  textDocument?: unknown,
): ProtectedFieldPolicyV1[] {
  const set = collectDocumentConstraints(boxes, inheritedRequired);
  return extractProtectedFieldsFromConstraints(set, objectFieldMap, boxes, textDocument);
}

function policyPrecedenceRank(p: ProtectedFieldPolicyV1): number {
  const tierRank = p.tier === 'required' ? 0 : 10;
  const kindRank = p.kind === 'words' ? 0 : 5;
  return tierRank + kindRank;
}

function collectAllEffectivePolicies(
  source: EventStorySourceV1,
  dest: Pick<AdaptedDestinationV1, 'protectedFields' | 'protectedPolicies' | 'releasedPersonalProtections'>,
): ProtectedFieldPolicyV1[] {
  const released = new Set(dest.releasedPersonalProtections ?? []);
  const combined: ProtectedFieldPolicyV1[] = [];
  const seen = new Set<string>();
  const push = (p: ProtectedFieldPolicyV1): void => {
    if (p.tier === 'personal' && released.has(p.constraintId)) return;
    const key = `${p.tier}\0${p.kind}\0${p.field}\0${p.constraintId}`;
    if (seen.has(key)) return;
    seen.add(key);
    combined.push(deepClone(p));
  };

  for (const p of source.protections ?? []) push(p);
  for (const p of dest.protectedPolicies ?? []) push(p);
  for (const p of Object.values(dest.protectedFields ?? {})) push(p);

  combined.sort((a, b) =>
    (policyPrecedenceRank(a) - policyPrecedenceRank(b))
    || a.field.localeCompare(b.field)
    || a.constraintId.localeCompare(b.constraintId),
  );
  return combined;
}

/**
 * Find the highest-precedence `words` protection covering a mapped field.
 * Required words rules strictly outrank personal words rules and can never be
 * masked by later geometry constraints or target-input keys.
 */
function findWordsProtection(
  policies: readonly ProtectedFieldPolicyV1[],
  targetInput: string,
  sourceField?: StoryFieldKey,
): ProtectedFieldPolicyV1 | undefined {
  let best: ProtectedFieldPolicyV1 | undefined;
  for (const p of policies) {
    if (p.kind !== 'words') continue;
    if (p.field !== targetInput && (!sourceField || p.field !== sourceField)) continue;
    if (!best || policyPrecedenceRank(p) < policyPrecedenceRank(best)) {
      best = p;
    }
  }
  return best;
}

function summarizeProtectedFieldsMap(policies: readonly ProtectedFieldPolicyV1[]): Record<string, ProtectedFieldPolicyV1> {
  const map: Record<string, ProtectedFieldPolicyV1> = {};
  for (const p of policies) {
    const existing = map[p.field];
    if (!existing || policyPrecedenceRank(p) < policyPrecedenceRank(existing)) {
      map[p.field] = deepClone(p);
    }
  }
  return map;
}

// ── Medium defaults & field mappings ─────────────────────────────────────────

/** Default field mappings per built-in medium kind. */
export function defaultFieldMappingsForMedium(
  medium: MediumKind,
  options?: Record<string, unknown>,
): FieldMappingEntryV1[] {
  switch (medium) {
    case 'print':
      return [
        { targetInput: 'title', sourceField: 'title', label: 'Headline', required: true },
        { targetInput: 'subtitle', sourceField: 'subtitle', label: 'Subheading' },
        { targetInput: 'caption', sourceField: 'caption', label: 'Body copy' },
        { targetInput: 'venue', sourceField: 'venue', label: 'Venue' },
        { targetInput: 'dateSummary', sourceField: 'zonedDates', label: 'Event date' },
        { targetInput: 'url', sourceField: 'url', label: 'Registration link / QR' },
        { targetInput: 'photo', sourceField: 'photo', label: 'Hero photo' },
        { targetInput: 'credit', sourceField: 'credit', label: 'Photo credit' },
        { targetInput: 'language', sourceField: 'language', label: 'Language' },
      ];
    case 'phone-story': {
      const mappings: FieldMappingEntryV1[] = [
        { targetInput: 'title', sourceField: 'title', label: 'Story headline', required: true },
        { targetInput: 'caption', sourceField: 'caption', label: 'Story caption' },
        { targetInput: 'venue', sourceField: 'venue', label: 'Venue tag' },
        { targetInput: 'dateSummary', sourceField: 'zonedDates', label: 'Date label' },
        { targetInput: 'url', sourceField: 'url', label: 'Link sticker URL' },
        { targetInput: 'photo', sourceField: 'photo', label: 'Background photo' },
        { targetInput: 'language', sourceField: 'language', label: 'Language' },
      ];
      if (options?.includeCredit === true) {
        mappings.push({ targetInput: 'credit', sourceField: 'credit', label: 'Photo credit' });
      }
      return mappings;
    }
    case 'calendar':
      return [
        { targetInput: 'summary', sourceField: 'title', label: 'Event title', required: true },
        { targetInput: 'description', sourceField: 'caption', label: 'Event description' },
        { targetInput: 'location', sourceField: 'venue', label: 'Location / venue' },
        { targetInput: 'zonedDates', sourceField: 'zonedDates', label: 'Date, time & timezone', required: true },
        { targetInput: 'url', sourceField: 'url', label: 'Event URL' },
        { targetInput: 'language', sourceField: 'language', label: 'Language' },
      ];
    case 'spoken-summary':
      return [
        { targetInput: 'title', sourceField: 'title', label: 'Spoken title', required: true },
        { targetInput: 'subtitle', sourceField: 'subtitle', label: 'Spoken subheading' },
        { targetInput: 'caption', sourceField: 'caption', label: 'Summary text' },
        { targetInput: 'venue', sourceField: 'venue', label: 'Venue' },
        { targetInput: 'dateSummary', sourceField: 'zonedDates', label: 'Date & time' },
        { targetInput: 'photo', sourceField: 'photo', label: 'Visual description' },
        { targetInput: 'credit', sourceField: 'credit', label: 'Photo credit' },
        { targetInput: 'language', sourceField: 'language', label: 'Spoken language' },
      ];
    default:
      return [];
  }
}

function defaultLabelForMedium(medium: MediumKind): string {
  switch (medium) {
    case 'print':
      return 'Print piece';
    case 'phone-story':
      return 'Phone vertical story';
    case 'calendar':
      return 'Calendar invitation';
    case 'spoken-summary':
      return 'Spoken summary & transcript';
    default:
      return `Custom medium (${medium})`;
  }
}

function defaultEngineKindForMedium(medium: MediumKind): DestinationEngineKind {
  if (medium === 'calendar' || medium === 'spoken-summary') return 'engine-native';
  return 'catalog-tool';
}

function defaultToolIdForMedium(medium: MediumKind): string {
  switch (medium) {
    case 'print':
      return 'design';
    case 'phone-story':
      return 'design';
    case 'calendar':
      return 'engine:calendar-ics';
    case 'spoken-summary':
      return 'engine:spoken-summary';
    default:
      return `medium-${medium}`;
  }
}

function defaultTemplateVersionForMedium(medium: MediumKind, toolId: string): string {
  if (toolId === 'design') return DEFAULT_DESIGN_TEMPLATE_VERSION;
  if (medium === 'calendar' || medium === 'spoken-summary') return '1.0.0';
  return '1.0.0';
}

// ── Grapheme-safe wrapping & medium adaptation engines ───────────────────────

function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const te = new TextEncoder();
  if (te.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let curBytes = 0;
  const limit = () => (parts.length === 0 ? 75 : 74);
  for (const ch of line) {
    const chLen = te.encode(ch).length;
    if (curBytes + chLen > limit() && cur.length > 0) {
      parts.push(parts.length === 0 ? cur : ` ${cur}`);
      cur = ch;
      curBytes = chLen;
    } else {
      cur += ch;
      curBytes += chLen;
    }
  }
  if (cur.length > 0) parts.push(parts.length === 0 ? cur : ` ${cur}`);
  return parts.join('\r\n');
}

function segmentGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Wrap text into lines without splitting Unicode grapheme clusters (emoji,
 * combining marks) and always breaking unbroken long tokens (e.g. URLs).
 */
export function wrapTextLines(text: string, maxGraphemesPerLine: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const limit = Math.max(8, Math.floor(maxGraphemesPerLine));
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  let curLen = 0;

  const pushLongWord = (word: string): void => {
    const clusters = segmentGraphemes(word);
    for (let i = 0; i < clusters.length; i += limit) {
      const chunk = clusters.slice(i, i + limit).join('');
      if (i + limit < clusters.length) {
        lines.push(chunk);
      } else {
        cur = chunk;
        curLen = Math.min(limit, clusters.length - i);
      }
    }
  };

  for (const word of words) {
    const wordLen = segmentGraphemes(word).length;
    if (!cur) {
      if (wordLen <= limit) {
        cur = word;
        curLen = wordLen;
      } else {
        pushLongWord(word);
      }
      continue;
    }
    if (curLen + 1 + wordLen <= limit) {
      cur = `${cur} ${word}`;
      curLen += 1 + wordLen;
    } else {
      lines.push(cur);
      cur = '';
      curLen = 0;
      if (wordLen <= limit) {
        cur = word;
        curLen = wordLen;
      } else {
        pushLongWord(word);
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function countWords(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function formatHumanDateSummary(zonedDates: EventZonedDatesV1 | undefined): string {
  if (!zonedDates || !isNonEmptyString(zonedDates.start)) return '';
  const range = resolveEventDateRange(zonedDates);
  if (range.valid && range.allDay && range.startDate) {
    return `${range.startDate} (all day)`;
  }
  if (range.valid && range.start) {
    const startDate = range.start.localIso.slice(0, 10);
    const startTime = range.start.localIso.slice(11, 16);
    const endPart = range.end
      ? (range.end.localIso.slice(0, 10) === startDate
        ? `-${range.end.localIso.slice(11, 16)}`
        : ` to ${range.end.localIso.slice(0, 10)} ${range.end.localIso.slice(11, 16)}`)
      : '';
    return `${startDate} ${startTime}${endPart} (${range.start.timeZone}, ${range.start.offsetLabel})`;
  }
  return zonedDates.end ? `${zonedDates.start} to ${zonedDates.end}` : zonedDates.start;
}

function readPrintOptions(raw?: Record<string, unknown>): Required<PrintMediumOptions> {
  const unit: 'mm' | 'in' = raw?.unit === 'in' ? 'in' : 'mm';
  const defaultW = unit === 'in' ? 8.5 : 210;
  const defaultH = unit === 'in' ? 11 : 297;
  const defaultBleed = unit === 'in' ? 0.125 : 3;
  const defaultSafe = unit === 'in' ? 0.5 : 12;
  const num = (v: unknown, fb: number): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fb);
  return {
    unit,
    trimWidth: num(raw?.trimWidth, defaultW),
    trimHeight: num(raw?.trimHeight, defaultH),
    bleed: typeof raw?.bleed === 'number' && Number.isFinite(raw.bleed) && raw.bleed >= 0 ? raw.bleed : defaultBleed,
    safeMargin: typeof raw?.safeMargin === 'number' && Number.isFinite(raw.safeMargin) && raw.safeMargin >= 0 ? raw.safeMargin : defaultSafe,
    dpi: Math.round(clamp(num(raw?.dpi, 300), 150, 1200)),
    colorSpace: raw?.colorSpace === 'srgb' ? 'srgb' : 'cmyk',
    format: raw?.format === 'pdf' ? 'pdf' : 'pdf-cmyk',
    cropMarks: raw?.cropMarks !== false,
    paperLabel: isNonEmptyString(raw?.paperLabel) ? raw.paperLabel.trim() : (unit === 'in' ? 'US Letter' : 'A4'),
  };
}

function adaptPrintMedium(
  values: Record<string, unknown>,
  translationStatus: TranslationStatusV1,
  rawOptions?: Record<string, unknown>,
): { output: PrintAdaptationOutput; missingPrompts: MissingDataPromptV1[] } {
  const opts = readPrintOptions(rawOptions);
  const fullWidth = Number((opts.trimWidth + opts.bleed * 2).toFixed(3));
  const fullHeight = Number((opts.trimHeight + opts.bleed * 2).toFixed(3));
  const inchesW = opts.unit === 'in' ? fullWidth : fullWidth / 25.4;
  const inchesH = opts.unit === 'in' ? fullHeight : fullHeight / 25.4;
  const pixelWidth = Math.round(inchesW * opts.dpi);
  const pixelHeight = Math.round(inchesH * opts.dpi);

  const safeW = Math.max(0, Number((opts.trimWidth - opts.safeMargin * 2).toFixed(3)));
  const safeH = Math.max(0, Number((opts.trimHeight - opts.safeMargin * 2).toFixed(3)));

  const title = cleanString(values.title);
  const subtitle = cleanString(values.subtitle);
  const caption = cleanString(values.caption);
  const venue = cleanString(values.venue);
  const dateSummary = typeof values.dateSummary === 'string'
    ? values.dateSummary
    : formatHumanDateSummary(readZonedDates(values.dateSummary));
  const url = cleanString(values.url);
  const credit = cleanString(values.credit);
  const photo = readPhotoRef(values.photo);

  const missingPrompts: MissingDataPromptV1[] = [];
  if (!title.trim()) {
    missingPrompts.push({
      destinationId: '',
      field: 'title',
      sourceField: 'title',
      label: 'Print headline',
      reason: 'Print piece needs a headline for the cover hierarchy.',
      severity: 'required',
      inputKind: 'text',
    });
  }

  return {
    output: {
      kind: 'print',
      unit: opts.unit,
      paperLabel: opts.paperLabel,
      trimWidth: opts.trimWidth,
      trimHeight: opts.trimHeight,
      bleed: opts.bleed,
      safeMargin: opts.safeMargin,
      fullWidth,
      fullHeight,
      safeArea: {
        x: opts.safeMargin,
        y: opts.safeMargin,
        width: safeW,
        height: safeH,
      },
      dpi: opts.dpi,
      pixelWidth,
      pixelHeight,
      colorSpace: opts.colorSpace,
      format: opts.format,
      cropMarks: opts.cropMarks,
      direction: translationStatus.direction,
      language: translationStatus.requestedLanguage,
      referenceProof: {
        units: opts.unit,
        semantics: `${opts.paperLabel} trim (${opts.trimWidth}x${opts.trimHeight} ${opts.unit}) with ${opts.bleed} ${opts.unit} bleed and ${opts.safeMargin} ${opts.unit} safe margin`,
        deviceConstraints: [
          `${opts.dpi} DPI print raster floor`,
          `${opts.colorSpace.toUpperCase()} output separation`,
          opts.cropMarks ? 'Trim and bleed marks enabled' : 'Trim marks disabled',
        ],
        proofTarget: `${opts.format}@${opts.dpi}dpi`,
      },
      fields: {
        title,
        subtitle,
        caption,
        venue,
        dateSummary,
        url,
        credit,
        ...(photo ? { photo } : {}),
      },
    },
    missingPrompts,
  };
}

function adaptPhoneStoryMedium(
  values: Record<string, unknown>,
  translationStatus: TranslationStatusV1,
  rawOptions?: Record<string, unknown>,
): { output: PhoneStoryAdaptationOutput; missingPrompts: MissingDataPromptV1[] } {
  const num = (v: unknown, fb: number): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fb);
  const warnings: string[] = [];
  const width = Math.round(clamp(num(rawOptions?.width, 1080), 360, 2160));
  const expectedHeight = Math.round((width * 16) / 9);
  const requestedHeight = rawOptions?.height !== undefined ? Math.round(num(rawOptions.height, expectedHeight)) : expectedHeight;
  let height = expectedHeight;
  if (Math.abs(requestedHeight - expectedHeight) > 2) {
    warnings.push(`Adjusted story height from ${requestedHeight}px to ${expectedHeight}px to enforce the 9:16 vertical aspect ratio.`);
  } else {
    height = requestedHeight;
  }

  const safeTopPx = Math.round(clamp(num(rawOptions?.safeTopPx, Math.round(height * 0.13)), 0, Math.floor(height * 0.35)));
  const safeBottomPx = Math.round(clamp(num(rawOptions?.safeBottomPx, Math.round(height * 0.177)), 0, Math.floor(height * 0.35)));
  const safeSidePx = Math.round(clamp(num(rawOptions?.safeSidePx, Math.round(width * 0.067)), 0, Math.floor(width * 0.25)));
  const maxCharsPerLine = Math.round(clamp(num(rawOptions?.maxCharsPerLine, 26), 12, 48));
  const wordsPerSecond = clamp(num(rawOptions?.wordsPerSecond, 2.8), 1.5, 5);

  const title = cleanString(values.title);
  const caption = cleanString(values.caption);
  const venue = cleanString(values.venue);
  const dateSummary = typeof values.dateSummary === 'string'
    ? values.dateSummary
    : formatHumanDateSummary(readZonedDates(values.dateSummary));
  const url = cleanString(values.url);
  const photo = readPhotoRef(values.photo);
  const credit = isNonEmptyString(values.credit) ? values.credit : undefined;

  const contentWidth = Math.max(120, width - safeSidePx * 2);
  const contentHeight = Math.max(200, height - safeTopPx - safeBottomPx);

  const rawHeadlineLines = wrapTextLines(title, Math.max(12, Math.floor(maxCharsPerLine * 0.72)));
  const captionLines = wrapTextLines(caption, maxCharsPerLine);

  // Fit headline inside at most 42% of safe vertical height; scale font down or paginate excess headline lines into body.
  const maxHeadlineHeight = Math.floor(contentHeight * 0.42);
  let headlineFontPx = rawHeadlineLines.length <= 2 ? 76 : rawHeadlineLines.length <= 4 ? 60 : 48;
  while (headlineFontPx > 32 && rawHeadlineLines.length * headlineFontPx * 1.2 > maxHeadlineHeight) {
    headlineFontPx -= 4;
  }
  const maxHeadlineLines = Math.max(1, Math.floor(maxHeadlineHeight / (headlineFontPx * 1.2)));
  const headlineLines = rawHeadlineLines.slice(0, maxHeadlineLines);
  const overflowHeadlineLines = rawHeadlineLines.slice(maxHeadlineLines);
  const allBodyLines = [...overflowHeadlineLines, ...captionLines];

  const bodyFontPx = allBodyLines.length <= 4 ? 42 : 34;
  const headlineBlockPx = headlineLines.length * headlineFontPx * 1.2 + 32;
  const metaBlockPx = (venue ? 52 : 0) + (dateSummary ? 44 : 0) + (url ? 44 : 0) + 48;
  const usableBodyHeight = Math.max(bodyFontPx * 1.35 * 2, contentHeight - headlineBlockPx - metaBlockPx);
  const maxBodyLinesPerSlide = Math.max(2, Math.min(6, Math.floor(usableBodyHeight / (bodyFontPx * 1.35))));

  const slides: StorySlideFrame[] = [];
  if (allBodyLines.length <= maxBodyLinesPerSlide) {
    const words = countWords(`${title} ${caption} ${venue}`);
    const durationSeconds = Number(clamp(Math.ceil(words / wordsPerSecond) + 2, 5, 15).toFixed(1));
    slides.push({
      index: 0,
      heading: headlineLines.join(' '),
      headingLines: headlineLines,
      lines: allBodyLines,
      durationSeconds,
    });
  } else {
    for (let i = 0; i < allBodyLines.length; i += maxBodyLinesPerSlide) {
      const chunk = allBodyLines.slice(i, i + maxBodyLinesPerSlide);
      const slideHeading = i === 0 ? headlineLines.join(' ') : `${headlineLines[0] ?? title} (${slides.length + 1})`;
      const slideHeadLines = i === 0 ? headlineLines : wrapTextLines(slideHeading, Math.max(12, Math.floor(maxCharsPerLine * 0.8))).slice(0, 2);
      const words = countWords(`${slideHeading} ${chunk.join(' ')}`);
      const durationSeconds = Number(clamp(Math.ceil(words / wordsPerSecond) + 2, 5, 12).toFixed(1));
      slides.push({
        index: slides.length,
        heading: slideHeading,
        headingLines: slideHeadLines,
        lines: chunk,
        durationSeconds,
      });
    }
  }

  const totalDurationSeconds = Number(
    slides.reduce((sum, s) => sum + s.durationSeconds, 0).toFixed(1),
  );
  const fitsSafeBounds = slides.every(
    (s) => s.headingLines.length * headlineFontPx * 1.2 + s.lines.length * bodyFontPx * 1.35 + metaBlockPx <= contentHeight + 48,
  );

  const missingPrompts: MissingDataPromptV1[] = [];
  if (!title.trim()) {
    missingPrompts.push({
      destinationId: '',
      field: 'title',
      sourceField: 'title',
      label: 'Story headline',
      reason: 'Phone vertical story needs a short headline.',
      severity: 'required',
      inputKind: 'text',
    });
  }

  return {
    output: {
      kind: 'phone-story',
      aspectRatio: '9:16',
      width,
      height,
      unit: 'px',
      safeAreas: { topPx: safeTopPx, bottomPx: safeBottomPx, sidePx: safeSidePx },
      contentBounds: {
        x: safeSidePx,
        y: safeTopPx,
        width: contentWidth,
        height: contentHeight,
      },
      direction: translationStatus.direction,
      textAlign: translationStatus.direction === 'rtl' ? 'right' : 'left',
      language: translationStatus.requestedLanguage,
      reflow: {
        headlineLines,
        captionLines,
        headlineFontPx,
        bodyFontPx,
        fitsSafeBounds,
        slides,
      },
      pacing: {
        totalDurationSeconds,
        slideCount: slides.length,
        wordsPerSecond,
        reducedMotionFallback: 'static-frames',
      },
      warnings,
      fields: {
        title,
        caption,
        venue,
        dateSummary,
        url,
        ...(photo ? { photo } : {}),
        ...(credit ? { credit } : {}),
      },
    },
    missingPrompts,
  };
}

function adaptCalendarMedium(
  eventId: string,
  revision: number,
  revisionTimestampIso: string,
  values: Record<string, unknown>,
  translationStatus: TranslationStatusV1,
  rawOptions?: Record<string, unknown>,
): { output: CalendarAdaptationOutput; missingPrompts: MissingDataPromptV1[] } {
  const defaultDur = typeof rawOptions?.defaultDurationMinutes === 'number'
    && Number.isFinite(rawOptions.defaultDurationMinutes)
    && rawOptions.defaultDurationMinutes >= MEDIUM_ADAPTATION_LIMITS.minDurationMinutes
    ? clamp(rawOptions.defaultDurationMinutes, MEDIUM_ADAPTATION_LIMITS.minDurationMinutes, MEDIUM_ADAPTATION_LIMITS.maxDurationMinutes)
    : 60;
  const prodId = isNonEmptyString(rawOptions?.prodId) && !hasControlChar(rawOptions.prodId)
    ? rawOptions.prodId.trim()
    : '-//Lolly//Medium Adaptation 1.0//EN';

  const summary = cleanString(values.summary ?? values.title);
  const description = cleanString(values.description ?? values.caption);
  const location = cleanString(values.location ?? values.venue);
  const rawUrl = cleanString(values.url);
  const urlCheck = sanitizeCalendarUrl(rawUrl);
  const rawDates = readZonedDates(values.zonedDates);
  const warnings: string[] = [];
  if (urlCheck.warning) warnings.push(urlCheck.warning);

  const missingPrompts: MissingDataPromptV1[] = [];
  if (!summary.trim()) {
    missingPrompts.push({
      destinationId: '',
      field: 'summary',
      sourceField: 'title',
      label: 'Calendar event title',
      reason: 'Calendar invitation needs an event title (SUMMARY).',
      severity: 'required',
      inputKind: 'text',
    });
  }
  if (!rawDates || !isNonEmptyString(rawDates.start)) {
    missingPrompts.push({
      destinationId: '',
      field: 'zonedDates.start',
      sourceField: 'zonedDates',
      label: 'Start date and time',
      reason: 'Calendar invitation requires a structured start date and time.',
      severity: 'required',
      inputKind: 'datetime',
    });
  }
  const isAllDayRequest = rawDates?.allDay === true;
  if (!isAllDayRequest) {
    if (!rawDates || !isNonEmptyString(rawDates.timeZone)) {
      missingPrompts.push({
        destinationId: '',
        field: 'zonedDates.timeZone',
        sourceField: 'zonedDates',
        label: 'IANA timezone',
        reason: 'Calendar invitation requires a named IANA timezone (for example Europe/Berlin) so attendees get the right local time across daylight-saving changes.',
        severity: 'required',
        inputKind: 'timezone',
      });
    } else if (!isValidIanaTimeZone(rawDates.timeZone)) {
      missingPrompts.push({
        destinationId: '',
        field: 'zonedDates.timeZone',
        sourceField: 'zonedDates',
        label: 'Valid IANA timezone',
        reason: `Timezone "${rawDates.timeZone}" is not a valid named IANA timezone identifier.`,
        severity: 'required',
        inputKind: 'timezone',
      });
    }
  }

  const resolvedRange = resolveEventDateRange(rawDates, defaultDur);
  warnings.push(...resolvedRange.warnings);

  const readyForIcs = Boolean(
    summary.trim()
    && resolvedRange.valid
    && (resolvedRange.allDay ? Boolean(resolvedRange.startDate && resolvedRange.endDateExclusive) : Boolean(resolvedRange.start && resolvedRange.end && resolvedRange.timeZone)),
  );

  if (!readyForIcs) {
    return {
      output: {
        kind: 'calendar',
        direction: translationStatus.direction,
        language: translationStatus.requestedLanguage,
        resolvedRange,
        icsFields: null,
        icsText: null,
        readyForIcs: false,
        warnings,
      },
      missingPrompts,
    };
  }

  const safeUid = `${eventId.replace(/[^a-zA-Z0-9._-]+/g, '-')}@lolly.tools`;
  const safeLang = sanitizeIcsLanguageParam(translationStatus.requestedLanguage);
  const dtStampMs = Date.parse(revisionTimestampIso);
  const dtStampUtc = formatIcsUtcStamp(Number.isNaN(dtStampMs) ? Date.now() : dtStampMs);

  const isAllDay = resolvedRange.allDay === true && Boolean(resolvedRange.startDate && resolvedRange.endDateExclusive);
  const dtStartDate = isAllDay ? resolvedRange.startDate!.replace(/-/g, '') : resolvedRange.start!.icsLocalStamp;
  const dtEndDate = isAllDay ? resolvedRange.endDateExclusive!.replace(/-/g, '') : resolvedRange.end!.icsLocalStamp;
  const dtStartUtc = isAllDay ? dtStartDate : resolvedRange.start!.icsUtcStamp;
  const dtEndUtc = isAllDay ? dtEndDate : resolvedRange.end!.icsUtcStamp;

  const icsFields: CalendarIcsFields = {
    uid: safeUid,
    sequence: Math.max(0, Math.floor(revision)),
    dtStampUtc,
    allDay: isAllDay,
    summary,
    description,
    location,
    url: urlCheck.valid ? urlCheck.url : '',
    timeZone: resolvedRange.timeZone ?? 'UTC',
    dtStart: dtStartDate,
    dtEnd: dtEndDate,
    dtStartUtc,
    dtEndUtc,
    language: safeLang,
    status: 'CONFIRMED',
  };

  // Emit RFC-5545 unambiguous UTC timestamps (Z) for timed events so DST folds
  // never collapse into identical local wall times and no orphan TZID is emitted.
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${escapeIcsText(prodId)}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  if (!isAllDay && isValidIanaTimeZone(icsFields.timeZone)) {
    lines.push(`X-WR-TIMEZONE:${escapeIcsText(icsFields.timeZone)}`);
  }
  lines.push(
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(icsFields.uid)}`,
    `SEQUENCE:${icsFields.sequence}`,
    `DTSTAMP:${icsFields.dtStampUtc}`,
  );
  if (isAllDay) {
    lines.push(`DTSTART;VALUE=DATE:${icsFields.dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${icsFields.dtEnd}`);
  } else {
    lines.push(`DTSTART:${icsFields.dtStartUtc}`);
    lines.push(`DTEND:${icsFields.dtEndUtc}`);
    if (isValidIanaTimeZone(icsFields.timeZone)) {
      lines.push(`X-LOLLY-TZID:${escapeIcsText(icsFields.timeZone)}`);
    }
  }
  lines.push(`SUMMARY;LANGUAGE=${safeLang}:${escapeIcsText(icsFields.summary)}`);
  if (icsFields.location) {
    lines.push(`LOCATION:${escapeIcsText(icsFields.location)}`);
  }
  if (icsFields.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(icsFields.description)}`);
  }
  if (icsFields.url) {
    lines.push(`URL:${icsFields.url}`);
  }
  lines.push(`STATUS:${icsFields.status}`);
  lines.push('END:VEVENT');
  lines.push('END:VCALENDAR');

  const icsText = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;

  return {
    output: {
      kind: 'calendar',
      direction: translationStatus.direction,
      language: translationStatus.requestedLanguage,
      resolvedRange,
      icsFields,
      icsText,
      readyForIcs: true,
      warnings,
    },
    missingPrompts,
  };
}

function adaptSpokenSummaryMedium(
  values: Record<string, unknown>,
  translationStatus: TranslationStatusV1,
  rawOptions?: Record<string, unknown>,
): { output: SpokenSummaryAdaptationOutput; missingPrompts: MissingDataPromptV1[] } {
  const wpm = typeof rawOptions?.wordsPerMinute === 'number' && rawOptions.wordsPerMinute >= 80
    ? clamp(rawOptions.wordsPerMinute, 80, 220)
    : 145;

  const title = cleanString(values.title);
  const subtitle = cleanString(values.subtitle);
  const caption = cleanString(values.caption);
  const venue = cleanString(values.venue);
  const dateSummary = typeof values.dateSummary === 'string'
    ? values.dateSummary
    : formatHumanDateSummary(readZonedDates(values.dateSummary));
  const credit = cleanString(values.credit);
  const photo = readPhotoRef(values.photo);
  const imageAlt = photo?.alt?.trim() ?? '';
  const hasPhoto = Boolean(photo && (photo.assetId || photo.src));
  const missingImageAlt = hasPhoto && !imageAlt;

  const transcriptLines: string[] = [];
  if (title.trim()) transcriptLines.push(title.trim());
  if (subtitle.trim()) transcriptLines.push(subtitle.trim());
  if (dateSummary.trim() || venue.trim()) {
    transcriptLines.push([dateSummary.trim(), venue.trim()].filter(Boolean).join(' at '));
  }
  if (caption.trim()) transcriptLines.push(caption.trim());
  if (imageAlt) transcriptLines.push(`Visual description: ${imageAlt}`);
  if (credit.trim()) transcriptLines.push(`Photo credit: ${credit.trim()}`);

  const spokenSummary = transcriptLines.join('. ');
  const words = countWords(spokenSummary);
  const estimatedSpeechSeconds = Number(Math.max(2, (words / wpm) * 60).toFixed(1));

  const missingPrompts: MissingDataPromptV1[] = [];
  if (missingImageAlt) {
    missingPrompts.push({
      destinationId: '',
      field: 'photo.alt',
      sourceField: 'photo',
      label: 'Image alt description',
      reason: 'Spoken summary needs a visual description for the event photo.',
      severity: 'recommended',
      inputKind: 'alt-text',
    });
  }

  return {
    output: {
      kind: 'spoken-summary',
      hookFormat: SPOKEN_SUMMARY_HOOK_FORMAT,
      readyForPlan430: true,
      language: translationStatus.requestedLanguage,
      direction: translationStatus.direction,
      spokenSummary,
      transcriptLines,
      estimatedSpeechSeconds,
      accessibility: {
        imageAltDescription: imageAlt,
        missingImageAlt,
        localeTag: translationStatus.requestedLanguage,
        direction: translationStatus.direction,
      },
    },
    missingPrompts,
  };
}

// ── Renderable Design document, SVG proof, and Batch seed adapters ───────────

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Build a renderable Design tool document (`boxes`, `pages`, physical/px dimensions)
 * for a print or phone-story destination so it opens cleanly in Design or Batch.
 */
export function buildDesignDocumentForDestination(dest: AdaptedDestinationV1): DesignDocumentPayload | null {
  if (isPrintAdaptation(dest.adaptation)) {
    const out = dest.adaptation;
    const align = out.direction === 'rtl' ? 'right' : 'left';
    const sx = out.safeArea.x;
    const sy = out.safeArea.y;
    const sw = out.safeArea.width;
    const sh = out.safeArea.height;
    const boxes: Record<string, unknown>[] = [];
    if (out.fields.photo) {
      boxes.push({
        id: `${dest.id}-photo`,
        kind: 'image',
        name: 'Hero photo',
        x: 0,
        y: 0,
        w: out.trimWidth,
        h: Number((out.trimHeight * 0.42).toFixed(2)),
        ...(out.fields.photo.assetId ? { image: { id: out.fields.photo.assetId } } : {}),
        ...(out.fields.photo.src ? { imageSrc: out.fields.photo.src } : {}),
        ...(out.fields.photo.alt ? { alt: out.fields.photo.alt } : {}),
      });
    }
    const textTop = out.fields.photo ? Number((out.trimHeight * 0.45).toFixed(2)) : sy;
    boxes.push({
      id: `${dest.id}-title`,
      kind: 'text',
      name: 'Headline',
      text: out.fields.title,
      x: sx,
      y: textTop,
      w: sw,
      h: Number((sh * 0.16).toFixed(2)),
      align,
      dir: out.direction,
    });
    if (out.fields.subtitle) {
      boxes.push({
        id: `${dest.id}-subtitle`,
        kind: 'text',
        name: 'Subtitle',
        text: out.fields.subtitle,
        x: sx,
        y: Number((textTop + sh * 0.16).toFixed(2)),
        w: sw,
        h: Number((sh * 0.08).toFixed(2)),
        align,
        dir: out.direction,
      });
    }
    if (out.fields.caption) {
      boxes.push({
        id: `${dest.id}-caption`,
        kind: 'text',
        name: 'Caption',
        text: out.fields.caption,
        x: sx,
        y: Number((textTop + sh * 0.26).toFixed(2)),
        w: sw,
        h: Number((sh * 0.18).toFixed(2)),
        align,
        dir: out.direction,
      });
    }
    const metaLine = [out.fields.dateSummary, out.fields.venue, out.fields.url].filter(Boolean).join(' · ');
    if (metaLine) {
      boxes.push({
        id: `${dest.id}-venue`,
        kind: 'text',
        name: 'Venue and details',
        text: metaLine,
        x: sx,
        y: Number((sy + sh - sh * 0.12).toFixed(2)),
        w: sw,
        h: Number((sh * 0.07).toFixed(2)),
        align,
        dir: out.direction,
      });
    }
    if (out.fields.credit) {
      boxes.push({
        id: `${dest.id}-credit`,
        kind: 'text',
        name: 'Photo credit',
        text: out.fields.credit,
        x: sx,
        y: Number((sy + sh - sh * 0.04).toFixed(2)),
        w: sw,
        h: Number((sh * 0.04).toFixed(2)),
        align,
        dir: out.direction,
      });
    }
    return {
      toolId: 'design',
      templateVersion: dest.templateVersion,
      format: out.format,
      width: out.trimWidth,
      height: out.trimHeight,
      unit: out.unit,
      dpi: out.dpi,
      bleed: out.bleed,
      cropMarks: out.cropMarks,
      colorSpace: out.colorSpace,
      values: {
        boxes,
        pages: [{ id: 'page-1', name: out.paperLabel, order: 0 }],
      },
    };
  }

  if (isPhoneStoryAdaptation(dest.adaptation)) {
    const out = dest.adaptation;
    const boxes: Record<string, unknown>[] = [];
    const pages: Array<{ id: string; name: string; order: number }> = [];
    for (const slide of out.reflow.slides) {
      const pageId = `slide-${slide.index + 1}`;
      pages.push({
        id: pageId,
        name: `Slide ${slide.index + 1} (${slide.durationSeconds}s)`,
        order: slide.index,
      });
      if (out.fields.photo) {
        boxes.push({
          id: `${dest.id}-s${slide.index + 1}-bg`,
          pageId,
          kind: 'image',
          name: 'Background photo',
          x: 0,
          y: 0,
          w: out.width,
          h: out.height,
          ...(out.fields.photo.assetId ? { image: { id: out.fields.photo.assetId } } : {}),
          ...(out.fields.photo.src ? { imageSrc: out.fields.photo.src } : {}),
        });
      }
      boxes.push({
        id: `${dest.id}-s${slide.index + 1}-headline`,
        pageId,
        kind: 'text',
        name: 'Story headline',
        text: slide.headingLines.join('\n'),
        x: out.contentBounds.x,
        y: out.contentBounds.y,
        w: out.contentBounds.width,
        h: Math.round(slide.headingLines.length * out.reflow.headlineFontPx * 1.25),
        fontSize: out.reflow.headlineFontPx,
        align: out.textAlign,
        dir: out.direction,
      });
      if (slide.lines.length > 0) {
        boxes.push({
          id: `${dest.id}-s${slide.index + 1}-body`,
          pageId,
          kind: 'text',
          name: 'Story caption',
          text: slide.lines.join('\n'),
          x: out.contentBounds.x,
          y: out.contentBounds.y + Math.round(slide.headingLines.length * out.reflow.headlineFontPx * 1.35) + 28,
          w: out.contentBounds.width,
          h: Math.round(slide.lines.length * out.reflow.bodyFontPx * 1.4),
          fontSize: out.reflow.bodyFontPx,
          align: out.textAlign,
          dir: out.direction,
        });
      }
      const metaText = [out.fields.venue, out.fields.dateSummary, out.fields.url].filter(Boolean).join(' · ');
      if (metaText) {
        boxes.push({
          id: `${dest.id}-s${slide.index + 1}-meta`,
          pageId,
          kind: 'text',
          name: 'Event details',
          text: metaText,
          x: out.contentBounds.x,
          y: out.contentBounds.y + out.contentBounds.height - 96,
          w: out.contentBounds.width,
          h: 84,
          fontSize: 30,
          align: out.textAlign,
          dir: out.direction,
        });
      }
    }
    return {
      toolId: 'design',
      templateVersion: dest.templateVersion,
      format: 'png',
      width: out.width,
      height: out.height,
      unit: 'px',
      dpi: 96,
      values: { boxes, pages },
    };
  }

  return null;
}

/**
 * Generate a proportional SVG reference proof for a print piece (showing exact
 * bleed, trim box, crop marks, safe area, hero photo region, URL, and credit)
 * or one frame of a phone vertical story (showing exact 9:16 top/bottom safe zones).
 */
export function buildMediumReferenceSvg(dest: AdaptedDestinationV1, slideIndex = 0): string | null {
  if (isPrintAdaptation(dest.adaptation)) {
    const out = dest.adaptation;
    const scale = 3; // 1 mm -> 3 SVG units (or 1 in -> 72 units)
    const unitScale = out.unit === 'in' ? 72 : scale;
    const fullW = Math.round(out.fullWidth * unitScale);
    const fullH = Math.round(out.fullHeight * unitScale);
    const bleedPx = Math.round(out.bleed * unitScale);
    const trimW = Math.round(out.trimWidth * unitScale);
    const trimH = Math.round(out.trimHeight * unitScale);
    const safePx = Math.round(out.safeMargin * unitScale);
    const safeX = bleedPx + safePx;
    const safeY = bleedPx + safePx;
    const safeW = Math.max(40, trimW - safePx * 2);
    const safeH = Math.max(40, trimH - safePx * 2);
    const anchor = out.direction === 'rtl' ? 'end' : 'start';
    const textX = out.direction === 'rtl' ? safeX + safeW - 8 : safeX + 8;
    const markLen = Math.max(8, Math.min(18, bleedPx));

    const cropLines = out.cropMarks
      ? [
          `<line x1="${bleedPx}" y1="0" x2="${bleedPx}" y2="${markLen}" stroke="#111" stroke-width="1"/>`,
          `<line x1="0" y1="${bleedPx}" x2="${markLen}" y2="${bleedPx}" stroke="#111" stroke-width="1"/>`,
          `<line x1="${bleedPx + trimW}" y1="0" x2="${bleedPx + trimW}" y2="${markLen}" stroke="#111" stroke-width="1"/>`,
          `<line x1="${fullW - markLen}" y1="${bleedPx}" x2="${fullW}" y2="${bleedPx}" stroke="#111" stroke-width="1"/>`,
          `<line x1="${bleedPx}" y1="${fullH - markLen}" x2="${bleedPx}" y2="${fullH}" stroke="#111" stroke-width="1"/>`,
          `<line x1="0" y1="${bleedPx + trimH}" x2="${markLen}" y2="${bleedPx + trimH}" stroke="#111" stroke-width="1"/>`,
          `<line x1="${bleedPx + trimW}" y1="${fullH - markLen}" x2="${bleedPx + trimW}" y2="${fullH}" stroke="#111" stroke-width="1"/>`,
          `<line x1="${fullW - markLen}" y1="${bleedPx + trimH}" x2="${fullW}" y2="${bleedPx + trimH}" stroke="#111" stroke-width="1"/>`,
        ].join('')
      : '';

    const photoBlock = out.fields.photo
      ? `<rect x="${bleedPx}" y="${bleedPx}" width="${trimW}" height="${Math.round(trimH * 0.36)}" fill="#dfe7e4"/><text x="${textX}" y="${bleedPx + Math.round(trimH * 0.18)}" text-anchor="${anchor}" font-size="14" fill="#334">Photo: ${escapeXml(out.fields.photo.alt || out.fields.photo.assetId || out.fields.photo.src || 'Hero image')}</text>`
      : '';
    const titleY = out.fields.photo ? bleedPx + Math.round(trimH * 0.43) : safeY + 40;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fullW} ${fullH}" width="${fullW}" height="${fullH}" role="img" aria-label="${escapeXml(out.fields.title || 'Print proof')}">`
      + `<rect width="${fullW}" height="${fullH}" fill="#f1efe9"/>`
      + `<rect x="${bleedPx}" y="${bleedPx}" width="${trimW}" height="${trimH}" fill="#ffffff" stroke="#222" stroke-width="1"/>`
      + photoBlock
      + `<rect x="${safeX}" y="${safeY}" width="${safeW}" height="${safeH}" fill="none" stroke="#6c757d" stroke-width="0.75" stroke-dasharray="4 4"/>`
      + cropLines
      + `<text x="${textX}" y="${titleY}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="26" font-weight="700" fill="#111">${escapeXml(out.fields.title)}</text>`
      + (out.fields.subtitle ? `<text x="${textX}" y="${titleY + 28}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="16" fill="#333">${escapeXml(out.fields.subtitle)}</text>` : '')
      + (out.fields.caption ? `<text x="${textX}" y="${titleY + 56}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="13" fill="#222">${escapeXml(out.fields.caption.slice(0, 140))}</text>` : '')
      + (out.fields.venue ? `<text x="${textX}" y="${safeY + safeH - 54}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="13" font-weight="600" fill="#111">${escapeXml(out.fields.venue)}</text>` : '')
      + (out.fields.dateSummary ? `<text x="${textX}" y="${safeY + safeH - 36}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="12" fill="#333">${escapeXml(out.fields.dateSummary)}</text>` : '')
      + (out.fields.url ? `<text x="${textX}" y="${safeY + safeH - 20}" text-anchor="${anchor}" font-family="monospace" font-size="11" fill="#1f4e5f">${escapeXml(out.fields.url)}</text>` : '')
      + (out.fields.credit ? `<text x="${textX}" y="${safeY + safeH - 4}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="10" fill="#555">${escapeXml(out.fields.credit)}</text>` : '')
      + '</svg>';
  }

  if (isPhoneStoryAdaptation(dest.adaptation)) {
    const out = dest.adaptation;
    const slide = out.reflow.slides[clamp(slideIndex, 0, Math.max(0, out.reflow.slides.length - 1))] ?? out.reflow.slides[0];
    if (!slide) return null;
    const anchor = out.direction === 'rtl' ? 'end' : 'start';
    const tx = out.direction === 'rtl'
      ? out.contentBounds.x + out.contentBounds.width
      : out.contentBounds.x;

    const headSvg = slide.headingLines
      .map((line, i) => `<text x="${tx}" y="${out.contentBounds.y + 80 + i * Math.round(out.reflow.headlineFontPx * 1.2)}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="${out.reflow.headlineFontPx}" font-weight="700" fill="#111">${escapeXml(line)}</text>`)
      .join('');
    const bodyStartY = out.contentBounds.y + 110 + slide.headingLines.length * Math.round(out.reflow.headlineFontPx * 1.25);
    const bodySvg = slide.lines
      .map((line, i) => `<text x="${tx}" y="${bodyStartY + i * Math.round(out.reflow.bodyFontPx * 1.35)}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="${out.reflow.bodyFontPx}" fill="#222">${escapeXml(line)}</text>`)
      .join('');

    const footerY = out.contentBounds.y + out.contentBounds.height - 90;
    const photoBg = out.fields.photo
      ? `<rect width="${out.width}" height="${out.height}" fill="#e6eeeb"/><text x="${tx}" y="${out.safeAreas.topPx + 24}" text-anchor="${anchor}" font-family="sans-serif" font-size="24" fill="#465">Photo: ${escapeXml(out.fields.photo.alt || out.fields.photo.assetId || out.fields.photo.src || 'Background')}</text>`
      : `<rect width="${out.width}" height="${out.height}" fill="#f7f7f5"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${out.width} ${out.height}" width="${out.width}" height="${out.height}" role="img" aria-label="${escapeXml(slide.heading || 'Phone story frame')}">`
      + photoBg
      + `<rect x="0" y="0" width="${out.width}" height="${out.safeAreas.topPx}" fill="#000000" fill-opacity="0.08"/>`
      + `<rect x="0" y="${out.height - out.safeAreas.bottomPx}" width="${out.width}" height="${out.safeAreas.bottomPx}" fill="#000000" fill-opacity="0.08"/>`
      + `<rect x="${out.contentBounds.x}" y="${out.contentBounds.y}" width="${out.contentBounds.width}" height="${out.contentBounds.height}" fill="none" stroke="#6c757d" stroke-width="2" stroke-dasharray="12 12"/>`
      + headSvg
      + bodySvg
      + (out.fields.venue ? `<text x="${tx}" y="${footerY}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="32" font-weight="600" fill="#111">${escapeXml(out.fields.venue)}</text>` : '')
      + (out.fields.dateSummary ? `<text x="${tx}" y="${footerY + 40}" text-anchor="${anchor}" direction="${out.direction}" font-family="sans-serif" font-size="28" fill="#333">${escapeXml(out.fields.dateSummary)}</text>` : '')
      + (out.fields.url ? `<text x="${tx}" y="${footerY + 78}" text-anchor="${anchor}" font-family="monospace" font-size="26" fill="#1f4e5f">${escapeXml(out.fields.url)}</text>` : '')
      + '</svg>';
  }

  return null;
}

/** Build a `lolly/batch-seed-v1` payload carrying adapted Design document inputs and print production settings into Batch. */
export function buildBatchSeedForDestination(dest: AdaptedDestinationV1): BatchSeedTransferPayload | null {
  const doc = buildDesignDocumentForDestination(dest);
  if (!doc) return null;
  const bleedStr = doc.bleed !== undefined && doc.bleed > 0 && (doc.unit === 'mm' || doc.unit === 'in')
    ? `${doc.bleed}${doc.unit}`
    : undefined;
  const marksStr = doc.cropMarks
    ? (bleedStr ? 'crop,bleed' : 'crop')
    : undefined;
  const profileStr = doc.colorSpace === 'cmyk' ? 'fogra39' : undefined;
  return {
    schema: 'lolly/batch-seed-v1',
    toolId: doc.toolId,
    values: doc.values,
    format: doc.format,
    filename: `${dest.sourceEventId}-${dest.id}`,
    width: doc.width,
    height: doc.height,
    unit: doc.unit,
    dpi: doc.dpi,
    ...(bleedStr ? { bleed: bleedStr } : {}),
    ...(marksStr ? { marks: marksStr } : {}),
    ...(profileStr ? { profile: profileStr } : {}),
    createdAt: Date.now(),
  };
}

// ── Value resolution & destination evaluation ────────────────────────────────

function sourceValueForField(
  source: EventStorySourceV1,
  localized: LocalizedStoryView,
  field: StoryFieldKey,
  targetInput: string,
): unknown {
  switch (field) {
    case 'title':
      return localized.title;
    case 'subtitle':
      return localized.subtitle;
    case 'caption':
      return localized.caption;
    case 'venue':
      return localized.venue;
    case 'zonedDates':
      return targetInput === 'dateSummary'
        ? formatHumanDateSummary(source.zonedDates)
        : (source.zonedDates ? deepClone(source.zonedDates) : undefined);
    case 'url':
      return source.url ?? '';
    case 'photo':
      return localized.photo ? deepClone(localized.photo) : undefined;
    case 'credit':
      return localized.credit;
    case 'language':
      return localized.translationStatus.requestedLanguage;
  }
}

function applyNestedOverrides(
  baseValue: unknown,
  overrides: Readonly<Record<string, FieldOverrideV1>>,
  prefix: string,
): unknown {
  const result = isRecord(baseValue) ? deepClone(baseValue) : {};
  let touched = false;
  for (const [key, ov] of Object.entries(overrides)) {
    if (!key.startsWith(`${prefix}.`)) continue;
    const subKey = key.slice(prefix.length + 1);
    if (!subKey) continue;
    result[subKey] = deepClone(ov.value);
    touched = true;
  }
  return touched ? result : baseValue;
}

function computeSemanticDigest(
  dest: Pick<
    AdaptedDestinationV1,
    | 'id'
    | 'medium'
    | 'engineKind'
    | 'mode'
    | 'toolId'
    | 'templateVersion'
    | 'targetLanguage'
    | 'resolvedValues'
    | 'adaptation'
    | 'overrides'
    | 'protectedFields'
    | 'protectedPolicies'
    | 'translationStatus'
    | 'delivery'
  >,
): string {
  return fnv1aHex(stableJson({
    id: dest.id,
    medium: dest.medium,
    engineKind: dest.engineKind,
    mode: dest.mode,
    toolId: dest.toolId,
    templateVersion: dest.templateVersion,
    targetLanguage: dest.targetLanguage,
    resolvedValues: dest.resolvedValues,
    adaptation: dest.adaptation,
    translationStatus: dest.translationStatus,
    overrides: Object.fromEntries(
      Object.entries(dest.overrides).map(([k, v]) => [k, { field: v.field, value: v.value, sourceField: v.sourceField }]),
    ),
    protectedFields: dest.protectedFields,
    protectedPolicies: dest.protectedPolicies ?? [],
    deliveryStatus: dest.delivery.status,
  }));
}

function buildLineageForDestination(
  source: EventStorySourceV1,
  dest: Pick<AdaptedDestinationV1, 'id' | 'medium' | 'mode' | 'label' | 'sourceRevision' | 'templateVersion' | 'overrides' | 'delivery'>,
  semanticDigest: string,
): DerivedPieceLineageV1 {
  const project = `event:${source.eventId}`;
  const hasEdits = Object.keys(dest.overrides).length > 0;
  const action: DerivedPieceLineageV1['action'] = dest.delivery.status === 'delivered' || dest.delivery.status === 'published'
    ? 'delivered'
    : (hasEdits ? 'edited' : 'derived');
  return {
    project,
    revision: `${dest.id}@r${dest.sourceRevision}-${semanticDigest.slice(0, 8)}`,
    origin: {
      project,
      revision: `${source.sourceToolId}@r${dest.sourceRevision}`,
    },
    action,
    medium: dest.medium,
    mode: dest.mode,
    sourceEventId: source.eventId,
    sourceRevision: dest.sourceRevision,
    templateVersion: dest.templateVersion,
    assertion: 'creator-statement',
    destinationLabel: dest.label,
  };
}

function evaluateDestination(
  source: EventStorySourceV1,
  dest: AdaptedDestinationV1,
  opts?: {
    preserveValues?: boolean;
    preserveTranslationStatus?: boolean;
    overrideValues?: Record<string, unknown>;
  },
): AdaptedDestinationV1 {
  const kindSupport: 'known' | 'unknown' = KNOWN_MEDIUM_SET.has(dest.medium) ? 'known' : 'unknown';
  const localized = resolveLocalizedStory(source, dest.targetLanguage ?? source.language);
  const effectiveTranslation = opts?.preserveTranslationStatus ? deepClone(dest.translationStatus) : localized.translationStatus;
  const allPolicies = collectAllEffectivePolicies(source, dest);
  const protectedFields = summarizeProtectedFieldsMap(allPolicies);

  let resolvedValues: Record<string, unknown>;
  if (opts?.overrideValues) {
    resolvedValues = deepClone(opts.overrideValues);
  } else if (opts?.preserveValues || dest.mode === 'copy') {
    resolvedValues = deepClone(dest.resolvedValues);
    // Apply nested overrides on detached copies (e.g. zonedDates.start, photo.alt)
    if (Object.keys(dest.overrides).some((k) => k.startsWith('zonedDates.'))) {
      resolvedValues.zonedDates = applyNestedOverrides(resolvedValues.zonedDates, dest.overrides, 'zonedDates');
    }
    if (Object.keys(dest.overrides).some((k) => k.startsWith('photo.'))) {
      resolvedValues.photo = applyNestedOverrides(resolvedValues.photo, dest.overrides, 'photo');
    }
  } else {
    resolvedValues = {};
    for (const m of dest.fieldMappings) {
      const ov = dest.overrides[m.targetInput] ?? dest.overrides[m.sourceField];
      const wordsProt = findWordsProtection(allPolicies, m.targetInput, m.sourceField);
      if (wordsProt) {
        const preserved = wordsProt.expectedText !== undefined
          ? wordsProt.expectedText
          : (dest.resolvedValues[m.targetInput] !== undefined
            ? dest.resolvedValues[m.targetInput]
            : sourceValueForField(source, localized, m.sourceField, m.targetInput));
        resolvedValues[m.targetInput] = deepClone(preserved);
      } else if (ov) {
        resolvedValues[m.targetInput] = deepClone(ov.value);
      } else {
        let baseVal = sourceValueForField(source, localized, m.sourceField, m.targetInput);
        if (m.sourceField === 'zonedDates' && m.targetInput === 'zonedDates') {
          baseVal = applyNestedOverrides(baseVal, dest.overrides, 'zonedDates');
        } else if (m.sourceField === 'photo') {
          baseVal = applyNestedOverrides(baseVal, dest.overrides, 'photo');
        }
        resolvedValues[m.targetInput] = baseVal;
      }
    }
  }

  let adaptation: MediumAdaptationOutput;
  let missingPrompts: MissingDataPromptV1[] = [];

  if (kindSupport === 'unknown') {
    const rawPayload = isRecord(dest.extra?.__rawAdaptation)
      ? deepClone(dest.extra.__rawAdaptation)
      : (isUnknownAdaptation(dest.adaptation) && dest.adaptation.rawPayload
        ? deepClone(dest.adaptation.rawPayload)
        : undefined);
    adaptation = {
      kind: dest.medium,
      preserved: true,
      note: `Medium "${dest.medium}" is not built into this version; its data is preserved untouched.`,
      ...(rawPayload ? { rawPayload } : {}),
    };
  } else if (dest.medium === 'print') {
    const res = adaptPrintMedium(resolvedValues, effectiveTranslation, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  } else if (dest.medium === 'phone-story') {
    const res = adaptPhoneStoryMedium(resolvedValues, effectiveTranslation, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  } else if (dest.medium === 'calendar') {
    const res = adaptCalendarMedium(
      source.eventId,
      dest.sourceRevision,
      dest.sourceRevisionTimestampIso || source.revisionTimestampIso,
      resolvedValues,
      effectiveTranslation,
      dest.options,
    );
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  } else {
    const res = adaptSpokenSummaryMedium(resolvedValues, effectiveTranslation, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  }

  const scopedPrompts = missingPrompts.map((p) => ({ ...p, destinationId: dest.id }));
  const nextBase: AdaptedDestinationV1 = {
    ...dest,
    kindSupport,
    protectedFields,
    protectedPolicies: allPolicies,
    resolvedValues,
    adaptation,
    missingPrompts: scopedPrompts,
    translationStatus: effectiveTranslation,
  };
  const semanticDigest = computeSemanticDigest(nextBase);
  const lineage = buildLineageForDestination(source, nextBase, semanticDigest);

  return {
    ...nextBase,
    lineage,
    semanticDigest,
  };
}

// ── Unified delivery-hold policy (C2 + H8) ───────────────────────────────────

export interface MutationDeliveryOptions {
  deliveryDecision?: DeliveryDecisionKind;
  workReferenceId?: string;
  decisionSyncState?: DecisionSyncState;
}

function isHeldDestination(dest: Pick<AdaptedDestinationV1, 'delivery'>): boolean {
  return DELIVERY_HOLD_STATUSES.has(dest.delivery.status);
}

/**
 * Single policy gate for every mutation against a destination.
 * If the destination is held (`in-review`, `approved`, `queued`, `scheduled`,
 * `published`, `delivered`), NEVER mutate the live delivered snapshot in place.
 * Instead, build and append an immutable `CandidateRevisionV1` (unless detaching
 * an independent copy, which still keeps the delivered snapshot unchanged).
 */
function applyMutationWithDeliveryPolicy(
  source: EventStorySourceV1,
  dest: AdaptedDestinationV1,
  reason: CandidateRevisionV1['reason'],
  buildCandidate: (base: AdaptedDestinationV1) => AdaptedDestinationV1,
  opts: MutationDeliveryOptions = {},
): AdaptedDestinationV1 {
  if (!isHeldDestination(dest)) {
    return buildCandidate(deepClone(dest));
  }

  const decision = opts.deliveryDecision ?? 'keep-delivered-as-is';
  if (decision === 'detach-copy') {
    const detached: AdaptedDestinationV1 = {
      ...deepClone(dest),
      mode: 'copy',
      detachedAtRevision: dest.sourceRevision,
      detachedSnapshot: deepClone(dest.resolvedValues),
      detachedOverrideKeys: Object.keys(dest.overrides),
      delivery: {
        ...deepClone(dest.delivery),
        pendingDecision: 'detach-copy',
        decisionSyncState: 'detached',
        lastDecisionNote: `Detached at revision ${dest.sourceRevision} to keep the ${dest.delivery.status} output unchanged.`,
      },
    };
    const digest = computeSemanticDigest(detached);
    return {
      ...detached,
      semanticDigest: digest,
      lineage: buildLineageForDestination(source, detached, digest),
    };
  }

  // Evaluate candidate cleanly against a clone without touching `dest`.
  const candidateDest = buildCandidate(deepClone(dest));
  const existingCandidates = deepClone(dest.delivery.candidateRevisions ?? []);
  const candidateRevision = candidateDest.sourceRevision;
  const candidateTimestampIso = candidateDest.sourceRevisionTimestampIso || dest.sourceRevisionTimestampIso || source.revisionTimestampIso;
  const candidateId = `${dest.id}-cand-r${candidateRevision}-${candidateDest.semanticDigest.slice(0, 8)}`;
  const candidateSnapshotPinned = reason === 'source-change' || reason === 'relink'
    ? false
    : (candidateRevision < source.revision || dest.delivery.pendingSourceRevision !== undefined || dest.snapshotPinned === true);

  const syncState: DecisionSyncState = opts.decisionSyncState
    ?? (opts.workReferenceId ? 'submitted-to-work' : 'local-proposal');

  const note = decision === 'queue-new-revision'
    ? (syncState === 'local-proposal'
      ? `Offline proposal recorded for revision ${candidateRevision} (awaiting Work delivery sync); live ${dest.delivery.status} output is unchanged.`
      : `Submitted revision ${candidateRevision} to Work delivery queue without altering the live ${dest.delivery.status} output.`)
    : decision === 'request-reapproval'
      ? (syncState === 'local-proposal'
        ? `Offline re-approval proposal recorded for revision ${candidateRevision} (awaiting Work sync); current ${dest.delivery.status} output is unchanged.`
        : `Submitted re-approval request for revision ${candidateRevision}; current ${dest.delivery.status} output is unchanged.`)
      : `Held at revision ${dest.sourceRevision}; candidate ${candidateId} awaits an explicit delivery decision.`;

  const newCandidate: CandidateRevisionV1 = {
    candidateId,
    sourceRevision: candidateRevision,
    sourceRevisionTimestampIso: candidateTimestampIso,
    createdAt: source.revisionTimestampIso,
    reason,
    mode: candidateDest.mode,
    ...(candidateSnapshotPinned ? { snapshotPinned: true } : {}),
    ...(candidateDest.detachedAtRevision !== undefined ? { detachedAtRevision: candidateDest.detachedAtRevision } : {}),
    ...(candidateDest.detachedSnapshot ? { detachedSnapshot: deepClone(candidateDest.detachedSnapshot) } : {}),
    ...(candidateDest.detachedOverrideKeys?.length ? { detachedOverrideKeys: [...candidateDest.detachedOverrideKeys] } : {}),
    resolvedValues: deepClone(candidateDest.resolvedValues),
    adaptation: deepClone(candidateDest.adaptation),
    overrides: deepClone(candidateDest.overrides),
    overrideConflicts: deepClone(candidateDest.overrideConflicts),
    ...(candidateDest.releasedPersonalProtections?.length
      ? { releasedPersonalProtections: [...candidateDest.releasedPersonalProtections] }
      : {}),
    translationStatus: deepClone(candidateDest.translationStatus),
    semanticDigest: candidateDest.semanticDigest,
    decision,
    decisionSyncState: syncState,
    ...(opts.workReferenceId ? { workReferenceId: opts.workReferenceId } : {}),
    note,
  };

  const filteredCandidates = existingCandidates.filter((c) => c.candidateId !== candidateId);
  filteredCandidates.push(newCandidate);

  // Preserve live delivered resolvedValues, adaptation, sourceRevision, overrides, and semanticDigest untouched!
  return {
    ...deepClone(dest),
    delivery: {
      ...deepClone(dest.delivery),
      pendingSourceRevision: source.revision,
      pendingDecision: decision,
      decisionSyncState: syncState,
      ...(decision === 'queue-new-revision' && syncState !== 'local-proposal' && opts.workReferenceId
        ? { queuedRevisionId: opts.workReferenceId }
        : {}),
      ...(syncState === 'local-proposal' ? { localProposalId: candidateId } : {}),
      lastDecisionNote: note,
      candidateRevisions: filteredCandidates,
    },
  };
}

/**
 * Explicitly promote a specific reviewed `candidateId` after a confirmed
 * revision-specific delivery/approval decision. Applies the candidate's full
 * mutation state (mode, conflicts, released personal pins, base revision, and
 * revision timestamp) atomically while enforcing duplicate-ID safeguards.
 */
export function commitCandidateRevision(
  story: LinkedStoryV1,
  destinationId: string,
  candidateId: string,
  opts: {
    nextStatus?: DeliveryStatus;
    workReferenceId?: string;
    note?: string;
  } = {},
): LinkedStoryV1 {
  assertNoDuplicateDestinationIds(story);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const candidate = (dest.delivery.candidateRevisions ?? []).find((c) => c.candidateId === candidateId);
    if (!candidate) {
      throw new Error(`Candidate revision "${candidateId}" not found on destination "${destinationId}".`);
    }
    const basePromoted: AdaptedDestinationV1 = {
      ...deepClone(dest),
      mode: candidate.mode ?? dest.mode,
      sourceRevision: candidate.sourceRevision,
      sourceRevisionTimestampIso: candidate.sourceRevisionTimestampIso || dest.sourceRevisionTimestampIso || story.source.revisionTimestampIso,
      overrides: deepClone(candidate.overrides),
      overrideConflicts: deepClone(candidate.overrideConflicts ?? dest.overrideConflicts),
      resolvedValues: deepClone(candidate.resolvedValues),
      adaptation: deepClone(candidate.adaptation),
      translationStatus: deepClone(candidate.translationStatus),
      delivery: {
        ...deepClone(dest.delivery),
        status: opts.nextStatus ?? 'ready',
        decisionSyncState: 'confirmed',
        ...(opts.workReferenceId ? { queuedRevisionId: opts.workReferenceId } : {}),
        pendingSourceRevision: undefined,
        pendingDecision: undefined,
        lastDecisionNote: opts.note ?? `Confirmed candidate ${candidateId}.`,
        candidateRevisions: (dest.delivery.candidateRevisions ?? []).filter((c) => c.candidateId !== candidateId),
      },
    };

    if (candidate.snapshotPinned) {
      basePromoted.snapshotPinned = true;
    } else {
      delete basePromoted.snapshotPinned;
    }

    if (candidate.releasedPersonalProtections?.length) {
      basePromoted.releasedPersonalProtections = [...candidate.releasedPersonalProtections];
    } else {
      delete basePromoted.releasedPersonalProtections;
    }

    if (basePromoted.mode === 'copy') {
      basePromoted.detachedAtRevision = candidate.detachedAtRevision ?? candidate.sourceRevision;
      basePromoted.detachedSnapshot = deepClone(candidate.detachedSnapshot ?? candidate.resolvedValues);
      if (candidate.detachedOverrideKeys?.length) {
        basePromoted.detachedOverrideKeys = [...candidate.detachedOverrideKeys];
      }
    } else {
      delete basePromoted.detachedAtRevision;
      delete basePromoted.detachedSnapshot;
      delete basePromoted.detachedOverrideKeys;
    }

    const effectivePolicies = collectAllEffectivePolicies(story.source, basePromoted);
    basePromoted.protectedPolicies = effectivePolicies;
    basePromoted.protectedFields = summarizeProtectedFieldsMap(effectivePolicies);

    const digest = computeSemanticDigest(basePromoted);
    return {
      ...basePromoted,
      semanticDigest: digest,
      lineage: buildLineageForDestination(story.source, basePromoted, digest),
    };
  });
  return { ...deepClone(story), destinations: nextDestinations };
}

// ── Public constructors & presets ────────────────────────────────────────────

/** Build one adapted destination preset for a given event story source. */
export function createDestinationPreset(
  source: EventStorySourceV1,
  input: DestinationPresetInput,
): AdaptedDestinationV1 {
  const id = isNonEmptyString(input.id) ? input.id.trim() : `${input.medium}-1`;
  const kindSupport: 'known' | 'unknown' = KNOWN_MEDIUM_SET.has(input.medium) ? 'known' : 'unknown';
  const engineKind: DestinationEngineKind = input.engineKind ?? defaultEngineKindForMedium(input.medium);
  const mode: DestinationMode = input.mode === 'copy' ? 'copy' : 'linked';
  const toolId = isNonEmptyString(input.toolId) ? input.toolId.trim() : defaultToolIdForMedium(input.medium);
  const templateVersion = isNonEmptyString(input.templateVersion)
    ? input.templateVersion.trim()
    : defaultTemplateVersionForMedium(input.medium, toolId);
  const fieldMappings = input.fieldMappings
    ? deepClone(input.fieldMappings)
    : defaultFieldMappingsForMedium(input.medium, input.options);
  const delivery: DestinationDeliveryStateV1 = {
    status: input.delivery?.status ?? 'draft',
    ...deepClone(input.delivery ?? {}),
  };

  const initialPolicies: ProtectedFieldPolicyV1[] = [
    ...(input.protectedPolicies ? deepClone(input.protectedPolicies) : []),
    ...(input.protectedFields ? Object.values(deepClone(input.protectedFields)) : []),
  ];

  const skeleton: AdaptedDestinationV1 = {
    id,
    medium: input.medium,
    engineKind,
    kindSupport,
    label: isNonEmptyString(input.label) ? input.label.trim() : defaultLabelForMedium(input.medium),
    mode,
    toolId,
    templateVersion,
    sourceEventId: source.eventId,
    sourceRevision: source.revision,
    sourceRevisionTimestampIso: source.revisionTimestampIso,
    ...(isNonEmptyString(input.targetLanguage) ? { targetLanguage: input.targetLanguage.trim() } : {}),
    ...(input.dependsOn?.length ? { dependsOn: [...input.dependsOn] } : {}),
    fieldMappings,
    ...(input.options ? { options: deepClone(input.options) } : {}),
    overrides: input.overrides ? deepClone(input.overrides) : {},
    overrideConflicts: [],
    protectedFields: summarizeProtectedFieldsMap(initialPolicies),
    protectedPolicies: initialPolicies,
    delivery,
    resolvedValues: {},
    adaptation: {
      kind: input.medium,
      preserved: true,
      note: '',
    },
    missingPrompts: [],
    translationStatus: {
      requestedLanguage: normalizeLanguageTag(input.targetLanguage ?? source.language),
      resolvedLanguage: normalizeLanguageTag(source.language),
      direction: detectTextDirection(input.targetLanguage ?? source.language, source.title),
      complete: true,
      missingFields: [],
      notices: [],
    },
    lineage: {
      project: `event:${source.eventId}`,
      revision: `${id}@r${source.revision}`,
      origin: { project: `event:${source.eventId}`, revision: `${source.sourceToolId}@r${source.revision}` },
      action: 'derived',
      medium: input.medium,
      mode,
      sourceEventId: source.eventId,
      sourceRevision: source.revision,
      templateVersion,
      assertion: 'creator-statement',
    },
    semanticDigest: '',
    ...(input.extra ? { extra: deepClone(input.extra) } : {}),
  };

  const evaluated = evaluateDestination(source, { ...skeleton, mode: 'linked' });
  if (mode === 'copy') {
    const copied: AdaptedDestinationV1 = {
      ...evaluated,
      mode: 'copy',
      detachedAtRevision: source.revision,
      detachedSnapshot: deepClone(evaluated.resolvedValues),
      detachedOverrideKeys: Object.keys(evaluated.overrides),
    };
    const digest = computeSemanticDigest(copied);
    return {
      ...copied,
      semanticDigest: digest,
      lineage: buildLineageForDestination(source, copied, digest),
    };
  }
  return evaluated;
}

/**
 * Create a versioned LinkedStoryV1 with the three core medium interpretations
 * (print piece, phone vertical story, calendar invitation) by default.
 */
export function createLinkedStory(
  rawSource: Omit<EventStorySourceV1, 'revision' | 'revisionTimestampIso' | 'sourceToolId' | 'sourceTemplateVersion' | 'language'> & {
    revision?: number;
    revisionTimestampIso?: string;
    sourceToolId?: string;
    sourceTemplateVersion?: string;
    language?: string;
  },
  destinations?: readonly DestinationPresetInput[],
): LinkedStoryV1 {
  const language = normalizeLanguageTag(rawSource.language);
  const sourceToolId = isNonEmptyString(rawSource.sourceToolId) ? rawSource.sourceToolId.trim() : 'design';
  const sourceTemplateVersion = isNonEmptyString(rawSource.sourceTemplateVersion)
    ? rawSource.sourceTemplateVersion.trim()
    : (sourceToolId === 'design' ? DEFAULT_DESIGN_TEMPLATE_VERSION : '1.0.0');

  const source: EventStorySourceV1 = {
    eventId: isNonEmptyString(rawSource.eventId) ? rawSource.eventId.trim() : 'event-1',
    revision: typeof rawSource.revision === 'number' && Number.isFinite(rawSource.revision) && rawSource.revision >= 1
      ? Math.floor(rawSource.revision)
      : 1,
    revisionTimestampIso: sanitizeRevisionIso(rawSource.revisionTimestampIso),
    sourceToolId,
    sourceTemplateVersion,
    title: cleanString(rawSource.title),
    ...(rawSource.subtitle !== undefined ? { subtitle: cleanString(rawSource.subtitle) } : {}),
    ...(rawSource.caption !== undefined ? { caption: cleanString(rawSource.caption) } : {}),
    ...(rawSource.venue !== undefined ? { venue: cleanString(rawSource.venue) } : {}),
    ...(rawSource.zonedDates ? { zonedDates: deepClone(rawSource.zonedDates) } : {}),
    ...(rawSource.url !== undefined ? { url: cleanString(rawSource.url) } : {}),
    ...(rawSource.photo ? { photo: deepClone(rawSource.photo) } : {}),
    ...(rawSource.credit !== undefined ? { credit: cleanString(rawSource.credit) } : {}),
    language,
    direction: rawSource.direction ?? detectTextDirection(language, `${rawSource.title} ${rawSource.caption ?? ''}`),
    ...(rawSource.translations ? { translations: deepClone(rawSource.translations) } : {}),
    ...(rawSource.protections?.length ? { protections: deepClone(rawSource.protections) } : {}),
    ...(rawSource.extra ? { extra: deepClone(rawSource.extra) } : {}),
  };

  const presets: readonly DestinationPresetInput[] = destinations ?? [
    { id: 'print-piece', medium: 'print', label: 'Print piece', mode: 'linked', templateVersion: sourceToolId === 'design' ? sourceTemplateVersion : DEFAULT_DESIGN_TEMPLATE_VERSION },
    { id: 'phone-story', medium: 'phone-story', label: 'Phone vertical story', mode: 'linked', templateVersion: sourceToolId === 'design' ? sourceTemplateVersion : DEFAULT_DESIGN_TEMPLATE_VERSION },
    { id: 'calendar-invite', medium: 'calendar', label: 'Calendar invitation', mode: 'linked' },
  ];

  return {
    schema: MEDIUM_ADAPTATION_FORMAT,
    version: MEDIUM_ADAPTATION_VERSION,
    source,
    destinations: presets.map((p) => createDestinationPreset(source, p)),
  };
}

// ── Validation: duplicate IDs, iterative cycle/depth, limits, unavailable tools ─

export interface ValidateLinkedStoryOptions {
  availableTools?: ReadonlySet<string> | readonly string[];
  maxDestinations?: number;
  maxChainDepth?: number;
}

/**
 * Validate duplicate IDs, dependency cycles (iteratively), chain depth,
 * expansion limits, unavailable catalog tools, calendar URL safety,
 * unresolved override conflicts, and scoped missing data.
 */
export function validateLinkedStory(
  story: LinkedStoryV1,
  opts: ValidateLinkedStoryOptions = {},
): LinkedStoryValidationResult {
  const findings: LinkedStoryValidationFinding[] = [];
  const maxDestinations = opts.maxDestinations ?? MEDIUM_ADAPTATION_LIMITS.maxDestinations;
  const maxChainDepth = opts.maxChainDepth ?? MEDIUM_ADAPTATION_LIMITS.maxChainDepth;

  if (story.destinations.length > maxDestinations) {
    findings.push({
      code: 'expansion-limit-exceeded',
      severity: 'error',
      message: `Story has ${story.destinations.length} destinations, exceeding the limit of ${maxDestinations}.`,
    });
  }

  const translationCount = Object.keys(story.source.translations ?? {}).length;
  if (translationCount > MEDIUM_ADAPTATION_LIMITS.maxTranslations) {
    findings.push({
      code: 'expansion-limit-exceeded',
      severity: 'error',
      message: `Story has ${translationCount} translations, exceeding the limit of ${MEDIUM_ADAPTATION_LIMITS.maxTranslations}.`,
    });
  }

  const availableSet = opts.availableTools
    ? (opts.availableTools instanceof Set ? opts.availableTools : new Set(opts.availableTools))
    : null;

  const byId = new Map<string, AdaptedDestinationV1>();
  const duplicateIds = new Set<string>();
  for (const dest of story.destinations) {
    if (byId.has(dest.id)) {
      duplicateIds.add(dest.id);
      findings.push({
        code: 'duplicate-destination-id',
        severity: 'error',
        destinationId: dest.id,
        message: `Duplicate destination id "${dest.id}" is not allowed.`,
      });
    } else {
      byId.set(dest.id, dest);
    }
  }

  for (const dest of story.destinations) {
    if (dest.kindSupport === 'unknown') {
      findings.push({
        code: 'unknown-medium-preserved',
        severity: 'info',
        destinationId: dest.id,
        message: `Destination "${dest.label}" uses unknown medium "${dest.medium}"; preserved untouched.`,
      });
    }

    const overrideCount = Object.keys(dest.overrides).length;
    if (overrideCount > MEDIUM_ADAPTATION_LIMITS.maxOverridesPerDestination) {
      findings.push({
        code: 'expansion-limit-exceeded',
        severity: 'error',
        destinationId: dest.id,
        message: `Destination "${dest.label}" has ${overrideCount} overrides, exceeding the limit of ${MEDIUM_ADAPTATION_LIMITS.maxOverridesPerDestination}.`,
      });
    }

    // Only check catalog availability for catalog-backed tools (engine-native outputs like ICS need no catalog tool).
    if (availableSet && dest.engineKind === 'catalog-tool' && !availableSet.has(dest.toolId)) {
      findings.push({
        code: 'unavailable-tool',
        severity: dest.mode === 'copy' ? 'warning' : 'error',
        destinationId: dest.id,
        toolId: dest.toolId,
        message: dest.mode === 'copy'
          ? `Tool "${dest.toolId}" is unavailable for "${dest.label}", but the independent copy remains usable.`
          : `Tool "${dest.toolId}" is unavailable for linked destination "${dest.label}".`,
      });
    }

    if (isCalendarAdaptation(dest.adaptation)) {
      const urlVal = dest.resolvedValues.url;
      if (typeof urlVal === 'string' && urlVal.length > 0) {
        const check = sanitizeCalendarUrl(urlVal);
        if (!check.valid && check.warning) {
          findings.push({
            code: 'invalid-calendar-url',
            severity: 'error',
            destinationId: dest.id,
            message: `${dest.label}: ${check.warning}`,
          });
        }
      }
    }

    for (const conflict of dest.overrideConflicts) {
      if (conflict.status === 'unresolved') {
        findings.push({
          code: 'unresolved-override-conflict',
          severity: 'warning',
          destinationId: dest.id,
          message: `Unresolved override conflict on "${conflict.field}" in "${dest.label}".`,
        });
      }
    }

    for (const prompt of dest.missingPrompts) {
      findings.push({
        code: prompt.inputKind === 'timezone' && story.source.zonedDates?.timeZone ? 'invalid-timezone' : 'missing-destination-data',
        severity: prompt.severity === 'required' ? 'warning' : 'info',
        destinationId: dest.id,
        message: `${dest.label}: ${prompt.reason}`,
      });
    }

    for (const dep of dest.dependsOn ?? []) {
      if (!byId.has(dep)) {
        findings.push({
          code: 'unknown-dependency',
          severity: 'error',
          destinationId: dest.id,
          message: `Destination "${dest.label}" depends on unknown destination "${dep}".`,
        });
      }
    }
  }

  // Iterative 3-color DFS for cycle detection and chain depth (zero call-stack overflow risk).
  const color = new Map<string, 0 | 1 | 2>();
  const depthMemo = new Map<string, number>();
  const reportedCycles = new Set<string>();
  const reportedDepth = new Set<string>();

  for (const startDest of story.destinations) {
    if (duplicateIds.has(startDest.id)) continue;
    if ((color.get(startDest.id) ?? 0) !== 0) continue;

    interface Frame { id: string; nextIdx: number; maxChild: number }
    const frames: Frame[] = [{ id: startDest.id, nextIdx: 0, maxChild: 0 }];
    const pathStack: string[] = [startDest.id];
    color.set(startDest.id, 1);

    while (frames.length > 0) {
      const top = frames[frames.length - 1]!;
      const node = byId.get(top.id);
      const deps = node?.dependsOn ?? [];
      if (top.nextIdx < deps.length) {
        const dep = deps[top.nextIdx++]!;
        if (!byId.has(dep)) continue;
        const depState = color.get(dep) ?? 0;
        if (depState === 1) {
          const idx = pathStack.indexOf(dep);
          const cyclePath = [...pathStack.slice(Math.max(0, idx)), dep];
          const key = cyclePath.join('->');
          if (!reportedCycles.has(key)) {
            reportedCycles.add(key);
            findings.push({
              code: 'dependency-cycle',
              severity: 'error',
              destinationId: dep,
              cyclePath,
              message: `Destination dependency cycle detected: ${cyclePath.join(' -> ')}.`,
            });
          }
        } else if (depState === 2) {
          top.maxChild = Math.max(top.maxChild, 1 + (depthMemo.get(dep) ?? 0));
        } else {
          color.set(dep, 1);
          pathStack.push(dep);
          frames.push({ id: dep, nextIdx: 0, maxChild: 0 });
        }
      } else {
        frames.pop();
        pathStack.pop();
        color.set(top.id, 2);
        depthMemo.set(top.id, top.maxChild);
        if (top.maxChild > maxChainDepth && !reportedDepth.has(top.id)) {
          reportedDepth.add(top.id);
          findings.push({
            code: 'max-depth-exceeded',
            severity: 'error',
            destinationId: top.id,
            message: `Destination "${node?.label ?? top.id}" dependency depth (${top.maxChild}) exceeds maximum depth ${maxChainDepth}.`,
          });
        }
        if (frames.length > 0) {
          const parent = frames[frames.length - 1]!;
          parent.maxChild = Math.max(parent.maxChild, 1 + top.maxChild);
        }
      }
    }
  }

  const errors = findings.filter((f) => f.severity === 'error');
  const warnings = findings.filter((f) => f.severity === 'warning');
  return {
    valid: errors.length === 0,
    findings,
    errors,
    warnings,
  };
}

// ── Precise invalidation, impact planning, and safe propagation ──────────────

export type EventStoryPatch = Partial<Omit<EventStorySourceV1, 'eventId' | 'revision'>>;

function storyFieldEquals(a: unknown, b: unknown): boolean {
  return stableJson(a ?? null) === stableJson(b ?? null);
}

/** Diff two story sources at field granularity. */
export function diffStorySourceFields(before: EventStorySourceV1, after: EventStorySourceV1): StoryFieldKey[] {
  const changed: StoryFieldKey[] = [];
  for (const key of ALL_STORY_FIELDS) {
    if (!storyFieldEquals(before[key], after[key])) {
      changed.push(key);
    }
  }
  if (!storyFieldEquals(before.translations, after.translations)) {
    const langs = new Set([
      ...Object.keys(before.translations ?? {}),
      ...Object.keys(after.translations ?? {}),
    ]);
    const fieldMap: Record<TranslatableStoryField, StoryFieldKey> = {
      title: 'title',
      subtitle: 'subtitle',
      caption: 'caption',
      venue: 'venue',
      credit: 'credit',
      photoAlt: 'photo',
    };
    for (const lang of langs) {
      const prevT = before.translations?.[lang];
      const nextT = after.translations?.[lang];
      for (const [tf, sf] of Object.entries(fieldMap) as Array<[TranslatableStoryField, StoryFieldKey]>) {
        if (!storyFieldEquals(prevT?.[tf], nextT?.[tf]) && !changed.includes(sf)) {
          changed.push(sf);
        }
      }
    }
  }
  return changed;
}

/** Build an EventStoryPatch representing the difference from `saved` to `incoming`. */
export function buildPatchFromSourceDiff(
  saved: EventStorySourceV1,
  incoming: EventStorySourceV1,
): EventStoryPatch {
  const changed = diffStorySourceFields(saved, incoming);
  const patch: EventStoryPatch = {};
  for (const key of changed) {
    if (key === 'title') patch.title = incoming.title;
    else if (key === 'subtitle') patch.subtitle = incoming.subtitle;
    else if (key === 'caption') patch.caption = incoming.caption;
    else if (key === 'venue') patch.venue = incoming.venue;
    else if (key === 'zonedDates') patch.zonedDates = incoming.zonedDates ? deepClone(incoming.zonedDates) : undefined;
    else if (key === 'url') patch.url = incoming.url;
    else if (key === 'photo') patch.photo = incoming.photo ? deepClone(incoming.photo) : undefined;
    else if (key === 'credit') patch.credit = incoming.credit;
    else if (key === 'language') patch.language = incoming.language;
  }
  if (!storyFieldEquals(saved.translations, incoming.translations)) {
    patch.translations = incoming.translations ? deepClone(incoming.translations) : undefined;
  }
  if (!storyFieldEquals(saved.protections, incoming.protections)) {
    patch.protections = incoming.protections ? deepClone(incoming.protections) : undefined;
  }
  return patch;
}

function buildNextSource(source: EventStorySourceV1, patch: EventStoryPatch): EventStorySourceV1 {
  const nextLang = patch.language !== undefined ? normalizeLanguageTag(patch.language) : source.language;
  const nextTitle = patch.title !== undefined ? cleanString(patch.title) : source.title;
  const nextCaption = patch.caption !== undefined ? cleanString(patch.caption) : source.caption;
  const next: EventStorySourceV1 = {
    ...deepClone(source),
    ...deepClone(patch),
    eventId: source.eventId,
    revision: source.revision + 1,
    revisionTimestampIso: sanitizeRevisionIso(patch.revisionTimestampIso ?? nowRevisionIso()),
    language: nextLang,
    title: nextTitle,
    ...(nextCaption !== undefined ? { caption: nextCaption } : {}),
  };
  next.direction = patch.direction ?? detectTextDirection(next.language, `${next.title} ${next.caption ?? ''}`);
  return next;
}

function assertNoDuplicateDestinationIds(story: LinkedStoryV1): void {
  const seen = new Set<string>();
  for (const d of story.destinations) {
    if (seen.has(d.id)) {
      throw new Error(`Cannot mutate story with duplicate destination id "${d.id}". Resolve duplicates first.`);
    }
    seen.add(d.id);
  }
}

/**
 * Preview the exact impact of a source story change without mutating `story`.
 */
export function planSourceChange(
  story: LinkedStoryV1,
  patch: EventStoryPatch,
): ChangeImpactReportV1 {
  const nextSource = buildNextSource(story.source, patch);
  const changedFields = diffStorySourceFields(story.source, nextSource);
  const changedSet = new Set<StoryFieldKey>(changedFields);

  const destinations: DestinationChangeImpactV1[] = [];
  const invalidatedIds: string[] = [];
  const unaffectedIds: string[] = [];
  const detachedIds: string[] = [];
  const requiresDeliveryDecisionIds: string[] = [];
  const affectedApprovals: AffectedApprovalNotice[] = [];
  const affectedQueuedRevisions: AffectedQueuedRevisionNotice[] = [];

  for (const dest of story.destinations) {
    if (dest.mode === 'copy') {
      detachedIds.push(dest.id);
      destinations.push({
        destinationId: dest.id,
        label: dest.label,
        medium: dest.medium,
        mode: dest.mode,
        status: 'unchanged-detached',
        deliveryStatus: dest.delivery.status,
        requiresNewDeliveryDecision: false,
        readFieldsAffected: [],
        updatedFields: [],
        skippedOverrides: [],
        skippedProtected: [],
        previewBefore: dest.adaptation,
        previewAfter: dest.adaptation,
      });
      continue;
    }

    if (dest.kindSupport === 'unknown') {
      unaffectedIds.push(dest.id);
      destinations.push({
        destinationId: dest.id,
        label: dest.label,
        medium: dest.medium,
        mode: dest.mode,
        status: 'preserved-unknown',
        deliveryStatus: dest.delivery.status,
        requiresNewDeliveryDecision: false,
        readFieldsAffected: [],
        updatedFields: [],
        skippedOverrides: [],
        skippedProtected: [],
        previewBefore: dest.adaptation,
        previewAfter: dest.adaptation,
      });
      continue;
    }

    const localizedBefore = resolveLocalizedStory(story.source, dest.targetLanguage ?? story.source.language);
    const localizedAfter = resolveLocalizedStory(nextSource, dest.targetLanguage ?? nextSource.language);
    const allPolicies = collectAllEffectivePolicies(nextSource, dest);

    const readFieldsAffected: StoryFieldKey[] = [];
    const updatedFields: StoryFieldKey[] = [];
    const skippedOverrides: SkippedOverrideReport[] = [];
    const skippedProtected: SkippedProtectionReport[] = [];

    for (const m of dest.fieldMappings) {
      if (!changedSet.has(m.sourceField)) continue;
      const beforeVal = sourceValueForField(story.source, localizedBefore, m.sourceField, m.targetInput);
      const afterVal = sourceValueForField(nextSource, localizedAfter, m.sourceField, m.targetInput);
      if (storyFieldEquals(beforeVal, afterVal)) continue;

      if (!readFieldsAffected.includes(m.sourceField)) readFieldsAffected.push(m.sourceField);

      const wordsProt = findWordsProtection(allPolicies, m.targetInput, m.sourceField);
      if (wordsProt) {
        skippedProtected.push({
          targetInput: m.targetInput,
          sourceField: m.sourceField,
          constraintId: wordsProt.constraintId,
          tier: wordsProt.tier,
          preservedValue: wordsProt.expectedText ?? dest.resolvedValues[m.targetInput] ?? beforeVal,
          incomingSourceValue: afterVal,
          ...(wordsProt.authority ? { authority: deepClone(wordsProt.authority) } : {}),
        });
        continue;
      }

      const ov = dest.overrides[m.targetInput] ?? dest.overrides[m.sourceField];
      if (ov) {
        skippedOverrides.push({
          targetInput: m.targetInput,
          sourceField: m.sourceField,
          retainedValue: deepClone(ov.value),
          incomingSourceValue: afterVal,
          ...(ov.actor ? { actor: ov.actor } : {}),
        });
        continue;
      }

      if (!updatedFields.includes(m.sourceField)) updatedFields.push(m.sourceField);
    }

    if (readFieldsAffected.length === 0) {
      unaffectedIds.push(dest.id);
      destinations.push({
        destinationId: dest.id,
        label: dest.label,
        medium: dest.medium,
        mode: dest.mode,
        status: 'unaffected',
        deliveryStatus: dest.delivery.status,
        requiresNewDeliveryDecision: false,
        readFieldsAffected: [],
        updatedFields: [],
        skippedOverrides: [],
        skippedProtected: [],
        previewBefore: dest.adaptation,
        previewAfter: dest.adaptation,
      });
      continue;
    }

    if (updatedFields.length === 0) {
      unaffectedIds.push(dest.id);
      destinations.push({
        destinationId: dest.id,
        label: dest.label,
        medium: dest.medium,
        mode: dest.mode,
        status: 'skipped-by-protection-or-override',
        deliveryStatus: dest.delivery.status,
        requiresNewDeliveryDecision: false,
        readFieldsAffected,
        updatedFields: [],
        skippedOverrides,
        skippedProtected,
        previewBefore: dest.adaptation,
        previewAfter: dest.adaptation,
      });
      continue;
    }

    const candidateDest = evaluateDestination(nextSource, {
      ...dest,
      sourceRevision: nextSource.revision,
      sourceRevisionTimestampIso: nextSource.revisionTimestampIso,
    });

    const needsDeliveryDecision = isHeldDestination(dest);
    let affectedApproval: AffectedApprovalNotice | undefined;
    let affectedQueuedRevision: AffectedQueuedRevisionNotice | undefined;

    if (needsDeliveryDecision) {
      requiresDeliveryDecisionIds.push(dest.id);
      if (APPROVAL_HOLD_STATUSES.has(dest.delivery.status) || dest.delivery.approvalId) {
        affectedApproval = {
          destinationId: dest.id,
          destinationLabel: dest.label,
          deliveryStatus: dest.delivery.status,
          ...(dest.delivery.approvalId ? { approvalId: dest.delivery.approvalId } : {}),
          ...(dest.delivery.approvedRevision !== undefined ? { approvedRevision: dest.delivery.approvedRevision } : {}),
          ...(dest.delivery.approverName ? { approverName: dest.delivery.approverName } : {}),
          changedFields: [...updatedFields],
          actionRequired: 'Review changed fields and request re-approval before shipping.',
        };
        affectedApprovals.push(affectedApproval);
      }
      if (QUEUED_OR_SHIPPED_STATUSES.has(dest.delivery.status) || dest.delivery.scheduledJobId) {
        affectedQueuedRevision = {
          destinationId: dest.id,
          destinationLabel: dest.label,
          deliveryStatus: dest.delivery.status,
          ...(dest.delivery.scheduledJobId ? { scheduledJobId: dest.delivery.scheduledJobId } : {}),
          ...(dest.delivery.scheduledAt ? { scheduledAt: dest.delivery.scheduledAt } : {}),
          ...(dest.delivery.channel ? { channel: dest.delivery.channel } : {}),
          ...(dest.delivery.destinationName ? { destinationName: dest.delivery.destinationName } : {}),
          ...(dest.delivery.publishedUrl ? { publishedUrl: dest.delivery.publishedUrl } : {}),
          changedFields: [...updatedFields],
          requiresNewDeliveryDecision: true,
          message: `${dest.label} is ${dest.delivery.status} and will not change without a new delivery decision.`,
        };
        affectedQueuedRevisions.push(affectedQueuedRevision);
      }
    } else {
      invalidatedIds.push(dest.id);
    }

    destinations.push({
      destinationId: dest.id,
      label: dest.label,
      medium: dest.medium,
      mode: dest.mode,
      status: needsDeliveryDecision ? 'requires-delivery-decision' : 'invalidated',
      deliveryStatus: dest.delivery.status,
      requiresNewDeliveryDecision: needsDeliveryDecision,
      readFieldsAffected,
      updatedFields,
      skippedOverrides,
      skippedProtected,
      previewBefore: dest.adaptation,
      previewAfter: candidateDest.adaptation,
      ...(affectedApproval ? { affectedApproval } : {}),
      ...(affectedQueuedRevision ? { affectedQueuedRevision } : {}),
    });
  }

  const summaryParts: string[] = [];
  if (invalidatedIds.length > 0) summaryParts.push(`${invalidatedIds.length} affected`);
  if (requiresDeliveryDecisionIds.length > 0) summaryParts.push(`${requiresDeliveryDecisionIds.length} awaiting delivery decision`);
  if (unaffectedIds.length > 0) summaryParts.push(`${unaffectedIds.length} unaffected`);
  if (detachedIds.length > 0) summaryParts.push(`${detachedIds.length} detached`);

  return {
    eventId: story.source.eventId,
    fromRevision: story.source.revision,
    toRevision: nextSource.revision,
    changedFields,
    destinations,
    invalidatedIds,
    unaffectedIds,
    detachedIds,
    requiresDeliveryDecisionIds,
    affectedApprovals,
    affectedQueuedRevisions,
    summary: summaryParts.length > 0 ? summaryParts.join(', ') : 'No destination changes',
  };
}

export interface ApplySourceChangeOptions {
  deliveryDecisions?: Readonly<Record<string, DeliveryDecisionKind>>;
  workReferences?: Readonly<Record<string, string>>;
  decisionSyncStates?: Readonly<Record<string, DecisionSyncState>>;
}

/**
 * Apply a source story change safely using the exact invalidation plan and
 * unified delivery-hold policy.
 */
export function applySourceChange(
  story: LinkedStoryV1,
  patch: EventStoryPatch,
  opts: ApplySourceChangeOptions = {},
): { story: LinkedStoryV1; impact: ChangeImpactReportV1 } {
  assertNoDuplicateDestinationIds(story);
  const impact = planSourceChange(story, patch);
  const nextSource = buildNextSource(story.source, patch);
  const impactById = new Map(impact.destinations.map((d) => [d.destinationId, d]));

  const nextDestinations = story.destinations.map((dest) => {
    const itemImpact = impactById.get(dest.id);
    if (!itemImpact) return deepClone(dest);

    if (
      itemImpact.status === 'unchanged-detached'
      || itemImpact.status === 'preserved-unknown'
      || itemImpact.status === 'unaffected'
      || itemImpact.status === 'skipped-by-protection-or-override'
    ) {
      return deepClone(dest);
    }

    return applyMutationWithDeliveryPolicy(
      nextSource,
      dest,
      'source-change',
      (base) => {
        delete base.snapshotPinned;
        return evaluateDestination(nextSource, {
          ...base,
          sourceRevision: nextSource.revision,
          sourceRevisionTimestampIso: nextSource.revisionTimestampIso,
        });
      },
      {
        deliveryDecision: opts.deliveryDecisions?.[dest.id],
        workReferenceId: opts.workReferences?.[dest.id],
        decisionSyncState: opts.decisionSyncStates?.[dest.id],
      },
    );
  });

  return {
    story: {
      ...deepClone(story),
      source: nextSource,
      destinations: nextDestinations,
    },
    impact,
  };
}

// ── Overrides & conflict resolution (all routed through delivery policy) ─────

export interface SetOverrideOptions extends MutationDeliveryOptions {
  actor?: string;
  updatedAt?: string;
  note?: string;
  /**
   * When true and an existing override already exists with a different value
   * (even when actor and timestamp are both omitted), records an explicit
   * OverrideConflictV1 instead of silently overwriting.
   */
  detectConflict?: boolean;
  /**
   * Required to edit a field covered by a personal Plan 426 `words` pin on
   * this destination. Required policy rules can never be bypassed.
   */
  releasePersonalProtection?: boolean;
}

/** Set a per-field local override on one destination, respecting Plan 426 and delivery holds. */
export function setDestinationOverride(
  story: LinkedStoryV1,
  destinationId: string,
  field: string,
  value: unknown,
  opts: SetOverrideOptions = {},
): LinkedStoryV1 {
  assertNoDuplicateDestinationIds(story);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);

    const mapping = dest.fieldMappings.find((m) => m.targetInput === field || m.sourceField === field);
    const key = field.includes('.') ? field : (mapping?.targetInput ?? field);
    const allPolicies = collectAllEffectivePolicies(story.source, dest);
    const wordsProt = findWordsProtection(allPolicies, key, mapping?.sourceField);

    // Required Plan 426 words protection can never be overridden.
    if (wordsProt && wordsProt.tier === 'required') {
      return deepClone(dest);
    }
    // Personal Plan 426 words protection requires explicit release so no ghost override is recorded.
    if (wordsProt && wordsProt.tier === 'personal' && !opts.releasePersonalProtection) {
      return deepClone(dest);
    }

    const existing = dest.overrides[key];
    if (opts.detectConflict && existing && !storyFieldEquals(existing.value, value)) {
      const cloned = deepClone(dest);
      const localized = resolveLocalizedStory(story.source, cloned.targetLanguage ?? story.source.language);
      const sourceVal = mapping
        ? sourceValueForField(story.source, localized, mapping.sourceField, mapping.targetInput)
        : undefined;
      const conflictId = `conflict-${key}-${cloned.overrideConflicts.length + 1}`;
      cloned.overrideConflicts.push({
        id: conflictId,
        destinationId: cloned.id,
        field: key,
        ...(mapping ? { sourceField: mapping.sourceField } : {}),
        localValue: deepClone(existing.value),
        ...(existing.actor ? { localActor: existing.actor } : {}),
        ...(existing.updatedAt ? { localUpdatedAt: existing.updatedAt } : {}),
        incomingValue: deepClone(value),
        ...(opts.actor ? { incomingActor: opts.actor } : {}),
        ...(opts.updatedAt ? { incomingUpdatedAt: opts.updatedAt } : {}),
        sourceValue: sourceVal,
        status: 'unresolved',
      });
      return cloned;
    }

    return applyMutationWithDeliveryPolicy(
      story.source,
      dest,
      'override',
      (base) => {
        if (wordsProt && wordsProt.tier === 'personal' && opts.releasePersonalProtection) {
          base.releasedPersonalProtections = [
            ...(base.releasedPersonalProtections ?? []),
            wordsProt.constraintId,
          ];
        }
        base.overrides[key] = {
          field: key,
          ...(mapping ? { sourceField: mapping.sourceField } : {}),
          value: deepClone(value),
          baseSourceRevision: base.sourceRevision,
          ...(opts.actor ? { actor: opts.actor } : {}),
          ...(opts.updatedAt ? { updatedAt: opts.updatedAt } : {}),
          ...(opts.note ? { note: opts.note } : {}),
        };
        if (base.mode === 'copy' || isHeldDestination(dest) || base.snapshotPinned === true) {
          // Mutate ONLY the target field on the preserved baseline so unapproved source changes never sneak in!
          const nextValues = deepClone(base.resolvedValues);
          if (key.startsWith('zonedDates.')) {
            nextValues.zonedDates = applyNestedOverrides(nextValues.zonedDates, base.overrides, 'zonedDates');
          } else if (key.startsWith('photo.')) {
            nextValues.photo = applyNestedOverrides(nextValues.photo, base.overrides, 'photo');
          } else {
            nextValues[key] = deepClone(value);
          }
          return evaluateDestination(story.source, base, {
            overrideValues: nextValues,
            preserveTranslationStatus: true,
          });
        }
        return evaluateDestination(story.source, base);
      },
      opts,
    );
  });

  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

/** Merge competing override maps and surface conflicts explicitly (even without actor/timestamp). */
export function mergeDestinationOverrides(
  story: LinkedStoryV1,
  destinationId: string,
  incomingOverrides: Readonly<Record<string, FieldOverrideV1>>,
): LinkedStoryV1 {
  let current = deepClone(story);
  for (const [key, incoming] of Object.entries(incomingOverrides)) {
    current = setDestinationOverride(current, destinationId, key, incoming.value, {
      actor: incoming.actor,
      updatedAt: incoming.updatedAt,
      note: incoming.note,
      detectConflict: true,
    });
  }
  return current;
}

/** Resolve one recorded override conflict explicitly, respecting delivery holds. */
export function resolveOverrideConflict(
  story: LinkedStoryV1,
  destinationId: string,
  conflictId: string,
  resolution: 'keep-local' | 'take-incoming' | 'take-source' | 'manual',
  manualValue?: unknown,
  opts: MutationDeliveryOptions = {},
): LinkedStoryV1 {
  assertNoDuplicateDestinationIds(story);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const hasConflict = dest.overrideConflicts.some((c) => c.id === conflictId);
    if (!hasConflict) return deepClone(dest);

    return applyMutationWithDeliveryPolicy(
      story.source,
      dest,
      'conflict-resolution',
      (base) => {
        const conflict = base.overrideConflicts.find((c) => c.id === conflictId)!;
        let chosenValue: unknown;
        if (resolution === 'keep-local') {
          chosenValue = deepClone(conflict.localValue);
          base.overrides[conflict.field] = {
            field: conflict.field,
            ...(conflict.sourceField ? { sourceField: conflict.sourceField } : {}),
            value: chosenValue,
            baseSourceRevision: base.sourceRevision,
            ...(conflict.localActor ? { actor: conflict.localActor } : {}),
          };
        } else if (resolution === 'take-incoming') {
          chosenValue = deepClone(conflict.incomingValue);
          base.overrides[conflict.field] = {
            field: conflict.field,
            ...(conflict.sourceField ? { sourceField: conflict.sourceField } : {}),
            value: chosenValue,
            baseSourceRevision: base.sourceRevision,
            ...(conflict.incomingActor ? { actor: conflict.incomingActor } : {}),
          };
        } else if (resolution === 'take-source') {
          chosenValue = deepClone(conflict.sourceValue);
          delete base.overrides[conflict.field];
        } else {
          chosenValue = deepClone(manualValue);
          base.overrides[conflict.field] = {
            field: conflict.field,
            ...(conflict.sourceField ? { sourceField: conflict.sourceField } : {}),
            value: chosenValue,
            baseSourceRevision: base.sourceRevision,
          };
        }

        conflict.status = 'resolved';
        conflict.resolution = resolution;
        conflict.resolvedValue = chosenValue;

        if (base.mode === 'copy' || isHeldDestination(dest) || base.snapshotPinned === true) {
          const nextValues = deepClone(base.resolvedValues);
          nextValues[conflict.field] = chosenValue;
          return evaluateDestination(story.source, base, {
            overrideValues: nextValues,
            preserveTranslationStatus: true,
          });
        }
        return evaluateDestination(story.source, base);
      },
      opts,
    );
  });

  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

/** Clear one local override, restoring detached baseline on copies and respecting delivery holds. */
export function clearDestinationOverride(
  story: LinkedStoryV1,
  destinationId: string,
  field: string,
  opts: MutationDeliveryOptions = {},
): LinkedStoryV1 {
  assertNoDuplicateDestinationIds(story);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const mapping = dest.fieldMappings.find((m) => m.targetInput === field || m.sourceField === field);
    const key = field.includes('.') ? field : (mapping?.targetInput ?? field);

    return applyMutationWithDeliveryPolicy(
      story.source,
      dest,
      'override-clear',
      (base) => {
        delete base.overrides[key];
        if (mapping) delete base.overrides[mapping.sourceField];
        if (base.mode === 'copy') {
          const nextValues = deepClone(base.resolvedValues);
          if (base.detachedSnapshot && key in base.detachedSnapshot) {
            nextValues[key] = deepClone(base.detachedSnapshot[key]);
          }
          return evaluateDestination(story.source, base, {
            overrideValues: nextValues,
            preserveTranslationStatus: true,
          });
        }
        if (isHeldDestination(dest) || base.snapshotPinned === true) {
          const nextValues = deepClone(base.resolvedValues);
          if (mapping) {
            const localized = resolveLocalizedStory(story.source, base.targetLanguage ?? story.source.language);
            nextValues[key] = sourceValueForField(story.source, localized, mapping.sourceField, mapping.targetInput);
          }
          return evaluateDestination(story.source, base, {
            overrideValues: nextValues,
            preserveTranslationStatus: true,
          });
        }
        return evaluateDestination(story.source, base);
      },
      opts,
    );
  });
  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

// ── Detach & Relink with visible diff (preserving pre-existing overrides & holds) ─

/** Detach a linked destination into an independent copy that stays unchanged on source updates. */
export function detachDestination(story: LinkedStoryV1, destinationId: string): LinkedStoryV1 {
  assertNoDuplicateDestinationIds(story);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    if (dest.mode === 'copy') return deepClone(dest);
    const copied: AdaptedDestinationV1 = {
      ...deepClone(dest),
      mode: 'copy',
      detachedAtRevision: story.source.revision,
      detachedSnapshot: deepClone(dest.resolvedValues),
      detachedOverrideKeys: Object.keys(dest.overrides),
    };
    const digest = computeSemanticDigest(copied);
    return {
      ...copied,
      semanticDigest: digest,
      lineage: buildLineageForDestination(story.source, copied, digest),
    };
  });
  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

/** Compute a visible field-by-field diff before relinking a detached copy to the current source. */
export function computeRelinkDiff(story: LinkedStoryV1, destinationId: string): RelinkDiffReportV1 {
  const dest = story.destinations.find((d) => d.id === destinationId);
  if (!dest) {
    throw new Error(`Destination "${destinationId}" not found.`);
  }
  const localized = resolveLocalizedStory(story.source, dest.targetLanguage ?? story.source.language);
  const allPolicies = collectAllEffectivePolicies(story.source, dest);
  const preExistingOverrides = new Set(dest.detachedOverrideKeys ?? Object.keys(dest.overrides));
  const fields: RelinkFieldDiffV1[] = [];

  for (const m of dest.fieldMappings) {
    const localValue = dest.resolvedValues[m.targetInput];
    const sourceValue = sourceValueForField(story.source, localized, m.sourceField, m.targetInput);
    const snapValue = dest.detachedSnapshot?.[m.targetInput];
    const wordsProt = findWordsProtection(allPolicies, m.targetInput, m.sourceField);

    if (wordsProt) {
      fields.push({
        targetInput: m.targetInput,
        sourceField: m.sourceField,
        label: m.label,
        localValue: deepClone(localValue),
        sourceValue: deepClone(sourceValue),
        status: 'protected',
        recommendedChoice: 'keep-as-override',
        protectedBy: deepClone(wordsProt),
      });
      continue;
    }

    if (storyFieldEquals(localValue, sourceValue)) {
      fields.push({
        targetInput: m.targetInput,
        sourceField: m.sourceField,
        label: m.label,
        localValue: deepClone(localValue),
        sourceValue: deepClone(sourceValue),
        status: 'same',
        recommendedChoice: 'accept-source',
      });
      continue;
    }

    const hadPreExistingOverride = preExistingOverrides.has(m.targetInput)
      || preExistingOverrides.has(m.sourceField)
      || Boolean(dest.overrides[m.targetInput] || dest.overrides[m.sourceField]);
    const localEdited = hadPreExistingOverride || (snapValue !== undefined && !storyFieldEquals(localValue, snapValue));
    const sourceEdited = snapValue !== undefined && !storyFieldEquals(sourceValue, snapValue);
    const status: RelinkFieldDiffV1['status'] = localEdited && sourceEdited
      ? 'both-changed'
      : (localEdited ? 'local-changed' : 'source-changed');

    fields.push({
      targetInput: m.targetInput,
      sourceField: m.sourceField,
      label: m.label,
      localValue: deepClone(localValue),
      sourceValue: deepClone(sourceValue),
      status,
      recommendedChoice: localEdited ? 'keep-as-override' : 'accept-source',
    });
  }

  const diffCount = fields.filter((f) => f.status !== 'same').length;
  const requiresNewDeliveryDecision = isHeldDestination(dest) && diffCount > 0;

  return {
    destinationId: dest.id,
    label: dest.label,
    ...(dest.detachedAtRevision !== undefined ? { detachedAtRevision: dest.detachedAtRevision } : {}),
    currentSourceRevision: story.source.revision,
    deliveryStatus: dest.delivery.status,
    requiresNewDeliveryDecision,
    fields,
    hasDifferences: diffCount > 0,
    summary: diffCount === 0
      ? 'Copy matches current shared details.'
      : `${diffCount} field${diffCount === 1 ? '' : 's'} differ from shared details.`,
  };
}

export interface RelinkDestinationOptions extends MutationDeliveryOptions {
  /** Per-targetInput resolution: take source value or keep the copy's value as a local override. */
  fieldChoices?: Readonly<Record<string, 'accept-source' | 'keep-as-override'>>;
}

/** Relink a detached copy back to shared details, respecting delivery holds and pre-existing overrides. */
export function relinkDestination(
  story: LinkedStoryV1,
  destinationId: string,
  opts: RelinkDestinationOptions = {},
): { story: LinkedStoryV1; diff: RelinkDiffReportV1 } {
  assertNoDuplicateDestinationIds(story);
  const diff = computeRelinkDiff(story, destinationId);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);

    return applyMutationWithDeliveryPolicy(
      story.source,
      dest,
      'relink',
      (base) => {
        base.mode = 'linked';
        base.sourceRevision = story.source.revision;
        base.sourceRevisionTimestampIso = story.source.revisionTimestampIso;
        delete base.snapshotPinned;
        delete base.detachedAtRevision;
        delete base.detachedSnapshot;
        delete base.detachedOverrideKeys;

        for (const f of diff.fields) {
          if (f.status === 'same' || f.status === 'protected') continue;
          const choice = opts.fieldChoices?.[f.targetInput] ?? f.recommendedChoice;
          if (choice === 'keep-as-override') {
            base.overrides[f.targetInput] = {
              field: f.targetInput,
              sourceField: f.sourceField,
              value: deepClone(f.localValue),
              baseSourceRevision: story.source.revision,
              note: 'Kept during relink',
            };
          } else {
            delete base.overrides[f.targetInput];
          }
        }

        return evaluateDestination(story.source, base);
      },
      opts,
    );
  });

  return {
    story: {
      ...deepClone(story),
      destinations: nextDestinations,
    },
    diff,
  };
}

// ── Plan 431 lineage, safe Campaign BOM interchange, serialization & diff ────

/** Produce Plan 431 creative history edges for the story source and every derived piece. */
export function buildCreativeHistoryEdges(
  story: LinkedStoryV1,
  opts: { at?: number; actorName?: string } = {},
): CreativeHistoryEdgeInput[] {
  const project = `event:${story.source.eventId}`;
  const sourceRevision = `${story.source.sourceToolId}@r${story.source.revision}`;
  const edges: CreativeHistoryEdgeInput[] = [
    {
      project,
      revision: sourceRevision,
      scope: 'project',
      action: 'source',
      ...(opts.actorName ? { actor: { kind: 'creator', name: opts.actorName } } : {}),
      ...(opts.at !== undefined ? { at: opts.at } : {}),
      assertion: 'creator-statement',
      destination: story.source.title || story.source.eventId,
    },
  ];

  for (const dest of story.destinations) {
    edges.push({
      project: dest.lineage.project,
      revision: dest.lineage.revision,
      scope: 'project',
      origin: { ...dest.lineage.origin },
      action: dest.lineage.action,
      ...(opts.actorName ? { actor: { kind: 'creator', name: opts.actorName } } : {}),
      ...(opts.at !== undefined ? { at: opts.at } : {}),
      assertion: dest.lineage.assertion,
      destination: `${dest.label} (${dest.medium}, ${dest.mode})`,
    });
  }
  return edges;
}

/**
 * Export a LinkedStoryV1 to CampaignBomV1 JSON interchange format.
 * Generates source bindings ONLY for genuinely linked, unprotected,
 * non-overridden, same-language, unheld fields so `expandCampaignBom()` never
 * clobbers local overrides, protected text, localized values, copies, or held
 * deliveries.
 */
export function exportCampaignBomFromStory(story: LinkedStoryV1): CampaignBomV1 {
  const steps: CampaignBomV1['steps'] = [];
  for (const dest of story.destinations) {
    if (dest.kindSupport === 'unknown') continue;
    const printOut = isPrintAdaptation(dest.adaptation) ? dest.adaptation : null;
    const storyOut = isPhoneStoryAdaptation(dest.adaptation) ? dest.adaptation : null;
    const format: CampaignBomV1['steps'][number]['format'] = printOut
      ? printOut.format
      : dest.medium === 'calendar'
        ? 'ics'
        : 'png';

    const frozen = dest.mode === 'copy'
      || isHeldDestination(dest)
      || dest.snapshotPinned === true
      || Boolean(dest.targetLanguage && languageMatchKey(dest.targetLanguage) !== languageMatchKey(story.source.language));
    const allPolicies = collectAllEffectivePolicies(story.source, dest);

    const bindings: NonNullable<CampaignBomV1['steps'][number]['bindings']> = frozen
      ? []
      : dest.fieldMappings
          .filter((m) => {
            if (m.sourceField === 'zonedDates' || m.sourceField === 'photo') return false;
            if (dest.overrides[m.targetInput] || dest.overrides[m.sourceField]) return false;
            if (findWordsProtection(allPolicies, m.targetInput, m.sourceField)) return false;
            return true;
          })
          .map((m) => ({
            input: m.targetInput,
            from: { $field: m.sourceField },
          }));

    const stepValues: Record<string, unknown> = deepClone(dest.resolvedValues);
    if (printOut) {
      stepValues.__printSpec = {
        paperLabel: printOut.paperLabel,
        bleed: printOut.bleed,
        safeMargin: printOut.safeMargin,
        cropMarks: printOut.cropMarks,
        colorSpace: printOut.colorSpace,
      };
    } else if (storyOut) {
      stepValues.__phoneStorySpec = {
        aspectRatio: storyOut.aspectRatio,
        safeAreas: storyOut.safeAreas,
        pacing: storyOut.pacing,
        slides: storyOut.reflow.slides,
      };
    }
    if (dest.dependsOn?.length) {
      stepValues.__dependsOn = [...dest.dependsOn];
    }

    steps.push({
      id: dest.id.replace(/[^a-zA-Z0-9_-]+/g, '_'),
      name: dest.label,
      role: 'deliverable',
      toolId: dest.toolId.replace(/[^a-zA-Z0-9._-]+/g, '-'),
      format,
      ...(printOut
        ? {
            width: printOut.trimWidth,
            height: printOut.trimHeight,
            unit: printOut.unit,
            dpi: printOut.dpi,
          }
        : storyOut
          ? {
              width: storyOut.width,
              height: storyOut.height,
              unit: 'px' as const,
            }
          : {}),
      values: stepValues,
      ...(bindings.length > 0 ? { bindings } : {}),
    });
  }

  return {
    schema: 'lolly/campaign-bom-v1',
    version: 1,
    id: story.source.eventId.replace(/[^a-zA-Z0-9._-]+/g, '-'),
    name: story.source.title || story.source.eventId,
    fields: [
      { id: 'title', label: 'Title', type: 'text', required: true, default: story.source.title },
      { id: 'subtitle', label: 'Subtitle', type: 'text', default: story.source.subtitle ?? '' },
      { id: 'caption', label: 'Caption', type: 'longtext', default: story.source.caption ?? '' },
      { id: 'venue', label: 'Venue', type: 'text', default: story.source.venue ?? '' },
      { id: 'url', label: 'URL', type: 'url', default: story.source.url ?? '' },
      { id: 'credit', label: 'Photo credit', type: 'text', default: story.source.credit ?? '' },
      { id: 'language', label: 'Language', type: 'text', default: story.source.language },
    ],
    steps,
  };
}

const KNOWN_TOP_KEYS = new Set(['schema', 'version', 'source', 'destinations']);
const KNOWN_SOURCE_KEYS = new Set([
  'eventId', 'revision', 'revisionTimestampIso', 'sourceToolId', 'sourceTemplateVersion',
  'title', 'subtitle', 'caption', 'venue', 'zonedDates', 'url',
  'photo', 'credit', 'language', 'direction', 'translations', 'protections',
]);
const KNOWN_DEST_KEYS = new Set([
  'id', 'medium', 'engineKind', 'kindSupport', 'label', 'mode', 'toolId', 'templateVersion',
  'sourceEventId', 'sourceRevision', 'sourceRevisionTimestampIso', 'snapshotPinned', 'targetLanguage', 'dependsOn',
  'fieldMappings', 'options', 'overrides', 'overrideConflicts',
  'protectedFields', 'protectedPolicies', 'releasedPersonalProtections',
  'delivery', 'detachedAtRevision', 'detachedSnapshot', 'detachedOverrideKeys',
  'resolvedValues', 'adaptation', 'missingPrompts', 'translationStatus',
  'lineage', 'semanticDigest',
]);

/**
 * Serialize a LinkedStoryV1 to a portable JSON object.
 * Unknown future medium adaptations are written verbatim from their original
 * wire payload so consecutive round trips never recursively wrap them.
 */
export function serializeLinkedStory(story: LinkedStoryV1): Record<string, unknown> {
  const sourceOut: Record<string, unknown> = {
    ...(story.source.extra ? deepClone(story.source.extra) : {}),
    eventId: story.source.eventId,
    revision: story.source.revision,
    revisionTimestampIso: story.source.revisionTimestampIso,
    sourceToolId: story.source.sourceToolId,
    sourceTemplateVersion: story.source.sourceTemplateVersion,
    title: story.source.title,
    ...(story.source.subtitle !== undefined ? { subtitle: story.source.subtitle } : {}),
    ...(story.source.caption !== undefined ? { caption: story.source.caption } : {}),
    ...(story.source.venue !== undefined ? { venue: story.source.venue } : {}),
    ...(story.source.zonedDates ? { zonedDates: deepClone(story.source.zonedDates) } : {}),
    ...(story.source.url !== undefined ? { url: story.source.url } : {}),
    ...(story.source.photo ? { photo: deepClone(story.source.photo) } : {}),
    ...(story.source.credit !== undefined ? { credit: story.source.credit } : {}),
    language: story.source.language,
    ...(story.source.direction ? { direction: story.source.direction } : {}),
    ...(story.source.translations ? { translations: deepClone(story.source.translations) } : {}),
    ...(story.source.protections ? { protections: deepClone(story.source.protections) } : {}),
  };

  const destinationsOut = story.destinations.map((d) => {
    const cleanExtra: Record<string, unknown> = {};
    if (d.extra) {
      for (const [k, v] of Object.entries(d.extra)) {
        if (k !== '__rawAdaptation') cleanExtra[k] = deepClone(v);
      }
    }
    // Write original unknown medium wire payload verbatim (zero recursive wrapping!).
    const wireAdaptation = d.kindSupport === 'unknown'
      ? (isUnknownAdaptation(d.adaptation) && d.adaptation.rawPayload
        ? deepClone(d.adaptation.rawPayload)
        : (isRecord(d.extra?.__rawAdaptation) ? deepClone(d.extra.__rawAdaptation) : deepClone(d.adaptation)))
      : deepClone(d.adaptation);

    return {
      ...cleanExtra,
      id: d.id,
      medium: d.medium,
      engineKind: d.engineKind,
      kindSupport: d.kindSupport,
      label: d.label,
      mode: d.mode,
      toolId: d.toolId,
      templateVersion: d.templateVersion,
      sourceEventId: d.sourceEventId,
      sourceRevision: d.sourceRevision,
      sourceRevisionTimestampIso: d.sourceRevisionTimestampIso,
      ...(d.snapshotPinned ? { snapshotPinned: true } : {}),
      ...(d.targetLanguage ? { targetLanguage: d.targetLanguage } : {}),
      ...(d.dependsOn?.length ? { dependsOn: [...d.dependsOn] } : {}),
      fieldMappings: deepClone(d.fieldMappings),
      ...(d.options ? { options: deepClone(d.options) } : {}),
      overrides: deepClone(d.overrides),
      overrideConflicts: deepClone(d.overrideConflicts),
      protectedFields: deepClone(d.protectedFields),
      ...(d.protectedPolicies?.length ? { protectedPolicies: deepClone(d.protectedPolicies) } : {}),
      ...(d.releasedPersonalProtections?.length ? { releasedPersonalProtections: [...d.releasedPersonalProtections] } : {}),
      delivery: deepClone(d.delivery),
      ...(d.detachedAtRevision !== undefined ? { detachedAtRevision: d.detachedAtRevision } : {}),
      ...(d.detachedSnapshot ? { detachedSnapshot: deepClone(d.detachedSnapshot) } : {}),
      ...(d.detachedOverrideKeys?.length ? { detachedOverrideKeys: [...d.detachedOverrideKeys] } : {}),
      resolvedValues: deepClone(d.resolvedValues),
      adaptation: wireAdaptation,
      missingPrompts: deepClone(d.missingPrompts),
      translationStatus: deepClone(d.translationStatus),
      lineage: deepClone(d.lineage),
      semanticDigest: d.semanticDigest,
    };
  });

  return {
    ...(story.extra ? deepClone(story.extra) : {}),
    schema: MEDIUM_ADAPTATION_FORMAT,
    version: Math.max(MEDIUM_ADAPTATION_VERSION, Math.floor(story.version || MEDIUM_ADAPTATION_VERSION)),
    source: sourceOut,
    destinations: destinationsOut,
  };
}

function parseFieldMappings(raw: unknown, fallback: FieldMappingEntryV1[]): FieldMappingEntryV1[] {
  if (!Array.isArray(raw)) return fallback;
  const out: FieldMappingEntryV1[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (!isNonEmptyString(item.targetInput) || !isNonEmptyString(item.sourceField)) continue;
    if (!VALID_STORY_FIELDS_SET.has(item.sourceField)) continue;
    out.push({
      targetInput: item.targetInput.trim(),
      sourceField: item.sourceField as StoryFieldKey,
      label: isNonEmptyString(item.label) ? item.label.trim() : item.targetInput.trim(),
      ...(typeof item.required === 'boolean' ? { required: item.required } : {}),
      ...(typeof item.transform === 'string' ? { transform: item.transform } : {}),
    });
  }
  return out;
}

function parseTranslationStatus(raw: unknown, fallback: TranslationStatusV1): TranslationStatusV1 {
  if (!isRecord(raw)) return fallback;
  const requestedLanguage = isNonEmptyString(raw.requestedLanguage) ? raw.requestedLanguage.trim() : fallback.requestedLanguage;
  const resolvedLanguage = isNonEmptyString(raw.resolvedLanguage) ? raw.resolvedLanguage.trim() : fallback.resolvedLanguage;
  const direction: TextDirection = raw.direction === 'rtl' || raw.direction === 'ltr' ? raw.direction : fallback.direction;
  const complete = typeof raw.complete === 'boolean' ? raw.complete : fallback.complete;
  const missingFields = Array.isArray(raw.missingFields)
    ? raw.missingFields.filter((f): f is TranslatableStoryField => typeof f === 'string')
    : fallback.missingFields;
  const notices = Array.isArray(raw.notices)
    ? raw.notices.filter((n): n is string => typeof n === 'string')
    : fallback.notices;
  return { requestedLanguage, resolvedLanguage, direction, complete, missingFields, notices };
}

function parseDeliveryState(raw: unknown): DestinationDeliveryStateV1 {
  if (!isRecord(raw)) return { status: 'draft' };
  const status: DeliveryStatus = typeof raw.status === 'string' && VALID_DELIVERY_STATUSES.has(raw.status)
    ? (raw.status as DeliveryStatus)
    : 'draft';
  return {
    ...(deepClone(raw) as Partial<DestinationDeliveryStateV1>),
    status,
  };
}

function parseOverrides(raw: unknown, fallbackRevision: number): Record<string, FieldOverrideV1> {
  if (!isRecord(raw)) return {};
  const out: Record<string, FieldOverrideV1> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isRecord(v)) continue;
    const field = isNonEmptyString(v.field) ? v.field.trim() : k;
    out[k] = {
      field,
      ...(typeof v.sourceField === 'string' && VALID_STORY_FIELDS_SET.has(v.sourceField)
        ? { sourceField: v.sourceField as StoryFieldKey }
        : {}),
      value: deepClone(v.value),
      baseSourceRevision: typeof v.baseSourceRevision === 'number' && Number.isFinite(v.baseSourceRevision)
        ? Math.floor(v.baseSourceRevision)
        : fallbackRevision,
      ...(typeof v.updatedAt === 'string' ? { updatedAt: v.updatedAt } : {}),
      ...(typeof v.actor === 'string' ? { actor: v.actor } : {}),
      ...(typeof v.note === 'string' ? { note: v.note } : {}),
    };
  }
  return out;
}

function parseOverrideConflicts(raw: unknown, destId: string): OverrideConflictV1[] {
  if (!Array.isArray(raw)) return [];
  const out: OverrideConflictV1[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isRecord(item) || !isNonEmptyString(item.field)) continue;
    out.push({
      id: isNonEmptyString(item.id) ? item.id.trim() : `conflict-${i + 1}`,
      destinationId: isNonEmptyString(item.destinationId) ? item.destinationId.trim() : destId,
      field: item.field.trim(),
      ...(typeof item.sourceField === 'string' && VALID_STORY_FIELDS_SET.has(item.sourceField)
        ? { sourceField: item.sourceField as StoryFieldKey }
        : {}),
      localValue: deepClone(item.localValue),
      ...(typeof item.localActor === 'string' ? { localActor: item.localActor } : {}),
      ...(typeof item.localUpdatedAt === 'string' ? { localUpdatedAt: item.localUpdatedAt } : {}),
      incomingValue: deepClone(item.incomingValue),
      ...(typeof item.incomingActor === 'string' ? { incomingActor: item.incomingActor } : {}),
      ...(typeof item.incomingUpdatedAt === 'string' ? { incomingUpdatedAt: item.incomingUpdatedAt } : {}),
      ...(item.sourceValue !== undefined ? { sourceValue: deepClone(item.sourceValue) } : {}),
      status: item.status === 'resolved' ? 'resolved' : 'unresolved',
      ...(item.resolution === 'keep-local' || item.resolution === 'take-incoming' || item.resolution === 'take-source' || item.resolution === 'manual'
        ? { resolution: item.resolution }
        : {}),
      ...(item.resolvedValue !== undefined ? { resolvedValue: deepClone(item.resolvedValue) } : {}),
    });
  }
  return out;
}

function parseProtectedPolicies(rawPolicies: unknown, rawFields: unknown): ProtectedFieldPolicyV1[] {
  const out: ProtectedFieldPolicyV1[] = [];
  const push = (item: unknown): void => {
    if (!isRecord(item) || !isNonEmptyString(item.field) || !isNonEmptyString(item.kind)) return;
    out.push({
      field: item.field.trim(),
      constraintId: isNonEmptyString(item.constraintId) ? item.constraintId.trim() : `prot-${out.length + 1}`,
      kind: item.kind.trim(),
      tier: item.tier === 'required' ? 'required' : 'personal',
      ...(typeof item.objectId === 'string' ? { objectId: item.objectId } : {}),
      ...(typeof item.expectedText === 'string' ? { expectedText: item.expectedText } : {}),
      ...(isRecord(item.authority) ? { authority: deepClone(item.authority) as ManagedRuleAuthority } : {}),
      ...(typeof item.label === 'string' ? { label: item.label } : {}),
    });
  };
  if (Array.isArray(rawPolicies)) {
    for (const entry of rawPolicies) push(entry);
  }
  if (isRecord(rawFields)) {
    for (const entry of Object.values(rawFields)) push(entry);
  }
  return out;
}

/**
 * Parse a LinkedStoryV1 from JSON or an object, tolerating older clients and
 * unknown future mediums, bounding import sizes, and preserving frozen
 * detached/held adaptation and localization state verbatim.
 */
export function parseLinkedStory(raw: unknown): LinkedStoryV1 {
  const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!isRecord(parsed)) {
    throw new Error('Linked story payload must be a JSON object.');
  }

  const rawSource = isRecord(parsed.source) ? parsed.source : parsed;
  const sourceExtra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawSource)) {
    if (!KNOWN_SOURCE_KEYS.has(k) && k !== 'schema' && k !== 'version' && k !== 'destinations') {
      sourceExtra[k] = deepClone(v);
    }
  }

  const language = normalizeLanguageTag(typeof rawSource.language === 'string' ? rawSource.language : 'en');
  const title = cleanString(rawSource.title ?? '');
  const caption = typeof rawSource.caption === 'string' ? cleanString(rawSource.caption) : undefined;
  const sourceToolId = isNonEmptyString(rawSource.sourceToolId) ? rawSource.sourceToolId.trim() : 'design';
  const source: EventStorySourceV1 = {
    eventId: isNonEmptyString(rawSource.eventId) ? rawSource.eventId.trim() : 'event-legacy',
    revision: typeof rawSource.revision === 'number' && Number.isFinite(rawSource.revision) && rawSource.revision >= 1
      ? Math.floor(rawSource.revision)
      : 1,
    revisionTimestampIso: sanitizeRevisionIso(rawSource.revisionTimestampIso),
    sourceToolId,
    sourceTemplateVersion: isNonEmptyString(rawSource.sourceTemplateVersion)
      ? rawSource.sourceTemplateVersion.trim()
      : (sourceToolId === 'design' ? DEFAULT_DESIGN_TEMPLATE_VERSION : '1.0.0'),
    title,
    ...(typeof rawSource.subtitle === 'string' ? { subtitle: cleanString(rawSource.subtitle) } : {}),
    ...(caption !== undefined ? { caption } : {}),
    ...(typeof rawSource.venue === 'string' ? { venue: cleanString(rawSource.venue) } : {}),
    ...(readZonedDates(rawSource.zonedDates) ? { zonedDates: readZonedDates(rawSource.zonedDates) } : {}),
    ...(typeof rawSource.url === 'string' ? { url: cleanString(rawSource.url) } : {}),
    ...(readPhotoRef(rawSource.photo) ? { photo: readPhotoRef(rawSource.photo) } : {}),
    ...(typeof rawSource.credit === 'string' ? { credit: cleanString(rawSource.credit) } : {}),
    language,
    direction: rawSource.direction === 'rtl' || rawSource.direction === 'ltr'
      ? rawSource.direction
      : detectTextDirection(language, `${title} ${caption ?? ''}`),
    ...(isRecord(rawSource.translations) ? { translations: deepClone(rawSource.translations) as Record<string, EventStoryTranslationV1> } : {}),
    ...(Array.isArray(rawSource.protections)
      ? { protections: parseProtectedPolicies(rawSource.protections, undefined) }
      : {}),
    ...(Object.keys(sourceExtra).length > 0 ? { extra: sourceExtra } : {}),
  };

  const rawDests = Array.isArray(parsed.destinations) ? parsed.destinations : [];
  if (rawDests.length > MEDIUM_ADAPTATION_LIMITS.maxImportDestinationsHardCap) {
    throw new Error(
      `Imported story contains ${rawDests.length} destinations, exceeding hard import cap (${MEDIUM_ADAPTATION_LIMITS.maxImportDestinationsHardCap}).`,
    );
  }

  const destinations: AdaptedDestinationV1[] = [];

  for (let i = 0; i < rawDests.length; i++) {
    const rawDest = rawDests[i];
    if (!isRecord(rawDest)) continue;
    const medium: MediumKind = isNonEmptyString(rawDest.medium) ? rawDest.medium.trim() : 'unknown';
    const kindSupport: 'known' | 'unknown' = KNOWN_MEDIUM_SET.has(medium) ? 'known' : 'unknown';
    const engineKind: DestinationEngineKind = rawDest.engineKind === 'engine-native' || rawDest.engineKind === 'catalog-tool'
      ? rawDest.engineKind
      : defaultEngineKindForMedium(medium);

    const destExtra: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawDest)) {
      if (!KNOWN_DEST_KEYS.has(k)) destExtra[k] = deepClone(v);
    }

    // Store unknown future adaptation wire object completely verbatim (never heuristically unwrap properties).
    if (kindSupport === 'unknown' && isRecord(rawDest.adaptation)) {
      destExtra.__rawAdaptation = deepClone(rawDest.adaptation);
    }

    const id = isNonEmptyString(rawDest.id) ? rawDest.id.trim() : `${medium}-${i + 1}`;
    const mode: DestinationMode = rawDest.mode === 'copy' ? 'copy' : 'linked';
    const toolId = isNonEmptyString(rawDest.toolId) ? rawDest.toolId.trim() : defaultToolIdForMedium(medium);
    const templateVersion = isNonEmptyString(rawDest.templateVersion)
      ? rawDest.templateVersion.trim()
      : defaultTemplateVersionForMedium(medium, toolId);
    const options = isRecord(rawDest.options) ? deepClone(rawDest.options) : undefined;
    const fieldMappings = parseFieldMappings(rawDest.fieldMappings, defaultFieldMappingsForMedium(medium, options));
    const delivery = parseDeliveryState(rawDest.delivery);
    const policies = parseProtectedPolicies(rawDest.protectedPolicies, rawDest.protectedFields);
    const fallbackTranslation: TranslationStatusV1 = {
      requestedLanguage: normalizeLanguageTag(typeof rawDest.targetLanguage === 'string' ? rawDest.targetLanguage : source.language),
      resolvedLanguage: source.language,
      direction: detectTextDirection(typeof rawDest.targetLanguage === 'string' ? rawDest.targetLanguage : source.language, source.title),
      complete: true,
      missingFields: [],
      notices: [],
    };
    const storedTranslation = parseTranslationStatus(rawDest.translationStatus, fallbackTranslation);
    const destRevision = typeof rawDest.sourceRevision === 'number' && Number.isFinite(rawDest.sourceRevision)
      ? Math.floor(rawDest.sourceRevision)
      : source.revision;
    const destRevisionTimestampIso = isNonEmptyString(rawDest.sourceRevisionTimestampIso)
      ? sanitizeRevisionIso(rawDest.sourceRevisionTimestampIso)
      : source.revisionTimestampIso;

    const baseDest: AdaptedDestinationV1 = {
      id,
      medium,
      engineKind,
      kindSupport,
      label: isNonEmptyString(rawDest.label) ? rawDest.label.trim() : defaultLabelForMedium(medium),
      mode,
      toolId,
      templateVersion,
      sourceEventId: isNonEmptyString(rawDest.sourceEventId) ? rawDest.sourceEventId.trim() : source.eventId,
      sourceRevision: destRevision,
      sourceRevisionTimestampIso: destRevisionTimestampIso,
      ...(rawDest.snapshotPinned === true ? { snapshotPinned: true } : {}),
      ...(isNonEmptyString(rawDest.targetLanguage) ? { targetLanguage: rawDest.targetLanguage.trim() } : {}),
      ...(Array.isArray(rawDest.dependsOn)
        ? { dependsOn: rawDest.dependsOn.filter((x): x is string => isNonEmptyString(x)) }
        : {}),
      fieldMappings,
      ...(options ? { options } : {}),
      overrides: parseOverrides(rawDest.overrides, destRevision),
      overrideConflicts: parseOverrideConflicts(rawDest.overrideConflicts, id),
      protectedFields: summarizeProtectedFieldsMap(policies),
      protectedPolicies: policies,
      ...(Array.isArray(rawDest.releasedPersonalProtections)
        ? { releasedPersonalProtections: rawDest.releasedPersonalProtections.filter((x): x is string => isNonEmptyString(x)) }
        : {}),
      delivery,
      ...(typeof rawDest.detachedAtRevision === 'number' ? { detachedAtRevision: rawDest.detachedAtRevision } : {}),
      ...(isRecord(rawDest.detachedSnapshot) ? { detachedSnapshot: deepClone(rawDest.detachedSnapshot) } : {}),
      ...(Array.isArray(rawDest.detachedOverrideKeys)
        ? { detachedOverrideKeys: rawDest.detachedOverrideKeys.filter((x): x is string => isNonEmptyString(x)) }
        : {}),
      resolvedValues: isRecord(rawDest.resolvedValues) ? deepClone(rawDest.resolvedValues) : {},
      adaptation: {
        kind: medium,
        preserved: true,
        note: '',
        ...(isRecord(destExtra.__rawAdaptation) ? { rawPayload: deepClone(destExtra.__rawAdaptation) } : {}),
      },
      missingPrompts: [],
      translationStatus: storedTranslation,
      lineage: {
        project: `event:${source.eventId}`,
        revision: `${id}@r${destRevision}`,
        origin: { project: `event:${source.eventId}`, revision: `${source.sourceToolId}@r${destRevision}` },
        action: 'derived',
        medium,
        mode,
        sourceEventId: source.eventId,
        sourceRevision: destRevision,
        templateVersion,
        assertion: 'creator-statement',
      },
      semanticDigest: typeof rawDest.semanticDigest === 'string' ? rawDest.semanticDigest : '',
      ...(Object.keys(destExtra).length > 0 ? { extra: destExtra } : {}),
    };

    // Preserve frozen values AND frozen localization/direction for independent copies,
    // held outputs, and explicitly pinned promoted snapshots (not merely unaffected linked destinations!).
    const isFrozen = mode === 'copy'
      || (Object.keys(baseDest.resolvedValues).length > 0 && (DELIVERY_HOLD_STATUSES.has(delivery.status) || baseDest.snapshotPinned === true));
    const hasStoredTranslation = isRecord(rawDest.translationStatus);
    destinations.push(
      evaluateDestination(source, baseDest, {
        preserveValues: isFrozen,
        preserveTranslationStatus: isFrozen && hasStoredTranslation,
      }),
    );
  }

  const topExtra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (!KNOWN_TOP_KEYS.has(k)) topExtra[k] = deepClone(v);
  }

  const version = typeof parsed.version === 'number' && Number.isFinite(parsed.version) && parsed.version >= 1
    ? Math.floor(parsed.version)
    : MEDIUM_ADAPTATION_VERSION;

  return {
    schema: MEDIUM_ADAPTATION_FORMAT,
    version,
    source,
    destinations,
    ...(Object.keys(topExtra).length > 0 ? { extra: topExtra } : {}),
  };
}

/**
 * Compare two LinkedStoryV1 documents semantically (for example before offline
 * close and after offline reopen).
 */
export function compareSemanticOutputs(
  before: LinkedStoryV1,
  after: LinkedStoryV1,
): SemanticComparisonResult {
  const differences: SemanticDifferenceV1[] = [];

  for (const key of ALL_STORY_FIELDS) {
    if (!storyFieldEquals(before.source[key], after.source[key])) {
      differences.push({
        scope: 'source',
        field: key,
        before: before.source[key],
        after: after.source[key],
        message: `Source field "${key}" differs semantically.`,
      });
    }
  }

  const beforeMap = new Map(before.destinations.map((d) => [d.id, d]));
  const afterMap = new Map(after.destinations.map((d) => [d.id, d]));
  const allIds = new Set([...beforeMap.keys(), ...afterMap.keys()]);

  for (const id of allIds) {
    const a = beforeMap.get(id);
    const b = afterMap.get(id);
    if (!a || !b) {
      differences.push({
        scope: 'destination',
        destinationId: id,
        field: 'presence',
        before: a ? a.label : null,
        after: b ? b.label : null,
        message: `Destination "${id}" is missing on one side.`,
      });
      continue;
    }

    if (a.mode !== b.mode) {
      differences.push({
        scope: 'destination',
        destinationId: id,
        field: 'mode',
        before: a.mode,
        after: b.mode,
        message: `Destination "${id}" mode changed (${a.mode} vs ${b.mode}).`,
      });
    }

    if (a.delivery.status !== b.delivery.status) {
      differences.push({
        scope: 'destination',
        destinationId: id,
        field: 'delivery.status',
        before: a.delivery.status,
        after: b.delivery.status,
        message: `Destination "${id}" delivery status changed (${a.delivery.status} vs ${b.delivery.status}).`,
      });
    }

    if (!storyFieldEquals(a.adaptation, b.adaptation)) {
      differences.push({
        scope: 'destination',
        destinationId: id,
        field: 'adaptation',
        before: a.adaptation,
        after: b.adaptation,
        message: `Destination "${id}" adapted output differs semantically.`,
      });
    }

    if (a.semanticDigest !== b.semanticDigest) {
      differences.push({
        scope: 'destination',
        destinationId: id,
        field: 'semanticDigest',
        before: a.semanticDigest,
        after: b.semanticDigest,
        message: `Destination "${id}" semantic digest differs (${a.semanticDigest} vs ${b.semanticDigest}).`,
      });
    }
  }

  return {
    equivalent: differences.length === 0,
    differences,
  };
}
