// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oceanSpectrum } from './scenery-ocean.ts';

test('Endless ocean can seek in either direction and reuse a still across camera edits', () => {
  const ocean = oceanSpectrum(17, 1);
  const { longSea, shortSea, capillary } = ocean.uniforms;
  const textures = [longSea.value, shortSea.value, capillary.value];
  const samples = () =>
    textures.map((texture) => {
      const data = texture.image.data;
      assert.ok(data instanceof Uint8Array);
      return data.slice();
    });
  const versions = () => textures.map((texture) => texture.version);
  ocean.update(0, 0);
  const first = samples(),
    before = versions();
  ocean.update(0, 0.8);
  assert.equal(ocean.uniforms.mist.value, 0.8);
  assert.deepEqual(versions(), before);
  ocean.update(1.23, 0);
  const mid = samples();
  for (const [i, pixels] of first.entries()) {
    assert.ok(new Set(pixels).size > 120);
    assert.notDeepEqual(pixels, mid[i]);
  }
  ocean.update(Math.PI * 2, 0);
  assert.deepEqual(samples(), first);
  ocean.update(1.23, 0);
  assert.deepEqual(samples(), mid);
  let released = 0;
  for (const texture of textures)
    texture.addEventListener('dispose', () => {
      released++;
    });
  ocean.dispose();
  assert.equal(released, textures.length);
});

test('Endless ocean waves are tied to the variation', () => {
  function sample(seed: number) {
    const ocean = oceanSpectrum(seed, 1);
    ocean.update(0.54, 0);
    const data = ocean.uniforms.longSea.value.image.data;
    ocean.dispose();
    return data;
  }
  assert.deepEqual(sample(31), sample(31));
  assert.notDeepEqual(sample(31), sample(32));
});
