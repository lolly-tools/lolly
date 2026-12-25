// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { thumbHtml } from './thumbs.ts';
import type { CatCtx } from './context.ts';

const fakeCat = { palette: [] } as unknown as CatCtx;

test('thumbHtml routes PDF and Illustrator .ai files to data-pdf-thumb on grid tiles', () => {
  const cases: AssetRef[] = [
    { source: 'user', id: 'u/pdf', type: 'data', format: 'pdf', url: '/doc.pdf', meta: { name: 'Doc.pdf' } },
    { source: 'user', id: 'u/ai-data', type: 'data', format: 'ai', url: '/art.ai', meta: { name: 'Art.ai' } },
    { source: 'user', id: 'u/ai-meta', type: 'data', format: '', url: '/art2.ai', meta: { name: 'Art2.ai' } },
    { source: 'user', id: 'u/ai-vec', type: 'vector', format: 'ai', url: '/vec.ai', meta: { name: 'Vec.ai' } },
  ];
  for (const ref of cases) {
    const html = thumbHtml(fakeCat, ref, true, false);
    assert.doesNotMatch(html, /<img\b/, `${ref.id} must not render an <img>`);
    assert.match(html, new RegExp(`data-pdf-thumb="${ref.id}"`));
  }
});

test('thumbHtml avoids passing raw .svgz bytes to <img> on grid tiles', () => {
  const svgz: AssetRef = { source: 'user', id: 'u/svgz', type: 'vector', format: 'svgz', url: '/icon.svgz', meta: { name: 'Icon.svgz' } };
  const html = thumbHtml(fakeCat, svgz, true, false);
  assert.doesNotMatch(html, /<img\b/);
  assert.match(html, /data-svgz-thumb="u\/svgz"/);

  const svgzThumb: AssetRef = { ...svgz, meta: { name: 'Icon.svgz', thumbUrl: '/icon.png' } };
  assert.match(thumbHtml(fakeCat, svgzThumb, true, false), /<img class="cat-thumb" src="\/icon\.png"/);
});

test('thumbHtml renders sunburst stub and details preview slot for radiance data assets', () => {
  const hdr: AssetRef = { source: 'user', id: 'u/hdr', type: 'data', format: 'hdr', url: '/sky.hdr', meta: { name: 'Sky.hdr' } };
  const grid = thumbHtml(fakeCat, hdr, true, false);
  assert.doesNotMatch(grid, /<img\b/);
  assert.doesNotMatch(grid, /data-radiance-preview/);
  assert.match(grid, /cat-thumb-stub/);

  const detail = thumbHtml(fakeCat, hdr, false, true);
  assert.match(detail, /data-radiance-preview="u\/hdr"/);
});
