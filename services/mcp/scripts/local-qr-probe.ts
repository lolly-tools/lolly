// SPDX-License-Identifier: MPL-2.0
/** Opt-in local model check. Only the public QR fixture can reach the stdio server. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createNodeScanAPI } from '../../../packages/node-shell/src/scan.ts';
import { object } from '../src/negotiation.ts';
import type { ToolCallResult } from '../src/protocol.ts';
import type { McpToolDef } from '../src/tools.ts';

const [, , model, mode = 'direct', port = '8080'] = process.argv;
assert(model && ['direct', 'typed', 'assisted'].includes(mode) && /^\d{1,5}$/.test(port),
  'Usage: node services/mcp/scripts/local-qr-probe.ts MODEL [direct|typed|assisted] [PORT]');
const base = process.env.LOLLY_WEB_BASE;
assert(base && /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(base), 'Set LOLLY_WEB_BASE to your local web shell');
const name = 'lolly_chat_edit';
const event = 'https://example.org/event';
const tickets = 'https://example.org/tickets';
const steps = [
  { prompt: 'Create a temporary QR draft for https://example.org/event with ink #102030. Show the preview.', url: event, color: '#102030' },
  { prompt: 'Change only the URL to https://example.org/tickets.', url: tickets, color: '#102030' },
  { prompt: 'Change only the ink to #164b35.', url: tickets, color: '#164b35' },
];

function offer(tool: McpToolDef) {
  if (mode === 'direct') return { name, description: tool.description, parameters: tool.inputSchema };
  const fields = tool.inputSchema.properties as Record<string, unknown>;
  const patch = { type: 'object', properties: {
    url: { type: 'string', description: 'QR destination URL' },
    color: { type: 'string', description: 'Ink hex colour e.g. #112233' },
  }, additionalProperties: false };
  const assisted = mode === 'assisted';
  const properties = assisted ? { patch } : { patch, draftId: fields.draftId, revision: fields.revision };
  const description = assisted
    ? 'Edit the current QR draft. Send one patch per call. First call includes url and color. Next calls include only the changed field. PNG included.'
    : 'Create or edit a temporary QR code. Start with patch only. PNG included. Never invent an ID.';
  return { name, description, parameters: { type: 'object', properties, additionalProperties: false, required: ['patch'] } };
}

interface Handle { draftId: string; revision: number }
interface Draft extends Handle { applied: Record<string, string>; openUrl: string }
interface Reply { tool_calls?: { id: string; function: { name: string; arguments: string } }[] }

function checkArgs(args: unknown, prior?: Handle) {
  assert(object(args) && object(args.patch), 'Expected a patch');
  const keys = ['patch'];
  if (mode !== 'assisted') keys.push('draftId', 'revision');
  if (mode === 'direct') keys.push('toolId', 'format', 'textOnly', 'undo');
  assert(Object.keys(args).every(k => keys.includes(k)), 'Unexpected argument');
  assert((!('toolId' in args) || args.toolId === 'qr-code') && (!('format' in args) || args.format === 'png'));
  assert(!('textOnly' in args) || args.textOnly === false);
  assert(!('undo' in args) || args.undo === false);
  const patch = args.patch;
  assert(Object.keys(patch).every(k => k === 'url' || k === 'color'), 'Unknown QR field');
  assert(!('url' in patch) || patch.url === event || patch.url === tickets, 'Unexpected destination');
  assert(!('color' in patch) || patch.color === '#102030' || patch.color === '#164b35', 'Unexpected ink');
  if (mode === 'assisted') return { patch, ...prior };
  assert(args.draftId === prior?.draftId && args.revision === prior?.revision, 'Missing, invented or stale draft reference');
  return args;
}

async function verify(result: ToolCallResult, index: number, prior?: Handle) {
  assert(!result.isError, 'MCP rejected the edit');
  const draft = result.structuredContent as Draft;
  assert(draft.draftId && (!prior || draft.draftId === prior.draftId) && draft.revision === index + 1, 'Unexpected draft or revision');
  const { url, color } = steps[index]!;
  assert.deepEqual(draft.applied, { url, color });
  assert.equal(draft.openUrl, base + '/#/tool/qr-code?' + new URLSearchParams({ url, color }));
  const image = result.content.find(block => block.type === 'image');
  assert(image?.mimeType === 'image/png', 'Missing PNG');
  const { data, info } = await sharp(Buffer.from(image.data, 'base64')).flatten({ background: '#fff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hits = await createNodeScanAPI().detect({ data: new Uint8ClampedArray(data), width: info.width, height: info.height });
  assert.equal(hits[0]?.rawValue, url);
  console.log(JSON.stringify({ model, mode, revision: draft.revision, decoded: url, color, editor: draft.openUrl }));
  return draft;
}

const child = spawn(process.execPath, [fileURLToPath(new URL('../bin/lolly-mcp.ts', import.meta.url))],
  { stdio: ['pipe', 'pipe', 'inherit'], timeout: 360_000, env: { ...process.env, LOLLY_MCP_PROFILE: 'draft' } });
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
let id = 0;
async function rpc(method: string, params: unknown) {
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
  const line = await lines.next();
  assert(!line.done, 'MCP server closed');
  const response = JSON.parse(line.value);
  assert(response.id === id && response.result, 'Invalid stdio response');
  return response.result;
}

try {
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'local-qr-probe', version: '1' } });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const listed: McpToolDef[] = (await rpc('tools/list', {})).tools;
  assert.deepEqual(listed.map(t => t.name), [name]);
  const tool = listed[0]!;
  const tools = [{ type: 'function', function: offer(tool) }];
  const messages: unknown[] = [];
  let prior: Handle | undefined;
  for (const [index, step] of steps.entries()) {
    messages.push({ role: 'user', content: step.prompt });
    const response: Response = await fetch('http://127.0.0.1:' + port + '/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({ model, messages, tools, temperature: 0, seed: 7, max_tokens: 460, parallel_tool_calls: false }),
    });
    assert(response.ok, 'Model HTTP ' + response.status);
    const msg: Reply = (await response.json()).choices[0].message;
    const call = msg.tool_calls?.[0];
    assert(call?.function.name === name && msg.tool_calls?.length === 1, 'Expected one draft edit');
    const args = checkArgs(JSON.parse(call.function.arguments), prior);
    const result: ToolCallResult = await rpc('tools/call', { name, arguments: args });
    const draft = await verify(result, index, prior);
    prior = { draftId: draft.draftId, revision: draft.revision };
    const content = mode === 'assisted' ? JSON.stringify(draft.applied) + ' ' + draft.openUrl
      : result.content.filter(block => block.type === 'text').map(block => block.text).join(' ');
    messages.push(msg, { role: 'tool', tool_call_id: call.id, content });
  }
} finally {
  child.stdin.end();
}
