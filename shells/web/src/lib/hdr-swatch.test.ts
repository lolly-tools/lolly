// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readU32 } from '@lolly/engine';
import {
  hdrLinearRec2020, hdrSwatchAttr, hdrSwatchDataUrl, hdrSwatchNits, hdrSwatchPngBytes, hdrSwatchStyleVar,
  widePaintCss, widePaintStyleVar,
} from './hdr-swatch.ts';
import { swatchFacts, swatchFill, swatchTile } from './swatches.ts';
import { walkSwatches } from './brand-doc.ts';
import { tokenPreviewHtml } from '../components/token-preview.ts';

function readChunk(png: Uint8Array, want: string): Uint8Array | null {
  let off = 8;
  while (off + 8 <= png.length) {
    const len = readU32(png, off);
    const type = String.fromCharCode(png[off + 4]!, png[off + 5]!, png[off + 6]!, png[off + 7]!);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === want) return data;
    off += 12 + len;
  }
  return null;
}

test('SDR colours keep plain hex CSS with no wide-gamut or HDR overrides', () => {
  assert.equal(widePaintCss('#ffffff', '#ffffff'), null);
  assert.equal(widePaintCss('oklch(100% 0 0)', '#ffffff'), null);
  assert.equal(hdrSwatchDataUrl('#ffffff'), null, 'Sugar hex white stays SDR white');
  assert.equal(hdrSwatchDataUrl('oklch(100% 0 0)'), null, 'OKLCH 100% white stays SDR white');
  assert.equal(hdrSwatchDataUrl('oklch(170.15% 0 0 / 0.5)'), null, 'translucent colours keep CSS alpha');
  assert.equal(hdrSwatchAttr('#ffffff'), '');
  assert.equal(hdrSwatchStyleVar('#ffffff'), '');
});

test('Display-P3 swatches at L <= 100% emit accurate wide-gamut CSS for iPads and iPhones', () => {
  // High-lightness vivid Display-P3 green (0.244 < C < 0.273) that clips in sRGB while fitting Display-P3 [0, 1]^3.
  const p3Oklch = 'oklch(88% 0.265 145)';
  assert.ok(widePaintCss(p3Oklch, '#7cf38b'), 'recognises wide-gamut P3 lightness and chroma');
  assert.match(widePaintStyleVar(p3Oklch, '#7cf38b'), /^;--sw-wide:oklch\(/);
  assert.equal(hdrSwatchDataUrl(p3Oklch), null, 'inside Display-P3 SDR cube needs native CSS only');

  const tile = swatchTile({ label: 'Mint P3', hex: '#7cf38b', css: p3Oklch });
  assert.match(tile, /--sw:#7cf38b;--sw-wide:oklch\(/, 'Start Colours tile layers Display-P3 over sRGB fallback');
  assert.doesNotMatch(tile, /data-hdr-swatch/);

  const chip = tokenPreviewHtml('color', p3Oklch);
  assert.match(chip, /--sw-wide:oklch\(/, 'Token preview chip layers Display-P3 over sRGB fallback');

  // Authored Display-P3 face on a hex token flows through BrandSwatch and SwatchFacts.
  const doc = {
    color: {
      $type: 'color',
      brand: {
        vivid: {
          $value: '#00c04a',
          $description: 'Vivid',
          $extensions: { 'com.suse.lolly': { faces: { 'display-p3': { value: 'color(display-p3 0 0.92 0.42)' } } } },
        },
      },
    },
  };
  const [walked] = walkSwatches(doc);
  assert.equal(walked?.css, 'color(display-p3 0 0.92 0.42)');
  const facts = swatchFacts({
    hex: '#00c04a',
    label: 'Vivid',
    cmyk: null,
    token: { ref: '{color.brand.vivid}', path: 'color.brand.vivid', faces: { 'display-p3': 'color(display-p3 0 0.92 0.42)' } },
  });
  assert.equal(facts.subject, 'color(display-p3 0 0.92 0.42)');
  assert.match(swatchFill(facts), /background:#00c04a;background:color\(display-p3 0 0\.92 0\.42\)/);
});

test('extended-lightness P3 and Daylight oklch(170.15% 0 0) encode 16-bit Rec.2100-PQ cICP PNGs', () => {
  const linear = hdrLinearRec2020('oklch(170.15% 0 0)');
  assert.ok(linear, 'Daylight exceeds SDR white');
  assert.ok(Math.abs(linear[0] - 1000 / 203) < 0.01, `linear luminance ~4.926x SDR white, got ${linear[0]}`);
  assert.equal(hdrSwatchNits('oklch(170.15% 0 0)'), 1000);

  const bytes = hdrSwatchPngBytes('oklch(170.15% 0 0)');
  assert.ok(bytes && bytes.length < 200, 'tiny 2x2 solid PNG');
  const ihdr = readChunk(bytes, 'IHDR');
  assert.ok(ihdr);
  assert.equal(readU32(ihdr, 0), 2);
  assert.equal(readU32(ihdr, 4), 2);
  assert.equal(ihdr[8], 16, '16-bit depth per channel');
  const cicp = readChunk(bytes, 'cICP');
  assert.ok(cicp, 'carries PNG 3e cICP chunk');
  assert.deepEqual([...cicp], [9, 16, 0, 1], 'BT.2020 primaries, SMPTE ST 2084 PQ transfer, full range');

  // Luminous vivid colour whose linear Display-P3 channel rises past 1.0 into EDR headroom.
  assert.ok(hdrSwatchDataUrl('oklch(94% 0.18 135)'), 'extended-P3 lightness gets EDR cICP preview');
  const tile = swatchTile({ label: 'Daylight', hex: '#ffffff', css: 'oklch(170.15% 0 0)' });
  assert.match(tile, /data-hdr-swatch/);
  assert.match(tile, /--sw-hdr:url\(/);
});
