// SPDX-License-Identifier: MPL-2.0
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZip } from '../engine/src/index.ts';

const repo = fileURLToPath(new URL('../', import.meta.url));
const root = await mkdtemp(join(repo, '.token-import-'));
after(() => rm(root, { recursive: true, force: true }));
const entry = join(repo, 'shells/cli/bin/lolly.ts');
const fixture = (name: string): string => join(repo, `tests/fixtures/tokens/harbour-${name}.json`);
function run(args: string[], state: string) {
  return spawnSync(process.execPath, [entry, ...args], {
    cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-demo', LOLLY_ROOT: repo, LOLLY_STATE_DIR: state },
    encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024,
  });
}
const body = (stdout: string): Record<string, unknown> => {
  const parsed = JSON.parse(stdout) as Record<string, unknown>;
  return (parsed.result ?? parsed) as Record<string, unknown>;
};

test('empty import fails before any state write, including dry run', async () => {
  const state = join(root, 'empty-state');
  const zero = join(root, 'zero.json');
  await writeFile(zero, '{}');
  for (const [path, tokens] of [[zero, 0], [fixture('empty'), 2]] as const) {
    for (const extra of [[], ['--json'], ['--dry-run'], ['--dry-run', '--json']]) {
      const result = run(['system', 'import', path, ...extra], state);
      assert.equal(result.status, 2, result.stderr + result.stdout);
      assert.match(result.stderr + result.stdout, /at least one resolvable colour/);
      assert.ok(result.stderr.includes(`Read ${tokens} tokens but no colours`), result.stderr);
      if (extra.includes('--json')) assert.equal(JSON.parse(result.stdout).error.kind, 'NO_COLOUR');
      await assert.rejects(readdir(state), { code: 'ENOENT' });
    }
  }
  for (const extra of [[], ['--json']]) {
    const result = run(['system', 'import', fixture('style-dictionary'), '--dry-run', ...extra], state);
    assert.equal(result.status, 0, result.stderr);
    assert.match(extra.length ? result.stderr : result.stdout, /Read 3 colours and 4 tokens\./);
    if (extra.length) assert.deepEqual(body(result.stdout).counts, { colours: 3, tokens: 4 });
    await assert.rejects(readdir(state), { code: 'ENOENT' });
  }
});

test('Style Dictionary colours import with the report and inspection repeats the JSON facts', () => {
  const state = join(root, 'style-state');
  const result = run(['system', 'import', fixture('style-dictionary')], state);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Read 4 tokens; 0 values stayed unresolved/);
  assert.match(result.stdout, /3 colours/);
  const inspected = run(['system', 'inspect', '--json'], state);
  assert.equal(inspected.status, 0, inspected.stderr);
  const compatibility = body(inspected.stdout).compatibility as { selections: unknown[] };
  assert.deepEqual(compatibility.selections, [{ mode: null, tokens: 4, unresolved: 0 }]);
});

test('bare inspect keeps the file inspection JSON for token files', async () => {
  const result = run(['inspect', fixture('tricky')], join(root, 'file-inspect-state'));
  assert.equal(result.status, 0, result.stderr);
  const inspected = JSON.parse(result.stdout) as Record<string, unknown>;
  assert.deepEqual(Object.keys(inspected).sort(), ['path', 'bytes', 'format', 'credential', 'metadata', 'pdf', 'hiddenText', 'checked', 'limits', 'errors'].sort());
  assert.equal(inspected.path, fixture('tricky'));
  assert.equal(inspected.bytes, (await readFile(fixture('tricky'))).length);
  assert.ok(!Object.hasOwn(inspected, 'compatibility'));
  assert.equal(result.stderr, '');
});

test('system inspect emits one JSON document and puts its sentences on stderr', () => {
  const state = join(root, 'inspect-state');
  for (const extra of [[], ['--json']]) {
    const result = run(['system', 'inspect', `--file=${fixture('maths')}`, ...extra], state);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Read 46 tokens; 7 values stayed unresolved/);
    assert.match(result.stderr, /units cannot combine/);
    const report = body(result.stdout).compatibility as { diagnostics: { path: string; reason: string }[] };
    assert.equal(report.diagnostics.find(d => d.path === 'scale.mixed')?.reason, 'mixed-units');
  }
});

test('system import JSON keeps sentences on stderr, including dry runs', () => {
  for (const extra of [[], ['--dry-run']]) {
    const result = run(['system', 'import', fixture('tricky'), '--json', ...extra], join(root, 'json-import-state'));
    assert.equal(result.status, 0, result.stderr);
    const report = body(result.stdout).compatibility as { selections: unknown[] };
    assert.deepEqual(report.selections, [{ mode: null, tokens: 14, unresolved: 0 }]);
    assert.match(result.stderr, /Read 14 tokens; 0 values stayed unresolved/);
    assert.match(result.stderr, extra.length ? /Nothing was changed/ : /It is active now/);
  }
});

test('system inspect reports typed calc dimensions with the supported wording', async () => {
  const path = join(root, 'typed-calc.json');
  await writeFile(path, '{"calc":{"$type":"dimension","$value":"calc(1px + 2px)"}}');
  const result = run(['system', 'inspect', `--file=${path}`, '--json'], join(root, 'calc-state'));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /"calc" stayed unresolved because the expression is not arithmetic Lolly reads\./);
  const report = body(result.stdout).compatibility as { diagnostics: unknown[] };
  assert.deepEqual(report.diagnostics, [{ code: 'unresolved-value', path: 'calc', reason: 'syntax' }]);
});

for (const kind of ['style-dictionary', 'flat', 'studio', 'maths', 'layered', 'tricky']) {
  test(`${kind}: import, read, stored head and exported tokens preserve the source bytes`, async () => {
    const state = join(root, kind);
    const source = await readFile(fixture(kind));
    const result = run(['system', 'import', fixture(kind), '--json'], state);
    assert.equal(result.status, 0, result.stderr);
    const report = body(result.stdout).compatibility as { selections: { tokens: number }[] };
    if (kind === 'layered') {
      assert.equal(report.selections[0]?.tokens, 647);
      assert.equal(report.selections.length, 9);
      const shape = JSON.parse(source.toString()) as { $metadata: { tokenSetOrder: string[] } };
      assert.equal(shape.$metadata.tokenSetOrder.length, 12);
    }
    const registry = JSON.parse(await readFile(join(state, 'design-systems.json'), 'utf8')) as { systems: { tokensFile: string; resources: { file: string }[] }[] };
    const system = registry.systems[0]!;
    const stored = await readFile(join(state, system.tokensFile));
    assert.deepEqual(stored, source);
    assert.deepEqual(await readFile(join(state, system.resources[0]!.file)), source);
    assert.equal(run(['system', 'inspect', '--json'], state).status, 0);
    assert.deepEqual(await readFile(join(state, system.tokensFile)), source);
    const output = join(root, `${kind}.lolly`);
    const exported = run(['system', 'export', `--output=${output}`], state);
    assert.equal(exported.status, 0, exported.stderr);
    const parts = readZip(new Uint8Array(await readFile(output)));
    assert.deepEqual(Buffer.from(parts.find(part => part.name === 'tokens.json')!.bytes), source);
    const reimported = run(['system', 'import', output], join(root, `again-${kind}`));
    assert.equal(reimported.status, 0, reimported.stderr);
    assert.deepEqual(await readFile(join(root, `again-${kind}`, 'design-systems', `harbour-${kind}`, 'tokens.json')), source);
  });
}
