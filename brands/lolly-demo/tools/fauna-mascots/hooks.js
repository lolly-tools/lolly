// SPDX-License-Identifier: MPL-2.0
// === lolly:shared clay - generated from community/_shared/clay.js; edit there and run pnpm run sync:shared ===
// Isolated tools cannot ask the host to encode pixels. Compress the same RGBA
// rows locally when the runtime provides the standard deflate stream.
function clayCanCompress() {
  return typeof CompressionStream === 'function';
}
async function clayPng(data, n) {
  if (host.raster?.encode) {
    try {
      const result = await host.raster.encode({ width: n, height: n, data }, { format: 'png' });
      return result.bytes;
    } catch (error) {
      if (!clayCanCompress()) throw error;
    }
  }
  // PNG colour type 6, 8 bits per channel. Sub filtering keeps shaded areas compact.
  const stride = n * 4;
  const rows = new Uint8Array((stride + 1) * n);
  for (let y = 0; y < n; y++) {
    const i = y * stride;
    rows[i + y] = 1;
    for (let x = 0; x < stride; x++)
      rows[i + y + 1 + x] = data[i + x] - (x < 4 ? 0 : data[i + x - 4]);
  }
  const stream = new CompressionStream('deflate');
  const reader = stream.readable.getReader();
  const writer = stream.writable.getWriter();
  const chunks = [];
  let length = 0;
  const drain = async () => {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      length += value.length;
      chunks.push(value);
    }
  };
  await Promise.all([drain(), writer.write(rows).then(() => writer.close())]);
  const bytes = new Uint8Array(57 + length);
  const view = new DataView(bytes.buffer);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  let pos = 8;
  function chunk(type, size, parts) {
    view.setUint32(pos, size);
    pos += 4;
    const start = pos;
    for (const letter of type) bytes[pos++] = letter.charCodeAt(0);
    for (const part of parts) {
      bytes.set(part, pos);
      pos += part.length;
    }
    let crc = -1;
    for (let i = start; i < pos; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    view.setUint32(pos, ~crc);
    pos += 4;
  }
  const header = new Uint8Array(13);
  const dimensions = new DataView(header.buffer);
  dimensions.setUint32(0, n);
  dimensions.setUint32(4, n);
  header.set([8, 6], 8);
  chunk('IHDR', 13, [header]);
  chunk('IDAT', length, chunks);
  chunk('IEND', 0, []);
  return bytes;
}
// Small orthographic modeller for self-contained tools.
// Coordinates are right, up and towards the viewer. A depth buffer resolves overlapping parts.
function clayScene(yaw, pitch, flip, shadow) {
  const n = 1000,
    size = n * n,
    scale = n / 5.6;
  const z = new Float32Array(size).fill(-100),
    pixels = new Uint8ClampedArray(size * 4);
  const rad = (a) => (a * Math.PI) / 180,
    sign = flip ? -1 : 1;
  const point = (x, y, t) => [x, y, t];
  const rot = (f, x, y, t, roll = 0, turn = 0, nod = 0) => {
    const a = Math.cos(rad(roll)),
      b = Math.sin(rad(roll)),
      c = Math.cos(rad(turn)),
      d = Math.sin(rad(turn)),
      e = Math.cos(rad(nod)),
      h = Math.sin(rad(nod));
    return (i, j, k) => {
      const u = i * a - j * b,
        w = i * b + j * a,
        v = k * e + w * h;
      return f(x + c * u + d * v, y + w * e - h * k, t + c * v - d * u);
    };
  };
  const a = Math.cos(rad(yaw)),
    b = Math.sin(rad(yaw)),
    c = Math.cos(rad(pitch)),
    d = Math.sin(rad(pitch));
  const camera = (x, y, t) => {
    const v = t * a - x * sign * b;
    return [n * 0.5 + scale * (x * sign * a + t * b), n * 0.5 - scale * ((y - 2.05) * c - v * d), v * c + (y - 2.05) * d];
  };
  const tone = (colour) => (typeof colour === 'number' ? colour : parseInt(colour.slice(1), 16));
  // Interpolate the lit surface over small triangles. Two-sided surfaces also support a mirrored rig.
  function triangle(p, q, r) {
    const ux = q[0] - p[0],
      uy = q[1] - p[1],
      vx = r[0] - p[0],
      vy = r[1] - p[1],
      det = ux * vy - uy * vx;
    if (Math.abs(det) < 1e-7) return;
    const x0 = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]))),
      x1 = Math.min(n - 1, Math.floor(Math.max(p[0], q[0], r[0])));
    const y0 = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]))),
      y1 = Math.min(n - 1, Math.floor(Math.max(p[1], q[1], r[1])));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const u = ((x - p[0]) * vy - (y - p[1]) * vx) / det,
          v = ((y - p[1]) * ux - (x - p[0]) * uy) / det,
          w = 1 - u - v;
        if (u < -0.00001 || v < -0.00001 || w < -0.00001) continue;
        const i = y * n + x,
          depth = p[2] * w + q[2] * u + r[2] * v;
        if (depth <= z[i]) continue;
        z[i] = depth;
        for (let j = 0; j < 3; j++) pixels[i * 4 + j] = p[j + 3] * w + q[j + 3] * u + r[j + 3] * v;
        pixels[i * 4 + 3] = 255;
      }
    }
  }
  function surface(f, colour, rows, cols, shape, gloss = false) {
    const rgb = tone(colour),
      all = [],
      w = cols;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j < w; j++) {
        const xyz = shape(i / rows, (j * Math.PI * 2) / w);
        all.push(camera(...f(...xyz)));
      }
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j < w; j++) {
        const k = i * w + j,
          p = all[k],
          row = Math.min(rows - 1, Math.max(1, i)) * w;
        const right = all[row + ((j + 1) % w)],
          left = all[row + ((j + w - 1) % w)],
          up = all[row + j + w],
          down = all[row + j - w];
        const x1 = right[0] - left[0],
          y1 = left[1] - right[1],
          z1 = (right[2] - left[2]) * scale;
        const x2 = up[0] - down[0],
          y2 = down[1] - up[1],
          z2 = (up[2] - down[2]) * scale;
        let x = y1 * z2 - z1 * y2,
          y = z1 * x2 - x1 * z2,
          t = x1 * y2 - y1 * x2;
        const len = (t < 0 ? -1 : 1) * (Math.sqrt(x * x + y * y + t * t) || 1);
        x /= len;
        y /= len;
        t /= len;
        const key = Math.max(0, -0.45 * x + 0.68 * y + 0.58 * t),
          light = 0.745 + 0.31 * key + 0.095 * y;
        const rim = Math.max(0, 0.54 * x + 0.77 * y - 0.35 * t),
          shine = Math.max(0, -0.28 * x + 0.39 * y + 0.877 * t);
        const gleam = 54 * rim ** 3 + 18 * (1 - t) ** 3 + (gloss ? 89 : 15) * shine ** (gloss ? 38 : 11);
        p.push(
          (rgb >> 16) * light + gleam + 3,
          ((rgb >> 8) & 255) * (light + 0.023) + gleam + 1,
          (rgb & 255) * (light + 0.044) + gleam + 4,
        );
      }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < w; j++) {
        const k = i * w + j,
          l = i * w + ((j + 1) % w);
        triangle(all[k], all[l], all[k + w]);
        triangle(all[l], all[l + w], all[k + w]);
      }
  }
  function ball(f, col, x, y, t, rx, ry = rx, rz = rx, gloss = false) {
    const s = rx > 0.62 ? 28 : rx > 0.18 ? 15 : 9;
    surface(
      f,
      col,
      s,
      s * 2,
      (v, u) => {
        const theta = (v - 0.5) * Math.PI,
          m = Math.cos(theta);
        return [x + rx * m * Math.cos(u), y + ry * Math.sin(theta), t + rz * m * Math.sin(u)];
      },
      gloss,
    );
  }
  function sample(path, k, t) {
    const i = Math.floor(t),
      s = t - i,
      at = (j) => path[Math.max(0, Math.min(path.length - 1, j))][k];
    const a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2);
    return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)));
  }
  // Sweep a variable radius along a centreline, with rounded ends.
  function tube(f, col, path) {
    const steps = Math.max(12, Math.min(144, path.length * 5)),
      rings = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * (path.length - 1),
        get = (k) => sample(path, k, t),
        delta = (k) => sample(path, k, t + 0.01) - sample(path, k, t - 0.01);
      const x = delta(0),
        y = delta(1),
        z = delta(2),
        l = Math.hypot(x, y) || 1,
        len = Math.hypot(l, z);
      rings.push([get(0), get(1), get(2), get(3), y / l, -x / l, z / len, l / len]);
    }
    surface(f, col, steps, 18, (v, u) => {
      const [x, y, z, r, dx, dy, dz, h] = rings[Math.round(v * steps)],
        a = r * Math.cos(u),
        b = r * Math.sin(u);
      return [x + dx * a - dy * dz * b, y + dy * a + dx * dz * b, z - h * b];
    });
    for (const end of [path[0], path[path.length - 1]]) ball(f, col, ...end);
  }
  // Each cross-section gives height, width radius, depth radius and forward offset.
  function loft(f, col, levels) {
    surface(f, col, 50, 54, (v, u) => {
      const at = (k) => sample(levels, k, v * (levels.length - 1));
      return [at(1) * Math.cos(u), at(0), at(3) + at(2) * Math.sin(u)];
    });
  }
  function panel(f, col, x, y, t, rx, ry, rz) {
    const pow = (v) => Math.sign(v) * Math.abs(v) ** 0.23;
    surface(f, col, 18, 32, (v, u) => {
      const theta = (v - 0.5) * Math.PI,
        m = pow(Math.cos(theta));
      return [x + rx * m * pow(Math.cos(u)), y + ry * pow(Math.sin(theta)), t + rz * m * pow(Math.sin(u))];
    });
  }
  function project(f, x = 0, y = 0, t = 0) {
    const [a, b] = camera(...f(x, y, t));
    return [(a * 800) / n, (b * 800) / n];
  }
  async function png() {
    // Nearer surfaces soften the light on adjacent pixels. Background pixels only receive a floor shadow.
    const offsets = [
      -6,
      6,
      -6 * n,
      6 * n,
      -19 * n - 15,
      -19 * n + 15,
      19 * n - 15,
      19 * n + 15,
      -42 * n,
      42 * n,
      42,
      -42,
    ];
    const ground = camera(0, 0, 0)[1];
    for (let i = 0; i < size; i++) {
      if (z[i] === -100) {
        if (shadow) {
          const y = (Math.floor(i / n) - ground) / 22;
          if (Math.abs(y) < 3) pixels[i * 4 + 3] = Math.round(49 * Math.exp(-((((i % n) - n * 0.5) / 235) ** 2 + y * y)));
        }
        continue;
      }
      let shade = 0;
      for (let j = 0; j < offsets.length; j++) {
        const diff = z[i + offsets[j]] - z[i];
        if (diff > (j < 4 ? 0.055 : j < 8 ? 0.19 : 0.34) && diff < 1.65) shade += 0.038;
      }
      for (let j = 0; j < 3; j++) pixels[4 * i + j] *= 1 - shade;
    }
    const bytes = await clayPng(pixels, n);
    let data = '';
    for (let i = 0; i < bytes.length; i += 8192) data += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return '<image width="800" height="800" href="data:image/png;base64,' + btoa(data) + '"/>';
  }
  return { point, rot, ball, tube, panel, loft, project, png, surface };
}
// === /lolly:shared clay ===

// === lolly:shared clay-posing - generated from community/_shared/clay.js; edit there and run pnpm run sync:shared ===
// The bindings read ordinary tool inputs. Moving the camera leaves the pose unchanged.
function clayRig(v, accent, contrast) {
  const scene = clayScene(v.orbit, v.elevation, v.flip, v.shadow);
  const { rot, ball, tube, panel, loft, surface, project } = scene;
  const controls = [];
  function joint(f, id, x, y, z, radius) {
    const [px, py] = project(f),
      [a, b] = project(f, x, y, z);
    controls.push(
      '<g data-pose-joint="' +
        id +
        ' ' +
        px +
        ' ' +
        py +
        '"><circle cx="' +
        a +
        '" cy="' +
        b +
        '" r="' +
        radius +
        '" fill="transparent"/></g>',
    );
  }
  function eye(f, side, r, ink, eyelid, look = 0) {
    const smile = v.expression;
    if (smile === 'asleep' || smile === 'joyful' || (smile === 'wink' && side < 0)) {
      ball(f, eyelid, 0, 0, 0, r, 0.82 * r, r);
      tube(f, ink, [
        [-0.62 * r, 0, 0.79 * r, 0.034],
        [0, smile === 'asleep' ? -0.061 : 0.084, r, 0.04],
        [0.62 * r, 0, 0.79 * r, 0.034],
      ]);
      return;
    }
    const open = Math.max(0.042, 1 - v.blink / 100);
    const squash = (x, y, z) => f(x, y * open, z);
    ball(squash, 0xfafff6, 0, 0, 0, r, r * 1.052, r);
    const x = { left: -31, back: -31, right: 31, ahead: 19, viewer: 0 }[v.look] ?? look;
    const y = { up: -29, down: 29 }[v.look] ?? (['laptop', 'reading'].includes(v.pose) ? 25 : -4);
    const limit = (a) => Math.max(-44, Math.min(44, a));
    const pupil = rot(
      squash,
      0,
      0,
      0,
      0,
      limit(x + (v.flip ? -1 : 1) * v.eyeX * 0.41 - side * 5),
      limit(y + v.eyeY * 0.41),
    );
    const p = r * (r > 0.4 ? 0.489 : 0.642);
    ball(pupil, ink, 0, 0, 0.88 * r, p, p, 0.53 * p, true);
    ball(pupil, 0xffffff, -p * 0.295, p * 0.364, 0.88 * r + 0.46 * p, p * 0.204);
    ball(pupil, 0xffffff, p * 0.329, -p * 0.238, 0.88 * r + 0.5 * p, p * 0.092);
    const [cx, cy] = project(f);
    if (open > 0.35)
      controls.push(
        '<g data-pose-gaze="eyeX eyeY 52 52"><g data-pose-pupil=""><circle cx="' +
          cx +
          '" cy="' +
          cy +
          '" r="' +
          Math.round(r * 133) +
          '" fill="transparent"/></g></g>',
      );
  }
  function mouth(f, ink, r, depth, curvature) {
    const smile = v.expression;
    if (['happy', 'joyful', 'laughing'].includes(smile)) {
      const patch = (colour, ratio, y, h, z) =>
        surface(f, colour, 13, 42, (t, u) => {
          const x = ratio * r * t * Math.cos(u),
            b = t * Math.sin(u);
          return [x, y + h * b + (0.46 * x * x) / r, depth + z - curvature * x * x - 0.56 * (y + b * h) ** 2];
        });
      patch(ink, 1, 0, r * 0.417, 0);
      patch(0xff838c, 0.52, -r * 0.205, r * 0.144, 0.018);
    } else if (smile === 'surprised') ball(f, ink, 0, 0, depth, 0.103, 0.157, 0.043);
    else {
      const sign = ['worried', 'sad'].includes(smile) ? -1 : 1;
      tube(
        f,
        ink,
        [-1, -0.5, 0, 0.5, 1].map((t) => [
          t * r,
          (t * t - 0.58) * r * 0.413 * sign,
          depth - curvature * (t * r) ** 2,
          0.032,
        ]),
      );
    }
  }
  function glasses(f, x, y, z, r) {
    if (!['glasses', 'sunglasses'].includes(v.wear)) return;
    for (const d of [-1, 1]) {
      tube(
        f,
        accent,
        Array.from({ length: 25 }, (_, i) => [
          d * x + Math.cos((i * Math.PI) / 12) * r,
          y + Math.sin((i * Math.PI) / 12) * r,
          z,
          0.051,
        ]),
      );
      tube(f, accent, [
        [d * (x + r), y, z, 0.04],
        [d * (x + r + 0.06), y, 0.65, 0.04],
        [d * 1.156, y, 0.04, 0.044],
      ]);
      if (v.wear === 'sunglasses') ball(f, 0x1b2334, x * d, y, z, r, r, 0.063, true);
    }
    tube(f, accent, [
      [-x + r, y, z, 0.046],
      [0, y + 0.105, z + 0.057, 0.046],
      [x - r, y, z, 0.046],
    ]);
  }
  function prop(f, kind) {
    if (kind === 'tea') {
      loft(f, accent, [
        [0.081, 0.01, 0.01, 0],
        [0.094, 0.202, 0.202, 0],
        [0.409, 0.289, 0.289, 0],
        [0.433, 0.289, 0.289, 0],
      ]);
      ball(f, 0x713827, 0, 0.434, 0, 0.268, 0.012, 0.268);
      tube(f, accent, [
        [-0.22, 0.343, 0, 0.041],
        [-0.404, 0.347, 0, 0.042],
        [-0.409, 0.206, 0, 0.04],
        [-0.164, 0.161, 0, 0.035],
      ]);
      for (const d of [-1, 1]) {
        const mark = rot(f, d * 0.035, 0.279, 0.259, -d * 34);
        ball(mark, contrast, 0, 0, 0, 0.043, 0.07, 0.02);
      }
    }
    if (kind === 'phone') {
      panel(f, 0x192831, 0, 0.267, 0.104, 0.238, 0.411, 0.061);
      panel(f, accent, 0, 0.28, 0.17, 0.196, 0.351, 0.022);
      ball(f, contrast, 0, 0.275, 0.204, 0.095, 0.095, 0.014);
    }
    if (kind === 'lollipop') {
      tube(f, contrast, [
        [0, -0.17, 0, 0.038],
        [-0.175, 0.724, 0, 0.038],
      ]);
      ball(f, accent, -0.175, 0.724, 0, 0.343, 0.343, 0.127, true);
      tube(
        f,
        contrast,
        Array.from({ length: 49 }, (_, i) => {
          const t = i / 48;
          return [
            -0.175 + 0.29 * t * Math.cos(14 * t),
            0.724 + 0.29 * t * Math.sin(14 * t),
            0.128 * Math.sqrt(1 - 0.64 * t * t),
            0.025,
          ];
        }),
      );
    }
  }
  function computer(f, kind) {
    if (kind === 'laptop') {
      panel(f, accent, 0, 1, 1.102, 0.949, 0.507, 0.062);
      panel(f, 0x475660, 0, 0.472, 0.833, 0.993, 0.047, 0.38);
      ball(f, contrast, 0, 1.028, 1.18, 0.131, 0.131, 0.018);
    } else if (kind === 'book')
      for (const d of [-1, 1]) {
        const page = rot(f, 0.412 * d, 1, 0.956, 0, d * 19);
        panel(page, 0xfff8de, 0, 0, 0, 0.429, 0.51, 0.077);
        panel(page, accent, 0, -0.025, 0.111, 0.455, 0.52, 0.041);
      }
  }
  function hat(f) {
    if (v.wear !== 'party-hat') return;
    loft(f, accent, [
      [0, 0.38, 0.38, 0],
      [0.775, 0.001, 0.001, 0],
    ]);
    ball(f, 0xff8386, 0, 0.775, 0, 0.11);
    for (const y of [0.148, 0.36, 0.55])
      loft(f, contrast, [
        [y, 0.389 - y * 0.49, 0.389 - y * 0.49, 0],
        [y + 0.041, 0.369 - y * 0.49, 0.369 - y * 0.49, 0],
      ]);
  }
  async function draw() {
    return (await scene.png()) + controls.join('');
  }
  return { ...scene, eye, mouth, joint, glasses, prop, computer, hat, draw };
}
// === /lolly:shared clay-posing ===

// === lolly:shared clay-limbs - generated from community/_shared/clay.js; edit there and run pnpm run sync:shared ===
function clayLimbs(rig, body, v, fur, prop, split, tendrils = false) {
  const { rot, tube, ball, joint } = rig;
  const rest = v.pose === 'seated' || v.pose === 'laptop',
    jump = v.pose === 'jumping';
  for (const d of [-1, 1]) {
    if (!tendrils) {
      const step = split && d > 0 && ['thumbs-up', 'waving', 'cheering'].includes(v.pose);
      const leg = rot(body, d * 0.408, 0.804, 0, d * (jump ? 38 : rest ? 23 : step ? 31 : 7), 0, step ? -43 : 0);
      ball(leg, fur, 0, -0.29, rest ? 0.32 : 0, 0.32, 0.451, 0.33);
      ball(leg, fur, 0, rest ? -0.32 : -0.602, rest ? 0.72 : 0.22, 0.35, rest ? 0.335 : 0.218, 0.49);
      for (const j of split ? [-1, 1] : [-1, 0, 1])
        ball(leg, fur, j * 0.156, rest ? -0.19 : -0.603, rest ? 1.02 : 0.53, 0.133, 0.139, 0.19);
      if (rest && !split) ball(leg, 0xee9993, 0, -0.432, 1.162, 0.18, 0.09, 0.043);
    }
    const id = d < 0 ? 'armNearAngle' : 'armFarAngle',
      arm = rot(body, d * 0.556, 1.644, 0.094, -v[id]);
    const styles = {
      waving: [split ? 'reach' : 'rest', 'wave'],
      welcoming: ['out', 'out'],
      celebrating: ['wave', 'wave'],
      cheering: ['wave', 'wave'],
      jumping: ['out', 'wave'],
      thinking: split ? ['chin', 'hip'] : ['rest', 'chin'],
      pointing: ['rest', 'point'],
      'thumbs-up': [split ? 'hip' : 'rest', 'thumb'],
      proud: ['hip', 'hip'],
      listening: ['rest', 'listen'],
      shrugging: ['out', 'out'],
      bowing: ['rest', 'hip'],
    };
    if (tendrils && prop === 'phone') {
      tube(arm, fur, [
        [0, 0, 0, 0.235],
        [d * 0.208, -0.391, 0.53, 0.208],
        [d * 0.083, -0.663, 0.849, 0.183],
        [-d * 0.365, -0.625, 1.137, 0.145],
      ]);
      joint(arm, id, d * 0.083, -0.663, 0.849, 45);
      continue;
    }
    const held = d < 0 && ['lollipop', 'phone', 'tea'].includes(prop);
    const mode = held ? 'hold' : ['laptop', 'book'].includes(prop) ? 'type' : styles[v.pose]?.[d < 0 ? 0 : 1] || 'rest';
    const [x, y, z] = {
      wave: [1.09, 0.608, 0.729],
      rest: [0.177, -0.86, 0.386],
      reach: [0.899, -0.511, 0.499],
      hip: [-0.043, -0.519, 0.694],
      hold: [0.812, -0.232, 0.734],
      thumb: [split ? 0.921 : 0.655, 0.062, split ? 0.585 : 0.853],
      out: [1.036, -0.097, 0.467],
      point: [1.043, 0.025, 0.634],
      chin: [-0.351, 0.032, 1.014],
      listen: [0.649, 0.354, 0.779],
      type: [0.311, -0.731, 0.837],
    }[mode];
    const r = split ? 0.17 : 0.226;
    tube(arm, fur, [
      [0, 0, 0, r * 1.15],
      [d * (x * 0.5 + (x < 0.32 ? 0.27 : 0.03)), y * 0.48 - 0.141, z * 0.43, r],
      [d * x, y, z, r * 0.91],
    ]);
    const hand = rot(
      arm,
      d * x,
      y,
      z,
      mode === 'wave' ? -d * (split ? 37 : 13) : mode === 'out' ? -d * 56 : mode === 'reach' ? 151 : 0,
    );
    if (tendrils) {
      const up = ['wave', 'out', 'thumb', 'point'].includes(mode);
      if (held) rig.prop(hand, prop);
      tube(hand, fur, [
        [0, 0, 0, 0.206],
        [d * 0.105, up ? 0.238 : -0.063, 0.125, 0.158],
        [d * (mode === 'point' ? 0.373 : -0.065), up ? 0.386 : -0.05, 0.234, 0.107],
      ]);
      joint(arm, id, d * x, y, z, 51);
      continue;
    }
    const size = split ? 0.188 : 0.235;
    ball(hand, fur, 0, 0, 0, size, size, 0.169);
    if (held) rig.prop(hand, prop);
    if (mode === 'wave' || mode === 'out' || mode === 'reach') {
      for (const j of split ? [-1, 1] : [-1, 0, 1]) {
        tube(hand, fur, [
          [j * 0.088, 0.042, 0, 0.116],
          [j * 0.137, 0.206, 0, 0.088],
          [j * 0.178, 0.316 - 0.049 * Math.abs(j), 0.027, 0.077],
        ]);
        if (!split) ball(hand, 0xfa9c9a, j * 0.177, 0.312 - 0.049 * Math.abs(j), 0.094, 0.047, 0.049, 0.024);
      }
      if (!split) {
        ball(hand, 0xfa9c9a, 0, 0.021, 0.163, 0.116, 0.097, 0.027);
        ball(hand, fur, -d * 0.225, 0.093, 0, 0.107);
      }
    } else if (mode === 'thumb') {
      tube(hand, fur, [
        [-0.081, 0, 0, 0.145],
        [-0.134, 0.209, 0.069, 0.112],
        [-0.137, 0.403, 0.105, 0.091],
      ]);
      if (split) ball(hand, fur, 0.149, 0, 0.089, 0.166, 0.18, 0.142);
      else for (const j of [-1, 0, 1]) ball(hand, fur, 0.104, j * 0.109, 0.113, 0.164, 0.084, 0.097);
    } else if (mode === 'point')
      tube(hand, fur, [
        [0, 0, 0, 0.129],
        [0.434, 0.095, 0.043, 0.091],
      ]);
    else if (!split) for (const j of [-1, 0, 1]) ball(hand, fur, j * 0.122, -0.12, 0.103, 0.088, 0.114, 0.083);
    if (v.animal === 'quoll')
      for (const u of [0.51, 0.737])
        ball(arm, 0xfff7de, d * (x * u + (x < 0.32 ? 0.227 : 0.029)), y * u - 0.12, z * u + 0.176, 0.062, 0.062, 0.049);
    joint(arm, id, d * x, y, z, 51);
  }
  if (tendrils && prop === 'phone') rig.prop(rot(body, 0, 0.86, 0.86), prop);
  rig.computer(body, prop);
}
// === /lolly:shared clay-limbs ===

// Tako's six resting arms and two working arms share the colour of the mantle.
function takoPalette(c) {
  const rgb = parseInt(c.brand.slice(1), 16);
  function mix(to, t) {
    return (
      '#' +
      [16, 8, 0]
        .map((shift) =>
          Math.round(((rgb >> shift) & 255) * (1 - t) + to * t)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  }
  return { ...c, fur: c.brand, dark: mix(0, 0.28), light: mix(255, 0.32) };
}
function takoDrawing(v, c, f, m) {
  let a = path(c.dark, 'M252 389Q400 344 548 389L584 639Q405 716 216 639Z');
  for (const [i, d] of [
    'M312 479Q208 718 141 632Q114 590 146 574',
    'M338 516Q303 760 238 694Q220 674 242 644',
    'M371 516Q389 781 325 719Q301 702 319 674',
  ].entries()) {
    a += both(move(0, -i * 9, line(c.dark, 79, d) + line(c.fur, 64, d) + line(c.light, 9, d)));
  }
  a += path(c.fur, 'M256 386Q400 336 544 386L579 609Q400 703 221 609Z');
  const head =
    oval(400, 283, 198, 204, c.dark) +
    oval(400, 276, 195, 204, c.fur) +
    line(c.light, 13, 'M245 193Q270 122 337 106') +
    spots(
      [
        [460, 148, 17],
        [510, 202, 11],
        [444, 211, 9],
        [295, 198, 11],
        [538, 252, 8],
      ],
      c.light,
    ) +
    both(oval(288, 352, 22, 14, '#f4a2a9')) +
    eye(v, c, f, 310, true, m) +
    eye(v, c, f, 490, false, m) +
    move(
      400,
      358,
      '<g>' +
        m.mouth +
        (['happy', 'laughing', 'joyful'].includes(f)
          ? path(c.contrast, 'M-36 0Q0 18 36 0Q21 47 0 47Q-21 47-36 0Z') + oval(0, 36, 16, 8, pink)
          : f === 'surprised'
            ? oval(0, 12, 13, 18, c.contrast)
            : line(c.contrast, 8, f === 'sad' || f === 'worried' ? 'M-26 20Q0-8 26 20' : 'M-26 1Q0 29 26 1')) +
        '</g>',
    ) +
    line(ink, 17, 'M213 290C177-29 623-29 587 290') +
    both(oval(211, 301, 23, 41, ink) + oval(205, 300, 10, 27, '#526660')) +
    line(ink, 10, 'M208 305Q209 398 315 397') +
    dot(320, 397, 14, ink) +
    dot(320, 397, 5, c.light) +
    outfit(v, { ...c, brand: c.contrast });
  return a + joint('headTilt', 400, 394, v.headTilt + (v.pose === 'thinking' ? 7 : 0), '<g>' + m.head + head + '</g>');
}
function clayTako(rig, body, head, v, c) {
  const { ball, rot, tube, loft, mouth, eye, glasses, hat } = rig;
  loft(body, c.fur, [
    [0.15, 0.01, 0.01, 0],
    [0.255, 1.017, 0.756, 0],
    [0.55, 1.108, 0.799, 0],
    [1.345, 0.879, 0.693, 0],
    [1.926, 0.708, 0.494, 0],
    [2, 0.01, 0.01, 0],
  ]);
  for (const d of [-1, 1]) {
    for (const [j, x] of [0.354, 0.868, 1.487].entries()) {
      const z = 0.79 - j * 0.531;
      tube(body, c.fur, [
        [d * 0.485, 1.21, z * 0.272, 0.372],
        [d * x * 0.91, 0.397, z * 0.765, 0.31],
        [d * (x + 0.077), 0.275, z, 0.251],
        [d * (x + 0.284), 0.366 + 0.077 * j, z + 0.159, 0.21],
        [d * (x + 0.296), 0.523 + 0.083 * j, z + 0.338, 0.16],
      ]);
    }
  }
  ball(head, c.fur, 0, 0, 0, 1.345, 1.408, 1.242);
  for (const [x, y, r] of [
    [0.405, 0.855, 0.106],
    [0.798, 0.61, 0.079],
    [0.333, 0.534, 0.058],
    [-0.649, 0.608, 0.073],
    [1.038, 0.254, 0.063],
  ]) {
    const z = 1.242 * Math.sqrt(1 - (x / 1.345) ** 2 - (y / 1.408) ** 2);
    ball(head, c.light, x, y, z, r, r, r * 0.363);
  }
  const band = Array.from({ length: 25 }, (_, i) => {
    const t = (i * Math.PI) / 24;
    return [1.365 * Math.cos(t), 1.597 * Math.sin(t) - 0.092, 0.012, 0.069];
  });
  tube(head, ink, band);
  for (const d of [-1, 1]) {
    eye(rot(head, d * 0.496, -0.156, 1.113), d, 0.304, ink, c.fur);
    ball(rot(head, d * 0.762, -0.502, 0.935, 0, d * 34), pink, 0, 0, 0, 0.151, 0.078, 0.046);
    ball(head, ink, d * 1.336, -0.114, 0, 0.189, 0.315, 0.322);
    ball(head, 0x516765, d * 1.463, -0.117, 0.069, 0.091, 0.23, 0.224);
  }
  tube(head, ink, [
    [-1.381, -0.209, 0.11, 0.048],
    [-1.391, -0.565, 0.559, 0.044],
    [-1.038, -0.806, 0.976, 0.039],
    [-0.613, -0.809, 1.031, 0.043],
  ]);
  ball(head, ink, -0.578, -0.809, 1.026, 0.107);
  mouth(rot(head, 0, -0.538, 1.173, 0, 0, 21), c.contrast, 0.254, 0, 0.366);
  glasses(head, 0.51, -0.141, 1.526, 0.371);
  hat(rot(head, 0, 1.332, 0, -9));
}
async function faunaStill(v, c, f, prop) {
  const tako = v.animal === 'tako',
    q = c.q;
  const rig = clayRig({ ...v, expression: f }, c.brand, c.contrast);
  const { rot, ball, loft, tube, joint, eye, mouth, glasses, hat } = rig;
  const body = rot(
    rig.point,
    q ? -0.142 : 0,
    v.pose === 'jumping' ? 0.222 : v.pose === 'laptop' || v.pose === 'seated' ? -0.131 : 0,
    0,
    -v.lean,
  );
  const head = rot(body, 0, tako ? 2.593 : 2.778, 0, -v.headTilt - (v.pose === 'thinking' ? 7 : 0));
  joint(head, 'headTilt', 0, 0.602, 0.597, 102);
  if (tako) clayTako(rig, body, head, v, c);
  if (!tako) {
    loft(body, c.fur, [
      [0.19, 0.001, 0.001, 0],
      [0.245, 0.495, 0.417, 0],
      [0.418, 0.756, 0.607, 0],
      [0.895, 0.891, 0.789, 0.01],
      [1.437, 0.778, 0.697, 0],
      [1.964, 0.594, 0.593, 0],
      [2.217, 0.001, 0.001, 0],
    ]);
    ball(body, cream, 0, 1.111, 0.421, 0.736, 0.812, 0.457);
    if (q) {
      const tail3d = rot(body, 0.39, 0.694, -0.307, -v.tail, 9);
      const brush = [
        [0, 0.12, 0, 0.342],
        [0.38, -0.131, -0.061, 0.357],
        [0.767, -0.204, -0.068, 0.381],
        [1.139, -0.143, -0.03, 0.378],
        [1.456, 0.084, 0.013, 0.363],
        [1.592, 0.421, 0.092, 0.322],
        [1.462, 0.717, 0.139, 0.286],
        [1.191, 0.787, 0.142, 0.245],
      ];
      tube(tail3d, c.fur, brush);
      for (const d of [-1, 1])
        for (const [i, [x, y, z, r]] of brush.slice(1).entries())
          ball(tail3d, white, x, y + 0.036 * Math.cos(i * 2.73), z + d * (r - 0.015), 0.092, 0.092, 0.027);
      joint(tail3d, 'tail', 1.438, 0.296, 0.058, 77);
    }
    ball(head, c.fur, 0, 0, 0, q ? 1.222 : 1.302, 1.077, 0.951);
    for (const d of [-1, 1]) {
      const ear = rot(head, d * (q ? 0.848 : 1.202), q ? 0.708 : 0.347, -0.077, -d * 24);
      ball(ear, c.fur, 0, 0, 0, q ? 0.407 : 0.655, 0.679, q ? 0.289 : 0.384);
      if (!q) ball(ear, c.light, 0, 0, 0.061, 0.537, 0.561, 0.364);
      ball(ear, pink, 0, 0, q ? 0.073 : 0.158, q ? 0.294 : 0.392, q ? 0.504 : 0.417, q ? 0.236 : 0.314);
      if (q) {
        ball(head, c.dark, d * 0.581, 0.129, 0.621, 0.441, 0.452, 0.254);
        for (const [x, y, r] of [
          [0.166, 0.646, 0.067],
          [0.318, 0.771, 0.077],
          [0.502, 0.636, 0.081],
          [0.687, 0.563, 0.056],
          [0.856, 0.441, 0.062],
          [1.037, -0.134, 0.062],
        ]) {
          const z = 0.951 * Math.sqrt(1 - (x / 1.222) ** 2 - (y / 1.077) ** 2);
          ball(head, cream, d * x, y, z, r, r, 0.046);
        }
        ball(rot(head, d * 0.391, -0.377, 0.679, d * 17), cream, 0, 0, 0, 0.587, 0.382, 0.323);
        for (let j = 0; j < 2; j++)
          tube(head, c.fur, [
            [d * 0.833, -0.288 - j * 0.135, 0.338, 0.179],
            [d * 1.05, -0.361 - j * 0.13, 0.34, 0.126],
            [d * (1.24 - j * 0.069), -0.418 - j * 0.13, 0.315, 0.014],
          ]);
      }
      ball(rot(head, d * 0.782, -0.334, q ? 0.873 : 0.695, 0, d * 33), pink, 0, 0, 0, 0.155, 0.072, 0.044);
      eye(rot(head, d * 0.542, 0.056, 0.834), d, 0.269, ink, c.fur);
      const brow = rot(
        head,
        d * 0.53,
        f === 'curious' && d < 0 ? 0.54 : 0.444,
        0.764,
        d * (f === 'focused' ? 17 : f === 'worried' || f === 'sad' ? -24 : 0),
        d * 25,
      );
      tube(brow, c.dark, [
        [-0.12, 0, 0, 0.032],
        [0, 0.042, 0.011, 0.043],
        [0.12, 0, 0, 0.032],
      ]);
    }
    for (const j of [-1, 0, 1]) ball(rot(head, 0.121 * j, 1.019, 0, 25 - j * 14), c.fur, 0, 0, 0, 0.104, 0.192, 0.148);
    ball(head, cream, 0, -0.454, 0.813, 0.51, 0.418, 0.331);
    ball(head, ink, 0, q ? -0.285 : -0.169, 1.103, q ? 0.204 : 0.306, q ? 0.148 : 0.381, 0.214, true);
    mouth(rot(head, 0, -0.659, 1.131, 0, 0, 21), ink, 0.193, 0, 0.648);
    glasses(head, 0.548, 0.114, 1.277, 0.377);
    hat(rot(head, -0.085, 0.946, 0, 11));
  }
  clayLimbs(rig, body, v, c.fur, prop, false, tako);
  if (v.wear === 'scarf' || v.wear === 'bow-tie') {
    tube(
      body,
      c.brand,
      Array.from({ length: 25 }, (_, i) => [
        0.697 * Math.cos((i * Math.PI) / 12),
        1.901,
        0.776 * Math.sin((i * Math.PI) / 12),
        0.155,
      ]),
    );
    if (v.wear === 'scarf') {
      const end = rot(body, 0.341, 1.493, 0.833, 13);
      rig.panel(end, c.brand, 0, 0, 0, 0.161, 0.389, 0.078);
      for (const y of [-0.255, -0.183]) rig.panel(end, c.contrast, 0, y, 0.079, 0.15, 0.021, 0.011);
    } else for (const d of [-1, 1]) ball(body, c.brand, d * 0.159, 1.864, 0.914, 0.186, 0.148, 0.125);
  }
  return rig.draw();
}

// Original vector artwork. All joints and pupil travel are in local SVG coordinates.
const ink = '#202435',
  cream = '#fff3d9',
  white = '#fffdfa',
  pink = '#f29389';
const escapeText = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const group = (t, body, attrs = '') => '<g transform="' + t + '"' + attrs + '>' + body + '</g>';
const move = (x, y, body) => group('translate(' + x + ' ' + y + ')', body);
const turn = (angle, x, y, body) => group('rotate(' + angle + ' ' + x + ' ' + y + ')', body);
const mirror = (body) => group('translate(800 0) scale(-1 1)', body);
const path = (fill, d) => '<path fill="' + fill + '" d="' + d + '"/>';
const line = (color, width, d) =>
  '<path fill="none" stroke="' +
  color +
  '" stroke-width="' +
  width +
  '" stroke-linecap="round" stroke-linejoin="round" d="' +
  d +
  '"/>';
const oval = (x, y, rx, ry, c) =>
  '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '"/>';
const dot = (x, y, r, c) => oval(x, y, r, r, c);
const box = (x, y, w, h, r, c) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"/>';
const both = (a) => a + mirror(a);
const star = (x, y, k, c) =>
  move(x, y, group('scale(' + k + ')', path(c, 'M0-30Q4-4 26 0Q4 3 0 30Q-4 4-26 0Q-4-4 0-30Z')));
const heart = (x, y, k, c) => move(x, y, group('scale(' + k + ')', path(c, 'M0 22C-48-7-14-37 0-16C14-37 48-7 0 22Z')));
const spots = (list, c) => list.map(([x, y, r, h]) => oval(x, y, r, h || r, c)).join('');
const joint = (id, x, y, degrees, body) =>
  turn(degrees, x, y, '<g data-pose-joint="' + id + ' ' + x + ' ' + y + '">' + body + '</g>');
const faces = {
  waving: 'happy',
  'thumbs-up': 'wink',
  cheering: 'joyful',
  thinking: 'curious',
  shrugging: 'sceptical',
  proud: 'happy',
  bowing: 'friendly',
  listening: 'curious',
  jumping: 'laughing',
  celebrating: 'starstruck',
  reading: 'focused',
  laptop: 'focused',
  tea: 'happy',
  phone: 'surprised',
};
const lines = {
  koality: 'Koality assured!',
  koalified: 'Fully koalified!',
  'quoll-tea': 'Quoll-tea time!',
  quollity: 'Top quollity!',
  welcome: 'Welcome aboard!',
  thanks: 'Thank you!',
};
const actions = {
  waving: 'wave',
  cheering: 'celebrate',
  celebrating: 'celebrate',
  jumping: 'bounce',
  bowing: 'nod',
  listening: 'nod',
  thinking: 'look',
  laptop: 'look',
  tea: 'nod',
  phone: 'shake',
  reading: 'look',
};
function animation(v) {
  const mode = v.motion === 'act' ? actions[v.pose] || 'alive' : v.motion;
  const power = v.energy / 60;
  function track(type, frames, origin = '') {
    if (!power || mode === 'still') return '';
    const values = frames.map((n) =>
      type === 'scale'
        ? '1 ' + Math.max(0.04, 1 + n * power)
        : type === 'translate'
          ? '0 ' + n * power
          : n * power + ' ' + origin,
    );
    return (
      '<animateTransform attributeName="transform" type="' +
      type +
      '" values="' +
      values.join(';') +
      '" dur="' +
      v.loop +
      's" begin="-' +
      (v.moment * v.loop) / 100 +
      's" repeatCount="indefinite"/>'
    );
  }
  return {
    mode,
    bob: track(
      'translate',
      mode === 'bounce' || mode === 'celebrate'
        ? [0, -46, 0, -18, 0, 0, 0]
        : mode === 'sleep'
          ? [0, 7, 0]
          : [0, -8, 0, -6, 0],
    ),
    head: track(
      'rotate',
      mode === 'nod'
        ? [0, 10, -4, 9, 0, 0]
        : mode === 'shake' || mode === 'dance'
          ? [0, -9, 9, -9, 9, 0, 0]
          : [0, -3, 0, 3, 0],
      '400 394',
    ),
    arm:
      mode === 'wave' || mode === 'celebrate' || mode === 'dance'
        ? track('rotate', [0, 14, -14, 14, -14, 12, 0, 0, 0], '525 492')
        : '',
    gaze: mode === 'look' ? track('rotate', [0, -20, -20, 22, 22, 0], '0 32') : '',
    mouth: mode === 'talk' || mode === 'laugh' ? track('scale', [0, -0.65, 0.22, -0.5, 0.15, -0.7, 0, 0]) : '',
    blink: track('scale', [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      -Math.min(0.98, 0.98 / power),
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]),
  };
}
function ears(q, c) {
  if (q)
    return both(
      path(c.dark, 'M229 287C155 211 178 85 241 79C293 74 335 139 335 201Z') +
        path(c.fur, 'M231 247C188 180 196 102 243 95C274 91 312 135 323 180Z') +
        path('#ed9983', 'M234 226C202 155 228 94 261 131Q283 153 292 199Z') +
        path('#ba5c53', 'M235 196Q221 139 251 140Q233 156 258 182Z'),
    );
  return both(
    path(
      c.dark,
      'M258 328C166 377 83 300 112 224L90 239Q100 194 132 176L108 174C130 139 157 131 179 127L158 111Q206 102 232 119C305 116 343 207 311 266Z',
    ) +
      path(
        c.fur,
        'M264 299C193 359 103 301 129 229L109 233Q119 202 157 180L133 173Q156 149 205 144L186 126C283 117 327 229 264 299Z',
      ) +
      path(c.light, 'M132 204Q155 158 222 151L203 137Q260 138 281 181Q198 162 132 204Z') +
      oval(214, 235, 69, 72, '#ecaea6') +
      path('#d98983', 'M164 244Q169 181 227 183Q192 200 189 234L200 228Q188 257 201 277Q173 270 164 244Z') +
      path(cream, 'M260 211Q248 217 236 234L237 215Q207 238 213 270L199 258Q205 300 247 310Z'),
  );
}
function eye(v, c, f, x, left, m) {
  const closed = f === 'asleep' || f === 'joyful' || (f === 'wink' && left) || v.blink === 100;
  const worry = f === 'worried' || f === 'sad';
  const eyebrow = turn(
    worry ? (left ? -23 : 23) : f === 'focused' ? (left ? 18 : -18) : f === 'curious' && left ? -21 : 0,
    0,
    -53,
    line(c.dark, 10, 'M-19-53Q-4-65 18-56'),
  );
  if (closed) return move(x, 292, eyebrow + line(ink, 12, f === 'asleep' ? 'M-26 0Q0 24 26 0' : 'M-26 6Q0-23 26 6'));
  const look =
    v.look === 'pose'
      ? v.pose === 'thinking'
        ? 'up'
        : ['reading', 'laptop'].includes(v.pose)
          ? 'down'
          : 'ahead'
      : v.look;
  const dx = (v.flip ? -1 : 1) * (v.eyeX * 0.19 + (look === 'left' ? -14 : look === 'right' ? 14 : 0));
  const dy = v.eyeY * 0.21 + (look === 'up' ? -14 : look === 'down' ? 14 : 0);
  const r = Math.max(1, Math.hypot(dx / 19, dy / 21));
  const pupil =
    f === 'loving'
      ? heart(0, 0, 0.91, '#d94768')
      : f === 'starstruck'
        ? star(0, 0, 0.95, '#e88c1e')
        : dot(0, 0, 21, ink) + dot(-7, -8, 7, white) + dot(8, 5, 3, white);
  const size = f === 'surprised' ? 1.13 : 1;
  const squash = (f === 'sleepy' || (f === 'sceptical' && !left) ? 0.5 : 1) * Math.max(0.05, 1 - v.blink / 100);
  const iris = move(dx / r, dy / r, '<g>' + m.gaze + '<g data-pose-pupil="">' + pupil + '</g></g>');
  const id = left ? 'fauna-eye-l' : 'fauna-eye-r';
  const inside =
    oval(0, 0, 38, 43, white) +
    '<clipPath id="' +
    id +
    '">' +
    oval(0, 0, 38, 43, white) +
    '</clipPath><g clip-path="url(#' +
    id +
    ')">' +
    iris +
    '</g>';
  return move(
    x,
    292,
    eyebrow +
      group(
        'scale(' + size + ' ' + size * squash + ')',
        '<g>' + m.blink + inside + '</g>',
        ' data-pose-gaze="eyeX eyeY ' + (v.flip ? -19 : 19) + ' 21"',
      ),
  );
}
function face(v, c, f, m) {
  const q = v.animal === 'quoll';
  const skull = q
    ? 'M400 128Q535 115 575 256Q583 296 608 319L584 318L601 344Q562 349 531 380Q458 452 400 446Q338 451 269 380Q237 352 199 344L216 318L192 319Q215 298 225 256Q265 116 400 128Z'
    : 'M400 128C521 128 558 189 578 261C593 316 614 364 556 408C491 457 308 457 244 408C186 364 207 316 222 261C242 189 279 128 400 128Z';
  let a = ears(q, c) + move(0, 12, path(c.dark, skull)) + path(c.fur, skull);
  a += path(
    c.light,
    'M250 230Q280 149 365 137L338 125Q365 117 395 125L380 101Q432 110 447 133Q508 149 531 192Q481 156 409 162Q305 166 250 230Z',
  );
  if (q) {
    a += both(
      path(c.dark, 'M238 285Q243 211 302 197L277 215Q354 190 370 282Q333 328 263 330Z') +
        path(cream, 'M211 333Q277 353 313 307Q356 287 374 265L401 283V430Q343 432 280 371Z') +
        spots(
          [
            [264, 201, 10],
            [295, 179, 13, 10],
            [336, 188, 11, 14],
            [374, 169, 8],
            [236, 306, 8],
          ],
          cream,
        ),
    );
    a += path(cream, 'M374 301L400 212L426 301L448 349H352Z');
  } else a += both(path(c.light, 'M223 316Q231 382 279 395Q250 400 228 376Q213 357 223 316Z'));
  a += both(oval(284, 350, 29, 13, q ? '#eba687' : '#efa7a2'));
  a += oval(400, 368, q ? 84 : 78, 62, q ? white : cream);
  const mouth =
    f === 'sad' || f === 'worried'
      ? line(ink, 7, 'M-20 14Q0-1 20 14')
      : f === 'surprised'
        ? oval(0, 7, 12, 15, ink)
        : ['laughing', 'joyful', 'happy', 'starstruck'].includes(f) || m.mode === 'talk' || m.mode === 'laugh'
          ? path(ink, 'M-27 0Q0 9 27 0Q21 30 0 30Q-21 30-27 0Z') + path(pink, 'M-15 20Q0 10 15 20Q0 35-15 20Z')
          : line(ink, 7, 'M-20 3Q0 20 20 3');
  a += move(400, 376, '<g>' + m.mouth + mouth + '</g>');
  a += eye(v, c, f, q ? 316 : 310, true, m) + eye(v, c, f, q ? 484 : 490, false, m);
  a += q
    ? path(ink, 'M365 337C363 314 437 314 435 337Q432 356 400 368Q368 357 365 337Z') +
      oval(391, 333, 12, 5, '#70606a') +
      both(
        spots(
          [
            [339, 354, 3],
            [351, 366, 3],
            [331, 368, 3],
          ],
          c.dark,
        ),
      )
    : path(ink, 'M400 260C438 260 451 309 446 341Q444 367 400 368Q356 367 354 341C349 309 362 260 400 260Z') +
      path('#505264', 'M367 314Q371 269 401 271Q417 272 421 285Q383 276 367 314Z') +
      both(oval(377, 349, 8, 5, '#101424'));
  return a;
}
function outfit(v, c) {
  if (v.wear === 'cap')
    return turn(
      -10,
      400,
      174,
      path(c.brand, 'M275 174Q286 66 400 70Q514 66 525 174Z') +
        dot(400, 72, 12, c.contrast) +
        path(c.shade, 'M277 174Q324 136 449 144Q521 147 565 184Q531 207 478 185Q372 154 277 174Z') +
        star(399, 110, 1, c.contrast),
    );
  if (v.wear === 'party-hat')
    return turn(
      -12,
      400,
      156,
      path(c.brand, 'M334 161L400 19L466 161Q400 144 334 161Z') +
        path(c.contrast, 'M360 105L436 96L445 116L350 127ZM383 56L414 49L424 71L373 77Z') +
        dot(400, 23, 19, pink),
    );
  if (v.wear !== 'glasses' && v.wear !== 'sunglasses') return '';
  const lens = v.wear === 'glasses' ? 'none' : ink;
  return (
    line(c.brand, 16, 'M222 266H248M376 278Q400 259 424 278M552 266H578') +
    both(
      '<path fill="' +
        lens +
        '" stroke="' +
        c.brand +
        '" stroke-width="15" d="M248 254Q306 239 370 251Q386 257 370 306Q363 343 310 342Q259 340 248 307Q232 256 248 254Z"/>',
    ) +
    (lens === ink ? line('#878da0', 10, 'M266 293L291 265M284 309L317 270M449 294L473 268M466 311L499 273') : '')
  );
}
function body(v, c) {
  const q = v.animal === 'quoll',
    sitting = v.pose === 'seated' || v.pose === 'laptop';
  const legs = both(
    turn(
      v.pose === 'jumping' ? 22 : 0,
      330,
      626,
      box(281, 570, 103, 139, 47, c.dark) +
        oval(322, 704, 66, 38, c.dark) +
        oval(319, 694, 61, 32, c.fur) +
        line(c.dark, 5, 'M281 710Q278 697 285 691M300 714Q296 702 302 695'),
    ),
  );
  let a = sitting ? '' : legs;
  a += path(c.dark, 'M309 405Q246 446 238 593Q242 693 400 695Q558 693 562 593Q554 446 491 405Z');
  a += path(c.fur, 'M312 404Q248 472 252 577Q251 666 400 673Q549 666 548 577Q552 472 488 404Z');
  a += path(cream, 'M345 451Q305 478 293 571C281 687 519 687 507 571Q495 478 455 451L400 472Z');
  a += path('#ead7bc', 'M310 596Q414 679 496 573Q501 647 409 649Q337 650 310 596Z');
  if (q)
    a += both(
      spots(
        [
          [282, 530, 13, 16],
          [270, 566, 8, 11],
          [275, 606, 10, 7],
          [307, 480, 8],
        ],
        cream,
      ),
    );
  if (sitting)
    a += both(
      turn(
        -24,
        282,
        662,
        oval(282, 662, 66, 81, c.dark) +
          oval(282, 655, 60, 75, c.fur) +
          oval(282, 678, 35, 26, pink) +
          spots(
            [
              [255, 628, 11],
              [282, 616, 12],
              [309, 628, 11],
            ],
            pink,
          ),
      ),
    );
  if (v.wear === 'scarf')
    a +=
      turn(19, 447, 490, box(433, 435, 65, 144, 12, c.shade) + box(433, 555, 65, 9, 2, c.contrast)) +
      path(c.brand, 'M258 410Q400 451 542 410L524 466Q400 519 276 466Z') +
      line(c.contrast, 10, 'M284 448Q401 487 517 448');
  if (v.wear === 'bow-tie')
    a += both(path(c.brand, 'M402 469Q295 388 330 514Q350 523 402 478Z')) + dot(400, 470, 23, c.shade);
  return a;
}
function tail(c) {
  return joint(
    'tail',
    504,
    601,
    c.tail,
    line(c.dark, 90, 'M505 605C685 774 800 477 638 478') +
      line(c.fur, 72, 'M510 599C675 752 787 486 638 479') +
      spots(
        [
          [581, 631, 11],
          [618, 628, 16],
          [664, 616, 10],
          [690, 567, 15],
          [683, 519, 10],
          [647, 487, 13],
        ],
        cream,
      ),
  );
}
function held(prop, c) {
  if (prop === 'phone')
    return turn(
      -12,
      0,
      0,
      box(-46, -145, 92, 171, 17, ink) +
        box(-40, -139, 80, 159, 13, c.brand) +
        box(-32, -130, 42, 41, 10, c.shade) +
        spots(
          [
            [-21, -118, 7],
            [0, -107, 7],
          ],
          ink,
        ) +
        star(0, -59, 0.65, c.contrast),
    );
  if (prop === 'tea')
    return move(
      0,
      -43,
      line(c.brand, 19, 'M-42-15C-116-46-116 39-43 23') +
        path(c.brand, 'M-60-43H60Q63 49 0 49Q-63 49-60-43Z') +
        oval(0, -42, 60, 13, c.contrast) +
        oval(0, -41, 52, 9, '#81432b') +
        heart(0, 1, 0.73, c.contrast) +
        line(c.shade, 6, 'M-17-73C-43-96-4-108-19-124M15-78C1-98 30-101 20-121'),
    );
  if (prop === 'lollipop')
    return turn(
      -15,
      0,
      0,
      line(ink, 19, 'M0 31V-147') +
        line(cream, 11, 'M0 28V-147') +
        dot(0, -151, 79, c.shade) +
        dot(0, -157, 76, c.brand) +
        line(c.contrast, 15, 'M-9-154C-18-184 42-168 21-137C-7-100-70-147-31-190C18-241 85-163 42-114Q23-95-9-94') +
        line(white, 7, 'M-59-170Q-54-197-29-211'),
    );
  return '';
}
function arm(v, c, left, prop, m) {
  if (v.animal === 'tako' && prop === 'phone') {
    const phone = left
      ? box(352, 479, 96, 144, 18, ink) +
        box(361, 488, 78, 125, 12, c.light) +
        oval(400, 528, 19, 19, c.fur) +
        box(381, 591, 38, 5, 2, c.fur)
      : '';
    const curve = 'M525 494Q573 595 436 563';
    const limb = line(c.dark, 68, curve) + line(c.fur, 56, curve) + line(c.light, 9, 'M546 535Q547 590 476 579');
    return (
      phone +
      joint(
        left ? 'armNearAngle' : 'armFarAngle',
        left ? 275 : 525,
        492,
        left ? v.armNearAngle : v.armFarAngle,
        left ? mirror(limb) : limb,
      )
    );
  }
  const occupied = left && ['tea', 'lollipop', 'phone'].includes(prop);
  const type = occupied
    ? 'hold'
    : ['laptop', 'sign', 'book'].includes(prop)
      ? 'rest'
      : ({
          waving: ['rest', 'wave'],
          'thumbs-up': ['rest', 'thumb'],
          welcoming: ['out', 'out'],
          pointing: ['rest', 'point'],
          cheering: ['wave', 'wave'],
          thinking: ['rest', 'chin'],
          shrugging: ['up', 'up'],
          proud: ['hip', 'hip'],
          bowing: ['rest', 'chest'],
          listening: ['rest', 'listen'],
          jumping: ['out', 'wave'],
          celebrating: ['wave', 'wave'],
        }[v.pose] || [])[left ? 0 : 1] || 'rest';
  const [x, y, bx, by] = {
    rest: [531, 608, 582, 547],
    wave: [665, 378, 646, 536],
    thumb: [637, 466, 595, 559],
    out: [673, 485, 599, 530],
    point: [663, 473, 610, 481],
    hold: [640, 539, 567, 581],
    chin: [454, 412, 596, 573],
    up: [657, 441, 600, 543],
    hip: [504, 568, 643, 527],
    chest: [403, 502, 536, 567],
    listen: [586, 341, 639, 518],
  }[type];
  const d = 'M525 492Q' + bx + ' ' + by + ' ' + x + ' ' + y;
  let palm = oval(0, 0, 49, 48, c.fur) + oval(0, 10, 45, 38, c.fur);
  if (type === 'wave' || type === 'out' || type === 'up') {
    palm = turn(
      type === 'wave' ? 11 : 30,
      0,
      0,
      box(-46, -58, 92, 107, 41, c.fur) +
        line(c.fur, 30, 'M-30-33V-69M0-36V-82M30-32V-64M-29 4L-59-25') +
        oval(0, 2, 25, 23, pink) +
        spots(
          [
            [-30, -62, 8],
            [0, -74, 8],
            [30, -58, 8],
          ],
          pink,
        ),
    );
  } else if (type === 'thumb' || type === 'point') {
    palm +=
      line(c.fur, 38, type === 'thumb' ? 'M-17-15Q5-53-8-79' : 'M21-20L86-24') +
      line(c.dark, 5, 'M23-17L45-15M24 3L45 5');
  } else palm += line(c.dark, 5, 'M-12 27Q-11 35-16 41M8 29Q11 35 9 42');
  if (v.animal === 'tako') {
    const curl =
      {
        wave: 'M0 0Q42-78-13-85',
        up: 'M0 0Q42-78-13-85',
        out: 'M0 0Q66-8 46-53',
        thumb: 'M0 0Q-12-36-16-80',
        point: 'M0 0L83-24',
      }[type] || 'M0 0Q-9 35-35 14';
    palm = line(c.dark, 65, curl) + line(c.fur, 55, curl) + oval(0, 0, 42, 41, c.fur);
  }
  let art =
    move(0, 8, line(c.dark, 89, d)) +
    line(c.fur, 86, d) +
    line(c.light, 13, 'M533 470Q' + bx + ' ' + (by - 24) + ' ' + x + ' ' + (y - 20));
  if (c.q)
    art += spots(
      [
        [(525 + 2 * bx + x) / 4, (492 + 2 * by + y) / 4, 13],
        [549, 492, 8],
      ],
      cream,
    );
  art += move(
    x,
    y,
    occupied
      ? mirror(move(800, 0, held(prop, c))) +
          box(-42, -5, 74, 49, 21, c.fur) +
          line(c.dark, 5, 'M-32 13H-10M-32 26H-13')
      : palm,
  );
  if (left) art = mirror(art);
  else art = '<g>' + m.arm + art + '</g>';
  return joint(
    left ? 'armNearAngle' : 'armFarAngle',
    left ? 275 : 525,
    492,
    left ? v.armNearAngle : v.armFarAngle,
    art,
  );
}
function front(prop, c) {
  let a = '';
  if (prop === 'laptop')
    a =
      path(c.shade, 'M209 510H591L561 694H239Z') +
      path(c.brand, 'M221 517H579L550 687H250Z') +
      box(207, 687, 386, 19, 9, c.shade) +
      star(400, 600, 1.15, c.contrast);
  if (prop === 'book')
    a = both(
      path(c.brand, 'M400 555L246 496V655L400 704Z') +
        path(cream, 'M396 544Q334 503 264 492V640Q328 646 396 685Z') +
        line(c.shade, 5, 'M290 543L364 567M290 568L364 592M290 593L335 608'),
    );
  if (prop === 'sign')
    a = box(196, 489, 408, 163, 24, c.shade) + box(196, 478, 408, 163, 24, c.brand) + heart(400, 561, 2.3, c.contrast);
  if (a) a += both(oval(218, 598, 38, 45, c.fur) + line(c.dark, 5, 'M225 586L249 584M226 605L249 604'));
  return a;
}
function decorate(v, c) {
  if (v.accent === 'hearts')
    return heart(127, 101, 1.24, pink) + heart(677, 152, 1.44, pink) + heart(728, 107, 0.64, c.brand);
  if (v.accent === 'stars')
    return star(148, 99, 1.23, c.brand) + star(707, 178, 0.98, c.brand) + star(658, 107, 0.65, pink);
  if (v.accent === 'idea')
    return turn(
      24,
      648,
      102,
      dot(648, 95, 46, '#ffcb57') +
        box(629, 130, 38, 29, 9, c.shade) +
        line(ink, 6, 'M641 130L631 93L648 105L665 93L655 130M640 166H656M648 12V28M581 30L600 47M696 47L715 30'),
    );
  if (v.accent === 'confetti')
    return Array.from({ length: 20 }, (_, i) => {
      const x = i < 10 ? 39 + ((i * 37) % 92) : 670 + ((i * 53) % 93),
        y = 44 + ((i * 123) % 368);
      return turn(i * 57, x, y, box(x, y, 12, 25, 4, [c.brand, '#ffbc4d', pink, '#38b5ae'][i % 4]));
    }).join('');
  return '';
}
function caption(words, v, c) {
  const rows = [];
  let row = '';
  for (const word of words.split(/\s+/)) {
    const next = row ? row + ' ' + word : word;
    if (row && Array.from(next).length > 28) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  rows.push(row);
  // Leave extra space for wide Latin capitals and full-width scripts.
  const length = Math.max(
    ...rows.map((s) =>
      Array.from(s).reduce((n, ch) => n + (/[MW@]|[^\x00-\xff]/u.test(ch) ? 1.6 : /[A-Z]/.test(ch) ? 1.12 : 1), 0),
    ),
  );
  const size = Math.min(52, Math.floor(115 / rows.length), Math.floor(926 / length));
  const w = Math.min(754, Math.max(210, length * size * 0.72 + 84)),
    h = rows.length * size * 1.14 + 40;
  const bottom = 20 + h;
  let a = box(400 - w / 2, 20, w, h, v.bubble === 'shout' ? 13 : 42, c.brand);
  a +=
    v.bubble === 'thought'
      ? dot(305, bottom + 12, 12, c.brand) + dot(333, bottom + 33, 7, c.brand)
      : path(c.brand, 'M325 ' + (bottom - 5) + 'l52 0 -62 38Z');
  a += rows
    .map(
      (s, i) =>
        '<text x="400" y="' +
        (40 + size * (0.88 + 1.14 * i)) +
        '" text-anchor="middle" fill="' +
        c.contrast +
        '" font-family="Outfit, sans-serif" font-size="' +
        size +
        '" font-weight="700">' +
        escapeText(s) +
        '</text>',
    )
    .join('');
  return { art: a, bottom };
}
async function colour(key, fallback) {
  try {
    const tokens = host.tokens;
    const value = tokens && (await tokens.resolve('{color.semantic.' + key + '}'));
    if (typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)) return value;
  } catch {
    /* A standalone tool also works without a token set. */
  }
  return fallback;
}
let duration = 4;
async function draw(ctx) {
  const v = Object.fromEntries(ctx.model.map((i) => [i.id, i.value]));
  const [brand, contrast, surface, shade] = await Promise.all([
    colour('primary', '#be146d'),
    colour('on-primary', white),
    colour('surface', '#fff7ea'),
    colour('text', ink),
  ]);
  const q = v.animal === 'quoll',
    tako = v.animal === 'tako';
  let c = {
    q,
    brand,
    contrast,
    surface,
    shade,
    tail: v.tail,
    fur: q ? '#bf693f' : '#98adbe',
    dark: q ? '#843e30' : '#576881',
    light: q ? '#ec985e' : '#c6dae3',
  };
  if (tako) c = takoPalette(c);
  const f = v.expression === 'pose' ? faces[v.pose] || 'friendly' : v.expression;
  const prop =
    v.prop === 'pose' ? { reading: 'book', tea: 'tea', laptop: 'laptop', phone: 'phone' }[v.pose] || 'none' : v.prop;
  const words = v.say.trim() || lines[v.pun] || '';
  const m = animation(v);
  const nod = { bowing: 14, listening: -9, thinking: 7, celebrating: 8 }[v.pose] || 0;
  let figure = tako ? takoDrawing(v, c, f, m) : (q ? tail(c) : '') + body(v, c);
  if (!tako)
    figure += joint('headTilt', 400, 394, v.headTilt + nod, '<g>' + m.head + face(v, c, f, m) + outfit(v, c) + '</g>');
  figure += arm(v, c, true, prop, m) + arm(v, c, false, prop, m) + front(prop, c);
  figure = turn(v.lean, 400, 448, figure);
  if (v.flip) figure = mirror(figure);
  const full = v.framing === 'full';
  const bounce = m.mode === 'bounce' || m.mode === 'celebrate';
  const room = v.wear === 'party-hat' && bounce ? 0.78 : v.wear === 'party-hat' || bounce ? 0.87 : 0.96;
  const scale = full ? room : v.framing === 'portrait' ? 1.24 : 1.12;
  const top = v.framing === 'peek' ? 375 : full ? 395 - 400 * scale : -44;
  const ground =
    v.shadow && full && v.pose !== 'jumping' ? '<g opacity=".16">' + oval(400, 741, 189, 26, ink) + '</g>' : '';
  let art = group(
    'translate(' + (400 - 400 * scale) + ' ' + top + ') scale(' + scale + ')',
    ground + decorate(v, c) + '<g>' + m.bob + figure + '</g>',
  );
  const clayRequested = v.medium === 'clay';
  let hint = '';
  if (clayRequested) {
    if (!host.raster?.encode && !clayCanCompress()) hint = 'The PNG encoder is unavailable here.';
    else if (v.framing !== 'full' || v.wear === 'cap' || prop === 'sign')
      hint = 'Choose Full body without a cap or sign for 3D.';
    else if (['loving', 'starstruck', 'sceptical', 'sleepy'].includes(f)) hint = 'Try Happy, Wink or Friendly in 3D.';
    else {
      const still = await faunaStill(v, c, f, prop);
      art = decorate(v, c) + still;
    }
  }
  if (words) {
    const bubble = caption(words, v, c);
    const y = bubble.bottom + 32;
    const size = (800 - y) / 800;
    art = group('translate(' + (400 - 400 * size) + ' ' + y + ') scale(' + size + ')', art) + bubble.art;
  }
  const bg = { surface, night: ink, brand, tint: surface }[v.backdropStyle];
  const back =
    (bg ? box(0, 0, 800, 800, 0, bg) : '') +
    (v.backdropStyle === 'tint' ? '<g opacity=".16">' + box(0, 0, 800, 800, 0, brand) + '</g>' : '');
  const title = escapeText(
    (tako ? 'Tako' : q ? 'Spotted quoll' : 'Koala') + ', ' + v.pose + (words ? ' - ' + words : ''),
  );
  duration = v.loop;
  return {
    inputNotices: clayRequested
      ? {
          medium: {
            tone: 'info',
            text: hint ? 'Showing 2D. ' + hint : '3D still with a 1000 px image. Choose 2D for paths and motion.',
          },
        }
      : {},
    drawing:
      '<svg xmlns="http://www.w3.org/2000/svg" data-pose-rig="" viewBox="0 0 800 800" width="100%" height="100%" role="img"><title>' +
      title +
      '</title>' +
      back +
      art +
      '</svg>',
  };
}
function onInit(ctx) {
  return draw(ctx);
}
function onInput(ctx) {
  return draw(ctx);
}
function beforeExport(ctx) {
  if (!ctx.opts.thumbnail && !ctx.opts.durationUserSet) ctx.opts.duration = duration;
}
