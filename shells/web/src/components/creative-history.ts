// SPDX-License-Identifier: MPL-2.0
import { tRaw as t } from '../i18n.ts';
import { currentAccountScopeKey } from '../lib/account-scope.ts';
import { creativeHistory, publicPreview, type CredentialFacts, type HistoryAccess, type HistoryEdge, type Assertion } from '../lib/creative-history.ts';
import '../styles/parts/creative-history.css';

interface Transfer {
  destination: string;
  purpose: string;
  recipient: string | Text;
  included: string;
  localChoice: string;
}

const assertions: Record<Assertion, string> = {
  verified: 'Verified', 'creator-statement': 'Creator statement', unknown: 'Unknown',
};
const actions: Record<HistoryEdge['action'], string> = {
  source: 'Source', derived: 'Derived copy', edited: 'Edit', submitted: 'Submission',
  review: 'Approval decision', rejected: 'Not approved', automated: 'Automation', approved: 'Approval', revoked: 'Access withdrawn',
  exported: 'Local export match', delivered: 'Delivery',
};

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function disclosure(title: string) {
  const details = document.createElement('details');
  details.append(element('summary', t(title)));
  return details;
}

function evidenceButton(target: HTMLElement, label: string) {
  const button = element('button', t('View evidence'));
  button.setAttribute('aria-label', t('View evidence: {label}', { label }));
  button.type = 'button';
  button.className = 'btn';
  button.addEventListener('click', () => {
    for (let node: HTMLElement | null = target; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') node.setAttribute('open', '');
    }
    target.tabIndex = -1;
    target.focus();
  });
  return button;
}

export function creativeHistoryPanel(options: {
  transfer?: Transfer;
  read: () => readonly HistoryEdge[];
  preview: ReturnType<typeof publicPreview>;
  credentialEvidence?: (label: string) => HTMLElement | null;
  evidence?: (reference: string) => HTMLElement | null;
}) {
  const panel = document.createElement('section');
  panel.className = 'creative-history';
  panel.setAttribute('aria-label', t('History and destination'));
  const transfer = options.transfer;
  panel.append(element('strong', transfer ? transfer.destination || t('Unknown destination') : t('On this device')));
  if (transfer) {
    for (const [label, value] of [
      [t('Purpose'), transfer.purpose], [t('Recipient'), transfer.recipient],
      [t('Included data'), transfer.included], [t('Local choice'), transfer.localChoice],
    ] as const) {
      const line = element('p', label + ': ');
      line.append(value);
      panel.append(line);
    }
  }
  const history = disclosure('History');
  const list = document.createElement('ul');
  history.append(list);
  function refresh() {
    list.replaceChildren();
    if (!history.open) return;
    const edges = options.read();
    for (const edge of edges) {
      const parts = [t(actions[edge.action]), t(assertions[edge.assertion])];
      if (edge.actor) parts.push(t(edge.actor.kind), edge.actor.name ?? '');
      if (edge.at != null && Number.isFinite(new Date(edge.at).valueOf())) parts.push(new Date(edge.at).toLocaleString());
      if (edge.origin) parts.push(t('From revision {revision}', { revision: edge.origin.revision }));
      if (edge.fidelity) {
        const f = edge.fidelity;
        parts.push(f.format.toUpperCase(), t('{preserved} preserved, {repaired} repaired, {lost} lost, {approx} approximated', {
          preserved: String(f.preserved), repaired: String(f.repaired), lost: String(f.lost), approx: String(f.approximated),
        }), f.retention === 'retained-persistent' ? t('Original retained')
          : f.retention === 'retained-session-only' ? t('Original retained for this session') : t('Original bytes not retained'));
      }
      if (edge.kept?.length) parts.push(t('Kept {fields}', { fields: edge.kept.join(', ') }));
      if (edge.changed?.length) parts.push(t('Changed {fields}', { fields: edge.changed.join(', ') }));
      if (['derived', 'automated', 'submitted'].includes(edge.action) && !edge.origin) parts.push(t('Original unknown'));
      if (edge.action === 'delivered' || edge.action === 'exported') parts.push(edge.destination ?? t('Destination unknown'));
      const row = element('li', parts.filter(Boolean).join(' · '));
      const target = edge.evidence && options.evidence?.(edge.evidence);
      if (target) row.append(' ', evidenceButton(target, t(actions[edge.action])));
      list.append(row);
    }
    if (!edges.length) list.append(element('li', t('No local history available.')));
    list.append(element('li', t('Sources, people, edits, automation, permissions and derived copies are unknown unless recorded.')));
  }
  history.addEventListener('toggle', refresh);
  if (options.preview.length) {
    history.append(element('strong', t('Public credential')));
    for (const claim of options.preview) {
      const row = element('p', t(claim.label) + ' · ' + t(assertions[claim.assertion]));
      const target = options.credentialEvidence?.(claim.label);
      if (target) row.append(' ', evidenceButton(target, t(claim.label)));
      history.append(row);
    }
  }
  const preview = disclosure('Preview what others will see');
  preview.append(element('p', t('Credential summary only. The file may contain other metadata.')));
  for (const claim of options.preview) preview.append(element('p', t(claim.label) + ' · ' + t(assertions[claim.assertion])));
  if (!options.preview.length) preview.append(element('p', t('Credential details unknown.')));
  panel.append(history, preview,
    element('p', t('A signature does not prove a licence or consent. Withdrawing access cannot recall an exported copy or erase its embedded data.')));
  return { panel, refresh };
}

export function approvalHistory(hasFile: boolean, recipient?: string | Text) {
  return creativeHistoryPanel({
    read: () => [], preview: [],
    transfer: {
      destination: t('Lolly Work'), purpose: t('Request approval'),
      recipient: recipient || t('The reviewer you select'),
      included: hasFile
        ? t('Request title, reviewer, file and name, checksum, tool and review settings. May include dimensions, inputs and session ID.')
        : t('Request title, reviewer, approval chain and subject reference.'),
      localChoice: t('Cancel to keep working without sending a request.'),
    },
  }).panel;
}

/** Shown inside the existing Send disclosure, before any provider button. */
export function sendInformation(targets: readonly { label: string; requiresCredential?: boolean }[], download: boolean) {
  const note = element('p', t('Send a copy to the service you choose below. It receives the file, embedded metadata, name, format and destination settings.'));
  note.className = 'creative-history';
  for (const target of targets) {
    if (target.requiresCredential) note.append(' ', t('{name} requires a Content Credential.', { name: target.label }));
  }
  note.append(' ', download ? t('Choose Download to keep a local copy instead.') : t('Close Send to keep working locally.'));
  const services = element('a', t('Manage connected services'));
  services.href = '#/settings?focus=connections-section';
  note.append(' ', services);
  return note;
}

/** Re-read the mounted records and current grants on every expansion. */
export function projectHistoryPanel(options: {
  project: string;
  records: () => readonly HistoryEdge[];
  access: HistoryAccess;
  facts?: CredentialFacts;
  output?: Parameters<typeof publicPreview>[1];
  evidence?: (reference: string) => HTMLElement | null;
}) {
  const scope = currentAccountScopeKey();
  return creativeHistoryPanel({
    read: () => scope === currentAccountScopeKey()
      ? creativeHistory(options.records(), options.access).project(options.project).nodes : [],
    preview: publicPreview(options.facts, options.output),
    evidence: options.evidence,
  });
}

/** A single record already visible in the containing sheet. */
export function recordHistory(edge: HistoryEdge, target?: HTMLElement) {
  return projectHistoryPanel({
    project: edge.project, records: () => [edge],
    access: () => ({ actor: true, evidence: true, destination: true }),
    evidence: () => target ?? null,
  }).panel;
}
