// SPDX-License-Identifier: MPL-2.0
/** The design system's own communication kinds, carried without enforcing rules. */
import Ajv, { type ValidateFunction } from 'ajv';
import schema from '@lolly-tools/core/schema/communications-v1.schema.json' with { type: 'json' };
import type { CommunicationV1 } from '@lolly-tools/core/brand-system-v1';
import { TOKEN_EXT } from './token-ext.ts';

export interface CommunicationProblem { pointer: string; message: string }
export interface CommunicationsReading {
  state: 'absent' | 'readable' | 'unreadable';
  communications: CommunicationV1[];
  problems: CommunicationProblem[];
}
export interface CommunicationIssue {
  code: 'communication.unknown' | 'communication.unchecked' | 'communication.not-made';
  severity: 'warning';
  message: string;
  reason?: string;
}
export interface CommunicationRefusal {
  id: string;
  label: string;
  reason: string;
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
let validator: ValidateFunction<CommunicationV1[]> | undefined;
export { readCommunication, savedCommunication } from './communication-state.ts';

/** Invalid collections are reported whole, with no partial list or inferred kinds. */
export function communicationsReading(value: unknown): CommunicationsReading {
  if (value === undefined) return { state: 'absent', communications: [], problems: [] };
  if (!validator) validator = new Ajv({ allErrors: true }).compile<CommunicationV1[]>(schema);
  const validate = validator;
  if (!validate(value)) return {
    state: 'unreadable', communications: [],
    problems: (validate.errors ?? []).slice(0, 50).map(error => ({ pointer: error.instancePath, message: error.message ?? 'Invalid communication record.' })),
  };
  const seen = new Set<string>();
  const problems: CommunicationProblem[] = [];
  value.forEach((kind, index) => {
    if (seen.has(kind.id)) problems.push({ pointer: `/${index}/id`, message: 'A communication id must be unique.' });
    seen.add(kind.id);
  });
  return problems.length ? { state: 'unreadable', communications: [], problems }
    : { state: 'readable', communications: structuredClone(value), problems: [] };
}

/** Kinds live beside brandSystem, so an unreadable rule record cannot erase them. */
export function communicationsOf(doc: unknown): CommunicationsReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return communicationsReading(record(ext) ? ext.communications : undefined);
}

/** Look up one declared communication kind by id. Returns null when absent or unreadable. */
export function communicationById(doc: unknown, id: string): CommunicationV1 | null {
  const reading = communicationsOf(doc);
  if (reading.state !== 'readable') return null;
  return reading.communications.find(kind => kind.id === id) ?? null;
}

/** Return the stated refusal reason when a declared kind is marked not made in Lolly. */
export function communicationNotMade(doc: unknown, id: string): CommunicationRefusal | null {
  const kind = communicationById(doc, id);
  if (kind?.made !== false) return null;
  const reason = kind.reason?.trim() || `${kind.label} is not made in Lolly.`;
  return { id: kind.id, label: kind.label, reason };
}

/** A stated kind never blocks a render. Unknown, unreadable and not-made kinds give warnings. */
export function communicationIssues(doc: unknown, id: string): CommunicationIssue[] {
  const reading = communicationsOf(doc);
  if (reading.state === 'unreadable') return [{ code: 'communication.unchecked', severity: 'warning', message: `Communication ${JSON.stringify(id)} could not be checked because the design system's kinds are unreadable.` }];
  const kind = reading.communications.find(entry => entry.id === id);
  if (!kind) return [{ code: 'communication.unknown', severity: 'warning', message: `Communication ${JSON.stringify(id)} is not declared by this design system.` }];
  if (kind.made === false) {
    const reason = kind.reason?.trim();
    return [{
      code: 'communication.not-made',
      severity: 'warning',
      ...(reason ? { reason } : {}),
      message: reason ? `${kind.label} (${kind.id}) is not made in Lolly: ${reason}` : `${kind.label} (${kind.id}) is not made in Lolly.`,
    }];
  }
  return [];
}
