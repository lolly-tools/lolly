// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { indoors } from './scenery-indoors.ts';
import { Room, bakeLight, moods } from './scenery-interior.ts';
import { isRoom, views } from './scenery-views.ts';
import type { Landscape, Scenery } from './scenery-views.ts';

const paint = { left: 0xcccccc, right: 0xcccccc, floor: 0x888888, ceiling: 0xeeeeee, back: 0xcccccc, front: 0xcccccc };
const sun = new THREE.Vector3(-0.6, 0.6, 0.5).normalize();

/** Average light at a point, from the first coefficient of the baked grid. */
function reader(room: Room, light: Scenery['light']) {
  const { textures, grid } = bakeLight(room, moods(light), sun);
  const data = textures[1]!.image.data as Uint16Array;
  for (const half of data) assert.ok(Number.isFinite(THREE.DataUtils.fromHalfFloat(half)));
  return (x: number, y: number, z: number) => {
    const [i, j, k] = [x, y, z].map((p, n) =>
      Math.floor(((p - room.lo[n]!) / (room.hi[n]! - room.lo[n]!)) * grid[n]!)
    ) as [number, number, number];
    return THREE.DataUtils.fromHalfFloat(data[(i + grid[0] * (j + grid[1] * k)) * 4]!);
  };
}

test('room light falls away from a window, follows the time of day and is blocked by furniture', () => {
  const empty = () => {
    const room = new Room([-4, 0, -6], [4, 3, 6], paint);
    room.windows.push({ axis: 0, at: -4, u: 0, v: 1.6, hu: 2, hv: 1 });
    return room;
  };
  const day = reader(empty(), 'overcast');
  const near = day(-3, 1.5, 0),
    far = day(3, 1.5, -5);
  assert.ok(near > far * 2 && far > 0, `${near} beside the window, ${far} in the far corner`);
  const night = reader(empty(), 'night');
  assert.ok(night(-3, 1.5, 0) < near / 4);
  const screened = empty();
  screened.block(0, 0, 0, 0.3, 2.9, 5.9, 0x222222);
  assert.ok(reader(screened, 'overcast')(3, 1.5, 0) < day(3, 1.5, 0) / 3);
  const lit = empty();
  lit.lamp(1, 2.95, 3, -5, 0.4, 0.4, new THREE.Color(12, 12, 12));
  assert.ok(reader(lit, 'night')(3, 1.5, -5) > night(3, 1.5, -5) * 3);
});

test('each room keeps the camera inside and is the same room for the same variation', (t) => {
  // The view outside paints leaves on a canvas. The room only needs one to exist.
  const pen = new Proxy({}, { get: () => () => pen, set: () => true });
  const page = globalThis as { document?: unknown };
  page.document = { createElement: () => ({ getContext: () => pen }) };
  t.after(() => delete page.document);
  const rooms = (Object.keys(views) as Landscape[]).filter(isRoom);
  assert.deepEqual(rooms, ['data-centre', 'server-room', 'office', 'boardroom']);
  for (const landscape of rooms) {
    const build = (seed: number) => {
      const scene = new THREE.Scene();
      const view = indoors(
        scene,
        { landscape, light: 'day', seed } as Scenery,
        { sun, phase: { value: 0 }, mirror: new THREE.Matrix4(), reflection: new THREE.WebGLRenderTarget(8, 8) }
      );
      const bounds = new THREE.Box3().setFromObject(view.floor);
      const points = scene.children.map((child) =>
        child instanceof THREE.Mesh ? [...(child.geometry.getAttribute('position').array as Float32Array).slice(0, 9000)] : []
      );
      return { view, bounds, points };
    };
    const { view, bounds, points } = build(12);
    for (const [range, start, axis] of [
      [view.x, view.start[0], 'x'],
      [view.z, view.start[1], 'z'],
    ] as const) {
      assert.ok(range[0] <= start && start <= range[1], `${landscape} starts inside its own limits`);
      assert.ok(range[0] > bounds.min[axis] && range[1] < bounds.max[axis], `${landscape} stays off the walls`);
    }
    assert.ok(views[landscape][0] < view.top);
    assert.deepEqual(build(12).points, points);
    view.dispose();
  }
});
