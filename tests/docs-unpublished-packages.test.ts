// SPDX-License-Identifier: MPL-2.0
// The docs must not send a reader to an npm package that does not exist: the command
// fails with a 404 on the first thing they type. `@lolly-tools/cli` was listed here until
// npm had the package (1.2.4, checked 2026-12-30). List a package here while a guide
// could mention the name before npm has the package.
// Run: node --test tests/docs-unpublished-packages.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const UNPUBLISHED: string[] = [];

test('no English docs page or README names an unpublished package', () => {
  const files = [
    ...readdirSync(resolve(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`),
    'README.md',
  ];
  const found: string[] = [];
  for (const file of files) {
    readFileSync(resolve(root, file), 'utf8').split('\n').forEach((line, i) => {
      for (const pkg of UNPUBLISHED) if (line.includes(pkg)) found.push(`${file}:${i + 1}: ${pkg}`);
    });
  }
  assert.deepEqual(found, []);
});
