// SPDX-License-Identifier: MPL-2.0
/**
 * The Node floor (packages/node-shell/src/node-patch-level.ts): which versions are
 * accepted, that every package states the same `engines.node` range, that the CLI and
 * the MCP stdio server refuse an older Node before any work, and that `parseBoundedJson`
 * blocks deeply nested malformed JSON before entering V8's `JSON.parse`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { satisfiesRange } from '../engine/src/semver-range.ts';
import {
  MAX_JSON_NESTING_DEPTH,
  NODE_ENGINES,
  assertJsonNestingDepth,
  nodeMeetsFloor,
  parseBoundedJson,
  unsupportedNodeMessage,
} from '../packages/node-shell/src/node-patch-level.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const REFUSED = [
  '26.15.0', '26.14.0', '26.13.1', '26.12.1', '26.11.1', '26.0.0', 'v26.15.0',
  '25.9.0', '24.22.2', '24.22.1', '24.22.0', '24.21.0', '23.11.1',
  '22.23.4', '22.23.3', '22.18.0', '20.19.0',
];
const ACCEPTED = [
  '26.15.1', '26.16.0', '24.22.3', '24.23.0', '24.24.0', '22.23.5', '22.24.0', '27.0.0',
];

test('each line is held to its own minimum patched release, and lines without one are refused', () => {
  for (const version of REFUSED) {
    assert.equal(nodeMeetsFloor(version), false, version);
    assert.match(
      unsupportedNodeMessage(version) ?? '',
      /^Node \d+\.\d+\.\d+ is no longer accepted: older Node releases carry known V8 JSON\.parse, TLS, HTTP\/2 and Brotli flaws \(CVE-2026-143945, CVE-2026-123864, CVE-2026-111497\)\. Use Node 22\.23\.5 or later on Node 22, 24\.22\.3 or later on Node 24, or 26\.15\.1 or later\.$/,
      version,
    );
  }
  for (const version of ACCEPTED) {
    assert.equal(nodeMeetsFloor(version), true, version);
    assert.equal(unsupportedNodeMessage(version), null, version);
  }
  assert.equal(unsupportedNodeMessage('not a version'), null);
});

test('the check and the engines range agree on every version tried', () => {
  for (const version of [...REFUSED, ...ACCEPTED]) {
    assert.equal(nodeMeetsFloor(version), satisfiesRange(version.replace(/^v/, ''), NODE_ENGINES), version);
  }
});

test('every package that runs Lolly on Node states the same engines range', () => {
  for (const file of ['package.json', 'services/mcp/package.json', 'services/ca/package.json']) {
    const pkg = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as { engines?: { node?: string } };
    assert.equal(pkg.engines?.node, NODE_ENGINES, file);
  }
  assert.match(readFileSync(new URL('../scripts/pack-cli.ts', import.meta.url), 'utf8'), /engines: \{ node: NODE_ENGINES \}/);
});

test('parseBoundedJson blocks deeply nested malformed JSON before V8 JSON.parse', () => {
  const atCap = `${'['.repeat(MAX_JSON_NESTING_DEPTH)}1${']'.repeat(MAX_JSON_NESTING_DEPTH)}`;
  assert.doesNotThrow(() => assertJsonNestingDepth(atCap));
  assert.ok(Array.isArray(parseBoundedJson(atCap)));

  const overCapMalformed = `${'{"a":'.repeat(MAX_JSON_NESTING_DEPTH + 1)}!`;
  assert.throws(() => parseBoundedJson(overCapMalformed), /JSON nesting depth exceeds maximum/);

  const quoted = JSON.stringify({ s: `\\"${'{{[['.repeat(60)}` });
  assert.deepEqual(parseBoundedJson(quoted), { s: `\\"${'{{[['.repeat(60)}` });
});

function runAs(version: string, args: string[], input?: string): { status: number | null; stdout: string; stderr: string } {
  const preload = `data:text/javascript,Object.defineProperty(process.versions,'node',{value:${JSON.stringify(version)}})`;
  const run = spawnSync(process.execPath, ['--import', preload, ...args], {
    cwd: ROOT, encoding: 'utf8', input: input ?? '', timeout: 60_000,
    env: { ...process.env, NODE_OPTIONS: '' },
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

test('the CLI refuses an older Node (including 26.15.0) with exit 3, --version and --quiet included', () => {
  const cli = 'shells/cli/bin/lolly.ts';
  for (const extra of [[], ['--quiet']]) {
    const old = runAs('26.15.0', [cli, '--version', ...extra]);
    assert.equal(old.status, 3, old.stderr);
    assert.equal(old.stdout, '');
    assert.match(old.stderr, /^Error: Node 26\.15\.0 is no longer accepted:.*CVE-2026-143945/);
  }
  const current = runAs('26.15.1', [cli, '--version']);
  assert.equal(current.status, 0, current.stderr);
  assert.match(current.stdout, /^lolly \d+\.\d+\.\d+ \(engine \d+\.\d+\.\d+\)\n$/);
  assert.doesNotMatch(current.stderr, /CVE-2026-143945/);
});

test('under --json the CLI refusal is an envelope on stdout', () => {
  const run = runAs('22.23.4', ['shells/cli/bin/lolly.ts', 'list', '--json']);
  assert.equal(run.status, 3, run.stderr);
  const envelope = JSON.parse(run.stdout) as { ok?: boolean; error?: { kind?: string; message?: string } };
  assert.equal(envelope.ok, false);
  assert.equal(envelope.error?.kind, 'NODE_UNSUPPORTED');
  assert.match(envelope.error?.message ?? '', /Node 22\.23\.4 is no longer accepted/);
});

test('the MCP stdio server refuses an older Node and rejects over-nested JSON-RPC payloads safely', () => {
  const request = `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' })}\n`;
  const old = runAs('26.15.0', ['services/mcp/bin/lolly-mcp.ts'], request);
  assert.equal(old.status, 1);
  assert.equal(old.stdout, '');
  assert.match(old.stderr, /^lolly-mcp: Node 26\.15\.0 is no longer accepted:.*CVE-2026-143945/);

  const deepLine = `${'{"a":'.repeat(MAX_JSON_NESTING_DEPTH + 5)}!\n`;
  const current = runAs('26.15.1', ['services/mcp/bin/lolly-mcp.ts'], `${deepLine}${request}`);
  assert.doesNotMatch(current.stderr, /CVE-2026-143945/);
  const replies = current.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line) as { jsonrpc?: string; id?: number | null; error?: { code?: number } });
  assert.equal(replies.length, 2);
  assert.equal(replies[0]?.error?.code, -32700);
  assert.deepEqual([replies[1]?.jsonrpc, replies[1]?.id], ['2.0', 1]);
});
