// SPDX-License-Identifier: MPL-2.0
import type { Assertion, HistoryEdge, Revision } from './creative-history.ts';
import type { ImportFidelityReport } from './import-fidelity-core.ts';
import type { GuidedField } from './guided-sharing.ts';
import type { ApprovalRow } from '../org/approval-work.ts';

function time(value?: string) {
  const at = Date.parse(value ?? '');
  return Number.isFinite(at) ? at : undefined;
}

function reference({ project, revision }: Revision): Revision {
  return { project, revision };
}

function edge(target: Revision, action: HistoryEdge['action'], evidence?: string,
  assertion: Assertion = 'creator-statement'): HistoryEdge {
  return { ...reference(target), scope: 'project', action, evidence,
    assertion: evidence?.trim() ? assertion : 'unknown' };
}

export function importEdge(target: Revision, report: ImportFidelityReport): HistoryEdge {
  const counts = { preserved: 0, repaired: 0, lost: 0, approximated: 0 };
  for (const finding of report.findings) {
    if (finding.phase !== 'import') continue;
    const category = finding.resolved && finding.resolution?.action === 'keep-appearance' ? 'preserved'
      : finding.resolved && ['relink', 'substitute'].includes(finding.resolution?.action ?? '') ? 'repaired'
      : finding.status === 'unavailable' ? 'lost' : finding.status === 'approximated' ? 'approximated' : 'preserved';
    counts[category] += new Set(finding.affectedCapabilities).size;
  }
  return {
    ...edge(target, 'source', report.id), at: time(report.createdAt),
    fidelity: { format: report.format, ...counts, retention: report.retention.status },
  };
}

export function automationEdge(target: Revision, origin: Revision, edit: {
  recipe?: string; kept: readonly string[]; changed: readonly string[]; evidence?: string; at?: number;
}): HistoryEdge {
  return { ...edge(target, 'automated', edit.evidence), origin: reference(origin), at: edit.at,
    actor: { kind: 'automation', name: edit.recipe }, kept: [...edit.kept], changed: [...edit.changed] };
}

export function submissionEdge(base: Revision, fields: readonly GuidedField[], changes: Readonly<Record<string, string>>,
  receipt: { revision: number; responseId: string }): HistoryEdge {
  const revision = String(receipt.revision);
  return { ...edge({ project: base.project, revision }, 'submitted', receipt.responseId),
    origin: revision === base.revision ? undefined : reference(base), actor: { kind: 'guest' },
    changed: fields.filter(f => f.editable && Object.hasOwn(changes, f.id) && changes[f.id] !== f.value).map(f => f.label) };
}

/** Only the caller that checked a decision or receipt may request verified status. */
export function approvalEdge(target: Revision, row: Pick<ApprovalRow, 'id' | 'state'> & Partial<Pick<ApprovalRow, 'actions'>>,
  assertion: Assertion = 'creator-statement'): HistoryEdge {
  const decided = !!row.id.trim() && (row.state === 'approved' || row.state === 'rejected');
  return { ...edge(target, decided ? row.state === 'approved' ? 'approved' : 'rejected' : 'review',
    row.id, decided ? assertion : 'unknown'), at: decided ? time(row.actions?.at(-1)?.at) : undefined,
    actor: decided ? { kind: 'reviewer' } : undefined };
}

export interface DeliveryReceipt {
  id: string;
  state: 'awaiting-approval' | 'queued' | 'delivering' | 'delivered' | 'failed' | 'rejected' | 'cancelled' | 'revoked' | 'unknown';
  destination?: string;
  at?: number;
}

export function deliveryEdge(target: Revision, receipt: DeliveryReceipt, assertion: Assertion = 'creator-statement'): HistoryEdge {
  const delivered = receipt.state === 'delivered' && !!receipt.id?.trim() && !!receipt.destination?.trim();
  return { ...edge(target, 'delivered', receipt.id, delivered ? assertion : 'unknown'),
    actor: { kind: 'service' }, destination: delivered ? receipt.destination : undefined, at: receipt.at };
}
