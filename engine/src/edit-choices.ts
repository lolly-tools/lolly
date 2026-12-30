// SPDX-License-Identifier: MPL-2.0
/** Build a reviewable patch from host-defined choices without giving the chooser a document. */
import { editableScalar } from './edit-rules.ts';

type Scalar = string | number | boolean;
type Version = { documentId: string; toolId: string; revision: number };
type Field = Parameters<typeof editableScalar>[0] & { value: unknown };
export interface EditChoice {
  /** Opaque question id. Never interpret a reply as a field name or path. */
  id: string;
  input: string;
  /** Exact original field, including whitespace and any unedited cells. */
  before: Scalar;
  /** Optional half-open UTF-16 range supplied by a trusted parser on this snapshot. */
  range?: readonly [number, number];
  options: Readonly<Record<string, Scalar>>;
}
export type EditOffer = Version & { choices: readonly EditChoice[] };
type Result =
  | { kind: 'review'; patch: Record<string, Scalar> }
  | { kind: 'stale' | 'unavailable' | 'invalid' };

const editChoiceId = (key: string) => /^[a-zA-Z0-9_-]{1,64}$/.test(key)
  && !Object.hasOwn(Object.prototype, key) && key !== 'prototype';

function fitsEditChoice(field: Field, value: Scalar): boolean {
  switch (field.type) {
    case 'number': return Number.isFinite(value);
    case 'boolean': return typeof value === 'boolean';
    case 'select': return !!field.options?.some(option => option.value === value);
    default: return typeof value === 'string';
  }
}

function editChoiceBoundary(text: string, offset: number) {
  return Number.isSafeInteger(offset) && offset >= 0 && offset <= text.length
    && !(offset && (text.codePointAt(offset - 1) ?? 0) > 0xffff);
}

/**
 * Only the answer is untrusted JSON. Bind the offer to the request on the host.
 * Give the chooser just the question ids, permitted descriptions and option ids.
 * Never send the offer or this result to the model. A valid selection can still
 * be wrong. Review the diff, recheck policy and run normal validation at commit.
 */
export function proposeEditChoices(
  current: Version & { fields: readonly Field[] }, offer: EditOffer, answer: unknown,
): Result {
  if (!current.documentId || !current.toolId || !Number.isSafeInteger(current.revision) || current.revision < 0
    || current.documentId !== offer.documentId || current.toolId !== offer.toolId
    || current.revision !== offer.revision) return { kind: 'stale' };
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)
    || !offer.choices.length || offer.choices.length > 64
    || Object.keys(answer).length !== offer.choices.length) return { kind: 'invalid' };

  const seen = new Set<string>();
  const patch = new Map<string, Scalar>();
  const spans = new Map<string, { start: number; end: number; value: string }[]>();
  for (const { id, input, before, range, options } of offer.choices) {
    if (!editChoiceId(id) || seen.has(id) || !Object.hasOwn(answer, id)) return { kind: 'invalid' };
    seen.add(id);
    const selected = (answer as Record<string, unknown>)[id];
    if (typeof selected !== 'string' || !editChoiceId(selected) || !Object.hasOwn(options, selected)) return { kind: 'invalid' };
    const matches = current.fields.filter(f => f.id === input);
    const field = matches[0];
    if (!field || matches.length !== 1 || !editChoiceId(input) || !editableScalar(field)) return { kind: 'unavailable' };
    if (field.value !== before) return { kind: 'stale' };
    const value = options[selected]!;
    if (!fitsEditChoice(field, value) || patch.has(input)) return { kind: 'invalid' };
    if (!range) {
      if (spans.has(input)) return { kind: 'invalid' };
      patch.set(input, value);
      continue;
    }
    const [start, end] = range;
    if ((field.type !== 'text' && field.type !== 'longtext') || typeof before !== 'string' || typeof value !== 'string'
      || !editChoiceBoundary(before, start) || !editChoiceBoundary(before, end) || start > end) return { kind: 'invalid' };
    const list = spans.get(input) ?? [];
    list.push({ start, end, value });
    spans.set(input, list);
  }
  for (const [input, list] of spans) {
    const source = current.fields.find(f => f.id === input)!.value as string;
    let cursor = 0, previous = -1, text = '';
    for (const { start, end, value } of list.sort((a, b) => a.start - b.start)) {
      if (start < cursor || start === previous) return { kind: 'invalid' };
      text += source.slice(cursor, start) + value;
      previous = start;
      cursor = end;
    }
    patch.set(input, text + source.slice(cursor));
  }
  return { kind: 'review', patch: Object.fromEntries(patch) };
}
