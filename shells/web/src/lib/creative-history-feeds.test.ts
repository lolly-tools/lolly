// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { creativeHistory } from './creative-history.ts';
import { approvalEdge, automationEdge, deliveryEdge, importEdge, submissionEdge } from './creative-history-feeds.ts';
import { createImportFidelityReport, type ImportFidelityFinding } from './import-fidelity-core.ts';

const ref = (revision: string) => ({ project: 'private', revision });
const finding: ImportFidelityFinding = {
  id: 'a', phase: 'import', status: 'preserved', severity: 'info', code: 'test', reason: 'private',
  locator: { id: 'a', pageIndex: 0 }, affectedCapabilities: ['text', 'font'], recoverability: 'recoverable', actions: [],
};
const report = createImportFidelityReport({
  id: 'report', format: 'svg', mode: 'mixed', adapter: 'svg', editableLayerCount: 2,
  source: { displayName: 'secret', localPath: '/Users/secret', byteLength: 12, mediaType: 'image/svg+xml' },
  findings: [finding, { ...finding, id: 'b', status: 'unavailable' },
    { ...finding, id: 'c', resolved: true, resolution: { action: 'relink', at: '', detail: 'secret' } },
    { ...finding, id: 'd', phase: 'export' }],
});
const source = importEdge(ref('1'), report);
const auto = automationEdge(ref('2'), source, { recipe: 'Resize', kept: ['logo'], changed: ['size'], evidence: 'recipe' });
const guest = submissionEdge(ref('2'), [
  { id: 'a', label: 'Title', editable: true, type: 'text', value: 'old' },
  { id: 'b', label: 'Hidden', editable: false, type: 'text', value: 'old' },
  { id: 'c', label: 'Unchanged', editable: true, type: 'text', value: 'old' },
], { a: 'secret', b: 'secret', c: 'old' }, { revision: 3, responseId: 'response' });
const decision = approvalEdge(ref('3'), { state: 'approved', id: 'review' });
const delivery = deliveryEdge(ref('3'), { id: 'receipt', state: 'delivered', destination: 'Print' }, 'verified');
const records = [source, auto, guest, decision, delivery];

test('import capabilities, permitted changes and receipt share an authorised revision trace', () => {
  const graph = creativeHistory(records, () => ({ actor: true, evidence: true, destination: true }));
  assert.deepEqual(source.fidelity, { format: 'svg', preserved: 2, lost: 2, repaired: 2, approximated: 0, retention: 'not-retained' });
  assert.equal(graph.derived(source)[0]?.actor?.kind, 'automation');
  assert.deepEqual(graph.derived(auto)[0]?.changed, ['Title']);
  assert.deepEqual(graph.revision(guest).map(e => e.assertion), ['creator-statement', 'creator-statement', 'verified']);
  assert.doesNotMatch(JSON.stringify(records), /secret|Hidden|Unchanged/);
  assert.equal(graph.project('private').total, 5);
});

test('redaction removes evidence details, denied ancestors, counts and reverse lookups', () => {
  let revoked = false;
  const graph = creativeHistory(records, edge => revoked || edge === auto ? false : {});
  const result = graph.project('private');
  assert.equal(result.total, 4);
  assert.doesNotMatch(JSON.stringify(result), /Resize|Title|logo|recipe|Print|response|preserved|guest|approved/);
  assert.equal(graph.revision(guest)[0]?.origin, undefined);
  assert.deepEqual(graph.derived(auto), []);
  assert.equal(graph.revision(guest).at(-1)?.assertion, 'unknown');
  revoked = true;
  assert.deepEqual(graph.project('private'), { nodes: [], total: 0 });
  assert.deepEqual(graph.revision(guest), []);
});

test('withdrawn, missing and incomplete evidence do not establish approval or arrival', () => {
  for (const state of ['in_review', 'withdrawn', 'submitted'] as const) {
    assert.equal(approvalEdge(ref('3'), { id: 'review', state }, 'verified').assertion, 'unknown');
  }
  for (const state of ['unknown', 'revoked', 'queued', 'awaiting-approval', 'cancelled'] as const) {
    const edge = deliveryEdge(ref('3'), { id: 'receipt', state, destination: 'Print' }, 'verified');
    assert.equal(edge.assertion, 'unknown');
    assert.equal(edge.destination, undefined);
  }
  assert.equal(deliveryEdge(ref('3'), { id: '', state: 'delivered', destination: 'Print' }, 'verified').assertion, 'unknown');
  assert.equal(deliveryEdge(ref('3'), { id: 'offline', state: 'delivered' }, 'verified').assertion, 'unknown');
});
