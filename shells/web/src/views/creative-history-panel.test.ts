// SPDX-License-Identifier: MPL-2.0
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
});
