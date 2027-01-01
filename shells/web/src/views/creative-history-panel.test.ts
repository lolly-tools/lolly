// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { approvalHistory, sendInformation } from '../components/creative-history.ts';
import { creativeHistory, type HistoryEdge } from '../lib/creative-history.ts';
import { attachFileHistory, creativeHistoryPanel } from './creative-history-panel.ts';
import type { VerifyReport } from './valid-verdict.ts';

function setup() {
  const dom = new JSDOM('<main></main>');
  Object.assign(globalThis, { document: dom.window.document });
  return dom.window.document.querySelector('main')!;
}

async function expand(details: HTMLDetailsElement) {
  const toggled = new Promise(resolve => details.addEventListener('toggle', resolve, { once: true }));
  details.querySelector('summary')!.click();
  await toggled;
}

const report: VerifyReport = {
  found: true, state: 'valid', trusted: false, madeWithLolly: false,
  likelyMadeWithLolly: false, partsMadeWithLolly: false, delivered: false, format: 'png',
  checks: [{ code: 'assertion.dataHash.match', ok: true, explanation: '' }],
  approval: { approvalId: 'internal-project', decidedAt: '', reviewedSha256: '' },
  environment: { author: 'Hidden maker', path: '/Users/private/a.png' },
};

test('opening local History and public preview adds no network calls or private details', async t => {
  const root = setup();
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected fetch'); });
  const xhr = t.mock.method(document.defaultView!.XMLHttpRequest.prototype, 'open', () => { throw Error('unexpected XHR'); });
  const note = document.createElement('p');
  note.className = 'valid-note--mine';
  root.append(note);
  const before = [fetch.mock.callCount(), xhr.mock.callCount()];
  attachFileHistory(root, report, { id: '/Users/private/a.png', slot: 'internal-project', at: 100 });
  const [history, preview] = root.querySelectorAll('details');
  await expand(history!);
  assert.match(history!.textContent!, /Local export match.*Verified.*Destination unknown/);
  history!.querySelector('button')!.click();
  assert.equal(document.activeElement, note);
  await expand(preview!);
  assert.match(preview!.textContent!, /Approval record.*Creator statement/);
  assert.doesNotMatch(preview!.outerHTML, /Users|private|Hidden maker|internal-project/);
  assert.match(root.textContent!, /signature does not prove a licence or consent/);
  assert.match(root.textContent!, /cannot recall an exported copy/);
  assert.deepEqual([fetch.mock.callCount(), xhr.mock.callCount()], before);
  root.querySelector('section')!.remove();
  assert.equal(root.firstChild, note);
});

test('offline external file has no assumed original, author or delivery', async () => {
  const root = setup();
  attachFileHistory(root, { ...report, found: false, state: 'none' });
  await expand(root.querySelector('details')!);
  assert.match(root.textContent!, /On this device/);
  assert.match(root.textContent!, /No local history available/);
  assert.match(root.textContent!, /Credential details unknown/);
  assert.doesNotMatch(root.textContent!, /Verified|Approval record|Delivery/);
});

test('refresh after revocation clears open history and evidence controls', async () => {
  const root = setup();
  const edge: HistoryEdge = {
    project: 'private', revision: 'one', scope: 'project', action: 'submitted',
    actor: { kind: 'guest', name: '<img src=x>' }, assertion: 'creator-statement', evidence: 'proof',
  };
  let allowed = true;
  const graph = creativeHistory([edge], () => allowed && { actor: true, evidence: true });
  const { panel, refresh } = creativeHistoryPanel({
    read: () => graph.revision(edge), preview: [], evidence: () => root,
  });
  root.append(panel);
  await expand(panel.querySelector('details')!);
  assert.match(panel.textContent!, /guest.*<img/);
  assert.equal(panel.querySelector('img'), null);
  assert.ok(panel.querySelector('button'));
  allowed = false;
  refresh();
  assert.doesNotMatch(panel.textContent!, /guest|proof|Submission/);
  assert.equal(panel.querySelector('button'), null);
});

test('review disclosure names the recipient, purpose, data and local alternative before sending', () => {
  setup();
  const panel = approvalHistory(true, 'A & B');
  assert.match(panel.textContent!, /Lolly Work.*Request approval.*A & B.*checksum.*inputs.*Cancel/);
  assert.doesNotMatch(approvalHistory(false).textContent!, /checksum|inputs/);
});

test('Send names credential requirements and only offers an available download', () => {
  setup();
  const targets = [{ label: 'Summit', requiresCredential: true }];
  assert.match(sendInformation(targets, true).textContent!, /metadata.*Summit requires a Content Credential.*Download/);
  assert.doesNotMatch(sendInformation(targets, false).textContent!, /Download/);
  assert.equal(sendInformation(targets, true).querySelector('a')?.getAttribute('href'), '#/settings?focus=connections-section');
});

test('Automation links to single and multiple AI disclosures or the AI finding', async () => {
  const disclosure = { modelName: 'Example' };
  for (const facts of [{ aiDisclosure: disclosure }, { aiDisclosures: [disclosure, disclosure] },
    { aiGenerated: { kind: 'generated' as const, sourceType: 'example' } }]) {
    const root = setup();
    const target = document.createElement('section');
    if ('aiGenerated' in facts) target.dataset.findingSection = 'ai';
    else target.className = 'valid-aidecl';
    root.append(target);
    attachFileHistory(root, { ...report, ...facts });
    await expand(root.querySelector('details')!);
    assert.match(root.textContent!, /Automation.*Creator statement/);
    root.querySelector<HTMLButtonElement>('[aria-label="View evidence: Automation"]')!.click();
    assert.equal(document.activeElement, target);
  }
  const root = setup();
  attachFileHistory(root, { ...report, aiDisclosures: [] });
  assert.doesNotMatch(root.textContent!, /Automation/);
});

test('Credential integrity skips PDF accessibility checks', async () => {
  const root = setup();
  root.innerHTML = '<div class="valid-checks-panel" data-pdf-a11y></div><div class="valid-checks-panel"></div>';
  const integrity = root.lastElementChild;
  attachFileHistory(root, report);
  await expand(root.querySelector('details')!);
  root.querySelector('button')!.click();
  assert.equal(document.activeElement, integrity);
});

test('evidence buttons name their local action or credential claim', async () => {
  const root = setup();
  root.innerHTML = '<p class="valid-note--mine"></p><div class="valid-checks-panel"></div>';
  attachFileHistory(root, report, { id: 'local', at: 100 });
  await expand(root.querySelector('details')!);
  assert.deepEqual([...root.querySelectorAll('button')].map(button => button.getAttribute('aria-label')),
    ['View evidence: Local export match', 'View evidence: Credential integrity']);
});

test('Send note occupies a full flex row without paragraph margins', () => {
  const root = setup();
  root.className = 'export-send-row';
  const note = sendInformation([], true);
  root.append(note);
  const css = readFileSync(new URL('../styles/parts/creative-history.css', import.meta.url), 'utf8');
  const rule = css.match(/(\.export-send-row p\.creative-history)\s*\{([^}]+)\}/);
  assert.ok(rule && note.matches(rule[1]!));
  assert.match(rule[2]!, /flex-basis:\s*100%;/);
  assert.match(rule[2]!, /margin:\s*0;/);
});

test('Verify reads loaded lineage only, filters it again on open and keeps credential preview separate', async t => {
  const { importEdge, automationEdge, submissionEdge, approvalEdge, deliveryEdge } = await import('../lib/creative-history-feeds.ts');
  const { buildUnsupportedFileReport } = await import('../lib/import-fidelity.ts');
  const root = setup();
  const request = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected fetch'); });
  const xhr = t.mock.method(document.defaultView!.XMLHttpRequest.prototype, 'open', () => { throw Error('unexpected XHR'); });
  const project = 'internal-project';
  const base = { project, revision: '1' };
  const copy = { project, revision: '2' };
  const final = { project, revision: '3' };
  const original = buildUnsupportedFileReport({ fileName: 'private', byteLength: 1, localPath: '/Users/private' });
  const records = [
    importEdge(base, original),
    automationEdge(copy, base, { kept: ['Logo'], changed: ['Size'], recipe: 'Hidden maker', evidence: 'recipe' }),
    submissionEdge(copy, [{ id: 'a', label: '<img src=x>', value: '', editable: true, type: 'text' }],
      { a: 'private' }, { responseId: 'response', revision: 3 }),
    approvalEdge(final, { id: 'approval', state: 'approved' }),
    deliveryEdge(final, { id: 'receipt', state: 'delivered', destination: 'Printer' }, 'verified'),
  ];
  const snapshot = structuredClone(records);
  let allowed = true;
  attachFileHistory(root, report, { slot: project, id: 'export', at: 0 }, {
    records: () => records, access: () => allowed && { evidence: true, destination: true },
  });
  const [history, preview] = root.querySelectorAll('details');
  await expand(history!);
  await expand(preview!);
  assert.match(history!.textContent!, /Source.*Automation.*Kept Logo.*Changed Size.*Submission.*<img src=x>.*Approval.*Creator statement.*Delivery.*Verified.*Printer/);
  assert.equal(root.querySelector('img'), null);
  assert.doesNotMatch(root.textContent!, /Hidden maker|internal-project|Users/);
  assert.doesNotMatch(preview!.textContent!, /Printer|Size|Logo|Submission|response|private/);
  await expand(history!);
  allowed = false;
  await expand(history!);
  assert.doesNotMatch(history!.textContent!, /Printer|Size|Logo|Submission/);
  root.replaceChildren();
  assert.deepEqual(records, snapshot);
  assert.deepEqual([request.mock.callCount(), xhr.mock.callCount()], [0, 0]);
  attachFileHistory(root, report, undefined, { records: () => records, access: () => ({}), output: { privacy: 'on-device' } });
  await expand(root.querySelector('details')!);
  assert.match(root.textContent!, /No local history available/);
  assert.doesNotMatch(root.textContent!, /Credential integrity|Approval record/);
});

test('Verify joins loaded Work decisions by session and exact bytes and forgets them on account change', async t => {
  const { listApprovals, _resetApprovalsForTests } = await import('../org/approval-work.ts');
  const { setAccountScope, _resetAccountScopeForTests } = await import('../lib/account-scope.ts');
  const root = setup();
  t.after(() => { _resetApprovalsForTests(); _resetAccountScopeForTests(); });
  const row = (sessionId: string, sha256: string) => ({
    id: 'private-review', state: 'approved', relation: 'mine',
    exportReview: { sessionId, sha256, fingerprint: 'test', artifactUrl: '/private' },
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    approvals: [row('session', 'hash'), row('other', 'hash'), row('session', 'other')],
  }));
  await listApprovals();
  attachFileHistory(root, { ...report, found: false }, { id: 'file', slot: 'session', contentHash: 'hash', at: 0 });
  const history = root.querySelector('details')!;
  await expand(history);
  assert.equal(history.textContent!.match(/Approval/g)?.length, 1);
  await expand(history);
  setAccountScope({ kind: 'member', instance: 'example', subject: 'other' });
  await expand(history);
  assert.match(history.textContent!, /No local history/);
  assert.equal(fetch.mock.callCount(), 1);
});
