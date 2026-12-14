// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fontThumbHtml, fontThumbStyle, fontThumbWeight } from './font-thumb.ts';

test('a tile is set in the regular weight when the face has one', () => {
  assert.equal(fontThumbWeight('100 900'), 400); assert.equal(fontThumbWeight('700'), 700);
  assert.equal(fontThumbWeight('500 900'), 500); assert.equal(fontThumbWeight('100 300'), 300);
  assert.equal(fontThumbWeight(undefined), 400); assert.equal(fontThumbWeight('bold'), 400);
});

test('the tile names the family, weight and style, and escapes what the record holds', () => {
  assert.equal(fontThumbStyle({ meta: { family: 'SUSE', weight: '100 900', style: 'italic' } }), 'font-family:"SUSE";font-weight:400;font-style:italic');
  const html = fontThumbHtml({ meta: { family: 'A"<b>;x:y', style: 'url(x)' } }, 'cat-thumb');
  assert.equal(html, '<span class="cat-thumb font-thumb" style="font-family:&quot;A\\&quot;&lt;b&gt;;x:y&quot;;font-weight:400;font-style:normal" aria-hidden="true">Aa</span>');
});

test('a record with no family keeps the plain letters', () => {
  assert.equal(fontThumbHtml({ meta: {} }, 'cat-thumb', 'div'), '<div class="cat-thumb font-thumb" aria-hidden="true">Aa</div>');
});
