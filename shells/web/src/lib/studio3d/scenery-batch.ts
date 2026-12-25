// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';
const { sin, cos } = Math;
const tau = 2 * Math.PI;
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function sceneryRandom(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Batch small details as coloured triangles. No object, texture or draw call
// per leaf or building. The fixed loop counts bound the work at every seed.
export class Batch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  tint = new THREE.Color();
  vertex(x: number, y: number, z: number, color: number, gain = 1) {
    const c = this.tint.setHex(color);
    this.positions.push(x, y, z);
    this.colors.push(c.r * gain, c.g * gain, c.b * gain);
    return this.positions.length / 3 - 1;
  }
  face(points: THREE.Vector3[], color: number, gain = 1) {
    const first = this.positions.length / 3;
    for (const a of points) this.vertex(a.x, a.y, a.z, color, gain);
    for (let j = 2; j < points.length; j++) this.indices.push(first, first + j - 1, first + j);
  }
  // Tapered tubes angled in any direction, for trunks, stems and rails.
  stem(a: THREE.Vector3, b: THREE.Vector3, r: number, s: number, c: number, sides = 5) {
    const axis = b.clone().sub(a).normalize();
    const across = (Math.abs(axis.z) > 0.99 ? v(0, 1, 0) : v(0, 0, 1)).cross(axis).normalize();
    const along = axis.clone().cross(across);
    const first = this.positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const angle = (i * tau) / sides,
        off = across.clone().multiplyScalar(cos(angle)).addScaledVector(along, sin(angle));
      for (const [p, w] of [
        [a, r],
        [b, s],
      ] as const)
        this.vertex(p.x + off.x * w, p.y + off.y * w, p.z + off.z * w, c);
      const j = first + 2 * i,
        k = first + 2 * ((i + 1) % sides);
      this.indices.push(j, k, j + 1, k, k + 1, j + 1);
    }
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    const corners = (level: number) => [
      v(x - w, level, z + d),
      v(x + w, level, z + d),
      v(x + w, level, z - d),
      v(x - w, level, z - d),
    ];
    const bottom = corners(y),
      top = corners(y + h);
    this.face(top, c);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face([bottom[i]!, bottom[j]!, top[j]!, top[i]!], c);
    }
  }
  mesh(material: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
}
