// SPDX-License-Identifier: MPL-2.0
/**
 * Document Model Step 3 contracts (`OutcomeV1`, `FindingV1`, `TypedPayloadRecordV1`,
 * `PatchEnvelopeV1`, `PolicyWaiverV1`, and `RetainedPackageStateV1`) for Plan 276.
 *
 * Pure data shapes, normalisers, and deterministic validators with zero DOM, fs, or network I/O.
 */

import type { Scalar } from './canvas-op-v1.ts';
import type { CheckFindingV1 } from './check-v1.ts';
import type { DesignFindingV1 } from './design-v1.ts';
import type { FileFactsV1, FileOperationFindingV1 } from './file-v1.ts';
import type { Finding as PreflightFinding } from './preflight.ts';

export const OUTCOME_CONTRACT_VERSION = 1 as const;
export const RETAINED_PACKAGE_VERSION = 1 as const;

export type FindingSeverityV1 = 'info' | 'warning' | 'error';
export type PolicyAuthorityV1 = 'local-person' | 'work-administrator' | 'template-author';

export interface FindingWaiverRecordV1 {
  authority: 'local-person' | 'work-administrator';
  fingerprint: string;
  reason?: string;
}

export interface FindingV1 {
  code: string;
  severity: FindingSeverityV1;
  message: string;
  family?: string;
  path?: string;
  targetId?: string;
  ruleId?: string;
  waived?: FindingWaiverRecordV1;
  evidence?: Record<string, Scalar>;
}

export function findingFromFileOp(f: FileOperationFindingV1): FindingV1 {
  return {
    code: f.code,
    severity: f.severity,
    message: f.message,
    family: 'file-operation',
  };
}

export function findingFromPreflight(f: PreflightFinding): FindingV1 {
  const ev: Record<string, Scalar> = {};
  if (f.evidence) {
    for (const [k, v] of Object.entries(f.evidence)) {
      if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        ev[k] = v;
      }
    }
  }
  return {
    code: f.id,
    severity: f.severity === 'warn' ? 'warning' : f.severity,
    message: f.message,
    family: 'preflight',
    ...(f.inputId ? { targetId: f.inputId } : {}),
    ...(f.rowIndex !== undefined ? { path: `/rows/${f.rowIndex}` } : {}),
    ...(Object.keys(ev).length > 0 ? { evidence: ev } : {}),
  };
}

export function findingFromCheck(f: CheckFindingV1): FindingV1 {
  const ev: Record<string, Scalar> = {};
  if (f.evidence) {
    for (const [k, v] of Object.entries(f.evidence)) {
      if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        ev[k] = v;
      }
    }
  }
  return {
    code: f.code,
    severity: f.severity === 'warn' ? 'warning' : f.severity,
    message: f.message,
    family: f.family,
    ...(f.path ? { path: f.path } : {}),
    ...(f.layerId ? { targetId: f.layerId } : {}),
    ...(f.origin?.id ? { ruleId: f.origin.id } : {}),
    ...(Object.keys(ev).length > 0 ? { evidence: ev } : {}),
  };
}

export function findingFromDesign(f: DesignFindingV1): FindingV1 {
  return {
    code: f.id,
    severity: f.severity === 'warn' ? 'warning' : f.severity,
    message: f.message,
    family: 'design',
    path: f.path,
    ...(f.layerId ? { targetId: f.layerId } : {}),
  };
}

// ── OutcomeV1 (R5, C3) ────────────────────────────────────────────────────────

export const TERMINATION_STATES = ['succeeded', 'partial', 'failed', 'cancelled', 'blocked'] as const;
export type TerminationV1 = (typeof TERMINATION_STATES)[number];

export type ArtifactCommitStateV1 = 'committed' | 'retained-from-prior-attempt' | 'superseded';
export type ExternalEffectStateV1 = 'recorded' | 'pending' | 'unavailable' | 'not-applicable' | 'unknown';

export interface OutcomeArtifactV1 {
  id: string;
  role: string;
  facts: FileFactsV1;
  destination?: string;
  attemptId: string;
  state: ArtifactCommitStateV1;
}

export interface ExternalEffectV1 {
  kind: string;
  target: string;
  state: ExternalEffectStateV1;
  detail?: string;
}

export interface OutcomeAttemptV1 {
  id: string;
  number: number;
  resumable: boolean;
  idempotencyKey?: string;
}

export interface OutcomeRecordingV1 {
  capture: 'none' | 'summary' | 'full';
  retention: 'ephemeral' | 'session' | 'package' | 'audit';
  replay: 'none' | 'deterministic-inputs' | 'recorded-receipt';
}

export interface OutcomeV1<TResult = unknown> {
  version: typeof OUTCOME_CONTRACT_VERSION;
  operation: string;
  termination: TerminationV1;
  result?: TResult;
  artifacts: readonly OutcomeArtifactV1[];
  effects: readonly ExternalEffectV1[];
  findings: readonly FindingV1[];
  attempt: OutcomeAttemptV1;
  recording: OutcomeRecordingV1;
  authority?: PolicyAuthorityV1;
}

const TERMINATION_SET = new Set<string>(TERMINATION_STATES);

export function validateOutcomeV1<TResult = unknown>(outcome: OutcomeV1<TResult>): OutcomeV1<TResult> {
  if (!outcome || typeof outcome !== 'object') throw new Error('Invalid OutcomeV1.');
  if (outcome.version !== OUTCOME_CONTRACT_VERSION) {
    throw new Error(`Expected OutcomeV1 version ${OUTCOME_CONTRACT_VERSION}.`);
  }
  if (typeof outcome.operation !== 'string' || !outcome.operation.trim()) {
    throw new Error('OutcomeV1 requires a non-empty operation name.');
  }
  if (!TERMINATION_SET.has(outcome.termination)) {
    throw new Error(`Invalid OutcomeV1 termination "${String(outcome.termination)}".`);
  }
  if (!Array.isArray(outcome.artifacts) || !Array.isArray(outcome.effects) || !Array.isArray(outcome.findings)) {
    throw new Error('OutcomeV1 requires artifacts, effects, and findings arrays.');
  }
  // C3 invariant: if any new artifact was committed on this attempt and the run did not fully
  // succeed, termination must be 'partial' (not 'cancelled'), preserving the committed artifact list.
  const committedThisAttempt = outcome.artifacts.some(
    (a) => a.state === 'committed' && a.attemptId === outcome.attempt.id,
  );
  if (outcome.termination === 'cancelled' && committedThisAttempt) {
    throw new Error('OutcomeV1 with committed outputs on a cancelled run must report termination "partial".');
  }
  return outcome;
}

export function isOutcomeRetrySafe(outcome: OutcomeV1<unknown>): boolean {
  if (!outcome.attempt.resumable) return false;
  if (outcome.termination === 'succeeded' || outcome.termination === 'blocked') return false;
  for (const effect of outcome.effects) {
    if (effect.state === 'unknown') return false;
    if (effect.state === 'recorded' && !outcome.attempt.idempotencyKey) return false;
  }
  return true;
}

// ── TypedPayloadRecordV1 & Scalar Row Boundary (R1, R14, C1) ──────────────────

export interface TypedPayloadRecordV1<T = unknown> {
  id: string;
  kind: string;
  schemaVersion: number;
  value: T;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const PAYLOAD_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;

export function validateTypedPayloadRecordV1<T = unknown>(raw: unknown): TypedPayloadRecordV1<T> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('TypedPayloadRecordV1 must be a plain object.');
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== 'string' || !PAYLOAD_ID_RE.test(rec.id) || FORBIDDEN_KEYS.has(rec.id)) {
    throw new Error('Invalid TypedPayloadRecordV1 id.');
  }
  if (typeof rec.kind !== 'string' || !PAYLOAD_ID_RE.test(rec.kind)) {
    throw new Error('Invalid TypedPayloadRecordV1 kind.');
  }
  if (typeof rec.schemaVersion !== 'number' || !Number.isSafeInteger(rec.schemaVersion) || rec.schemaVersion < 1) {
    throw new Error('TypedPayloadRecordV1 schemaVersion must be a positive integer.');
  }
  if (rec.value === undefined || rec.value === null || typeof rec.value !== 'object') {
    throw new Error('TypedPayloadRecordV1 value must be a structured object or array.');
  }
  return {
    id: rec.id,
    kind: rec.kind,
    schemaVersion: rec.schemaVersion,
    value: structuredClone(rec.value) as T,
  };
}

/**
 * Enforces C1 at the flat collaboration row boundary: every field in a row must be a scalar
 * (`string | number | boolean | null`), and reference pointer fields (`*Id`, `chartId`) must
 * never smuggle serialised JSON objects/arrays as opaque strings.
 */
export function assertBoxRowScalarBoundary(
  row: Record<string, unknown>,
  pointerFields: readonly string[] = ['chartId'],
): Record<string, Scalar> {
  const ptrSet = new Set(pointerFields);
  const out: Record<string, Scalar> = {};
  for (const [k, v] of Object.entries(row)) {
    if (FORBIDDEN_KEYS.has(k)) throw new Error(`Forbidden row property "${k}".`);
    if (v !== null && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') {
      throw new Error(`Row field "${k}" violates scalar boundary: structured values belong in TypedPayloadRecordV1.`);
    }
    if (typeof v === 'number' && !Number.isFinite(v)) {
      throw new Error(`Row field "${k}" must be a finite number.`);
    }
    if (ptrSet.has(k) && typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        throw new Error(`Pointer field "${k}" cannot smuggle opaque JSON; reference a TypedPayloadRecordV1 id instead.`);
      }
    }
    out[k] = v;
  }
  return out;
}

// ── Post-Convergence Hierarchy Validator & PatchEnvelopeV1 (R1, C2) ───────────

export interface AtomicChoiceRuleV1 {
  choiceId: string;
  options: ReadonlyArray<{
    value: string;
    writes: ReadonlyArray<{ layerId: string; field: string; value: Scalar }>;
  }>;
}

export interface HierarchyValidationOptionsV1 {
  payloads?: Readonly<Record<string, TypedPayloadRecordV1>>;
  atomicChoices?: readonly AtomicChoiceRuleV1[];
}

export function validateMergedHierarchy(
  rows: ReadonlyArray<Record<string, unknown>>,
  opts: HierarchyValidationOptionsV1 = {},
): FindingV1[] {
  const findings: FindingV1[] = [];
  const byId = new Map<string, Record<string, unknown>>();
  for (const r of rows) {
    const id = typeof r.id === 'string' ? r.id.trim() : '';
    if (id && !byId.has(id)) byId.set(id, r);
  }

  const ownerOf = (row: Record<string, unknown>): { field: string; parentId: string } | null => {
    for (const field of ['layoutOwner', 'group', 'frame'] as const) {
      const v = row[field];
      if (typeof v === 'string' && v.trim()) return { field, parentId: v.trim() };
    }
    return null;
  };

  const reportedCycles = new Set<string>();

  for (const [id, row] of byId) {
    // 1. Missing owner or ownership cycle across layoutOwner / group / frame
    const visited = new Set<string>([id]);
    let cur: Record<string, unknown> | undefined = row;
    let hop = 0;
    while (cur && hop < 128) {
      hop++;
      const own = ownerOf(cur);
      if (!own) break;
      const parent = byId.get(own.parentId);
      if (!parent) {
        findings.push({
          code: 'hierarchy.owner-missing',
          severity: 'error',
          family: 'structure',
          targetId: id,
          message: `Layer "${id}" references missing ${own.field} "${own.parentId}".`,
        });
        break;
      }
      if (visited.has(own.parentId)) {
        const cycleKey = [...visited].sort().join('->');
        if (!reportedCycles.has(cycleKey)) {
          reportedCycles.add(cycleKey);
          findings.push({
            code: 'hierarchy.ownership-cycle',
            severity: 'error',
            family: 'structure',
            targetId: id,
            message: `Ownership cycle detected involving [${[...visited].sort().join(', ')}].`,
          });
        }
        break;
      }
      visited.add(own.parentId);
      cur = parent;
    }

    // 2. Dangling typed payload reference (e.g. chartId)
    if (row.kind === 'chart' || (typeof row.chartId === 'string' && row.chartId.trim() !== '')) {
      const chartId = typeof row.chartId === 'string' ? row.chartId.trim() : '';
      if (!chartId || (opts.payloads && !opts.payloads[chartId])) {
        findings.push({
          code: 'hierarchy.payload-missing',
          severity: 'error',
          family: 'structure',
          targetId: id,
          message: chartId
            ? `Chart layer "${id}" references missing payload "${chartId}".`
            : `Chart layer "${id}" has no chartId payload reference.`,
        });
      }
    }
  }

  // 3. Torn atomic multi-field choice detection
  for (const choice of opts.atomicChoices ?? []) {
    const matchesOption = choice.options.some((opt) =>
      opt.writes.every((w) => byId.get(w.layerId)?.[w.field] === w.value),
    );
    if (!matchesOption && choice.options.length > 0) {
      findings.push({
        code: 'hierarchy.torn-atomic-choice',
        severity: 'error',
        family: 'structure',
        ruleId: choice.choiceId,
        message: `Concurrent edits left atomic choice "${choice.choiceId}" in a torn cross-option state.`,
      });
    }
  }

  return findings;
}

export type DesignPatchOpV1 =
  | {
      op: 'add';
      id: string;
      kind?: string;
      artboardId?: string | null;
      parentId?: string | null;
      beforeId?: string;
      afterId?: string;
      fields?: Record<string, Scalar>;
    }
  | { op: 'remove'; id: string; cascade?: boolean }
  | {
      op: 'reparent';
      id: string;
      parentId?: string | null;
      artboardId?: string | null;
      beforeId?: string;
      afterId?: string;
    }
  | { op: 'reorder'; id: string; beforeId?: string; afterId?: string }
  | { op: 'set'; id: string; set: Record<string, Scalar>; expected?: Record<string, Scalar> }
  | { op: 'putPayload'; payload: TypedPayloadRecordV1 }
  | { op: 'removePayload'; id: string };

export interface PatchEnvelopeV1 {
  baseRevision?: string;
  ops: readonly DesignPatchOpV1[];
}

export interface PatchApplyStateV1 {
  revision?: string;
  rows: Array<Record<string, Scalar>>;
  payloads: Record<string, TypedPayloadRecordV1>;
}

export type PatchApplyResultV1 =
  | {
      ok: true;
      revisionMode: 'cas-verified' | 'stateless-input';
      rows: Array<Record<string, Scalar>>;
      payloads: Record<string, TypedPayloadRecordV1>;
    }
  | {
      ok: false;
      refusal: 'stale-revision' | 'invalid-op' | 'validation-failed';
      message: string;
      findings?: FindingV1[];
    };

function insertAtAnchor(
  rows: Array<Record<string, Scalar>>,
  item: Record<string, Scalar>,
  beforeId?: string,
  afterId?: string,
): void {
  if (beforeId) {
    const idx = rows.findIndex((r) => r.id === beforeId);
    if (idx < 0) throw new Error(`Anchor beforeId "${beforeId}" does not exist.`);
    rows.splice(idx, 0, item);
    return;
  }
  if (afterId) {
    const idx = rows.findIndex((r) => r.id === afterId);
    if (idx < 0) throw new Error(`Anchor afterId "${afterId}" does not exist.`);
    rows.splice(idx + 1, 0, item);
    return;
  }
  rows.push(item);
}

/**
 * Applies a `PatchEnvelopeV1` all-or-nothing in interleaved operation order (`C2`).
 * If any operation fails or post-apply structural validation fails, `state` is untouched.
 */
export function applyPatchEnvelope(
  state: PatchApplyStateV1,
  envelope: PatchEnvelopeV1,
  opts: { atomicChoices?: readonly AtomicChoiceRuleV1[] } = {},
): PatchApplyResultV1 {
  const hasStoredHead = state.revision !== undefined;
  if (hasStoredHead && envelope.baseRevision !== state.revision) {
    return {
      ok: false,
      refusal: 'stale-revision',
      message: `Expected baseRevision "${state.revision}", got "${envelope.baseRevision ?? 'none'}".`,
    };
  }

  const nextRows = state.rows.map((r) => ({ ...r }));
  const nextPayloads = structuredClone(state.payloads);

  try {
    for (const op of envelope.ops) {
      if (op.op === 'add') {
        if (!op.id || nextRows.some((r) => r.id === op.id)) {
          throw new Error(`Cannot add duplicate or empty layer id "${op.id}".`);
        }
        const cleanFields = op.fields ? assertBoxRowScalarBoundary(op.fields) : {};
        const row: Record<string, Scalar> = {
          ...cleanFields,
          id: op.id,
          kind: op.kind ?? (typeof cleanFields.kind === 'string' ? cleanFields.kind : 'box'),
        };
        if (op.artboardId !== undefined) row.frame = op.artboardId ?? '';
        if (op.parentId !== undefined) row.group = op.parentId ?? '';
        insertAtAnchor(nextRows, row, op.beforeId, op.afterId);
      } else if (op.op === 'remove') {
        const idx = nextRows.findIndex((r) => r.id === op.id);
        if (idx < 0) throw new Error(`Cannot remove missing layer "${op.id}".`);
        const children = nextRows.filter(
          (r) => r.frame === op.id || r.group === op.id || r.layoutOwner === op.id,
        );
        if (children.length > 0 && !op.cascade) {
          throw new Error(`Container "${op.id}" has child layers; pass cascade: true to remove.`);
        }
        if (op.cascade) {
          const toDrop = new Set<string>([op.id]);
          let changed = true;
          while (changed) {
            changed = false;
            for (const r of nextRows) {
              const rid = String(r.id ?? '');
              if (toDrop.has(rid)) continue;
              if (
                (typeof r.frame === 'string' && toDrop.has(r.frame))
                || (typeof r.group === 'string' && toDrop.has(r.group))
                || (typeof r.layoutOwner === 'string' && toDrop.has(r.layoutOwner))
              ) {
                toDrop.add(rid);
                changed = true;
              }
            }
          }
          for (let i = nextRows.length - 1; i >= 0; i--) {
            if (toDrop.has(String(nextRows[i]!.id ?? ''))) nextRows.splice(i, 1);
          }
        } else {
          nextRows.splice(idx, 1);
        }
      } else if (op.op === 'reparent') {
        const idx = nextRows.findIndex((r) => r.id === op.id);
        if (idx < 0) throw new Error(`Cannot reparent missing layer "${op.id}".`);
        const row = nextRows[idx]!;
        if (op.artboardId !== undefined) row.frame = op.artboardId ?? '';
        if (op.parentId !== undefined) row.group = op.parentId ?? '';
        if (op.beforeId || op.afterId) {
          nextRows.splice(idx, 1);
          insertAtAnchor(nextRows, row, op.beforeId, op.afterId);
        }
      } else if (op.op === 'reorder') {
        const idx = nextRows.findIndex((r) => r.id === op.id);
        if (idx < 0) throw new Error(`Cannot reorder missing layer "${op.id}".`);
        const [row] = nextRows.splice(idx, 1);
        insertAtAnchor(nextRows, row!, op.beforeId, op.afterId);
      } else if (op.op === 'set') {
        const row = nextRows.find((r) => r.id === op.id);
        if (!row) throw new Error(`Cannot set fields on missing layer "${op.id}".`);
        if (op.expected) {
          for (const [k, exp] of Object.entries(op.expected)) {
            if ((row[k] ?? null) !== exp) {
              throw new Error(`Field precondition failed on "${op.id}.${k}".`);
            }
          }
        }
        const cleanSet = assertBoxRowScalarBoundary(op.set);
        for (const [k, v] of Object.entries(cleanSet)) {
          if (k === 'id') throw new Error('Layer id cannot be mutated via set.');
          row[k] = v;
        }
      } else if (op.op === 'putPayload') {
        const valid = validateTypedPayloadRecordV1(op.payload);
        nextPayloads[valid.id] = valid;
      } else if (op.op === 'removePayload') {
        delete nextPayloads[op.id];
      }
    }
  } catch (err) {
    return {
      ok: false,
      refusal: 'invalid-op',
      message: (err as Error).message,
    };
  }

  const findings = validateMergedHierarchy(nextRows, {
    payloads: nextPayloads,
    atomicChoices: opts.atomicChoices,
  });
  if (findings.some((f) => f.severity === 'error')) {
    return {
      ok: false,
      refusal: 'validation-failed',
      message: findings.map((f) => f.message).join(' '),
      findings,
    };
  }

  return {
    ok: true,
    revisionMode: hasStoredHead ? 'cas-verified' : 'stateless-input',
    rows: nextRows,
    payloads: nextPayloads,
  };
}

// ── Authority-First Policy & Local Waivers (R6, D7, C4) ───────────────────────

export type RuleWaivabilityV1 = 'advisory' | 'waivable-creative' | 'structural';

export interface PolicyRuleV1 {
  id: string;
  layer: 'tool' | 'design-system' | 'work-overlay';
  waivability: RuleWaivabilityV1;
  /** Incompatible required predicate group; two active rules with distinct requiredValues conflict. */
  conflictSlot?: string;
  requiredValue?: Scalar;
  check: (facts: Readonly<Record<string, Scalar>>) => { ok: boolean; message?: string };
}

export interface PolicyWaiverV1 {
  ruleId: string;
  documentId: string;
  factFingerprint: string;
  authority: 'local-person' | 'work-administrator';
  reason?: string;
}

export interface PolicyEvaluationResultV1 {
  authority: PolicyAuthorityV1;
  termination: 'succeeded' | 'blocked';
  /** Active findings governing whether the operation proceeds. */
  activeFindings: FindingV1[];
  /** Unmodified conformance report: locally waived creative rules remain visible as excepted, never "passed". */
  conformanceFindings: Array<FindingV1 & { status: 'failed' | 'excepted' | 'advisory' }>;
}

export function fingerprintPolicyFacts(documentId: string, facts: Readonly<Record<string, Scalar>>): string {
  const sorted = Object.keys(facts)
    .sort()
    .map((k) => `${k}=${JSON.stringify(facts[k])}`)
    .join('&');
  return `${documentId}::${sorted}`;
}

/**
 * Evaluates constraints in the mandatory 4-step order (`C4`):
 * 1. Resolve authority (`work-administrator` vs `local-person`)
 * 2. Filter valid waivers matching `documentId`, `factFingerprint`, `waivability === 'waivable-creative'`, and overlay policy
 * 3. Detect incompatible active required predicates (conflict stops the operation naming both rule IDs)
 * 4. Evaluate active rules separately from unmodified conformance measurement
 */
export function evaluatePolicyWithWaivers(opts: {
  documentId: string;
  facts: Readonly<Record<string, Scalar>>;
  rules: readonly PolicyRuleV1[];
  waivers?: readonly PolicyWaiverV1[];
  governed?: { allowCreativeWaivers: boolean };
}): PolicyEvaluationResultV1 {
  const authority: PolicyAuthorityV1 = opts.governed ? 'work-administrator' : 'local-person';
  const currentFp = fingerprintPolicyFacts(opts.documentId, opts.facts);

  const validWaivers = new Map<string, PolicyWaiverV1>();
  for (const w of opts.waivers ?? []) {
    if (w.documentId !== opts.documentId || w.factFingerprint !== currentFp) continue;
    if (opts.governed && !opts.governed.allowCreativeWaivers && w.authority === 'local-person') {
      continue;
    }
    validWaivers.set(w.ruleId, w);
  }

  // Step 3: detect conflicting active required rules on the same slot
  const activeBySlot = new Map<string, PolicyRuleV1>();
  const activeFindings: FindingV1[] = [];
  const conformanceFindings: Array<FindingV1 & { status: 'failed' | 'excepted' | 'advisory' }> = [];

  for (const rule of opts.rules) {
    const waiver = rule.waivability === 'waivable-creative' ? validWaivers.get(rule.id) : undefined;
    if (!waiver && rule.waivability !== 'advisory' && rule.conflictSlot && rule.requiredValue !== undefined) {
      const prior = activeBySlot.get(rule.conflictSlot);
      if (prior && prior.requiredValue !== rule.requiredValue) {
        activeFindings.push({
          code: 'policy.rule-conflict',
          severity: 'error',
          family: 'policy',
          ruleId: `${prior.id},${rule.id}`,
          message: `Incompatible required rules "${prior.id}" and "${rule.id}" conflict on "${rule.conflictSlot}".`,
        });
      } else {
        activeBySlot.set(rule.conflictSlot, rule);
      }
    }
  }

  if (activeFindings.length > 0) {
    return { authority, termination: 'blocked', activeFindings, conformanceFindings };
  }

  // Step 4: evaluate each rule for both conformance and active operation gating
  for (const rule of opts.rules) {
    const res = rule.check(opts.facts);
    if (res.ok) continue;
    const msg = res.message ?? `Rule "${rule.id}" was not satisfied.`;
    const waiver = rule.waivability === 'waivable-creative' ? validWaivers.get(rule.id) : undefined;

    if (rule.waivability === 'advisory') {
      const f: FindingV1 = { code: rule.id, severity: 'warning', family: 'policy', ruleId: rule.id, message: msg };
      activeFindings.push(f);
      conformanceFindings.push({ ...f, status: 'advisory' });
    } else if (waiver) {
      const waivedRecord: FindingWaiverRecordV1 = {
        authority: waiver.authority,
        fingerprint: waiver.factFingerprint,
        ...(waiver.reason ? { reason: waiver.reason } : {}),
      };
      conformanceFindings.push({
        code: rule.id,
        severity: 'warning',
        family: 'policy',
        ruleId: rule.id,
        message: msg,
        waived: waivedRecord,
        status: 'excepted',
      });
      activeFindings.push({
        code: rule.id,
        severity: 'info',
        family: 'policy',
        ruleId: rule.id,
        message: `${msg} (Waived by ${waiver.authority}.)`,
        waived: waivedRecord,
      });
    } else {
      const f: FindingV1 = { code: rule.id, severity: 'error', family: 'policy', ruleId: rule.id, message: msg };
      activeFindings.push(f);
      conformanceFindings.push({ ...f, status: 'failed' });
    }
  }

  const blocked = activeFindings.some((f) => f.severity === 'error');
  return {
    authority,
    termination: blocked ? 'blocked' : 'succeeded',
    activeFindings,
    conformanceFindings,
  };
}

// ── RetainedPackageStateV1 (R10, R11, C7) ─────────────────────────────────────

export interface RetainedPartEntryV1 {
  path: string;
  owner: 'extension' | 'opaque';
  integrity: string;
  seenAtRevision: number;
  inlineBase64?: string;
  storedRef?: string;
}

export interface RetainedPackageStateV1 {
  version: typeof RETAINED_PACKAGE_VERSION;
  manifestExtras: Record<string, unknown>;
  parts: RetainedPartEntryV1[];
  collisions?: Array<{ path: string; resolution: 'refused' | 'superseded-by-reader' }>;
  released?: Array<{ path: string; reason: string; atRevision: number }>;
}

/** Envelope manifest keys always recomputed on export and excluded from `manifestExtras`. */
export const LOLLY_MANIFEST_ENVELOPE_KEYS: ReadonlySet<string> = new Set([
  'format',
  'formatVersion',
  'minReader',
  'kind',
  'exportedAt',
  'app',
  'engineVersion',
  'tool',
  'designSystem',
  'counts',
  'assets',
  'fonts',
  'integrity',
  'session',
  'project',
  'renovation',
  'templates',
]);

export function validateRetainedPackageStateV1(raw: unknown): RetainedPackageStateV1 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid RetainedPackageStateV1.');
  }
  const r = raw as Record<string, unknown>;
  if (r.version !== RETAINED_PACKAGE_VERSION) {
    throw new Error(`Expected RetainedPackageStateV1 version ${RETAINED_PACKAGE_VERSION}.`);
  }
  if (!r.manifestExtras || typeof r.manifestExtras !== 'object' || Array.isArray(r.manifestExtras)) {
    throw new Error('RetainedPackageStateV1.manifestExtras must be an object.');
  }
  const cleanExtras: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r.manifestExtras as Record<string, unknown>)) {
    if (!FORBIDDEN_KEYS.has(k) && !LOLLY_MANIFEST_ENVELOPE_KEYS.has(k)) {
      cleanExtras[k] = structuredClone(v);
    }
  }
  if (!Array.isArray(r.parts)) {
    throw new Error('RetainedPackageStateV1.parts must be an array.');
  }
  const parts: RetainedPartEntryV1[] = r.parts.map((p) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('Invalid retained part entry.');
    const rec = p as Record<string, unknown>;
    const path = typeof rec.path === 'string' ? rec.path.trim() : '';
    if (!path || path.startsWith('/') || path.includes('..') || path.includes('\\')) {
      throw new Error(`Unsafe retained part path "${path}".`);
    }
    if (rec.owner !== 'extension' && rec.owner !== 'opaque') {
      throw new Error(`Invalid retained part owner "${String(rec.owner)}".`);
    }
    if (typeof rec.integrity !== 'string' || !rec.integrity.startsWith('sha256-')) {
      throw new Error(`Invalid retained part integrity on "${path}".`);
    }
    return {
      path,
      owner: rec.owner,
      integrity: rec.integrity,
      seenAtRevision: typeof rec.seenAtRevision === 'number' && Number.isSafeInteger(rec.seenAtRevision) ? rec.seenAtRevision : 1,
      ...(typeof rec.inlineBase64 === 'string' ? { inlineBase64: rec.inlineBase64 } : {}),
      ...(typeof rec.storedRef === 'string' ? { storedRef: rec.storedRef } : {}),
    };
  });

  return {
    version: RETAINED_PACKAGE_VERSION,
    manifestExtras: cleanExtras,
    parts,
    ...(Array.isArray(r.collisions) ? { collisions: structuredClone(r.collisions) as RetainedPackageStateV1['collisions'] } : {}),
    ...(Array.isArray(r.released) ? { released: structuredClone(r.released) as RetainedPackageStateV1['released'] } : {}),
  };
}
