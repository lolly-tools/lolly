// SPDX-License-Identifier: MPL-2.0

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESIGN_DOCUMENT_VERSION, DESIGN_LAYER_KINDS, inspectDesignV1 } from '../src/design-v1.ts';

test('Design inspection accepts persisted webcam markers and posters without live state', () => {
  const rows = [
    { id: 'live', kind: 'webcam', x: 0, y: 0, w: 640, h: 360, image: '' },
    {
      id: 'poster', kind: 'webcam', x: 640, y: 0, w: 640, h: 360,
      image: 'data:image/png;base64,cG9zdGVy',
    },
  ];
  const saved = JSON.stringify(rows);
  Object.defineProperty(rows[0], 'stream', {
    get() { throw new Error('Inspection must not access local camera hardware state'); },
  });
  const report = inspectDesignV1(rows);
  assert.equal(report.valid, true);
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.layers.map((layer) => layer.kind), ['webcam', 'webcam']);
  assert.equal(report.layers[0]!.assetId, undefined);
  assert.equal(report.layers[1]!.assetId, rows[1]!.image);
  assert.equal(report.summary.timedLayers, 0);
  assert.equal(JSON.stringify(rows), saved);
  assert.ok(report.layers.every((layer) => !('stream' in layer)));
  assert.deepEqual([...DESIGN_LAYER_KINDS], [
    'box', 'text', 'image', 'path', 'audio', 'camera', 'frame', '3d', 'web', 'webcam', 'group', 'chart',
  ]);
});

test('Design inspection exposes ordered artboards, layers and timing', () => {
  const report = inspectDesignV1([
    { id: 'page-2', kind: 'frame', name: 'Second', order: 2, x: 1200, y: 0, w: 1000, h: 800 },
    { id: 'page-1', kind: 'frame', name: 'First', order: 1, x: 0, y: 0, w: 1000, h: 800 },
    {
      id: 'headline',
      kind: 'text',
      frame: 'page-1',
      x: 80,
      y: 100,
      w: 840,
      h: 160,
      text: 'Hello',
      start: 1,
      dur: 2,
    },
    {
      id: 'photo',
      kind: 'image',
      frame: 'page-2',
      x: 1280,
      y: 100,
      w: 840,
      h: 600,
      image: 'catalog/photo',
    },
  ]);

  assert.equal(report.version, DESIGN_DOCUMENT_VERSION);
  assert.equal(report.valid, true);
  assert.deepEqual(
    report.artboards.map((item) => item.id),
    ['page-1', 'page-2']
  );
  assert.deepEqual(report.artboards[0]!.childLayerIds, ['headline']);
  assert.equal(report.layers.find((item) => item.id === 'headline')!.timing!.end, 3);
  assert.equal(report.layers.find((item) => item.id === 'photo')!.assetId, 'catalog/photo');
  assert.deepEqual(report.summary, {
    artboards: 2,
    layers: 2,
    hiddenLayers: 0,
    timedLayers: 1,
    duration: 3,
    errors: 0,
    warnings: 0,
  });
  assert.deepEqual(report.requiresMount, ['text-overflow', 'computed-contrast', 'resolved-fonts']);
});

test('Design inspection reports structural errors and actionable warnings', () => {
  const report = inspectDesignV1([
    { id: 'page', kind: 'frame', x: 0, y: 0, w: 100, h: 100 },
    { id: 'copy', kind: 'text', frame: 'missing', x: 0, y: 0, w: 0, h: 20, text: '' },
    { id: 'copy', kind: 'mystery', x: 0, y: 0, w: 20, h: 20 },
    { id: 'outside', kind: 'image', frame: 'page', x: 90, y: 90, w: 40, h: 40 },
  ]);

  assert.equal(report.valid, false);
  const ids = new Set(report.findings.map((item) => item.id));
  for (const id of [
    'design.layer.id-duplicate',
    'design.layer.kind-unknown',
    'design.layer.dimension-invalid',
    'design.layer.artboard-missing',
    'design.layer.outside-artboard',
    'design.text.empty',
    'design.image.empty',
    'design.artboard.unnamed',
  ])
    assert.ok(ids.has(id as never), `missing ${id}`);
  assert.equal(report.summary.errors, 4);
  assert.ok(report.summary.warnings >= 4);
});

test('A composed text box is not reported as empty: its words live in its story', () => {
  const report = inspectDesignV1([
    { id: 'page', kind: 'frame', name: 'Page', x: 0, y: 0, w: 100, h: 100 },
    { id: 'body', kind: 'text', frame: 'page', x: 0, y: 0, w: 100, h: 50, text: '', textStory: 'story-1' },
    { id: 'plain', kind: 'text', frame: 'page', x: 0, y: 50, w: 100, h: 50, text: '' },
  ]);
  const empty = report.findings.filter((item) => item.id === 'design.text.empty');
  assert.deepEqual(empty.map((item) => (item as { layerId?: string }).layerId ?? item.path), ['plain']);
});

test('Design inspection fails honestly when boxes is not an array', () => {
  const report = inspectDesignV1({});
  assert.equal(report.valid, false);
  assert.equal(report.findings[0]!.id, 'design.boxes.invalid');
  assert.equal(report.layers.length, 0);
});


test('Design inspection accepts numeric block values restored from a URL', () => {
  const numeric = { id: 'clip', kind: 'text', x: 10, y: 20, w: 640, h: 360, start: 2, dur: 3 };
  const strings = Object.fromEntries(Object.entries(numeric).map(([k, v]) => [k, typeof v === 'number' ? String(v) : v]));
  assert.deepEqual(inspectDesignV1([strings]), inspectDesignV1([numeric]));
  assert.equal(inspectDesignV1([{ ...strings, w: '640px' }]).valid, false);
});

test('Design inspection accepts stable group records without changing source ownership', () => {
  const rows = [{id:'g',kind:'group',pageId:'first',x:0,y:0,w:100,h:40}, {id:'child',kind:'box',group:'g',pageId:'first',x:0,y:0,w:100,h:40}];
  const before = structuredClone(rows);
  const report = inspectDesignV1(rows);
  assert.equal(report.valid,true);
  assert.deepEqual(report.findings,[]);
  assert.equal(report.layers[0]!.kind,'group');
  assert.deepEqual(rows,before);
});

test('an opacity written as a fraction is found, because the scale is 0 to 100', () => {
  const rows = [
    { id: 'art', kind: 'frame', name: 'Card', x: 0, y: 0, w: 400, h: 300 },
    { id: 'faint', kind: 'box', frame: 'art', x: 10, y: 10, w: 100, h: 100, opacity: 0.45 },
    { id: 'text', kind: 'box', frame: 'art', x: 120, y: 10, w: 100, h: 100, opacity: '0.5' },
    { id: 'clear', kind: 'box', frame: 'art', x: 10, y: 120, w: 100, h: 100, opacity: 0 },
    { id: 'one', kind: 'box', frame: 'art', x: 120, y: 120, w: 100, h: 100, opacity: 1 },
    { id: 'half', kind: 'box', frame: 'art', x: 230, y: 10, w: 100, h: 100, opacity: 50 },
    { id: 'plain', kind: 'box', frame: 'art', x: 230, y: 120, w: 100, h: 100 },
  ];
  const found = inspectDesignV1(rows).findings.filter((finding) => finding.id === 'design.layer.opacity-fraction');
  assert.deepEqual(found.map((finding) => [finding.layerId, finding.path, finding.severity]), [
    ['faint', '/boxes/1/opacity', 'warn'],
    ['text', '/boxes/2/opacity', 'warn'],
  ]);
  assert.equal(found[0]!.message, 'Opacity 0.45 is under 1 percent, so the layer draws almost nothing. Opacity runs from 0 to 100: write 45 for 45 percent.');
});
