// SPDX-License-Identifier: MPL-2.0
/**
 * TDQS Tier-A metadata, outputSchema conformance and tool-profile tests.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { suggestToolName } from '../src/catalog.ts';
import { dispatch, CORE_TOOL_NAMES } from '../src/server.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

interface ListedTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
  };
}

function hasDescribedProperties(schema: unknown): boolean {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return false;
  const obj = schema as Record<string, unknown>;
  if (obj.properties && typeof obj.properties === 'object' && Object.keys(obj.properties).length > 0) return true;
  for (const key of ['oneOf', 'anyOf', 'allOf'] as const) {
    if (Array.isArray(obj[key]) && (obj[key] as unknown[]).some(hasDescribedProperties)) return true;
  }
  return false;
}

const ajv = new Ajv2020({ strict: false, allErrors: true });

async function listTools(context: Record<string, unknown> = {}): Promise<ListedTool[]> {
  const res = await dispatch({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }, context);
  assert.ok(res && !res.error, 'tools/list failed');
  return (res.result as { tools: ListedTool[] }).tools;
}

async function callAndCheckOutput(name: string, args: Record<string, unknown>, tools: ListedTool[]) {
  const tool = tools.find(t => t.name === name);
  assert.ok(tool?.outputSchema, `${name} must declare outputSchema`);
  const res = await dispatch({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } });
  assert.ok(res && !res.error, `${name} errored: ${JSON.stringify(res?.error)}`);
  const payload = res.result as { isError?: boolean; structuredContent?: unknown };
  assert.ok(!payload.isError, `${name} returned isError: ${JSON.stringify(payload)}`);
  assert.ok(payload.structuredContent && typeof payload.structuredContent === 'object', `${name} must return structuredContent`);
  const validate = ajv.compile(tool!.outputSchema!);
  assert.ok(validate(payload.structuredContent), `${name} structuredContent failed outputSchema: ${ajv.errorsText(validate.errors)}`);
  return payload.structuredContent as Record<string, unknown>;
}

test('all default MCP tools meet TDQS structural quality checks and compile outputSchema', async () => {
  const tools = await listTools();
  assert.equal(tools.length, 30, 'default profile keeps all 30 tools');
  for (const tool of tools) {
    assert.ok(!/[\u2014\u00a7\u200b-\u200f\u202a-\u202e\ufeff]/.test(tool.description), `${tool.name} description has forbidden unicode/punctuation`);
    assert.match(tool.description, /\b(do not use|use lolly_[a-z_]+)\b/i, `${tool.name} must disambiguate sibling tools`);
    assert.ok(tool.outputSchema && hasDescribedProperties(tool.outputSchema), `${tool.name} must declare a non-bare outputSchema`);
    assert.doesNotThrow(() => ajv.compile(tool.outputSchema!), `${tool.name} outputSchema must compile`);
    assert.equal(typeof tool.annotations.readOnlyHint, 'boolean', tool.name);
    assert.equal(typeof tool.annotations.destructiveHint, 'boolean', tool.name);
    assert.equal(typeof tool.annotations.idempotentHint, 'boolean', tool.name);
    assert.equal(typeof tool.annotations.openWorldHint, 'boolean', tool.name);
  }
});

test('a missed search can suggest a name without relaxing filters or counting a hit', async () => {
  const tools = await listTools();
  const search = (args: Record<string, unknown>) => callAndCheckOutput('lolly_list_tools', args, tools);
  const q = 'Make a QR Code for Exampletown';
  const missed = await search({ q, limit: 1, format: 'svg' });
  assert.deepEqual(missed, { count: 0, tools: [], suggestion: { id: 'qr-code', name: 'QR Code' } });
  assert.deepEqual(await search({ q, format: 'unsupported-format' }), { count: 0, tools: [] });
  assert.equal((await search({ q: 'qr-code' })).suggestion, undefined);
});

test('suggestions require a whole word in exactly one listed tool name or id', () => {
  const tool = { id: 'draw-otter', name: 'Draw Otter', status: 'official', version: '1', formats: ['svg'] };
  const both = [tool, { ...tool, id: 'draw-fox', name: 'Draw Fox' }];
  assert.deepEqual(suggestToolName('Happy OTTER, please', both), { id: tool.id, name: tool.name });
  assert.equal(suggestToolName('draw a mascot', both), undefined);
  assert.equal(suggestToolName('pottery', both), undefined);
  assert.equal(suggestToolName('Otter', [{ ...tool, listed: false }]), undefined);
  assert.equal(suggestToolName('Otter'.padEnd(513), both), undefined);
});

test('representative tools return structuredContent conforming to their outputSchema', async () => {
  const tools = await listTools();
  const listed = await callAndCheckOutput('lolly_list_tools', { q: 'qr-code', limit: 5 }, tools);
  assert.ok((listed.count as number) >= 1);

  await callAndCheckOutput('lolly_describe_tool', { toolId: 'qr-code' }, tools);
  await callAndCheckOutput('lolly_validate', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' } }, tools);
  const compiled = await callAndCheckOutput('lolly_compile', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' } }, tools);
  await callAndCheckOutput('lolly_inspect', { document: compiled.document }, tools);
  await callAndCheckOutput('lolly_measure', { document: compiled.document }, tools);
  await callAndCheckOutput('lolly_diff', { a: compiled.document, b: compiled.document }, tools);
  await callAndCheckOutput('lolly_build_url', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' } }, tools);
  await callAndCheckOutput('lolly_render', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, format: 'svg' }, tools);
  await callAndCheckOutput('lolly_verify', { file: { base64: Buffer.from('plain').toString('base64'), name: 'plain.txt' } }, tools);
  await callAndCheckOutput('lolly_chat_edit', { patch: { url: 'https://lolly.tools' }, textOnly: true }, tools);
  await callAndCheckOutput('lolly_look', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, maxSide: 256 }, tools);
  await callAndCheckOutput('lolly_sample_color', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, points: [[10, 10]] }, tools);
  await callAndCheckOutput('lolly_trace_edges', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, maxSide: 256, maxLines: 5 }, tools);
});

test('toolProfile core returns the focused 10-tool subset and blocks non-core calls', async () => {
  const core = await listTools({ toolProfile: 'core' });
  assert.equal(core.length, CORE_TOOL_NAMES.size);
  assert.equal(core.length, 10);
  for (const tool of core) assert.ok(CORE_TOOL_NAMES.has(tool.name), tool.name);

  const blocked = await dispatch({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'lolly_diff', arguments: { a: '', b: '' } } }, { toolProfile: 'core' });
  assert.ok(blocked?.error, 'core profile must not advertise non-core tools for execution');
});

test('server.json description fits MCP registry limit and positions core differentiators', () => {
  const serverJson = JSON.parse(readFileSync(resolve(ROOT, 'services/mcp/server.json'), 'utf-8')) as { description: string };
  assert.ok(serverJson.description.length > 0 && serverJson.description.length <= 100);
  assert.match(serverJson.description, /remote HTTP MCP/i);
  assert.match(serverJson.description, /deterministic/i);
  assert.match(serverJson.description, /DTCG 2025\.10/);
  assert.match(serverJson.description, /C2PA/);
  assert.match(serverJson.description, /zero telemetry/i);
});
