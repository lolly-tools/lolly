// SPDX-License-Identifier: MPL-2.0
import * as THREE from 'three';

// Bake a small cutout from branching strokes. Three intersecting planes per
// crown keep their width at oblique angles and cast the same silhouette.
export function foliage(
  pine: boolean,
  contact: (x: number, z: number, r: number, strength: number) => void,
  natural: boolean,
  sunDir?: THREE.Vector3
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
  function leaf(x: number, y: number, size: number, ang?: number) {
    const light = Math.round(92 + 96 * rand() + 48 * (1 - y / 512));
    brush.fillStyle = 'rgb(' + light + ',' + light + ',' + light + ')';
    brush.beginPath();
    brush.ellipse(x, y, size, size * (pine ? 0.42 : 0.54), ang ?? rand() * Math.PI, 0, 6.2832);
    brush.fill();
  }
  if (pine) {
    brush.fillStyle = '#3d3935';
    brush.fillRect(253, 36, 6, 476);
    for (let i = 0; i < 150; i++) {
      const a = i / 150,
        sign = i % 2 ? 1 : -1;
      const y = 16 + a * 372;
      const len =
        sign * (0.44 + rand() * 0.56) * (8 + 218 * a ** 0.84) * (0.78 + 0.22 * Math.sin(a * 54 + rand() * 0.8));
      for (let j = 0; j < 36; j++) {
        const t = j / 36;
        const x = 256 + len * t,
          tip = y + Math.abs(len) * (0.14 + 0.21 * t + 0.08 * Math.sin(4.2 * t));
        for (let k = 0; k < 6; k++)
          leaf(
            x + (rand() - 0.5) * 14,
            tip + (rand() - 0.45) * (7 + 26 * a) * (1 - t * 0.65),
            1.4 + rand() * 3.1,
            sign * (0.35 + rand() * 0.6)
          );
      }
    }
  } else {
    // Organic feathery multi-lobe sprays instead of one round solid blob,
    // so silhouettes break against the sky and overlapping cards blend cleanly.
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const r = 46 + rand() * 142;
      const cx = 256 + Math.cos(ang) * r,
        cy = 248 + Math.sin(ang) * r * 0.9;
      for (let j = 0; j < 78; j++) {
        const lr = Math.sqrt(rand()) * (42 + rand() * 32);
        const la = rand() * Math.PI * 2;
        leaf(cx + Math.cos(la) * lr, cy + Math.sin(la) * lr * 0.86, 1.8 + rand() * 5.2);
      }
    }
    for (let i = 0; i < 110; i++) {
      const lr = Math.sqrt(rand()) * 130;
      const la = rand() * Math.PI * 2;
      leaf(256 + Math.cos(la) * lr, 256 + Math.sin(la) * lr * 0.85, 2.2 + rand() * 5.6);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshLambertMaterial({
    map,
    alphaTest: 0.34,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const sunVec = (sunDir ?? new THREE.Vector3(-0.3, 0.5, -1)).clone().normalize();
  if (natural) {
    // Soften normals towards upward hemisphere and compute sun-directional
    // subsurface leaf translucency instead of a flat constant yellow glow.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.leafSun = { value: sunVec };
      shader.vertexShader =
        'varying vec3 leafWorld;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n leafWorld=(modelMatrix*vec4(position,1.)).xyz;'
        );
      shader.fragmentShader =
        'uniform vec3 leafSun;\nvarying vec3 leafWorld;\n' +
        shader.fragmentShader
          .replace(
            '#include <normal_fragment_begin>',
            `
          #include <normal_fragment_begin>
          vec3 up = mat3(viewMatrix)*vec3(0.,1.,0.);
          normal = normalize(normal*.24+up);
          `
          )
          .replace(
            '#include <emissivemap_fragment>',
            `
          #include <emissivemap_fragment>
          vec3 viewToSun=normalize(leafWorld-cameraPosition);
          float backlit=pow(max(0.,dot(viewToSun,normalize(leafSun))),2.4);
          float canopyTop=clamp(vMapUv.y,0.,1.);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.84,.88,.44)*backlit*(.10+.28*canopyTop)*max(.1,leafSun.y*1.4);
          `
          );
    };
  }
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const tint = new THREE.Color();
  const desat = new THREE.Color();
  function add(x: number, y: number, z: number, width: number, height: number, color: number) {
    contact(x, z, width * 0.92, 0.62);
    contact(x, z, width * 0.28, 0.80);
    tint.setHex(color);
    // Gentle botanical variation and natural desaturation away from candy greens.
    const luma = tint.r * 0.2126 + tint.g * 0.7152 + tint.b * 0.0722;
    const tone = 0.88 + rand() * 0.24;
    desat.setRGB(
      (tint.r + (luma - tint.r) * 0.19) * tone,
      (tint.g + (luma - tint.g) * 0.19) * tone,
      (tint.b + (luma - tint.b) * 0.19) * tone
    );
    const angle = rand() * Math.PI;
    const planes = pine ? 3 : 4;
    for (let i = 0; i < planes; i++) {
      const a = angle + (i * Math.PI) / planes,
        dx = Math.cos(a) * width * 0.5,
        dz = Math.sin(a) * width * 0.5;
      // Subtle tilt breaks the straight vertical quad silhouette on deciduous crowns.
      const tilt = pine ? 0 : (i % 2 ? 1 : -1) * width * 0.12;
      const tx = -Math.sin(a) * tilt,
        tz = Math.cos(a) * tilt;
      const start = positions.length / 3;
      positions.push(
        x - dx - tx,
        y,
        z - dz - tz,
        x + dx - tx,
        y,
        z + dz - tz,
        x + dx + tx,
        y + height,
        z + dz + tz,
        x - dx + tx,
        y + height,
        z - dz + tz
      );
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (const k of [0.58, 0.58, 1.16, 1.16]) colors.push(desat.r * k, desat.g * k, desat.b * k);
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
