// SPDX-License-Identifier: MPL-2.0
// === lolly:shared clay - canonical source; edit here and run pnpm run sync:shared ===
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

// === lolly:shared clay-posing - canonical source; edit here and run pnpm run sync:shared ===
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

// === lolly:shared clay-limbs - canonical source; edit here and run pnpm run sync:shared ===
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
