// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { matchCatalog, matchInputs, toolSlug } from '../src/input-matches.ts';
import { callTool } from '../src/tools.ts';
import type { WorkChat } from '../src/chat.ts';
import type { InputSpec } from '../../../engine/src/inputs.ts';

const url = 'https://example.org/event';
const fields: InputSpec[] = [
  { id: 'url', type: 'url', editAliases: ['Destination'] }, { id: 'color', type: 'color', label: 'Module colour', editAliases: ['Ink'] },
  { id: 'showLogo', type: 'boolean' }, { id: 'scale', type: 'number' },
  { id: 'heading', type: 'text', label: 'Title' },
  { id: 'style', type: 'select', options: [{ value: 'hi', label: 'High contrast', aliases: ['legacy'] }] },
];
const swatches = [{ name: 'Evergreen', value: '#036450' }, { name: 'Ember', value: '#ff5231' }];
const resolve = (inputs: Record<string, unknown>) => matchInputs(fields, inputs, swatches);

test('field labels and option labels resolve to typed values without changing authored copy', () => {
  const raw = { destination: url, 'Module Color': 'red', show_logo: 'FALSE', scale: '1.5', title: ' red ', style: 'High Contrast' };
  const { inputs, matches } = resolve(raw);
  assert.deepEqual(inputs, { url, color: '#ff5231', showLogo: false, scale: 1.5, heading: ' red ', style: 'hi' });
  assert.equal(raw.scale, '1.5');
  assert.match(JSON.stringify(matches), /Ember.*#ff5231/);
  assert.doesNotMatch(JSON.stringify(matches), /example.org| red /);
  assert.deepEqual(resolve({ style: 'Legacy', ink: 'evergreen' }).inputs, { style: 'hi', color: '#036450' });
  assert.equal(resolve({ ink: '#F00' }).inputs.color, '#FF0000');
  assert.equal(resolve({ color: 'fe2301' }).inputs.color, '#fe2301');
  assert.deepEqual(resolve({ color: '#ff0000' }).matches, []);
  assert.equal(toolSlug('QR_Code'), 'qr-code');
  for (const id of ['../qr-code', 'qr/code', 'qr.code', 'qr%20code', 'qr\ncode']) assert.equal(toolSlug(id), id);
});

test('conflicts, distant colours, private fields and non-scalar data cannot be guessed', () => {
  for (const values of [{ color: '#111111', ink: '#333333' }, { ink: '#333333', colour: '#111111' }]) {
    assert.throws(() => resolve(values), /same input/);
  }
  assert.throws(() => resolve({ ink: 'blue' }), /No close palette match/);
  assert.throws(() => matchInputs(fields, { color: 'red' }, []), /No palette/);
  assert.throws(() => matchInputs(fields, { color: 'Sky' }, [
    { name: 'Sky', value: '#334455' }, { name: 'sky', value: '#112233' },
  ]), /Several swatches/);
  assert.throws(() => matchInputs([...fields, { id: 'second', label: 'Title', type: 'text' }], { title: 'x' }), /Ambiguous input/);
  assert.throws(() => matchInputs([{ id: 's', type: 'select', options: [
    { value: 'a', label: 'Both' }, { value: 'b', label: 'Both' },
  ] }], { s: 'Both' }), /Ambiguous option/);
  const other: InputSpec[] = [
    { id: 'person', type: 'text', bindToProfile: 'firstname', label: 'Name' },
    { id: 'sensitive', type: 'text', sharePrivacy: 'personal', label: 'Notes' },
    { id: 'upload', type: 'file', label: 'Source' }, { id: 'rows', type: 'blocks' },
  ];
  const raw = { Name: 'A', Notes: 'B', Source: 'photo', rows: [{ ink: 'red' }], scale: '33px', showLogo: 'maybe', color: '{color.brand.ink}' };
  assert.deepEqual(matchInputs([...fields, ...other], raw).inputs, raw);
});

test('the invitation palette wins and matching cannot bypass locks, stale revisions or brand-only checks', async () => {
  const work: WorkChat = {
    origin: 'https://example.org', editorPath: '/draft', draftId: 'one', toolId: 'qr-code',
    designSystem: 'private', revision: 0, values: { url, color: '#036450' },
    allowedInputs: ['url', 'color'], lockedInputs: ['color'], brandOnly: true, palette: swatches,
    expiresAt: Date.now() + 60_000, async preview() { throw new Error('Unexpected preview'); },
  };
  const edit = (ink: string) => callTool('lolly_chat_edit', { patch: { ink }, textOnly: true, revision: 0 }, undefined, work);
  const denied = await edit('red');
  assert.ok(denied.isError);
  assert.doesNotMatch(JSON.stringify(denied), /Ember|ff5231/);
  work.lockedInputs = [];
  assert.ok((await edit('#ff0000')).isError);
  assert.ok((await edit('blue')).isError);
  assert.equal(work.revision, 0);
  const accepted = await edit('red');
  assert.ok(!accepted.isError);
  assert.match(JSON.stringify(accepted.content), /Ember.*#ff5231/);
  assert.equal(work.values.color, '#ff5231');
  assert.ok((await edit('Evergreen')).isError);
  assert.equal(work.revision, 1);
});

test('public drafts use the same input matching as validation, links and renders', async () => {
  const inputs = { destination: url, ink: '#123' };
  const args = { toolId: 'QR Code', inputs };
  const draft = await callTool('lolly_chat_edit', { ...args, textOnly: true });
  assert.deepEqual((draft.structuredContent as { applied: unknown }).applied, { url, color: '#112233' });
  const report = (await callTool('lolly_validate', args)).structuredContent as { ok: boolean; info: unknown[] };
  assert.ok(report.ok && report.info.length === 2);
  const conflict = await callTool('lolly_validate', { ...args, inputs: { ...inputs, color: '#ffffff' } });
  assert.equal((conflict.structuredContent as { ok: boolean }).ok, false);
  for (const name of ['lolly_build_url', 'lolly_render']) {
    const result = await callTool(name, { ...args, format: 'svg' });
    assert.ok(!result.isError);
    const query = new URLSearchParams((result.structuredContent as { editUrl: string }).editUrl.split('?')[1]);
    assert.equal(query.get('color'), '#112233');
    assert.equal(query.get('url'), url);
    assert.match(JSON.stringify(result.content[0]), /Matched color/);
  }
});

test('template display names agree across draft and validation, with retired presets by exact id only', async () => {
  const args = { toolId: 'QR_Code', templateId: 'Website link', presetId: 'ink', inputs: { destination: url } };
  const draft = await callTool('lolly_chat_edit', { ...args, textOnly: true });
  const report = await callTool('lolly_validate', args);
  const query = new URLSearchParams((draft.structuredContent as { openUrl: string }).openUrl.split('?')[1]);
  assert.equal(query.get('template'), 'website');
  assert.equal(query.get('preset'), 'ink');
  assert.deepEqual((report.structuredContent as { template: unknown }).template, { id: 'website', name: 'Website link', preset: 'ink' });
  assert.ok((await callTool('lolly_chat_edit', { ...args, templateId: '../website', textOnly: true })).isError);
  assert.ok((await callTool('lolly_chat_edit', { ...args, presetId: 'Ink on paper', textOnly: true })).isError);
  const catalog = [{ id: 'card', name: 'Card', version: '1.0.0', status: 'stable', formats: ['png'], templates: [
    { id: 'poster', name: 'Event poster', presets: [{ id: 'wide', name: 'Wide banner' }] },
  ] }];
  assert.deepEqual(await matchCatalog({ toolId: 'Card', templateId: 'Event poster', presetId: 'Wide banner' }, catalog, false),
    { toolId: 'card', templateId: 'poster', presetId: 'wide' });
});

test('a misplaced preset gets a correction without starting a different tool', async () => {
  const inputs = { title: 'Local trial', discount: '10', currency: 'US dollar (USD)' };
  const wrong = await callTool('lolly_chat_edit', { presetId: 'quote', patch: inputs, textOnly: true });
  assert.ok(wrong.isError);
  assert.equal(wrong.structuredContent, undefined);
  assert.match(JSON.stringify(wrong.content), /toolId and patch/);
  const result = await callTool('lolly_chat_edit', { toolId: 'quote', patch: inputs, textOnly: true });
  const { applied } = result.structuredContent as { applied: Record<string, unknown> };
  assert.equal(applied.heading, 'Local trial');
  assert.equal(applied.currency, 'USD');
  assert.equal(applied.discount, 10);
});

test('a display name colliding with another tool id needs distinguishing fields', async () => {
  const ambiguous = await callTool('lolly_chat_edit', { toolId: 'Quote', textOnly: true });
  assert.ok(ambiguous.isError);
  assert.match(JSON.stringify(ambiguous.content), /quote-card/);
  assert.match(JSON.stringify(ambiguous.content), /quote \(Sales Quote\)/);
  const sale = await callTool('lolly_chat_edit', {
    toolId: 'Quote', patch: { title: 'Local trial', discount: '10', currency: 'US dollar (USD)' }, textOnly: true,
  });
  assert.equal((sale.structuredContent as { toolId: string }).toolId, 'quote');
  const card = await callTool('lolly_validate', { toolId: 'Quote', inputs: { quote: 'Hello' } });
  assert.equal((card.structuredContent as { ok: boolean }).ok, true);
  const exact = await callTool('lolly_validate', { toolId: 'quote', inputs: { quote: 'Hello' } });
  assert.equal((exact.structuredContent as { ok: boolean }).ok, false);
});

test('an instance-only draft resolves aliases locally and retains host authority across a preview', async () => {
  const work: WorkChat = {
    origin: 'https://example.org', editorPath: '/draft', draftId: 'one', toolId: 'private-poster',
    designSystem: 'private', revision: 0, values: { action: 'Before', secret: 'Never share' },
    allowedInputs: ['action', 'surface', 'copies'], lockedInputs: [], brandOnly: true,
    palette: [...Array.from({ length: 8 }, (_, i) => ({ name: 'Neutral ' + i, value: '#88888' + i })), ...swatches],
    expiresAt: Date.now() + 60_000, async preview() { throw new Error('Unexpected preview'); },
    manifest: {
      id: 'private-poster', name: 'Poster', status: 'experimental', version: '1.0.0', engineVersion: '^1.0.0',
      render: { width: 320, height: 200, formats: ['svg'] }, chatInputs: ['action', 'surface', 'copies'],
      inputs: [
        { id: 'action', type: 'text', label: 'Call to action', help: 'Keep the invitation short.', editAliases: ['Invitation', 'Caption'] },
        { id: 'surface', type: 'color', label: 'Background colour' },
        { id: 'copies', type: 'number', label: 'Quantity', help: 'x'.repeat(281), min: 1, max: 12 },
        { id: 'secret', type: 'text', label: 'Caption', help: 'Never share this hint.', sharePrivacy: 'personal' },
      ],
    },
  };
  const edit = (patch: Record<string, unknown>, textOnly = true) =>
    callTool('lolly_chat_edit', { patch, textOnly, revision: work.revision }, undefined, work);
  for (const patch of [{ caption: 'Wrong' }, { secret: 'Wrong' }, { qty: '40', CTA: 'Wrong' }, { 'bg color': '#ff0000' }]) {
    const denied = await edit(patch);
    assert.ok(denied.isError);
    assert.doesNotMatch(JSON.stringify(denied), /secret|Never share/);
    assert.equal(work.revision, 0);
  }
  const first = await edit({ CTA: 'Join us', bg_color: 'red', qty: '3' });
  assert.ok(!first.isError, JSON.stringify(first.content));
  assert.deepEqual(work.values, { secret: 'Never share', action: 'Join us', copies: 3, surface: '#ff5231' });
  assert.doesNotMatch(JSON.stringify(first), /secret|Never share/);
  const { controls } = first.structuredContent as { controls: { id: string; help?: string; palette?: typeof swatches }[] };
  assert.equal(controls.find(c => c.id === 'action')?.help, 'Keep the invitation short.');
  assert.equal(controls.find(c => c.id === 'copies')?.help, undefined);
  const choices = controls.find(c => c.id === 'surface')?.palette;
  assert.equal(choices?.length, 8);
  assert.deepEqual(choices?.at(-1), swatches[1]);
  assert.ok(!(await edit({ invitatoin: 'Welcome' })).isError);
  work.preview = async () => {
    work.lockedInputs = ['action'];
    return new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  };
  assert.ok((await edit({ invitation: 'Too late' }, false)).isError);
  assert.equal(work.values.action, 'Welcome');
  assert.equal(work.revision, 2);
  assert.ok((await callTool('lolly_chat_edit', { manifest: work.manifest, textOnly: true })).isError);
});
