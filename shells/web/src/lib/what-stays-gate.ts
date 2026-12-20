// SPDX-License-Identifier: MPL-2.0
/**
 * Lazy runtime bridge for Plan 426 managed required rules and save/share/render
 * validation gates.
 *
 * Captures an immutable baseline snapshot per mounted runtime session on load
 * so managed draft rules and embedded required rules are anchored to the
 * original document state rather than already-edited live boxes. Refuses an
 * operation ONLY when a required constraint is violated, naming the exact
 * failing object, source, and who may change the rule.
 */

import {
  WHAT_STAYS_BOX_FIELD,
  collectDocumentConstraints,
  extractObjectText,
  isLogoLikeObject,
  readBoxConstraints,
  validateConstraints,
  type ConstrainedObject,
  type ConstraintFinding,
  type ConstraintValidationStage,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { getDesignToolDraft } from './design-tool-draft.ts';

interface RuntimeConstraintBaseline {
  boxes: ConstrainedObject[];
  textDocument: unknown;
  embeddedRequiredRules: ProtectionConstraintV1[];
  draftDigest: string;
  derivedDraftRules: ProtectionConstraintV1[];
}

const runtimeManagedRules = new WeakMap<object, readonly ProtectionConstraintV1[]>();
const runtimeBaselines = new WeakMap<object, RuntimeConstraintBaseline>();

function cloneJson<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') return value;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value)) as T;
  }
}

export function parseDesignBoxes(raw: unknown): ConstrainedObject[] | undefined {
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return undefined; }
  }
  return Array.isArray(raw) ? raw : undefined;
}

function readRuntimeBoxesAndText(runtime: Runtime): { boxes: ConstrainedObject[]; textDocument: unknown } {
  const model = runtime.getModel();
  const rawBoxes = model.find((i) => i.id === 'boxes')?.value;
  const boxes = cloneJson(parseDesignBoxes(rawBoxes) ?? []);
  const textDocument = cloneJson(model.find((i) => i.id === 'textDocument')?.value);
  return { boxes, textDocument };
}

function extractEmbeddedRequired(boxes: readonly ConstrainedObject[]): ProtectionConstraintV1[] {
  const out: ProtectionConstraintV1[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (!box) continue;
    const id = typeof box.id === 'string' && box.id ? box.id : String(i);
    const env = readBoxConstraints(box, id);
    for (const item of env.items) {
      if (item.tier === 'required') out.push(item);
    }
  }
  return out;
}

function deriveDraftRulesFromBaseline(
  runtime: Runtime,
  baselineBoxes: readonly ConstrainedObject[],
  baselineTextDoc: unknown,
): { digest: string; rules: ProtectionConstraintV1[] } {
  const draft = getDesignToolDraft(runtime);
  if (!draft) return { digest: '', rules: [] };

  const digest = JSON.stringify({
    id: draft.id,
    version: draft.version,
    issuer: draft.issuer ?? null,
    inputs: (draft.inputs ?? []).map((f) => f.targets),
  });
  const rules: ProtectionConstraintV1[] = [];
  const seen = new Set<string>();
  const pushUnique = (rule: ProtectionConstraintV1): void => {
    const key = `${rule.objectId}\0${rule.kind}\0${rule.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    rules.push(rule);
  };

  const byId = new Map(baselineBoxes.map((b) => [String(b?.id ?? ''), b]));
  const source = draft.issuer?.name || draft.name || 'Design rules';
  const whoMayChange = draft.issuer?.name || 'Template author';
  const editableTextLayers = new Set<string>();
  const editableImageLayers = new Set<string>();

  for (const field of draft.inputs ?? []) {
    for (const target of field.targets ?? []) {
      if (target.property === 'text') editableTextLayers.add(target.layerId);
      if (target.property === 'image' || target.property === 'fit' || target.property === 'imageFraming') {
        editableImageLayers.add(target.layerId);
      }
      if (target.text?.mode === 'fixed' && target.text.min > 0) {
        const layer = byId.get(target.layerId);
        if (layer) {
          pushUnique({
            id: `draft:fixed-text:${target.layerId}`,
            objectId: target.layerId,
            kind: 'words',
            tier: 'required',
            expected: {
              text: extractObjectText(layer, baselineTextDoc),
              minFontSize: target.text.min,
            },
            authority: {
              source,
              sourceKind: draft.issuer ? 'managed' : 'template',
              whoMayChange,
              ruleId: `draft-fixed-text-${target.layerId}`,
            },
          });
        }
      }
    }
  }

  // On issued forms, non-editable logo layers and locked text keep their baseline values.
  if (draft.issuer) {
    for (const box of baselineBoxes) {
      if (!box?.id) continue;
      if (box.kind === 'image' && isLogoLikeObject(box) && !editableImageLayers.has(box.id)) {
        const w = Number(box.w);
        const h = Number(box.h);
        if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
          pushUnique({
            id: `issuer:logo-proportions:${box.id}`,
            objectId: box.id,
            kind: 'proportions',
            tier: 'required',
            expected: { aspectRatio: Math.round((w / h) * 1000) / 1000, disallowStretch: true },
            authority: {
              source,
              sourceKind: 'managed',
              whoMayChange,
              ruleId: `issuer-logo-${box.id}`,
            },
          });
        }
      }
      if (box.kind === 'text' && !editableTextLayers.has(box.id) && box.locked) {
        pushUnique({
          id: `issuer:locked-words:${box.id}`,
          objectId: box.id,
          kind: 'words',
          tier: 'required',
          expected: { text: extractObjectText(box, baselineTextDoc) },
          authority: {
            source,
            sourceKind: 'managed',
            whoMayChange,
            ruleId: `issuer-words-${box.id}`,
          },
        });
      }
    }
  }

  return { digest, rules };
}

/**
 * Capture an immutable baseline snapshot of a runtime's initial boxes,
 * `textDocument`, embedded required rules, and draft-derived required rules.
 * Once captured, subsequent calls are no-ops unless `force: true` is passed
 * (e.g. when a new document is opened or seeded in tests).
 */
export function captureRuntimeConstraintBaseline(
  runtime: Runtime,
  opts: { boxes?: readonly ConstrainedObject[]; textDocument?: unknown; force?: boolean } = {},
): void {
  if (!opts.force && runtimeBaselines.has(runtime)) return;
  const fromModel = opts.boxes !== undefined
    ? { boxes: cloneJson([...opts.boxes]), textDocument: cloneJson(opts.textDocument) }
    : readRuntimeBoxesAndText(runtime);
  const embeddedRequiredRules = extractEmbeddedRequired(fromModel.boxes);
  const derived = deriveDraftRulesFromBaseline(runtime, fromModel.boxes, fromModel.textDocument);
  runtimeBaselines.set(runtime, {
    boxes: fromModel.boxes,
    textDocument: fromModel.textDocument,
    embeddedRequiredRules,
    draftDigest: derived.digest,
    derivedDraftRules: derived.rules,
  });
}

function ensureRuntimeBaseline(runtime: Runtime): RuntimeConstraintBaseline {
  if (!runtimeBaselines.has(runtime)) {
    captureRuntimeConstraintBaseline(runtime);
  }
  const baseline = runtimeBaselines.get(runtime)!;
  // If a DesignToolDraftV1 was attached after initial mount, derive its rules
  // strictly from the IMMUTABLE baseline boxes/textDocument (never live edited boxes).
  const derived = deriveDraftRulesFromBaseline(runtime, baseline.boxes, baseline.textDocument);
  if (derived.digest !== baseline.draftDigest) {
    baseline.draftDigest = derived.digest;
    baseline.derivedDraftRules = derived.rules;
  }
  return baseline;
}

/** Attach explicit session-scoped managed required rules to a mounted runtime. */
export function setRuntimeManagedRules(
  runtime: object,
  rules: readonly ProtectionConstraintV1[],
): void {
  runtimeManagedRules.set(runtime, [...rules]);
}

/** Read explicit session-scoped managed required rules attached to a runtime. */
export function getRuntimeManagedRules(runtime: object): readonly ProtectionConstraintV1[] {
  return runtimeManagedRules.get(runtime) ?? [];
}

/**
 * Derive inherited managed required rules for a mounted Design runtime from:
 *   1. Explicit managed rules attached to the runtime (org/template policy).
 *   2. Baseline-anchored Design tool draft rules (fixed text targets and
 *      issuer-protected logos/locked text, anchored to initial load state).
 *   3. Baseline-anchored embedded required rules (so deleting a required box or
 *      wiping its `keepConstraints` in live edits cannot erase the rule).
 */
export function managedRulesFromRuntime(runtime: Runtime): readonly ProtectionConstraintV1[] {
  const baseline = ensureRuntimeBaseline(runtime);
  const explicit = getRuntimeManagedRules(runtime);
  const combined: ProtectionConstraintV1[] = [];
  const seen = new Set<string>();
  const pushUnique = (rule: ProtectionConstraintV1): void => {
    const key = `${rule.objectId}\0${rule.kind}\0${rule.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    combined.push(rule);
  };
  for (const r of explicit) pushUnique(r);
  for (const r of baseline.derivedDraftRules) pushUnique(r);
  for (const r of baseline.embeddedRequiredRules) pushUnique(r);
  return combined;
}

export interface StageConstraintGateResult {
  ok: boolean;
  findings: ConstraintFinding[];
  message: string;
}

/**
 * Validate required constraints on a live runtime before save, share, or
 * render/export against the immutable session baseline. Fast-paths to `{ ok: true }`
 * when neither the baseline nor live boxes carry constraints or managed rules.
 * Blocks ONLY on `tier === 'required'` violations.
 */
export function checkRequiredConstraintsForStage(
  runtime: Runtime,
  stage: ConstraintValidationStage,
  opts: {
    boxes?: unknown;
    textDocument?: unknown;
    managedRules?: readonly ProtectionConstraintV1[];
  } = {},
): StageConstraintGateResult {
  const baseline = ensureRuntimeBaseline(runtime);
  const model = runtime.getModel();
  const rawBoxes = opts.boxes !== undefined
    ? opts.boxes
    : model.find((i) => i.id === 'boxes')?.value;
  const boxes = parseDesignBoxes(rawBoxes);
  if (!boxes) {
    return { ok: true, findings: [], message: '' };
  }
  const managedRules = opts.managedRules ?? managedRulesFromRuntime(runtime);
  const hasEmbedded = boxes.some(
    (b) => b && typeof b === 'object' && Object.hasOwn(b, WHAT_STAYS_BOX_FIELD) && b[WHAT_STAYS_BOX_FIELD] != null,
  );
  if (!hasEmbedded && managedRules.length === 0) {
    return { ok: true, findings: [], message: '' };
  }

  const textDocument = opts.textDocument !== undefined
    ? opts.textDocument
    : model.find((i) => i.id === 'textDocument')?.value;
  const constraintSet = collectDocumentConstraints(boxes, managedRules);
  const check = validateConstraints(boxes, constraintSet, {
    stage,
    beforeObjects: baseline.boxes,
    beforeTextDocument: baseline.textDocument,
    textDocument,
    inheritedRequired: managedRules,
  });
  const requiredBlocking = check.blockingFindings.filter((f) => f.tier === 'required');
  if (!requiredBlocking.length) {
    return { ok: true, findings: [], message: '' };
  }
  return {
    ok: false,
    findings: requiredBlocking,
    message: requiredBlocking.map((f) => f.message).join(' '),
  };
}
