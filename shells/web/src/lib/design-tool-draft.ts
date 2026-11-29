// SPDX-License-Identifier: MPL-2.0
import type { DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import { validateDesignTool } from '@lolly-tools/core/design-tool-v1';
export { designVariants, newDesignToolDraft, makeDesignInput, addArtboardChoice } from '@lolly/engine';
import type { Runtime } from '../../../../engine/src/runtime.ts';

const drafts = new WeakMap<Runtime, DesignToolDraftV1>();
export function getDesignToolDraft(runtime: Runtime): DesignToolDraftV1 | undefined { return drafts.get(runtime); }
export function setDesignToolDraft(runtime: Runtime, draft: DesignToolDraftV1): void { drafts.set(runtime, structuredClone(draft)); }
export function restoreDesignToolDraft(runtime: Runtime, value: unknown): void {
  if (!value || typeof value !== 'object') return;
  const d = value as DesignToolDraftV1;
  if (d.schemaVersion !== 1 || !Array.isArray(d.inputs) || !Array.isArray(d.variants) || !Array.isArray(d.choices) || !Array.isArray(d.recipes)) return;
  // Incomplete rules remain editable; malformed saved metadata cannot break Design.
  try { validateDesignTool(d); setDesignToolDraft(runtime,d); } catch { return; }
}
