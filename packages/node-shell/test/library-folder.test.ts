// SPDX-License-Identifier: MPL-2.0
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { libraryFacts, objSize, readLibraryFolder, sortLibrary, stlSize, type LibraryEntry } from '../src/library-folder.ts';

const root = mkdtempSync(join(tmpdir(), 'lolly-library-'));
after(() => rmSync(root, { recursive: true, force: true }));
const put = (path: string, body: string | Uint8Array): void => {
  mkdirSync(join(root, path, '..'), { recursive: true });
  writeFileSync(join(root, path), body);
};

/** One triangle, 10 by 20 by 5. */
function binaryStl(): Uint8Array {
  const bytes = new Uint8Array(84 + 50);
  const view = new DataView(bytes.buffer);
  view.setUint32(80, 1, true);
  [0, 0, 0, 10, 0, 5, 0, 20, 0].forEach((value, i) => { view.setFloat32(96 + i * 4, value, true); });
  return bytes;
}
/** A JPEG header: a start marker and a frame of `w` by `h`. Enough to read, not to draw. */
const jpeg = (w: number, h: number): Uint8Array => new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xd9]);

test('an STL reads the same as binary and as text, and an OBJ gives depth last but one', () => {
  assert.deepEqual(stlSize(binaryStl()), [10, 20, 5]);
  const text = 'solid a\n facet normal 0 0 1\n  outer loop\n   vertex 0 0 0\n   vertex 1e1 0 5\n   vertex 0 20 0\n';
  assert.deepEqual(stlSize(new TextEncoder().encode(text)), [10, 20, 5]);
  assert.deepEqual(objSize(new TextEncoder().encode('o a\nv 0 0 0\nv 10 5 20\nvn 99 99 99\nf 1 2 1\n')), [10, 20, 5]);
  assert.equal(stlSize(new TextEncoder().encode('solid empty')), undefined);
});

test('a folder is read in name order, leaving out what Lolly cannot use', async () => {
  put('trip/photo-10.jpg', jpeg(4000, 3000));
  put('trip/photo-2.jpg', jpeg(300, 200));
  put('prints/bracket.STL', binaryStl());
  put('prints/again/copy.stl', binaryStl());
  put('type/broken.ttf', 'not a font');
  put('notes.txt', 'no');
  put('.cache/hidden.jpg', jpeg(1, 1));
  put('empty.svg', '');
  symlinkSync(root, join(root, 'loop'));
  const files = await readLibraryFolder(root, { duplicates: true });
  assert.deepEqual(files.map(file => file.id), ['empty.svg', 'prints/again/copy.stl', 'prints/bracket.STL', 'trip/photo-2.jpg', 'trip/photo-10.jpg', 'type/broken.ttf']);
  const by = (id: string): LibraryEntry => files.find(file => file.id === id)!;
  assert.deepEqual([by('trip/photo-10.jpg').width, by('trip/photo-10.jpg').height], [4000, 3000]);
  assert.deepEqual(by('prints/bracket.STL').millimetres, [10, 20, 5]);
  assert.equal(by('prints/bracket.STL').duplicateOf, 'prints/again/copy.stl');
  assert.equal(by('type/broken.ttf').family, undefined);
  assert.equal(libraryFacts(by('prints/bracket.STL')), '10 × 20 × 5 mm · 1 KB · same as prints/again/copy.stl');
  assert.deepEqual((await readLibraryFolder(root, { type: 'model' })).length, 2);
});

test('sorting puts the newest photo first and undated files last', () => {
  const row = (id: string, taken?: string): LibraryEntry => ({ path: id, id, name: id, type: 'raster', format: 'jpg', bytes: 1, modified: '', ...(taken ? { taken } : {}) });
  assert.deepEqual(sortLibrary([row('none'), row('old', '2020-01-01 00:00:00'), row('new', '2025-01-01 00:00:00')], 'taken').map(file => file.id), ['new', 'old', 'none']);
});
