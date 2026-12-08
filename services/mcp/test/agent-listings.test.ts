// SPDX-License-Identifier: MPL-2.0
/**
 * The packages that list Lolly in other people's directories: the ChatGPT plugin
 * (integrations/chatgpt) and the MCP registry entry (services/mcp/server.json).
 * Both are written by hand and both went stale once already, so this holds each
 * to the release number and to the server the package points at.
 *
 * Run directly: node --test services/mcp/test/agent-listings.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_TOOLS } from '../src/agent-connector.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const json = (p: string) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf-8'));
const release = json('services/mcp/package.json').version as string;

interface ReviewCase { description: string; prompt: string; tools_triggered?: string; expected_behavior: string }

test('the ChatGPT plugin carries the release number and the invitation endpoint', () => {
  const plugin = json('integrations/chatgpt/.codex-plugin/plugin.json');
  assert.equal(plugin.name, 'lolly');
  assert.equal(plugin.version, release, 'the plugin carries the Lolly release number');
  assert.equal(plugin.mcpServers, './.mcp.json');
  assert.equal(json('integrations/chatgpt/.mcp.json').mcpServers.lolly.url, 'https://lolly.tools/api/mcp/agents');
});

test('every tool a ChatGPT review case names is one the invitation endpoint offers', () => {
  const review = json('integrations/chatgpt/.codex-plugin/plugin.json').extensions['com.openai'].review;
  const offered = new Set<string>(AGENT_TOOLS.map(tool => tool.name));
  const positive = review.test_cases.positive as ReviewCase[];
  const negative = review.test_cases.negative as ReviewCase[];
  // The directory asks for five cases that should work and three that should not.
  assert.ok(positive.length >= 5, 'five positive review cases');
  assert.ok(negative.length >= 3, 'three negative review cases');
  for (const item of positive) {
    const named = (item.tools_triggered ?? '').split(',').map(name => name.trim()).filter(Boolean);
    assert.ok(named.length > 0, `a positive case names its tools: ${item.description}`);
    for (const name of named) assert.ok(offered.has(name), `${name} is not a tool of the invitation endpoint`);
  }
});

test('the MCP registry entry carries the release number and the open endpoint', () => {
  const entry = json('services/mcp/server.json');
  assert.equal(entry.name, 'io.github.lolly-tools/lolly');
  assert.equal(entry.version, release, 'the registry entry carries the Lolly release number');
  assert.ok(entry.description.length <= 100, 'the registry allows a description of at most 100 characters');
  assert.deepEqual(entry.remotes, [{ type: 'streamable-http', url: 'https://lolly.tools/api/mcp' }]);
  assert.equal(entry.repository.subfolder, 'services/mcp');
});
