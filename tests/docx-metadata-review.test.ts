// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createMockHost } from '../packages/core/src/mock-host.ts';
import { createPrepareAPI, inspectPreparation } from '../engine/src/prepare.ts';
import { openDocxMetadata } from '../engine/src/docx-metadata.ts';
import { readZipMembers, decodeZipMember, storeZipMembers, storeZip } from '../engine/src/zip.ts';
import { buildInputModel } from '../engine/src/inputs.ts';
import { renderPreparationReview, preparationChoices } from '../shells/web/src/components/prepare/review.ts';
import { canvasBlockBooleanValue } from '../shells/web/src/lib/canvas-block-input.ts';
import { operationComparisonPair } from '../shells/web/src/lib/compare-operation-sources.ts';
import { compareSources } from '../engine/src/compare.ts';

const bytes = new Uint8Array(readFileSync(new URL('./fixtures/docx-metadata/metadata.docx', import.meta.url)));
const extendedBytes = new Uint8Array(readFileSync(new URL('./fixtures/docx-metadata/extended-properties.docx', import.meta.url)));

test('Prepare offers removal controls without text replacement and retains value masking', async () => {
  const dom = new JSDOM('<main></main>'), previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  try {
    const root = document.querySelector<HTMLElement>('main')!, inspection = await inspectPreparation([{ id: 'doc', name: 'private.docx', bytes }]);
    renderPreparationReview(root, inspection);
    assert(root.querySelector('[data-selected]:not(:disabled)')); assert.equal(root.querySelector('[data-replacement]'), null);
    assert(!root.textContent!.includes('Private project')); assert(!root.textContent!.includes('Private fixture title'));
    const choices = preparationChoices(root); assert(choices.length > 0); assert(choices.every(choice => choice.replacement === ''));
    root.querySelectorAll<HTMLButtonElement>('[data-reveal]').forEach(button => { button.click(); }); assert(root.textContent!.includes('Private fixture title')); assert(root.textContent!.includes('Private project'));
    assert.equal(root.querySelector('[data-remove]'), null);
  } finally { dom.window.close(); if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
});

test('canvas boolean row controls validate declared fields and refuse stale row identifiers', () => {
  const input = buildInputModel({ inputs: [{ id: 'choices', type: 'blocks', fields: [{ id: 'id', type: 'text' }, { id: 'remove', type: 'boolean' }], default: [{ id: 'row', remove: false }] }] })[0]!;
  assert.deepEqual(canvasBlockBooleanValue(input, 'row', 'remove', true), [{ id: 'row', remove: true }]);
  assert.equal(canvasBlockBooleanValue(input, 'stale', 'remove', true), undefined);
  assert.equal(canvasBlockBooleanValue(input, 'row', 'unknown', true), undefined);
  assert.deepEqual(input.value, [{ id: 'row', remove: false }]);
});

test('operation comparison reviews only DOCX properties and explicitly limits appearance claims', async () => {
  const host = createMockHost(); host.prepare = createPrepareAPI();
  const output = openDocxMetadata(bytes, 'file.docx').remove(['core:creator']);
  const pair = await operationComparisonPair(new File([bytes], 'private.docx'), new File([Uint8Array.from(output).buffer], 'copy.docx'), host);
  assert.equal(pair.mode, 'json'); if (pair.mode !== 'json') throw new Error('Expected property review');
  assert.equal(pair.request.before.content.kind, 'structure');
  assert.equal(pair.request.before.fidelity?.level, 'partial');
  assert(pair.request.before.fidelity!.limitations.some(l => l.includes('Visible content')));
  assert(!JSON.stringify(pair.request.before.identity).includes('private.docx'));
  const core = readZipMembers(bytes).find(m => m.name === 'word/document.xml')!;
  const changed = new TextDecoder().decode(decodeZipMember(core)).replace('<w:body>', '<w:body><w:fldSimple w:instr="AUTHOR"/>');
  const part = readZipMembers(storeZip([{ name: core.name, bytes: new TextEncoder().encode(changed) }]))[0]!;
  const guarded = storeZipMembers(readZipMembers(bytes).map(m => m.name === core.name ? part : m));
  await assert.rejects(operationComparisonPair(new File([Uint8Array.from(guarded).buffer], 'private.docx'), new File([Uint8Array.from(output).buffer], 'copy.docx'), host), /inspect-only/);
});

test('extended Prepare values stay concealed until reveal and operation comparison preserves identities', async () => {
  const host = createMockHost(); host.prepare = createPrepareAPI();
  const inspection = await host.prepare.inspect([{ id: 'doc', name: 'private-extended.docx', bytes: extendedBytes }]);
  const dom = new JSDOM('<main></main>'), previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  try {
    const root = document.querySelector<HTMLElement>('main')!; renderPreparationReview(root, inspection);
    assert(root.textContent!.includes('Company')); assert(root.textContent!.includes('Manager'));
    assert.doesNotMatch(root.textContent!, /Private fixture company|Private fixture manager/);
    for (const control of root.querySelectorAll<HTMLButtonElement>('[data-reveal]')) control.click();
    assert(root.textContent!.includes('Private fixture company')); assert(root.textContent!.includes('Private fixture manager'));
  } finally { dom.window.close(); if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); }
  const output = openDocxMetadata(extendedBytes, 'file.docx').remove(['app:Company', 'app:Manager']);
  const pair = await operationComparisonPair(new File([extendedBytes], 'private-extended.docx'), new File([Uint8Array.from(output).buffer], 'copy.docx'), host);
  assert.equal(pair.mode, 'json'); if (pair.mode !== 'json') throw new Error('Expected property review');
  const result = compareSources(pair.request);
  assert.equal(result.summary.removed, 2); assert.equal(result.summary.changed, 0);
  assert.deepEqual(result.changes.map(change => change.before?.path[0]).sort(), ['app:Company', 'app:Manager']);
  assert.equal(result.appearance, 'not-compared'); assert.equal(result.completeness, 'partial');
  assert.doesNotMatch(JSON.stringify(result.before), /private-extended/);
});

test('property comparison discloses capped previews without claiming equality for a changed tail', async () => {
  const company = (tail: string): Uint8Array => {
    const members = readZipMembers(extendedBytes);
    const app = members.find(member => member.name === 'docProps/app.xml')!;
    const xml = new TextDecoder().decode(decodeZipMember(app)).replace('Private fixture company', 'x'.repeat(2048) + tail);
    const replacement = readZipMembers(storeZip([{ name: app.name, bytes: new TextEncoder().encode(xml) }]))[0]!;
    return storeZipMembers(members.map(member => member.name === app.name ? replacement : member));
  };
  const host = createMockHost();
  host.prepare = createPrepareAPI();
  const before = company('first private tail');
  const after = company('second private tail');
  const pair = await operationComparisonPair(new File([Uint8Array.from(before).buffer], 'before.docx'), new File([Uint8Array.from(after).buffer], 'after.docx'), host);
  assert.equal(pair.mode, 'json');
  if (pair.mode !== 'json') throw new Error('Expected property review');
  const result = compareSources(pair.request);
  assert.equal(result.byteEquality, 'different');
  assert.equal(result.equality, 'undetermined');
  assert.equal(result.completeness, 'partial');
  assert.equal(result.summary.total, 0);
  assert.ok(result.limitations.some(message => message.includes('2048 characters') && message.includes('unavailable')));
});

test('Prepare offers Template and statistics choices and compares them without private values', async () => {
  const members = readZipMembers(extendedBytes), app = members.find(member => member.name === 'docProps/app.xml')!;
  const xml = new TextDecoder().decode(decodeZipMember(app)).replace('<Template></Template>', '<Template>Private fixture template.dotx</Template>').replace('</Properties>', '<Words>1234</Words></Properties>');
  const replacement = readZipMembers(storeZip([{ name: app.name, bytes: new TextEncoder().encode(xml) }]))[0]!;
  const input = storeZipMembers(members.map(member => member.name === app.name ? replacement : member));
  const host = createMockHost(); host.prepare = createPrepareAPI();
  const inspection = await host.prepare.inspect([{ id: 'office', name: 'private-app.docx', bytes: input }]);
  const template = inspection.findings.find(f => f.propertyId === 'app:Template')!, words = inspection.findings.find(f => f.propertyId === 'app:Words')!;
  assert.equal(template.label, 'Template'); assert.equal(words.label, 'Word count');
  const copy = openDocxMetadata(input, 'file.docx').remove(['app:Template', 'app:Words']);
  const after = openDocxMetadata(copy, 'copy.docx'); assert.equal(after.supported, true);
  assert(!after.properties.some(p => p.id === 'app:Template' || p.id === 'app:Words'));
  assert.equal(after.properties.find(p => p.id === 'app:Company')?.value, 'Private fixture company');
  const pair = await operationComparisonPair(new File([Uint8Array.from(input).buffer], 'private-app.docx'), new File([Uint8Array.from(copy).buffer], 'copy.docx'), host);
  assert.equal(pair.mode, 'json'); if (pair.mode !== 'json') throw new Error('Expected property review');
  assert(pair.request.before.fidelity!.limitations.some(l => l.includes('Template, hyperlink base, application and statistics fields')));
  const result = compareSources(pair.request);
  assert.deepEqual(result.changes.map(change => change.before?.path[0]).sort(), ['app:Template', 'app:Words']);
  assert.doesNotMatch(JSON.stringify(result.before), /private-app|Private fixture template/);
  assert.deepEqual(host.inspect.logs, []); assert.equal(host.inspect.state.size, 0);
});
