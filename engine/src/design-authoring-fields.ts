// SPDX-License-Identifier: MPL-2.0
/** Named fields in a Design authoring document: `$fields`, `$field` and `$text`, lowered to the rules input model and filled from supplied values. */
import type { ArtboardVariantV1, DesignGuestPartV1, DesignGuestValueV1, DesignPropertyV1, DesignInputV1, DesignTextRecipeV1, DesignToolDraftV1, DesignToolFindingV1 } from '../../packages/core/src/design-tool-v1.ts';
import { DESIGN_GUEST_PARTS, DESIGN_PROPERTY_INPUT_TYPES, designToolPolicy, isDesignToolInputId, validateDesignValues, writeDesignValue, writeGuestValue } from '../../packages/core/src/design-tool-v1.ts';
import type { TokenSet } from './bridge/host-v1.ts';
import { standingGuestsFromTokens } from './partner-kit.ts';
import { makeDesignInput } from './design-tool/draft.ts';
import { parseTextDocument } from './text-story-document.ts';
import { textStyleResolver } from './text-styles.ts';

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

function parseGuestRef(raw: unknown): { fieldId: string; part: DesignGuestPartV1 } | null {
  if (typeof raw !== 'string') return null;
  const dot = raw.indexOf('.');
  if (dot <= 0) return null;
  const fieldId = raw.slice(0, dot);
  const part = raw.slice(dot + 1) as DesignGuestPartV1;
  return DESIGN_GUEST_PARTS.includes(part) ? { fieldId, part } : null;
}

function guestPropertyFor(part: DesignGuestPartV1, kind: unknown): DesignPropertyV1 {
  if (part === 'mark') return 'image';
  if (part === 'name' || part === 'short') return 'text';
  return kind === 'text' ? 'fg' : 'fill';
}

function mergeGuestSample(existing: unknown, part: DesignGuestPartV1, value: unknown): DesignGuestValueV1 {
  const base: DesignGuestValueV1 = record(existing) ? { ...(existing as DesignGuestValueV1) } : {};
  if (part === 'mark') base.mark = value;
  else if (part === 'name') base.name = String(value);
  else if (part === 'short') base.short = String(value);
  else if (part === 'colour.primary') base.colour = { ...(base.colour ?? {}), primary: String(value) };
  else if (part === 'colour.secondary') base.colour = { ...(base.colour ?? {}), secondary: String(value) };
  return base;
}

/** Build the existing rules input model, then fill only when values were supplied. */
export function lowerDesignFields(
  rows: Row[], declarations: unknown, bindings: DesignFieldBinding[],
  opts: { path: string; values?: Record<string, unknown>; textDocument?: unknown; tokens?: TokenSet | null },
): { rows: Row[]; inputs: DesignInputV1[]; recipes: DesignTextRecipeV1[]; textDocument?: unknown; findings?: DesignToolFindingV1[] } {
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
    const kind = declaration.type;
    if (!['text', 'image', 'colour', 'number', 'choice', 'guest'].includes(String(kind))) throw new Error(`${path}/type: expected text, image, colour, number, choice or guest.`);
    const settings = [
      'label', 'type', 'required',
      ...(kind === 'text' ? ['max']
        : kind === 'number' ? ['min', 'max', 'step']
          : kind === 'choice' ? ['options']
            : kind === 'guest' ? ['approved', 'role', 'surface'] : []),
    ];
    for (const key of Object.keys(declaration)) if (!settings.includes(key)) throw new Error(`${path}/${segment(key)}: unknown field setting.`);
    if (typeof declaration.label !== 'string' || !declaration.label.trim()) throw new Error(`${path}/label: expected a field label.`);
    if (declaration.required !== undefined && typeof declaration.required !== 'boolean') throw new Error(`${path}/required: expected true or false.`);
    if (kind === 'text' && declaration.max !== undefined && (!Number.isInteger(declaration.max) || Number(declaration.max) < 1))
      throw new Error(`${path}/max: expected a positive text length.`);
    if (kind === 'number') {
      for (const key of ['min', 'max', 'step']) if (declaration[key] !== undefined && (typeof declaration[key] !== 'number' || !Number.isFinite(declaration[key]) || key === 'step' && Number(declaration[key]) <= 0))
        throw new Error(`${path}/${key}: expected a finite ${key === 'step' ? 'positive ' : ''}number.`);
      if (declaration.min !== undefined && declaration.max !== undefined && Number(declaration.min) > Number(declaration.max)) throw new Error(`${path}/max: maximum must be at least the minimum.`);
    }
    let options: Array<{ value: string; label: string }> | undefined;
    if (kind === 'choice') {
      if (!Array.isArray(declaration.options) || !declaration.options.length) throw new Error(`${path}/options: expected labelled options.`);
      options = declaration.options.map((option: unknown, index: number) => {
        if (!record(option) || typeof option.value !== 'string' || !option.value || typeof option.label !== 'string' || !option.label.trim() || Object.keys(option).some(key => !['value', 'label'].includes(key)))
          throw new Error(`${path}/options/${index}: expected a value and a label.`);
        return { value: option.value, label: option.label };
      });
      if (new Set(options.map(option => option.value)).size !== options.length) throw new Error(`${path}/options: option values must be unique.`);
    }
    let approved: string[] | undefined;
    if (kind === 'guest') {
      if (declaration.approved !== undefined) {
        if (!Array.isArray(declaration.approved) || declaration.approved.some(item => typeof item !== 'string' || !item.trim()))
          throw new Error(`${path}/approved: expected an array of approved kit ids.`);
        approved = declaration.approved.map(item => String(item).trim());
      }
      if (declaration.role !== undefined && (typeof declaration.role !== 'string' || !declaration.role.trim()))
        throw new Error(`${path}/role: expected a standing guest role.`);
      if (declaration.surface !== undefined && !['light', 'dark', 'square', 'mono'].includes(String(declaration.surface)))
        throw new Error(`${path}/surface: expected light, dark, square or mono.`);
    }
    const field: DesignInputV1 = {
      input: {
        id, label: declaration.label,
        type: kind === 'image' ? 'asset' : kind === 'colour' ? 'color' : kind === 'number' ? 'number' : kind === 'choice' ? 'select' : 'text',
        ...(kind === 'image' ? { assetType: 'image' as const, allowUpload: true } : {}),
        ...(kind === 'text' && declaration.max !== undefined ? { maxLength: Number(declaration.max) } : {}),
        ...(kind === 'number' ? Object.fromEntries(['min', 'max', 'step'].filter(key => declaration[key] !== undefined).map(key => [key, declaration[key]])) : {}),
        ...(options ? { options } : {}),
        ...(declaration.required !== undefined ? { required: declaration.required as boolean } : {}),
      },
      targets: [],
      ...(kind === 'guest' ? {
        guest: {
          ...(declaration.role ? { role: String(declaration.role).trim() } : {}),
          ...(declaration.surface ? { surface: declaration.surface as 'light' | 'dark' | 'square' | 'mono' } : {}),
        },
      } : {}),
      ...(approved ? { approved } : {}),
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
    if (typeof id !== 'string' && (!record(id) || !Object.keys(id).length)) throw new Error(`${path}/$field: expected a field id or property bindings.`);
    const stringGuest = typeof id === 'string' ? parseGuestRef(id) : null;
    const properties: Array<[string, unknown, DesignGuestPartV1 | undefined]> = typeof id === 'string'
      ? [[stringGuest ? guestPropertyFor(stringGuest.part, row.kind) : (row.kind === 'image' ? 'image' : 'text'), stringGuest ? stringGuest.fieldId : id, stringGuest?.part]]
      : Object.entries(id).map(([key, ref]) => {
          const parsed = parseGuestRef(ref);
          return parsed ? [key, parsed.fieldId, parsed.part] : [key, ref, undefined];
        });
    for (const [key, fieldId, guestPart] of properties) {
      const at = typeof id === 'string' ? `${path}/$field` : `${path}/$field/${segment(String(key))}`;
      const field = fieldAt(fieldId, at);
      if (!Object.hasOwn(DESIGN_PROPERTY_INPUT_TYPES, String(key))) throw new Error(`${at}: unknown property.`);
      const property = key as DesignPropertyV1;
      const kinds = property === 'fill' ? ['box', 'path'] : ['image', 'fit', 'imageFraming'].includes(property) ? ['image'] : ['text'];
      if (!kinds.includes(String(row.kind))) throw new Error(`${at}: field "${field.input.id}" cannot set ${property} on a ${String(row.kind)} layer; ${property} is for ${kinds.length > 1 ? `a ${kinds.join(' or a ')}` : `${/^[aeiou]/.test(kinds[0]!) ? 'an' : 'a'} ${kinds[0]}`} layer.`);
      if (field.guest) {
        if (!guestPart) throw new Error(`${at}: guest field "${field.input.id}" needs a target part (mark, name, short, colour.primary or colour.secondary).`);
        const expected = guestPart === 'mark' ? ['image'] : guestPart === 'name' || guestPart === 'short' ? ['text'] : ['fill', 'fg'];
        if (!expected.includes(property)) throw new Error(`${at}: guest part "${guestPart}" cannot set ${property}.`);
      } else {
        if (guestPart) throw new Error(`${at}: field "${field.input.id}" is not a guest field.`);
        if (!DESIGN_PROPERTY_INPUT_TYPES[property].includes(field.input.type)) throw new Error(`${at}: field "${field.input.id}" has the wrong type for ${property}; expected ${DESIGN_PROPERTY_INPUT_TYPES[property].join(' or ')}.`);
      }
      if (binding.text !== undefined && property === 'text') throw new Error(`${path}/$text: use either $field or $text on a text layer.`);
      const built = ['text', 'image', 'fg', 'fill'].includes(property) ? makeDesignInput({ ...draft, inputs: [] }, row.id, property as 'text' | 'image' | 'fg' | 'fill') : null;
      const story = variant.textDocument?.stories.find(story => story.id === row.textStory);
      const character = story ? textStyleResolver(variant.textDocument!).character(story, story.paragraphs[0]!, 0) : undefined;
      const storyValue = property === 'text' ? story?.source : property === 'fontSize' ? character?.size : property === 'fg' ? character?.color : property === 'font' ? character?.font : property === 'weight' ? character?.weight : undefined;
      // A box or a path keeps its fill in `bg`, so that is the authored sample of a fill field.
      const stored = property === 'fill' ? 'bg' : property;
      const sample = storyValue ?? source[stored] ?? row[stored] ?? built?.input.default;
      if (sample === undefined) throw new Error(`${at}: field "${field.input.id}" needs an authored sample.`);
      if (field.guest && guestPart) {
        samples.set(field.input.id, mergeGuestSample(samples.get(field.input.id), guestPart, sample));
        field.targets.push({ variantId: variant.id, layerId: row.id, property, guest: guestPart });
      } else {
        setSample(field.input.id, sample, at);
        field.targets.push({ variantId: variant.id, layerId: row.id, property });
      }
    }
  }

  for (const { row, source, text, path } of bindings) {
    if (text === undefined) continue;
    if (row.kind !== 'text') throw new Error(`${path}/$text: only text layers take a text recipe.`);
    const parts = textParts(text, `${path}/$text`);
    for (const part of parts) if ('inputId' in part && fieldAt(part.inputId, `${path}/$text`).input.type !== 'text')
      throw new Error(`${path}/$text: field "${part.inputId}" must be text.`);
    const built = makeDesignInput({ ...draft, inputs: [] }, String(row.id), 'text', { recipe: true })!;
    const sample = row.textStory ? built.input.default : source.text;
    if (typeof sample !== 'string') throw new Error(`${path}/text: expected sample text.`);
    recipeSamples(parts, sample, samples, `${path}/$text`);
    draft.recipes.push({ target: built.targets[0]!, parts });
  }
  if (draft.recipes.length > 64) throw new Error(`${opts.path}: use up to 64 text recipes.`);
  const standing = standingGuestsFromTokens(opts.tokens);
  for (const field of inputs) {
    const id = field.input.id;
    if (!samples.has(id)) throw new Error(`${opts.path}/${segment(id)}: field "${id}" needs a $field or $text layer.`);
    const sample = samples.get(id);
    if (field.guest) {
      const role = field.guest.role ?? id;
      const standingId = standing[role];
      const base = record(sample) ? { ...(sample as DesignGuestValueV1) } : {};
      if (standingId) base.id = standingId;
      else if (field.approved?.length && !base.id) base.id = field.approved[0];
      field.input.default = base;
    } else {
      field.input.default = sample;
    }
  }
  const supplied = opts.values ?? {};
  if (!record(supplied)) throw new Error('/fields: expected an object of field values.');
  for (const id of Object.keys(supplied)) if (!byId.has(id)) throw new Error(`/fields/${segment(id)}: unknown field "${id}".`);
  for (const values of [{}, supplied]) {
    for (const field of inputs) {
      const value = Object.hasOwn(values, field.input.id) ? values[field.input.id] : field.input.default;
      if (field.input.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value)))
        throw new Error(`/fields/${segment(field.input.id)}: expected a finite number.`);
      if (field.input.type === 'asset' && value !== null && typeof value !== 'string' && !record(value))
        throw new Error(`/fields/${segment(field.input.id)}: expected an image reference.`);
    }
    const finding = validateDesignValues(designToolPolicy(draft), values, true)[0];
    if (finding) throw new Error(`/fields/${segment(finding.inputId!)}: ${finding.message}`);
  }
  if (opts.values === undefined) return { rows, inputs, recipes: draft.recipes };
  const filled = structuredClone(variant);
  const findings: DesignToolFindingV1[] = [];
  const values = Object.fromEntries(inputs.map(field => [field.input.id, Object.hasOwn(supplied, field.input.id) ? supplied[field.input.id] : field.input.default]));
  for (const field of inputs) {
    try {
      for (const target of field.targets) {
        if (field.guest && target.guest) writeGuestValue(filled, target, values[field.input.id], { inputId: field.input.id, label: field.input.label, findings });
        else writeDesignValue(filled, target, values[field.input.id]);
      }
    }
    catch (error) { throw new Error(`/fields/${segment(field.input.id)}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  for (const recipe of draft.recipes) {
    try { writeDesignValue(filled, recipe.target, recipe.parts.map(part => 'literal' in part ? part.literal : String(values[part.inputId] ?? '')).join('')); }
    catch (error) {
      const part = recipe.parts.find(part => 'inputId' in part)! as { inputId: string };
      throw new Error(`/fields/${segment(part.inputId)}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { rows: filled.boxes, inputs, recipes: draft.recipes, ...(filled.textDocument ? { textDocument: filled.textDocument } : {}), ...(findings.length ? { findings } : {}) };
}

/** Read named fields from a saved `__designTool` draft when a document declares no `$fields`. */
export function lowerDesignToolFields(
  rows: Row[], rawDraft: unknown,
  opts: { values?: Record<string, unknown>; textDocument?: unknown },
): { rows: Row[]; inputs: DesignInputV1[]; recipes: DesignTextRecipeV1[]; textDocument?: unknown } {
  if (!record(rawDraft) || rawDraft.schemaVersion !== 1 || rawDraft.sourceTool || !Array.isArray(rawDraft.inputs) || !Array.isArray(rawDraft.recipes)) {
    return { rows, inputs: [], recipes: [] };
  }
  const source = rawDraft as unknown as DesignToolDraftV1;
  const inRecipe = new Set(source.recipes.flatMap(r => r.parts.flatMap(p => 'inputId' in p ? [p.inputId] : [])));
  const inputs: DesignInputV1[] = [];
  for (const field of source.inputs) {
    if (!record(field) || !record(field.input) || typeof field.input.id !== 'string' || !Array.isArray(field.targets)) continue;
    const targets = field.targets.filter(t => rows.some(r => r.id === t.layerId)).map(t => ({ ...t, variantId: 'document' }));
    if (!targets.length && !inRecipe.has(field.input.id)) continue;
    inputs.push({ ...structuredClone(field), targets });
  }
  const recipes: DesignTextRecipeV1[] = source.recipes
    .filter(r => rows.some(row => row.id === r.target.layerId))
    .map(r => ({ ...structuredClone(r), target: { ...r.target, variantId: 'document' } }));
  if (!inputs.length && opts.values === undefined) return { rows, inputs: [], recipes: [] };
  const variant: ArtboardVariantV1 = {
    id: 'document', label: 'Document', width: 1, height: 1, background: '', boxes: rows,
    ...(opts.textDocument ? { textDocument: parseTextDocument(opts.textDocument) } : {}),
  };
  const draft: DesignToolDraftV1 = {
    schemaVersion: 1, id: source.id || 'design-document', name: source.name || 'Design', version: source.version || '1.0.0',
    presentation: source.presentation || 'sidebar', formats: source.formats?.length ? source.formats : ['png', 'svg', 'pdf'],
    variants: [variant], defaultVariant: variant.id, inputs, choices: [], recipes,
  };
  const byId = new Map(inputs.map(f => [f.input.id, f]));
  const supplied = opts.values ?? {};
  if (!record(supplied)) throw new Error('/fields: expected an object of field values.');
  for (const id of Object.keys(supplied)) if (!byId.has(id)) throw new Error(`/fields/${segment(id)}: unknown field "${id}".`);
  if (opts.values === undefined) return { rows, inputs, recipes };
  const finding = validateDesignValues(designToolPolicy(draft), supplied, true)[0];
  if (finding) throw new Error(`/fields/${segment(finding.inputId!)}: ${finding.message}`);
  const filled = structuredClone(variant);
  const values = Object.fromEntries(inputs.map(field => [field.input.id, Object.hasOwn(supplied, field.input.id) ? supplied[field.input.id] : field.input.default]));
  for (const field of inputs) {
    try { for (const target of field.targets) writeDesignValue(filled, target, values[field.input.id]); }
    catch (error) { throw new Error(`/fields/${segment(field.input.id)}: ${error instanceof Error ? error.message : String(error)}`); }
  }
  for (const recipe of recipes) {
    try { writeDesignValue(filled, recipe.target, recipe.parts.map(part => 'literal' in part ? part.literal : String(values[part.inputId] ?? '')).join('')); }
    catch (error) {
      const part = recipe.parts.find(part => 'inputId' in part)! as { inputId: string };
      throw new Error(`/fields/${segment(part.inputId)}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { rows: filled.boxes, inputs, recipes, ...(filled.textDocument ? { textDocument: filled.textDocument } : {}) };
}
