// SPDX-License-Identifier: MPL-2.0
/**
 * Lazy runtime bridge for Plan 426 managed required rules and save/share/render
 * validation gates.
 *
 * Kept in a dedicated leaf module loaded dynamically from save, export, share,
 * and Design contextual mount sites so it adds zero bytes to web shell boot JS.
 * Refuses an operation ONLY when a required constraint is violated, naming the
 * exact failing object, source, and who may change the rule.
 */

import {
  WHAT_STAYS_BOX_FIELD,
  collectDocumentConstraints,
  extractObjectText,
  isLogoLikeObject,
  validateConstraints,
  type ConstrainedObject,
  type ConstraintFinding,
  type ConstraintValidationStage,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { getDesignToolDraft } from './design-tool-draft.ts';

const runtimeManagedRules = new WeakMap<object, readonly ProtectionConstraintV1[]>();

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
 *   2. Active Design tool draft rules (`getDesignToolDraft(runtime)`): fixed
 *      text targets (`mode === 'fixed'`), and issuer-protected logos/text on
 *      issued forms (`draft.issuer`).
 */
export function managedRulesFromRuntime(runtime: Runtime): readonly ProtectionConstraintV1[] {
  const explicit = getRuntimeManagedRules(runtime);
  const derived: ProtectionConstraintV1[] = [...explicit];
  const seen = new Set(derived.map((r) => `${r.objectId}\0${r.kind}\0${r.id}`));

  const pushUnique = (rule: ProtectionConstraintV1): void => {
    const key = `${rule.objectId}\0${rule.kind}\0${rule.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    derived.push(rule);
  };

  const draft = getDesignToolDraft(runtime);
  if (!draft) return derived;

  const model = runtime.getModel();
  const rawBoxes = model.find((i) => i.id === 'boxes')?.value;
  const boxes = Array.isArray(rawBoxes) ? (rawBoxes as ConstrainedObject[]) : [];
  const textDocument = model.find((i) => i.id === 'textDocument')?.value;
  const byId = new Map(boxes.map((b) => [String(b?.id ?? ''), b]));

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
              text: extractObjectText(layer, textDocument),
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

  // On issued forms, non-editable logo layers keep their proportions automatically.
  if (draft.issuer) {
    for (const box of boxes) {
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
          expected: { text: extractObjectText(box, textDocument) },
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

  return derived;
}

export interface StageConstraintGateResult {
  ok: boolean;
  findings: ConstraintFinding[];
  message: string;
}

/**
 * Validate required constraints on a live runtime before save, share, or
 * render/export. Fast-paths to `{ ok: true }` when no box carries constraints
 * and no managed rules exist. Blocks ONLY on `tier === 'required'` violations.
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
  const model = runtime.getModel();
  const rawBoxes = opts.boxes !== undefined
    ? opts.boxes
    : model.find((i) => i.id === 'boxes')?.value;
  if (!Array.isArray(rawBoxes)) {
    return { ok: true, findings: [], message: '' };
  }
  const boxes = rawBoxes as ConstrainedObject[];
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
