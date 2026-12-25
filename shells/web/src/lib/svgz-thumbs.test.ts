// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'fflate';
import { gunzipSvgzBytes, isSvgzRef } from './svgz-thumbs.ts';

test('isSvgzRef matches svgz format case-insensitively across ref and meta', () => {
  assert.equal(isSvgzRef({ format: 'svgz' }), true);
  assert.equal(isSvgzRef({ format: 'SVGZ' }), true);
  assert.equal(isSvgzRef({ meta: { format: 'svgz' } }), true);
  assert.equal(isSvgzRef({ format: 'svg' }), false);
  assert.equal(isSvgzRef({}), false);
});

test('gunzipSvgzBytes expands valid gzipped SVG and rejects invalid or oversized payloads', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
  const gz = gzipSync(new TextEncoder().encode(svg));
  const out = new TextDecoder().decode(gunzipSvgzBytes(gz));
  assert.equal(out, svg);

  assert.throws(() => gunzipSvgzBytes(new TextEncoder().encode(svg)), /not a valid gzip/);

  const smallCap = gzipSync(new Uint8Array(64));
  assert.throws(() => gunzipSvgzBytes(smallCap, 32), /too large/);

  const forgedFooter = gz.slice();
  new DataView(forgedFooter.buffer).setUint32(forgedFooter.length - 4, 20 * 1024 * 1024, true);
  assert.throws(() => gunzipSvgzBytes(forgedFooter), /too large/);
});
