// SPDX-License-Identifier: MPL-2.0
import { designSessionFields, type InputSpec } from '../../../../engine/src/design-tool/session-fields.ts';
import { constraintSignature } from './input-constraints.ts';

export { checkDesignSessionFields, designSessionDraft, designSessionFields, fillDesignSession } from '../../../../engine/src/design-tool/session-fields.ts';
export type { DesignSessionField, InputSpec } from '../../../../engine/src/design-tool/session-fields.ts';

type Row = Record<string, unknown>;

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
