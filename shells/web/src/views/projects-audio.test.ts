// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { musicProjectRecord } from '../lib/music-project.ts';
import { musicStateParams, parseMusicState } from '../lib/music-state.ts';
import { lofiTuneFromUrl } from '../lib/lofi-tune.ts';
import { projectSongs } from './projects-audio.ts';

const settings = 'style=botanica&seed=439730&bars=8';
const original = parseMusicState(settings);
const edited = parseMusicState(settings + '&mix.bass=0.5');

test('a project shares the original asset cover only for the same saved mix', async () => {
  const asset: AssetRef = {
    id: 'user/tune/example', source: 'user', type: 'audio', format: 'lofi', url: 'blob:tune',
    meta: { generator: musicStateParams(original) },
  };
  let reads = 0, lists = 0;
  const resolve = projectSongs({
    load: async slot => { reads++; return musicProjectRecord(slot === 'a' ? original : edited, slot); },
    tunes: async () => { lists++; return [asset]; },
  });
  const [tile, folder, other] = await Promise.all([resolve('a'), resolve('a'), resolve('b')]);
  assert.equal(tile, asset);
  assert.equal(folder, tile);
  assert.equal(reads, 2);
  assert.equal(lists, 1);
  assert.ok(other?.url);
  assert.notEqual(other.id, asset.id);
  assert.equal((await lofiTuneFromUrl(other.url)).generator, musicStateParams(edited));
});

test('project-only songs keep their cache key on rename and change it on edits', async () => {
  const resolve = projectSongs({
    load: async slot => slot === 'missing' ? null : musicProjectRecord(slot === 'mix' ? edited : original, slot),
    tunes: async () => { throw new Error('Library unavailable'); },
  });
  assert.equal(await resolve('missing'), undefined);
  const cover = await resolve('first');
  assert.ok(cover);
  assert.match(cover.id, /^project-song\//);
  assert.ok(Number(cover.meta?.durationMs) > 0);
  assert.equal((await resolve('renamed'))?.id, cover.id);
  assert.notEqual((await resolve('mix'))?.id, cover.id);
});
