// SPDX-License-Identifier: MPL-2.0
/**
 * Where an asset chosen beside the work goes: one placer at a time, withdrawn by its owner only.
 *
 * Run directly:
 *   node --test shells/web/src/lib/asset-placer.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { canPlaceAsset, onAssetPlacerChange, placeAsset, registerAssetPlacer } from './asset-placer.ts';

const logo = { id: 'lolly/logo/primary', type: 'vector' } as AssetRef;

test('nothing open takes nothing, and a view takes an asset while it is registered', async () => {
  assert.equal(canPlaceAsset(), false);
  assert.deepEqual(await placeAsset(logo), { ok: false });
  let changes = 0;
  const off = onAssetPlacerChange(() => { changes++; });
  const taken: string[] = [];
  const withdraw = registerAssetPlacer((ref) => { taken.push(ref.id); return { ok: true, label: 'Picture' }; });
  assert.equal(canPlaceAsset(), true);
  assert.deepEqual(await placeAsset(logo), { ok: true, label: 'Picture' });
  assert.deepEqual(taken, [logo.id]);
  withdraw();
  assert.equal(canPlaceAsset(), false);
  assert.equal(changes, 2);
  off();
});

test('the later view wins, an earlier one cannot withdraw it, and a throwing placer is a plain no', async () => {
  const withdrawTool = registerAssetPlacer(() => ({ ok: true, label: 'tool' }));
  const withdrawDesign = registerAssetPlacer(() => ({ ok: true, label: 'design' }));
  assert.equal((await placeAsset(logo)).label, 'design');
  withdrawTool();
  assert.equal((await placeAsset(logo)).label, 'design', 'the tool view leaving does not take Design\'s placer away');
  withdrawDesign();
  const withdraw = registerAssetPlacer(() => { throw new Error('no canvas'); });
  assert.deepEqual(await placeAsset(logo), { ok: false });
  withdraw();
});
