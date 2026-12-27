// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';
import type { StudioCapture } from './capture.ts';
import { sceneryRandom } from './scenery-batch.ts';
import { seabed } from './scenery-sea.ts';
import { buildLand } from './scenery-land.ts';
import { views, isHighland, isBrisbane, isHarbour, isRoom, isUnderwater } from './scenery-views.ts';
import type { RoomView } from './scenery-interior.ts';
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
  private readonly room?: RoomView;
  readonly triangles: number;
  readonly key: string;

  static keyFor(s: Settings) {
    return JSON.stringify([s.landscape, s.light, s.seed, s.relief, s.shading === 'illustrated']);
  }

  /** Rooms load their own module. Outdoor scenes never fetch the furniture. */
  static async furniture(s: Settings) {
    return isRoom(s.landscape) ? import('./scenery-indoors.ts') : undefined;
  }

  constructor(s: Settings, inside?: typeof import('./scenery-indoors.ts')) {
    this.key = StudioScenery.keyFor(s);
    const natural = s.shading !== 'illustrated';
    this.air = atmosphere(s.light, s.seed, s.landscape, natural, s.relief);
    const alpine = isHighland(s.landscape);
    const day = s.light === 'day',
      overcast = s.light === 'overcast',
      dawn = s.light === 'dawn',
      blue = s.light === 'blue',
      night = s.light === 'night';
    this.scene.add(this.air.sky);
    if (this.air.banks) this.scene.add(this.air.banks.clouds);
    if (views[s.landscape][2]) this.scene.add(this.air.water);
    this.scene.add(
      new THREE.HemisphereLight(
        night ? 0x3b4d8a : blue ? 0x91a2ff : overcast ? 0xd7dfe8 : dawn ? 0xd6c8e8 : alpine ? 0x9bc4ff : 0xe0f4ff,
        night ? 0x0c1020 : blue ? 0x292653 : overcast ? 0x6f7578 : dawn ? 0x7a6566 : alpine ? 0x42526d : 0xb98a68,
        night ? 0.42 : blue ? 0.69 : overcast ? 1.95 : dawn ? 1.38 : alpine ? (day ? 1.62 : 1.13) : day ? 1.85 : 1.26
      )
    );
    const light = new THREE.DirectionalLight(
      night ? 0xa9c3f5 : day ? 0xfff8e1 : overcast ? 0xf2f5f8 : dawn ? 0xffcaa0 : blue ? 0xf99acc : 0xffc071,
      night ? 0.85 : overcast ? 1.55 : dawn ? 3.85 : blue ? 1.46 : day ? 3.45 : 4.3
    );
    this.sun = light;
    light.position.set(-24, day || overcast ? 59 : 23, -36);
    if (natural || isBrisbane(s.landscape)) {
      light.position.copy(this.air.sun).multiplyScalar(58);
      light.shadow.radius = overcast ? 4.2 : 2.1;
      light.intensity =
        night
          ? 0.92
          : overcast
            ? 1.72
            : isBrisbane(s.landscape) && !blue
              ? day
                ? 3.15
                : dawn
                  ? 3.2
                  : 3.8
              : blue
                ? 1.6
                : dawn
                  ? 4.4
                  : day
                    ? 3.95
                    : 5.6;
    }
    this.scene.add(light);
    // Centre the shadow volume between the trees and the distant ridge.
    // A camera centred at the origin left the peaks outside the map.
    const wide = alpine || s.landscape === 'berlaymont';
    if (wide) {
      light.target.position.z = -34;
      this.scene.add(light.target);
      light.position.setLength(124).add(light.target.position);
    }
    const indoor = isRoom(s.landscape);
    if (indoor) {
      // Fit the shadow map to the room and let the sun outshine the lamps.
      light.target.position.set(0, 0, s.landscape === 'data-centre' ? -11 : s.landscape === 'office' ? -5 : -2.5);
      this.scene.add(light.target);
      light.position.setLength(60).add(light.target.position);
      light.intensity = night ? 0.25 : blue ? 0.5 : overcast ? 0.7 : dawn ? 6 : day ? 6.5 : 8;
    }
    const extent = alpine ? 76 : wide ? 54 : indoor ? (s.landscape === 'boardroom' ? 10 : s.landscape === 'server-room' ? 13.5 : 17) : 32;
    light.castShadow = s.landscape !== 'aerial';
    Object.assign(light.shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: 0.5,
      far: wide ? 266 : 155,
    });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.mapSize.setScalar(wide ? 2048 : 1536);
    light.shadow.bias = alpine ? -0.00014 : wide ? -0.0006 : -0.00035;
    light.shadow.normalBias = alpine ? 0.087 : wide ? 0.14 : 0.037;
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    if (isUnderwater(s.landscape)) {
      const water = seabed(this.scene, s, this.air.sky, this.air.phase, sceneryRandom(s.seed));
      this.height = water.height;
      this.density = water.density;
    } else if (inside) {
      this.room = inside.indoors(this.scene, s, this.air);
      this.height = () => -10;
    } else this.height = buildLand(this.scene, s, this.air.phase, this.air.sun);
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
    this.room?.update(t);
    if (this.density) this.density.value = 0.039 + 0.087 * s.haze;
    // Keep the scene clock running even when the camera is locked.
    // Zero travel also removes the rise and roll at the waterline.
    const travel = s.move === 'fixed' ? 0 : s.travel;
    const glide = s.move === 'glide' ? (1 - Math.cos(t)) * 0.5 * travel : 0;
    const sweep = s.move === 'sweep' ? Math.sin(t) * travel : 0;
    const orbit = s.move === 'orbit' ? Math.sin(t) * travel : 0;
    const crane = s.move === 'crane' ? (1 - Math.cos(t)) * 0.5 * travel : 0;
    const kind = s.landscape;
    const [y, pitch, , distance = 5] = views[kind];
    const vantage = s.vantage ?? 'default';
    const vantageLift =
      vantage === 'low' ? -1.05 : vantage === 'eye' ? -0.35 : vantage === 'overlook' ? 4.8 : vantage === 'aerial' ? 14.5 : 0;
    const vantagePitch =
      vantage === 'low' ? -4.5 : vantage === 'eye' ? -1.2 : vantage === 'overlook' ? 8.5 : vantage === 'aerial' ? 18 : 0;
    const vantageBack =
      vantage === 'low' ? 1.2 : vantage === 'overlook' ? 3.5 : vantage === 'aerial' ? 7 : 0;
    // Offset the two halves of a dolly into a narrow ellipse. Every term
    // depends on clip time, including the rise and roll of the ocean camera.
    const drift = s.move === 'glide' ? Math.sin(t) * travel : 0;
    const bob = kind === 'swell' ? travel * Math.sin(t * 2) : 0;
    const yaw = view.azimuth * rad - sweep * 0.11 - orbit * 0.34 - drift * 0.022;
    const tilt =
      THREE.MathUtils.clamp(
        view.elevation + pitch + vantagePitch + crane * 6.5 + bob * 1.45,
        -74,
        kind === 'aerial' ? 89.9 : 83
      ) * rad;
    const camera = new THREE.PerspectiveCamera(
      THREE.MathUtils.clamp(view.fov / view.zoom, 12, 100),
      width / height,
      0.08,
      kind === 'aerial' ? 2600 : 650
    );
    let x =
      view.target[0] +
      ((sweep * 2.6 + orbit * 5.2) + drift * 0.48) * (this.room ? this.room.sway : isUnderwater(kind) ? 0.48 : kind === 'aerial' ? 6 : 1) +
      (kind === 'road' ? -0.85 : kind === 'jungle' ? -2.36 : kind === 'linuxcaffe' ? -2.2 : kind === 'wynnum' ? 0.5 : kind === 'moreton-bay' ? 1.5 : 0);
    let z = (kind === 'wynnum' ? 5.6 : kind === 'linuxcaffe' ? 4.4 : kind === 'moreton-bay' ? 9.8 : 10) + vantageBack - distance * glide - view.target[2];
    let eye = Math.max(
      0.58,
      this.height(x, -z) + 0.75,
      y + vantageLift + crane * (kind === 'aerial' ? 16 : 4.2) + (view.target[1] - 1.6) + glide * (kind === 'stuart' ? 0.13 : 0.8) + bob * 0.31
    );
    if (this.room) {
      const { start, x: across, z: along, top } = this.room;
      x = THREE.MathUtils.clamp(x + start[0], across[0], across[1]);
      z = THREE.MathUtils.clamp(z + start[1] - 10, along[0], along[1]);
      eye = Math.min(eye, top);
    }
    camera.position.set(x, eye, z);
    camera.lookAt(
      x + Math.sin(yaw) * Math.cos(tilt),
      eye - Math.sin(tilt),
      z - Math.cos(yaw) * Math.cos(tilt)
    );
    if (kind === 'swell') camera.rotateZ(Math.sin(t) * travel * 0.035);
    camera.updateMatrixWorld();
    const fogTint = s.light === 'night' ? 0x162238 : s.light === 'overcast' ? 0xbecad6 : s.light === 'dawn' ? 0xd9a89d : 0x729dc0;
    const fogColor = horizon.clone().lerp(new THREE.Color(fogTint), s.light === 'dawn' ? 0.32 : 0.52);
    const moodHaze = s.light === 'dawn' ? 1.42 : s.light === 'overcast' ? 1.24 : s.light === 'night' ? 0.92 : 1;
    this.scene.fog = new THREE.FogExp2(
      fogColor,
      (kind === 'main-beach'
        ? 0.0014 + s.haze * 0.011
        : isHighland(kind)
          ? 0.0011 + s.haze * 0.01
          : isBrisbane(kind) || isHarbour(kind) || kind === 'calgary' || kind === 'berlaymont' || kind === 'wynnum' || kind === 'moreton-bay'
            ? 0.0012 + s.haze * 0.009
            : this.room
              ? 0.0006 + s.haze * 0.0042
              : kind === 'linuxcaffe'
              ? 0.002 + s.haze * 0.012
              : (kind === 'jungle' ? 0.013 : kind === 'everglades' ? 0.0078 : 0.0036) + s.haze * 0.019) * moodHaze
    );
    const mirrored = this.room?.floor ?? (water.parent && kind !== 'swell' && kind !== 'aerial' ? water : undefined);
    if (mirrored) {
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
      mirrored.visible = false;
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
        mirrored.visible = true;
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
      s.light === 'night'
        ? 0.14
        : s.light === 'blue' || s.light === 'gold' || s.light === 'dawn'
          ? 0.075
          : s.style === 'cinematic'
            ? 0.045
            : 0,
      s,
      { effect: recipe.effect, time, cutout: false }
    );
  }

  dispose() {
    this.air.reflection.dispose();
    this.sun.shadow.dispose();
    this.air.spectrum?.dispose();
    this.room?.dispose();
    this.scene.add(this.air.water);
    const materials = new Set<THREE.Material>();
    this.scene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        materials.add(node.material);
      }
    });
    for (const material of materials) {
      if (material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshBasicMaterial || material instanceof THREE.MeshStandardMaterial) {
        material.map?.dispose();
      }
      material.dispose();
    }
    this.scene.clear();
  }
}
