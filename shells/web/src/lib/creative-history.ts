// SPDX-License-Identifier: MPL-2.0
import type { ImportFormatId, SourceRetentionStatus } from './import-fidelity-core.ts';

/** Ephemeral view of retained records. Operational audit events have no input here. */
export type Assertion = 'verified' | 'creator-statement' | 'unknown';
export interface Revision { project: string; revision: string }
export interface HistoryEdge extends Revision {
  scope: 'project';
  origin?: Revision;
  action: 'source' | 'derived' | 'edited' | 'submitted' | 'automated' | 'review' | 'rejected' | 'approved' | 'revoked' | 'exported' | 'delivered';
  actor?: { kind: 'creator' | 'guest' | 'reviewer' | 'service' | 'automation'; name?: string };
  at?: number;
  evidence?: string;
  assertion: Assertion;
  destination?: string;
  fidelity?: { format: ImportFormatId; retention: SourceRetentionStatus; preserved: number; repaired: number; lost: number; approximated: number };
  kept?: readonly string[];
  changed?: readonly string[];
}

/** The host resolves effective rights per record. Missing grants deny the whole row. */
export type HistoryAccess = (edge: Readonly<HistoryEdge>) =>
  false | { actor?: boolean; evidence?: boolean; destination?: boolean };

const key = ({ project, revision }: Revision) => JSON.stringify([project, revision]);
const ref = ({ project, revision }: Revision): Revision => ({ project, revision });

/** Rebuild for each read so expired grants and pruned originals leave no index entries. */
export function creativeHistory(records: readonly HistoryEdge[], access: HistoryAccess) {
  function index() {
    const byRevision = new Map<string, HistoryEdge[]>();
    const outputs = new Map<string, HistoryEdge[]>();
    const nodes: HistoryEdge[] = [];
    for (const record of records) {
      if (record.scope !== 'project') continue;
      const grant = access(record);
      if (!grant) continue;
      const actor = grant.actor && record.actor;
      const evidence = grant.evidence ? record.evidence?.trim() || undefined : undefined;
      const destination = grant.destination ? record.destination?.trim() || undefined : undefined;
      const decision = record.action === 'approved' || record.action === 'rejected';
      const edge: HistoryEdge = {
        ...ref(record), scope: 'project', action: decision && !evidence ? 'review' : record.action, at: record.at,
        actor: actor ? { kind: actor.kind, name: actor.name } : undefined,
        evidence,
        assertion: (!evidence && (decision || record.assertion === 'verified' || record.action === 'delivered'))
          || (record.action === 'delivered' && !destination) ? 'unknown' : record.assertion,
        destination,
        fidelity: evidence && record.fidelity ? { ...record.fidelity } : undefined,
        kept: evidence && record.kept ? [...record.kept] : undefined,
        changed: evidence && record.changed ? [...record.changed] : undefined,
        origin: record.origin && ref(record.origin),
      };
      nodes.push(edge);
      const id = key(edge);
      if (!byRevision.has(id)) byRevision.set(id, []);
      byRevision.get(id)!.push(edge);
    }
    for (const edge of nodes) {
      if (!edge.origin) continue;
      const id = key(edge.origin);
      if (!byRevision.has(id)) {
        delete edge.origin;
        continue;
      }
      if (!outputs.has(id)) outputs.set(id, []);
      outputs.get(id)!.push(edge);
    }
    return { nodes, byRevision, outputs };
  }
  return {
    project(project: string) {
      const nodes = index().nodes.filter(edge => edge.project === project);
      return { nodes, total: nodes.length };
    },
    revision: (id: Revision) => index().byRevision.get(key(id)) ?? [],
    derived: (id: Revision) => index().outputs.get(key(id)) ?? [],
  };
}

export interface CredentialFacts {
  found: boolean;
  integrityChecked: boolean;
  sources?: boolean;
  edits?: boolean;
  automation?: boolean;
  approval?: boolean;
  template?: boolean;
}

/** Closed vocabulary only. Even valid credentials can contain arbitrary private strings.
 * This describes evidence, never writes metadata or receives output bytes. */
export function publicPreview(facts?: CredentialFacts, output?: { privacy?: string; exempt?: boolean }) {
  if (!facts?.found || output?.privacy === 'on-device' || output?.exempt) return [];
  const kind: Assertion = facts.integrityChecked ? 'creator-statement' : 'unknown';
  const claims: { label: string; assertion: Assertion }[] = [
    { label: 'Credential integrity', assertion: facts.integrityChecked ? 'verified' : 'unknown' },
  ];
  if (facts.sources) claims.push({ label: 'Sources', assertion: kind });
  if (facts.edits) claims.push({ label: 'Edits', assertion: kind });
  if (facts.automation) claims.push({ label: 'Automation', assertion: kind });
  if (facts.approval) claims.push({ label: facts.template ? 'Template approval' : 'Approval record', assertion: kind });
  return claims;
}
