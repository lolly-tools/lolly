// SPDX-License-Identifier: MPL-2.0
import { creativeHistory, publicPreview, type HistoryEdge } from '../lib/creative-history.ts';
import { creativeHistoryPanel } from '../components/creative-history.ts';
import { hasHashVerdict, hashFailed, type VerifyReport } from './valid-verdict.ts';

export { creativeHistoryPanel };
export interface LocalExportMatch { href: string; at: number; id: string; slot?: string }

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
          .map((e) => [e.contentHash!, { href: exportReopenHref(e), at: e.at, id: e.id, slot: e.slot }]));
      }
      if (!exportsByHash.size) return undefined;
      const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
      const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
      return exportsByHash.get(hex);
    } catch { return undefined; }
  };
}

/** Reuse Verify's existing file check and exact local byte match. */
export function attachFileHistory(root: Element | null, report: VerifyReport, match?: { id: string; slot?: string; at: number }) {
  if (!root) return;
  const records: HistoryEdge[] = match ? [{
    scope: 'project', project: match.slot ?? match.id, revision: match.id, action: 'exported',
    at: match.at, evidence: match.id, assertion: 'verified',
  }] : [];
  const local = creativeHistory(records, () => ({ evidence: true }));
  const preview = publicPreview({
    found: report.found,
    integrityChecked: report.state === 'valid' && hasHashVerdict(report) && !hashFailed(report),
    sources: !!report.ingredients?.length, edits: !!report.history?.length || !!report.claim?.actions?.length,
    automation: !!report.aiGenerated || !!report.aiDisclosure || !!report.aiDisclosures?.length,
    approval: !!report.approval, template: report.approval?.covers === 'template',
  });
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
    read: () => match ? local.project(match.slot ?? match.id).nodes : [],
    preview, evidence: () => root.querySelector('.valid-note--mine'),
  }).panel);
}

