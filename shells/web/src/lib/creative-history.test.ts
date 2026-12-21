// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { creativeHistory, publicPreview, type HistoryEdge } from './creative-history.ts';

const project = 'internal-summit';
const ref = (revision: string) => ({ project, revision });
const source: HistoryEdge = {
  ...ref('a'), scope: 'project', action: 'source', assertion: 'creator-statement',
  actor: { kind: 'creator', name: 'Hidden maker' }, evidence: '/Users/private/original.png',
};
const copy: HistoryEdge = {
  ...ref('b'), scope: 'project', origin: ref('a'), action: 'derived', assertion: 'unknown',
};
const edit: HistoryEdge = {
  ...ref('c'), scope: 'project', origin: ref('b'), action: 'edited', assertion: 'creator-statement',
  actor: { kind: 'guest', name: 'Guest A' }, at: 100,
};
const delivery: HistoryEdge = {
  ...ref('d'), scope: 'project', origin: ref('c'), action: 'delivered', assertion: 'verified',
  destination: 'Summit press', evidence: 'receipt', at: 200,
};
const records = [source, copy, edit, delivery];
const allow = () => ({ actor: true, evidence: true, destination: true });

test('source to copy to guest edit to receipt, in both directions and scoped by project', () => {
  const graph = creativeHistory([...records, { ...source, project: 'other' }], allow);
  assert.equal(graph.project(project).total, 4);
  assert.equal(graph.derived(source)[0]?.action, 'derived');
  assert.equal(graph.derived(copy)[0]?.actor?.kind, 'guest');
  const receipt = graph.derived(edit)[0]!;
  assert.equal(receipt.destination, 'Summit press');
  assert.equal(receipt.evidence, 'receipt');
  assert.equal(receipt.at, 200);
  assert.equal(graph.revision(receipt.origin!)[0]?.actor?.name, 'Guest A');
  assert.deepEqual(graph.derived({ ...source, project: 'other' }), []);
});

test('permission changes and revoked shares remove rows, counts, names, references and reverse links', () => {
  let role = 'owner';
  const graph = creativeHistory(records, edge => {
    if (role === 'owner') return allow();
    return role === 'guest' && edge !== edit ? {} : false;
  });
  assert.equal(graph.project(project).total, 4);
  role = 'guest';
  const result = graph.project(project);
  assert.equal(result.total, 3);
  assert.doesNotMatch(JSON.stringify(result), /Hidden maker|private|guest|Guest A|Summit press|receipt|"c"/);
  assert.deepEqual(graph.derived(copy), []);
  assert.deepEqual(graph.derived(edit), []);
  role = 'revoked';
  assert.deepEqual(graph.project(project), { nodes: [], total: 0 });
  assert.deepEqual(graph.revision(source), []);
  assert.deepEqual(graph.derived(source), []);
});

test('missing original and absent receipt leave gaps, external copies have no inferred destination', () => {
  const graph = creativeHistory([copy, { ...delivery, evidence: undefined, destination: undefined }], allow);
  assert.equal(graph.revision(copy)[0]?.origin, undefined);
  assert.equal(graph.revision(delivery)[0]?.assertion, 'unknown');
  assert.equal(graph.revision(delivery)[0]?.destination, undefined);
  assert.deepEqual(creativeHistory([], allow).project(project).nodes, []);
});

test('audit and credential records cannot enter project lookups even from untyped callers', () => {
  for (const scope of ['audit', 'credential', undefined]) {
    const graph = creativeHistory([Object.assign({}, source, { scope })], allow);
    assert.equal(graph.project(project).total, 0);
  }
});

test('public summary allows only credential facts and never upgrades a signed statement to permission', () => {
  const facts = { ...source, found: true, integrityChecked: true, sources: true, approval: true };
  assert.deepEqual(publicPreview(facts), [
    { label: 'Credential integrity', assertion: 'verified' },
    { label: 'Sources', assertion: 'creator-statement' },
    { label: 'Approval record', assertion: 'creator-statement' },
  ]);
  assert.ok(publicPreview({ ...facts, integrityChecked: false }).every(row => row.assertion === 'unknown'));
  assert.deepEqual(publicPreview(), []);
});

test('on-device and exempt outputs have no added credentials or byte changes', () => {
  const bytes = Uint8Array.of(0, 255, 19);
  for (const output of [{ privacy: 'on-device', bytes }, { exempt: true, bytes }]) {
    const before = structuredClone(output);
    assert.deepEqual(publicPreview({ found: true, integrityChecked: true }, Object.freeze(output)), []);
    assert.deepEqual(output, before);
  }
});

test('verified status depends only on visible, trimmed evidence', () => {
  const read = (evidence: string | undefined, granted: boolean) =>
    creativeHistory([{ ...delivery, evidence }], () => ({ evidence: granted, destination: true })).revision(delivery)[0]!;
  const hidden = read('receipt', false);
  assert.deepEqual(hidden, read(undefined, false));
  assert.equal(hidden.evidence, undefined);
  assert.equal(hidden.assertion, 'unknown');
  assert.deepEqual(read(' \t\n', true), hidden);
  const visible = read(' receipt\n', true);
  assert.equal(visible.evidence, 'receipt');
  assert.equal(visible.assertion, 'verified');
});
