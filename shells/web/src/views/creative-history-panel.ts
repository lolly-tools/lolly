// SPDX-License-Identifier: MPL-2.0
import { knownApprovals } from '../org/approval-work.ts';
import { approvalEdge } from '../lib/creative-history-feeds.ts';
import { currentAccountScopeKey } from '../lib/account-scope.ts';
import { creativeHistory, publicPreview, type HistoryEdge, type HistoryAccess } from '../lib/creative-history.ts';
import { creativeHistoryPanel } from '../components/creative-history.ts';
import { hasHashVerdict, hashFailed, type VerifyReport } from './valid-verdict.ts';

export { creativeHistoryPanel };
export { projectHistoryPanel } from '../components/creative-history.ts';
export interface LocalExportMatch { href: string; at: number; id: string; slot?: string; contentHash?: string }

/** One lookup per Verify mount. For duplicate hashes keep the newest download. */
export function localExportLookup() {
  let exportsByHash: Map<string, LocalExportMatch> | null = null;
  return async function localExportByHash(bytes: Uint8Array): Promise<LocalExportMatch | undefined> {
    try {
      if (!exportsByHash) {
        const { listExports, exportReopenHref } = await import('../lib/export-history.ts');
        // listExports is newest-first; reverse so a re-downloaded file's NEWEST
        // record wins the Map (last set for a duplicate hash).
        exportsByHash = new Map((await listExports(24))
          .filter((e) => e.contentHash)
          .reverse()
          .map((e) => [e.contentHash!, { href: exportReopenHref(e), at: e.at, id: e.id, slot: e.slot, contentHash: e.contentHash }]));
      }
      if (!exportsByHash.size) return undefined;
      const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
      const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
      return exportsByHash.get(hex);
    } catch { return undefined; }
  };
}

/** Reuse Verify's existing file check and exact local byte match. */
export function attachFileHistory(root: Element | null, report: VerifyReport, match?: Omit<LocalExportMatch, 'href'>,
  feeds?: {
    records: () => readonly HistoryEdge[];
    access: HistoryAccess;
    evidence?: (reference: string) => HTMLElement | null;
    output?: Parameters<typeof publicPreview>[1];
  }) {
  if (!root) return;
  const scope = currentAccountScopeKey();
  const local: HistoryEdge | undefined = match ? {
    scope: 'project', project: match.slot ?? match.id, revision: match.id, action: 'exported',
    at: match.at, evidence: match.id, assertion: 'verified',
  } : undefined;
  function read() {
    if (!local || !match || currentAccountScopeKey() !== scope) return [];
    const approvals = match.slot && match.contentHash ? knownApprovals()
      .filter(row => row.exportReview.sessionId === match.slot && row.exportReview.sha256 === match.contentHash)
      .map(row => approvalEdge(local, row)) : [];
    const records = [...(feeds?.records() ?? []), local, ...approvals];
    return creativeHistory(records, edge => edge === local || approvals.includes(edge)
      ? { evidence: true } : feeds?.access(edge) ?? false).project(local.project).nodes;
  }
  const preview = publicPreview({
    found: report.found,
    integrityChecked: report.state === 'valid' && hasHashVerdict(report) && !hashFailed(report),
    sources: !!report.ingredients?.length, edits: !!report.history?.length || !!report.claim?.actions?.length,
    automation: !!report.aiGenerated || !!report.aiDisclosure || !!report.aiDisclosures?.length,
    approval: !!report.approval, template: report.approval?.covers === 'template',
  }, feeds?.output);
  const targets = new Map([
    ['Credential integrity', '.valid-checks-panel:not([data-pdf-a11y])'],
    ['Automation', '.valid-aidecl, [data-finding-section="ai"]'],
    ['Sources', '.valid-sources'],
    ['Edits', '.valid-steps'],
    ['Approval record', '[data-record-panel="approval"]'],
    ['Template approval', '[data-record-panel="approval"]'],
  ]);
  root.prepend(creativeHistoryPanel({
    credentialEvidence(label) {
      const selector = targets.get(label);
      return selector ? root.querySelector<HTMLElement>(selector) : null;
    },
    read, preview,
    evidence: reference => reference === local?.evidence
      ? root.querySelector('.valid-note--mine') : feeds?.evidence?.(reference) ?? null,
  }).panel);
}

