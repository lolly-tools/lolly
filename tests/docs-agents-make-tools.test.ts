// SPDX-License-Identifier: MPL-2.0
// The agents' guide teaches from two real tools and one real list of codes. Each file it
// prints is the fixture the pack and check tests run, so the page cannot drift from
// what works.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_FINDING_CODES, TOOL_FOLDER_MAX_BYTES, TOOL_FOLDER_MAX_FILES, PERSONAL_TOOL_PREFIX } from '../packages/node-shell/src/tool-check.ts';
import { REALM_BOUND_GLOBALS } from '../packages/node-shell/src/tool-source-checks.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const doc = readFileSync(join(ROOT, 'docs', 'agents-make-tools.md'), 'utf8');
const fixture = (rel: string): string => readFileSync(join(ROOT, 'tests', 'fixtures', 'tool-authoring', rel), 'utf8').trimEnd();

/** The fenced block that follows the line naming a file. */
function blockAfter(name: string): string {
  const at = doc.indexOf(`\`${name}\`:`);
  assert.ok(at >= 0, `the guide names ${name}`);
  const open = doc.indexOf('```', at);
  const start = doc.indexOf('\n', open) + 1;
  return doc.slice(start, doc.indexOf('\n```', start));
}

test('every file the guide prints is the fixture, byte for byte', () => {
  for (const rel of ['my-hello-card/tool.json', 'my-hello-card/template.html', 'my-name-badge/tool.json', 'my-name-badge/template.html', 'my-name-badge/hooks.js']) {
    assert.equal(blockAfter(rel), fixture(rel), rel);
  }
});

test('the codes table lists every finding code, and no other', () => {
  const listed = [...doc.matchAll(/^\| `([a-z]+(?:\.[a-z]+)+)` \| (error|warning) \|/gm)].map(m => m[1]);
  assert.deepEqual([...listed].sort(), [...TOOL_FINDING_CODES].sort());
});

test('the input types table is the schema list', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'schemas', 'tool.schema.json'), 'utf8'));
  const types: string[] = schema.$defs.input.properties.type.enum;
  const table = doc.slice(doc.indexOf('## Input types'), doc.indexOf('## A worked example'));
  const listed = [...table.matchAll(/^\| `([a-z-]+)` \|/gm)].map(m => m[1]);
  assert.deepEqual([...listed].sort(), [...types].sort());
});

test('the limits and the prefix the guide states are the ones the code holds', () => {
  assert.ok(doc.includes(`${TOOL_FOLDER_MAX_FILES} files or ${TOOL_FOLDER_MAX_BYTES / 1024 / 1024} MiB`));
  assert.ok(doc.includes(`starts \`${PERSONAL_TOOL_PREFIX}\``));
  for (const name of ['document', 'window', 'navigator', 'localStorage', 'Image']) assert.ok((REALM_BOUND_GLOBALS as readonly string[]).includes(name), name);
});

test('the guide does not promise a tool from one request', () => {
  assert.match(doc, /no command or MCP tool that turns a request into a tool/);
});
