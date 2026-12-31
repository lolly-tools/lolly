// SPDX-License-Identifier: MPL-2.0
//
// 3D is retired into 3D Studio and its community tool directory was removed.
// tool-successors.ts still maps old 3D document values onto 3D Studio, which
// holds a model in a lit scene, a camera that moves, and the model's baked animation.
//
// Run with:
//   node --import ./tests/css-stub.mjs --test tests/three-d-retired.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadTool } from '../engine/src/loader.ts';
import { buildStudioScene } from '../engine/src/studio3d.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { successorHref, THREE_D_SAMPLE_HEIGHT } from '../shells/web/src/lib/tool-successors.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const SKIP = !existsSync(join(COMMUNITY, '3d-studio', 'tool.json')) && 'community pack not mounted';
const load = (id: string) => loadTool(id, (p) => readFile(join(COMMUNITY, p), 'utf8'));

interface Manifest {
  render: { formats: string[] };
  inputs: Array<{ id: string; type: string; default?: unknown; fields?: Array<{ id: string; default?: unknown }> }>;
}

test('3D Studio has every input 3D mapped onto', { skip: SKIP }, async () => {
  const studio = (await load('3d-studio')).manifest as unknown as Manifest;
  for (const id of ['playClip', 'clipIndex', 'duration', 'exposure', 'camera', 'background'])
    assert.ok(studio.inputs.some((input) => input.id === id), `3D Studio has ${id}`);
});

test('the address a default 3D document opens at is one 3D Studio reads back whole', { skip: SKIP }, async () => {
  const studio = await load('3d-studio');
  const href = successorHref('3d', '3d-studio', { background: '#eef1f4', bgColor2: '#30ba78', tint: '#30ba78' });
  assert.ok(href.startsWith('#/tool/3d-studio?'));
  const { values } = parseUrlState(href.split('?')[1]!, studio.manifest as never);
  const read = values as Record<string, unknown>;
  // No carried value was dropped or left as text the studio cannot read.
  assert.equal(typeof read.camera, 'object');
  assert.equal(typeof read.target, 'object');
  assert.equal(read.playClip, true, 'a 3D document played its clip unless told otherwise');
  const scene = buildStudioScene({ version: 1, values: { ...read, modelAsset: { id: 'fixture/model', url: '/model.glb' } } });
  assert.equal(scene.source.kind, 'glb');
  assert.deepEqual(scene.source.clip, { index: 0 });
  assert.equal(scene.stage.output, 'object-shadow', '3D drew on transparency with a contact shadow by default');
  assert.equal(scene.cameraMotion?.kind, 'orbit');
  assert.equal(scene.cameraMotion?.ease, 'linear');
  assert.equal(scene.cameraMotion?.loop, true);
  assert.deepEqual(scene.transform, { rotation: [0, 0, 0], position: [0, 0, 0], scale: 1 });
  // 3D stood 0.8 * size / tan(fov / 2) / zoom from the model: 1.486 model widths at its
  // defaults, which is 4.83 studio units for a model 3.25 across.
  assert.ok(Math.abs(11.3 / scene.camera.zoom - (0.8 * 3.25) / Math.tan((45 * Math.PI) / 360) / 1.3) < 0.01);
  assert.deepEqual([scene.camera.azimuth, scene.camera.elevation, scene.camera.fov], [35, 12, 45]);
});

test('the sample models stand as tall as the mapping says, so the camera aims at their middle', { skip: SKIP }, () => {
  for (const [name, ratio] of Object.entries(THREE_D_SAMPLE_HEIGHT)) {
    // A brand's samples are in its own pack, which a public clone does not hold.
    const file = join(COMMUNITY, '..', 'brands', 'suse', 'catalog', 'assets', 'suse', 'models', `${name}.glb`);
    if (!existsSync(file)) continue;
    const bytes = new Uint8Array(readFileSync(file));
    // The texture needs an image decoder Node does not have; the size is in the manifest.
    const length = new DataView(bytes.buffer).getUint32(12, true);
    const manifest = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as {
      nodes: { rotation?: number[] }[];
      accessors: { type: string; min?: number[]; max?: number[] }[];
    };
    const box = manifest.accessors.find((accessor) => accessor.type === 'VEC3' && accessor.min && accessor.max)!;
    // Every sample is one node holding one turn, so the box's corners turned by it give the size in the world.
    assert.equal(manifest.nodes.length, 1);
    const [qx, qy, qz, qw] = (manifest.nodes[0]!.rotation ?? [0, 0, 0, 1]) as [number, number, number, number];
    const turn = [
      [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)],
      [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)],
      [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)],
    ];
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let corner = 0; corner < 8; corner++) {
      const point = [0, 1, 2].map((axis) => (corner >> axis) & 1 ? box.max![axis]! : box.min![axis]!);
      for (const axis of [0, 1, 2]) {
        const value = turn[axis]![0]! * point[0]! + turn[axis]![1]! * point[1]! + turn[axis]![2]! * point[2]!;
        low[axis] = Math.min(low[axis]!, value);
        high[axis] = Math.max(high[axis]!, value);
      }
    }
    const size = [0, 1, 2].map((axis) => high[axis]! - low[axis]!);
    const tall = size[1]! / Math.max(...size);
    assert.ok(Math.abs(tall - ratio) < 0.0005, `${name}: ${tall.toFixed(4)} measured, ${ratio} in the mapping`);
  }
});
