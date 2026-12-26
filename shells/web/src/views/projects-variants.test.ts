// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMultiEditHash, makeVariantsForMultiEdit } from './projects-variants.ts';

test('buildMultiEditHash encodes slots and keeps real project origin', () => {
  assert.equal(
    buildMultiEditHash(['card:a', 'card:b'], 'proj-1', '__uncat__'),
    '#/multi?s=card%3Aa,card%3Ab&from=proj-1',
  );
  assert.equal(
    buildMultiEditHash(['card:a', 'card:b'], '__uncat__', '__uncat__'),
    '#/multi?s=card%3Aa,card%3Ab',
  );
});

test('makeVariantsForMultiEdit duplicates the session and returns the multi-edit route', async () => {
  const seen: string[] = [];
  const url = await makeVariantsForMultiEdit('poster:1', {
    folderId: 'campaign',
    uncatId: '__uncat__',
    duplicateSession: async (slot, alsoTaken) => {
      seen.push(slot);
      assert.ok(alsoTaken?.has('poster:1'));
      return 'poster:2';
    },
  });
  assert.deepEqual(seen, ['poster:1']);
  assert.equal(url, '#/multi?s=poster%3A1,poster%3A2&from=campaign');

  const missing = await makeVariantsForMultiEdit('poster:1', {
    folderId: 'campaign',
    uncatId: '__uncat__',
    duplicateSession: async () => null,
  });
  assert.equal(missing, null);
});
