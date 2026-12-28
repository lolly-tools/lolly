// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createGateway } from '../src/gateway.ts';
import { bearerPrincipal } from '../src/result-files.ts';
import { setTimeout as delay } from 'node:timers/promises';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';
import { buildInputModel, parseUrlState, resolveChatInputs, serializeUrlState } from '@lolly/engine';
import rawQr from '../../../community/qr-code/tool.json' with { type: 'json' };
import { validateManifest } from '../../../engine/src/validate.ts';
import { createNodeScanAPI } from '../../../packages/node-shell/src/scan.ts';
import { loadToolCached } from '../src/catalog.ts';
import type { WorkChat } from '../src/chat.ts';
import { dispatch } from '../src/server.ts';
import type { ToolCallResult } from '../src/protocol.ts';
import { callTool } from '../src/tools.ts';

const destination = 'https://example.org/tickets';
const color = '#102030';
const qr = (await loadToolCached('qr-code')).manifest;

test('ordered chat controls inherit the model and locks across overrides', () => {
  assert.ok(validateManifest(rawQr).valid);
  for (const chatInputs of [['url'], ['url', 'url'], ['url', 'ink'], ['url', 'color', 'mode', 'background', 'payload']]) {
    assert.equal(validateManifest({ ...rawQr, chatInputs }).valid, false);
  }
  const model = buildInputModel(qr, { initial: { payload: 'wifi', color } });
  const fields = resolveChatInputs(model, { ...qr, lockedInputs: ['url'] }, { lockedInputs: ['color'] }, { chatInputs: ['color', 'mode', 'url'] });
  assert.deepEqual(fields.map(f => [f.id, f.visible, f.locked]), [['color', true, true], ['mode', true, false], ['url', false, true]]);
  assert.equal(fields[0]?.value, color);
  assert.equal(fields[0]?.label, 'Module colour');
  assert.ok(fields[1]?.options?.length);
  assert.ok(fields[2]?.required);
});

async function rpc(method: string, params: Record<string, unknown>, workChat?: WorkChat) {
  const response = await dispatch({ jsonrpc: '2.0', id: 1, method, params }, { workChat });
  assert.equal(response?.error, undefined);
  return response?.result;
}
async function edit(args: Record<string, unknown>, work?: WorkChat) {
  return await rpc('tools/call', { name: 'lolly_chat_edit', arguments: args }, work) as ToolCallResult & {
    structuredContent: { draftId: string; revision: number; notices?: unknown[]; format: string; applied: Record<string, unknown>; openUrl: string };
  };
}
async function scan(bytes: Buffer) {
  const { data, info } = await sharp(bytes).flatten({ background: '#ffffff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hits = await createNodeScanAPI().detect({ data: new Uint8ClampedArray(data), width: info.width, height: info.height });
  assert.equal(hits[0]?.rawValue, destination);
}

test('clients with only text can continue a draft and reject stale edits', async () => {
  const bad = await edit({ tool: 'private-value', includeImage: true });
  assert.ok(bad.isError);
  assert.match(JSON.stringify(bad.content), /toolId.*patch.*PNG/);
  assert.doesNotMatch(JSON.stringify(bad.content), /private-value/);
  const start = await edit({ patch: { url: destination }, textOnly: true });
  const text = start.content[0];
  assert.ok(text?.type === 'text');
  const handle = /draftId ([a-f0-9-]+), revision (\d+)/.exec(text.text);
  assert.ok(handle);
  const args = { draftId: handle[1], revision: Number(handle[2]), patch: { color }, textOnly: true };
  const next = await edit(args);
  assert.deepEqual(next.structuredContent.applied, { url: destination, color });
  assert.match(JSON.stringify(next.content), /revision 2/);
  assert.ok(!next.structuredContent.openUrl.includes(handle[1]!));
  assert.ok((await edit(args)).isError);
});

test('public QR edits accept equivalent tool ids and ink but reject conflicts and stale handles', async () => {
  const start = await edit({ patch: { url: destination }, textOnly: true });
  const { draftId, revision } = start.structuredContent;
  const args = { draftId, revision, textOnly: true };
  const invented = await edit({ ...args, draftId: 'invented-id', patch: { color } });
  assert.ok(invented.isError);
  assert.match(JSON.stringify(invented.content), /omit draftId and revision/);
  assert.doesNotMatch(JSON.stringify(invented.content), /invented-id/);
  const wrong = await edit({ ...args, patch: { ink: 'private-value' } });
  assert.ok(wrong.isError);
  assert.doesNotMatch(JSON.stringify(wrong.content), /private-value/);
  const repeated = await edit({ ...args, toolId: 'card', patch: { color } });
  assert.ok(repeated.isError);
  assert.match(JSON.stringify(repeated.content), /Remove toolId/);
  assert.ok((await edit({ ...args, patch: { ink: color, color } })).isError);
  assert.ok((await edit({ ...args, inputs: { ink: color }, patch: {} })).isError);
  const next = await edit({ ...args, toolId: 'QR Code', inputs: { ink: color } });
  assert.deepEqual(next.structuredContent.applied, { url: destination, color });
  assert.equal(next.structuredContent.revision, revision + 1);
  assert.ok((await edit({ ...args, patch: { ink: '#123' } })).isError);
  const undone = await edit({ draftId, revision: revision + 1, undo: true, textOnly: true });
  assert.deepEqual(undone.structuredContent.applied, start.structuredContent.applied);
});

test('standalone image and text edits share the draft and reopen with the preset', async () => {
  const denied = await edit({ templateId: 'wifi', textOnly: true });
  assert.ok(denied.isError);
  assert.doesNotMatch(JSON.stringify(denied), /wifiKey|welcome-2026/);
  const start = await edit({ toolId: 'qr-code', patch: { url: 'https://example.org/event' } });
  assert.match(String(start.structuredContent.applied.color), /^#/);
  const { draftId } = start.structuredContent;
  const first = await edit({ draftId, patch: { url: destination } });
  const second = await edit({ draftId, patch: { color } });
  const images = new Set<string>();
  for (const result of [first, second]) {
    const image = result.content[1];
    assert.ok(image?.type === 'image' && image.mimeType === 'image/png');
    images.add(image.data);
    await scan(Buffer.from(image.data, 'base64'));
    const values = parseUrlState(result.structuredContent.openUrl.split('?')[1]!, qr).values;
    assert.equal(values.url, destination);
    const svg = await callTool('lolly_render', { toolId: 'qr-code', inputs: { url: values.url, color: values.color ?? start.structuredContent.applied.color }, format: 'svg' });
    const block = svg.content.find(c => c.type === 'resource' && c.resource.mimeType === 'image/svg+xml');
    assert.ok(block?.type === 'resource' && block.resource.text, JSON.stringify(svg.content[0]).slice(0, 300));
    const source = block.resource.text;
    images.add(source);
    await scan(Buffer.from(source));
  }
  assert.equal(images.size, 4);
  const text = await edit({ draftId, textOnly: true });
  assert.deepEqual(text.structuredContent.applied, { url: destination, color });
  assert.equal(text.content.length, 1);
  assert.equal(text.structuredContent.openUrl, second.structuredContent.openUrl);
  assert.doesNotMatch(JSON.stringify(text), /wifiKey|ssid|logo/);
  const template = await edit({ templateId: 'website', presetId: 'ink', patch: { url: destination }, textOnly: true });
  const updated = await edit({ draftId: template.structuredContent.draftId, patch: { color }, textOnly: true });
  const query = new URLSearchParams(updated.structuredContent.openUrl.split('?')[1]);
  assert.equal(query.get('template'), 'website');
  assert.equal(query.get('preset'), 'ink');
  assert.equal(query.get('background'), '#faf7f2');
  assert.equal(query.get('moduleShape'), 'dot');
  const reopened = parseUrlState(query, qr).values;
  assert.equal(reopened.color, color);
  assert.equal(reopened.url, destination);
  assert.ok(serializeUrlState(buildInputModel(qr, { initial: reopened })).includes('padding=3'));
  const switched = await edit({ draftId: template.structuredContent.draftId, format: 'svg', textOnly: true });
  assert.ok(switched.isError);
  assert.match(JSON.stringify(switched.content), /lolly_render/);
  const undone = await edit({ draftId: template.structuredContent.draftId, undo: true, revision: updated.structuredContent.revision, textOnly: true });
  assert.deepEqual(undone.structuredContent.applied, template.structuredContent.applied);
  assert.equal(undone.structuredContent.format, 'png');
});

test('only the authenticated Work draft can change, with fresh scope and expiry at commit', async () => {
  const master = { url: 'https://example.org/event', wifiKey: 'private-key', logo: 'private-asset', color: '#112233' };
  const original = structuredClone(master);
  const work: WorkChat = {
    draftId: 'private-handle', origin: 'https://work.example.org', editorPath: '/draft/invited', toolId: 'qr-code',
    templateId: 'website', presetId: 'ink', designSystem: 'studio', revision: 0, values: master,
    allowedInputs: ['url', 'color'], lockedInputs: ['color'], expiresAt: Date.now() + 60000,
    async preview(values, ds) {
      assert.equal(ds, 'studio');
      assert.equal(values.logo, master.logo);
      const rendered = await callTool('lolly_look', { toolId: 'qr-code', inputs: { url: values.url, color: values.color }, grid: false, maxSide: 320 });
      const image = rendered.content[1];
      assert.ok(image?.type === 'image');
      return Buffer.from(image.data, 'base64');
    },
  };
  const auth = 'Bearer test-chat-invitation';
  const server = createServer(createGateway({ LOLLY_MCP_TOKEN: auth.slice(7) }, {
    workChat: principal => principal === bearerPrincipal(auth) ? work : undefined,
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const send = (authorization: string) => fetch('http://127.0.0.1:' + address.port + '/mcp', {
    method: 'POST', headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'lolly_chat_edit', arguments: { patch: { url: destination } } } }),
  });
  const result = await (async () => {
    try {
      assert.equal((await send('Bearer incorrect')).status, 401);
      assert.equal(work.revision, 0);
      const response = await send(auth);
      assert.equal(response.status, 200);
      return (await response.json() as { result: Awaited<ReturnType<typeof edit>> }).result;
    } finally { server.close(); }
  })();
  assert.doesNotMatch(JSON.stringify(result.content[0]), /private-handle|draftId/);
  const image = result.content[1];
  assert.ok(image?.type === 'image');
  await scan(Buffer.from(image.data, 'base64'));
  assert.deepEqual(result.structuredContent.applied, { url: destination });
  assert.equal(result.structuredContent.openUrl, work.origin + work.editorPath);
  assert.doesNotMatch(JSON.stringify(result), /private-asset|private-key|112233|wifiKey|studio/);
  assert.equal(work.values.url, destination);
  assert.equal(work.values.background, '#faf7f2');
  assert.equal(work.values.logo, master.logo);
  const before = structuredClone(work.values);
  assert.ok((await edit({ patch: { color }, lockedInputs: [] }, work)).isError);
  assert.ok((await edit({ patch: { color }, allowedInputs: ['color'] }, work)).isError);
  for (const patch of [{ url: 'https://example.com', color }, { background: color }, { url: 'bad' }]) {
    assert.ok((await edit({ patch, textOnly: true }, work)).isError);
  }
  const badInk = await edit({ patch: { ink: color }, textOnly: true }, work);
  assert.ok(badInk.isError);
  assert.doesNotMatch(JSON.stringify(badInk.content), /patch\.color/);
  work.lockedInputs = [];
  work.allowedInputs = ['url'];
  assert.ok((await edit({ patch: { color } }, work)).isError);
  assert.ok((await edit({ draftId: work.draftId, patch: { url: destination } })).isError);
  work.preview = async () => { work.expiresAt = 0; return Buffer.from(image.data, 'base64'); };
  assert.ok((await edit({ patch: { url: 'https://example.org/changed' } }, work)).isError);
  assert.ok((await edit({ patch: { url: 'https://example.org/changed' }, textOnly: true }, work)).isError);
  assert.deepEqual(work.values, before);
  assert.deepEqual(master, original);
});

test('Apps card queues the latest edit and keeps the last good image on failure', async () => {
  const { tools } = await rpc('tools/list', {}) as { tools: { name: string; _meta: { ui: { resourceUri: string } } }[] };
  const uri = tools.find(t => t.name === 'lolly_chat_edit')!._meta.ui.resourceUri;
  const { contents } = await rpc('resources/read', { uri }) as { contents: { text: string; mimeType: string }[] };
  assert.equal(contents[0]?.mimeType, 'text/html;profile=mcp-app');
  const { window } = new JSDOM(contents[0]!.text, { runScripts: 'dangerously' });
  const doc = window.document;
  const messages: { id: number; method: string; params: { arguments: { patch: unknown } } }[] = [];
  window.addEventListener('message', e => { if (e.data.method === 'tools/call') messages.push(e.data); });
  const receive = (data: object) => window.dispatchEvent(new window.MessageEvent('message', { source: window, data: { jsonrpc: '2.0', ...data } }));
  const result = (revision: number) => ({
    structuredContent: { draftId: 'one', revision, canUndo: true, controls: [{ id: 'url', type: 'url', label: 'URL', value: destination }], openUrl: 'https://example.org/' },
    content: [{ type: 'image', mimeType: 'image/png', data: 'png' + revision }],
  });
  receive({ method: 'ui/notifications/tool-result', params: result(1) });
  const type = (suffix: string) => {
    const input = doc.querySelector('input')!;
    input.value = destination + suffix;
    input.dispatchEvent(new window.Event('input'));
  };
  doc.querySelector('input')!.focus();
  type('a'); type('b');
  const undo = doc.querySelector<HTMLButtonElement>('[data-bar] button')!;
  assert.equal(undo.disabled, true);
  await delay(370);
  assert.equal(messages.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(messages[0]!.params.arguments.patch)), { url: destination + 'b' });
  assert.equal(undo.disabled, true);
  undo.click();
  type('c');
  doc.querySelector('input')!.setSelectionRange(2, 6);
  await delay(370);
  receive({ id: messages[0]!.id, result: result(2) });
  await delay(20);
  assert.match(doc.querySelector('img')!.src, /png1$/);
  assert.equal((messages[1]!.params.arguments as { revision?: number }).revision, 2);
  receive({ id: messages[1]!.id, result: result(3) });
  assert.equal(doc.activeElement, doc.querySelector('input'));
  assert.equal(doc.querySelector('input')!.selectionStart, 2);
  assert.equal(doc.querySelector('input')!.selectionEnd, 6);
  assert.equal(doc.querySelector<HTMLButtonElement>('[data-bar] button')!.disabled, false);
  receive({ id: messages[0]!.id, result: result(2) });
  assert.match(doc.querySelector('img')!.src, /png3$/);
  type('d');
  await delay(370);
  receive({ id: messages[2]!.id, result: { isError: true } });
  assert.match(doc.querySelector('img')!.src, /png3$/);
  assert.match(doc.querySelector('[aria-live=polite]')!.textContent!, /failed/);
  receive({ method: 'ui/notifications/tool-result', params: { ...result(4), structuredContent: { ...result(4).structuredContent, explicitPreview: true } } });
  assert.equal(doc.querySelector('input')!.value, destination + 'd');
  doc.querySelector<HTMLButtonElement>('[data-reload]')!.click();
  type('e');
  await delay(370);
  assert.equal(Number(messages.length), 3);
  doc.querySelector('button')!.click();
  await delay(20);
  assert.equal(Number(messages.length), 4);
  window.close();
});

test('QR warnings follow the rendered revision and clear on correction', async () => {
  const weak = await edit({ patch: { url: destination, color: '#cccccc' } });
  assert.match(JSON.stringify(weak.structuredContent.notices ?? []), /Low contrast/i);
  assert.match(JSON.stringify(weak.content[0]), /Low contrast/i);
  const { draftId, revision } = weak.structuredContent;
  const good = await edit({ draftId, revision, patch: { color: '#111111' } });
  assert.equal(good.isError, undefined);
  assert.doesNotMatch(JSON.stringify(good.structuredContent), /Low contrast/i);
  const img = good.content[1];
  assert.ok(img?.type === 'image');
  await scan(Buffer.from(img.data, 'base64'));
  const stale = await edit({ draftId, revision, undo: true });
  assert.ok(stale.isError);
  assert.match(JSON.stringify(stale.content), /changed/i);
  const back = await edit({ draftId, revision: good.structuredContent.revision, undo: true });
  assert.match(JSON.stringify(back.structuredContent.notices), /Low contrast/i);
});

test('Undo cannot restore a field after the invitation narrows', async () => {
  const work: WorkChat = {
    draftId: 'scope', origin: 'https://work.example.org', editorPath: '/draft/scope', toolId: 'qr-code',
    designSystem: 'studio', revision: 1, values: { url: destination, color: '#111111' },
    allowedInputs: ['url', 'color'], lockedInputs: [], expiresAt: Date.now() + 60000,
    async preview() { throw new Error('unexpected render'); },
  };
  assert.equal((await edit({ patch: { color }, textOnly: true }, work)).isError, undefined);
  work.lockedInputs = ['color'];
  const before = structuredClone(work.values);
  assert.ok((await edit({ undo: true, textOnly: true }, work)).isError);
  assert.deepEqual(work.values, before);
  assert.equal(work.revision, 2);
});

test('Work restricts brand colours at commit and keeps private notices out of the result', async () => {
  const work: WorkChat = {
    draftId: 'brand', origin: 'https://work.example.org', editorPath: '/draft/brand', toolId: 'qr-code',
    designSystem: 'studio', revision: 0, values: { url: destination, color: '#111111' },
    allowedInputs: ['url', 'color'], lockedInputs: [], expiresAt: Date.now() + 60000,
    brandOnly: true, palette: [{ name: 'Ink', value: color }],
    async preview() {
      return { png: Buffer.from('89504e470d0a1a0a', 'hex'), inputNotices: {
        color: { tone: 'warning', text: 'Visible warning' }, wifiKey: { tone: 'error', text: 'Private warning' },
      } };
    },
  };
  assert.ok((await edit({ patch: { color: '#112244' } }, work)).isError);
  const result = await edit({ patch: { color } }, work);
  assert.equal(result.isError, undefined);
  assert.match(JSON.stringify(result), /"brandOnly":true/);
  assert.match(JSON.stringify(result), /Visible warning/);
  assert.doesNotMatch(JSON.stringify(result), /wifiKey|Private warning/);
  assert.ok((await edit({ undo: true }, work)).isError);
  work.brandOnly = false;
  assert.equal((await edit({ undo: true }, work)).isError, undefined);
  assert.equal(work.values.color, '#111111');
  work.preview = async () => {
    work.brandOnly = true;
    work.palette = [];
    return Buffer.from('89504e470d0a1a0a', 'hex');
  };
  assert.ok((await edit({ patch: { color } }, work)).isError);
  assert.equal(work.values.color, '#111111');
});

test('Undo history is bounded, skips reads and never overwrites unrelated Work values', async () => {
  const work: WorkChat = {
    draftId: 'history', origin: 'https://work.example.org', editorPath: '/draft/history', toolId: 'qr-code',
    designSystem: 'studio', revision: 0, values: { url: destination, color: '#111111' },
    allowedInputs: ['url'], lockedInputs: [], expiresAt: Date.now() + 60000,
    async preview() { throw new Error('unexpected render'); },
  };
  for (let i = 0; i < 6; i++) {
    const r = await edit({ patch: { url: destination + i }, revision: i, textOnly: true }, work);
    assert.equal(r.structuredContent.revision, i + 1);
  }
  assert.equal((await edit({ textOnly: true }, work)).structuredContent.revision, 6);
  work.values.color = color;
  for (let i = 4; i >= 0; i--) {
    const r = await edit({ undo: true, revision: work.revision, textOnly: true }, work);
    assert.equal(r.structuredContent.applied.url, destination + i);
    assert.equal(work.values.color, color);
  }
  assert.ok((await edit({ undo: true, textOnly: true }, work)).isError);
});

test('a second client editing during preview keeps the newest draft and offers recovery without replay', async t => {
  const { cardResource } = await import('../src/chat-card.ts');
  const { window } = new JSDOM(cardResource.text, { runScripts: 'dangerously' });
  t.after(() => window.close());
  const doc = window.document;
  const calls: { id: number; params: { arguments: Record<string, unknown> } }[] = [];
  window.addEventListener('message', e => { if (e.data.method === 'tools/call') calls.push(e.data); });
  const receive = (data: object) => window.dispatchEvent(new window.MessageEvent('message', { source: window, data: { jsonrpc: '2.0', ...data } }));
  const notify = (params: ToolCallResult) => receive({ method: 'ui/notifications/tool-result', params });
  const input = () => doc.querySelector<HTMLInputElement>('[name=url]')!;
  const button = (name: string) => doc.querySelector<HTMLButtonElement>('[data-' + name + ']');
  const type = (suffix: string) => {
    input().value = destination + suffix;
    input().dispatchEvent(new window.Event('input'));
  };
  const submit = async () => {
    doc.querySelector('form')!.dispatchEvent(new window.Event('submit', { cancelable: true }));
    await delay(20);
  };
  const first = await edit({ patch: { url: destination }, textOnly: true });
  const { draftId, revision } = first.structuredContent;
  notify(first);
  type('/a');
  await submit();
  const other = await edit({ draftId, revision, patch: { url: destination + '/b' }, textOnly: true });
  const newer = await edit({ draftId, revision: revision + 1, patch: { url: destination + '/c' }, textOnly: true });
  notify(newer);
  notify(other);
  const rejected = await edit({ ...calls[0]!.params.arguments, textOnly: true });
  assert.ok(rejected.isError);
  receive({ id: calls[0]!.id, result: rejected });
  assert.equal(input().value, destination + '/a');
  assert.ok(button('reload'), 'a notification during the rejected edit must remain available');
  type('/still-local');
  await submit();
  assert.equal(calls.length, 1, 'no write while there is an unresolved conflict');
  button('reload')!.click();
  assert.equal(input().value, destination + '/c');
  assert.equal(button('reload'), null);

  // A host may provide just the error reply, without a separate notification.
  type('/unsent');
  await submit();
  const fourth = await edit({ draftId, revision: revision + 2, patch: { url: destination + '/d' }, textOnly: true });
  const stale = await edit({ ...calls[1]!.params.arguments, textOnly: true });
  receive({ id: calls[1]!.id, result: stale });
  assert.ok(button('reload'));
  button('reload')!.click();
  await delay(20);
  assert.deepEqual({ ...calls[2]!.params.arguments }, { draftId });
  assert.equal(input().value, destination + '/unsent');
  receive({ id: calls[2]!.id, result: { isError: true } });
  assert.equal(input().value, destination + '/unsent');
  button('reload')!.click();
  await delay(20);
  const read = await edit({ ...calls[3]!.params.arguments, textOnly: true });
  receive({ id: calls[3]!.id, result: read });
  assert.equal(input().value, destination + '/d');
  assert.equal(read.structuredContent.revision, fourth.structuredContent.revision);
  assert.equal(button('reload'), null);

  // The first write succeeds, but the other client's next write reaches this card before its reply.
  type('/accepted');
  await submit();
  const accepted = await edit({ ...calls[4]!.params.arguments, textOnly: true });
  const last = await edit({ draftId, revision: accepted.structuredContent.revision, patch: { url: destination + '/last' }, textOnly: true });
  type('/local');
  notify(last);
  receive({ id: calls[4]!.id, result: accepted });
  assert.equal(input().value, destination + '/local');
  assert.ok(button('reload'));
  button('reload')!.click();
  assert.equal(input().value, destination + '/last');
  assert.equal(calls.length, 5);
  notify({ content: [], structuredContent: { draftId, revision: 1000, controls: [null] } });
  assert.equal(input().value, destination + '/last');
  assert.match(doc.querySelector('.status')!.textContent!, /unavailable/);
});
