// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { isObjMesh } from './gltf-container.ts';
import { mergeTags } from '../views/assets/user-assets.ts';
import { sortAssets, takenAt } from '../views/assets-filter.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';

const text = (s: string): Uint8Array => new TextEncoder().encode(s);

test('an OBJ mesh is told from JSON, prose and binary', () => {
  assert.equal(isObjMesh(text('# Blender\nmtllib a.mtl\no Cube\nv 1.0 -1 .5\nf 1 1 1\n')), true);
  assert.equal(isObjMesh(text('{"asset":{"version":"2.0"}}')), false);
  assert.equal(isObjMesh(text('very nice\n')), false);
  assert.equal(isObjMesh(new Uint8Array([0x67, 0x6c, 0x54, 0x46, 0, 0])), false);
});

test('bulk tags join what each upload has, and a minus sign takes one out', () => {
  assert.deepEqual(mergeTags(['Trip', 'draft'], ['blue', '-Draft']), ['Trip', 'blue']);
  assert.deepEqual(mergeTags(['Trip'], ['Trip']), ['Trip']);
  assert.deepEqual(mergeTags(['a', 'b'], ['-a', '-b']), []);
});

test('date taken puts the newest photo first and undated files last', () => {
  const photo = (id: string, captureDate?: string): AssetRef => ({ id, meta: captureDate ? { provenance: { metaDigest: { captureDate } } } : {} }) as unknown as AssetRef;
  const list = [photo('none'), photo('old', '2024:01:05 09:00:00'), photo('new', '2025-06-01T10:00:00')];
  assert.equal(takenAt(list[1]!), '2024-01-05 09:00:00');
  assert.deepEqual(sortAssets(list, 'taken').map(a => a.id), ['new', 'old', 'none']);
});
