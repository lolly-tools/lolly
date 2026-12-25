// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';
import type { StudioCapture } from './capture.ts';
import { buildLand } from './scenery-land.ts';
import { atmosphere } from './scenery-sky.ts';

type Settings = NonNullable<StudioSceneV1['scenery']>;
const rad = Math.PI / 180;

/** A generated world is retained across camera gestures and export frames. */
export class StudioScenery {
  private readonly scene = new THREE.Scene();
  private readonly air;
  private readonly height;
  private readonly sun: THREE.DirectionalLight;
  readonly triangles: number;
  readonly key: string;

  static keyFor(s: Settings) {
    return JSON.stringify([s.landscape, s.light, s.seed, s.relief, s.shading === 'illustrated']);
  }

  constructor(s: Settings) {
    this.key = StudioScenery.keyFor(s);
    const natural = s.shading !== 'illustrated';
    this.air = atmosphere(s.light, s.seed, s.landscape, natural);
    const day = s.light === 'day',
      blue = s.light === 'blue';
    this.scene.add(this.air.sky);
    if (s.landscape !== 'country' && s.landscape !== 'road') this.scene.add(this.air.water);
    this.scene.add(
      new THREE.HemisphereLight(
        blue ? 0x91a2ff : 0xe0f4ff,
        blue ? 0x292653 : 0xb98a68,
        blue ? 0.69 : day ? 1.85 : 1.26
      )
    );
    const light = new THREE.DirectionalLight(
      day ? 0xfff8e1 : blue ? 0xf99acc : 0xffc071,
      blue ? 1.46 : day ? 3.45 : 4.3
    );
    this.sun = light;
    light.position.set(-24, day ? 59 : 23, -36);
    if (natural || s.landscape === 'city') {
      light.position.copy(this.air.sun).multiplyScalar(58);
      light.shadow.radius = 2.1;
      light.intensity =
        s.landscape === 'city' && !blue ? (day ? 3.15 : 3.8) : blue ? 1.6 : day ? 3.95 : 6.3;
    }
    this.scene.add(light);
    light.castShadow = true;
    Object.assign(light.shadow.camera, {
      left: -32,
      right: 32,
      top: 32,
      bottom: -32,
      near: 0.5,
      far: 155,
    });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.mapSize.set(1536, 1536);
    light.shadow.bias = -0.00035;
    light.shadow.normalBias = 0.037;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    this.height = buildLand(this.scene, s);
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
    const travel = s.travel;
    const glide = s.move === 'glide' ? (1 - Math.cos(t)) * 0.5 * travel : 0;
    const sweep = s.move === 'sweep' ? Math.sin(t) * travel : 0;
    const kind = s.landscape;
    const y = {
      beach: 2.05,
      ocean: 2.8,
      city: 6.6,
      noosa: 2.23,
      river: 2.06,
      everglades: 1.04,
      country: 9.1,
      road: 3.03,
      jungle: 2.45,
    }[kind];
    const pitch = {
      beach: 3,
      ocean: 9,
      city: 1.25,
      noosa: 4,
      river: 3,
      everglades: 0,
      country: 12,
      road: 4,
      jungle: 0,
    }[kind];
    const yaw = view.azimuth * rad - sweep * 0.11;
    const tilt = THREE.MathUtils.clamp(view.elevation + pitch, -74, 83) * rad;
    const camera = new THREE.PerspectiveCamera(
      THREE.MathUtils.clamp(view.fov / view.zoom, 12, 100),
      width / height,
      0.08,
      650
    );
    const x =
      view.target[0] + sweep * 2.6 + (kind === 'road' ? -0.85 : kind === 'jungle' ? -2.36 : 0);
    const z = 10 - (kind === 'road' ? 3 : 5) * glide - view.target[2];
    const eye = Math.max(0.58, this.height(x, -z) + 0.75, y + (view.target[1] - 1.6) + glide * 0.8);
    camera.position.set(x, eye, z);
    camera.lookAt(
      x + Math.sin(yaw) * Math.cos(tilt),
      eye - Math.sin(tilt),
      z - Math.cos(yaw) * Math.cos(tilt)
    );
    camera.updateMatrixWorld();
    const fogColor = horizon.clone().lerp(new THREE.Color(0x729dc0), 0.58);
    this.scene.fog = new THREE.FogExp2(
      fogColor,
      kind === 'city'
        ? 0.0013 + s.haze * 0.012
        : (kind === 'jungle' ? 0.014 : kind === 'everglades' ? 0.008 : 0.004) + s.haze * 0.021
    );
    if (water.parent) {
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
