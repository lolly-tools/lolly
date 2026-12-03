// SPDX-License-Identifier: MPL-2.0
/**
 * When two inputs with one id can be written together: the same type and the same
 * limits. Batch keys its shared columns on it (pro/model.ts), multi-edit its shared
 * inputs, and lib/design-session-fields.ts the named fields several Design sessions
 * share. Pure: no DOM, no engine runtime.
 */
import type { InputSpec, SelectOption } from '../../../../engine/src/inputs.ts';
import type { InputSpec as CoreInputSpec, SelectOption as CoreSelectOption } from '@lolly-tools/core';

/** Either the engine's input spec or the SDK's manifest input spec. */
export type ConstraintInput = InputSpec | CoreInputSpec;

/** The constraint fields captured for a bulk-compatibility signature. */
interface ConstraintSig {
  type: InputSpec['type'];
  min?: number | null;
  max?: number | null;
  step?: number | null;
  display?: string | null;
  maxLength?: number | null;
  options?: string[];
  palette?: string | null;
}

/**
 * Stable signature of the constraints that must match for two inputs sharing an
 * id to be written together. Same id + same signature ⇒ bulk-writable.
 * Different signatures (e.g. one tool clamps a number 0–100, another 0–10) ⇒
 * the header is not actionable and each cell is edited with its own rules.
 */
export function constraintSignature(input: ConstraintInput): string {
  const t = input.type;
  const sig: ConstraintSig = { type: t };
  switch (t) {
    case 'number':
      sig.min = input.min ?? null;
      sig.max = input.max ?? null;
      sig.step = input.step ?? null;
      sig.display = input.display ?? null;
      break;
    case 'text':
    case 'longtext':
    case 'url':
      sig.maxLength = input.maxLength ?? null;
      break;
    case 'select':
      sig.options = (input.options ?? []).map(optionValue);
      break;
    case 'color':
      sig.palette = input.palette ?? null;
      break;
    // boolean / date / time / datetime-local / asset: type alone is enough.
  }
  return JSON.stringify(sig);
}

/** Normalize a select option (string | {value,label}) to its value. */
export function optionValue(opt: SelectOption | CoreSelectOption | string): string {
  return opt && typeof opt === 'object' ? opt.value : opt;
}
