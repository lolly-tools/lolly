// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { discoveryImages, SHARE_ART } from '../docs/discovery-images.ts';

test('discovery uses visible local product screenshots once, in reading order', () => {
  const images = [
    'https://example.org/foreign.png', '/info/form-media/logo-primary.svg',
    '/info/shots/../private.png', '/info/shots/hidden.dark.svg',
    '/info/shots/missing.svg', '/info/shots/work/client-fleet.svg',
    '/info/shots/work/client-fleet.svg', '/info/form-media/lab410.svg',
  ].map(src => `<img alt="Example" src="${src}">`).join('');
  const html = images + '<img src="/info/shots/icon.svg" alt=""><img class="shot-alt" src="/info/shots/night.svg" alt="Night">';
  assert.deepEqual(discoveryImages(html, src => !src.includes('missing')), [
    '/info/shots/work/client-fleet.svg', '/info/form-media/lab410.svg',
  ]);
  const many = Array.from({ length: 10 }, (_, i) => `<img src="/info/shots/${i}.svg" alt="Screen">`).join('');
  assert.equal(discoveryImages(many, () => true).length, 6);
});

test('the four public cards ship at share size without a render browser', () => {
  for (const slug of Object.keys(SHARE_ART)) {
    const bytes = readFileSync(new URL(`../docs/share/${slug}.png`, import.meta.url));
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1200, 630]);
  }
});
