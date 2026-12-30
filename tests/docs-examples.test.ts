// SPDX-License-Identifier: MPL-2.0
/**
 * The docs example bank (docs/examples/bank.json) against the tools it opens: each piece
 * uses inputs its tool has and a colourway Lolly Demo has, its picture is a signed export,
 * and its link opens with the same values. Every `::: try` in the guides uses
 * ids from the bank.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXAMPLES, EXAMPLES_DIR, exampleFile, exampleHref, exampleParams, exampleRendered } from '../docs/examples.ts';
import { expandQuery } from '../engine/src/url-pack.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = resolve(ROOT, 'brands/lolly-demo/catalog');
const TOOLS = new Map<string, { id: string; status?: string }>(
  JSON.parse(readFileSync(resolve(DEMO, 'tools/index.json'), 'utf8')).tools.map((t: { id: string }) => [t.id, t]));

function inputsOf(tool: string): Set<string> {
  for (const root of ['brands/lolly-demo/tools', 'community']) {
    try {
      return new Set(JSON.parse(readFileSync(resolve(ROOT, root, tool, 'tool.json'), 'utf8')).inputs.map((i: { id: string }) => i.id));
    } catch { /* the next root */ }
  }
  throw new Error(`no manifest for ${tool}`);
}

function guides(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return ['node_modules', 'spec', 'data', 'shots'].includes(e.name) ? [] : guides(resolve(dir, e.name));
    return e.name.endsWith('.md') ? [resolve(dir, e.name)] : [];
  });
}

test('each example has its own id and uses inputs its tool has', () => {
  assert.equal(new Set(EXAMPLES.map(e => e.id)).size, EXAMPLES.length);
  const colourways = new Set(readFileSync(resolve(DEMO, 'assets/lolly/tokens/demo.json'), 'utf8').match(/colourway\/[a-z-]+/g)?.map(s => s.split('/')[1]));
  assert.ok(colourways.size >= 6, 'read the colourways from the Lolly Demo tokens');
  for (const e of EXAMPLES) {
    assert.ok(TOOLS.has(e.tool), `${e.id}: Lolly Demo has no tool ${e.tool}`);
    const inputs = inputsOf(e.tool);
    for (const key of Object.keys(e.values)) assert.ok(inputs.has(key.split('.')[0]!), `${e.id}: ${e.tool} has no input ${key}`);
    if (e.look) assert.ok(colourways.has(e.look[1]), `${e.id}: no colourway ${e.look[1]}`);
    assert.ok(e.title && e.alt.length > 20, `${e.id}: needs a title and a description of the picture`);
  }
});

test('each picture is a signed Lolly export of a size a guide can load', () => {
  for (const e of EXAMPLES) {
    assert.ok(exampleRendered(e), `${e.id}: run node scripts/build-docs-examples.ts --only=${e.id}`);
    const path = resolve(EXAMPLES_DIR, exampleFile(e));
    assert.ok(readFileSync(path).includes('c2pa'), `${e.id}: no Content Credentials`);
    assert.ok(statSync(path).size < 400_000, `${e.id}: ${Math.round(statSync(path).size / 1024)} KB is too heavy for a guide`);
  }
});

test('each link opens its tool with the values in the bank', async () => {
  for (const e of EXAMPLES) {
    const href = await exampleHref(e);
    assert.ok(href.startsWith(`/#/tool/${e.tool}?`), href);
    assert.ok(href.length < 8000, `${e.id}: the link is ${href.length} characters`);
    const opened = new URLSearchParams(await expandQuery(href.slice(href.indexOf('?') + 1)));
    assert.deepEqual([...opened].sort(), [...exampleParams(e)].sort(), e.id);
  }
});

test('every try strip in the guides names pieces from the bank', () => {
  const ids = new Set(EXAMPLES.map(e => e.id));
  for (const file of guides(resolve(ROOT, 'docs'))) {
    for (const [, list] of readFileSync(file, 'utf8').matchAll(/^::: try[ \t]+(.+)$/gm)) {
      for (const id of list!.trim().split(/\s+/)) assert.ok(ids.has(id), `${file.slice(ROOT.length + 1)}: no example ${id}`);
    }
  }
});

test('the docs build reads example tools from Lolly Demo, whichever profile is active', () => {
  // The SUSE profiles leave Street Map out, and a build there stopped at its example.
  const build = readFileSync(resolve(ROOT, 'docs/build.ts'), 'utf8');
  assert.match(build, /const EXAMPLE_ROOTS = contentRoots\(\{ profile: 'lolly-demo' \}\);/);
  const reads = [...build.matchAll(/\btoolFile\(id, [^)]*\)/g)].map(m => m[0]);
  assert.ok(reads.length, 'the build reads the names the tools have in each language');
  for (const read of reads) assert.match(read, /, EXAMPLE_ROOTS\)$/);
  assert.match(build, /catalogFile\('tools\/index\.json', EXAMPLE_ROOTS\)/);
});
