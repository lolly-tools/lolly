// SPDX-License-Identifier: MPL-2.0
/**
 * The packages that list Lolly in agent directories and editors: ChatGPT
 * (integrations/chatgpt), Claude (integrations/claude/lolly), Gemini CLI
 * (integrations/gemini/lolly), OpenAI Codex CLI (integrations/codex/lolly),
 * GitHub Copilot / VS Code / Cursor (integrations/copilot/lolly), and the MCP
 * Registry entry (services/mcp/server.json), plus the tool metadata quality
 * contract (icons, titles, safety annotations and argument descriptions).
 *
 * Run directly: node --test services/mcp/test/agent-listings.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_TOOLS } from '../src/agent-connector.ts';
import { dispatch } from '../src/server.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const json = (p: string) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf-8'));
const release = json('services/mcp/package.json').version as string;

interface ReviewCase { description: string; prompt: string; tools_triggered?: string; expected_behavior: string }
interface RegistryIcon { src?: string; mimeType?: string; sizes?: string[]; theme?: string }
interface ListedTool {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
}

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
    assert.ok(named.length > 0, `a positive case lists its tools: ${item.description}`);
    for (const name of named) assert.ok(offered.has(name), `${name} is not a tool of the invitation endpoint`);
  }
});

test('the MCP registry entry carries the release number, live icons and the open endpoint', () => {
  const entry = json('services/mcp/server.json');
  assert.equal(entry.name, 'io.github.lolly-tools/lolly');
  assert.equal(entry.version, release, 'the registry entry carries the Lolly release number');
  assert.ok(entry.description.length <= 100, 'the registry allows a description of at most 100 characters');
  assert.deepEqual(entry.remotes, [{ type: 'streamable-http', url: 'https://lolly.tools/api/mcp' }]);
  assert.equal(entry.repository.subfolder, 'services/mcp');

  const icons = entry.icons as RegistryIcon[] | undefined;
  assert.ok(Array.isArray(icons) && icons.length >= 3, 'server.json must declare icons');
  const allowedMimes = new Set(['image/png', 'image/svg+xml', 'image/jpeg', 'image/webp']);
  for (const icon of icons) {
    assert.equal(typeof icon.src, 'string');
    assert.ok(icon.src!.startsWith('https://lolly.tools/'), `icon src must be hosted on https://lolly.tools/: ${icon.src}`);
    assert.ok(typeof icon.mimeType === 'string' && allowedMimes.has(icon.mimeType), `invalid icon mimeType: ${icon.mimeType}`);
    assert.ok(Array.isArray(icon.sizes) && icon.sizes.length > 0, `icon ${icon.src} must declare sizes`);
    if (icon.theme !== undefined) {
      assert.ok(icon.theme === 'light' || icon.theme === 'dark', `invalid icon theme: ${icon.theme}`);
    }
    const relPublic = icon.src!.slice('https://lolly.tools/'.length);
    assert.ok(existsSync(resolve(ROOT, 'shells/web/public', relPublic)), `icon ${icon.src} must exist under shells/web/public/${relPublic}`);
  }
});

test('the Claude, Gemini, Codex and Copilot integration packages carry the release number and canonical MCP URLs', () => {
  const claude = json('integrations/claude/lolly/.claude-plugin/plugin.json');
  assert.equal(claude.name, 'lolly');
  assert.equal(claude.version, release);
  assert.equal(json('integrations/claude/lolly/.mcp.json').mcpServers.lolly.url, 'https://lolly.tools/api/mcp');

  const gemini = json('integrations/gemini/lolly/gemini-extension.json');
  assert.equal(gemini.name, 'lolly');
  assert.equal(gemini.version, release);
  assert.equal(gemini.mcpServers.lolly.httpUrl, 'https://lolly.tools/api/mcp');

  const codex = json('integrations/codex/lolly/plugin.json');
  assert.equal(codex.name, 'lolly');
  assert.equal(codex.version, release);
  assert.equal(codex.mcpServers.lolly.url, 'https://lolly.tools/api/mcp');
  assert.equal(codex.mcpServers.lolly_agents.url, 'https://lolly.tools/api/mcp/agents');

  const copilot = json('integrations/copilot/lolly/manifest.json');
  assert.equal(copilot.name, 'lolly');
  assert.equal(copilot.version, release);
  assert.equal(copilot.endpoints.open, 'https://lolly.tools/api/mcp');
  assert.equal(copilot.endpoints.agents, 'https://lolly.tools/api/mcp/agents');
  assert.equal(json('integrations/copilot/lolly/.vscode/mcp.json').servers.lolly.url, 'https://lolly.tools/api/mcp');
  assert.equal(json('integrations/copilot/lolly/.cursor/mcp.json').mcpServers.lolly.url, 'https://lolly.tools/api/mcp');
});

function collectMissingDescriptions(schema: unknown, path: string, missing: string[]): void {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return;
  const obj = schema as Record<string, unknown>;
  if (obj.properties && typeof obj.properties === 'object' && !Array.isArray(obj.properties)) {
    for (const [key, prop] of Object.entries(obj.properties as Record<string, unknown>)) {
      const propPath = `${path}.${key}`;
      const desc = prop && typeof prop === 'object' && !Array.isArray(prop) ? (prop as { description?: unknown }).description : undefined;
      if (typeof desc !== 'string' || !desc.trim()) missing.push(propPath);
      collectMissingDescriptions(prop, propPath, missing);
    }
  }
  if (obj.$defs && typeof obj.$defs === 'object' && !Array.isArray(obj.$defs)) {
    for (const [key, def] of Object.entries(obj.$defs as Record<string, unknown>)) {
      collectMissingDescriptions(def, `${path}.$defs.${key}`, missing);
    }
  }
  if (obj.items !== undefined) {
    if (Array.isArray(obj.items)) {
      for (let idx = 0; idx < obj.items.length; idx++) {
        collectMissingDescriptions(obj.items[idx], `${path}[${idx}]`, missing);
      }
    } else {
      collectMissingDescriptions(obj.items, `${path}[]`, missing);
    }
  }
  for (const branchKey of ['oneOf', 'anyOf', 'allOf'] as const) {
    if (Array.isArray(obj[branchKey])) {
      const branches = obj[branchKey] as unknown[];
      for (let idx = 0; idx < branches.length; idx++) {
        collectMissingDescriptions(branches[idx], `${path}.${branchKey}[${idx}]`, missing);
      }
    }
  }
}

test('every MCP tool served on /api/mcp and /api/mcp/agents carries title, safety annotations and full argument descriptions', async () => {
  const endpoints = [
    { label: '/api/mcp', context: {} },
    { label: '/api/mcp (scoped files)', context: { fileScope: 'listing-audit' } },
    { label: '/api/mcp/agents', context: { invitedLive: true } },
  ];
  const missingDescriptions: string[] = [];
  for (const { label, context } of endpoints) {
    const response = await dispatch({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, context);
    assert.ok(response && !response.error, `tools/list failed on ${label}`);
    const tools = (response.result as { tools: ListedTool[] }).tools;
    assert.ok(tools.length > 0, `expected tools on ${label}`);
    for (const tool of tools) {
      assert.ok(typeof tool.title === 'string' && tool.title.trim().length > 0, `${label}:${tool.name} must carry a title`);
      assert.ok(typeof tool.description === 'string' && tool.description.trim().length > 0, `${label}:${tool.name} must carry a description`);
      assert.ok(tool.annotations, `${label}:${tool.name} must carry annotations`);
      assert.equal(typeof tool.annotations.readOnlyHint, 'boolean', `${label}:${tool.name} must carry boolean readOnlyHint`);
      assert.equal(typeof tool.annotations.destructiveHint, 'boolean', `${label}:${tool.name} must carry boolean destructiveHint`);
      assert.equal(typeof tool.annotations.idempotentHint, 'boolean', `${label}:${tool.name} must carry boolean idempotentHint`);
      assert.equal(typeof tool.annotations.openWorldHint, 'boolean', `${label}:${tool.name} must carry boolean openWorldHint`);
      collectMissingDescriptions(tool.inputSchema, `${label}:${tool.name}`, missingDescriptions);
    }
  }
  assert.deepEqual(missingDescriptions, [], `every inputSchema property must have a description; missing:\n${missingDescriptions.join('\n')}`);
});

test('clients can show the public Lolly identity without a network image request', async () => {
  const response = await dispatch({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } });
  const { serverInfo } = response!.result as { serverInfo: { title: string; websiteUrl: string; icons: RegistryIcon[] } };
  const listing = json('services/mcp/server.json');
  assert.equal(serverInfo.title, listing.title);
  assert.equal(serverInfo.websiteUrl, listing.websiteUrl);
  const png = readFileSync(resolve(ROOT, 'shells/tauri-desktop/flatpak/icon-32.png'));
  assert.deepEqual(serverInfo.icons, [{ src: 'data:image/png;base64,' + png.toString('base64'), mimeType: 'image/png', sizes: ['32x32'] }]);
});
