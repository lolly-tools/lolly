// SPDX-License-Identifier: MPL-2.0
// One tool file format, two writers: the app's packer and the command line's
// `lolly tool pack`. Each reader must open the other writer's file, and the two files
// must agree on everything a reader checks.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLollyFile, readLollyFile, extractBundledTool } from './lolly-pack.ts';
import { readLollyFile as readNode, writeToolLollyFile, bundledToolFiles as nodeToolFiles } from '../../../../packages/node-shell/src/lolly-file.ts';

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'tests', 'fixtures', 'tool-authoring', 'my-name-badge');
const files = new Map(readdirSync(FOLDER).sort().map(name => [name, new Uint8Array(readFileSync(join(FOLDER, name)))]));

async function appWritten(): Promise<Uint8Array> {
  const { blob } = await buildLollyFile({
    kind: 'tool', session: null, toolId: 'my-name-badge', toolVersion: '1.0.0', name: 'Name badge', userAssets: [],
    tool: { id: 'my-name-badge', version: '1.0.0', trust: 'custom', files: Object.fromEntries(files) },
    creator: null, appVersion: 'Lolly test', engineVersion: '1.0.0',
  });
  return new Uint8Array(await blob.arrayBuffer());
}

test('the app opens a tool file the command line wrote', async () => {
  const contents = await readLollyFile(writeToolLollyFile({ files }));
  assert.equal(contents.manifest.kind, 'tool');
  assert.equal(contents.manifest.bundledTool?.id, 'my-name-badge');
  const carried = extractBundledTool(contents)!;
  assert.deepEqual(Object.keys(carried.files).sort(), [...files.keys()].sort());
  for (const [rel, bytes] of files) assert.deepEqual(new Uint8Array(carried.files[rel] as Uint8Array), bytes, rel);
});

test('the command line opens a tool file the app wrote', async () => {
  const back = nodeToolFiles(readNode(await appWritten(), { allowTool: true }))!;
  assert.deepEqual([...back.keys()].sort(), [...files.keys()].sort());
});

test('both writers state the same tool, reader gate, trust and checksums', async () => {
  const app = (await readLollyFile(await appWritten())).manifest;
  const cli = (await readLollyFile(writeToolLollyFile({ files }))).manifest;
  assert.equal(cli.format, app.format);
  assert.equal(cli.formatVersion, app.formatVersion);
  assert.equal(cli.kind, app.kind);
  assert.equal(cli.minReader, app.minReader);
  assert.deepEqual(cli.tool, app.tool);
  assert.deepEqual(cli.counts, app.counts);
  const byPath = (m: typeof app) => Object.fromEntries((m.bundledTool?.files ?? []).map(f => [f.path, f.checksum]));
  assert.deepEqual(byPath(cli), byPath(app));
  assert.equal(cli.bundledTool?.trust, app.bundledTool?.trust);
  for (const path of Object.keys(byPath(app))) assert.equal(cli.integrity?.[path], app.integrity?.[path], path);
});
