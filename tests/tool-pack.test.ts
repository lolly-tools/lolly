// SPDX-License-Identifier: MPL-2.0
// `lolly tool pack`: a tool folder becomes the `.lolly` the app writes for a shared tool,
// and the packed file renders the bytes the folder renders.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { unzipSync, strFromU8 } from 'fflate';
import { bundledToolFiles, readLollyFile, writeToolLollyFile, LOLLY_TOOL_MIN_READER } from '../packages/node-shell/src/lolly-file.ts';
import { readToolFolder } from '../packages/node-shell/src/tool-check.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const BIN = join(HERE, '..', 'shells', 'cli', 'bin', 'lolly.ts');
const FIXTURES = join(HERE, 'fixtures', 'tool-authoring');
const BADGE = join(FIXTURES, 'my-name-badge');
const scratch = mkdtempSync(join(tmpdir(), 'lolly-tool-pack-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

function cli(args: string[], cwd = scratch): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', cwd, env: { ...process.env, NO_COLOR: '1' } });
  return { status: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
}

test('the writer makes the tool file layout: one tool, every file under tool/, each in the integrity map', () => {
  const source = readToolFolder(BADGE);
  const bytes = writeToolLollyFile({ files: source.files, madeBy: 'A test', exportedAt: '2026-01-01T00:00:00.000Z', zipTime: new Date('2026-01-01T00:00:00Z') });
  const parts = unzipSync(bytes);
  assert.deepEqual(Object.keys(parts).sort(), ['manifest.json', 'tool/hooks.js', 'tool/template.html', 'tool/tool.json']);
  const manifest = JSON.parse(strFromU8(parts['manifest.json']!));
  assert.equal(manifest.format, 'lolly-share');
  assert.equal(manifest.kind, 'tool');
  assert.equal(manifest.minReader, LOLLY_TOOL_MIN_READER);
  assert.deepEqual(manifest.tool, { id: 'my-name-badge', version: '1.0.0' });
  assert.equal(manifest.bundledTool.trust, 'custom', 'only a signed catalog can state more than custom');
  assert.deepEqual(manifest.bundledTool.files.map((f: { path: string }) => f.path), ['tool/hooks.js', 'tool/template.html', 'tool/tool.json']);
  for (const file of manifest.bundledTool.files) assert.equal(file.checksum, manifest.integrity[file.path]);
  assert.equal(manifest.creator.name, 'A test');
  assert.ok(!('session.json' in parts), 'a tool file carries no session');
  // Same input, same bytes: nothing but the given times goes in.
  assert.deepEqual(writeToolLollyFile({ files: source.files, madeBy: 'A test', exportedAt: '2026-01-01T00:00:00.000Z', zipTime: new Date('2026-01-01T00:00:00Z') }), bytes);
});

test('the reader opens what the writer wrote, file for file', () => {
  const source = readToolFolder(BADGE);
  const contents = readLollyFile(writeToolLollyFile({ files: source.files }), { allowTool: true });
  const back = bundledToolFiles(contents)!;
  assert.deepEqual([...back.keys()].sort(), [...source.files.keys()].sort());
  for (const [rel, bytes] of source.files) assert.deepEqual(back.get(rel), bytes, rel);
  // Without the caller saying a tool is expected, the reader still refuses to open one.
  assert.throws(() => readLollyFile(writeToolLollyFile({ files: source.files })), /reusable tool/);
});

test('the writer refuses a tool with no manifest, no template or a path that climbs out', () => {
  const files = new Map(readToolFolder(BADGE).files);
  assert.throws(() => writeToolLollyFile({ files: new Map([...files].filter(([k]) => k !== 'template.html')) }), /template\.html/);
  files.set('../escape.js', new Uint8Array([1]));
  assert.throws(() => writeToolLollyFile({ files }), /cannot carry/);
});

test('round trip: the packed file renders the bytes the folder renders', () => {
  const packed = join(scratch, 'badge.lolly');
  const pack = cli(['tool', 'pack', BADGE, `--output=${packed}`, '--json']);
  assert.equal(pack.status, 0, pack.stderr);
  const result = JSON.parse(pack.stdout).result;
  assert.equal(result.tool.id, 'my-name-badge');
  assert.deepEqual(result.files, ['hooks.js', 'template.html', 'tool.json']);
  assert.equal(result.bytes, readFileSync(packed).length);

  const fromFolder = join(scratch, 'from-folder');
  assert.equal(cli(['tool', 'check', BADGE, `--out-dir=${fromFolder}`]).status, 0);
  const fromFile = join(scratch, 'from-file.svg');
  const run = cli(['run', packed, '--trust-tool', '--export=svg', '--no-provenance', `--output=${fromFile}`]);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stderr, /hooks running in a worker thread/, 'a packed tool never runs its hooks in this process');
  assert.deepEqual(readFileSync(fromFile), readFileSync(join(fromFolder, 'defaults.svg')));

  // An input given on the command line reaches the hook: the initials follow the name.
  const named = cli(['run', packed, '--trust-tool', '--name=Grace Hopper', '--export=svg', '--no-provenance']);
  assert.equal(named.status, 0, named.stderr);
  assert.match(named.stdout, />GH</);
  assert.match(named.stdout, />Grace Hopper</);

  // The packed file checks clean too, so a person handed one can check before opening.
  assert.equal(cli(['tool', 'check', packed]).status, 0);
});

test('running a packed tool asks for consent first, and refuses an input the tool does not declare', () => {
  const packed = join(scratch, 'consent.lolly');
  assert.equal(cli(['tool', 'pack', BADGE, `--output=${packed}`]).status, 0);
  const bare = cli(['run', packed, '--export=svg']);
  assert.equal(bare.status, 2);
  assert.match(bare.stderr, /--trust-tool/);
  assert.equal(cli(['run', packed, '--trust-tool', '--nam=x', '--export=svg']).status, 2);
  const png = cli(['run', packed, '--trust-tool', '--export=png', `--output=${join(scratch, 'x.png')}`]);
  assert.equal(png.status, 3, 'a picture format is not drawn here, and says where it is');
  assert.match(png.stderr, /--export=svg/);
});

test('pack refuses an id the catalog uses, an existing output and a tool with an error', () => {
  const copy = join(scratch, 'taken');
  cpSync(join(FIXTURES, 'my-hello-card'), copy, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(copy, 'tool.json'), 'utf8'));
  writeFileSync(join(copy, 'tool.json'), JSON.stringify({ ...manifest, id: 'qr-code' }, null, 2));
  const taken = cli(['tool', 'pack', copy, '--json']);
  assert.equal(taken.status, 4);
  const envelope = JSON.parse(taken.stdout);
  assert.equal(envelope.error.kind, 'TOOL_CHECK_FAILED');
  assert.match(envelope.error.message, /id\.catalog/);
  assert.ok(!existsSync(join(scratch, 'qr-code.lolly')), 'nothing is written for a refused tool');

  // With no --output the file is named for the id, in the working folder.
  const first = cli(['tool', 'pack', join(FIXTURES, 'my-hello-card')]);
  assert.equal(first.status, 0, first.stderr);
  assert.ok(existsSync(join(scratch, 'my-hello-card.lolly')));
  const again = cli(['tool', 'pack', join(FIXTURES, 'my-hello-card')]);
  assert.equal(again.status, 4);
  assert.match(again.stderr, /--force/);
  assert.equal(cli(['tool', 'pack', join(FIXTURES, 'my-hello-card'), '--force']).status, 0);
});

test('pack takes a folder, names a .lolly and knows its own flags', () => {
  const packed = join(scratch, 'my-hello-card.lolly');
  assert.equal(cli(['tool', 'pack', packed]).status, 2, 'a .lolly is already packed');
  assert.equal(cli(['tool', 'pack', join(FIXTURES, 'my-hello-card'), '--output=card.zip']).status, 2);
  assert.equal(cli(['tool', 'pack', join(FIXTURES, 'my-hello-card'), '--trust-tool']).status, 2);
  assert.equal(cli(['tool', 'pack']).status, 2);
});
