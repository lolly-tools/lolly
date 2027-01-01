// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { createEmbedPreview } from './embed-preview.ts';

test('progressive reports share a preview and a superseded render cannot enable Apply', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const renders: Array<(ref: AssetRef | null) => void> = [];
  const presented: string[] = [];
  const preview = createEmbedPreview(
    () => new Promise(resolve => renders.push(resolve)),
    () => presented.push('busy'),
    ref => presented.push(ref?.id ?? 'error'),
  );
  const asset: AssetRef = { source: 'remote', id: 'wave', format: 'svg', type: 'vector', url: 'blob:preview' };
  const flush = () => new Promise<void>(resolve => setImmediate(resolve));
  preview.request('dance', {});
  t.mock.timers.tick(300);
  preview.request('dance', {});
  t.mock.timers.tick(300);
  assert.equal(renders.length, 1);

  preview.request('wave', {});
  renders[0]!(asset);
  await flush();
  assert.deepEqual(presented, ['busy', 'busy']);
  t.mock.timers.tick(300);
  renders[1]!(asset);
  await flush();
  preview.request('wave', {});
  assert.deepEqual(presented, ['busy', 'busy', 'wave']);

  preview.request('wave', { width: 512 });
  assert.equal(presented.at(-1), 'busy');
  t.mock.timers.tick(300);
  preview.cancel();
  renders[2]!(asset);
  await flush();
  assert.equal(presented.at(-1), 'busy');
});
