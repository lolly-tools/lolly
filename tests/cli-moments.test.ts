// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly moments` (shells/cli/src/moments.ts), driven as a script drives the command: a
 * saved word list in, the engine's own moments out in each of the three forms.
 *
 * Run directly:  node --test tests/cli-moments.test.ts
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBatchCsv } from '../engine/src/batch.ts';
import { recordingMoments } from '../engine/src/recording-moments.ts';

const CLI = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'lolly-moments-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const lolly = (...args: string[]) => spawnSync(process.execPath, [CLI, 'moments', ...args], { encoding: 'utf8' });
const file = (name: string, body: unknown): string => {
  const path = join(dir, name);
  writeFileSync(path, typeof body === 'string' ? body : JSON.stringify(body));
  return path;
};

const words = `In 2019 we had three people and one "broken" printer, in the corner.
  Making a poster used to take four days and now it takes twenty minutes.
  The best brand system is a tool that makes the right thing easy for a busy team.
  Forty teams in nine countries now open the same template every single Monday morning.`
  .split(/\s+/).map((text, i) => ({ text, start: i * 0.4, end: i * 0.4 + 0.35 }));
const transcript = { text: '', words, lang: 'en', granularity: 'word' };

test('--json gives the engine\'s moments, from a bare word list or an envelope', () => {
  const expected = recordingMoments(words, { lang: 'en' });
  for (const path of [file('bare.json', transcript), file('envelope.json', { schemaVersion: 1, ok: true, result: transcript })]) {
    const run = lolly(path, '--json');
    assert.equal(run.status, 0, run.stderr);
    const { command, result } = JSON.parse(run.stdout);
    assert.equal(command, 'moments');
    assert.equal(result.words, words.length);
    assert.deepEqual(result.moments.map((m: { quote: string }) => m.quote), expected.map((m) => m.quote));
    assert.deepEqual(result.moments.map((m: { rank: number }) => m.rank), expected.map((_, i) => i + 1));
    assert.ok(Math.abs(result.moments[0].start - expected[0]!.start) < 0.001);
  }
});

test('--csv is rows the batch reader takes, and never invents a speaker', () => {
  const run = lolly(file('talk.json', transcript), '--csv', '--limit=2');
  assert.equal(run.status, 0, run.stderr);
  const rows = parseBatchCsv(run.stdout);
  assert.equal(rows.length, 2);
  for (const [i, row] of rows.entries()) {
    assert.equal(row.toolId, 'quote-card');
    assert.equal(row.filename, `talk-0${i + 1}`);
    assert.equal(row.params.quote, recordingMoments(words, { lang: 'en', limit: 2 })[i]!.quote);
    assert.equal(row.params.name, undefined);
  }
});

test('--csv keeps a spreadsheet from running a quote or a file name', () => {
  const said = '=HYPERLINK("https://example.org","Open the page and read it")';
  const run = lolly(file('=talk.json', { ...transcript, words: [{ text: said, start: 0, end: 6 }] }), '--csv');
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(run.stdout, /(^|,)"?=/m);
  const [row] = parseBatchCsv(run.stdout);
  assert.equal(row!.params.quote, said);
  assert.equal(row!.filename, '=talk-01');
});

test('plain output lists the times and the words', () => {
  const run = lolly(file('plain.json', transcript), '--limit=1');
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^1\. \d+:\d\d\.\d to \d+:\d\d\.\d \(\d+\.\d s\)\n {3}\S/);
});

test('no speech is an answer, with its own exit code', () => {
  const run = lolly(file('silent.json', { words: [], lang: '' }), '--json');
  assert.equal(run.status, 5);
  assert.deepEqual(JSON.parse(run.stdout).result.moments, []);
});

test('unusable input and flags are refused by name', () => {
  const good = file('good.json', transcript);
  for (const [args, kind] of [
    [[], 'MISSING_ARGUMENT'],
    [[join(dir, 'absent.json')], 'INPUT_UNREADABLE'],
    [[file('text.json', 'not json')], 'INPUT_UNREADABLE'],
    [[file('other.json', { hello: 1 })], 'INPUT_UNREADABLE'],
    [[file('broken.json', { words: [{ text: 'hi', start: null, end: 1 }] })], 'INPUT_UNREADABLE'],
    [[good, '--limit=0'], 'BAD_FLAG_VALUE'],
    [[good, '--limt=3'], 'UNKNOWN_FLAG'],
    [[good, '--csv'], 'CONFLICTING_FLAGS'],
  ] as Array<[string[], string]>) {
    const run = lolly(...args, '--json');
    assert.equal(run.status, 2, `${args.join(' ')}: ${run.stderr}`);
    assert.equal(JSON.parse(run.stdout).error.kind, kind);
  }
});
