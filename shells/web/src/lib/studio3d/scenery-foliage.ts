// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';

// Bake a small cutout from branching strokes. Three intersecting planes per
// crown keep their width at oblique angles and cast the same silhouette.
export function foliage(
  pine: boolean,
  contact: (x: number, z: number, r: number, strength: number) => void,
  natural: boolean
) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const brush = canvas.getContext('2d')!;
  let state = 774;
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function leaf(x: number, y: number, size: number) {
    const light = Math.round(80 + 104 * rand() + 65 * (1 - y / 512));
    brush.fillStyle = 'rgb(' + light + ',' + light + ',' + light + ')';
    brush.beginPath();
    brush.ellipse(x, y, size, size * 0.51, rand() * Math.PI, 0, 6.2832);
    brush.fill();
  }
  if (pine) {
    brush.fillStyle = '#454545';
    brush.fillRect(253, 40, 6, 471);
    for (let i = 0; i < 132; i++) {
      const a = i / 132,
        sign = i % 2 ? 1 : -1;
      const y = 14 + a * 365;
      const len =
        sign * (0.48 + rand() * 0.52) * (6 + 221 * a ** 0.82) * (0.82 + 0.18 * Math.sin(a * 68));
      for (let j = 0; j < 35; j++) {
        const t = j / 35;
        const x = 256 + len * t,
          tip = y + Math.abs(len) * (0.12 + 0.19 * t + 0.09 * Math.sin(4 * t));
        for (let k = 0; k < 6; k++)
          leaf(
            x + rand() * 12,
            tip + (rand() - 0.4) * (6 + 23 * a) * (1 - t * 0.7),
            1.3 + rand() * 3.4
          );
      }
    }
  } else {
    for (let i = 0; i < 166; i++) {
      const angle = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * (184 + 32 * Math.sin(7 * angle + 1.7) + 19 * Math.cos(13 * angle));
      const x = 256 + Math.cos(angle) * r,
        y = 256 + Math.sin(angle) * r;
      for (let j = 0; j < 93; j++)
        leaf(x + rand() * 61 - 30, y + rand() * 48 - 24, 1.7 + rand() * 5.5);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshLambertMaterial({
    map,
    alphaTest: 0.36,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  if (natural) {
    // Bias the whole crown towards skylight. A hard face normal would
    // reveal where the three cutouts cross, especially in afternoon sun.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        vec3 up = mat3(viewMatrix)*vec3(0.,1.,0.);
        normal = normalize(normal*.33+up);
        `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        float rim=pow(clamp(vMapUv.y,.0,1.),3.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.88,.69,.28)*(.19+rim*.79);
      `
        );
    };
  }
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const tint = new THREE.Color();
  function add(x: number, y: number, z: number, width: number, height: number, color: number) {
    contact(x, z, width * 0.92, 0.7);
    contact(x, z, width * 0.29, 0.86);
    tint.setHex(color);
    const angle = rand() * Math.PI;
    for (let i = 0; i < 3; i++) {
      const a = angle + (i * Math.PI) / 3,
        dx = Math.cos(a) * width * 0.5,
        dz = Math.sin(a) * width * 0.5;
      const start = positions.length / 3;
      positions.push(
        x - dx,
        y,
        z - dz,
        x + dx,
        y,
        z + dz,
        x + dx,
        y + height,
        z + dz,
        x - dx,
        y + height,
        z - dz
      );
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (const k of [0.28, 0.28, 1.97, 1.97]) colors.push(tint.r * k, tint.g * k, tint.b * k);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }
  function mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
  return { add, mesh };
}
