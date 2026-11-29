// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { zipSync, strToU8 } from 'fflate';
import { brandSystemReading } from '../engine/src/brand-system.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIXTURE = fileURLToPath(new URL('./fixtures/brand-systems/unreadable-tokens.json', import.meta.url));
const MESSAGE = 'rules[2].review.state is "proposed". It takes draft or approved.';
const invalid = () => JSON.parse(readFileSync(FIXTURE, 'utf8'));
const valid = () => {
  const doc = invalid();
  doc.$extensions[TOKEN_EXT].brandSystem.rules[2].review.state = 'draft';
  return doc;
};

function run(script: string, args: string[], root: string) {
  const result = spawnSync(process.execPath, [join(ROOT, script), ...args], {
    cwd: ROOT, encoding: 'utf8', timeout: 90_000, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, LOLLY_ROOT: root, LOLLY_PROFILE: 'fixture', LOLLY_STATE_DIR: join(root, 'state'), NO_COLOR: '1' },
  });
  assert.ifError(result.error);
  return { status: result.status, output: result.stdout + result.stderr, stdout: result.stdout };
}

function fixtureRoot(doc: unknown): string {
  const root = mkdtempSync(join(tmpdir(), 'brand-record-'));
  writeFileSync(join(root, 'profiles.json'), JSON.stringify({ default: 'fixture', profiles: { fixture: { tools: ['community'], catalog: 'catalog' } } }));
  for (const path of ['community/_empty', 'catalog/assets', 'catalog/tools']) mkdirSync(join(root, path), { recursive: true });
  const bytes = JSON.stringify(doc);
  writeFileSync(join(root, 'catalog/assets/tokens.json'), bytes);
  writeFileSync(join(root, 'catalog/assets/index.json'), JSON.stringify({ version: 1, brandTokens: 'northwind/tokens/brand', assets: [{
    id: 'northwind/tokens/brand', type: 'tokens', version: '1.0.0', tier: 'core',
    formats: [{ format: 'json', url: '/catalog/assets/tokens.json', checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}` }],
  }] }));
  for (const file of ['index.json', 'index.slim.json']) writeFileSync(join(root, 'catalog/tools', file), JSON.stringify({ version: 1, generatedAt: 'x', tools: [] }));
  return root;
}

test('validate:catalog refuses the whole unreadable record and accepts the corrected fixture', () => {
  for (const [doc, status] of [[invalid(), 1], [valid(), 0]] as const) {
    const root = fixtureRoot(doc);
    try {
      const result = run('scripts/validate-catalog.ts', [], root);
      assert.equal(result.status, status, result.output);
      if (status) assert.ok(result.output.includes(`[asset northwind/tokens/brand] brandSystem: ${MESSAGE}`), result.output);
      else assert.ok(result.output.includes('Catalog OK'), result.output);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
});

test('system context carries the same diagnostic and check refuses without strict', () => {
  const root = fixtureRoot(invalid());
  try {
    const context = run('shells/cli/bin/lolly.ts', ['system', 'context', `--file=${FIXTURE}`, '--json'], root);
    assert.equal(context.status, 0, context.output);
    const brief = JSON.parse(context.stdout).result;
    assert.equal(brief.brandRecord.problems[0].message, MESSAGE);
    assert.deepEqual(brief.houseRules, []);
    const design = join(root, 'design.json');
    writeFileSync(design, JSON.stringify({ boxes: [] }));
    const check = run('shells/cli/bin/lolly.ts', ['check', design, `--file=${FIXTURE}`, '--browser=off', '--json'], root);
    assert.equal(check.status, 4, check.output);
    const report = JSON.parse(check.stdout).result;
    assert.equal(report.outcome, 'refused');
    assert.equal(report.families.brand.error, 1);
    assert.deepEqual(report.findings.filter((finding: { code: string }) => finding.code === 'brand.record-unreadable'), [{
      code: 'brand.record-unreadable', family: 'brand', severity: 'error', message: MESSAGE,
      path: '/rules/2/review/state', origin: { checker: 'brand-check', id: 'record-unreadable' },
    }]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('ingest:brand refuses unreadable tokens before writing a pack', () => {
  const root = fixtureRoot(invalid());
  try {
    const out = join(ROOT, 'plans', `brand-record-ingest-${root.split('/').at(-1)}`);
    const result = run('scripts/ingest-brand.ts', [FIXTURE, '--name=northwind', `--out=${relative(ROOT, out)}`], root);
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes(MESSAGE), result.output);
    assert.equal(existsSync(out), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('ingest:brand also refuses an unreadable published version before writing', () => {
  const root = fixtureRoot(valid());
  try {
    const source = join(root, 'brand.lolly');
    const doc = valid();
    doc.$extensions[TOKEN_EXT].versions = [{ slug: 'before', label: 'Before', date: '2026-01-01T00:00:00Z', checksum: 'sha256-fixture' }];
    writeFileSync(source, zipSync({
      'manifest.json': strToU8(JSON.stringify({ format: 'lolly-brand', version: 1, label: 'Northwind' })),
      'tokens.json': strToU8(JSON.stringify(doc)),
      'versions/before.json': strToU8(JSON.stringify(invalid())),
    }));
    const out = join(ROOT, 'plans', `brand-record-version-${root.split('/').at(-1)}`);
    const result = run('scripts/ingest-brand.ts', [source, '--name=northwind', `--out=${relative(ROOT, out)}`], root);
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes(`before: ${MESSAGE}`), result.output);
    assert.equal(existsSync(out), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a reading lists at most fifty problems for a record with many bad rows', () => {
  const rule = (i: number) => ({ id: `rule-${i}`, label: 'Rule', requirement: 'sometimes', roleIds: [] });
  const reading = brandSystemReading({ schemaVersion: 1, id: 'northwind', label: 'Northwind', roles: [], bindings: [], rules: Array.from({ length: 120 }, (_, i) => rule(i)) });
  assert.equal(reading.state, 'unreadable');
  assert.equal(reading.problems.length, 50);
});
