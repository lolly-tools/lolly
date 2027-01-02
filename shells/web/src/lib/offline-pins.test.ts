// SPDX-License-Identifier: MPL-2.0
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { galleryPinPaths, localAssetPaths } from './offline-pin-files.ts';

test('a pin saves the gallery starting point for both themes, once per file', () => {
  assert.deepEqual(galleryPinPaths([
    { id: 'extra' },
    { id: 'night', galleryTheme: 'dark', galleryCover: true },
    { id: 'day', galleryTheme: 'light', galleryCover: true },
  ]), ['templates/day.json', 'templates/night.json']);
  assert.deepEqual(galleryPinPaths([{ id: 'first' }, { id: 'second' }]), ['templates/first.json']);
  assert.deepEqual(galleryPinPaths([{ id: 'inline', values: {} }]), []);
  for (const id of ['../../other', '/other', 'x%2Fy', 'x?y', null]) assert.deepEqual(galleryPinPaths([{ id }]), []);
});

test('a Street Map pin includes the Noosa framing and its local geometry', () => {
  const root = new URL('../../../../', import.meta.url);
  const index = JSON.parse(readFileSync(new URL('brands/lolly-demo/catalog/tools/index.json', root), 'utf8'));
  const entry = index.tools.find((t: { id: string }) => t.id === 'street-map');
  assert.deepEqual(galleryPinPaths(entry.templates), ['templates/city-poster.json']);
  const template = readFileSync(new URL('community/street-map/template.html', root), 'utf8');
  const files = localAssetPaths('street-map', [template]);
  assert.ok(files.includes('/tools/street-map/lib/regions/noosa.bin.gz'));
  assert.ok(files.includes('/tools/street-map/lib/map.js'));
});
