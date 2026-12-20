// SPDX-License-Identifier: MPL-2.0
import { designSelection, designToolPolicy, type DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import { designHierarchyIndex } from '../../../../engine/src/design-hierarchy.ts';
import { designVariants, makeDesignInput, newDesignToolDraft } from '../../../../engine/src/design-tool/draft.ts';
import { designSessionFields, fillDesignSession, checkDesignSessionFields } from '../../../../engine/src/design-tool/session-fields.ts';
import { isKnownConstraintKind, validateConstraints, type ConstrainedObject } from '../../../../engine/src/what-stays.ts';
import { activeConstraintsForContext, documentObjectsForContext } from './what-stays-controls.ts';
import type { ActionContext } from './action-registry.ts';
import { raster, type GuidedField } from './guided-sharing.ts';
import { parseDesignBoxes } from './what-stays-gate.ts';
import { tRaw } from '../i18n.ts';

/** Keep the master and its other rules private. Only fields go to the sample renderer. */
export function guidedDesign(ctx: ActionContext, saved?: DesignToolDraftV1, inputs: Record<string,unknown> = {}) {
  const selection = new Map(ctx.selection.map(item => [item.id, item]));
  const objects = documentObjectsForContext({ ...ctx, selection: [...selection.values()] });
  const hierarchy = designHierarchyIndex(objects);
  const constraints = activeConstraintsForContext({ ...ctx, allObjects: objects });
  const boxes = parseDesignBoxes(inputs.boxes) ?? [...objects];
  const variants = designVariants(boxes,
    ctx.pageBounds?.width ?? 1920, ctx.pageBounds?.height ?? 1080, String(inputs.background || '#ffffff'),
    ctx.textDocument, inputs.layoutTracks);
  const draft = saved ? structuredClone(saved) : newDesignToolDraft(variants);
  draft.variants = variants;
  const values = { ...inputs, boxes, textDocument: ctx.textDocument, __designTool: draft };
  const fields: GuidedField[] = [];
  const initial = new Set<string>();
  const byId = new Map(objects.map(item => [item.id, item]));
  const candidates = new Set([...selection.keys(), ...byId.keys()]);
  for (const key of candidates) {
    const item = byId.get(key);
    if (!item || selection.get(key)?.locked || selection.get(key)?.hidden) continue;
    const { id, kind } = item;
    if (ctx.canEdit === false || saved?.sourceTool || item.hidden || item.locked || !hierarchy.byId.has(id) ||
      (kind !== 'image' && kind !== 'text') || hierarchy.flags.get(id)?.hidden || hierarchy.flags.get(id)?.locked) continue;
    if (constraints.constraints.some(c => c.objectId === id && c.tier === 'required' && (kind === 'image' || !isKnownConstraintKind(c.kind) || c.kind === 'words' || c.kind === 'focal-subject'))) continue;
    if (objects.filter(o => o.id === id || (item.textStory && o.textStory === item.textStory)).length !== 1) continue;
    const candidate = { ...draft, inputs: [...draft.inputs] };
    const binding = makeDesignInput(candidate, id, kind);
    if (binding?.targets.length !== 1 || binding.common || binding.approved?.length) continue;
    const { input } = binding;
    if (input.showIf || input.bindToProfile || input.sharePrivacy === 'personal') continue;
    if (!/^[a-zA-Z][\w-]{0,79}$/.test(input.id) || draft.recipes.some(r => r.parts.some(p => 'inputId' in p && p.inputId === input.id))) continue;
    if (kind === 'image' ? input.type !== 'asset' || !input.allowUpload : !['text','longtext'].includes(input.type)) continue;
    const formats = binding.image?.formats?.filter(x => ['png','jpeg','webp'].includes(x));
    if (formats && !formats.length) continue;
    draft.inputs = candidate.inputs;
    if (selection.has(id)) initial.add(input.id);
    fields.push({ id: input.id, label: String(input.label || (kind === 'image' ? 'Photo' : 'Headline')), type: kind,
      editable: true, value: '',
      width: item.w, height: item.h, fontSize: binding.text?.min ?? item.fontSize,
      maxLength: input.maxLength, required: input.required, formats,
      minWidth: binding.image?.minWidth, minHeight: binding.image?.minHeight });
  }
  const actual = designSessionFields(values);
  const fixed = designSelection(designToolPolicy(draft), Object.fromEntries(actual.map(f => [f.id, f.value]))).fixed;
  const allowed = fields.filter(f => !fixed.has(f.id) && actual.some(a => a.id === f.id));
  for (const field of allowed) {
    const value = actual.find(a => a.id === field.id)?.value;
    const src = typeof value === 'object' && value ? (value as { url?: unknown }).url : value;
    field.value = field.type === 'text' && typeof value === 'string' ? value : raster(src) ? src : '';
  }
  function check(changes: Record<string,string>) {
    if (ctx.currentRevision && ctx.currentRevision() !== ctx.revision) return tRaw('The design changed. Reopen sharing.');
    const supplied: Record<string,unknown> = Object.create(null);
    for (const [id, value] of Object.entries(changes)) {
      const field = allowed.find(f => f.id === id);
      if (!field) return tRaw('This field is fixed.');
      supplied[id] = field.type === 'image' ? { source: 'remote', id: 'sample/photo', url: value, type: 'raster' } : value;
    }
    try {
      const issue = checkDesignSessionFields(values, supplied, false).find(i => i.inputId && Object.hasOwn(supplied, i.inputId));
      if (issue) return issue.message;
      const after = Object.keys(supplied).length ? fillDesignSession(values, supplied) : values;
      const result = validateConstraints(after.boxes as ConstrainedObject[], constraints, {
        stage: 'share', actor: { role: 'recipient' }, beforeObjects: objects, page: ctx.pageBounds,
        textDocument: after.textDocument, beforeTextDocument: ctx.textDocument,
      });
      return result.blockingFindings[0]?.message ?? '';
    } catch { return tRaw('Check the design rules before sharing.'); }
  }
  return { fields: allowed, initial: allowed.filter(f => initial.has(f.id)).slice(0, 2), draft, check, boxes };
}
