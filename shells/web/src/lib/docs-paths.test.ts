// SPDX-License-Identifier: MPL-2.0
/**
 * Page addresses under /info, for the guides and for the pages the docs build generates.
 * Before this, the docs searches and the in-app reader asked for /info/formats/svg.html,
 * which does not exist: the page is /info/formats/svg/index.html.
 *
 * Run directly: node --test shells/web/src/lib/docs-paths.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docsPageAddress, docsPageFile, isDocsFolder } from './docs-paths.ts';
import { toReaderHref } from './docs-nav.ts';

test('a guide is a file; a generated page is a folder; a hub is its folder index', () => {
  const cases = [
    ['index', 'index.html', 'index.html'],
    ['create/using', 'create/using.html', 'create/using.html'],
    ['operate/index', 'operate/index.html', 'operate/index.html'],
    ['formats/svg', 'formats/svg/index.html', 'formats/svg/'],
    ['convert/heic-to-jpg', 'convert/heic-to-jpg/index.html', 'convert/heic-to-jpg/'],
    ['music/jazz', 'music/jazz/index.html', 'music/jazz/'],
    ['music/index', 'music/index.html', 'music/'],
    // A page called formats is a guide (an old address of create/formats).
    ['formats', 'formats.html', 'formats.html'],
  ] as const;
  for (const [path, file, address] of cases) {
    assert.equal(docsPageFile(path), file, path);
    assert.equal(docsPageAddress(path), address, path);
  }
});

test('a folder name is never read as a language', () => {
  for (const folder of ['start', 'create', 'trust', 'formats', 'convert', 'music']) assert.ok(isDocsFolder(folder), folder);
  for (const lang of ['de', 'ja', 'ar']) assert.ok(!isDocsFolder(lang), lang);
});

test('a link to a generated page opens in the reader', () => {
  assert.equal(toReaderHref('/info/formats/svg/'), '#/docs/formats/svg');
  assert.equal(toReaderHref('/info/de/convert/heic-to-jpg/'), '#/docs/convert/heic-to-jpg');
  assert.equal(toReaderHref('/info/music/'), '#/docs/music/index');
  assert.equal(toReaderHref('/info/formats/#print'), '#/docs/formats/index?h=print');
  assert.equal(toReaderHref('/info/create/using.html#saving'), '#/docs/create/using?h=saving');
  assert.equal(toReaderHref('/info/shots/'), null);
  assert.equal(toReaderHref('/info/music/samples/jazz.m4a'), null);
});
