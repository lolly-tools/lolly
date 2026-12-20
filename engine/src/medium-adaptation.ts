// SPDX-License-Identifier: MPL-2.0
/**
 * Portable linked-story and medium-specific adaptation model (Plan 428).
 *
 * Maintains one stable event or story source across linked or independent
 * medium destinations (print piece, phone vertical story, calendar invitation,
 * and a spoken summary / transcript hook for Plan 430). Supports zoned dates
 * across daylight-saving transitions, RTL and missing-translation honesty,
 * Plan 426 protected copy, field-level overrides with conflict tracking,
 * precise invalidation, detach/relink diffs, Plan 431 lineage edges, Work 88/89
 * approval and delivery holds, and forward-compatible parsing for older clients
 * and unknown future mediums.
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

export const MEDIUM_ADAPTATION_LIMITS = {
  maxDestinations: 24,
  maxChainDepth: 4,
  maxOverridesPerDestination: 64,
  maxTranslations: 32,
  maxTextChars: 8000,
} as const;

export const KNOWN_MEDIUM_KINDS = [
  'print',
  'phone-story',
  'calendar',
  'spoken-summary',
] as const;

export type KnownMediumKind = (typeof KNOWN_MEDIUM_KINDS)[number];
export type MediumKind = KnownMediumKind | (string & {});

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

export interface EventZonedDatesV1 {
  /** Wall-clock local ISO timestamp (YYYY-MM-DDTHH:mm[:ss]) or ISO-8601 instant. */
  start: string;
  /** Optional wall-clock local ISO timestamp or ISO-8601 instant. */
  end?: string;
  /** IANA timezone identifier, e.g. "Europe/Berlin" or "America/New_York". */
  timeZone?: string;
  /** True when the event spans whole calendar days without clock times. */
  allDay?: boolean;
  /** Default duration in minutes when end is omitted (default 60). */
  defaultDurationMinutes?: number;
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
  timeZone?: string;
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
    slides: StorySlideFrame[];
  };
  pacing: {
    totalDurationSeconds: number;
    slideCount: number;
    wordsPerSecond: number;
    reducedMotionFallback: 'static-frames';
  };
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
  pendingSourceRevision?: number;
  pendingDecision?: DeliveryDecisionKind;
  lastDecisionNote?: string;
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
  kindSupport: 'known' | 'unknown';
  label: string;
  mode: DestinationMode;
  toolId: string;
  templateVersion: string;
  sourceEventId: string;
  sourceRevision: number;
  targetLanguage?: string;
  dependsOn?: string[];
  fieldMappings: FieldMappingEntryV1[];
  options?: Record<string, unknown>;
  overrides: Record<string, FieldOverrideV1>;
  overrideConflicts: OverrideConflictV1[];
  protectedFields: Record<string, ProtectedFieldPolicyV1>;
  delivery: DestinationDeliveryStateV1;
  detachedAtRevision?: number;
  detachedSnapshot?: Record<string, unknown>;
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
  | 'dependency-cycle'
  | 'max-depth-exceeded'
  | 'expansion-limit-exceeded'
  | 'unavailable-tool'
  | 'unknown-dependency'
  | 'invalid-timezone'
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
  delivery?: Partial<DestinationDeliveryStateV1>;
  extra?: Record<string, unknown>;
}

// ── Internal helpers ─────────────────────────────────────────────────────────

const KNOWN_MEDIUM_SET = new Set<string>(KNOWN_MEDIUM_KINDS);
const RTL_LANG_PREFIXES = new Set([
  'ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ks', 'syr',
]);
const RTL_CHAR_RE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function deepClone<T>(value: T): T {
  return structuredClone(value);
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
  if (!start && !end && !timeZone) return undefined;
  return {
    start,
    ...(end !== undefined ? { end } : {}),
    ...(timeZone !== undefined ? { timeZone } : {}),
    ...(allDay !== undefined ? { allDay } : {}),
    ...(defaultDurationMinutes !== undefined ? { defaultDurationMinutes } : {}),
  };
}

function readPhotoRef(raw: unknown): EventPhotoRefV1 | undefined {
  if (!isRecord(raw)) return undefined;
  const assetId = typeof raw.assetId === 'string' ? raw.assetId : undefined;
  const src = typeof raw.src === 'string' ? raw.src : undefined;
  const alt = typeof raw.alt === 'string' ? raw.alt : undefined;
  const focalPoint = isRecord(raw.focalPoint)
    && typeof raw.focalPoint.x === 'number'
    && typeof raw.focalPoint.y === 'number'
    ? { x: raw.focalPoint.x, y: raw.focalPoint.y }
    : undefined;
  if (!assetId && !src && !alt && !focalPoint) return undefined;
  return {
    ...(assetId !== undefined ? { assetId } : {}),
    ...(src !== undefined ? { src } : {}),
    ...(alt !== undefined ? { alt } : {}),
    ...(focalPoint ? { focalPoint } : {}),
  };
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

// ── Timezone & DST resolution (pure Intl.DateTimeFormat) ─────────────────────

/** True when `timeZone` is accepted by the runtime's IANA timezone database. */
export function isValidIanaTimeZone(timeZone: string | undefined): boolean {
  if (!isNonEmptyString(timeZone)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timeZone.trim() }).format(new Date(0));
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

const WALL_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const ZONED_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i;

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

/**
 * Resolve a wall-clock or ISO date/time string in an IANA timezone,
 * accurately handling spring-forward gaps and fall-back folds.
 */
export function resolveZonedDateTime(input: string, timeZone: string): ResolvedZonedDateTime {
  const trimmed = input.trim();
  const tz = timeZone.trim();
  const warnings: string[] = [];

  if (!isValidIanaTimeZone(tz)) {
    return {
      input: trimmed,
      timeZone: tz,
      valid: false,
      epochMs: Number.NaN,
      utcIso: '',
      localIso: '',
      offsetMinutes: 0,
      offsetLabel: 'UTC+00:00',
      icsLocalStamp: '',
      icsUtcStamp: '',
      dstTransition: 'none',
      warnings: [`Unknown IANA timezone "${tz}".`],
    };
  }

  // Case 1: explicit offset or Z instant -> convert to exact zone local parts.
  if (ZONED_ISO_RE.test(trimmed)) {
    const epochMs = Date.parse(trimmed);
    if (Number.isNaN(epochMs)) {
      return {
        input: trimmed,
        timeZone: tz,
        valid: false,
        epochMs: Number.NaN,
        utcIso: '',
        localIso: '',
        offsetMinutes: 0,
        offsetLabel: 'UTC+00:00',
        icsLocalStamp: '',
        icsUtcStamp: '',
        dstTransition: 'none',
        warnings: [`Invalid zoned timestamp "${trimmed}".`],
      };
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
    return {
      input: trimmed,
      timeZone: tz,
      valid: false,
      epochMs: Number.NaN,
      utcIso: '',
      localIso: '',
      offsetMinutes: 0,
      offsetLabel: 'UTC+00:00',
      icsLocalStamp: '',
      icsUtcStamp: '',
      dstTransition: 'none',
      warnings: [`Unrecognized date/time format "${trimmed}".`],
    };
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
    target.month < 1 || target.month > 12 || target.day < 1 || target.day > 31
    || target.hour > 23 || target.minute > 59 || target.second > 59
  ) {
    return {
      input: trimmed,
      timeZone: tz,
      valid: false,
      epochMs: Number.NaN,
      utcIso: '',
      localIso: '',
      offsetMinutes: 0,
      offsetLabel: 'UTC+00:00',
      icsLocalStamp: '',
      icsUtcStamp: '',
      dstTransition: 'none',
      warnings: [`Out-of-range date/time components in "${trimmed}".`],
    };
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
    // Fall-back repeated hour: choose the earlier (first) occurrence and report both offsets.
    resolvedMs = Math.min(candEarlier, candLater);
    const otherMs = Math.max(candEarlier, candLater);
    dstTransition = 'fold';
    const firstOff = offsetMinutesAt(resolvedMs, tz);
    const secondOff = offsetMinutesAt(otherMs, tz);
    ambiguousOffsets = [firstOff, secondOff];
    warnings.push(
      `Local time ${formatLocalIso(target)} occurs twice in ${tz} during daylight-saving fall-back (${formatOffsetLabel(firstOff)} and ${formatOffsetLabel(secondOff)}); using the first occurrence.`,
    );
  } else if (matchEarlier) {
    resolvedMs = candEarlier;
  } else if (matchLater) {
    resolvedMs = candLater;
  } else {
    // Spring-forward gap: wall clock jumped forward over this local time.
    // Shift forward using the pre-transition offset (standard RFC-5545 / Temporal behavior).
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

/** Resolve an event's zoned start and end range, including DST boundary crossings. */
export function resolveEventDateRange(
  zonedDates?: EventZonedDatesV1,
  fallbackDurationMinutes = 60,
): ResolvedEventDateRange {
  if (!zonedDates || !isNonEmptyString(zonedDates.start) || !isNonEmptyString(zonedDates.timeZone)) {
    return {
      valid: false,
      ...(zonedDates?.timeZone ? { timeZone: zonedDates.timeZone } : {}),
      crossesDstTransition: false,
      offsetShiftMinutes: 0,
      warnings: [],
    };
  }

  const tz = zonedDates.timeZone.trim();
  const start = resolveZonedDateTime(zonedDates.start, tz);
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
    end = resolveZonedDateTime(zonedDates.end, tz);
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
    const durMin = Math.max(15, zonedDates.defaultDurationMinutes ?? fallbackDurationMinutes);
    const endMs = start.epochMs + durMin * 60_000;
    end = resolveZonedDateTime(new Date(endMs).toISOString(), tz);
  }

  if (end.epochMs < start.epochMs) {
    warnings.push('Event end time is earlier than start time.');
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
    timeZone: tz,
    start,
    end,
    durationMinutes,
    crossesDstTransition,
    offsetShiftMinutes,
    warnings,
  };
}

// ── Plan 426 protection extraction ───────────────────────────────────────────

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

function defaultToolIdForMedium(medium: MediumKind): string {
  switch (medium) {
    case 'print':
      return 'design';
    case 'phone-story':
      return 'design';
    case 'calendar':
      return 'calendar-invite';
    case 'spoken-summary':
      return 'spoken-summary';
    default:
      return `medium-${medium}`;
  }
}

// ── Medium adaptation engines ────────────────────────────────────────────────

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

function formatHumanDateSummary(zonedDates: EventZonedDatesV1 | undefined): string {
  if (!zonedDates || !isNonEmptyString(zonedDates.start)) return '';
  if (isNonEmptyString(zonedDates.timeZone) && isValidIanaTimeZone(zonedDates.timeZone)) {
    const range = resolveEventDateRange(zonedDates);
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
  }
  return zonedDates.end ? `${zonedDates.start} to ${zonedDates.end}` : zonedDates.start;
}

function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const limit = Math.max(10, Math.floor(maxCharsPerLine));
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    if (!cur) {
      if (word.length <= limit) {
        cur = word;
      } else {
        for (let i = 0; i < word.length; i += limit) {
          const slice = word.slice(i, i + limit);
          if (i + limit < word.length) lines.push(slice);
          else cur = slice;
        }
      }
      continue;
    }
    if (cur.length + 1 + word.length <= limit) {
      cur = `${cur} ${word}`;
    } else {
      lines.push(cur);
      cur = word;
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
  const width = Math.round(num(rawOptions?.width, 1080));
  const height = Math.round(num(rawOptions?.height, 1920));
  const safeTopPx = Math.round(num(rawOptions?.safeTopPx, 250));
  const safeBottomPx = Math.round(num(rawOptions?.safeBottomPx, 340));
  const safeSidePx = Math.round(num(rawOptions?.safeSidePx, 72));
  const maxCharsPerLine = Math.round(clamp(num(rawOptions?.maxCharsPerLine, 26), 14, 48));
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

  const headlineLines = wrapTextLines(title, Math.max(14, Math.floor(maxCharsPerLine * 0.72)));
  const captionLines = wrapTextLines(caption, maxCharsPerLine);

  const headlineFontPx = headlineLines.length <= 2 ? 76 : headlineLines.length <= 4 ? 62 : 52;
  const bodyFontPx = captionLines.length <= 4 ? 42 : 34;

  // Split long caption into multiple vertical story frames so text stays within safe areas.
  const maxBodyLinesPerSlide = 5;
  const slides: StorySlideFrame[] = [];
  if (captionLines.length <= maxBodyLinesPerSlide) {
    const words = countWords(`${title} ${caption} ${venue}`);
    const durationSeconds = Number(clamp(Math.ceil(words / wordsPerSecond) + 2, 5, 15).toFixed(1));
    slides.push({
      index: 0,
      heading: title,
      lines: captionLines,
      durationSeconds,
    });
  } else {
    for (let i = 0; i < captionLines.length; i += maxBodyLinesPerSlide) {
      const chunk = captionLines.slice(i, i + maxBodyLinesPerSlide);
      const slideHeading = i === 0 ? title : `${title} (${slides.length + 1})`;
      const words = countWords(`${slideHeading} ${chunk.join(' ')}`);
      const durationSeconds = Number(clamp(Math.ceil(words / wordsPerSecond) + 2, 5, 12).toFixed(1));
      slides.push({
        index: slides.length,
        heading: slideHeading,
        lines: chunk,
        durationSeconds,
      });
    }
  }

  const totalDurationSeconds = Number(
    slides.reduce((sum, s) => sum + s.durationSeconds, 0).toFixed(1),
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
        width: Math.max(0, width - safeSidePx * 2),
        height: Math.max(0, height - safeTopPx - safeBottomPx),
      },
      direction: translationStatus.direction,
      textAlign: translationStatus.direction === 'rtl' ? 'right' : 'left',
      language: translationStatus.requestedLanguage,
      reflow: {
        headlineLines,
        captionLines,
        headlineFontPx,
        bodyFontPx,
        slides,
      },
      pacing: {
        totalDurationSeconds,
        slideCount: slides.length,
        wordsPerSecond,
        reducedMotionFallback: 'static-frames',
      },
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
  values: Record<string, unknown>,
  translationStatus: TranslationStatusV1,
  rawOptions?: Record<string, unknown>,
): { output: CalendarAdaptationOutput; missingPrompts: MissingDataPromptV1[] } {
  const defaultDur = typeof rawOptions?.defaultDurationMinutes === 'number' && rawOptions.defaultDurationMinutes >= 15
    ? rawOptions.defaultDurationMinutes
    : 60;
  const prodId = isNonEmptyString(rawOptions?.prodId) ? rawOptions.prodId.trim() : '-//Lolly//Medium Adaptation 1.0//EN';

  const summary = cleanString(values.summary ?? values.title);
  const description = cleanString(values.description ?? values.caption);
  const location = cleanString(values.location ?? values.venue);
  const url = cleanString(values.url);
  const rawDates = readZonedDates(values.zonedDates);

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
  if (!rawDates || !isNonEmptyString(rawDates.timeZone)) {
    missingPrompts.push({
      destinationId: '',
      field: 'zonedDates.timeZone',
      sourceField: 'zonedDates',
      label: 'IANA timezone',
      reason: 'Calendar invitation requires an IANA timezone (for example Europe/Berlin) so attendees get the right local time across daylight-saving changes.',
      severity: 'required',
      inputKind: 'timezone',
    });
  } else if (!isValidIanaTimeZone(rawDates.timeZone)) {
    missingPrompts.push({
      destinationId: '',
      field: 'zonedDates.timeZone',
      sourceField: 'zonedDates',
      label: 'Valid IANA timezone',
      reason: `Timezone "${rawDates.timeZone}" is not a valid IANA timezone identifier.`,
      severity: 'required',
      inputKind: 'timezone',
    });
  }

  const resolvedRange = resolveEventDateRange(rawDates, defaultDur);
  const readyForIcs = Boolean(summary.trim() && resolvedRange.valid && resolvedRange.start && resolvedRange.end && resolvedRange.timeZone);

  if (!readyForIcs || !resolvedRange.start || !resolvedRange.end || !resolvedRange.timeZone) {
    return {
      output: {
        kind: 'calendar',
        direction: translationStatus.direction,
        language: translationStatus.requestedLanguage,
        resolvedRange,
        icsFields: null,
        icsText: null,
        readyForIcs: false,
      },
      missingPrompts,
    };
  }

  const safeUid = `${eventId.replace(/[^a-zA-Z0-9._-]+/g, '-')}@lolly.tools`;
  const icsFields: CalendarIcsFields = {
    uid: safeUid,
    sequence: Math.max(0, Math.floor(revision)),
    summary,
    description,
    location,
    url: /^https?:\/\//i.test(url.trim()) ? url.trim() : '',
    timeZone: resolvedRange.timeZone,
    dtStart: resolvedRange.start.icsLocalStamp,
    dtEnd: resolvedRange.end.icsLocalStamp,
    dtStartUtc: resolvedRange.start.icsUtcStamp,
    dtEndUtc: resolvedRange.end.icsUtcStamp,
    language: translationStatus.requestedLanguage,
    status: 'CONFIRMED',
  };

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${escapeIcsText(prodId)}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(icsFields.uid)}`,
    `SEQUENCE:${icsFields.sequence}`,
    `DTSTAMP:${icsFields.dtStartUtc}`,
    `DTSTART;TZID=${escapeIcsText(icsFields.timeZone)}:${icsFields.dtStart}`,
    `DTEND;TZID=${escapeIcsText(icsFields.timeZone)}:${icsFields.dtEnd}`,
    `SUMMARY;LANGUAGE=${escapeIcsText(icsFields.language)}:${escapeIcsText(icsFields.summary)}`,
  ];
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

function collectEffectiveProtections(
  source: EventStorySourceV1,
  destProtections: Record<string, ProtectedFieldPolicyV1>,
): Record<string, ProtectedFieldPolicyV1> {
  const merged: Record<string, ProtectedFieldPolicyV1> = {};
  for (const p of source.protections ?? []) {
    merged[p.field] = deepClone(p);
  }
  for (const [key, p] of Object.entries(destProtections)) {
    // Required rules always take precedence over personal rules.
    const existing = merged[key];
    if (!existing || p.tier === 'required' || existing.tier !== 'required') {
      merged[key] = deepClone(p);
    }
  }
  return merged;
}

function findProtectionForMapping(
  protections: Record<string, ProtectedFieldPolicyV1>,
  mapping: FieldMappingEntryV1,
): ProtectedFieldPolicyV1 | undefined {
  return protections[mapping.targetInput] ?? protections[mapping.sourceField];
}

function computeSemanticDigest(
  dest: Pick<
    AdaptedDestinationV1,
    | 'id'
    | 'medium'
    | 'mode'
    | 'toolId'
    | 'templateVersion'
    | 'targetLanguage'
    | 'resolvedValues'
    | 'adaptation'
    | 'overrides'
    | 'protectedFields'
    | 'delivery'
  >,
): string {
  return fnv1aHex(stableJson({
    id: dest.id,
    medium: dest.medium,
    mode: dest.mode,
    toolId: dest.toolId,
    templateVersion: dest.templateVersion,
    targetLanguage: dest.targetLanguage,
    resolvedValues: dest.resolvedValues,
    adaptation: dest.adaptation,
    overrides: Object.fromEntries(
      Object.entries(dest.overrides).map(([k, v]) => [k, { field: v.field, value: v.value, sourceField: v.sourceField }]),
    ),
    protectedFields: dest.protectedFields,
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
  opts?: { preserveValues?: boolean; overrideValues?: Record<string, unknown> },
): AdaptedDestinationV1 {
  const kindSupport: 'known' | 'unknown' = KNOWN_MEDIUM_SET.has(dest.medium) ? 'known' : 'unknown';
  const localized = resolveLocalizedStory(source, dest.targetLanguage ?? source.language);
  const effectiveProtections = collectEffectiveProtections(source, dest.protectedFields);

  let resolvedValues: Record<string, unknown>;
  if (opts?.overrideValues) {
    resolvedValues = deepClone(opts.overrideValues);
  } else if (opts?.preserveValues || dest.mode === 'copy') {
    resolvedValues = deepClone(dest.resolvedValues);
  } else {
    resolvedValues = {};
    for (const m of dest.fieldMappings) {
      const ov = dest.overrides[m.targetInput] ?? dest.overrides[m.sourceField];
      const prot = findProtectionForMapping(effectiveProtections, m);
      if (prot && prot.kind === 'words') {
        const preserved = prot.expectedText !== undefined
          ? prot.expectedText
          : (dest.resolvedValues[m.targetInput] !== undefined
            ? dest.resolvedValues[m.targetInput]
            : sourceValueForField(source, localized, m.sourceField, m.targetInput));
        resolvedValues[m.targetInput] = deepClone(preserved);
      } else if (ov) {
        resolvedValues[m.targetInput] = deepClone(ov.value);
      } else {
        resolvedValues[m.targetInput] = sourceValueForField(source, localized, m.sourceField, m.targetInput);
      }
    }
  }

  let adaptation: MediumAdaptationOutput;
  let missingPrompts: MissingDataPromptV1[] = [];

  if (kindSupport === 'unknown') {
    const rawPayload = isRecord(dest.extra?.rawAdaptation)
      ? deepClone(dest.extra.rawAdaptation)
      : (dest.adaptation.kind === dest.medium && 'rawPayload' in dest.adaptation
        ? deepClone(dest.adaptation.rawPayload)
        : undefined);
    adaptation = {
      kind: dest.medium,
      preserved: true,
      note: `Medium "${dest.medium}" is not built into this version; its data is preserved untouched.`,
      ...(rawPayload ? { rawPayload } : {}),
    };
  } else if (dest.medium === 'print') {
    const res = adaptPrintMedium(resolvedValues, localized.translationStatus, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  } else if (dest.medium === 'phone-story') {
    const res = adaptPhoneStoryMedium(resolvedValues, localized.translationStatus, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  } else if (dest.medium === 'calendar') {
    const res = adaptCalendarMedium(source.eventId, dest.sourceRevision, resolvedValues, localized.translationStatus, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  } else {
    const res = adaptSpokenSummaryMedium(resolvedValues, localized.translationStatus, dest.options);
    adaptation = res.output;
    missingPrompts = res.missingPrompts;
  }

  const scopedPrompts = missingPrompts.map((p) => ({ ...p, destinationId: dest.id }));
  const nextBase: AdaptedDestinationV1 = {
    ...dest,
    kindSupport,
    resolvedValues,
    adaptation,
    missingPrompts: scopedPrompts,
    translationStatus: localized.translationStatus,
  };
  const semanticDigest = computeSemanticDigest(nextBase);
  const lineage = buildLineageForDestination(source, nextBase, semanticDigest);

  return {
    ...nextBase,
    lineage,
    semanticDigest,
  };
}

// ── Public constructors & presets ────────────────────────────────────────────

/** Build one adapted destination preset for a given event story source. */
export function createDestinationPreset(
  source: EventStorySourceV1,
  input: DestinationPresetInput,
): AdaptedDestinationV1 {
  const id = isNonEmptyString(input.id) ? input.id.trim() : `${input.medium}-1`;
  const kindSupport: 'known' | 'unknown' = KNOWN_MEDIUM_SET.has(input.medium) ? 'known' : 'unknown';
  const mode: DestinationMode = input.mode === 'copy' ? 'copy' : 'linked';
  const fieldMappings = input.fieldMappings
    ? deepClone(input.fieldMappings)
    : defaultFieldMappingsForMedium(input.medium, input.options);
  const delivery: DestinationDeliveryStateV1 = {
    status: input.delivery?.status ?? 'draft',
    ...deepClone(input.delivery ?? {}),
  };

  const skeleton: AdaptedDestinationV1 = {
    id,
    medium: input.medium,
    kindSupport,
    label: isNonEmptyString(input.label) ? input.label.trim() : defaultLabelForMedium(input.medium),
    mode,
    toolId: isNonEmptyString(input.toolId) ? input.toolId.trim() : defaultToolIdForMedium(input.medium),
    templateVersion: isNonEmptyString(input.templateVersion) ? input.templateVersion.trim() : '1.0.0',
    sourceEventId: source.eventId,
    sourceRevision: source.revision,
    ...(isNonEmptyString(input.targetLanguage) ? { targetLanguage: input.targetLanguage.trim() } : {}),
    ...(input.dependsOn?.length ? { dependsOn: [...input.dependsOn] } : {}),
    fieldMappings,
    ...(input.options ? { options: deepClone(input.options) } : {}),
    overrides: input.overrides ? deepClone(input.overrides) : {},
    overrideConflicts: [],
    protectedFields: input.protectedFields ? deepClone(input.protectedFields) : {},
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
      templateVersion: isNonEmptyString(input.templateVersion) ? input.templateVersion.trim() : '1.0.0',
      assertion: 'creator-statement',
    },
    semanticDigest: '',
    ...(input.extra ? { extra: deepClone(input.extra) } : {}),
  };

  // First evaluate as linked to populate initial values, then freeze if copy.
  const evaluated = evaluateDestination(source, { ...skeleton, mode: 'linked' });
  if (mode === 'copy') {
    const copied: AdaptedDestinationV1 = {
      ...evaluated,
      mode: 'copy',
      detachedAtRevision: source.revision,
      detachedSnapshot: deepClone(evaluated.resolvedValues),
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
  rawSource: Omit<EventStorySourceV1, 'revision' | 'sourceToolId' | 'sourceTemplateVersion' | 'language'> & {
    revision?: number;
    sourceToolId?: string;
    sourceTemplateVersion?: string;
    language?: string;
  },
  destinations?: readonly DestinationPresetInput[],
): LinkedStoryV1 {
  const language = normalizeLanguageTag(rawSource.language);
  const source: EventStorySourceV1 = {
    eventId: isNonEmptyString(rawSource.eventId) ? rawSource.eventId.trim() : 'event-1',
    revision: typeof rawSource.revision === 'number' && Number.isFinite(rawSource.revision) && rawSource.revision >= 1
      ? Math.floor(rawSource.revision)
      : 1,
    sourceToolId: isNonEmptyString(rawSource.sourceToolId) ? rawSource.sourceToolId.trim() : 'design',
    sourceTemplateVersion: isNonEmptyString(rawSource.sourceTemplateVersion) ? rawSource.sourceTemplateVersion.trim() : '1.0.0',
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
    { id: 'print-piece', medium: 'print', label: 'Print piece', mode: 'linked' },
    { id: 'phone-story', medium: 'phone-story', label: 'Phone vertical story', mode: 'linked' },
    { id: 'calendar-invite', medium: 'calendar', label: 'Calendar invitation', mode: 'linked' },
  ];

  return {
    schema: MEDIUM_ADAPTATION_FORMAT,
    version: MEDIUM_ADAPTATION_VERSION,
    source,
    destinations: presets.map((p) => createDestinationPreset(source, p)),
  };
}

// ── Validation: cycles, depth, expansion limits, unavailable tools ───────────

export interface ValidateLinkedStoryOptions {
  availableTools?: ReadonlySet<string> | readonly string[];
  maxDestinations?: number;
  maxChainDepth?: number;
}

/**
 * Validate dependency cycles, chain depth, expansion limits, unavailable tools,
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
  for (const dest of story.destinations) {
    byId.set(dest.id, dest);
  }

  // Per-destination checks.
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

    if (availableSet && !availableSet.has(dest.toolId)) {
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

  // Cycle detection and chain depth check via 3-color DFS.
  const color = new Map<string, 0 | 1 | 2>();
  const depthMemo = new Map<string, number>();
  const stack: string[] = [];
  const reportedCycles = new Set<string>();

  const dfs = (id: string): number => {
    const state = color.get(id) ?? 0;
    if (state === 1) {
      const idx = stack.indexOf(id);
      const cyclePath = [...stack.slice(Math.max(0, idx)), id];
      const key = cyclePath.join('->');
      if (!reportedCycles.has(key)) {
        reportedCycles.add(key);
        findings.push({
          code: 'dependency-cycle',
          severity: 'error',
          destinationId: id,
          cyclePath,
          message: `Destination dependency cycle detected: ${cyclePath.join(' -> ')}.`,
        });
      }
      return 0;
    }
    if (state === 2) return depthMemo.get(id) ?? 0;

    color.set(id, 1);
    stack.push(id);
    const dest = byId.get(id);
    let maxChild = 0;
    for (const dep of dest?.dependsOn ?? []) {
      if (!byId.has(dep)) continue;
      maxChild = Math.max(maxChild, 1 + dfs(dep));
    }
    stack.pop();
    color.set(id, 2);
    depthMemo.set(id, maxChild);

    if (maxChild > maxChainDepth) {
      findings.push({
        code: 'max-depth-exceeded',
        severity: 'error',
        destinationId: id,
        message: `Destination "${dest?.label ?? id}" dependency depth (${maxChild}) exceeds maximum depth ${maxChainDepth}.`,
      });
    }
    return maxChild;
  };

  for (const dest of story.destinations) {
    if ((color.get(dest.id) ?? 0) === 0) dfs(dest.id);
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

function diffStorySourceFields(before: EventStorySourceV1, after: EventStorySourceV1): StoryFieldKey[] {
  const changed: StoryFieldKey[] = [];
  for (const key of ALL_STORY_FIELDS) {
    if (!storyFieldEquals(before[key], after[key])) {
      changed.push(key);
    }
  }
  // Check if translations changed for any specific translatable field.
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

function buildNextSource(source: EventStorySourceV1, patch: EventStoryPatch): EventStorySourceV1 {
  const nextLang = patch.language !== undefined ? normalizeLanguageTag(patch.language) : source.language;
  const nextTitle = patch.title !== undefined ? cleanString(patch.title) : source.title;
  const nextCaption = patch.caption !== undefined ? cleanString(patch.caption) : source.caption;
  const next: EventStorySourceV1 = {
    ...deepClone(source),
    ...deepClone(patch),
    eventId: source.eventId,
    revision: source.revision + 1,
    language: nextLang,
    title: nextTitle,
    ...(nextCaption !== undefined ? { caption: nextCaption } : {}),
  };
  next.direction = patch.direction ?? detectTextDirection(next.language, `${next.title} ${next.caption ?? ''}`);
  return next;
}

/**
 * Preview the exact impact of a source story change without mutating `story`.
 * Performs precise field-level invalidation, preserves overrides and Plan 426
 * protected copy, and surfaces Work 88 approvals and Work 89 queued/scheduled/
 * published deliveries requiring a new delivery decision.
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
    const effectiveProtections = collectEffectiveProtections(nextSource, dest.protectedFields);

    const readFieldsAffected: StoryFieldKey[] = [];
    const updatedFields: StoryFieldKey[] = [];
    const skippedOverrides: SkippedOverrideReport[] = [];
    const skippedProtected: SkippedProtectionReport[] = [];

    for (const m of dest.fieldMappings) {
      if (!changedSet.has(m.sourceField)) continue;
      // Ignore if destination has explicit targetLanguage and only source language changed without affecting this language's text.
      const beforeVal = sourceValueForField(story.source, localizedBefore, m.sourceField, m.targetInput);
      const afterVal = sourceValueForField(nextSource, localizedAfter, m.sourceField, m.targetInput);
      if (storyFieldEquals(beforeVal, afterVal)) continue;

      if (!readFieldsAffected.includes(m.sourceField)) readFieldsAffected.push(m.sourceField);

      const prot = findProtectionForMapping(effectiveProtections, m);
      if (prot && prot.kind === 'words') {
        skippedProtected.push({
          targetInput: m.targetInput,
          sourceField: m.sourceField,
          constraintId: prot.constraintId,
          tier: prot.tier,
          preservedValue: prot.expectedText ?? dest.resolvedValues[m.targetInput] ?? beforeVal,
          incomingSourceValue: afterVal,
          ...(prot.authority ? { authority: deepClone(prot.authority) } : {}),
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

    // Compute what the adapted output would look like if applied.
    const candidateDest = evaluateDestination(nextSource, {
      ...dest,
      sourceRevision: nextSource.revision,
    });

    const needsDeliveryDecision = DELIVERY_HOLD_STATUSES.has(dest.delivery.status);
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
  /**
   * Explicit per-destination delivery decisions for approved, queued,
   * scheduled, published, or delivered destinations. Omitted destinations
   * are held safely without mutating their delivered output.
   */
  deliveryDecisions?: Readonly<Record<string, DeliveryDecisionKind>>;
}

/**
 * Apply a source story change safely using the exact invalidation plan.
 * Detached copies never change; overrides and Plan 426 protected copy stay
 * intact; scheduled, published, delivered, and approved items never change
 * silently.
 */
export function applySourceChange(
  story: LinkedStoryV1,
  patch: EventStoryPatch,
  opts: ApplySourceChangeOptions = {},
): { story: LinkedStoryV1; impact: ChangeImpactReportV1 } {
  const impact = planSourceChange(story, patch);
  const nextSource = buildNextSource(story.source, patch);
  const impactById = new Map(impact.destinations.map((d) => [d.destinationId, d]));

  const nextDestinations = story.destinations.map((dest) => {
    const itemImpact = impactById.get(dest.id);
    if (!itemImpact) return deepClone(dest);

    if (itemImpact.status === 'unchanged-detached' || itemImpact.status === 'preserved-unknown') {
      return deepClone(dest);
    }

    if (itemImpact.status === 'unaffected' || itemImpact.status === 'skipped-by-protection-or-override') {
      return deepClone(dest);
    }

    if (itemImpact.status === 'requires-delivery-decision') {
      const decision = opts.deliveryDecisions?.[dest.id] ?? 'keep-delivered-as-is';
      if (decision === 'detach-copy') {
        const detached: AdaptedDestinationV1 = {
          ...deepClone(dest),
          mode: 'copy',
          detachedAtRevision: story.source.revision,
          detachedSnapshot: deepClone(dest.resolvedValues),
          delivery: {
            ...deepClone(dest.delivery),
            pendingDecision: 'detach-copy',
            lastDecisionNote: `Detached at revision ${story.source.revision} to keep delivered copy unchanged.`,
          },
        };
        const digest = computeSemanticDigest(detached);
        return {
          ...detached,
          semanticDigest: digest,
          lineage: buildLineageForDestination(story.source, detached, digest),
        };
      }
      // For keep-delivered-as-is, queue-new-revision, and request-reapproval:
      // NEVER mutate the already delivered/scheduled/published resolvedValues or adaptation silently.
      // Record the pending source revision and explicit queued revision / re-approval intent.
      const queuedRevisionId = decision === 'queue-new-revision'
        ? `${dest.id}-rev-${nextSource.revision}`
        : dest.delivery.queuedRevisionId;
      return {
        ...deepClone(dest),
        delivery: {
          ...deepClone(dest.delivery),
          pendingSourceRevision: nextSource.revision,
          pendingDecision: decision,
          ...(queuedRevisionId ? { queuedRevisionId } : {}),
          lastDecisionNote: decision === 'queue-new-revision'
            ? `Queued revision ${nextSource.revision} for explicit delivery without altering the live ${dest.delivery.status} output.`
            : decision === 'request-reapproval'
              ? `Requested re-approval for revision ${nextSource.revision}; current ${dest.delivery.status} output remains unchanged.`
              : `Held at revision ${dest.sourceRevision}; requires a new delivery decision.`,
        },
      };
    }

    // status === 'invalidated'
    return evaluateDestination(nextSource, {
      ...deepClone(dest),
      sourceRevision: nextSource.revision,
    });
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

// ── Overrides & conflict resolution ──────────────────────────────────────────

export interface SetOverrideOptions {
  actor?: string;
  updatedAt?: string;
  note?: string;
  /**
   * When set and an existing override already exists from a different actor
   * or newer base revision, records a visible OverrideConflictV1 instead of
   * silently overwriting.
   */
  detectConflict?: boolean;
}

/** Set a per-field local override on one destination, marking it beside the field. */
export function setDestinationOverride(
  story: LinkedStoryV1,
  destinationId: string,
  field: string,
  value: unknown,
  opts: SetOverrideOptions = {},
): LinkedStoryV1 {
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const cloned = deepClone(dest);
    const mapping = cloned.fieldMappings.find((m) => m.targetInput === field || m.sourceField === field);
    const key = mapping?.targetInput ?? field;

    // Never silently override a required Plan 426 words protection.
    const effectiveProtections = collectEffectiveProtections(story.source, cloned.protectedFields);
    const prot = mapping ? findProtectionForMapping(effectiveProtections, mapping) : effectiveProtections[key];
    if (prot && prot.kind === 'words' && prot.tier === 'required') {
      return cloned;
    }

    const existing = cloned.overrides[key];
    if (
      opts.detectConflict
      && existing
      && !storyFieldEquals(existing.value, value)
      && (existing.actor !== opts.actor || existing.updatedAt !== opts.updatedAt)
    ) {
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

    cloned.overrides[key] = {
      field: key,
      ...(mapping ? { sourceField: mapping.sourceField } : {}),
      value: deepClone(value),
      baseSourceRevision: story.source.revision,
      ...(opts.actor ? { actor: opts.actor } : {}),
      ...(opts.updatedAt ? { updatedAt: opts.updatedAt } : {}),
      ...(opts.note ? { note: opts.note } : {}),
    };

    if (cloned.mode === 'copy') {
      cloned.resolvedValues[key] = deepClone(value);
      return evaluateDestination(story.source, cloned, { preserveValues: true });
    }
    return evaluateDestination(story.source, cloned);
  });

  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

/** Merge two competing override maps (for example after offline edits) and surface conflicts explicitly. */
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

/** Resolve one recorded override conflict explicitly. */
export function resolveOverrideConflict(
  story: LinkedStoryV1,
  destinationId: string,
  conflictId: string,
  resolution: 'keep-local' | 'take-incoming' | 'take-source' | 'manual',
  manualValue?: unknown,
): LinkedStoryV1 {
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const cloned = deepClone(dest);
    const conflict = cloned.overrideConflicts.find((c) => c.id === conflictId);
    if (!conflict) return cloned;

    let chosenValue: unknown;
    if (resolution === 'keep-local') {
      chosenValue = deepClone(conflict.localValue);
      cloned.overrides[conflict.field] = {
        field: conflict.field,
        ...(conflict.sourceField ? { sourceField: conflict.sourceField } : {}),
        value: chosenValue,
        baseSourceRevision: story.source.revision,
        ...(conflict.localActor ? { actor: conflict.localActor } : {}),
      };
    } else if (resolution === 'take-incoming') {
      chosenValue = deepClone(conflict.incomingValue);
      cloned.overrides[conflict.field] = {
        field: conflict.field,
        ...(conflict.sourceField ? { sourceField: conflict.sourceField } : {}),
        value: chosenValue,
        baseSourceRevision: story.source.revision,
        ...(conflict.incomingActor ? { actor: conflict.incomingActor } : {}),
      };
    } else if (resolution === 'take-source') {
      chosenValue = deepClone(conflict.sourceValue);
      delete cloned.overrides[conflict.field];
    } else {
      chosenValue = deepClone(manualValue);
      cloned.overrides[conflict.field] = {
        field: conflict.field,
        ...(conflict.sourceField ? { sourceField: conflict.sourceField } : {}),
        value: chosenValue,
        baseSourceRevision: story.source.revision,
      };
    }

    conflict.status = 'resolved';
    conflict.resolution = resolution;
    conflict.resolvedValue = chosenValue;

    if (cloned.mode === 'copy') {
      cloned.resolvedValues[conflict.field] = chosenValue;
      return evaluateDestination(story.source, cloned, { preserveValues: true });
    }
    return evaluateDestination(story.source, cloned);
  });

  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

/** Clear one local override so the destination follows the linked source again. */
export function clearDestinationOverride(
  story: LinkedStoryV1,
  destinationId: string,
  field: string,
): LinkedStoryV1 {
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const cloned = deepClone(dest);
    const mapping = cloned.fieldMappings.find((m) => m.targetInput === field || m.sourceField === field);
    const key = mapping?.targetInput ?? field;
    delete cloned.overrides[key];
    if (mapping) delete cloned.overrides[mapping.sourceField];
    if (cloned.mode === 'copy') return cloned;
    return evaluateDestination(story.source, cloned);
  });
  return {
    ...deepClone(story),
    destinations: nextDestinations,
  };
}

// ── Detach & Relink with visible diff ────────────────────────────────────────

/** Detach a linked destination into an independent copy that stays unchanged on source updates. */
export function detachDestination(story: LinkedStoryV1, destinationId: string): LinkedStoryV1 {
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    if (dest.mode === 'copy') return deepClone(dest);
    const copied: AdaptedDestinationV1 = {
      ...deepClone(dest),
      mode: 'copy',
      detachedAtRevision: story.source.revision,
      detachedSnapshot: deepClone(dest.resolvedValues),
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
  const effectiveProtections = collectEffectiveProtections(story.source, dest.protectedFields);
  const fields: RelinkFieldDiffV1[] = [];

  for (const m of dest.fieldMappings) {
    const localValue = dest.resolvedValues[m.targetInput];
    const sourceValue = sourceValueForField(story.source, localized, m.sourceField, m.targetInput);
    const snapValue = dest.detachedSnapshot?.[m.targetInput];
    const prot = findProtectionForMapping(effectiveProtections, m);

    if (prot && prot.kind === 'words') {
      fields.push({
        targetInput: m.targetInput,
        sourceField: m.sourceField,
        label: m.label,
        localValue: deepClone(localValue),
        sourceValue: deepClone(sourceValue),
        status: 'protected',
        recommendedChoice: 'keep-as-override',
        protectedBy: deepClone(prot),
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

    const localEdited = snapValue !== undefined && !storyFieldEquals(localValue, snapValue);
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
  const requiresNewDeliveryDecision = DELIVERY_HOLD_STATUSES.has(dest.delivery.status) && diffCount > 0;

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

export interface RelinkDestinationOptions {
  /** Per-targetInput resolution: take source value or keep the copy's value as a local override. */
  fieldChoices?: Readonly<Record<string, 'accept-source' | 'keep-as-override'>>;
}

/** Relink a detached copy back to shared details using explicit per-field diff choices. */
export function relinkDestination(
  story: LinkedStoryV1,
  destinationId: string,
  opts: RelinkDestinationOptions = {},
): { story: LinkedStoryV1; diff: RelinkDiffReportV1 } {
  const diff = computeRelinkDiff(story, destinationId);
  const nextDestinations = story.destinations.map((dest) => {
    if (dest.id !== destinationId) return deepClone(dest);
    const cloned = deepClone(dest);
    cloned.mode = 'linked';
    cloned.sourceRevision = story.source.revision;
    delete cloned.detachedAtRevision;
    delete cloned.detachedSnapshot;

    for (const f of diff.fields) {
      if (f.status === 'same' || f.status === 'protected') continue;
      const choice = opts.fieldChoices?.[f.targetInput] ?? f.recommendedChoice;
      if (choice === 'keep-as-override') {
        cloned.overrides[f.targetInput] = {
          field: f.targetInput,
          sourceField: f.sourceField,
          value: deepClone(f.localValue),
          baseSourceRevision: story.source.revision,
          note: 'Kept during relink',
        };
      } else {
        delete cloned.overrides[f.targetInput];
      }
    }

    return evaluateDestination(story.source, cloned);
  });

  return {
    story: {
      ...deepClone(story),
      destinations: nextDestinations,
    },
    diff,
  };
}

// ── Plan 431 lineage, Campaign BOM interchange, serialization & semantic diff ─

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

/** Export a LinkedStoryV1 to CampaignBomV1 JSON interchange format for expert workflows. */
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
    const bindings: NonNullable<CampaignBomV1['steps'][number]['bindings']> = dest.fieldMappings
      .filter((m) => m.sourceField !== 'zonedDates' && m.sourceField !== 'photo')
      .map((m) => ({
        input: m.targetInput,
        from: { $field: m.sourceField },
      }));
    steps.push({
      id: dest.id.replace(/[^a-zA-Z0-9_-]+/g, '_'),
      name: dest.label,
      role: 'deliverable',
      toolId: dest.toolId,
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
      values: deepClone(dest.resolvedValues),
      bindings,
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
  'eventId', 'revision', 'sourceToolId', 'sourceTemplateVersion',
  'title', 'subtitle', 'caption', 'venue', 'zonedDates', 'url',
  'photo', 'credit', 'language', 'direction', 'translations', 'protections',
]);
const KNOWN_DEST_KEYS = new Set([
  'id', 'medium', 'kindSupport', 'label', 'mode', 'toolId', 'templateVersion',
  'sourceEventId', 'sourceRevision', 'targetLanguage', 'dependsOn',
  'fieldMappings', 'options', 'overrides', 'overrideConflicts',
  'protectedFields', 'delivery', 'detachedAtRevision', 'detachedSnapshot',
  'resolvedValues', 'adaptation', 'missingPrompts', 'translationStatus',
  'lineage', 'semanticDigest',
]);

/** Serialize a LinkedStoryV1 to a portable JSON object, preserving unknown fields losslessly. */
export function serializeLinkedStory(story: LinkedStoryV1): Record<string, unknown> {
  const sourceOut: Record<string, unknown> = {
    ...(story.source.extra ? deepClone(story.source.extra) : {}),
    eventId: story.source.eventId,
    revision: story.source.revision,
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

  const destinationsOut = story.destinations.map((d) => ({
    ...(d.extra ? deepClone(d.extra) : {}),
    id: d.id,
    medium: d.medium,
    kindSupport: d.kindSupport,
    label: d.label,
    mode: d.mode,
    toolId: d.toolId,
    templateVersion: d.templateVersion,
    sourceEventId: d.sourceEventId,
    sourceRevision: d.sourceRevision,
    ...(d.targetLanguage ? { targetLanguage: d.targetLanguage } : {}),
    ...(d.dependsOn?.length ? { dependsOn: [...d.dependsOn] } : {}),
    fieldMappings: deepClone(d.fieldMappings),
    ...(d.options ? { options: deepClone(d.options) } : {}),
    overrides: deepClone(d.overrides),
    overrideConflicts: deepClone(d.overrideConflicts),
    protectedFields: deepClone(d.protectedFields),
    delivery: deepClone(d.delivery),
    ...(d.detachedAtRevision !== undefined ? { detachedAtRevision: d.detachedAtRevision } : {}),
    ...(d.detachedSnapshot ? { detachedSnapshot: deepClone(d.detachedSnapshot) } : {}),
    resolvedValues: deepClone(d.resolvedValues),
    adaptation: deepClone(d.adaptation),
    missingPrompts: deepClone(d.missingPrompts),
    translationStatus: deepClone(d.translationStatus),
    lineage: deepClone(d.lineage),
    semanticDigest: d.semanticDigest,
  }));

  return {
    ...(story.extra ? deepClone(story.extra) : {}),
    schema: MEDIUM_ADAPTATION_FORMAT,
    version: Math.max(MEDIUM_ADAPTATION_VERSION, Math.floor(story.version || MEDIUM_ADAPTATION_VERSION)),
    source: sourceOut,
    destinations: destinationsOut,
  };
}

/**
 * Parse a LinkedStoryV1 from JSON or an object, tolerating older clients
 * (missing optional fields, older schema version) and unknown future mediums.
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
  const source: EventStorySourceV1 = {
    eventId: isNonEmptyString(rawSource.eventId) ? rawSource.eventId.trim() : 'event-legacy',
    revision: typeof rawSource.revision === 'number' && Number.isFinite(rawSource.revision) && rawSource.revision >= 1
      ? Math.floor(rawSource.revision)
      : 1,
    sourceToolId: isNonEmptyString(rawSource.sourceToolId) ? rawSource.sourceToolId.trim() : 'design',
    sourceTemplateVersion: isNonEmptyString(rawSource.sourceTemplateVersion) ? rawSource.sourceTemplateVersion.trim() : '1.0.0',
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
    ...(Array.isArray(rawSource.protections) ? { protections: deepClone(rawSource.protections) as ProtectedFieldPolicyV1[] } : {}),
    ...(Object.keys(sourceExtra).length > 0 ? { extra: sourceExtra } : {}),
  };

  const rawDests = Array.isArray(parsed.destinations) ? parsed.destinations : [];
  const destinations: AdaptedDestinationV1[] = [];

  for (let i = 0; i < rawDests.length; i++) {
    const rawDest = rawDests[i];
    if (!isRecord(rawDest)) continue;
    const medium: MediumKind = isNonEmptyString(rawDest.medium) ? rawDest.medium.trim() : 'unknown';
    const kindSupport: 'known' | 'unknown' = KNOWN_MEDIUM_SET.has(medium) ? 'known' : 'unknown';
    const destExtra: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawDest)) {
      if (!KNOWN_DEST_KEYS.has(k)) destExtra[k] = deepClone(v);
    }
    if (kindSupport === 'unknown' && isRecord(rawDest.adaptation)) {
      destExtra.rawAdaptation = deepClone(rawDest.adaptation);
    }

    const mode: DestinationMode = rawDest.mode === 'copy' ? 'copy' : 'linked';
    const options = isRecord(rawDest.options) ? deepClone(rawDest.options) : undefined;
    const fieldMappings = Array.isArray(rawDest.fieldMappings)
      ? (deepClone(rawDest.fieldMappings) as FieldMappingEntryV1[])
      : defaultFieldMappingsForMedium(medium, options);

    const delivery: DestinationDeliveryStateV1 = isRecord(rawDest.delivery)
      ? {
          status: (typeof rawDest.delivery.status === 'string' ? rawDest.delivery.status : 'draft') as DeliveryStatus,
          ...(deepClone(rawDest.delivery) as Partial<DestinationDeliveryStateV1>),
        }
      : { status: 'draft' };

    const baseDest: AdaptedDestinationV1 = {
      id: isNonEmptyString(rawDest.id) ? rawDest.id.trim() : `${medium}-${i + 1}`,
      medium,
      kindSupport,
      label: isNonEmptyString(rawDest.label) ? rawDest.label.trim() : defaultLabelForMedium(medium),
      mode,
      toolId: isNonEmptyString(rawDest.toolId) ? rawDest.toolId.trim() : defaultToolIdForMedium(medium),
      templateVersion: isNonEmptyString(rawDest.templateVersion) ? rawDest.templateVersion.trim() : '1.0.0',
      sourceEventId: isNonEmptyString(rawDest.sourceEventId) ? rawDest.sourceEventId.trim() : source.eventId,
      sourceRevision: typeof rawDest.sourceRevision === 'number' && Number.isFinite(rawDest.sourceRevision)
        ? Math.floor(rawDest.sourceRevision)
        : source.revision,
      ...(isNonEmptyString(rawDest.targetLanguage) ? { targetLanguage: rawDest.targetLanguage.trim() } : {}),
      ...(Array.isArray(rawDest.dependsOn)
        ? { dependsOn: rawDest.dependsOn.filter((x): x is string => isNonEmptyString(x)) }
        : {}),
      fieldMappings,
      ...(options ? { options } : {}),
      overrides: isRecord(rawDest.overrides) ? (deepClone(rawDest.overrides) as Record<string, FieldOverrideV1>) : {},
      overrideConflicts: Array.isArray(rawDest.overrideConflicts)
        ? (deepClone(rawDest.overrideConflicts) as OverrideConflictV1[])
        : [],
      protectedFields: isRecord(rawDest.protectedFields)
        ? (deepClone(rawDest.protectedFields) as Record<string, ProtectedFieldPolicyV1>)
        : {},
      delivery,
      ...(typeof rawDest.detachedAtRevision === 'number' ? { detachedAtRevision: rawDest.detachedAtRevision } : {}),
      ...(isRecord(rawDest.detachedSnapshot) ? { detachedSnapshot: deepClone(rawDest.detachedSnapshot) } : {}),
      resolvedValues: isRecord(rawDest.resolvedValues) ? deepClone(rawDest.resolvedValues) : {},
      adaptation: {
        kind: medium,
        preserved: true,
        note: '',
        ...(kindSupport === 'unknown' && isRecord(rawDest.adaptation) ? { rawPayload: deepClone(rawDest.adaptation) } : {}),
      },
      missingPrompts: [],
      translationStatus: {
        requestedLanguage: normalizeLanguageTag(typeof rawDest.targetLanguage === 'string' ? rawDest.targetLanguage : source.language),
        resolvedLanguage: source.language,
        direction: detectTextDirection(typeof rawDest.targetLanguage === 'string' ? rawDest.targetLanguage : source.language, source.title),
        complete: true,
        missingFields: [],
        notices: [],
      },
      lineage: {
        project: `event:${source.eventId}`,
        revision: `${medium}-${i + 1}@r${source.revision}`,
        origin: { project: `event:${source.eventId}`, revision: `${source.sourceToolId}@r${source.revision}` },
        action: 'derived',
        medium,
        mode,
        sourceEventId: source.eventId,
        sourceRevision: source.revision,
        templateVersion: '1.0.0',
        assertion: 'creator-statement',
      },
      semanticDigest: typeof rawDest.semanticDigest === 'string' ? rawDest.semanticDigest : '',
      ...(Object.keys(destExtra).length > 0 ? { extra: destExtra } : {}),
    };

    // Preserve standalone copy values or held/delivered destination values cleanly on reopen.
    const preserveValues = mode === 'copy'
      || (Object.keys(baseDest.resolvedValues).length > 0 && DELIVERY_HOLD_STATUSES.has(delivery.status));
    destinations.push(evaluateDestination(source, baseDest, { preserveValues }));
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
 * close and after offline reopen), checking source fields, medium outputs,
 * link/copy modes, overrides, protections, and delivery status.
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
