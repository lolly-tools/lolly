// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatch } from '../src/server.ts';

async function listTools(context: Parameters<typeof dispatch>[1]): Promise<Array<Record<string, unknown>>> {
  const res = await dispatch({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, context);
  assert.ok(res && 'result' in res, 'expected JSON-RPC result');
  return (res.result as { tools: Array<Record<string, unknown>> }).tools;
}

test('compact schema mode drops outputSchema while preserving names, inputSchema and annotations', async () => {
  const fullTools = await listTools({ toolProfile: 'full', schemaMode: 'full' });
  const compactTools = await listTools({ toolProfile: 'full', schemaMode: 'compact' });

  assert.equal(compactTools.length, fullTools.length);
  assert.ok(fullTools.some((t) => 'outputSchema' in t));
  assert.ok(compactTools.every((t) => !('outputSchema' in t)));

  for (let i = 0; i < fullTools.length; i++) {
    assert.equal(compactTools[i]?.name, fullTools[i]?.name);
    assert.equal(compactTools[i]?.description, fullTools[i]?.description);
    assert.deepEqual(compactTools[i]?.inputSchema, fullTools[i]?.inputSchema);
    assert.deepEqual(compactTools[i]?.annotations, fullTools[i]?.annotations);
  }

  const fullBytes = Buffer.byteLength(JSON.stringify(fullTools), 'utf8');
  const compactBytes = Buffer.byteLength(JSON.stringify(compactTools), 'utf8');
  assert.ok(compactBytes < fullBytes * 0.65, `expected substantial reduction: ${compactBytes} vs ${fullBytes}`);
});

test('compact schema mode works with core profile and respects LOLLY_MCP_SCHEMAS env', async () => {
  const prev = process.env.LOLLY_MCP_SCHEMAS;
  try {
    process.env.LOLLY_MCP_SCHEMAS = 'compact';
    const tools = await listTools({ toolProfile: 'core' });
    assert.equal(tools.length, 10);
    assert.ok(tools.every((t) => !('outputSchema' in t)));
  } finally {
    if (prev === undefined) delete process.env.LOLLY_MCP_SCHEMAS;
    else process.env.LOLLY_MCP_SCHEMAS = prev;
  }
});

test('default schema mode stays full so outputSchema remains advertised', async () => {
  const prev = process.env.LOLLY_MCP_SCHEMAS;
  try {
    delete process.env.LOLLY_MCP_SCHEMAS;
    const tools = await listTools({ toolProfile: 'core' });
    assert.equal(tools.length, 10);
    assert.ok(tools.some((t) => 'outputSchema' in t));
  } finally {
    if (prev !== undefined) process.env.LOLLY_MCP_SCHEMAS = prev;
  }
});
