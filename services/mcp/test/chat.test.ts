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
    structuredContent: { draftId: string; applied: Record<string, unknown>; openUrl: string };
  };
}
async function scan(bytes: Buffer) {
  const { data, info } = await sharp(bytes).flatten({ background: '#ffffff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hits = await createNodeScanAPI().detect({ data: new Uint8ClampedArray(data), width: info.width, height: info.height });
  assert.equal(hits[0]?.rawValue, destination);
}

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
  assert.equal((switched.structuredContent as { format?: string; canUndo?: boolean }).format, 'svg');
  assert.equal((switched.structuredContent as { canUndo?: boolean }).canUndo, true);
  const undone = await edit({ draftId: template.structuredContent.draftId, undo: true, textOnly: true });
  assert.deepEqual(undone.structuredContent.applied, updated.structuredContent.applied);
  assert.notEqual((undone.structuredContent as { format?: string }).format, 'svg');
});

test('only the authenticated Work draft can change, with fresh scope and expiry at commit', async () => {
  const master = { url: 'https://example.org/event', wifiKey: 'private-key', logo: 'private-asset', color: '#112233' };
  const original = structuredClone(master);
  const work: WorkChat = {
    draftId: 'invited', origin: 'https://work.example.org', editorPath: '/draft/invited', toolId: 'qr-code',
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
    structuredContent: { draftId: 'one', revision, controls: [{ id: 'url', type: 'url', label: 'URL', value: destination }], openUrl: 'https://example.org/' },
    content: [{ type: 'image', mimeType: 'image/png', data: 'png' + revision }],
  });
  receive({ method: 'ui/notifications/tool-result', params: result(1) });
  const type = (suffix: string) => {
    const input = doc.querySelector('input')!;
    input.value = destination + suffix;
    input.dispatchEvent(new window.Event('input'));
  };
  type('a'); type('b');
  await delay(370);
  assert.equal(messages.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(messages[0]!.params.arguments.patch)), { url: destination + 'b' });
  type('c');
  await delay(370);
  receive({ id: messages[0]!.id, result: result(2) });
  await delay(20);
  assert.match(doc.querySelector('img')!.src, /png1$/);
  receive({ id: messages[1]!.id, result: result(3) });
  receive({ id: messages[0]!.id, result: result(2) });
  assert.match(doc.querySelector('img')!.src, /png3$/);
  type('d');
  await delay(370);
  receive({ id: messages[2]!.id, result: { isError: true } });
  assert.match(doc.querySelector('img')!.src, /png3$/);
  assert.match(doc.querySelector('[aria-live=polite]')!.textContent!, /failed/);
  receive({ method: 'ui/notifications/tool-result', params: { ...result(4), structuredContent: { ...result(4).structuredContent, explicitPreview: true } } });
  type('e');
  await delay(370);
  assert.equal(Number(messages.length), 3);
  doc.querySelector('button')!.click();
  await delay(20);
  assert.equal(Number(messages.length), 4);
  window.close();
});
