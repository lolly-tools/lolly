// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { BLENDER_SCRIPT, blenderExtension } from '../src/blender-extension.ts';

test('the script is the one the desktop app places', async () => {
  assert.equal(BLENDER_SCRIPT, await readFile(new URL('../../../shells/tauri-shared/creative-apps/lolly_brand.py', import.meta.url), 'utf8'));
});

test('the zip holds the manifest, the script and the palette, with the same bytes each time', () => {
  const palette = 'GIMP Palette\nName: Demo\nColumns: 0\n#\n  1   2   3\tBrand One\n';
  const files = unzipSync(blenderExtension(palette));
  assert.deepEqual(Object.keys(files).sort(), ['__init__.py', 'blender_manifest.toml', 'lolly_brand.gpl']);
  assert.equal(strFromU8(files['lolly_brand.gpl']!), palette);
  assert.match(strFromU8(files['blender_manifest.toml']!), /^id = "lolly_brand"$/m);
  assert.deepEqual(blenderExtension(palette), blenderExtension(palette));
});
