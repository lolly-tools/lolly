// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 380 M8 tests: pure engine PSD-to-Design mapper (`engine/src/design-map-psd.ts`),
 * PSD type-layer text extraction for Unpack, and `lolly import template.psd --output --media`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mapPsdToDesign, psdTextPage, psdRunsToMarkup } from '../engine/src/design-map-psd.ts';
import { writePsd } from '../engine/src/psd-write.ts';
import type { LayeredRasterDoc, RasterLayer } from '../engine/src/raster-layers.ts';
import { designInputShape } from '../packages/node-shell/src/design-lolly.ts';
import { importCli } from '../shells/cli/src/import-design.ts';

function solidPixels(w: number, h: number, rgba: [number, number, number, number]): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    out[i * 4] = rgba[0];
    out[i * 4 + 1] = rgba[1];
    out[i * 4 + 2] = rgba[2];
    out[i * 4 + 3] = rgba[3];
  }
  return out;
}

function makeLayer(overrides: Partial<RasterLayer>): RasterLayer {
  return {
    name: 'Layer',
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    opacity: 1,
    visible: true,
    blend: 'normal',
    blendRaw: 'norm',
    blendLossy: false,
    isGroup: false,
    groupPath: [],
    clipped: false,
    pixels: new Uint8Array(0),
    ...overrides,
  };
}

test('mapPsdToDesign emits live text, shapes, paths, fills, clipping, and placeholder-keyed pictures', () => {
  const doc: LayeredRasterDoc = {
    format: 'psd',
    depth: 8,
    colorMode: 'rgb',
    warnings: [],
    width: 800,
    height: 600,
    layers: [
      makeLayer({
        name: 'Backdrop',
        psd: { fill: '#f4f6f8', notes: [] },
      }),
      makeLayer({
        name: 'Badge',
        psd: {
          shape: {
            kind: 'ellipse',
            box: { x: 40, y: 40, w: 120, h: 120 },
            radius: 0,
            fill: '#0d9488',
            stroke: { color: '#111827', width: 4, align: 'center', cap: 'round', join: 'round', dash: [6, 4] },
          },
          notes: [],
        },
      }),
      makeLayer({
        name: 'Hero Photo',
        x: 40,
        y: 40,
        width: 120,
        height: 120,
        clipped: true,
        pixels: solidPixels(120, 120, [30, 96, 145, 255]),
      }),
      makeLayer({
        name: 'Headline',
        psd: {
          text: {
            text: 'Northwind Launch',
            box: { x: 200, y: 80, w: 480, h: 64 },
            rotation: 0,
            size: 42,
            family: 'Harbour Sans',
            postScriptName: 'HarbourSans-Bold',
            italic: false,
            paragraph: false,
            weight: 700,
            align: 'left',
            lineHeight: 1.2,
            tracking: 0,
            color: '#111827',
            runs: [
              { text: 'Northwind ', family: 'Harbour Sans', size: 42, weight: 700, italic: false, color: '#111827', underline: false, strike: false },
              { text: 'Launch', family: 'Harbour Sans', size: 42, weight: 700, italic: true, color: '#0d9488', underline: false, strike: false },
            ],
          },
          notes: [],
        },
      }),
      makeLayer({
        name: 'Hidden Scratch',
        visible: false,
        pixels: solidPixels(20, 20, [255, 0, 0, 255]),
      }),
    ],
  };

  const result = mapPsdToDesign(doc, { imageRef: () => 'photo:abc123def456' });
  assert.equal(result.width, 800);
  assert.equal(result.height, 600);
  assert.equal(result.boxes.length, 4, 'hidden layer omitted, 4 visible layers mapped');

  const [bg, badge, photo, headline] = result.boxes;
  assert.equal(bg!.kind, 'box');
  assert.equal(bg!.bg, '#f4f6f8');
  assert.equal(badge!.shape, 'ellipse');
  assert.equal(badge!.strokeCap, 'round');
  assert.equal(badge!.strokeDash, 'dashed');
  assert.equal(photo!.kind, 'image');
  assert.equal(photo!.image, 'photo:abc123def456');
  assert.equal(photo!.clip, badge!.id, 'clipped picture links to the ellipse below');
  assert.equal(headline!.kind, 'text');
  assert.equal(headline!.text, 'Northwind {#0d9488|*Launch*}');
  assert.equal(result.images.length, 1);
  assert.equal(result.report.length, 0, 'clipping to an ellipse produces no approximation note');
});

test('psdTextPage returns visible type layers sorted top-to-bottom', () => {
  const doc: LayeredRasterDoc = {
    format: 'psd',
    depth: 8,
    colorMode: 'rgb',
    warnings: [],
    width: 600,
    height: 400,
    layers: [
      makeLayer({
        name: 'Footer',
        psd: {
          text: {
            text: 'Harbour Shire Council',
            box: { x: 40, y: 320, w: 300, h: 24 },
            rotation: 0, size: 14, family: 'Harbour Sans', postScriptName: 'HarbourSans-Regular', italic: false, paragraph: false, weight: 400,
            align: 'left', lineHeight: 1.4, tracking: 0, color: '#333333', runs: [],
          },
          notes: [],
        },
      }),
      makeLayer({
        name: 'Title',
        psd: {
          text: {
            text: 'Annual Report',
            box: { x: 40, y: 40, w: 400, h: 56 },
            rotation: 0, size: 38, family: 'Harbour Sans', postScriptName: 'HarbourSans-Bold', italic: false, paragraph: false, weight: 700,
            align: 'left', lineHeight: 1.1, tracking: 0, color: '#111111', runs: [],
          },
          notes: [],
        },
      }),
    ],
  };

  const page = psdTextPage(doc);
  assert.equal(page.blocks.length, 2);
  assert.equal(page.blocks[0]!.kind, 'heading');
  assert.equal(page.blocks[0]!.text, 'Annual Report');
  assert.equal(page.blocks[1]!.kind, 'paragraph');
  assert.equal(page.blocks[1]!.text, 'Harbour Shire Council');
});

test('psdRunsToMarkup escapes asterisks and preserves weight/underline/strike', () => {
  const out = psdRunsToMarkup(
    [
      { text: '5 * 3 ', weight: 400, italic: false, color: '#000000', underline: false, strike: false },
      { text: 'bold', weight: 700, italic: false, color: '#000000', underline: true, strike: false },
    ],
    { weight: 400, color: '#000000' },
  );
  assert.equal(out, '5 \\* 3 {w700 u|bold}');
});

test('lolly import template.psd --output=design.json --media=<dir> writes packageable Design JSON and PNGs', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-psd-import-'));
  try {
    const psdBytes = writePsd({
      width: 160,
      height: 120,
      layers: [
        { name: 'Hero', x: 10, y: 10, width: 40, height: 30, opacity: 1, visible: true, blend: 'normal', pixels: solidPixels(40, 30, [13, 148, 136, 255]) },
      ],
    });
    const psdPath = join(dir, 'template.psd');
    const outPath = join(dir, 'design.json');
    const mediaDir = join(dir, 'media');
    await (await import('node:fs/promises')).writeFile(psdPath, psdBytes);

    await importCli([psdPath], { output: outPath, media: mediaDir }, false);

    const parsed = JSON.parse(await readFile(outPath, 'utf8')) as {
      width: number;
      height: number;
      background: string;
      boxes: Array<Record<string, unknown>>;
    };
    assert.equal(parsed.width, 160);
    assert.equal(parsed.height, 120);
    assert.equal(parsed.boxes.length, 1);
    const imgKey = String(parsed.boxes[0]!.image ?? '');
    assert.match(imgKey, /^photo:[0-9a-f]{12}$/, 'raster layer receives photo:<sha12> placeholder key');
    assert.ok(designInputShape(parsed), 'written design.json matches designInputShape for lolly package');

    const { readdir } = await import('node:fs/promises');
    const mediaFiles = await readdir(mediaDir);
    assert.equal(mediaFiles.length, 1);
    assert.match(mediaFiles[0]!, /^[0-9a-f]{64}\.png$/);
    assert.ok(mediaFiles[0]!.startsWith(imgKey.slice('photo:'.length)));
    assert.ok((await stat(join(mediaDir, mediaFiles[0]!))).size > 8);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
