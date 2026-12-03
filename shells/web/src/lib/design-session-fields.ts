// SPDX-License-Identifier: MPL-2.0
/**
 * The named fields of a saved Lolly Design session, read and written in place (plan 377).
 *
 * A Design session shared with rules keeps its draft at `__designTool`: typed inputs
 * (`DesignInputV1`) bound to layer properties, text recipes that join fields into one
 * text layer, and choices. This module reads each field's current value from the layers
 * it targets, checks values with the SDK's `validateDesignValues`, and writes values back
 * with the SDK's `writeDesignValue`, joining every text recipe that uses a changed field
 * again. That is the fill `lolly batch --document` runs on a template, so the app and the
 * terminal give the same layers for the same values.
 *
 * Pure: no DOM, no host, no storage. The Batch view and multi-edit both use this module.
 *
 * - {@link designSessionFields}: the fields, each with its input and its current value.
 * - {@link checkDesignSessionFields}: the values a field rule refuses, before drawing.
 * - {@link fillDesignSession}: new session values with the given field values written in.
 * - {@link sharedDesignFields}: the fields several sessions share, with each one's value.
 *
 * Left out of the fields: a choice that picks an artboard (a session draws
 * every artboard; a page address chooses one), an input linked to nothing, and every
 * field of a draft made from another tool (`sourceTool`), whose inputs are that tool's own.
 */
import {
  designSelection, designToolPolicy, validateDesignValues, writeDesignValue,
  type ArtboardVariantV1, type DesignInputV1, type DesignTargetV1, type DesignToolDraftV1, type DesignToolFindingV1,
} from '@lolly-tools/core/design-tool-v1';
import type { TextDocumentV1 } from '@lolly-tools/core/text-v1';
import { parseTextDocument } from '../../../../engine/src/text-story-document.ts';
import { textStyleResolver } from '../../../../engine/src/text-styles.ts';
import { constraintSignature } from './input-constraints.ts';

type Row = Record<string, unknown>;
/** A field's input, as declared in the SDK's rules draft. */
export type InputSpec = DesignInputV1['input'];

/** One named field of a Design session. */
export interface DesignSessionField {
  /** The field id: the rules draft's id, and the header of a terminal CSV column. */
  id: string;
  /** The input as the draft declares it: type, label, limits, options. */
  input: InputSpec;
  /** The value the session shows now, read from the layers the field targets. */
  value: unknown;
}

const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);

function isDesignToolDraft(value: unknown): value is DesignToolDraftV1 {
  return record(value)
    && value.schemaVersion === 1
    && !value.sourceTool
    && Array.isArray(value.inputs)
    && Array.isArray(value.variants)
    && Array.isArray(value.choices)
    && Array.isArray(value.recipes);
}

/** The rules draft a session carries, when it has the shape this module reads. */
export function designSessionDraft(values: Readonly<Row> | null | undefined): DesignToolDraftV1 | undefined {
  const draft = values?.__designTool;
  return isDesignToolDraft(draft) ? draft : undefined;
}

/** The session's layers as an array, whether it stores them as rows or as JSON text. */
function sessionBoxes(values: Readonly<Row>): Row[] {
  let boxes: unknown = values.boxes;
  if (typeof boxes === 'string') { try { boxes = JSON.parse(boxes); } catch { boxes = []; } }
  return Array.isArray(boxes) ? boxes.filter(record) : [];
}

/** The session's text document, parsed, or undefined when it has none or it does not read. */
function sessionTextDocument(values: Readonly<Row>): TextDocumentV1 | undefined {
  const raw = values.textDocument;
  if (raw === undefined || raw === null || raw === '') return undefined;
  try { return parseTextDocument(raw); } catch { return undefined; }
}

/** The inputs of a draft that are fields of the session, in draft order. */
function fieldInputs(draft: DesignToolDraftV1): DesignInputV1[] {
  const inRecipe = new Set(draft.recipes.flatMap(recipe => recipe.parts.flatMap(part => 'inputId' in part ? [part.inputId] : [])));
  return draft.inputs.filter(field => {
    if (!record(field) || !record(field.input) || typeof field.input.id !== 'string' || !Array.isArray(field.targets)) return false;
    const choice = draft.choices.find(c => c.inputId === field.input.id);
    if (choice) return !choice.options.some(option => option.variantId) && choice.options.some(option => option.writes.length);
    return field.targets.length > 0 || inRecipe.has(field.input.id);
  });
}

/** What one target property reads in the session now, or undefined when the layer is gone. */
function readTarget(boxes: Row[], doc: TextDocumentV1 | undefined, target: DesignTargetV1): unknown {
  const box = boxes.find(row => row.id === target.layerId);
  if (!box) return undefined;
  const story = box.textStory && doc ? doc.stories.find(s => s.id === box.textStory) : undefined;
  if (story && doc) {
    if (target.property === 'text') return story.source;
    try {
      const character = textStyleResolver(doc).character(story, story.paragraphs[0]!, 0);
      const value = target.property === 'fontSize' ? character.size : target.property === 'fg' ? character.color
        : target.property === 'font' ? character.font : target.property === 'weight' ? character.weight : undefined;
      if (value !== undefined) return value;
    } catch { /* a style the resolver cannot follow reads from the layer */ }
  }
  // A box or a path draws its fill from `bg` (writeDesignValue sets both).
  if (target.property === 'fill') return box.bg ?? box.fill;
  return box[target.property];
}

/**
 * A field that only feeds text recipes has no layer of its own, so its value is read
 * back from the joined text, with the literal parts as separators. When a separator
 * also appears inside a value, each value before it is read as short as it can be.
 */
function readFromRecipe(draft: DesignToolDraftV1, boxes: Row[], doc: TextDocumentV1 | undefined, id: string): string | undefined {
  for (const recipe of draft.recipes) {
    if (!recipe.parts.some(part => 'inputId' in part && part.inputId === id)) continue;
    const text = readTarget(boxes, doc, recipe.target);
    if (typeof text !== 'string') continue;
    const literal = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = recipe.parts.map(part => 'literal' in part ? literal(part.literal) : '([\\s\\S]*?)').join('');
    const match = new RegExp(`^${pattern}$`).exec(text);
    if (!match) continue;
    const at = recipe.parts.filter(part => 'inputId' in part).findIndex(part => 'inputId' in part && part.inputId === id);
    const value = match[at + 1];
    if (value !== undefined) return value;
  }
  return undefined;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The current value of every field, keyed by field id. */
function currentValues(draft: DesignToolDraftV1, fields: DesignInputV1[], boxes: Row[], doc: TextDocumentV1 | undefined): Row {
  const out: Row = {};
  for (const field of fields) {
    const { id } = field.input;
    const choice = draft.choices.find(c => c.inputId === id);
    let value: unknown;
    // The option whose writes the layers hold now; an option that writes nothing keeps
    // the authored layers, so it answers only when no other option does.
    if (choice) value = (choice.options.find(option => option.writes.length && option.writes.every(w => same(readTarget(boxes, doc, w), w.value)))
      ?? choice.options.find(option => !option.writes.length))?.value;
    else {
      for (const target of field.targets) { value = readTarget(boxes, doc, target); if (value !== undefined) break; }
      if (value === undefined) value = readFromRecipe(draft, boxes, doc, id);
    }
    out[id] = value === undefined ? field.input.default : value;
  }
  return out;
}

/** The named fields of a saved Design session, in draft order. None when it carries no rules. */
export function designSessionFields(values: Readonly<Row> | null | undefined): DesignSessionField[] {
  const draft = designSessionDraft(values);
  if (!draft || !values) return [];
  const fields = fieldInputs(draft);
  const current = currentValues(draft, fields, sessionBoxes(values), sessionTextDocument(values));
  return fields.map(field => ({ id: field.input.id, input: field.input, value: current[field.input.id] }));
}

/**
 * The values the field rules refuse (required, length, choice, number range, colour,
 * approved values), from the SDK's `validateDesignValues`. `supplied` holds the values a
 * caller states; a field it leaves out keeps the session's current value.
 */
export function checkDesignSessionFields(values: Readonly<Row>, supplied: Readonly<Row>, required = true): DesignToolFindingV1[] {
  const draft = designSessionDraft(values);
  if (!draft) return [];
  const fields = fieldInputs(draft);
  const ids = new Set(fields.map(field => field.input.id));
  const current = currentValues(draft, fields, sessionBoxes(values), sessionTextDocument(values));
  const stated = Object.fromEntries(Object.entries(supplied).filter(([id]) => ids.has(id)));
  return validateDesignValues({ ...designToolPolicy(draft), inputs: fields }, { ...current, ...stated }, required);
}

/**
 * New session values with `supplied` written into the layers each field targets, and
 * every text recipe that uses a supplied field joined again. A field id the session does
 * not declare is ignored. The layers and the text document keep the form the session
 * stores them in (rows or JSON text). A write the SDK refuses (text over a story's
 * limits) throws with the field's label.
 */
export function fillDesignSession(values: Readonly<Row>, supplied: Readonly<Row>): Row {
  const draft = designSessionDraft(values);
  const out: Row = { ...values };
  if (!draft) return out;
  const fields = fieldInputs(draft);
  const byId = new Map(fields.map(field => [field.input.id, field]));
  const given = Object.entries(supplied).filter(([id]) => byId.has(id));
  if (!given.length) return out;
  const boxes = structuredClone(sessionBoxes(values));
  const doc = sessionTextDocument(values);
  const current = currentValues(draft, fields, boxes, doc);
  const merged: Row = { ...current, ...Object.fromEntries(given) };
  const fixed = designSelection({ ...designToolPolicy(draft), inputs: fields }, merged).fixed;
  const written = new Set<string>();
  const write = (target: DesignTargetV1, value: unknown, label: string): void => {
    const view: ArtboardVariantV1 = { id: target.variantId, label: '', width: 1, height: 1, background: '', boxes, ...(doc ? { textDocument: doc } : {}) };
    written.add(target.layerId);
    try { writeDesignValue(view, target, value); }
    catch (error) { throw new Error(`${label}: ${error instanceof Error ? error.message : String(error)}`); }
  };
  for (const [id, value] of given) {
    if (fixed.has(id)) continue;
    const field = byId.get(id)!;
    const label = field.input.label || id;
    const choice = draft.choices.find(c => c.inputId === id);
    if (choice) {
      for (const w of choice.options.find(option => option.value === value)?.writes ?? []) write(w, w.value, label);
      continue;
    }
    for (const target of field.targets) write(target, value, label);
  }
  for (const recipe of draft.recipes) {
    if (!recipe.parts.some(part => 'inputId' in part && given.some(([id]) => id === part.inputId))) continue;
    const first = recipe.parts.find(part => 'inputId' in part) as { inputId: string };
    write(recipe.target, recipe.parts.map(part => 'literal' in part ? part.literal : String(merged[part.inputId] ?? '')).join(''), byId.get(first.inputId)?.input.label || first.inputId);
    // A required line reads its field values from `lineFields`, as a rules tool writes them.
    const line = boxes.find(box => box.id === recipe.target.layerId);
    if (typeof line?.line === 'string' && line.line) line.lineFields = Object.fromEntries(recipe.parts.flatMap(part => 'inputId' in part ? [[part.inputId, merged[part.inputId]]] : []));
  }
  out.boxes = typeof values.boxes === 'string' ? JSON.stringify(boxes) : boxes;
  // The text document is written back only when a field wrote into one of its stories.
  if (doc && boxes.some(box => box.textStory && written.has(String(box.id)))) out.textDocument = typeof values.textDocument === 'string' ? JSON.stringify(doc) : doc;
  return out;
}

/** A named field several Design sessions share, for editing them together. */
export interface SharedDesignField {
  /** The field id. */
  id: string;
  /** The input, as declared by the first session with the field. */
  input: InputSpec;
  /** The indexes, in the list given, of the sessions that have this field. */
  sessions: number[];
  /** One entry per session given: its current value, or undefined where it lacks the field. */
  values: unknown[];
}

/**
 * The named fields that two or more of the given sessions share: the same id, the same
 * input type and the same limits (`constraintSignature`, the rule Batch shares a column
 * by). A field id two sessions declare with other limits is not shared. In the order the
 * fields are first met: session by session, each in its draft order.
 */
export function sharedDesignFields(sessions: ReadonlyArray<Readonly<Row> | null | undefined>): SharedDesignField[] {
  const groups = new Map<string, SharedDesignField>();
  sessions.forEach((values, index) => {
    for (const field of designSessionFields(values)) {
      const key = `${field.id}\n${constraintSignature(field.input)}`;
      let group = groups.get(key);
      if (!group) {
        group = { id: field.id, input: field.input, sessions: [], values: new Array(sessions.length).fill(undefined) };
        groups.set(key, group);
      }
      group.sessions.push(index);
      group.values[index] = field.value;
    }
  });
  return [...groups.values()].filter(group => group.sessions.length >= 2);
}
