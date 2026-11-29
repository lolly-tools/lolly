// SPDX-License-Identifier: MPL-2.0
/** Named fields in a Design authoring document: `$fields`, `$field` and `$text`, lowered to the rules input model and filled from supplied values. */
import type { ArtboardVariantV1, DesignInputV1, DesignTextRecipeV1, DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import { designToolPolicy, isDesignToolInputId, validateDesignValues, writeDesignValue } from '@lolly-tools/core/design-tool-v1';
import { makeDesignInput } from './design-tool/draft.ts';
import { parseTextDocument } from './text-story-document.ts';

type Row = Record<string, unknown>;
export interface DesignFieldBinding {
  row: Row;
  source: Row;
  field?: unknown;
  text?: unknown;
  path: string;
}

const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const segment = (id: string): string => id.replace(/~/g, '~0').replace(/\//g, '~1');

function textParts(value: unknown, path: string): DesignTextRecipeV1['parts'] {
  if (typeof value !== 'string') throw new Error(`${path}: expected a text recipe.`);
  const parts: DesignTextRecipeV1['parts'] = [];
  let end = 0;
  for (const match of value.matchAll(/\{\{([a-zA-Z][a-zA-Z0-9_-]{0,63})\}\}/g)) {
    if (match.index > end) parts.push({ literal: value.slice(end, match.index) });
    parts.push({ inputId: match[1]! });
    end = match.index + match[0].length;
  }
  if (end < value.length) parts.push({ literal: value.slice(end) });
  if (!parts.some(part => 'inputId' in part) || parts.length > 16 || parts.some(part => 'literal' in part && /\{\{|\}\}/.test(part.literal)))
    throw new Error(`${path}: use declared {{field}} names and up to 16 text parts.`);
  return parts;
}

/** Read samples from literal separators, refusing a split that could name two values. */
function recipeSamples(parts: DesignTextRecipeV1['parts'], sample: string, samples: Map<string, unknown>, path: string): void {
  let offset = 0;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index]!;
    if ('literal' in part || samples.has(part.inputId)) {
      const text = 'literal' in part ? part.literal : String(samples.get(part.inputId));
      if (!sample.startsWith(text, offset)) throw new Error(`${path}: the authored text does not match the field samples.`);
      offset += text.length;
      continue;
    }
    const next = parts[index + 1];
    const delimiter = !next ? null : 'literal' in next ? next.literal : samples.has(next.inputId) ? String(samples.get(next.inputId)) : '';
    if (delimiter === '') throw new Error(`${path}: field "${part.inputId}" needs a sample on a $field layer before adjacent text fields can be filled.`);
    const end = delimiter === null ? sample.length : sample.indexOf(delimiter, offset);
    if (end < 0) throw new Error(`${path}: the authored text does not match field "${part.inputId}".`);
    if (delimiter !== null && sample.indexOf(delimiter, end + delimiter.length) !== -1)
      throw new Error(`${path}: field "${part.inputId}" has an ambiguous sample; give that field a $field layer.`);
    samples.set(part.inputId, sample.slice(offset, end));
    offset = end;
  }
  if (offset !== sample.length) throw new Error(`${path}: the authored text does not match the field samples.`);
}

/** Build the existing rules input model, then fill only when values were supplied. */
export function lowerDesignFields(
  rows: Row[], declarations: unknown, bindings: DesignFieldBinding[],
  opts: { path: string; values?: Record<string, unknown>; textDocument?: unknown },
): { rows: Row[]; inputs: DesignInputV1[]; recipes: DesignTextRecipeV1[]; textDocument?: unknown } {
  if (declarations !== undefined && !record(declarations)) throw new Error(`${opts.path}: expected an object of named fields.`);
  const entries = Object.entries(declarations ?? {});
  if (!entries.length && !bindings.length && opts.values === undefined) return { rows, inputs: [], recipes: [] };
  if (entries.length > 64) throw new Error(`${opts.path}: use up to 64 fields.`);
  const inputs: DesignInputV1[] = [];
  const byId = new Map<string, DesignInputV1>();
  for (const [id, declaration] of entries) {
    const path = `${opts.path}/${segment(id)}`;
    if (!isDesignToolInputId(id)) throw new Error(`${path}: use a valid field id.`);
    if (!record(declaration)) throw new Error(`${path}: expected a field declaration.`);
    for (const key of Object.keys(declaration)) if (!['label', 'type', 'max', 'required'].includes(key)) throw new Error(`${path}/${segment(key)}: unknown field setting.`);
    if (typeof declaration.label !== 'string' || !declaration.label.trim()) throw new Error(`${path}/label: expected a field label.`);
    if (!['text', 'image'].includes(String(declaration.type))) throw new Error(`${path}/type: expected text or image.`);
    if (declaration.required !== undefined && typeof declaration.required !== 'boolean') throw new Error(`${path}/required: expected true or false.`);
    if (declaration.max !== undefined && (declaration.type !== 'text' || !Number.isInteger(declaration.max) || Number(declaration.max) < 1))
      throw new Error(`${path}/max: expected a positive text length.`);
    const field: DesignInputV1 = {
      input: {
        id, label: declaration.label, type: declaration.type === 'image' ? 'asset' : 'text',
        ...(declaration.type === 'image' ? { assetType: 'image' as const, allowUpload: true } : {}),
        ...(declaration.max !== undefined ? { maxLength: Number(declaration.max) } : {}),
        ...(declaration.required !== undefined ? { required: declaration.required as boolean } : {}),
      },
      targets: [],
    };
    inputs.push(field);
    byId.set(id, field);
  }
  const variant: ArtboardVariantV1 = {
    id: 'document', label: 'Document', width: 1, height: 1, background: '', boxes: rows,
    ...(opts.textDocument ? { textDocument: parseTextDocument(opts.textDocument) } : {}),
  };
  const draft: DesignToolDraftV1 = {
    schemaVersion: 1, id: 'design-document', name: 'Design', version: '1.0.0', presentation: 'sidebar',
    formats: ['png', 'svg', 'pdf'], variants: [variant], defaultVariant: variant.id, inputs, choices: [], recipes: [],
  };
  const samples = new Map<string, unknown>();
  const setSample = (id: string, sample: unknown, path: string): void => {
    if (samples.has(id) && JSON.stringify(samples.get(id)) !== JSON.stringify(sample)) throw new Error(`${path}: field "${id}" has conflicting samples.`);
    samples.set(id, sample);
  };
  const fieldAt = (id: unknown, path: string): DesignInputV1 => {
    const field = typeof id === 'string' ? byId.get(id) : undefined;
    if (!field) throw new Error(`${path}: unknown field "${String(id)}".`);
    return field;
  };
  for (const binding of bindings) {
    const { row, source, field: id, path } = binding;
    if (typeof row.id !== 'string' || !row.id || rows.filter(other => other.id === row.id).length !== 1)
      throw new Error(`${path}/id: a field layer needs a unique id.`);
    if (id === undefined) continue;
    const field = fieldAt(id, `${path}/$field`);
    const property = field.input.type === 'asset' ? 'image' : 'text';
    if (row.kind !== property) throw new Error(`${path}/$field: field "${String(id)}" needs a ${property} layer.`);
    if (binding.text !== undefined) throw new Error(`${path}/$text: use either $field or $text on a text layer.`);
    const built = makeDesignInput({ ...draft, inputs: [] }, row.id, property)!;
    setSample(field.input.id, row.textStory ? built.input.default : source[property] ?? built.input.default, `${path}/$field`);
    field.targets.push(...built.targets);
  }
  for (const { row, source, text, path } of bindings) {
    if (text === undefined) continue;
    if (row.kind !== 'text') throw new Error(`${path}/$text: only text layers take a text recipe.`);
    const parts = textParts(text, `${path}/$text`);
    for (const part of parts) if ('inputId' in part && fieldAt(part.inputId, `${path}/$text`).input.type !== 'text')
      throw new Error(`${path}/$text: field "${part.inputId}" must be text.`);
    const built = makeDesignInput({ ...draft, inputs: [] }, String(row.id), 'text')!;
    const sample = row.textStory ? built.input.default : source.text;
    if (typeof sample !== 'string') throw new Error(`${path}/text: expected sample text.`);
    recipeSamples(parts, sample, samples, `${path}/$text`);
    draft.recipes.push({ target: built.targets[0]!, parts });
  }
  if (draft.recipes.length > 64) throw new Error(`${opts.path}: use up to 64 text recipes.`);
  for (const field of inputs) {
    const id = field.input.id;
    if (!samples.has(id)) throw new Error(`${opts.path}/${segment(id)}: field "${id}" needs a $field or $text layer.`);
    field.input.default = samples.get(id);
  }
  const supplied = opts.values ?? {};
  if (!record(supplied)) throw new Error('/fields: expected an object of field values.');
  for (const id of Object.keys(supplied)) if (!byId.has(id)) throw new Error(`/fields/${segment(id)}: unknown field "${id}".`);
  for (const values of [{}, supplied]) {
    for (const field of inputs) {
      const value = Object.hasOwn(values, field.input.id) ? values[field.input.id] : field.input.default;
      if (field.input.type === 'asset' && value !== null && typeof value !== 'string' && !record(value))
        throw new Error(`/fields/${segment(field.input.id)}: expected an image reference.`);
    }
    const finding = validateDesignValues(designToolPolicy(draft), values, true)[0];
    if (finding) throw new Error(`/fields/${segment(finding.inputId!)}: ${finding.message}`);
  }
  if (opts.values === undefined) return { rows, inputs, recipes: draft.recipes };
  const filled = structuredClone(variant);
  const values = Object.fromEntries(inputs.map(field => [field.input.id, Object.hasOwn(supplied, field.input.id) ? supplied[field.input.id] : field.input.default]));
  for (const field of inputs) {
    try { for (const target of field.targets) writeDesignValue(filled, target, values[field.input.id]); }
    catch (error) { throw new Error(`/fields/${segment(field.input.id)}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  for (const recipe of draft.recipes) {
    try { writeDesignValue(filled, recipe.target, recipe.parts.map(part => 'literal' in part ? part.literal : String(values[part.inputId] ?? '')).join('')); }
    catch (error) {
      const part = recipe.parts.find(part => 'inputId' in part)! as { inputId: string };
      throw new Error(`/fields/${segment(part.inputId)}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { rows: filled.boxes, inputs, recipes: draft.recipes, ...(filled.textDocument ? { textDocument: filled.textDocument } : {}) };
}
