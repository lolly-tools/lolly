// SPDX-License-Identifier: MPL-2.0
/**
 * A design system's kinds of communication, as the Rules room lists them: each kind in
 * the design system's own words, together with the rules written for that kind.
 *
 * The record and the rules are two separate things in the token document. The record
 * says what the organisation makes (engine/src/communications.ts). A `required-line` or
 * `mark-use` rule lists kinds by id (engine/src/communication-rules.ts), and nothing in
 * the engine checks that the ids match. This module joins the two for display and says
 * which ids a rule gives that the record does not list.
 */
import type { BrandRuleV1 } from '@lolly-tools/core/brand-system-v1';
import { communicationsOf } from '../../../../../engine/src/communications.ts';
import { markUseParameters, requiredLineParameters } from '../../../../../engine/src/communication-rules.ts';

/** A line a kind must carry, from one `required-line` rule. */
export interface KindLine { rule: string; text: string; pt: number; px: number }

export interface KindRow {
  id: string;
  label: string;
  description: string;
  /** The body that issues this kind, when another body does. */
  issuer: string;
  /** False when the design system says this kind is not made in Lolly. */
  made: boolean;
  reason: string;
  lines: KindLine[];
  /** The labels of the `mark-use` rules that keep a mark to this kind. */
  marks: string[];
}

export interface KindsView {
  /** `absent`: nothing stated, so the room draws nothing. */
  state: 'absent' | 'readable' | 'unreadable';
  kinds: KindRow[];
  /** Kind ids a rule gives that the record does not list, in first-seen order. */
  unlisted: string[];
  /** The first reason an unreadable record gives. */
  problem: string;
}

/** The kinds a rule is written for: a required line's kinds, or the kinds a mark is kept to. */
export function ruleKinds(rule: BrandRuleV1): string[] {
  if (rule.kind === 'required-line') return requiredLineParameters(rule.parameters)?.communications ?? [];
  if (rule.kind === 'mark-use') return markUseParameters(rule.parameters)?.only ?? [];
  return [];
}

export function communicationKinds(doc: unknown, rules: readonly BrandRuleV1[]): KindsView {
  const reading = communicationsOf(doc);
  if (reading.state === 'absent') return { state: 'absent', kinds: [], unlisted: [], problem: '' };
  if (reading.state === 'unreadable') return { state: 'unreadable', kinds: [], unlisted: [], problem: reading.problems[0]?.message ?? '' };
  const kinds: KindRow[] = reading.communications.map(kind => ({
    id: kind.id, label: kind.label, description: kind.description ?? '', issuer: kind.issuer?.name ?? '',
    made: kind.made !== false, reason: kind.reason ?? '', lines: [], marks: [],
  }));
  const byId = new Map(kinds.map(kind => [kind.id, kind]));
  const unlisted: string[] = [];
  for (const rule of rules) {
    const line = rule.kind === 'required-line' ? requiredLineParameters(rule.parameters) : null;
    for (const id of ruleKinds(rule)) {
      const kind = byId.get(id);
      if (!kind) { if (!unlisted.includes(id)) unlisted.push(id); continue; }
      if (line) kind.lines.push({ rule: rule.label, text: line.text, pt: line.minSize?.pt ?? 0, px: line.minSize?.px ?? 0 });
      else kind.marks.push(rule.label);
    }
  }
  return { state: 'readable', kinds, unlisted, problem: '' };
}

/** A kind's label for a rule's own row, falling back to the id a rule gives. */
export function kindLabels(ids: readonly string[], view: KindsView): string[] {
  return ids.map(id => view.kinds.find(kind => kind.id === id)?.label ?? id);
}
