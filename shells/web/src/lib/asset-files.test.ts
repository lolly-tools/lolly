// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeProviderFileDrag } from './provider-file-drag.ts';
import { assetFiles, selectAssetFile } from './asset-files.ts';
import { parseFileAssetId, buildFileAssetId, parseThemedAssetId, parseTreatedAssetId, stripAssetModifiers } from '../../../../engine/src/asset-modifiers.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
const group = 'ext/brand/example', first = 'a'.repeat(24), second = 'b'.repeat(24);
const files = [{ id: first, format: 'jpeg', url: `/catalog/${group}/original`, name: 'Wide.jpg', width: 3240, height: 1080 },
  { id: second, format: 'jpeg', url: `/catalog/${group}/square`, name: 'Square.jpg', width: 1080, height: 1080 }];
const ref: AssetRef = { source: 'library', id: group, type: 'raster', format: 'jpeg', url: files[0]!.url, version: '1', meta: { name: 'Launch imagery', assetFiles: files } };
test('same-extension files keep distinct identities and their own dimensions', () => {
  const a = selectAssetFile(ref, files[0]!), b = selectAssetFile(ref, files[1]!);
  assert.notEqual(a.id, b.id); assert.notEqual(a.url, b.url);
  assert.equal(a.meta?.width, 3240); assert.equal(b.meta?.width, 1080); assert.equal(b.width, 1080); assert.equal(b.height, 1080);
  assert.equal(b.meta?.assetGroupName, 'Launch imagery'); assert.equal(b.meta?.name, 'Square.jpg');
  assert.deepEqual(parseFileAssetId(b.id), { baseId: group, file: second });
  assert.equal(stripAssetModifiers(b.id), group);
});
test('file selections compose with icon themes and photo treatments without losing the chosen file', () => {
  const id = buildFileAssetId(group, second);
  assert.deepEqual(parseThemedAssetId(id + '&theme=light'), { baseId: id, theme: 'light' });
  assert.deepEqual(parseTreatedAssetId(id + '&treatment=muted'), { baseId: id, treatment: 'muted' });
  assert.equal(stripAssetModifiers(id + '&treatment=muted'), group);
  assert.equal(parseFileAssetId('https://example.test/image?file=' + second).file, null);
  assert.throws(() => buildFileAssetId(group, 'other'), /Invalid/);
});
test('file metadata refuses upstream URLs, duplicate identities and foreign asset paths', () => {
  assert.equal(assetFiles({ assetFiles: [files[0], files[0], { ...files[1], url: 'https://private.example/file' }] }).length, 1);
  const foreign = { ...files[0]!, url: '/catalog/ext/private/secret/file' };
  assert.throws(() => selectAssetFile({ ...ref, meta: { assetFiles: [foreign] } }, foreign), /unavailable/);
  const safe = assetFiles({ assetFiles: [{ ...files[0], thumbnail: 'https://private.example/preview' }] });
  assert.equal(safe[0]?.thumbnail, undefined);
});
test('a selected variation never borrows a picture of a different file', () => {
  const withThumb: AssetRef = { ...ref, meta: { ...ref.meta, thumbUrl: `/catalog/${group}/thumb`, posterUrl: `/catalog/${group}/thumb` } };
  const primary = selectAssetFile(withThumb, files[0]!), other = selectAssetFile(withThumb, files[1]!);
  assert.equal(primary.meta?.thumbUrl, `/catalog/${group}/thumb`, 'the primary file keeps the group thumb, which pictures it');
  assert.equal(other.meta?.thumbUrl, undefined, 'another file with no preview of its own draws itself');
  assert.equal(other.meta?.posterUrl, undefined);
  const previewed = { ...files[1]!, thumbnail: `${files[1]!.url}?preview=1` };
  const own = selectAssetFile({ ...withThumb, meta: { ...withThumb.meta, assetFiles: [files[0], previewed] } }, previewed);
  assert.equal(own.meta?.thumbUrl, `${files[1]!.url}?preview=1`, 'a file preview of its own wins');
});
test('source file roles survive selection while older metadata stays compatible', () => {
  const rendition = { ...files[0]!, role: 'rendition' as const };
  const source = { ...ref, meta: { ...ref.meta, providerOriginalsAvailable: false, assetFiles: [rendition, files[1]] } };
  const selected = selectAssetFile(source, rendition);
  assert.equal(selected.meta?.fileRole, 'rendition');
  assert.equal(selected.meta?.providerOriginalsAvailable, false);
  assert.equal(selectAssetFile(selected, files[1]!).meta?.fileRole, undefined);
  assert.equal(assetFiles({ assetFiles: [{ ...files[0], role: 'invented' }] })[0]!.role, undefined);
});

test('a provider file selection carries its observed version to the protected byte route', () => {
  const observed = { ...ref, meta: { ...ref.meta, provider: 'brand' } };
  const selected = selectAssetFile(observed, files[1]!);
  assert.equal(selected.url, `${files[1]!.url}?v=1`);
  assert.equal(selected.id, buildFileAssetId(group, second));
});

test('external drags promise the chosen attachment with its filename and keep thumbnails out of the transfer', () => {
  const base = 'https://workspace.example';
  const provider = { ...ref, meta: { ...ref.meta, provider: 'brand', thumbUrl: '/small.jpg' } };
  function payload(asset: AssetRef) {
    const data = new Map<string, string>();
    writeProviderFileDrag({ setData: (type: string, value: string) => data.set(type, value) } as DataTransfer, asset, base);
    return data;
  }
  const wide = payload(provider);
  assert.equal(wide.get('DownloadURL'), 'image/jpeg:Wide.jpg:' + base + files[0]!.url);
  const square = payload(selectAssetFile(provider, files[1]!));
  assert.equal(square.get('text/uri-list'), base + files[1]!.url);
  assert.equal(square.get('DownloadURL'), 'image/jpeg:Square.jpg:' + base + files[1]!.url);
  assert.ok(square.get('text/html')?.includes(base + files[1]!.url));
  assert.equal(payload({ ...provider, format: 'thumb', url: '/small.jpg' }).size, 0);
  assert.equal(payload({ ...provider, url: '/unresolved.jpg' }).size, 0);
});
