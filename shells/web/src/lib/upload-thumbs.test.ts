// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { shouldRetryNullThumb, wantsUploadThumb } from './upload-thumbs.ts';
import { fitLongestEdge, isHeicRef } from './heic-preview.ts';
import { assetPicture } from '../folder-tiles.ts';

const ref = (over: Partial<AssetRef> = {}): AssetRef => ({
  id: 'user/upload/1', source: 'user', type: 'raster', format: 'jpg', url: 'blob:full', width: 4000, height: 3000, meta: {}, ...over,
} as AssetRef);

test('only a heavy still photo of the person\'s own gets a small copy', () => {
  assert.equal(wantsUploadThumb(ref()), true);
  assert.equal(wantsUploadThumb(ref({ width: 300, height: 200 })), false);
  assert.equal(wantsUploadThumb(ref({ width: 300, height: 200, meta: { bytes: 900_000 } })), true);
  assert.equal(wantsUploadThumb(ref({ source: 'library' })), false);
  assert.equal(wantsUploadThumb(ref({ type: 'vector' })), false);
  assert.equal(wantsUploadThumb(ref({ meta: { animated: true } })), false);
});

test('a tile never asks the browser to draw a sound, a clip, a mesh or a font as a picture', () => {
  for (const type of ['audio', 'video', 'model', 'font', 'data'] as const) {
    assert.equal(assetPicture(ref({ type: type as AssetRef['type'] })), null, type);
  }
  assert.equal(assetPicture(ref({ type: 'video', meta: { posterUrl: 'blob:poster' } })), 'blob:poster');
  assert.equal(assetPicture(ref({ meta: { thumbUrl: 'blob:small' } })), 'blob:small');
  assert.equal(assetPicture(ref()), 'blob:full');
  // A vector is its own best picture at any size.
  assert.equal(assetPicture(ref({ type: 'vector', meta: { thumbUrl: 'blob:small' } })), 'blob:full');
});

test('HEIC and HEIF user uploads always want a decoded thumbnail, even when small', () => {
  assert.equal(wantsUploadThumb(ref({ format: 'heic', width: 400, height: 300, meta: { bytes: 80_000 } })), true);
  assert.equal(wantsUploadThumb(ref({ format: 'HEIF', width: 400, height: 300, meta: { bytes: 80_000 } })), true);
  assert.equal(wantsUploadThumb(ref({ format: 'jpg', width: 400, height: 300, meta: { name: 'IMG_0471.HEIC', bytes: 80_000 } })), true);
  assert.equal(wantsUploadThumb(ref({ format: 'heic', source: 'library' })), false);
  assert.equal(isHeicRef({ format: 'hif', meta: {} }), true);
  assert.equal(isHeicRef({ format: 'png', meta: { mime: 'image/heic' } }), true);
  assert.equal(isHeicRef({ format: 'png', meta: { format: 'heif' } }), true);
  assert.equal(isHeicRef({ format: 'png', meta: { name: 'photo.png' } }), false);
});

test('fitLongestEdge preserves aspect ratio and avoids upscaling', () => {
  assert.deepEqual(fitLongestEdge(4032, 3024, 640), { width: 640, height: 480 });
  assert.deepEqual(fitLongestEdge(3024, 4032, 640), { width: 480, height: 640 });
  assert.deepEqual(fitLongestEdge(400, 300, 640), { width: 400, height: 300 });
});

test('HEIC photos and 3D model user uploads retry null thumbnails once per session', () => {
  assert.equal(shouldRetryNullThumb(ref({ format: 'heic' })), true);
  assert.equal(shouldRetryNullThumb(ref({ type: 'model', format: 'glb' })), true);
  assert.equal(shouldRetryNullThumb(ref({ type: 'model', format: 'stl' })), true);
  assert.equal(shouldRetryNullThumb(ref({ format: 'jpg' })), false);
  assert.equal(shouldRetryNullThumb(ref({ type: 'model', format: 'glb', source: 'library' })), false);
  assert.equal(shouldRetryNullThumb(ref({ format: 'heic', source: 'library' })), false);
});
