// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { projectImageCardHtml, userCardThumb } from './picker-thumbnails.ts';
import { replaceFailedTileImg } from '../folder-tiles.ts';

const baseActions = {
  upscaleButton: () => '',
  matteButton: () => '',
  vidMatteButton: () => '',
  formatBadge: (ref: AssetRef) => ref.format ? `<span>${ref.format}</span>` : '',
};

test('userCardThumb never falls through to <img> for fonts, PDFs, AI, or converted vectors', () => {
  const font: AssetRef = { source: 'user', id: 'u/font', type: 'font', format: 'woff2', url: '/f.woff2', meta: { name: 'Inter', family: 'Inter' } };
  const fontHtml = userCardThumb(font);
  assert.doesNotMatch(fontHtml, /<img\b/);
  assert.match(fontHtml, /font-thumb/);

  const pdf: AssetRef = { source: 'user', id: 'u/doc', type: 'data', format: 'pdf', url: '/d.pdf', meta: { name: 'Brief.pdf' } };
  const pdfHtml = userCardThumb(pdf);
  assert.doesNotMatch(pdfHtml, /<img\b/);
  assert.match(pdfHtml, /data-pdf-thumb="u\/doc"/);

  const ai: AssetRef = { source: 'user', id: 'u/art', type: 'vector', format: 'ai', url: '/a.ai', meta: { name: 'Logo.ai' } };
  const aiHtml = userCardThumb(ai);
  assert.doesNotMatch(aiHtml, /<img\b/);
  assert.match(aiHtml, /data-pdf-thumb="u\/art"/);

  for (const format of ['eps', 'ps', 'emf', 'wmf']) {
    const ref: AssetRef = { source: 'user', id: `u/${format}`, type: 'vector', format, url: `/f.${format}`, meta: { name: `art.${format}` } };
    const html = userCardThumb(ref);
    assert.doesNotMatch(html, /<img\b/, `${format} must not render an <img>`);
    assert.match(html, new RegExp(`asset-picker-thumb-stub[^>]*>${format.toUpperCase()}<`));
  }

  const withThumb: AssetRef = { ...pdf, meta: { name: 'Brief.pdf', thumbUrl: '/brief.png' } };
  assert.match(userCardThumb(withThumb), /<img class="asset-picker-thumb" src="\/brief\.png"/);
});

test('projectImageCardHtml renders stubs instead of broken <img> for non-image asset types', () => {
  const cases: Array<[AssetRef, RegExp]> = [
    [{ source: 'user', id: 'p/font', type: 'font', format: 'ttf', url: '/a.ttf', meta: { name: 'Sans' } }, /font-thumb/],
    [{ source: 'user', id: 'p/pdf', type: 'data', format: 'pdf', url: '/a.pdf', meta: { name: 'Doc.pdf' } }, /data-pdf-thumb="p\/pdf"/],
    [{ source: 'user', id: 'p/eps', type: 'vector', format: 'eps', url: '/a.eps', meta: { name: 'Art.eps' } }, />EPS</],
    [{ source: 'user', id: 'p/txt', type: 'text', format: 'md', url: '/a.md', meta: { name: 'Note.md' } }, /data-text-thumb="p\/txt"/],
    [{ source: 'user', id: 'p/csv', type: 'data', format: 'csv', url: '/a.csv', meta: { name: 'Data.csv' } }, /asset-picker-thumb-stub/],
    [{ source: 'user', id: 'p/glb', type: 'model', format: 'glb', url: '/a.glb', meta: { name: 'Box.glb' } }, /asset-picker-thumb-stub/],
    [{ source: 'user', id: 'p/lut', type: 'lut', format: 'cube', url: '/a.cube', meta: { name: 'Look.cube' } }, /asset-picker-thumb-stub/],
    [{ source: 'user', id: 'p/hdr', type: 'data', format: 'hdr', url: '/a.hdr', meta: { name: 'Sky.hdr' } }, /asset-picker-thumb-stub/],
  ];
  for (const [ref, pattern] of cases) {
    const html = projectImageCardHtml(ref, baseActions);
    assert.doesNotMatch(html, /<img\b/, `${ref.id} must not render an <img>`);
    assert.match(html, pattern, `${ref.id} expected ${pattern}`);
  }
});

test('replaceFailedTileImg swaps failed tile-cover and folder-cell images to empty spans', () => {
  const dom = new JSDOM('<body><img class="tile-cover" src="/bad.png"><img class="folder-cell" src="/bad2.png"><img class="tile-cover" src="/a.svg" data-thumb-fallback="/a.png"><img class="other" src="/x.png"></body>');
  const doc = dom.window.document;
  const imgs = Array.from(doc.querySelectorAll('img'));

  assert.equal(replaceFailedTileImg(imgs[0]!), true);
  assert.equal(replaceFailedTileImg(imgs[1]!), true);
  assert.equal(replaceFailedTileImg(imgs[2]!), false, 'image with data-thumb-fallback waits for fallback swap');
  assert.equal(replaceFailedTileImg(imgs[3]!), false, 'unrelated images are untouched');

  assert.ok(doc.querySelector('span.tile-cover.tile-cover--empty'));
  assert.ok(doc.querySelector('span.folder-cell.folder-cell--empty'));
});
