// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';
import type { StudioCapture } from './capture.ts';
import { sceneryRandom } from './scenery-batch.ts';
import { seabed } from './scenery-sea.ts';
import { buildLand } from './scenery-land.ts';
import { views, isHighland, isBrisbane, isHarbour, isUnderwater } from './scenery-views.ts';
import { atmosphere } from './scenery-sky.ts';

type Settings = NonNullable<StudioSceneV1['scenery']>;
const rad = Math.PI / 180;

/** A generated world is retained across camera gestures and export frames. */
export class StudioScenery {
  private readonly scene = new THREE.Scene();
  private readonly air;
  private readonly height;
  private readonly density?: { value: number };
  private readonly sun: THREE.DirectionalLight;
  readonly triangles: number;
  readonly key: string;

  static keyFor(s: Settings) {
    return JSON.stringify([s.landscape, s.light, s.seed, s.relief, s.shading === 'illustrated']);
  }

  constructor(s: Settings) {
    this.key = StudioScenery.keyFor(s);
    const natural = s.shading !== 'illustrated';
    this.air = atmosphere(s.light, s.seed, s.landscape, natural, s.relief);
    const alpine = isHighland(s.landscape);
    const day = s.light === 'day',
      blue = s.light === 'blue';
    this.scene.add(this.air.sky);
    if (this.air.banks) this.scene.add(this.air.banks.clouds);
    if (views[s.landscape][2]) this.scene.add(this.air.water);
    this.scene.add(
      new THREE.HemisphereLight(
        blue ? 0x91a2ff : alpine ? 0x9bc4ff : 0xe0f4ff,
        blue ? 0x292653 : alpine ? 0x42526d : 0xb98a68,
        blue ? 0.69 : alpine ? (day ? 1.62 : 1.13) : day ? 1.85 : 1.26
      )
    );
    const light = new THREE.DirectionalLight(
      day ? 0xfff8e1 : blue ? 0xf99acc : 0xffc071,
      blue ? 1.46 : day ? 3.45 : 4.3
    );
    this.sun = light;
    light.position.set(-24, day ? 59 : 23, -36);
    if (natural || isBrisbane(s.landscape)) {
      light.position.copy(this.air.sun).multiplyScalar(58);
      light.shadow.radius = 2.1;
      light.intensity =
        isBrisbane(s.landscape) && !blue ? (day ? 3.15 : 3.8) : blue ? 1.6 : day ? 3.95 : 6.3;
    }
    this.scene.add(light);
    // Centre the shadow volume between the trees and the distant ridge.
    // A camera centred at the origin left the peaks outside the map.
    if (alpine) {
      light.target.position.z = -34;
      this.scene.add(light.target);
      light.position.setLength(124).add(light.target.position);
    }
    const extent = alpine ? 76 : 32;
    light.castShadow = s.landscape !== 'aerial';
    Object.assign(light.shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: 0.5,
      far: alpine ? 266 : 155,
    });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.mapSize.setScalar(alpine ? 2048 : 1536);
    light.shadow.bias = alpine ? -0.00014 : -0.00035;
    light.shadow.normalBias = alpine ? 0.087 : 0.037;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    if (isUnderwater(s.landscape)) {
      const water = seabed(this.scene, s, this.air.sky, this.air.phase, sceneryRandom(s.seed));
      this.height = water.height;
      this.density = water.density;
    } else this.height = buildLand(this.scene, s, this.air.phase);
    this.triangles = this.scene.children.reduce(
      (n, obj) => n + (obj instanceof THREE.Mesh ? (obj.geometry.index?.count ?? 0) / 3 : 0),
      0
    );
  }

  draw(
    output: StudioCapture,
    recipe: StudioSceneV1,
    width: number,
    height: number,
    quality: 'preview' | 'clip' | 'export',
    time: number
  ) {
    const s = recipe.scenery!,
      view = recipe.camera;
    const { water, horizon, reflection, mirror, phase } = this.air;
    const t = s.move === 'still' || !Number.isFinite(time) ? 0 : Math.PI * 2 * (time % 1);
    phase.value = t;
    if (this.air.banks) this.air.banks.density.value = Math.min(1.32, 1.14 * s.haze);
    this.air.spectrum?.update(t, s.haze);
    if (this.density) this.density.value = 0.039 + 0.087 * s.haze;
    // Keep the scene clock running even when the camera is locked.
    // Zero travel also removes the rise and roll at the waterline.
    const travel = s.move === 'fixed' ? 0 : s.travel;
    const glide = s.move === 'glide' ? (1 - Math.cos(t)) * 0.5 * travel : 0;
    const sweep = s.move === 'sweep' ? Math.sin(t) * travel : 0;
    const kind = s.landscape;
    const [y, pitch, , distance = 5] = views[kind];
    // Offset the two halves of a dolly into a narrow ellipse. Every term
    // depends on clip time, including the rise and roll of the ocean camera.
    const drift = s.move === 'glide' ? Math.sin(t) * travel : 0;
    const bob = kind === 'swell' ? travel * Math.sin(t * 2) : 0;
    const yaw = view.azimuth * rad - sweep * 0.11 - drift * 0.022;
    const tilt =
      THREE.MathUtils.clamp(
        view.elevation + pitch + bob * 1.45,
        -74,
        kind === 'aerial' ? 89.9 : 83
      ) * rad;
    const camera = new THREE.PerspectiveCamera(
      THREE.MathUtils.clamp(view.fov / view.zoom, 12, 100),
      width / height,
      0.08,
      kind === 'aerial' ? 2600 : 650
    );
    const x =
      view.target[0] +
      (sweep * 2.6 + drift * 0.48) * (isUnderwater(kind) ? 0.48 : kind === 'aerial' ? 6 : 1) +
      (kind === 'road' ? -0.85 : kind === 'jungle' ? -2.36 : 0);
    const z = 10 - distance * glide - view.target[2];
    const eye = Math.max(
      0.58,
      this.height(x, -z) + 0.75,
      y + (view.target[1] - 1.6) + glide * (kind === 'stuart' ? 0.13 : 0.8) + bob * 0.31
    );
    camera.position.set(x, eye, z);
    camera.lookAt(
      x + Math.sin(yaw) * Math.cos(tilt),
      eye - Math.sin(tilt),
      z - Math.cos(yaw) * Math.cos(tilt)
    );
    if (kind === 'swell') camera.rotateZ(Math.sin(t) * travel * 0.035);
    camera.updateMatrixWorld();
    const fogColor = horizon.clone().lerp(new THREE.Color(0x729dc0), 0.58);
    this.scene.fog = new THREE.FogExp2(
      fogColor,
      kind === 'main-beach'
        ? 0.0016 + s.haze * 0.012
        : isHighland(kind)
          ? 0.0011 + s.haze * 0.01
          : isBrisbane(kind) || isHarbour(kind)
            ? 0.0013 + s.haze * 0.012
            : (kind === 'jungle' ? 0.014 : kind === 'everglades' ? 0.008 : 0.004) + s.haze * 0.021
    );
    if (water.parent && kind !== 'swell' && kind !== 'aerial') {
      // One bounded planar reflection per frame. Reproject the same world
      // points through a second camera so both shores stay attached.
      const flipped = camera.clone(),
        dir = camera.getWorldDirection(new THREE.Vector3());
      flipped.position.y = -eye;
      dir.y *= -1;
      flipped.lookAt(flipped.position.clone().add(dir));
      flipped.updateMatrixWorld();
      mirror.multiplyMatrices(flipped.projectionMatrix, flipped.matrixWorldInverse);
      const scale = Math.min(0.75, 1280 / Math.max(width, height));
      reflection.setSize(
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale))
      );
      water.visible = false;
      const renderer = output.renderer;
      const previous = renderer.getRenderTarget(),
        planes = renderer.clippingPlanes;
      renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
      try {
        renderer.setRenderTarget(reflection);
        renderer.clear();
        renderer.render(this.scene, flipped);
      } finally {
        renderer.clippingPlanes = planes;
        renderer.setRenderTarget(previous);
        water.visible = true;
      }
    }

    // The shared capture buffer already provides 4x MSAA. A still adds
    // subpixel samples to keep rails and foliage legible at small sizes.
    const count = quality === 'export' ? 4 : 1;
    output.render(
      this.scene,
      camera,
      width,
      height,
      count,
      recipe.exposure,
      (i) => {
        if (count > 1)
          camera.setViewOffset(
            width,
            height,
            (i % 2) * 0.5 - 0.25,
            Math.floor(i / 2) * 0.5 - 0.25,
            width,
            height
          );
      },
      s.light === 'day' ? 0 : 0.075,
      s
    );
  }

  dispose() {
    this.air.reflection.dispose();
    this.sun.shadow.dispose();
    this.air.spectrum?.dispose();
    this.scene.add(this.air.water);
    const materials = new Set<THREE.Material>();
    this.scene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        materials.add(node.material);
      }
    });
    for (const material of materials) {
      if (material instanceof THREE.MeshLambertMaterial) material.map?.dispose();
      material.dispose();
    }
    this.scene.clear();
  }
}
