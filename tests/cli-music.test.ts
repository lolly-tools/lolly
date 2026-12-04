// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly music`: a music generator tune from the terminal.
 *
 * The render itself runs in the web shell (a browser), so what is pinned here is the
 * part with no browser in it, against the real CLI in a child process where the
 * envelope matters:
 *
 *   1. A genre id, a link and a bare query describe the same tune, with the seed and
 *      bars defaulted and the flags laid over the link.
 *   2. The tune's key, tempo and length come from the composer, and a tempo flag
 *      changes the length to match.
 *   3. An unknown genre, an out-of-range number and conflicting flags are usage
 *      errors with stable kinds; an unknown link parameter is a warning.
 *   4. `lolly music list` prints every genre the composer has.
 *
 * Run with: node --test tests/cli-music.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LOFI_MOODS } from '../engine/src/lofi-compose.ts';
import { musicTune } from '../shells/cli/src/music.ts';
import { CliError } from '../shells/cli/src/exit-codes.ts';
import { recordedWarnings, resetOutput } from '../shells/cli/src/output.ts';

const CLI = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const lolly = (...args: string[]) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });

test('a genre, a link and a bare query are the same tune', () => {
  const byGenre = musicTune('jingle', { seed: '5' });
  const byLink = musicTune('https://lolly.tools/#/music?style=jingle&seed=5&export=wav');
  const byQuery = musicTune('style=jingle&seed=5');
  assert.equal(byGenre.query, 'style=jingle&seed=5&bars=64');
  assert.deepEqual(byLink, byGenre);
  assert.deepEqual(byQuery, byGenre);
  assert.equal(byGenre.link, 'https://lolly.tools/#/music?style=jingle&seed=5&bars=64');
});

test('seed and bars default, and a flag wins over the link', () => {
  const plain = musicTune('sugar');
  assert.equal(plain.seed, 2024);
  assert.equal(plain.bars, 64);
  const over = musicTune('style=sugar&seed=7&bars=64&lead=glockenspiel', { seed: '9', bars: '16' });
  assert.equal(over.query, 'style=sugar&seed=9&bars=16&lead=glockenspiel');
});

test('key, tempo and length come from the composer', () => {
  const tune = musicTune('jingle', { seed: '5', bars: '16' });
  assert.match(tune.key ?? '', /^[A-G][♭♯]? (major|minor)$/);
  assert.ok(tune.bpm >= 50 && tune.bpm <= 220);
  assert.ok(tune.seconds > 10 && tune.seconds < 120);
  const faster = musicTune('jingle', { seed: '5', bars: '16', bpm: String(tune.bpm * 2 > 220 ? 220 : tune.bpm * 2) });
  assert.ok(faster.seconds < tune.seconds);
  assert.equal(musicTune('jingle', { seed: '5', transpose: '2' }).key, undefined);
});

test('--shuffle picks a seed and reports the seed', () => {
  const tune = musicTune('jingle', { shuffle: true }, () => 0.5);
  assert.equal(tune.seed, 2147483648);
  assert.match(tune.query, /seed=2147483648/);
});

test('bad input is a usage error with a stable kind', () => {
  const kind = (fn: () => unknown): string => {
    try { fn(); } catch (e) { assert.ok(e instanceof CliError); return e.kind; }
    return 'no error';
  };
  assert.equal(kind(() => musicTune('nope')), 'UNKNOWN_GENRE');
  assert.equal(kind(() => musicTune('seed=5')), 'UNKNOWN_GENRE');
  assert.equal(kind(() => musicTune('jingle', { bars: '2' })), 'BAD_FLAG_VALUE');
  assert.equal(kind(() => musicTune('jingle', { bpm: 'fast' })), 'BAD_FLAG_VALUE');
  assert.equal(kind(() => musicTune('jingle', { seed: '1', shuffle: true })), 'CONFLICTING_FLAGS');
});

test('an unknown link parameter is a warning', () => {
  resetOutput();
  musicTune('style=jingle&zzz=1&mix.keys=1.2&verse.lead=glockenspiel');
  assert.deepEqual(recordedWarnings().map(w => w.code), ['MUSIC_UNKNOWN_PARAM']);
  resetOutput();
});

test('lolly music list prints every genre, and --link needs no browser', () => {
  const list = lolly('music', 'list');
  assert.equal(list.status, 0);
  assert.deepEqual(list.stdout.trim().split('\n'), [...LOFI_MOODS]);
  const link = lolly('music', 'jingle', '--seed=5', '--link', '--json');
  assert.equal(link.status, 0);
  const doc = JSON.parse(link.stdout);
  assert.equal(doc.command, 'music');
  assert.equal(doc.result.link, 'https://lolly.tools/#/music?style=jingle&seed=5&bars=64');
  const bad = lolly('music', 'nope', '--link');
  assert.equal(bad.status, 2);
});
