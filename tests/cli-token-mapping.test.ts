// SPDX-License-Identifier: MPL-2.0
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_VERSION } from '../engine/src/version.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import type { TokenMappingProposal } from '../engine/src/token-mapping.ts';

const repo = fileURLToPath(new URL('../', import.meta.url));
await mkdir(join(repo, '.tmp'), { recursive: true });
const root = await mkdtemp(join(repo, '.tmp', 'token-mapping-'));
after(() => rm(root, { recursive: true, force: true }));
const entry = join(repo, 'shells/cli/bin/lolly.ts');
const fixture = (name: string): string => join(repo, `tests/fixtures/tokens/harbour-${name}.json`);
const clock = 'data:text/javascript,' + encodeURIComponent(
  "import { mock } from 'node:test'; mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-30T12:00:00.000Z') });",
);
function run(args: string[], state: string) {
  return spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--import', clock, entry, ...args], {
    cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-demo', LOLLY_ROOT: repo, LOLLY_STATE_DIR: state },
    encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024,
  });
}
const storedPath = (state: string): string => join(state, 'design-systems', 'harbour-mapping', 'tokens.json');
function dryRun(state: string): string {
  const result = run(['system', 'import', fixture('mapping'), '--dry-run', '--json'], state);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).ok, true);
  return result.stdout;
}

test('dry-run JSON passed through --map stores the same tokens as --map=suggested', async () => {
  const reviewed = join(root, 'reviewed');
  const suggested = join(root, 'suggested');
  const stdout = dryRun(reviewed);
  const proposal = JSON.parse(stdout) as { result: { mapping: TokenMappingProposal } };
  assert.equal(proposal.result.mapping.colourRoles.length, 6);
  assert.equal(proposal.result.mapping.mode, 'Color mode');
  assert.deepEqual(proposal.result.mapping.fonts, { brand: 'type.body', display: 'type.body' });
  await assert.rejects(readdir(reviewed), { code: 'ENOENT' });
  const map = join(root, 'review.json');
  await writeFile(map, stdout);
  for (const [state, flag] of [[reviewed, map], [suggested, 'suggested']] as const) {
    const imported = run(['system', 'import', fixture('mapping'), `--map=${flag}`, '--json'], state);
    assert.equal(imported.status, 0, imported.stderr);
    assert.equal(JSON.parse(imported.stdout).ok, true);
  }
  const bytes = await readFile(storedPath(reviewed));
  assert.deepEqual(bytes, await readFile(storedPath(suggested)));
  const tokens: unknown = JSON.parse(bytes.toString());
  for (const look of ['day', 'night']) {
    const set = createTokenSet(tokens, { selection: { 'Color mode': look } });
    assert.equal(set.resolve('color.semantic.primary'), '#29475b');
    assert.equal(set.resolve('color.semantic.on-primary'), 'oklch(100% 0 0)');
    assert.equal(set.resolve('color.semantic.secondary'), '#8463b2');
    assert.equal(set.resolve('color.semantic.surface'), look === 'day' ? '#f8f5f1' : '#192937');
    assert.equal(set.resolve('color.semantic.text'), look === 'day' ? '#203546' : '#f8f5f1');
    assert.equal(set.resolve('color.semantic.muted'), look === 'day' ? '#586976' : '#a3b4bf');
    assert.equal(set.resolve('color.semantic.edge'), look === 'day' ? '#c3cbd1' : '#506576');
    assert.deepEqual(set.resolve('font.brand'), ['Harbour Sans', 'sans-serif']);
    assert.deepEqual(set.resolve('font.display'), ['Harbour Sans', 'sans-serif']);
  }
  const inspected = run(['system', 'inspect', '--json'], reviewed);
  assert.equal(inspected.status, 0, inspected.stderr);
  assert.equal(JSON.parse(inspected.stdout).ok, true);
  assert.deepEqual(await readFile(storedPath(reviewed)), bytes);

  const plain = join(root, 'plain');
  const imported = run(['system', 'import', fixture('mapping'), '--json'], plain);
  assert.equal(imported.status, 0, imported.stderr);
  assert.match(imported.stderr, /9 proposed mappings/);
  assert.deepEqual(await readFile(storedPath(plain)), await readFile(fixture('mapping')));
});

test('a mapping with a missing token fails with one sentence and writes no state', async () => {
  const state = join(root, 'missing');
  const stdout = dryRun(state);
  const map = join(root, 'missing-map.json');
  await writeFile(map, stdout.replace('"path": "color.main"', '"path": "color.missing"'));
  for (const extra of [[], ['--json']]) {
    const result = run(['system', 'import', fixture('mapping'), `--map=${map}`, ...extra], state);
    assert.equal(result.status, 2, result.stdout + result.stderr);
    const message = 'The mapped colour color.missing does not resolve in every look.';
    assert.equal(result.stderr, `Error: ${message}\n`);
    if (extra.length) {
      const error = JSON.parse(result.stdout).error as { kind: string; message: string };
      assert.equal(error.kind, 'BAD_TOKEN_MAP');
      assert.equal(error.message, message);
    } else assert.equal(result.stdout, '');
    await assert.rejects(readdir(state), { code: 'ENOENT' });
  }
});

test('imports needing no mapping retain the unchanged handler output bytes', async () => {
  // Captured from system.ts blob 069089fd896d with the same clock and dependency versions.
  // Only the state directory and package versions are fixture substitutions.
  const golden = JSON.parse(await readFile(fixture('no-map-output'), 'utf8')) as Record<string, { stdout: string; stderr: string }>;
  const cli = JSON.parse(await readFile(join(repo, 'shells/cli/package.json'), 'utf8')) as { version: string };
  for (const format of ['human', 'json']) {
    const state = join(root, `unchanged-${format}`);
    for (const [name, args] of [
      ['dry-run', ['import', fixture('no-map'), '--dry-run']],
      ['import', ['import', fixture('no-map')]],
      ['inspect', ['inspect']],
    ] as const) {
      const result = run(['system', ...args, ...(format === 'json' ? ['--json'] : [])], state);
      assert.equal(result.status, 0, result.stderr);
      const expected = golden[`${name}-${format}`]!;
      const expand = (text: string): string => text.replaceAll('<STATE_DIR>', state)
        .replaceAll('<ENGINE_VERSION>', ENGINE_VERSION).replaceAll('<CLI_VERSION>', cli.version);
      assert.equal(result.stdout, expand(expected.stdout), `${name} ${format} stdout`);
      assert.equal(result.stderr, expand(expected.stderr), `${name} ${format} stderr`);
    }
    assert.deepEqual(await readFile(join(state, 'design-systems', 'harbour-no-map', 'tokens.json')), await readFile(fixture('no-map')));
  }
});
