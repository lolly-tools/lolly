// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildReverseImportGraph, computeVerdictKey, planAffected } from '../scripts/check-affected.ts';

function fixtureRepo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'lolly-affected-'));
  mkdirSync(path.join(dir, 'packages/node-shell/src'), { recursive: true });
  mkdirSync(path.join(dir, 'packages/node-shell/test'), { recursive: true });
  mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  mkdirSync(path.join(dir, 'tests'), { recursive: true });
  mkdirSync(path.join(dir, 'community/qr-code'), { recursive: true });
  writeFileSync(path.join(dir, 'packages/node-shell/src/a.ts'), 'export const a = 1;\n');
  writeFileSync(path.join(dir, 'packages/node-shell/src/b.ts'), "import { a } from './a.ts';\nexport const b = a + 1;\n");
  writeFileSync(path.join(dir, 'packages/node-shell/test/b.test.ts'), "import { b } from '../src/b.ts';\nvoid b;\n");
  writeFileSync(path.join(dir, 'tests/tool-qr-code.test.ts'), '// qr-code test\n');
  writeFileSync(path.join(dir, 'community/qr-code/hooks.js'), 'function onInit() {}\n');
  return dir;
}

test('planAffected discovers reverse-imported tests across hops', () => {
  const repo = fixtureRepo();
  try {
    const graph = buildReverseImportGraph(repo);
    const plan = planAffected(['packages/node-shell/src/a.ts'], repo, {
      testFiles: ['packages/node-shell/test/b.test.ts', 'tests/tool-qr-code.test.ts'],
      reverseGraph: graph,
    });
    assert.deepEqual(plan.tests, ['packages/node-shell/test/b.test.ts']);
    assert.equal(plan.fullRecommended, false);
    assert.ok(plan.checks.some((c) => c.includes('scripts/check-code-comment-vernacular.ts')));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('planAffected matches tool tests and checks on tool edits', () => {
  const repo = fixtureRepo();
  try {
    const plan = planAffected(['community/qr-code/hooks.js'], repo, {
      testFiles: ['packages/node-shell/test/b.test.ts', 'tests/tool-qr-code.test.ts'],
      reverseGraph: new Map(),
    });
    assert.deepEqual(plan.toolIds, ['qr-code']);
    assert.deepEqual(plan.tests, ['tests/tool-qr-code.test.ts']);
    assert.ok(plan.checks.some((c) => c.includes('scripts/tool-effects.ts')));
    assert.ok(plan.checks.some((c) => c.includes('scripts/tool-requires.ts')));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('planAffected flags shared contract edits as fullRecommended', () => {
  const repo = fixtureRepo();
  try {
    const plan = planAffected(['schemas/tool.schema.json', 'docs/mcp.md'], repo, {
      testFiles: [],
      reverseGraph: new Map(),
    });
    assert.equal(plan.fullRecommended, true);
    assert.match(plan.fullReasons[0] ?? '', /shared schema/);
    assert.ok(plan.checks.some((c) => c.includes('scripts/check-docs-vernacular.ts')));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('computeVerdictKey changes whenever input or transitively imported file changes', () => {
  const repo = fixtureRepo();
  try {
    const plan = planAffected(['packages/node-shell/src/b.ts'], repo, {
      testFiles: ['packages/node-shell/test/b.test.ts'],
      reverseGraph: new Map(),
    });
    assert.deepEqual(plan.tsconfigs, ['packages/node-shell']);
    const k1 = computeVerdictKey(plan, repo);
    const k2 = computeVerdictKey(plan, repo);
    assert.equal(k1, k2);
    // Editing `a.ts` (imported by `b.ts`, not listed in changedFiles) must move the key.
    writeFileSync(path.join(repo, 'packages/node-shell/src/a.ts'), 'export const a = 2;\n');
    const k3 = computeVerdictKey(plan, repo);
    assert.notEqual(k1, k3);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
