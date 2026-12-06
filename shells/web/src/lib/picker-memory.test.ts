// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { MAX_RECENT_ASSETS, readRecentAssets, recentPickerItems, recordRecentAsset } from './picker-memory.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/' });
globalThis.localStorage = dom.window.localStorage;

const makeRef = (id: string, type: AssetRef['type'] = 'raster', meta: Record<string, unknown> = {}): AssetRef => ({
  id,
  source: id.startsWith('user/') ? 'user' : 'library',
  type,
  format: 'png',
  url: `blob:${id}`,
  meta: { name: id, ...meta },
});

test('recordRecentAsset normalizes modifiers, moves repeats to the front, bounds at 24, and ignores auto-renders', () => {
  localStorage.clear();
  for (let i = 0; i < 30; i++) recordRecentAsset(`pack/item-${i}`);
  const stored = readRecentAssets();
  assert.equal(stored.length, MAX_RECENT_ASSETS);
  assert.equal(stored[0], 'pack/item-29');
  assert.equal(stored.at(-1), 'pack/item-6');

  recordRecentAsset('pack/item-10?theme=warm');
  assert.equal(readRecentAssets()[0], 'pack/item-10');
  assert.equal(readRecentAssets().filter((id) => id === 'pack/item-10').length, 1);

  recordRecentAsset('user/render/1700000000000-draft');
  assert.equal(readRecentAssets().includes('user/render/1700000000000-draft'), false);
});

test('recentPickerItems merges remembered picks with explicit uploads and file results newest-first', () => {
  localStorage.clear();
  recordRecentAsset('lolly/mark-primary');

  const library = [makeRef('lolly/mark-primary', 'vector'), makeRef('lolly/photo-two', 'raster')];
  const userAssets = [
    makeRef('user/upload/1700000001000-older.png', 'raster'),
    makeRef('user/file-result/op-newest', 'raster', { modifiedAt: 1700000005000 }),
    makeRef('user/upload/1700000003000-middle.svg', 'vector'),
    makeRef('user/render/1700000009000-silent-export', 'raster', { modifiedAt: 1700000009000 }),
    makeRef('user/upload/1700000008000-font.otf', 'font'),
    makeRef('user/upload/1700000007000-profile.icc', 'profile'),
    makeRef('user/upload/1700000006000-tokens.json', 'tokens'),
  ];

  const items = recentPickerItems(library, userAssets);
  assert.deepEqual(items.map((r) => r.id), [
    'lolly/mark-primary',
    'user/file-result/op-newest',
    'user/upload/1700000003000-middle.svg',
    'user/upload/1700000001000-older.png',
  ]);
});
